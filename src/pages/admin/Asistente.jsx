import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useData } from '../../lib/hooks.js';
import { WEEKDAYS_ES } from '../../../core/constants.js';
import { maskPhone } from '../../../core/util.js';
import { Icon } from '../../components/art.jsx';
import { Button, DemoPill, ErrorBox, Field, Input, Spinner, Textarea, Toggle, cx, useToast, askConfirm } from '../../components/ui.jsx';
import { AdminTitle, Card, IntegrationBadge, useAdmin } from './AdminLayout.jsx';

const TABS = [['conversaciones', 'Conversaciones'], ['probar', 'Probar asistente'], ['ajustes', 'Información y reglas'], ['errores', 'Errores']];

export default function Asistente() {
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') || 'conversaciones';
  const toast = useToast();
  const { integrations, refreshMe } = useAdmin();
  const cfg = useData(() => api.admin.config(), [], { interval: 0 });
  const toggle = async (v) => {
    try { await api.admin.saveConfig({ ...cfg.data, assistant: { ...cfg.data.assistant, enabled: v } }); cfg.reload(); toast(v ? 'Asistente activado' : 'Asistente desactivado: el equipo atiende todos los mensajes'); } catch (e) { toast(e.message, 'error'); }
  };
  const check = async () => { try { await api.admin.checkIntegrations(); refreshMe(); toast('Estado actualizado'); } catch (e) { toast(e.message, 'error'); } };
  return (
    <>
      <AdminTitle title="Asistente de WhatsApp">Empleado virtual 24 h con la API oficial de WhatsApp Business y Claude. Solo consulta datos reales mediante funciones.</AdminTitle>
      <div className="mb-4 grid gap-3 lg:grid-cols-4">
        <Card className="lg:col-span-1">
          <p className="text-xs font-bold uppercase text-carbon/55">Asistente</p>
          {cfg.data ? <div className="mt-2"><Toggle checked={!!cfg.data.assistant.enabled} onChange={toggle} label={cfg.data.assistant.enabled ? 'Activo' : 'Desactivado'} /></div> : <Spinner />}
        </Card>
        <Card className="lg:col-span-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <span className="flex items-center gap-2">WhatsApp <IntegrationBadge s={integrations?.whatsapp} /></span>
            <span className="flex items-center gap-2">Claude <IntegrationBadge s={integrations?.anthropic} /></span>
            <span className="flex items-center gap-2">Base de datos <IntegrationBadge s={integrations?.database} /></span>
            <Button size="sm" variant="ghost" onClick={check}>Comprobar conexión</Button>
          </div>
          {integrations?.whatsapp?.state === 'pendiente' && <p className="mt-2 text-xs text-[#7a5b00]">WhatsApp <b>no está conectado</b>: faltan las credenciales de Meta del establecimiento ({integrations.whatsapp.missing.join(', ')}). Mientras tanto puedes probar el flujo completo en «Probar asistente».</p>}
          {integrations?.anthropic?.state === 'pendiente' && <p className="mt-1 text-xs text-carbon/60">Sin clave de Anthropic, las respuestas usan el <b>modo simulación</b> (reglas, sin IA) con las mismas funciones de consulta.</p>}
        </Card>
      </div>
      <div className="no-scrollbar mb-4 flex gap-1 overflow-x-auto">
        {TABS.map(([k, l]) => <button key={k} onClick={() => setSp({ tab: k })} className={cx('shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold', tab === k ? 'bg-turquesa text-white' : 'bg-white ring-1 ring-niebla')}>{l}</button>)}
      </div>
      {tab === 'conversaciones' && <Conversaciones initial={sp.get('c')} />}
      {tab === 'probar' && <Simulador />}
      {tab === 'ajustes' && cfg.data && <Ajustes cfg={cfg.data} onSaved={cfg.reload} />}
      {tab === 'errores' && <Errores />}
    </>
  );
}

