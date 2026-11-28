-- =====================================================================
-- La Gabriela · Esquema de base de datos (Supabase / PostgreSQL)
-- Ejecutar en el SQL Editor de Supabase. Idempotente.
--
-- Seguridad: RLS activado en TODAS las tablas y SIN políticas públicas.
-- El navegador nunca habla con Supabase: todo pasa por las funciones
-- serverless de /api con la service_role key (solo en el servidor).
-- =====================================================================

create extension if not exists pgcrypto;

-- Configuración del restaurante (una sola fila)
create table if not exists app_config (
  id int primary key default 1 check (id = 1),
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists reservations (
  id text primary key,
  code text not null unique,
  token text unique,
  name text not null,
  phone text not null default '',
  email text not null default '',
  date date not null,
  time text not null check (time ~ '^\d\d:\d\d$'),
  party_size int not null check (party_size > 0),
  zone text not null,
  notes text not null default '',
  admin_notes text not null default '',
  status text not null check (status in ('pendiente','confirmada','rechazada','cancelada','finalizada')),
  origin text not null check (origin in ('web','whatsapp','panel')),
  table_ids text[] not null default '{}',
  is_demo boolean not null default false,
  consent_at timestamptz,
  history jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reservations_date_idx on reservations(date);
create index if not exists reservations_phone_idx on reservations(phone);
create index if not exists reservations_status_idx on reservations(status);

create table if not exists categories (
  id text primary key,
  "order" int not null default 0,
  names jsonb not null,
  active boolean not null default true,
  is_demo boolean not null default false
);

create table if not exists products (
  id text primary key,
  category_id text not null references categories(id) on update cascade,
  data jsonb not null,               -- nombre, descripción, ingredientes, alérgenos, traducciones…
  price numeric(8,2) not null check (price >= 0),
  available boolean not null default true,
  active boolean not null default true,
  "order" int not null default 0,
  is_demo boolean not null default false,
  updated_at timestamptz not null default now()
);
create index if not exists products_category_idx on products(category_id);

create table if not exists conversations (
  id text primary key,
  phone text not null unique,
  name text not null default '',
  mode text not null default 'bot' check (mode in ('bot','humano')),
  state jsonb not null default '{}',
  unread int not null default 0,
  handoff_reason text not null default '',
  channel text not null default 'whatsapp',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table if not exists messages (
  id text primary key,
  conversation_id text not null references conversations(id) on delete cascade,
  role text not null check (role in ('cliente','asistente','humano','sistema')),
  text text not null,
  wa_id text unique,
  tools text[] not null default '{}',
  engine text,
  at timestamptz not null default now()
);
create index if not exists messages_conv_idx on messages(conversation_id, at);

create table if not exists integration_errors (
  id text primary key,
  at timestamptz not null default now(),
  service text not null,
  code text not null,
  message text not null,
  conversation_id text,
  is_demo boolean not null default false
);

create table if not exists audit_log (
  id text primary key,
  at timestamptz not null default now(),
  actor text not null,
  action text not null,
  detail jsonb not null default '{}'
);

create table if not exists notifications (
  id text primary key,
  at timestamptz not null default now(),
  type text not null,
  reservation_id text,
  text text not null,
  read boolean not null default false
);

-- Personal autorizado a entrar en el panel (vinculado a Supabase Auth)
create table if not exists admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'staff' check (role in ('owner','staff')),
  created_at timestamptz not null default now()
);

alter table app_config enable row level security;
alter table reservations enable row level security;
alter table categories enable row level security;
alter table products enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table integration_errors enable row level security;
alter table audit_log enable row level security;
alter table notifications enable row level security;
alter table admin_users enable row level security;

-- ---------------------------------------------------------------------
-- Inserción/actualización atómica de reservas.
-- El servidor elige las mesas; aquí, con un bloqueo por fecha, se vuelve a
-- comprobar que ninguna de esas mesas está ocupada en un tramo solapado.
-- Dos solicitudes simultáneas nunca pueden quedarse con la misma mesa.
-- ---------------------------------------------------------------------
create or replace function _minutes(t text) returns int language sql immutable set search_path = public as $$
  select split_part(t, ':', 1)::int * 60 + split_part(t, ':', 2)::int
$$;

create or replace function insert_reservation_checked(p jsonb, p_duration int)
returns reservations language plpgsql security definer set search_path = public as $$
declare
  r reservations;
  conflict int;
begin
  perform pg_advisory_xact_lock(hashtext('res:' || (p->>'date')));
  if jsonb_array_length(coalesce(p->'tableIds','[]')) > 0 then
    select count(*) into conflict from reservations x
     where x.date = (p->>'date')::date
       and x.status in ('pendiente','confirmada')
       and x.table_ids && array(select jsonb_array_elements_text(p->'tableIds'))
       and _minutes(x.time) < _minutes(p->>'time') + p_duration
       and _minutes(p->>'time') < _minutes(x.time) + p_duration;
    if conflict > 0 then raise exception 'sin_disponibilidad'; end if;
  end if;
  insert into reservations (id, code, token, name, phone, email, date, time, party_size, zone, notes, admin_notes,
    status, origin, table_ids, is_demo, consent_at, history, created_at, updated_at)
  values (p->>'id', p->>'code', p->>'token', p->>'name', coalesce(p->>'phone',''), coalesce(p->>'email',''),
    (p->>'date')::date, p->>'time', (p->>'partySize')::int, p->>'zone', coalesce(p->>'notes',''), coalesce(p->>'adminNotes',''),
    p->>'status', p->>'origin', array(select jsonb_array_elements_text(coalesce(p->'tableIds','[]'))),
    coalesce((p->>'isDemo')::boolean, false), (p->>'consentAt')::timestamptz, coalesce(p->'history','[]'),
    coalesce((p->>'createdAt')::timestamptz, now()), now())
  returning * into r;
  return r;
end $$;

create or replace function update_reservation_checked(p_id text, p jsonb, p_duration int)
returns reservations language plpgsql security definer set search_path = public as $$
declare
  r reservations;
  conflict int;
  d text := coalesce(p->>'date', (select date::text from reservations where id = p_id));
begin
  perform pg_advisory_xact_lock(hashtext('res:' || d));
  if jsonb_array_length(coalesce(p->'tableIds','[]')) > 0 then
    select count(*) into conflict from reservations x
     where x.id <> p_id and x.date = d::date
       and x.status in ('pendiente','confirmada')
       and x.table_ids && array(select jsonb_array_elements_text(p->'tableIds'))
       and _minutes(x.time) < _minutes(p->>'time') + p_duration
       and _minutes(p->>'time') < _minutes(x.time) + p_duration;
    if conflict > 0 then raise exception 'sin_disponibilidad'; end if;
  end if;
  update reservations set
    name = coalesce(p->>'name', name), phone = coalesce(p->>'phone', phone), email = coalesce(p->>'email', email),
    date = coalesce((p->>'date')::date, date), time = coalesce(p->>'time', time),
    party_size = coalesce((p->>'partySize')::int, party_size), zone = coalesce(p->>'zone', zone),
    notes = coalesce(p->>'notes', notes), admin_notes = coalesce(p->>'adminNotes', admin_notes),
    status = coalesce(p->>'status', status),
    table_ids = case when p ? 'tableIds' then array(select jsonb_array_elements_text(p->'tableIds')) else table_ids end,
    history = coalesce(p->'history', history), updated_at = now()
  where id = p_id
  returning * into r;
  return r;
end $$;

revoke all on function insert_reservation_checked(jsonb, int) from public, anon, authenticated;
revoke all on function update_reservation_checked(text, jsonb, int) from public, anon, authenticated;
grant execute on function insert_reservation_checked(jsonb, int) to service_role;
grant execute on function update_reservation_checked(text, jsonb, int) to service_role;

-- Retención: borrar conversaciones antiguas (también se lanza desde /api/cron/retention)
create or replace function purge_conversations_before(p_before timestamptz)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from conversations where last_message_at < p_before;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function purge_conversations_before(timestamptz) from public, anon, authenticated;
grant execute on function purge_conversations_before(timestamptz) to service_role;

-- Almacenamiento de fotos de la carta (bucket público de solo lectura)
insert into storage.buckets (id, name, public) values ('carta', 'carta', true) on conflict (id) do nothing;
