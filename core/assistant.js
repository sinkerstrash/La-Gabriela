// Orquestación del asistente de WhatsApp: guarda mensajes, aplica reglas de
// transferencia y llama al motor de respuesta. El motor puede ser Claude (en
// el servidor, con ANTHROPIC_API_KEY) o el "modo simulación" determinista de
// este archivo, que usa exactamente las mismas herramientas y sirve para
// probar todo el flujo antes de tener credenciales.

import { executeTool, norm } from './agentTools.js';
import { addDays, weekday, uid, formatDateEs } from './util.js';

export async function handleIncoming({ services, phone, name, text, waMessageId, llm, channel = 'whatsapp' }) {
  const repo = services.repo;
  const ts = new Date().toISOString();
  let conv = await repo.getConversationByPhone(phone);
  if (!conv) {
    conv = { id: uid('c_'), phone, name: name || '', mode: 'bot', state: {}, unread: 0, createdAt: ts, lastMessageAt: ts, channel, isDemo: channel === 'simulador' };
    await repo.saveConversation(conv);
  }
  if (waMessageId) {
    const prev = await repo.listMessages(conv.id);
    if (prev.some((m) => m.waId === waMessageId)) return { duplicate: true, conversationId: conv.id };
  }
  await repo.addMessage({ id: uid('m_'), conversationId: conv.id, role: 'cliente', text: String(text).slice(0, 2000), at: ts, waId: waMessageId || null });
  conv = { ...conv, name: conv.name || name || '', lastMessageAt: ts, unread: (conv.unread || 0) + 1 };
  await repo.saveConversation(conv);

  const cfg = await repo.getConfig();
  if (!cfg.assistant?.enabled) return { reply: null, reason: 'asistente_desactivado', conversationId: conv.id };
  if (conv.mode === 'humano') return { reply: null, reason: 'atencion_humana', conversationId: conv.id };

  const lower = norm(text);
  const kw = (cfg.assistant.handoffKeywords || []).map(norm).find((k) => k && new RegExp(`\\b${k}\\b`).test(lower));
  if (kw) {
    const r = await executeTool('transferir_a_humano', { motivo: `El cliente lo ha pedido ("${kw}")` }, { services, conversation: conv });
    const reply = r.dentro_de_horario_humano
      ? 'Claro, te paso con una persona del equipo. En un ratito te escriben por aquí.'
      : `Claro, te paso con el equipo. Ahora mismo no hay nadie atendiendo (horario de ${cfg.assistant.humanHours.start} a ${cfg.assistant.humanHours.end}), pero te responderán en cuanto abran.`;
    return save(reply, ['transferir_a_humano'], 'reglas');
  }

  const history = (await repo.listMessages(conv.id)).filter((m) => m.role === 'cliente' || m.role === 'asistente').slice(-20);
  let result;
  try {
    result = llm ? await llm({ services, conversation: conv, history, cfg }) : await ruleAgent({ services, conversation: conv, text, cfg });
  } catch (e) {
    await repo.logError({ id: uid('e_'), at: new Date().toISOString(), service: llm ? 'anthropic' : 'asistente', code: e.code || 'fallo_agente', message: String(e.message || e).slice(0, 500), conversationId: conv.id });
    await executeTool('transferir_a_humano', { motivo: 'Fallo técnico del asistente' }, { services, conversation: conv });
    result = { text: 'Perdona, ahora mismo tengo un problema técnico. He avisado al equipo del restaurante y te responderán por aquí.', tools: ['transferir_a_humano'], engine: 'error' };
  }
  return save(result.text, result.tools || [], result.engine || (llm ? 'claude' : 'simulacion'));

  async function save(reply, tools, engine) {
    const m = { id: uid('m_'), conversationId: conv.id, role: 'asistente', text: reply, at: new Date().toISOString(), tools, engine };
    await repo.addMessage(m);
    const latest = await repo.getConversation(conv.id);
    await repo.saveConversation({ ...latest, lastMessageAt: m.at });
    return { reply, conversationId: conv.id, tools, engine };
  }
}

// ======================= Modo simulación (sin IA) =======================

const NUM = { una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, two: 2, three: 3, four: 4, five: 5, six: 6, pareja: 2 };
const WD = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6, sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };

export function parseSlots(text, today) {
  const t = norm(text);
  const out = {};
  // fecha
  if (/pasado manana/.test(t)) out.date = addDays(today, 2);
  else if (/\bmanana\b|tomorrow/.test(t)) out.date = addDays(today, 1);
  else if (/\bhoy\b|today|tonight|esta noche/.test(t)) out.date = today;
  else {
    const wd = Object.keys(WD).find((k) => new RegExp(`\\b${k}\\b`).test(t));
    if (wd !== undefined) {
      let d = addDays(today, 1);
      while (weekday(d) !== WD[wd]) d = addDays(d, 1);
      out.date = d;
    }
    const m = t.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
    if (m) {
      const y = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : today.slice(0, 4);
      const cand = `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      out.date = cand < today && !m[3] ? `${Number(y) + 1}${cand.slice(4)}` : cand;
    }
  }
  // comensales
  for (const re of [/\b(\d{1,2}|[a-z]+)\s+(?:personas|persona|pax|comensales|people|persons|guests)\b/g, /(?:para|somos|mesa de|table for|for)\s+(\d{1,2}|[a-z]+)\b/g]) {
    for (const m of t.matchAll(re)) {
      const n = Number(m[1]) || NUM[m[1]];
      if (n && !out.partySize) out.partySize = n;
    }
  }
  if (!out.partySize && /\bpareja\b|\bcouple\b/.test(t)) out.partySize = 2;
  // zona
  if (/terraza|fuera|outside|terrace|outdoor/.test(t)) out.zone = 'terraza';
  else if (/interior|dentro|inside|indoor/.test(t)) out.zone = 'interior';
  // hora
  let hm = t.match(/\b(\d{1,2})[:.h](\d{2})\b/);
  let h = null, mm = 0;
  if (hm) { h = Number(hm[1]); mm = Number(hm[2]); }
  else {
    hm = t.match(/(?:a las|at)\s+(\d{1,2})\b/) || t.match(/\b(\d{1,2})\s?(?:pm|h)\b/);
    if (hm) h = Number(hm[1]);
  }
  if (h !== null) {
    if (h >= 1 && h <= 5) h += 12; // "a las 2" = 14:00
    if (h >= 8 && h <= 11 && /noche|cena|night|dinner|pm/.test(t)) h += 12;
    if (h === 9 || h === 10 || h === 11) h += 12; // a las 9 → 21:00 (no abrimos por la mañana)
    if (h >= 12 && h <= 23) out.time = `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  return out;
}

const isEn = (t) => /\b(hi|hello|table|tomorrow|people|menu|book|booking|please|thanks|do you|have you|what|where|when)\b/.test(norm(t));
const YES = /^(si|sí|vale|ok|okay|perfecto|de acuerdo|claro|yes|sure|great|genial|venga|dale)\b/;

async function ruleAgent({ services, conversation, text, cfg }) {
  const repo = services.repo;
  const today = services.now().date;
  const t = norm(text);
  const en = conversation.state?.lang === 'en' || isEn(text);
  const L = (es, eng) => (en ? eng : es);
  const tools = [];
  const call = async (name, input) => { tools.push(name); return executeTool(name, input, { services, conversation }); };
  const state = { ...(conversation.state || {}), lang: en ? 'en' : 'es' };
  const persist = async () => { const c = await repo.getConversation(conversation.id); await repo.saveConversation({ ...c, state }); };
  const done = async (txt) => { await persist(); return { text: txt, tools, engine: 'simulacion' }; };

  // Estado de reserva por código
  const code = text.toUpperCase().match(/GAB-[A-Z0-9]{4,8}/);
  if (code || (/estado|mi reserva|my booking|my reservation/.test(t) && !/quiero|reservar|want/.test(t))) {
    const r = await call('consultar_estado_reserva', code ? { codigo: code[0] } : {});
    if (code) return done(r.encontrada ? L(`Tu reserva ${r.codigo} está *${r.estado}*: ${formatDateEs(r.fecha)} a las ${r.hora}, ${r.comensales} personas, ${r.zona}.`, `Your booking ${r.codigo} is *${r.estado}*: ${r.fecha} at ${r.hora}, ${r.comensales} people, ${r.zona}.`) : L('No encuentro ninguna reserva con ese código asociada a este número.', 'I can’t find a booking with that code for this number.'));
    if (!r.reservas.length) return done(L('No veo reservas próximas asociadas a este número.', 'I don’t see any upcoming bookings for this number.'));
    return done(L('Estas son tus reservas:\n', 'Your bookings:\n') + r.reservas.map((x) => `• ${x.codigo}: ${x.fecha} ${x.hora}, ${x.comensales} pax, ${x.zona} — ${x.estado}`).join('\n'));
  }

  const slots = parseSlots(text, today);
  const wantsBooking = /mesa|reserv|table|book|hueco|sitio/.test(t);
  if (wantsBooking || state.flow === 'reserva') {
    state.flow = 'reserva';
    state.r = { ...(state.r || {}), ...slots };
    const r = state.r;
    if (state.awaiting === 'name' && !slots.date && !slots.partySize && !slots.time) {
      const nm = text.replace(/^(a nombre de|soy|me llamo|my name is|name:?|nombre:?)\s*/i, '').trim();
      if (nm.length >= 2 && nm.length < 80) r.name = nm;
    }
    if (state.awaiting === 'confirm' && YES.test(t)) {
      const out = await call('registrar_solicitud_reserva', { nombre: r.name, fecha: r.date, hora: r.time, comensales: r.partySize, zona: r.zone });
      state.flow = null; state.r = {}; state.awaiting = null;
      if (out.registrada) return done(L(`¡Listo! He registrado tu solicitud con el código *${out.codigo}*. Está *pendiente*: el restaurante la revisa y te confirmamos por aquí.`, `Done! I’ve registered your request with code *${out.codigo}*. It’s *pending*: the restaurant will review it and confirm here.`));
      return done(L(`No he podido registrarla: ${out.mensaje}`, `I couldn’t register it: ${out.mensaje}`) + (out.alternativas?.length ? L(' Alternativas: ', ' Alternatives: ') + out.alternativas.map((a) => `${a.time} (${a.zone})`).join(', ') : ''));
    }
    if (!r.date) { state.awaiting = 'date'; return done(L('¡Claro! ¿Para qué día sería?', 'Sure! Which day would it be for?')); }
    if (!r.partySize) { state.awaiting = 'party'; return done(L('¿Para cuántas personas?', 'For how many people?')); }
    if (!r.zone) { state.awaiting = 'zone'; return done(L('¡Buenas! Claro, vamos a comprobarlo. ¿Preferís comer en la terraza o en el interior?', 'Sure, let me check. Would you prefer the terrace or inside?')); }
    const a = await call('consultar_disponibilidad', { fecha: r.date, comensales: r.partySize, zona: r.zone });
    if (!a.abierto || !a.horas_libres.length) {
      const nxt = a.siguientes_dias_con_hueco || [];
      state.r.date = null; state.r.time = null; state.awaiting = 'date';
      return done(L(`Para ${formatDateEs(r.date)} no me queda mesa en ${r.zone} para ${r.partySize}.`, `There’s no table on ${r.date} (${r.zone}) for ${r.partySize}.`) + (nxt.length ? L(` Sí tengo hueco: ${nxt.map((d) => formatDateEs(d)).join(', ')}. ¿Te viene bien alguno?`, ` I do have space on: ${nxt.join(', ')}.`) : L(' ¿Probamos otro día o la otra zona?', ' Shall we try another day or area?')));
    }
    const free = a.horas_libres.filter((h) => h.zonas.includes(r.zone)).map((h) => h.hora);
    if (!r.time || !free.includes(r.time)) {
      const was = r.time;
      r.time = null; state.awaiting = 'time';
      const near = was ? free.slice().sort((x, y) => Math.abs(tm(x) - tm(was)) - Math.abs(tm(y) - tm(was))).slice(0, 4).sort() : free.slice(0, 6);
      return done((was ? L(`A las ${was} no me queda sitio. `, `${was} isn’t available. `) : L('Perfecto. ', 'Great. ')) + L(`Para ${formatDateEs(r.date)} en ${r.zone} tengo: ${near.join(', ')}. ¿A qué hora os gustaría venir?`, `On ${r.date} (${r.zone}) I have: ${near.join(', ')}. What time suits you?`));
    }
    if (!r.name) { state.awaiting = 'name'; return done(L(`Hay hueco a las ${r.time}. ¿A nombre de quién la apunto?`, `${r.time} is available. What name should I put it under?`)); }
    state.awaiting = 'confirm';
    return done(L(`Te resumo: ${formatDateEs(r.date)} a las ${r.time}, ${r.partySize} personas, ${r.zone}, a nombre de ${r.name}. Uso este número de WhatsApp como contacto. ¿Registro la solicitud?`, `Summary: ${r.date} at ${r.time}, ${r.partySize} people, ${r.zone}, name ${r.name}. I’ll use this WhatsApp number. Shall I register the request?`));
  }

  // Alérgenos / dietas
  if (/alerg|gluten|celiac|vegan|vegetar|lactosa|allerg|marisco|frutos secos/.test(t)) {
    const menu = await call('consultar_carta', {});
    const dish = menu.resultados.find((p) => t.includes(norm(p.nombre).split(' ')[0]) && norm(p.nombre).split(' ')[0].length > 3)
      || (await call('consultar_carta', { busqueda: t.split(' ').filter((w) => w.length > 4).slice(-1)[0] || '' })).resultados[0];
    if (dish && t.includes(norm(dish.nombre).split(' ')[0])) {
      const d = await call('consultar_plato', { id: dish.id });
      if (!d.alergenos_verificados) return done(L(`Los alérgenos de ${d.nombre} todavía no están verificados por el restaurante, así que prefiero no decirte nada sin confirmar. Pregunta al personal o te paso con una persona.`, `The allergens for ${d.nombre} aren’t verified yet, so I’d rather not guess. Please ask the staff.`));
      return done(L(`${d.nombre} lleva estos alérgenos registrados: ${d.alergenos.join(', ') || 'ninguno de los 14 declarados'}.`, `${d.nombre} contains these registered allergens: ${d.alergenos.join(', ') || 'none of the 14 declared'}.`) + (d.modificaciones_validadas.length ? L(` Se puede pedir: ${d.modificaciones_validadas.join('; ')}.`, ` Available changes: ${d.modificaciones_validadas.join('; ')}.`) : ''));
    }
    const diet = /vegan/.test(t) ? 'vegano' : /vegetar/.test(t) ? 'vegetariano' : /gluten|celiac/.test(t) ? 'sin_gluten' : null;
    if (diet) {
      const r = await call('consultar_carta', { dieta: diet });
      return done(L(`Platos marcados como ${diet.replace('_', ' ')} (con alérgenos verificados): `, `Dishes marked ${diet}: `) + r.resultados.map((p) => p.nombre).join(', ') + '.');
    }
    return done(L('Dime qué plato te interesa y te digo sus alérgenos registrados.', 'Tell me which dish and I’ll share its registered allergens.'));
  }

  // Carta y recomendaciones
  if (/carta|menu|precio|cuanto|recomiend|tipic|comer|plato|tapa|guiso|vino|price|recommend|eat|dish|wine/.test(t)) {
    const cat = /vino|wine|jerez/.test(t) && !/comer/.test(t) ? 'vinos-jerez' : /tipic|recomiend|recommend|tradicion/.test(t) ? 'guisos' : undefined;
    const r = await call('consultar_carta', cat ? { categoria: cat } : { busqueda: '' });
    const list = r.resultados.filter((p) => p.disponible).slice(0, 5);
    const lines = list.map((p) => `• ${p.nombre} — ${p.precio.toFixed(2).replace('.', ',')} €${p.unidad ? ' (' + p.unidad + ')' : ''}`).join('\n');
    return done((cat === 'guisos' ? L('Si te apetece algo tradicional de aquí, te recomiendo:\n', 'For something traditional from Jerez:\n') : L('Te cuento algunas cosas de la carta:\n', 'Some dishes from our menu:\n')) + lines + L('\n\nLa carta completa está en la web.', '\n\nThe full menu is on our website.') + (r.demo ? L(' (Precios de demostración.)', ' (Demo prices.)') : ''));
  }

  // Horarios y ubicación
  if (/horario|abr|cierr|hora|donde|direcc|ubicac|llegar|open|hours|where|address|telefono|phone/.test(t)) {
    const i = await call('consultar_info_restaurante', {});
    const h = Object.entries(i.horario_semanal).map(([d, v]) => `${d}: ${v.join(' / ')}`).join('\n');
    return done(L(`Estamos en ${i.direccion}.\n\nHorario:\n${h}`, `We’re at ${i.direccion}.\n\nOpening hours:\n${h}`) + (i.horario_validado ? '' : L('\n\n(Horario de demostración pendiente de validar.)', '\n\n(Demo hours, pending validation.)')));
  }

  if (/^(hola|buenas|hey|hello|hi|buenos dias|buenas tardes|buenas noches)\b/.test(t)) {
    return done(en ? 'Hi! I’m La Gabriela’s assistant. I can help with the menu, opening hours and table requests. Want to talk to a person? Just say so.' : cfg.assistant.greeting);
  }
  if (/gracias|thank/.test(t)) return done(L('¡A ti! Aquí estamos pa darte gloria.', 'Thank you! See you soon.'));

  return done(L('No estoy seguro de eso y prefiero no inventarme nada. Puedo ayudarte con la carta, horarios o una reserva, o pasarte con una persona del equipo si lo prefieres.', 'I’m not sure about that and don’t want to make things up. I can help with the menu, hours or a booking, or pass you to a person.'));
}

const tm = (x) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3));