function Bubble({ m }) {
  const mine = m.role === 'asistente' || m.role === 'humano';
  if (m.role === 'sistema') return <p className="my-2 text-center text-[11px] font-semibold text-carbon/50">— {m.text} —</p>;
  return (
    <div className={cx('flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cx('my-1 max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm shadow-sm', m.role === 'cliente' ? 'rounded-bl-sm bg-white' : m.role === 'humano' ? 'rounded-br-sm bg-oro-100' : 'rounded-br-sm bg-[#d9fdd3]')}>
        {m.text}
        <div className="mt-1 flex flex-wrap items-center justify-end gap-1 text-[10px] text-carbon/50">
          {m.role === 'humano' && <span>👤 {m.engine}</span>}
          {m.role === 'asistente' && <span>{m.engine === 'claude' ? '🤖 Claude' : m.engine === 'simulacion' ? '🤖 simulación' : '🤖'}</span>}
          {(m.tools || []).filter((t) => !t.startsWith('no_') && t !== 'simulador' && t !== 'enviado').map((t) => <span key={t} className="rounded bg-carbon/10 px-1 font-mono">{t}</span>)}
          {(m.tools || []).includes('no_enviado_integracion_pendiente') && <span className="font-bold text-red-700">no enviado: WhatsApp pendiente</span>}
          <span>{new Date(m.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </div>
    </div>
  );
}

function Conversaciones({ initial }) {
  const toast = useToast();
  const list = useData(() => api.admin.conversations(), [], { interval: 10000 });
  const [sel, setSel] = useState(initial);
  const conv = useData(() => (sel ? api.admin.conversation(sel) : Promise.resolve(null)), [sel], { interval: 8000 });
  const [text, setText] = useState('');
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [conv.data?.messages?.length]);
  const mode = async (m) => { try { await api.admin.setMode(sel, m); conv.reload(); list.reload(); } catch (e) { toast(e.message, 'error'); } };
  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    try { const out = await api.admin.reply(sel, text); setText(''); conv.reload(); if (out.delivery === 'no_enviado_integracion_pendiente') toast('Guardado, pero NO enviado: WhatsApp no está conectado', 'error'); } catch (ex) { toast(ex.message, 'error'); }
  };
  const del = async () => { if (!await askConfirm('Se eliminará la conversación y sus mensajes (RGPD). ¿Continuar?')) return; await api.admin.deleteConversation(sel); setSel(null); list.reload(); };
  const c = conv.data;
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className={cx('lg:col-span-1', sel && 'hidden lg:block')} title="Chats">
        {!list.data ? <Spinner /> : (
          <ul className="-mx-2 divide-y divide-niebla">
            {list.data.map((x) => (
              <li key={x.id}><button onClick={() => setSel(x.id)} className={cx('flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left', sel === x.id && 'bg-turquesa-50')}>
                <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold', x.mode === 'humano' ? 'bg-oro' : 'bg-turquesa-50 text-turquesa-800')}>{x.mode === 'humano' ? 'TÚ' : 'IA'}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{x.name || maskPhone(x.phone)} {x.isDemo && <DemoPill />}</span><span className="block truncate text-xs text-carbon/55">{x.channel === 'simulador' ? 'Simulador' : maskPhone(x.phone)} · {x.mode === 'humano' ? 'atención humana' : 'asistente'}</span></span>
                {x.unread > 0 && <span className="rounded-full bg-turquesa px-2 text-xs font-bold text-white">{x.unread}</span>}
              </button></li>
            ))}
            {!list.data.length && <li className="py-6 text-center text-sm text-carbon/50">Sin conversaciones todavía.</li>}
          </ul>
        )}
      </Card>
      <Card className={cx('lg:col-span-2', !sel && 'hidden lg:block')}>
        {!sel ? <p className="py-16 text-center text-sm text-carbon/50">Elige una conversación</p> : !c ? <Spinner /> : (
          <div className="flex h-[70vh] flex-col">
            <div className="flex flex-wrap items-center gap-2 border-b border-niebla pb-3">
              <button className="lg:hidden" onClick={() => setSel(null)} aria-label="Volver"><Icon.ChevronL /></button>
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{c.name || 'Cliente'}</p><p className="text-xs text-carbon/55">{c.phone} · {c.mode === 'humano' ? `Atención humana${c.handoffReason ? ': ' + c.handoffReason : ''}` : 'Atiende el asistente'}</p></div>
              {c.mode === 'bot' ? <Button size="sm" variant="primary" onClick={() => mode('humano')}>Transferir a persona</Button> : <Button size="sm" variant="outline" onClick={() => mode('bot')}>Devolver al asistente</Button>}
              <button onClick={del} className="rounded-full p-2 text-red-700 hover:bg-red-50" aria-label="Eliminar conversación"><Icon.Trash /></button>
            </div>
            <div className="flex-1 overflow-y-auto bg-[#efeae2] px-2 py-3" style={{ backgroundImage: 'radial-gradient(rgba(8,113,138,.06) 1px, transparent 1px)', backgroundSize: '14px 14px' }}>
              {c.messages.map((m) => <Bubble key={m.id} m={m} />)}
              <div ref={end} />
            </div>
            <form onSubmit={send} className="flex gap-2 border-t border-niebla pt-3">
              <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={c.mode === 'humano' ? 'Responder como restaurante…' : 'Responder (el asistente sigue activo)…'} />
              <Button type="submit" variant="turquesa">Enviar</Button>
            </form>
          </div>
        )}
      </Card>
    </div>
  );
}

const EXAMPLES = ['Hola, ¿tenéis mesa para cuatro personas mañana?', 'En la terraza', 'a las 21:00', '¿Qué me recomiendas de comida típica de Jerez?', '¿La carrillada lleva gluten?', '¿Qué horario tenéis?', 'Quiero hablar con una persona'];

function Simulador() {
  const [phone] = useState(() => '+3460000' + String(Math.floor(1000 + Math.random() * 8999)));
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);
  const send = async (t) => {
    const body = (t ?? text).trim();
    if (!body) return;
    setText(''); setBusy(true); setErr(null);
    setMsgs((m) => [...m, { id: Math.random(), role: 'cliente', text: body, at: new Date().toISOString() }]);
    try {
      const out = await api.admin.simulate({ phone, text: body });
      setMsgs((m) => [...m, out.reply ? { id: Math.random(), role: 'asistente', text: out.reply, at: new Date().toISOString(), tools: out.tools, engine: out.engine } : { id: Math.random(), role: 'sistema', text: out.reason === 'atencion_humana' ? 'Conversación en manos del equipo: el asistente no responde' : 'Asistente desactivado' }]);
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2" title="Simulador de WhatsApp">
        <div className="h-[55vh] overflow-y-auto rounded-xl bg-[#efeae2] px-2 py-3">
          {!msgs.length && <p className="py-10 text-center text-sm text-carbon/50">Escribe como si fueras un cliente. Las solicitudes que se registren aparecerán en Reservas con origen «whatsapp».</p>}
          {msgs.map((m) => <Bubble key={m.id} m={m} />)}
          {busy && <p className="text-xs text-carbon/50">escribiendo…</p>}
          <div ref={end} />
        </div>
        <ErrorBox error={err} />
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="mt-3 flex gap-2">
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Mensaje del cliente…" disabled={busy} />
          <Button type="submit" variant="whatsapp" disabled={busy}>Enviar</Button>
        </form>
        <p className="mt-2 text-[11px] text-carbon/50">Número simulado {phone}. No se envía nada a WhatsApp.</p>
      </Card>
      <Card title="Prueba con…">
        <div className="flex flex-col gap-2">{EXAMPLES.map((x) => <button key={x} onClick={() => send(x)} disabled={busy} className="rounded-xl bg-marfil px-3 py-2 text-left text-sm ring-1 ring-niebla hover:ring-turquesa">{x}</button>)}</div>
      </Card>
    </div>
  );
}

function Ajustes({ cfg, onSaved }) {
  const toast = useToast();
  const [a, setA] = useState(structuredClone(cfg.assistant));
  const [err, setErr] = useState(null);
  const save = async () => { try { await api.admin.saveConfig({ ...cfg, assistant: a }); toast('Ajustes del asistente guardados'); onSaved(); } catch (e) { setErr(e); } };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Información del negocio">
        <Field label="Saludo inicial"><Textarea value={a.greeting} onChange={(e) => setA({ ...a, greeting: e.target.value })} /></Field>
        <Field label="Información general que puede usar" className="mt-3" hint="No pongas precios ni platos aquí: los consulta siempre en la carta."><Textarea value={a.businessInfo} onChange={(e) => setA({ ...a, businessInfo: e.target.value })} /></Field>
        <p className="mt-3 text-sm font-semibold">Respuestas frecuentes</p>
        {a.faq.map((f, i) => (
          <div key={i} className="mt-2 space-y-1 rounded-xl bg-marfil p-2 ring-1 ring-niebla">
            <Input value={f.q} placeholder="Pregunta" onChange={(e) => setA({ ...a, faq: a.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} />
            <Textarea className="min-h-[50px]" value={f.a} placeholder="Respuesta" onChange={(e) => setA({ ...a, faq: a.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) })} />
            <button className="text-xs text-red-700 underline" onClick={() => setA({ ...a, faq: a.faq.filter((_, j) => j !== i) })}>Quitar</button>
          </div>
        ))}
        <Button size="sm" variant="ghost" className="mt-2" onClick={() => setA({ ...a, faq: [...a.faq, { q: '', a: '' }] })}><Icon.Plus />Añadir</Button>
      </Card>
      <Card title="Atención humana y privacidad">
        <p className="text-sm font-semibold">Horario del equipo para responder</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <label key={d} className="flex items-center gap-1 text-sm capitalize"><input type="checkbox" className="accent-turquesa" checked={a.humanHours.days.includes(d)} onChange={() => setA({ ...a, humanHours: { ...a.humanHours, days: a.humanHours.days.includes(d) ? a.humanHours.days.filter((x) => x !== d) : [...a.humanHours.days, d] } })} />{WEEKDAYS_ES[d].slice(0, 3)}</label>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Field label="Desde"><Input type="time" value={a.humanHours.start} onChange={(e) => setA({ ...a, humanHours: { ...a.humanHours, start: e.target.value } })} /></Field>
          <Field label="Hasta"><Input type="time" value={a.humanHours.end} onChange={(e) => setA({ ...a, humanHours: { ...a.humanHours, end: e.target.value } })} /></Field>
        </div>
        <Field label="Palabras que pasan directamente a una persona" className="mt-3" hint="Separadas por comas"><Input value={a.handoffKeywords.join(', ')} onChange={(e) => setA({ ...a, handoffKeywords: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} /></Field>
        <Field label="Conservar conversaciones (días)" className="mt-3" hint="Después se eliminan automáticamente (tarea diaria)."><Input type="number" min={7} max={730} value={a.retentionDays} onChange={(e) => setA({ ...a, retentionDays: Number(e.target.value) })} /></Field>
        <div className="mt-3 rounded-xl bg-turquesa-50 p-3 text-xs text-turquesa-900">
          <b>Reglas fijas del asistente:</b> no inventa platos, precios, horarios ni disponibilidad; consulta siempre la base de datos; registra solicitudes (nunca confirma); no afirma alérgenos sin verificar; reconoce cuando no sabe; deriva a una persona cuando se le pide. Al modelo de IA no se le envía el teléfono del cliente.
        </div>
        <ErrorBox error={err} />
        <Button className="mt-3" onClick={save}>Guardar</Button>
      </Card>
    </div>
  );
}

function Errores() {
  const toast = useToast();
  const { data, reload } = useData(() => api.admin.errors(), [], { interval: 15000 });
  const clear = async () => { await api.admin.clearErrors(); toast('Registro limpiado'); reload(); };
  return (
    <Card title="Errores de servicios externos" action={<Button size="sm" variant="ghost" onClick={clear}>Limpiar</Button>}>
      {!data ? <Spinner /> : !data.length ? <p className="text-sm text-carbon/50">Sin errores registrados.</p> : (
        <ul className="divide-y divide-niebla text-sm">
          {data.map((e) => (
            <li key={e.id} className="py-2">
              <div className="flex flex-wrap items-center gap-2"><span className="rounded bg-red-50 px-1.5 text-xs font-bold text-red-800">{e.service}</span><span className="font-mono text-xs">{e.code}</span><span className="text-xs text-carbon/50">{new Date(e.at).toLocaleString('es-ES')}</span>{e.isDemo && <DemoPill />}</div>
              <p className="text-carbon/80">{e.message}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
