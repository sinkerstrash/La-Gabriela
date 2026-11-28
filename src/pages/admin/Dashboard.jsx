import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useData } from '../../lib/hooks.js';
import { formatDateEs, todayISO } from '../../../core/util.js';
import { Icon } from '../../components/art.jsx';
import { Button, ErrorBox, Spinner, StatusBadge, cx } from '../../components/ui.jsx';
import { AdminTitle, Card, IntegrationBadge, useAdmin } from './AdminLayout.jsx';

const Stat = ({ label, value, sub, tone = 'turquesa', to }) => (
  <Link to={to || '#'} className={cx('rounded-2xl p-4 shadow-sm ring-1 transition hover:-translate-y-0.5', tone === 'oro' ? 'bg-oro ring-oro' : 'bg-white ring-niebla')}>
    <p className="text-xs font-bold uppercase tracking-wide text-carbon/60">{label}</p>
    <p className="mt-1 font-serif text-4xl font-semibold text-turquesa-800">{value}</p>
    {sub && <p className="text-xs text-carbon/60">{sub}</p>}
  </Link>
);

export function OccupancyBar({ o }) {
  const pct = Math.min(100, o.pct);
  return (
    <div>
      <div className="flex justify-between text-sm"><span className="font-semibold">{o.name}</span><span className="text-carbon/60">{o.covers}/{o.capacity} pax · {o.count} reservas</span></div>
      <div className="mt-1 h-3 overflow-hidden rounded-full bg-niebla" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className={cx('h-full rounded-full', pct > 85 ? 'bg-red-600' : pct > 60 ? 'bg-oro' : 'bg-turquesa')} style={{ width: pct + '%' }} />
      </div>
      <div className="mt-1 flex gap-3 text-[11px] text-carbon/60">{o.zones.map((z) => <span key={z.zone}>{z.name}: {z.covers}/{z.capacity}</span>)}</div>
    </div>
  );
}

