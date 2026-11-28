import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useData } from '../../lib/hooks.js';
import { RESERVATION_STATUSES, STATUS_LABELS, ACTIVE_STATUSES } from '../../../core/constants.js';
import { shiftForTime, occupancyByShift, slotsForShift } from '../../../core/availability.js';
import { addDays, formatDateEs, todayISO, weekday } from '../../../core/util.js';
import { Icon } from '../../components/art.jsx';
import { Button, ErrorBox, Field, Input, Modal, Select, Spinner, StatusBadge, Textarea, cx, useToast, DemoPill, askConfirm } from '../../components/ui.jsx';
import { AdminTitle, Card } from './AdminLayout.jsx';
import { OccupancyBar } from './Dashboard.jsx';

const monday = (d) => { let x = d; while (weekday(x) !== 1) x = addDays(x, -1); return x; };
const DOW = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DOT = { pendiente: 'bg-oro', confirmada: 'bg-emerald-600', rechazada: 'bg-red-600', cancelada: 'bg-carbon/30', finalizada: 'bg-turquesa' };

function range(view, anchor) {
  if (view === 'dia') return { from: anchor, to: anchor };
  if (view === 'semana') { const m = monday(anchor); return { from: m, to: addDays(m, 6) }; }
  if (view === 'mes') { const first = anchor.slice(0, 8) + '01'; const m = monday(first); return { from: m, to: addDays(m, 41), first }; }
  return { from: anchor, to: addDays(anchor, 60) };
}

