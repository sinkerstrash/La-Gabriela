import { api } from '../../lib/api.js';
import { useData } from '../../lib/hooks.js';
import { Button, Spinner, cx, useToast } from '../../components/ui.jsx';
import { AdminTitle, Card } from './AdminLayout.jsx';

export default function Actividad() {
  const toast = useToast();
  const n = useData(() => api.admin.notifications(), [], { interval: 15000 });
  const a = useData(() => api.admin.audit(), [], { interval: 20000 });
  const read = async () => { await api.admin.readNotifications(); n.reload(); toast('Avisos marcados como leídos'); };
  return (
    <>
      <AdminTitle title="Actividad">Avisos de nuevas solicitudes y registro de acciones del personal (RGPD: trazabilidad de accesos y cambios).</AdminTitle>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Avisos" action={<Button size="sm" variant="ghost" onClick={read}>Marcar leídos</Button>}>
          {!n.data ? <Spinner /> : (
            <ul className="divide-y divide-niebla text-sm">
              {n.data.map((x) => (
                <li key={x.id} className={cx('flex gap-2 py-2', !x.read && 'font-semibold')}>
                  <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', x.read ? 'bg-niebla' : 'bg-oro')} />
                  <div><p>{x.text}</p><p className="text-xs font-normal text-carbon/50">{new Date(x.at).toLocaleString('es-ES')}</p></div>
                </li>
              ))}
              {!n.data.length && <li className="py-6 text-center text-carbon/50">Sin avisos</li>}
            </ul>
          )}
        </Card>
        <Card title="Registro de actividad administrativa">
          {!a.data ? <Spinner /> : (
            <ul className="divide-y divide-niebla text-sm">
              {a.data.map((x) => (
                <li key={x.id} className="py-2">
                  <p><span className="font-mono text-xs font-bold text-turquesa-800">{x.action}</span> · <span className="text-carbon/70">{x.actor}</span></p>
                  <p className="truncate font-mono text-[11px] text-carbon/50">{new Date(x.at).toLocaleString('es-ES')} · {JSON.stringify(x.detail)}</p>
                </li>
              ))}
              {!a.data.length && <li className="py-6 text-center text-carbon/50">Todavía no hay acciones registradas.</li>}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