export default function Dashboard() {
  const { integrations } = useAdmin();
  const { data: d, error, loading, reload } = useData(() => api.admin.dashboard(todayISO()), [], { interval: 15000 });
  if (loading && !d) return <Spinner />;
  if (!d) return <ErrorBox error={error} onRetry={reload} />;
  return (
    <>
      <AdminTitle title="Buenas, equipo" actions={<Button as={Link} to="/admin/reservas?nueva=1" size="sm"><Icon.Plus />Nueva reserva</Button>}>
        <span className="capitalize">{formatDateEs(d.date)}</span>
      </AdminTitle>
      {(!d.flags.capacityValidated || d.flags.isDemo) && (
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-oro bg-oro-100/60 p-3 text-sm text-[#5f4700]">
          <Icon.Alert className="mt-0.5 h-5 w-5 shrink-0" />
          <p>Las mesas, el aforo y el horario son <b>datos de demostración</b>. Mientras la capacidad no esté validada, ninguna solicitud se confirma sola: todas quedan pendientes de revisión. <Link to="/admin/configuracion" className="font-bold underline">Revisar configuración</Link></p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Reservas hoy" value={d.counts.today} sub={`${d.counts.todayCovers} comensales`} to="/admin/reservas" />
        <Stat label="Pendientes" value={d.counts.pending} sub="por revisar" tone={d.counts.pending ? 'oro' : 'turquesa'} to="/admin/reservas?estado=pendiente" />
        <Stat label="Confirmadas hoy" value={d.counts.confirmedToday} to="/admin/reservas" />
        <Stat label="WhatsApp con persona" value={d.counts.humanQueue} sub="esperando al equipo" to="/admin/asistente" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Ocupación por turno · hoy" className="lg:col-span-2">
          {d.occupancy.length ? <div className="space-y-4">{d.occupancy.map((o) => <OccupancyBar key={o.shiftId} o={o} />)}</div> : <p className="text-sm text-carbon/60">Hoy no hay turnos abiertos.</p>}
        </Card>
        <Card title="Asistente" action={<Link to="/admin/asistente" className="text-sm font-semibold text-turquesa-700 underline">Abrir</Link>}>
          <ul className="space-y-2 text-sm">
            <li className="flex justify-between"><span>Estado</span><span className={cx('font-bold', d.assistant.enabled ? 'text-emerald-700' : 'text-red-700')}>{d.assistant.enabled ? 'Activo' : 'Desactivado'}</span></li>
            <li className="flex justify-between"><span>WhatsApp</span><IntegrationBadge s={integrations?.whatsapp} /></li>
            <li className="flex justify-between"><span>IA (Claude)</span><IntegrationBadge s={integrations?.anthropic} /></li>
            <li className="flex justify-between"><span>Mensajes 24 h</span><b>{d.assistant.messages24h}</b></li>
            <li className="flex justify-between"><span>Solicitudes generadas 24 h</span><b>{d.assistant.requests24h}</b></li>
            <li className="flex justify-between"><span>Transferidas a persona</span><b>{d.assistant.handoffs}</b></li>
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Próximas reservas" action={<Link to="/admin/reservas" className="text-sm font-semibold text-turquesa-700 underline">Ver todas</Link>}>
          <ul className="divide-y divide-niebla">
            {d.upcoming.map((r) => (
              <li key={r.id}>
                <Link to={`/admin/reservas?id=${r.id}&fecha=${r.date}`} className="flex items-center gap-3 py-2.5 hover:bg-turquesa-50/40">
                  <div className="w-16 shrink-0 text-center"><p className="font-bold">{r.time}</p><p className="text-[11px] text-carbon/55">{r.date.slice(8)}/{r.date.slice(5, 7)}</p></div>
                  <div className="min-w-0 flex-1"><p className="truncate font-semibold">{r.name}</p><p className="text-xs text-carbon/60">{r.partySize} pax · {r.zone} · {r.origin}</p></div>
                  <StatusBadge status={r.status} />
                </Link>
              </li>
            ))}
            {!d.upcoming.length && <li className="py-6 text-center text-sm text-carbon/50">Sin reservas próximas</li>}
          </ul>
        </Card>
        <Card title="Conversaciones recientes" action={<Link to="/admin/asistente" className="text-sm font-semibold text-turquesa-700 underline">Ver</Link>}>
          <ul className="divide-y divide-niebla">
            {d.conversations.map((c) => (
              <li key={c.id}><Link to={`/admin/asistente?c=${c.id}`} className="flex items-center gap-3 py-2.5">
                <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold', c.mode === 'humano' ? 'bg-oro' : 'bg-turquesa-50 text-turquesa-800')}>{c.mode === 'humano' ? 'TÚ' : 'IA'}</span>
                <div className="min-w-0 flex-1"><p className="truncate font-semibold">{c.name || c.phone}</p><p className="text-xs text-carbon/60">{c.mode === 'humano' ? 'Necesita a una persona' : 'Atiende el asistente'}{c.isDemo ? ' · demo' : ''}</p></div>
                {c.unread > 0 && <span className="rounded-full bg-turquesa px-2 text-xs font-bold text-white">{c.unread}</span>}
              </Link></li>
            ))}
            {!d.conversations.length && <li className="py-6 text-center text-sm text-carbon/50">Sin conversaciones</li>}
          </ul>
        </Card>
      </div>

      {d.errors.length > 0 && (
        <Card title="Últimos errores de integración" className="mt-4" action={<Link to="/admin/asistente?tab=errores" className="text-sm font-semibold underline">Ver</Link>}>
          <ul className="space-y-1 text-sm">{d.errors.map((e) => <li key={e.id} className="flex gap-2"><span className="rounded bg-red-50 px-1.5 text-xs font-bold text-red-800">{e.service}</span><span className="text-carbon/75">{e.message}</span></li>)}</ul>
        </Card>
      )}
    </>
  );
}
