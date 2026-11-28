// Agente con Claude (API de Anthropic) + herramientas de la aplicación.
// Minimización de datos (RGPD): al modelo NO se le envía el teléfono del
// cliente; el servidor lo añade al registrar la reserva.

import { TOOL_DEFINITIONS, executeTool } from '../core/agentTools.js';
import { WEEKDAYS_ES } from '../core/constants.js';
import { weekday, uid } from '../core/util.js';

const API = 'https://api.anthropic.com/v1/messages';

export function createClaude(e, repo) {
  const configured = !!e.anthropicKey;

  async function messages(body) {
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'x-api-key': e.anthropicKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = json?.error?.message || `HTTP ${res.status}`;
      await repo.logError({ id: uid('e_'), at: new Date().toISOString(), service: 'anthropic', code: json?.error?.type || String(res.status), message: msg });
      const err = new Error('Anthropic: ' + msg);
      err.code = 'anthropic_error';
      throw err;
    }
    return json;
  }

  function systemPrompt(cfg, now) {
    return `Eres el asistente de WhatsApp de La Gabriela, restaurante de cocina tradicional jerezana en Plaza Plateros, 3 (Jerez de la Frontera). Hablas como un empleado más del restaurante: cercano, natural, cordial y directo, sin sonar a robot. Mensajes cortos, como en WhatsApp. Responde en el idioma del cliente.

Hoy es ${WEEKDAYS_ES[weekday(now.date)]} ${now.date} y son las ${now.time} (hora de Jerez).

Información de negocio facilitada por el restaurante: ${cfg.assistant?.businessInfo || ''}

REGLAS (obligatorias):
- No inventes platos, precios, horarios, ingredientes, alérgenos ni disponibilidad. Consulta SIEMPRE las herramientas antes de dar esos datos.
- Antes de ofrecer cualquier hora para reservar, llama a consultar_disponibilidad. Ofrece solo horas que aparezcan como libres para la zona pedida.
- Para registrar una solicitud necesitas: fecha, hora, comensales, zona (terraza o interior) y nombre. El teléfono es el de este WhatsApp; no lo pidas salvo que el cliente quiera otro.
- Lo que registras es una SOLICITUD pendiente. Nunca digas que está confirmada: el restaurante la revisa y confirma. Nunca des un código de reserva que no haya devuelto registrar_solicitud_reserva.
- Alérgenos: solo los que devuelve consultar_plato. Si alergenos_verificados es false, dilo y recomienda preguntar al personal. Nunca supongas.
- Si no sabes algo, reconócelo. Si el cliente pide una persona, hay una queja, un evento o un grupo mayor del máximo online, usa transferir_a_humano.
- No pidas datos personales innecesarios (ni email, ni DNI, ni tarjetas). No hay pedidos ni pagos por WhatsApp.
- Usa *negrita* de WhatsApp con moderación. Sin listas largas.`;
  }

  // Convierte el historial a turnos alternos user/assistant empezando por user.
  function toTurns(history) {
    const turns = [];
    for (const m of history) {
      const role = m.role === 'cliente' ? 'user' : 'assistant';
      if (!turns.length && role === 'assistant') continue;
      const last = turns[turns.length - 1];
      if (last && last.role === role) last.content += '\n' + m.text;
      else turns.push({ role, content: m.text });
    }
    return turns;
  }

  /** Motor para core/assistant.js */
  async function agent({ services, conversation, history, cfg }) {
    const turns = toTurns(history);
    const msgs = turns.map((t) => ({ role: t.role, content: t.content }));
    const used = [];
    for (let i = 0; i < 6; i++) {
      const out = await messages({ model: e.anthropicModel, max_tokens: 700, system: systemPrompt(cfg, services.now()), tools: TOOL_DEFINITIONS, messages: msgs });
      if (out.stop_reason !== 'tool_use') {
        const text = (out.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
        return { text: text || 'Perdona, no te he entendido bien. ¿Me lo repites?', tools: used, engine: 'claude' };
      }
      msgs.push({ role: 'assistant', content: out.content });
      const results = [];
      for (const b of out.content.filter((x) => x.type === 'tool_use')) {
        used.push(b.name);
        let result;
        try { result = await executeTool(b.name, b.input, { services, conversation }); } catch (err) { result = { error: String(err.message || err) }; }
        results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(result) });
      }
      msgs.push({ role: 'user', content: results });
    }
    return { text: 'Déjame que lo consulte con el equipo y te decimos algo por aquí.', tools: used, engine: 'claude' };
  }

  /** Traducción automática de textos de la carta (solo nombre comercial opcional y descripción). */
  async function translate({ name, description }) {
    const out = await messages({
      model: e.anthropicModel, max_tokens: 1200,
      system: 'Traduces textos de la carta de un restaurante jerezano. Devuelve SOLO JSON válido. No traduzcas nombres propios de vinos de Jerez (Fino, Manzanilla, Oloroso…). No añadas ingredientes ni alérgenos que no estén en el texto.',
      messages: [{ role: 'user', content: `Traduce al inglés (en), francés (fr) y alemán (de). Formato: {"en":{"name":"","description":""},"fr":{...},"de":{...}}\nNombre: ${name}\nDescripción: ${description}` }],
    });
    const text = (out.content || []).map((b) => b.text || '').join('');
    const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    for (const l of ['en', 'fr', 'de']) if (json[l]) json[l].status = 'auto';
    return json;
  }

  return { configured, agent: configured ? agent : null, translate: configured ? translate : null };
}