export default function Reservas() {
  const [sp, setSp] = useSearchParams();
  const [view, setView] = useState(sp.get('fecha') ? 'dia' : 'lista');
  const [anchor, setAnchor] = useState(sp.get('fecha') || todayISO());
  const [statuses, setStatuses] = useState(sp.get('estado') ? [sp.get('estado')] : []);
  const [q, setQ] = useState('');
  const r = range(view, anchor);
  const cfg = useData(() => api.admin.config(), []);
  const list = useData(() => api.admin.reservations({ from: r.from, to: r.to, q: q || undefined }), [r.from, r.to, q], { interval: 15000 });
  const items = (list.data || []).filter((x) => !statuses.length || statuses.includes(x.status));
  const openId = sp.get('id');
  const creating = sp.get('nueva') === '1';
  const close = () => { const p = new URLSearchParams(sp); p.delete('id'); p.delete('nueva'); setSp(p, { replace: true }); };
  const open = (id) => { const p = new URLSearchParams(sp); p.set('id', id); setSp(p); };

  const step = (n) => setAnchor(view === 'mes' ? (() => { const [y, m] = anchor.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 10); })() : addDays(anchor, n * (view === 'semana' ? 7 : view === 'lista' ? 30 : 1)));

  return (
    <>
      <AdminTitle title="Reservas" actions={<Button size="sm" onClick={() => setSp({ nueva: '1' })}><Icon.Plus />Nueva reserva</Button>}>
        Calendario por día, semana y mes. Ninguna acción puede superar la capacidad configurada.
      </AdminTitle>

      <div className="mb-4 space-y-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-niebla">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full bg-niebla p-1">
            {[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes'], ['lista', 'Lista']].map(([k, l]) => (
              <button key={k} onClick={() => setView(k)} className={cx('rounded-full px-3 py-1 text-sm font-semibold', view === k ? 'bg-white text-turquesa-800 shadow' : 'text-carbon/70')}>{l}</button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button className="rounded-full p-2 hover:bg-niebla" onClick={() => step(-1)} aria-label="Anterior"><Icon.ChevronL /></button>
            <input type="date" value={anchor} onChange={(e) => e.target.value && setAnchor(e.target.value)} className="rounded-lg border border-niebla px-2 py-1 text-sm" aria-label="Fecha" />
            <button className="rounded-full p-2 hover:bg-niebla" onClick={() => step(1)} aria-label="Siguiente"><Icon.ChevronR /></button>
            <Button size="sm" variant="ghost" onClick={() => setAnchor(todayISO())}>Hoy</Button>
          </div>
          <label className="relative ml-auto w-full sm:w-56">
            <Icon.Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-carbon/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o código…" className="w-full rounded-full border border-niebla py-1.5 pl-8 pr-3 text-sm" />
          </label>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {RESERVATION_STATUSES.map((s) => (
            <button key={s} onClick={() => setStatuses(statuses.includes(s) ? statuses.filter((x) => x !== s) : [...statuses, s])} aria-pressed={statuses.includes(s)}
              className={cx('flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1', statuses.includes(s) ? 'bg-carbon text-white ring-carbon' : 'bg-white ring-niebla')}>
              <span className={cx('h-2 w-2 rounded-full', DOT[s])} />{STATUS_LABELS[s]}
            </button>
          ))}
          {statuses.length > 0 && <button className="text-xs font-semibold underline" onClick={() => setStatuses([])}>Todos</button>}
        </div>
      </div>

      <ErrorBox error={list.error} onRetry={list.reload} />
      {(!list.data || !cfg.data) ? <Spinner /> : (
        <>
          {view === 'dia' && <DayView date={anchor} items={items} cfg={cfg.data} onOpen={open} all={list.data} />}
          {view === 'semana' && <WeekView from={r.from} items={items} cfg={cfg.data} onOpen={open} onDay={(d) => { setAnchor(d); setView('dia'); }} />}
          {view === 'mes' && <MonthView from={r.from} first={r.first} items={items} cfg={cfg.data} onDay={(d) => { setAnchor(d); setView('dia'); }} />}
          {view === 'lista' && <ListView items={items} onOpen={open} />}
        </>
      )}

      {openId && cfg.data && <Detail id={openId} cfg={cfg.data} onClose={close} />}
      {creating && cfg.data && (
        <Modal open title="Nueva reserva" onClose={close} wide>
          <ReservationForm cfg={cfg.data} initial={{ name: '', phone: '', email: '', date: anchor, time: '', partySize: 2, zone: 'interior', notes: '', adminNotes: '' }}
            onSaved={(res) => { close(); setAnchor(res.reservation?.date || anchor); }} />
        </Modal>
      )}
    </>
  );
}

function ResRow({ r, onOpen, showDate }) {
  return (
    <button onClick={() => onOpen(r.id)} className="flex w-full items-center gap-3 rounded-xl bg-white px-3 py-2.5 text-left ring-1 ring-niebla hover:ring-turquesa/50">
      <div className="w-14 shrink-0 text-center"><p className="font-bold">{r.time}</p>{showDate && <p className="text-[11px] text-carbon/55">{r.date.slice(8)}/{r.date.slice(5, 7)}</p>}</div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{r.name} {r.isDemo && <DemoPill />}</p>
        <p className="truncate text-xs text-carbon/60">{r.partySize} pax · {r.zone} · {(r.tableIds || []).join('+') || 'sin mesa'} · {r.origin}{r.notes ? ' · 📝' : ''}</p>
      </div>
      <StatusBadge status={r.status} />
    </button>
  );
}

function DayView({ date, items, cfg, onOpen, all }) {
  const occ = occupancyByShift(cfg, all.filter((r) => r.date === date), date);
  const shifts = cfg.shifts.filter((s) => (cfg.hours.weekly[String(weekday(date))] || []).includes(s.id));
  const other = items.filter((r) => r.date === date && !shiftForTime(cfg, date, r.time));
  return (
    <div className="space-y-4">
      <h2 className="font-serif text-2xl font-semibold capitalize">{formatDateEs(date)}</h2>
      {!shifts.length && <p className="rounded-xl bg-niebla px-3 py-2 text-sm">Día sin turnos abiertos.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        {shifts.map((s) => {
          const o = occ.find((x) => x.shiftId === s.id);
          const rs = items.filter((r) => r.date === date && shiftForTime(cfg, date, r.time)?.id === s.id);
          const busy = new Set(all.filter((r) => r.date === date && ACTIVE_STATUSES.includes(r.status) && shiftForTime(cfg, date, r.time)?.id === s.id).flatMap((r) => r.tableIds));
          return (
            <Card key={s.id} title={`${s.name} · ${s.start}–${s.end}`}>
              {o && <OccupancyBar o={o} />}
              <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Mesas">
                {cfg.tables.filter((t) => t.active !== false).map((t) => (
                  <span key={t.id} title={`${t.name} · ${t.capacity} pax`} className={cx('rounded-lg px-2 py-1 text-[11px] font-bold', busy.has(t.id) ? 'bg-turquesa text-white' : 'bg-niebla text-carbon/60')}>{t.id}·{t.capacity}</span>
                ))}
              </div>
              <div className="mt-3 space-y-2">{rs.map((r) => <ResRow key={r.id} r={r} onOpen={onOpen} />)}{!rs.length && <p className="text-sm text-carbon/50">Sin reservas en este turno.</p>}</div>
            </Card>
          );
        })}
      </div>
      {other.length > 0 && <Card title="Fuera de turno">{other.map((r) => <ResRow key={r.id} r={r} onOpen={onOpen} />)}</Card>}
    </div>
  );
}

function WeekView({ from, items, cfg, onOpen, onDay }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  return (
    <div className="grid gap-3 md:grid-cols-7">
      {days.map((d, i) => {
        const rs = items.filter((r) => r.date === d);
        const open = (cfg.hours.weekly[String(weekday(d))] || []).length > 0;
        return (
          <div key={d} className={cx('rounded-2xl p-2 ring-1', d === todayISO() ? 'bg-oro-100/60 ring-oro' : 'bg-white ring-niebla', !open && 'opacity-60')}>
            <button onClick={() => onDay(d)} className="mb-2 w-full text-left"><p className="text-xs font-bold text-carbon/60">{DOW[i]}</p><p className="font-serif text-2xl font-semibold">{Number(d.slice(8))}</p></button>
            {!open && <p className="text-xs text-carbon/50">Cerrado</p>}
            <div className="space-y-1.5">
              {rs.map((r) => (
                <button key={r.id} onClick={() => onOpen(r.id)} className="flex w-full items-center gap-1.5 rounded-lg bg-marfil px-2 py-1 text-left text-xs ring-1 ring-niebla hover:ring-turquesa">
                  <span className={cx('h-2 w-2 shrink-0 rounded-full', DOT[r.status])} /><b>{r.time}</b><span className="truncate">{r.name.split(' ')[0]} · {r.partySize}</span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MonthView({ from, first, items, cfg, onDay }) {
  const days = Array.from({ length: 42 }, (_, i) => addDays(from, i));
  const month = first.slice(0, 7);
  return (
    <div>
      <h2 className="mb-2 font-serif text-2xl font-semibold capitalize">{new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(first + 'T00:00:00Z'))}</h2>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-carbon/60">{DOW.map((d) => <div key={d}>{d}</div>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((d) => {
          const rs = items.filter((r) => r.date === d && ACTIVE_STATUSES.includes(r.status));
          const occ = occupancyByShift(cfg, items.filter((r) => r.date === d), d);
          const pend = rs.filter((r) => r.status === 'pendiente').length;
          return (
            <button key={d} onClick={() => onDay(d)} className={cx('min-h-[72px] rounded-xl p-1.5 text-left ring-1 transition hover:ring-turquesa sm:min-h-[92px]', d.slice(0, 7) !== month ? 'bg-transparent text-carbon/30 ring-transparent' : d === todayISO() ? 'bg-oro-100 ring-oro' : 'bg-white ring-niebla')}>
              <p className="text-sm font-bold">{Number(d.slice(8))}</p>
              {occ.map((o) => (
                <div key={o.shiftId} className="mt-0.5 hidden items-center gap-1 text-[10px] sm:flex">
                  <span className="w-9 truncate">{o.name}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-niebla"><span className={cx('block h-full', o.pct > 85 ? 'bg-red-600' : o.pct > 60 ? 'bg-oro' : 'bg-turquesa')} style={{ width: Math.min(100, o.pct) + '%' }} /></span>
                </div>
              ))}
              {rs.length > 0 && <p className="mt-0.5 text-[10px] font-semibold text-turquesa-800">{rs.length} res.{pend ? <span className="text-[#7a5b00]"> · {pend} pend.</span> : ''}</p>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ListView({ items, onOpen }) {
  if (!items.length) return <p className="rounded-2xl bg-white p-8 text-center text-sm text-carbon/50 ring-1 ring-niebla">No hay reservas con esos filtros.</p>;
  return <div className="space-y-2">{items.map((r) => <ResRow key={r.id} r={r} onOpen={onOpen} showDate />)}</div>;
}

function Detail({ id, cfg, onClose }) {
  const toast = useToast();
  const { data: list, reload } = useData(() => api.admin.reservations({}), [id]);
  const r = (list || []).find((x) => x.id === id);
  const [edit, setEdit] = useState(false);
  const [err, setErr] = useState(null);
  const [note, setNote] = useState('');
  const act = async (status) => {
    setErr(null);
    try { await api.admin.setStatus(id, status, note); toast(`Reserva ${STATUS_LABELS[status].toLowerCase()}`); setNote(''); reload(); } catch (e) { setErr(e); }
  };
  const anonymize = async () => {
    if (!await askConfirm('Se borrarán nombre, teléfono, email y notas de esta reserva. No se puede deshacer. ¿Continuar?')) return;
    try { await api.admin.anonymize(id); toast('Datos personales suprimidos'); reload(); } catch (e) { setErr(e); }
  };
  return (
    <Modal open onClose={onClose} title={r ? `${r.name}` : 'Reserva'} wide>
      {!r ? <Spinner /> : edit ? (
        <ReservationForm cfg={cfg} initial={r} editingId={r.id} onSaved={() => { setEdit(false); reload(); }} onCancel={() => setEdit(false)} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2"><StatusBadge status={r.status} /><span className="font-mono text-sm">{r.code}</span><span className="rounded-full bg-niebla px-2 py-0.5 text-xs font-semibold">origen: {r.origin}</span>{r.isDemo && <DemoPill>Dato demo</DemoPill>}</div>
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-carbon/55">Día</dt><dd className="font-semibold capitalize">{formatDateEs(r.date)}</dd></div>
            <div><dt className="text-carbon/55">Hora</dt><dd className="font-semibold">{r.time}</dd></div>
            <div><dt className="text-carbon/55">Comensales</dt><dd className="font-semibold">{r.partySize}</dd></div>
            <div><dt className="text-carbon/55">Zona / mesas</dt><dd className="font-semibold capitalize">{r.zone} · {(r.tableIds || []).join('+') || '—'}</dd></div>
            <div><dt className="text-carbon/55">Teléfono</dt><dd className="font-semibold">{r.phone ? <a className="underline" href={'tel:' + r.phone}>{r.phone}</a> : '—'}</dd></div>
            <div className="col-span-2"><dt className="text-carbon/55">Email</dt><dd className="truncate font-semibold">{r.email || '—'}</dd></div>
          </dl>
          {r.notes && <p className="rounded-xl bg-turquesa-50 p-3 text-sm"><b>Observaciones del cliente:</b> {r.notes}</p>}
          {r.adminNotes && <p className="rounded-xl bg-niebla p-3 text-sm"><b>Nota interna:</b> {r.adminNotes}</p>}
          <ErrorBox error={err} />
          {r.status !== 'finalizada' && (
            <div className="space-y-2 rounded-2xl bg-marfil p-3 ring-1 ring-niebla">
              <Input placeholder="Nota para el historial (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                {r.status === 'pendiente' && <><Button size="sm" variant="turquesa" onClick={() => act('confirmada')}><Icon.Check />Confirmar</Button><Button size="sm" variant="outline" onClick={() => act('rechazada')}>Rechazar</Button></>}
                {r.status === 'confirmada' && <Button size="sm" variant="turquesa" onClick={() => act('finalizada')}>Marcar finalizada</Button>}
                {ACTIVE_STATUSES.includes(r.status) && <Button size="sm" variant="ghost" onClick={() => act('cancelada')}>Cancelar</Button>}
                {['rechazada', 'cancelada'].includes(r.status) && r.phone && <Button size="sm" variant="outline" onClick={() => act('pendiente')}>Reactivar (comprueba mesa)</Button>}
                {ACTIVE_STATUSES.includes(r.status) && <Button size="sm" variant="ghost" onClick={() => setEdit(true)}><Icon.Edit />Editar</Button>}
              </div>
              {!cfg.capacityValidated && r.status === 'pendiente' && <p className="text-[11px] text-carbon/55">Confírmala solo si la mesa existe de verdad: la capacidad actual es de demostración.</p>}
            </div>
          )}
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-carbon/55">Historial</h3>
            <ol className="space-y-1.5 border-l-2 border-niebla pl-3 text-sm">
              {(r.history || []).slice().reverse().map((h, i) => (
                <li key={i}><span className="font-semibold">{h.action}</span> <span className="text-carbon/55">· {new Date(h.at).toLocaleString('es-ES')} · {h.by}</span>{h.note && <p className="text-carbon/70">{h.note}</p>}</li>
              ))}
            </ol>
          </div>
          {r.phone && <button onClick={anonymize} className="text-xs font-semibold text-red-700 underline">RGPD: suprimir datos personales de esta reserva</button>}
        </div>
      )}
    </Modal>
  );
}

export function ReservationForm({ cfg, initial, editingId, onSaved, onCancel }) {
  const toast = useToast();
  const [f, setF] = useState({ ...initial, tableIds: [] });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'number' ? Number(e.target.value) : e.target.value });
  const av = useData(() => (f.date ? api.admin.availability({ date: f.date, partySize: f.partySize, zone: f.zone }) : Promise.resolve(null)), [f.date, f.partySize, f.zone]);
  const times = useMemo(() => {
    const shifts = cfg.shifts.filter((s) => (cfg.hours.weekly[String(weekday(f.date || todayISO()))] || []).includes(s.id));
    return shifts.flatMap((s) => slotsForShift(cfg, s).map((t) => ({ t, s: s.name })));
  }, [cfg, f.date]);
  const free = (t) => av.data?.slots?.find((x) => x.time === t)?.zones?.[f.zone];
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      const body = { ...f, tableIds: f.tableIds.length ? f.tableIds : undefined };
      const out = editingId ? await api.admin.updateReservation(editingId, body) : await api.admin.createReservation(body);
      toast(editingId ? 'Reserva actualizada' : 'Reserva creada (pendiente de confirmar)');
      onSaved?.(out);
    } catch (ex) { setErr(ex); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nombre y apellidos" required error={err?.fields?.name}><Input value={f.name} onChange={set('name')} /></Field>
        <Field label="Teléfono" required error={err?.fields?.phone}><Input type="tel" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Email" error={err?.fields?.email}><Input type="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Fecha" required><Input type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Comensales" required><Input type="number" min={1} max={40} value={f.partySize} onChange={set('partySize')} /></Field>
        <Field label="Zona" required>
          <Select value={f.zone} onChange={set('zone')}>{cfg.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</Select>
        </Field>
        <Field label="Hora" required hint="✓ = hay mesa libre en esa zona (sin contar esta reserva si la editas)">
          <Select value={f.time} onChange={set('time')}>
            <option value="">Elige hora</option>
            {times.map(({ t, s }) => <option key={t} value={t}>{t} · {s} {free(t) ? '✓' : '— completo'}</option>)}
          </Select>
        </Field>
        <Field label="Mesas (opcional)" hint="Si no eliges, el sistema asigna la mejor libre.">
          <div className="flex flex-wrap gap-1.5">
            {cfg.tables.filter((t) => t.zone === f.zone && t.active !== false).map((t) => (
              <label key={t.id} className={cx('cursor-pointer rounded-lg px-2 py-1 text-xs font-bold ring-1', f.tableIds.includes(t.id) ? 'bg-turquesa text-white ring-turquesa' : 'bg-white ring-niebla')}>
                <input type="checkbox" className="sr-only" checked={f.tableIds.includes(t.id)} onChange={() => setF({ ...f, tableIds: f.tableIds.includes(t.id) ? f.tableIds.filter((x) => x !== t.id) : [...f.tableIds, t.id] })} />{t.id}·{t.capacity}
              </label>
            ))}
          </div>
        </Field>
      </div>
      <Field label="Observaciones del cliente"><Textarea value={f.notes} onChange={set('notes')} /></Field>
      <Field label="Nota interna (solo personal)"><Textarea value={f.adminNotes} onChange={set('adminNotes')} className="min-h-[60px]" /></Field>
      <ErrorBox error={err} />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</Button>
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>}
      </div>
    </form>
  );
}
