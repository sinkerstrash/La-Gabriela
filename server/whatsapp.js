// WhatsApp Business Cloud API (oficial de Meta). Sin automatizaciones de WhatsApp Web.
import crypto from 'node:crypto';
import { uid } from '../core/util.js';

export function createWhatsApp(e, repo) {
  const configured = !!(e.waToken && e.waPhoneId && e.waVerifyToken && e.waAppSecret);
  const base = `https://graph.facebook.com/${e.waApiVersion}`;

  async function call(path, body, method = 'POST') {
    if (!configured) {
      const err = new Error('WhatsApp no configurado (integración pendiente)');
      err.code = 'whatsapp_pendiente';
      throw err;
    }
    const res = await fetch(`${base}/${path}`, {
      method,
      headers: { Authorization: `Bearer ${e.waToken}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = json?.error?.message || `HTTP ${res.status}`;
      await repo.logError({ id: uid('e_'), at: new Date().toISOString(), service: 'whatsapp', code: String(json?.error?.code || res.status), message: msg });
      const err = new Error(msg);
      err.code = 'whatsapp_error';
      throw err;
    }
    return json;
  }

  const to = (phone) => String(phone).replace(/[^\d]/g, '');

  const wa = {
    configured,
    lastCheck: null,
    verifySignature(raw, header) {
      if (!e.waAppSecret || !header) return false;
      const expected = 'sha256=' + crypto.createHmac('sha256', e.waAppSecret).update(raw).digest('hex');
      const a = Buffer.from(expected);
      const b = Buffer.from(String(header));
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    },
    sendText(phone, body) {
      return call(`${e.waPhoneId}/messages`, { messaging_product: 'whatsapp', recipient_type: 'individual', to: to(phone), type: 'text', text: { preview_url: false, body: String(body).slice(0, 4000) } });
    },
    sendTemplate(phone, name, params = [], lang = 'es') {
      return call(`${e.waPhoneId}/messages`, {
        messaging_product: 'whatsapp', to: to(phone), type: 'template',
        template: { name, language: { code: lang }, components: [{ type: 'body', parameters: params.map((t) => ({ type: 'text', text: String(t) })) }] },
      });
    },
    markRead(messageId) {
      return call(`${e.waPhoneId}/messages`, { messaging_product: 'whatsapp', status: 'read', message_id: messageId }).catch(() => {});
    },
    async check() {
      try {
        const r = await call(`${e.waPhoneId}?fields=display_phone_number,verified_name,quality_rating`, null, 'GET');
        wa.lastCheck = { ok: true, at: new Date().toISOString(), message: `Conectado: ${r.display_phone_number || ''} ${r.verified_name ? '(' + r.verified_name + ')' : ''}`.trim() };
      } catch (err) {
        wa.lastCheck = { ok: false, at: new Date().toISOString(), message: err.code === 'whatsapp_pendiente' ? 'Integración pendiente' : 'Error: ' + err.message };
      }
      return wa.lastCheck;
    },
    /** Extrae mensajes entrantes y errores de estado del payload del webhook. */
    parse(payload) {
      const incoming = [];
      const statusErrors = [];
      for (const entry of payload?.entry || []) {
        for (const ch of entry.changes || []) {
          const v = ch.value || {};
          const names = Object.fromEntries((v.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']));
          for (const m of v.messages || []) {
            incoming.push({
              id: m.id, from: '+' + m.from, name: names[m.from] || '', type: m.type,
              text: m.type === 'text' ? m.text?.body : m.type === 'button' ? m.button?.text : m.type === 'interactive' ? (m.interactive?.button_reply?.title || m.interactive?.list_reply?.title) : null,
            });
          }
          for (const s of v.statuses || []) if (s.status === 'failed') statusErrors.push({ id: s.id, errors: s.errors });
        }
      }
      return { incoming, statusErrors };
    },
  };
  return wa;
}
