import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, MODE } from '../../lib/api.js';
import { useData } from '../../lib/hooks.js';
import { useSeo } from '../../lib/seo.js';
import { RULE_MESSAGES } from '../../../core/availability.js';
import { formatDateEs, todayISO, weekday } from '../../../core/util.js';
import { Icon, Ill } from '../../components/art.jsx';
import { Button, ErrorBox, Field, Input, Spinner, StatusBadge, Textarea, cx, useToast, askConfirm } from '../../components/ui.jsx';
import { useConfig, waLink } from '../../components/PublicLayout.jsx';
import { PageHead } from './Content.jsx';

const DOW = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

/** Selector de comensales + zona + fecha + hora con disponibilidad REAL. */
export function SlotPicker({ value, onChange, cfg, own }) {
  const isOwn = (t) => own && own.date === value.date && own.time === t;
  const { partySize, zone, date, time } = value;
  const max = cfg?.rules?.maxPartySize || 10;
  const range = useData(() => api.public.availabilityRange({ from: todayISO(), days: 21, partySize, zone }), [partySize, zone], { interval: 30000 });
  const day = useData(() => (date ? api.public.availability({ date, partySize, zone }) : Promise.resolve(null)), [date, partySize, zone], { interval: 20000 });
  const set = (k, v) => onChange({ ...value, [k]: v, ...(k !== 'time' ? { time: k === 'date' || k === 'zone' || k === 'partySize' ? '' : time } : {}) });

  // si la hora elegida deja de estar libre, se borra
  useEffect(() => {
    if (time && !isOwn(time) && day.data?.slots && !day.data.slots.find((s) => s.time === time && s.zones[zone])) onChange({ ...value, time: '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day.data]);

  const shifts = useMemo(() => {
    const g = {};
    for (const s of day.data?.slots || []) (g[s.shiftName] ||= []).push(s);
    return Object.entries(g);
  }, [day.data]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-semibold">Comensales</p>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Menos" onClick={() => partySize > 1 && set('partySize', partySize - 1)} className="h-11 w-11 rounded-full bg-white text-xl font-bold ring-1 ring-niebla">−</button>
            <span className="min-w-[4.5rem] text-center font-serif text-3xl font-semibold" aria-live="polite">{partySize} <span className="text-base font-sans font-normal text-carbon/60">pers.</span></span>
            <button type="button" aria-label="Más" onClick={() => partySize < max && set('partySize', partySize + 1)} className="h-11 w-11 rounded-full bg-white text-xl font-bold ring-1 ring-niebla">+</button>
          </div>
          <p className="mt-1 text-xs text-carbon/55">Más de {max}? <a className="underline" href={waLink(cfg, `Hola, quería reservar para un grupo de más de ${max} personas`)} target="_blank" rel="noopener">Escríbenos</a>.</p>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">Zona</p>
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {(cfg?.zones || []).map((z) => (
              <button type="button" role="radio" aria-checked={zone === z.id} key={z.id} onClick={() => set('zone', z.id)}
                className={cx('rounded-2xl px-3 py-3 text-left ring-2 transition', zone === z.id ? 'bg-turquesa text-marfil ring-turquesa' : 'bg-white ring-niebla hover:ring-turquesa/40')}>
                <span className="block font-serif text-xl font-semibold">{z.name}</span>
                <span className={cx('text-xs', zone === z.id ? 'text-marfil/80' : 'text-carbon/55')}>{z.id === 'terraza' ? 'En la plaza' : 'Comedor'}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold">Fecha</p>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {(range.data || []).map((d) => {
            const dis = !d.available;
            return (
              <button type="button" key={d.date} disabled={dis} onClick={() => set('date', d.date)} aria-pressed={date === d.date}
                aria-label={`${formatDateEs(d.date)}${dis ? (d.open ? ', completo' : ', cerrado') : ''}`}
                className={cx('flex w-14 shrink-0 flex-col items-center rounded-2xl py-2 ring-1 transition', date === d.date ? 'bg-oro ring-oro' : dis ? 'bg-niebla/60 text-carbon/35 ring-transparent' : 'bg-white ring-niebla hover:ring-turquesa/50')}>
                <span className="text-[11px] font-bold">{DOW[weekday(d.date)]}</span>
                <span className="font-serif text-2xl font-semibold leading-none">{Number(d.date.slice(8))}</span>
                <span className="text-[10px]">{dis ? (d.open ? 'lleno' : 'cerrado') : new Intl.DateTimeFormat('es', { month: 'short', timeZone: 'UTC' }).format(new Date(d.date + 'T00:00:00Z'))}</span>
              </button>
            );
          })}
          {range.loading && !range.data && <Spinner label="Consultando fechas…" />}
        </div>
        <label className="mt-2 inline-flex items-center gap-2 text-xs text-carbon/60">Otra fecha:
          <input type="date" min={todayISO()} value={date || ''} onChange={(e) => set('date', e.target.value)} className="rounded-lg border border-niebla bg-white px-2 py-1 text-sm" />
        </label>
      </div>

      {date && (
        <div>
          <p className="mb-2 text-sm font-semibold">Hora · <span className="font-normal capitalize text-carbon/70">{formatDateEs(date)}</span></p>
          {day.loading && !day.data && <Spinner label="Comprobando mesas libres…" />}
          {day.data && !day.data.open && <p className="rounded-xl bg-niebla px-3 py-2 text-sm">{RULE_MESSAGES[day.data.reason] || 'Ese día no abrimos.'}</p>}
          {shifts.map(([name, slots]) => (
            <div key={name} className="mb-3">
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-turquesa">{name}</p>
              <div className="grid grid-cols-4 gap-2 xs:grid-cols-5 sm:grid-cols-8">
                {slots.map((s) => {
                  const ok = !!s.zones[zone] || isOwn(s.time);
                  return (
                    <button type="button" key={s.time} disabled={!ok} onClick={() => set('time', s.time)} aria-pressed={time === s.time}
                      className={cx('rounded-xl py-2 text-sm font-bold ring-1 transition', time === s.time ? 'bg-turquesa text-marfil ring-turquesa' : ok ? 'bg-white ring-niebla hover:ring-turquesa' : 'bg-niebla/50 text-carbon/30 line-through ring-transparent')}>
                      {s.time}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {day.data?.open && !day.data.slots.some((s) => s.zones[zone]) && <p className="text-sm text-carbon/70">No quedan huecos en {zone} ese día para {partySize}. Prueba la otra zona u otra fecha.</p>}
          {own && <p className="mt-2 text-xs text-carbon/55">Tu hora actual ({own.time}) sigue disponible para ti; el sistema comprobará el sitio al guardar.</p>}
        </div>
      )}
    </div>
  );
}

export default function Reservas() {
  useSeo('Reservar mesa', 'Reserva tu mesa en La Gabriela, restaurante con terraza en Jerez. Consulta disponibilidad real y haz tu solicitud online sin llamar.');
  const cfg = useConfig();
  const toast = useToast();
  const [slot, setSlot] = useState({ partySize: 2, zone: 'terraza', date: '', time: '' });
  const [f, setF] = useState({ name: '', phone: '', email: '', notes: '', consent: false, website: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [done, setDone] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null); setErrors({});
    if (!slot.date || !slot.time) { setErr({ message: 'Elige fecha y hora disponibles.' }); return; }
    setBusy(true);
    try {
      const out = await api.public.createReservation({ ...slot, ...f });
      setDone(out);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (ex) {
      setErrors(ex.fields || {});
      setErr(ex);
      if (ex.code === 'sin_disponibilidad') setSlot((s) => ({ ...s, time: '' }));
    } finally { setBusy(false); }
  };

  if (done) {
    const r = done.reservation;
    const manage = `${window.location.origin}${MODE === 'local' ? window.location.pathname + '#' : ''}/reserva/${done.token}`;
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-3xl bg-white p-6 ring-1 ring-niebla sm:p-8">
          <Ill.Cazo className="h-12 w-12 text-oro-600" />
          <h1 className="mt-3 font-serif text-4xl font-semibold text-turquesa-800">¡Solicitud recibida!</h1>
          <p className="mt-2 text-carbon/75">{r.status === 'confirmada' ? 'Tu reserva está confirmada.' : 'Tu solicitud está pendiente: el equipo la revisa y te confirmamos lo antes posible. Hasta entonces no está confirmada.'}</p>
          <dl className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-turquesa-50 p-4 text-sm">
            <div><dt className="text-carbon/60">Código</dt><dd className="font-mono text-lg font-bold">{r.code}</dd></div>
            <div><dt className="text-carbon/60">Estado</dt><dd><StatusBadge status={r.status} /></dd></div>
            <div><dt className="text-carbon/60">Día</dt><dd className="font-semibold capitalize">{formatDateEs(r.date)}</dd></div>
            <div><dt className="text-carbon/60">Hora</dt><dd className="font-semibold">{r.time}</dd></div>
            <div><dt className="text-carbon/60">Comensales</dt><dd className="font-semibold">{r.partySize}</dd></div>
            <div><dt className="text-carbon/60">Zona</dt><dd className="font-semibold capitalize">{r.zone}</dd></div>
          </dl>
          <div className="mt-6 rounded-2xl border border-oro/50 bg-oro-100/50 p-4 text-sm">
            <p className="font-bold">Guarda este enlace privado</p>
            <p className="text-carbon/70">Con él puedes consultar, modificar o cancelar tu reserva. No lo compartas.</p>
            <div className="mt-2 flex gap-2">
              <input readOnly value={manage} className="min-w-0 flex-1 rounded-lg border border-niebla bg-white px-2 py-1.5 font-mono text-xs" onFocus={(e) => e.target.select()} />
              <Button size="sm" variant="turquesa" onClick={async () => { try { await navigator.clipboard.writeText(manage); toast('Enlace copiado'); } catch { toast('Selecciona el enlace y cópialo', 'error'); } }}>Copiar</Button>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button as={Link} to={`/reserva/${done.token}`}>Ver mi reserva</Button>
            <Button as={Link} to="/carta" variant="outline">Mirar la carta</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHead kicker="Sin llamadas" title="Reserva tu mesa" icon={Ill.Cazuela}>Elige día y hora entre los huecos libres. Te confirmamos la reserva en cuanto la revisemos.</PageHead>
      <form onSubmit={submit} className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-5" noValidate>
        <section className="min-w-0 rounded-3xl bg-white p-5 ring-1 ring-niebla sm:p-6 lg:col-span-3">
          <h2 className="mb-4 font-serif text-2xl font-semibold text-turquesa-800"><span className="mr-2 rounded-full bg-oro px-2.5 text-lg text-carbon">1</span>Mesa</h2>
          {cfg ? <SlotPicker value={slot} onChange={setSlot} cfg={cfg} /> : <Spinner />}
        </section>
        <section className="min-w-0 space-y-4 rounded-3xl bg-white p-5 ring-1 ring-niebla sm:p-6 lg:col-span-2">
          <h2 className="font-serif text-2xl font-semibold text-turquesa-800"><span className="mr-2 rounded-full bg-oro px-2.5 text-lg text-carbon">2</span>Tus datos</h2>
          {slot.date && slot.time && (
            <p className="rounded-2xl bg-turquesa-50 px-3 py-2 text-sm"><b className="capitalize">{formatDateEs(slot.date)}</b> a las <b>{slot.time}</b> · {slot.partySize} pers. · {slot.zone}</p>
          )}
          <Field label="Nombre y apellidos" required error={errors.name}><Input autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
          <Field label="Teléfono" required error={errors.phone} hint="Para confirmarte la reserva."><Input type="tel" autoComplete="tel" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} required placeholder="600 000 000" /></Field>
          <Field label="Correo electrónico (opcional)" error={errors.email}><Input type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Observaciones" hint="Alergias, trona, celebración…"><Textarea value={f.notes} maxLength={600} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} className="hidden" aria-hidden="true" />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} className="mt-1 h-4 w-4 accent-turquesa" />
            <span>He leído la <Link to="/privacidad" className="font-semibold underline" target="_blank">política de privacidad</Link> y acepto que se usen mis datos para gestionar esta reserva.<span className="text-red-700"> *</span>
              {errors.consent && <span className="block text-xs font-semibold text-red-700">{errors.consent}</span>}</span>
          </label>
          {cfg?.rules?.conditions && <p className="text-xs text-carbon/60">{cfg.rules.conditions}</p>}
          {err && (
            <div>
              <ErrorBox error={err} />
              {err.alternatives?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">{err.alternatives.map((a) => (
                  <Button key={a.time + a.zone} size="sm" variant="outline" type="button" onClick={() => { setSlot({ ...slot, time: a.time, zone: a.zone }); setErr(null); }}>{a.time} · {a.zone}</Button>
                ))}</div>
              )}
            </div>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? 'Enviando…' : 'Solicitar reserva'}</Button>
          <p className="text-center text-xs text-carbon/55">¿Prefieres hablar? <a className="underline" href={waLink(cfg)} target="_blank" rel="noopener">WhatsApp</a> · <a className="underline" href={'tel:+34' + (cfg?.restaurant?.phones?.[0] || '').replace(/\D/g, '')}>Llamar</a></p>
        </section>
      </form>
    </>
  );
}

export function GestionReserva() {
  useSeo('Tu reserva', '');
  const { token } = useParams();
  const cfg = useConfig();
  const toast = useToast();
  const { data: r, error, loading, reload } = useData(() => api.public.getReservation(token), [token], { interval: 30000 });
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  if (loading && !r) return <Spinner />;
  if (error && !r) return <div className="mx-auto max-w-xl px-4 py-16"><ErrorBox error={error} /><Button as={Link} to="/reservas" className="mt-4">Hacer una reserva</Button></div>;

  const cancel = async () => {
    if (!await askConfirm('¿Seguro que quieres cancelar la reserva?')) return;
    setBusy(true);
    try { await api.public.cancelReservation(token); toast('Reserva cancelada'); reload(); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const save = async () => {
    setBusy(true); setErr(null);
    try { await api.public.modifyReservation(token, edit); toast('Cambio enviado: queda pendiente de confirmar'); setEdit(null); reload(); } catch (e) { setErr(e); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-turquesa">Reserva {r.code}</p>
      <h1 className="mt-1 font-serif text-4xl font-semibold text-turquesa-800">Hola, {r.name.split(' ')[0]}</h1>
      {r.isDemo && <p className="mt-2 text-xs font-semibold text-[#7a5b00]">Reserva de demostración</p>}
      <div className="mt-6 rounded-3xl bg-white p-5 ring-1 ring-niebla">
        <div className="flex items-center justify-between"><span className="text-sm text-carbon/60">Estado</span><StatusBadge status={r.status} /></div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><dt className="text-carbon/60">Día</dt><dd className="font-semibold capitalize">{formatDateEs(r.date)}</dd></div>
          <div><dt className="text-carbon/60">Hora</dt><dd className="font-semibold">{r.time}</dd></div>
          <div><dt className="text-carbon/60">Personas</dt><dd className="font-semibold">{r.partySize}</dd></div>
          <div><dt className="text-carbon/60">Zona</dt><dd className="font-semibold capitalize">{r.zone}</dd></div>
        </dl>
        {r.notes && <p className="mt-3 text-sm text-carbon/70">“{r.notes}”</p>}
        {r.status === 'pendiente' && <p className="mt-4 rounded-xl bg-oro-100 px-3 py-2 text-sm">Pendiente de confirmación por el restaurante.</p>}
        {err && <div className="mt-4"><ErrorBox error={err} /></div>}
        {!edit && (
          <div className="mt-5 flex flex-wrap gap-2">
            {r.canModify && <Button variant="outline" onClick={() => setEdit({ partySize: r.partySize, zone: r.zone, date: r.date, time: r.time, notes: r.notes })}><Icon.Edit />Modificar</Button>}
            {r.canCancel && <Button variant="danger" onClick={cancel} disabled={busy}>Cancelar reserva</Button>}
            {!r.canModify && r.canCancel && <p className="w-full text-xs text-carbon/60">Quedan menos de {r.cancelLimitMinutes} minutos: para cambios, llámanos.</p>}
          </div>
        )}
      </div>
      {edit && (
        <div className="mt-6 rounded-3xl bg-white p-5 ring-1 ring-niebla">
          <h2 className="mb-4 font-serif text-2xl font-semibold text-turquesa-800">Modificar reserva</h2>
          <SlotPicker value={edit} onChange={setEdit} cfg={cfg} own={{ date: r.date, time: r.time }} />
          <Field label="Observaciones" className="mt-4"><Textarea value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
          <div className="mt-4 flex gap-2">
            <Button onClick={save} disabled={busy || !edit.time}>Guardar cambios</Button>
            <Button variant="ghost" onClick={() => setEdit(null)}>Volver</Button>
          </div>
        </div>
      )}
    </div>
  );
}
