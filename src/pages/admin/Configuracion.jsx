import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { api, MODE } from '../../lib/api.js';
import { useData } from '../../lib/hooks.js';
import { WEEKDAYS_ES } from '../../../core/constants.js';
import { Icon } from '../../components/art.jsx';
import { Button, ErrorBox, Field, Input, Select, Spinner, Textarea, Toggle, cx, useToast, askConfirm } from '../../components/ui.jsx';
import { AdminTitle, Card, IntegrationBadge, useAdmin } from './AdminLayout.jsx';

const TABS = [['horario', 'Horario y turnos'], ['mesas', 'Mesas y zonas'], ['reglas', 'Condiciones'], ['contacto', 'Contacto'], ['qr', 'Códigos QR'], ['sistema', 'Sistema']];

export default function Configuracion() {
  const toast = useToast();
  const { data, error, reload } = useData(() => api.admin.config(), [], { interval: 0 });
  const [c, setC] = useState(null);
  const [tab, setTab] = useState('horario');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data && !c) setC(structuredClone(data)); }, [data, c]);
  if (!c) return error ? <ErrorBox error={error} /> : <Spinner />;
  const dirty = JSON.stringify(c) !== JSON.stringify(data);
  const save = async () => {
    setBusy(true); setErr(null);
    try { const out = await api.admin.saveConfig(c); setC(structuredClone(out)); reload(); toast('Configuración guardada'); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const up = (fn) => setC((x) => { const n = structuredClone(x); fn(n); return n; });

  return (
    <>
      <AdminTitle title="Ajustes del restaurante" actions={tab !== 'qr' && tab !== 'sistema' && <><Button size="sm" variant="ghost" disabled={!dirty} onClick={() => setC(structuredClone(data))}>Descartar</Button><Button size="sm" disabled={!dirty || busy} onClick={save}>{busy ? 'Guardando…' : 'Guardar cambios'}</Button></>}>
        Todo lo que usa el sistema de reservas y el asistente sale de aquí.
      </AdminTitle>
      <div className="no-scrollbar mb-4 flex gap-1 overflow-x-auto">
        {TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cx('shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold', tab === k ? 'bg-turquesa text-white' : 'bg-white ring-1 ring-niebla')}>{l}</button>)}
      </div>
      <ErrorBox error={err} />

      {tab === 'horario' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Turnos">
            {c.shifts.map((s, i) => (
              <div key={s.id} className="mb-3 grid grid-cols-2 gap-2 rounded-xl bg-marfil p-3 ring-1 ring-niebla sm:grid-cols-5">
                <Field label="Nombre" className="col-span-2 sm:col-span-1"><Input value={s.name} onChange={(e) => up((n) => { n.shifts[i].name = e.target.value; })} /></Field>
                <Field label="Apertura"><Input type="time" value={s.start} onChange={(e) => up((n) => { n.shifts[i].start = e.target.value; })} /></Field>
                <Field label="Última entrada"><Input type="time" value={s.lastSeating} onChange={(e) => up((n) => { n.shifts[i].lastSeating = e.target.value; })} /></Field>
                <Field label="Cierre"><Input type="time" value={s.end} onChange={(e) => up((n) => { n.shifts[i].end = e.target.value; })} /></Field>
                <div className="flex items-end pb-2"><Toggle checked={s.active !== false} onChange={(v) => up((n) => { n.shifts[i].active = v; })} label="Activo" /></div>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Intervalo entre horas (min)"><Input type="number" min={15} step={15} value={c.slotMinutes} onChange={(e) => up((n) => { n.slotMinutes = Number(e.target.value); })} /></Field>
              <Field label="Duración de la mesa (min)" hint="Tiempo que una reserva ocupa la mesa."><Input type="number" min={30} step={15} value={c.durationMinutes} onChange={(e) => up((n) => { n.durationMinutes = Number(e.target.value); })} /></Field>
            </div>
          </Card>
          <Card title="Horario semanal">
            <div className="space-y-2">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <div key={d} className="flex flex-wrap items-center gap-3 border-b border-niebla pb-2">
                  <span className="w-24 font-semibold capitalize">{WEEKDAYS_ES[d]}</span>
                  {c.shifts.map((s) => (
                    <label key={s.id} className="flex items-center gap-1.5 text-sm">
                      <input type="checkbox" className="accent-turquesa" checked={(c.hours.weekly[String(d)] || []).includes(s.id)}
                        onChange={(e) => up((n) => { const a = n.hours.weekly[String(d)] || []; n.hours.weekly[String(d)] = e.target.checked ? [...a, s.id] : a.filter((x) => x !== s.id); })} />{s.name}
                    </label>
                  ))}
                  {!(c.hours.weekly[String(d)] || []).length && <span className="text-xs text-carbon/50">Cerrado</span>}
                </div>
              ))}
            </div>
            <div className="mt-3"><Toggle checked={!!c.hoursValidated} onChange={(v) => up((n) => { n.hoursValidated = v; })} label="Horario real validado por el restaurante" /></div>
          </Card>
          <Card title="Días de cierre" className="lg:col-span-2">
            {c.closedDates.map((d, i) => (
              <div key={i} className="mb-2 flex flex-wrap items-center gap-2">
                <Input type="date" className="w-44" value={d.date} onChange={(e) => up((n) => { n.closedDates[i].date = e.target.value; })} />
                <Input className="flex-1" placeholder="Motivo (vacaciones, festivo…)" value={d.reason} onChange={(e) => up((n) => { n.closedDates[i].reason = e.target.value; })} />
                <button className="text-red-700" onClick={() => up((n) => { n.closedDates.splice(i, 1); })} aria-label="Quitar"><Icon.Trash /></button>
              </div>
            ))}
            <Button size="sm" variant="ghost" onClick={() => up((n) => { n.closedDates.push({ date: '', reason: '' }); })}><Icon.Plus />Añadir día de cierre</Button>
            <p className="mt-2 text-xs text-carbon/55">Las reservas ya existentes en un día que cierres no se cancelan solas: revísalas en el calendario.</p>
          </Card>
        </div>
      )}

      {tab === 'mesas' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card title="Zonas">
            {c.zones.map((z, i) => (
              <div key={z.id} className="mb-2 flex items-center gap-2">
                <Input value={z.name} onChange={(e) => up((n) => { n.zones[i].name = e.target.value; })} />
                <Toggle checked={z.active !== false} onChange={(v) => up((n) => { n.zones[i].active = v; })} />
              </div>
            ))}
            <p className="mt-2 text-xs text-carbon/55">Desactivar la terraza (lluvia, obras) la quita de la web y del asistente al instante.</p>
            <h3 className="mt-4 text-sm font-semibold">Tope de comensales por turno</h3>
            {c.zones.map((z) => (
              <Field key={z.id} label={z.name} hint="0 = sin tope extra (manda la suma de mesas)" className="mt-2">
                <Input type="number" min={0} value={c.maxCoversPerShift?.[z.id] || 0} onChange={(e) => up((n) => { n.maxCoversPerShift = { ...(n.maxCoversPerShift || {}), [z.id]: Number(e.target.value) }; })} />
              </Field>
            ))}
          </Card>
          <Card title="Mesas" className="lg:col-span-2" action={<Button size="sm" variant="ghost" onClick={() => up((n) => { n.tables.push({ id: 'M' + (n.tables.length + 1), name: 'Mesa ' + (n.tables.length + 1), zone: n.zones[0].id, capacity: 2, combinable: false, active: true }); })}><Icon.Plus />Mesa</Button>}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead><tr className="text-left text-xs text-carbon/55"><th className="py-1">Id</th><th>Nombre</th><th>Zona</th><th>Plazas</th><th>Combinable</th><th>Activa</th><th /></tr></thead>
                <tbody>
                  {c.tables.map((t, i) => (
                    <tr key={i} className="border-t border-niebla">
                      <td className="py-1.5 pr-2"><Input className="w-16 py-1" value={t.id} onChange={(e) => up((n) => { n.tables[i].id = e.target.value.toUpperCase(); })} /></td>
                      <td className="pr-2"><Input className="py-1" value={t.name} onChange={(e) => up((n) => { n.tables[i].name = e.target.value; })} /></td>
                      <td className="pr-2"><Select className="py-1" value={t.zone} onChange={(e) => up((n) => { n.tables[i].zone = e.target.value; })}>{c.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</Select></td>
                      <td className="pr-2"><Input className="w-16 py-1" type="number" min={1} value={t.capacity} onChange={(e) => up((n) => { n.tables[i].capacity = Number(e.target.value); })} /></td>
                      <td className="text-center"><input type="checkbox" className="accent-turquesa" checked={!!t.combinable} onChange={(e) => up((n) => { n.tables[i].combinable = e.target.checked; })} /></td>
                      <td className="text-center"><input type="checkbox" className="accent-turquesa" checked={t.active !== false} onChange={(e) => up((n) => { n.tables[i].active = e.target.checked; })} /></td>
                      <td><button className="text-red-700" onClick={() => up((n) => { n.tables.splice(i, 1); })} aria-label="Eliminar mesa"><Icon.Trash /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm">Plazas totales: {c.zones.map((z) => `${z.name} ${c.tables.filter((t) => t.zone === z.id && t.active !== false).reduce((s, t) => s + t.capacity, 0)}`).join(' · ')}</p>
            <div className={cx('mt-3 rounded-xl p-3 text-sm', c.capacityValidated ? 'bg-emerald-50' : 'bg-oro-100')}>
              <Toggle checked={!!c.capacityValidated} onChange={(v) => up((n) => { n.capacityValidated = v; if (!v) n.rules.autoConfirm = false; })} label="Mesas y aforo reales validados por el restaurante" />
              <p className="mt-1 text-xs text-carbon/65">Estos datos son ficticios hasta que el restaurante los revise. Sin validar, ninguna solicitud se confirma automáticamente.</p>
            </div>
          </Card>
        </div>
      )}

      {tab === 'reglas' && (
        <Card title="Condiciones de reserva">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Mínimo de personas"><Input type="number" min={1} value={c.rules.minPartySize} onChange={(e) => up((n) => { n.rules.minPartySize = Number(e.target.value); })} /></Field>
            <Field label="Máximo online" hint="Más grandes → contacto directo"><Input type="number" min={1} value={c.rules.maxPartySize} onChange={(e) => up((n) => { n.rules.maxPartySize = Number(e.target.value); })} /></Field>
            <Field label="Antelación mínima (min)"><Input type="number" min={0} value={c.rules.minAdvanceMinutes} onChange={(e) => up((n) => { n.rules.minAdvanceMinutes = Number(e.target.value); })} /></Field>
            <Field label="Hasta cuántos días vista"><Input type="number" min={1} value={c.rules.maxAdvanceDays} onChange={(e) => up((n) => { n.rules.maxAdvanceDays = Number(e.target.value); })} /></Field>
            <Field label="Cambios del cliente hasta (min antes)"><Input type="number" min={0} value={c.rules.cancelUntilMinutes} onChange={(e) => up((n) => { n.rules.cancelUntilMinutes = Number(e.target.value); })} /></Field>
            <div className="flex items-end pb-2"><Toggle checked={!!c.rules.autoConfirm} disabled={!c.capacityValidated} onChange={(v) => up((n) => { n.rules.autoConfirm = v; })} label="Confirmar automáticamente reservas web" /></div>
          </div>
          {!c.capacityValidated && <p className="mt-1 text-xs text-[#7a5b00]">La confirmación automática se habilita al validar mesas y aforo reales. Las solicitudes de WhatsApp siempre las revisa una persona.</p>}
          <Field label="Texto de condiciones (se muestra al reservar y lo usa el asistente)" className="mt-3"><Textarea value={c.rules.conditions} onChange={(e) => up((n) => { n.rules.conditions = e.target.value; })} /></Field>
        </Card>
      )}

      {tab === 'contacto' && (
        <Card title="Datos de contacto">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Dirección"><Input value={c.restaurant.address} onChange={(e) => up((n) => { n.restaurant.address = e.target.value; })} /></Field>
            <Field label="Localidad"><Input value={c.restaurant.city} onChange={(e) => up((n) => { n.restaurant.city = e.target.value; })} /></Field>
            <Field label="Teléfono principal"><Input value={c.restaurant.phones[0] || ''} onChange={(e) => up((n) => { n.restaurant.phones[0] = e.target.value; })} /></Field>
            <Field label="Teléfono alternativo"><Input value={c.restaurant.phones[1] || ''} onChange={(e) => up((n) => { n.restaurant.phones[1] = e.target.value; })} /></Field>
            <Field label="WhatsApp (formato internacional sin +)" hint="Ej.: 34692170965"><Input value={c.restaurant.whatsapp} onChange={(e) => up((n) => { n.restaurant.whatsapp = e.target.value.replace(/\D/g, ''); })} /></Field>
            <Field label="Instagram (sin @)"><Input value={c.restaurant.instagram} onChange={(e) => up((n) => { n.restaurant.instagram = e.target.value.replace('@', ''); })} /></Field>
            <Field label="Email de contacto"><Input type="email" value={c.restaurant.email} onChange={(e) => up((n) => { n.restaurant.email = e.target.value; })} /></Field>
            <div className="flex items-end pb-2"><Toggle checked={!!c.restaurant.contactValidated} onChange={(v) => up((n) => { n.restaurant.contactValidated = v; })} label="Contacto validado por el propietario" /></div>
          </div>
        </Card>
      )}

      {tab === 'qr' && <QrCodes />}
      {tab === 'sistema' && <Sistema />}
    </>
  );
}

function QrCodes() {
  const base = MODE === 'local' ? window.location.href.split('#')[0] + '#/carta-qr' : window.location.origin + '/carta-qr';
  const [tables, setTables] = useState('1-12');
  const [codes, setCodes] = useState([]);
  useEffect(() => {
    const ids = [''];
    const m = tables.match(/^(\d+)\s*-\s*(\d+)$/);
    if (m) for (let i = Number(m[1]); i <= Math.min(Number(m[2]), Number(m[1]) + 60); i++) ids.push(String(i));
    else tables.split(',').map((x) => x.trim()).filter(Boolean).forEach((x) => ids.push(x));
    Promise.all(ids.map(async (id) => {
      const url = id ? `${base}?mesa=${encodeURIComponent(id)}` : base;
      return { id, url, img: await QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#033441', light: '#FFFDF5' } }) };
    })).then(setCodes);
  }, [tables, base]);
  return (
    <Card title="Códigos QR de la carta">
      <p className="text-sm text-carbon/70">Cada código lleva a la carta online. La dirección es fija: cuando cambias precios o platos, <b>no hay que volver a imprimir</b>. Sin app ni registro.</p>
      <Field label="Mesas (rango 1-12 o lista 1,2,T1)" className="mt-3 max-w-xs"><Input value={tables} onChange={(e) => setTables(e.target.value)} /></Field>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 print:grid-cols-4">
        {codes.map((c) => (
          <figure key={c.id || 'general'} className="rounded-2xl bg-marfil p-3 text-center ring-1 ring-niebla">
            <img src={c.img} alt={`QR ${c.id ? 'mesa ' + c.id : 'general'}`} className="mx-auto w-full max-w-[160px]" />
            <figcaption className="mt-1 text-sm font-bold">{c.id ? `Mesa ${c.id}` : 'General'}</figcaption>
            <a href={c.img} download={`qr-carta-${c.id || 'general'}.png`} className="text-xs text-turquesa-700 underline">Descargar PNG</a>
          </figure>
        ))}
      </div>
      <Button className="mt-4" size="sm" variant="outline" onClick={() => window.print()}>Imprimir hoja</Button>
    </Card>
  );
}

function Sistema() {
  const toast = useToast();
  const { integrations, refreshMe } = useAdmin();
  const reset = async () => {
    if (!await askConfirm('Se restaurarán todos los datos de demostración. ¿Continuar?')) return;
    try { await api.admin.resetDemo(); toast('Datos de demostración restaurados'); refreshMe(); } catch (e) { toast(e.message, 'error'); }
  };
  const rows = [['database', 'Base de datos'], ['whatsapp', 'WhatsApp Business'], ['anthropic', 'IA (Anthropic)'], ['auth', 'Acceso al panel']];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Estado de servicios">
        <ul className="divide-y divide-niebla">
          {rows.map(([k, l]) => (
            <li key={k} className="py-2.5">
              <div className="flex items-center justify-between gap-2"><span className="font-semibold">{l}</span><IntegrationBadge s={integrations?.[k]} /></div>
              <p className="text-xs text-carbon/60">{integrations?.[k]?.label}</p>
              {integrations?.[k]?.missing && <p className="mt-0.5 font-mono text-[11px] text-carbon/50">Faltan: {integrations[k].missing.join(', ')}</p>}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-carbon/55">Las claves se configuran como variables de entorno del servidor (Vercel). El navegador nunca las recibe.</p>
      </Card>
      <Card title="Datos de demostración">
        <p className="text-sm text-carbon/70">Platos, precios, mesas, reservas y conversaciones de ejemplo están marcados como «Demo». Restaurarlos borra los cambios hechos durante las pruebas.</p>
        <Button className="mt-3" variant="outline" size="sm" onClick={reset} disabled={integrations?.database?.state !== 'demo'}>Restaurar datos de demostración</Button>
        {integrations?.database?.state !== 'demo' && <p className="mt-2 text-xs text-carbon/55">No disponible con base de datos real.</p>}
      </Card>
    </div>
  );
}
