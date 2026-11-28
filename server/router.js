// Router HTTP único (una sola función serverless en Vercel: api/[...path].js).
// También se monta en el servidor de desarrollo de Vite.

import { getContext, integrationStatus } from './context.js';
import { login, requireAdmin } from './auth.js';
import { handleIncoming } from '../core/assistant.js';
import { buildDemoState } from '../core/seed.js';
import { AppError, uid, nowParts, addDays } from '../core/util.js';

const routes = [];
const on = (method, pattern, fn, opts = {}) => {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
  routes.push({ method, re, keys, fn, ...opts });
};

// ---------- rate limit sencillo por IP (por instancia) ----------
const hits = new Map();
function limit(req, key, max, windowMs) {
  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  const k = `${key}:${ip}`;
  const nowMs = Date.now();
  const arr = (hits.get(k) || []).filter((t) => nowMs - t < windowMs);
  if (arr.length >= max) throw new AppError('demasiadas_peticiones', 'Demasiadas solicitudes seguidas. Prueba en unos minutos.', 429);
  arr.push(nowMs);
  hits.set(k, arr);
}

// ================= Público =================
on('GET', '/public/config', ({ ctx }) => ctx.services.publicConfig());
on('GET', '/public/menu', ({ ctx }) => ctx.services.publicMenu());
on('GET', '/public/availability', ({ ctx, query }) => ctx.services.availability({ date: query.date, partySize: query.partySize, zone: query.zone }));
on('GET', '/public/availability-range', ({ ctx, query }) => ctx.services.availabilityRange({ from: query.from, days: query.days, partySize: query.partySize, zone: query.zone }));
on('POST', '/public/reservations', ({ ctx, body, req }) => {
  limit(req, 'res', 8, 10 * 60 * 1000);
  if (body.website) throw new AppError('spam', 'Solicitud no válida', 400); // honeypot
  return ctx.services.createReservation(body, { origin: 'web', consent: !!body.consent });
});
on('GET', '/public/reservations/:token', ({ ctx, params }) => ctx.services.getByToken(params.token));
on('PATCH', '/public/reservations/:token', ({ ctx, params, body, req }) => { limit(req, 'mod', 10, 10 * 60 * 1000); return ctx.services.modifyByToken(params.token, body); });
on('POST', '/public/reservations/:token/cancel', ({ ctx, params }) => ctx.services.cancelByToken(params.token));
on('GET', '/public/status', ({ ctx }) => {
  const s = integrationStatus(ctx);
  return { whatsappAssistant: s.whatsapp.state === 'conectado' || s.whatsapp.state === 'configurado', demoData: !ctx.useSupabase, demoLogin: !ctx.useSupabase && !ctx.env.adminPassword && ctx.env.demoMode };
});

// ================= Autenticación =================
on('POST', '/auth/login', ({ ctx, body, req }) => { limit(req, 'login', 10, 15 * 60 * 1000); return login(ctx, body); });
on('GET', '/auth/me', async ({ ctx, req }) => ({ user: await requireAdmin(ctx, req), integrations: integrationStatus(ctx) }));

// ================= Panel (requiere sesión) =================
const A = { admin: true };
on('GET', '/admin/dashboard', ({ ctx, query }) => ctx.services.dashboard(query.date), A);
on('GET', '/admin/reservations', ({ ctx, query }) => ctx.services.listReservations({ from: query.from, to: query.to, date: query.date, status: query.status ? query.status.split(',') : undefined, q: query.q }), A);
on('POST', '/admin/reservations', ({ ctx, body, user }) => ctx.services.adminCreateReservation(body, user.email), A);
on('PATCH', '/admin/reservations/:id', ({ ctx, params, body, user }) => ctx.services.adminUpdateReservation(params.id, body, user.email), A);
on('POST', '/admin/reservations/:id/status', ({ ctx, params, body, user }) => ctx.services.setReservationStatus(params.id, body.status, user.email, body.note), A);
on('POST', '/admin/reservations/:id/anonymize', ({ ctx, params, user }) => ctx.services.anonymizeReservation(params.id, user.email), A);
on('GET', '/admin/availability', ({ ctx, query }) => ctx.services.availability({ date: query.date, partySize: query.partySize, zone: query.zone }), A);

on('GET', '/admin/config', ({ ctx }) => ctx.services.getConfig(), A);
on('PUT', '/admin/config', ({ ctx, body, user }) => ctx.services.updateConfig(body, user.email), A);

on('GET', '/admin/menu', ({ ctx }) => ctx.services.adminMenu(), A);
on('POST', '/admin/products', ({ ctx, body, user }) => ctx.services.saveProduct({ ...body, id: undefined }, user.email), A);
on('PUT', '/admin/products/:id', ({ ctx, params, body, user }) => ctx.services.saveProduct({ ...body, id: params.id }, user.email), A);
on('PATCH', '/admin/products/:id', ({ ctx, params, body, user }) => ctx.services.patchProduct(params.id, body, user.email), A);
on('DELETE', '/admin/products/:id', async ({ ctx, params, user }) => { await ctx.services.deleteProduct(params.id, user.email); return { ok: true }; }, A);
on('POST', '/admin/categories', ({ ctx, body, user }) => ctx.services.saveCategory(body, user.email), A);
on('PUT', '/admin/categories/:id', ({ ctx, params, body, user }) => ctx.services.saveCategory({ ...body, id: params.id }, user.email), A);
on('DELETE', '/admin/categories/:id', async ({ ctx, params, user }) => { await ctx.services.deleteCategory(params.id, user.email); return { ok: true }; }, A);
on('POST', '/admin/upload', async ({ ctx, body, user }) => {
  const m = /^data:(image\/(jpeg|png|webp));base64,(.+)$/.exec(body.dataUrl || '');
  if (!m) throw new AppError('imagen', 'Formato no admitido (JPG, PNG o WebP)', 422);
  const buf = Buffer.from(m[3], 'base64');
  if (buf.length > 2.5 * 1024 * 1024) throw new AppError('imagen', 'La imagen supera 2,5 MB', 422);
  if (!ctx.useSupabase) return { url: body.dataUrl, storage: 'demo' };
  const path = `productos/${uid()}.${m[2] === 'jpeg' ? 'jpg' : m[2]}`;
  const { error } = await ctx.repo.db.storage.from('carta').upload(path, buf, { contentType: m[1], upsert: false });
  if (error) throw new AppError('imagen', 'No se pudo subir: ' + error.message, 500);
  await ctx.services.audit(user.email, 'carta.foto', { path });
  return { url: ctx.repo.db.storage.from('carta').getPublicUrl(path).data.publicUrl, storage: 'supabase' };
}, { ...A, maxBody: 4 * 1024 * 1024 });
on('POST', '/admin/translate', async ({ ctx, body }) => {
  if (!ctx.claude.translate) throw new AppError('anthropic_pendiente', 'Traducción automática no disponible: falta ANTHROPIC_API_KEY (integración pendiente).', 503);
  return ctx.claude.translate({ name: String(body.name || '').slice(0, 120), description: String(body.description || '').slice(0, 600) });
}, A);

on('GET', '/admin/conversations', ({ ctx }) => ctx.services.listConversations(), A);
on('GET', '/admin/conversations/:id', async ({ ctx, params }) => {
  const c = await ctx.services.getConversation(params.id);
  if (c.unread) await ctx.repo.saveConversation({ ...c, messages: undefined, unread: 0 });
  return c;
}, A);
on('POST', '/admin/conversations/:id/mode', ({ ctx, params, body, user }) => ctx.services.setConversationMode(params.id, body.mode, user.email, body.reason), A);
on('DELETE', '/admin/conversations/:id', async ({ ctx, params, user }) => { await ctx.services.deleteConversation(params.id, user.email); return { ok: true }; }, A);
on('POST', '/admin/conversations/:id/reply', async ({ ctx, params, body, user }) => {
  const c = await ctx.services.getConversation(params.id);
  const text = String(body.text || '').trim().slice(0, 2000);
  if (!text) throw new AppError('vacio', 'Escribe un mensaje', 422);
  let delivery = 'simulador';
  if (c.channel !== 'simulador') {
    try { await ctx.whatsapp.sendText(c.phone, text); delivery = 'enviado'; } catch (err) { delivery = err.code === 'whatsapp_pendiente' ? 'no_enviado_integracion_pendiente' : 'error_envio'; }
  }
  await ctx.repo.addMessage({ id: uid('m_'), conversationId: c.id, role: 'humano', text, at: new Date().toISOString(), engine: user.email, tools: [delivery] });
  await ctx.services.audit(user.email, 'asistente.respuesta_humana', { id: c.id, delivery });
  return { ...(await ctx.services.getConversation(c.id)), delivery };
}, A);
on('POST', '/admin/assistant/simulate', async ({ ctx, body }) => {
  const engine = body.engine === 'simulacion' || !ctx.claude.agent ? null : ctx.claude.agent;
  const phone = body.phone || '+34600000000';
  return handleIncoming({ services: ctx.services, phone, name: 'Simulador', text: String(body.text || '').slice(0, 1000), llm: engine, channel: 'simulador' });
}, A);
on('GET', '/admin/integrations', ({ ctx }) => integrationStatus(ctx), A);
on('POST', '/admin/integrations/check', async ({ ctx }) => { await ctx.whatsapp.check(); return integrationStatus(ctx); }, A);
on('GET', '/admin/errors', ({ ctx }) => ctx.services.listErrors(), A);
on('DELETE', '/admin/errors', async ({ ctx, user }) => { await ctx.services.clearErrors(user.email); return { ok: true }; }, A);
on('GET', '/admin/audit', ({ ctx }) => ctx.services.listAudit(), A);
on('GET', '/admin/notifications', ({ ctx }) => ctx.services.listNotifications(), A);
on('POST', '/admin/notifications/read', async ({ ctx }) => { await ctx.services.markNotificationsRead(); return { ok: true }; }, A);
on('POST', '/admin/demo/reset', async ({ ctx, user }) => {
  if (ctx.useSupabase) throw new AppError('no_permitido', 'Solo disponible con datos de demostración en memoria', 400);
  ctx.repo._replace(buildDemoState());
  await ctx.services.audit(user.email, 'demo.reiniciar');
  return { ok: true };
}, A);

// ================= WhatsApp (webhook oficial de Meta) =================
on('GET', '/whatsapp/webhook', ({ ctx, query, res }) => {
  if (query['hub.mode'] === 'subscribe' && ctx.env.waVerifyToken && query['hub.verify_token'] === ctx.env.waVerifyToken) {
    res.statusCode = 200; res.setHeader('content-type', 'text/plain'); res.end(String(query['hub.challenge'] || ''));
    return undefined;
  }
  throw new AppError('verificacion', 'Token de verificación incorrecto', 403);
});
on('POST', '/whatsapp/webhook', async ({ ctx, raw, body, req }) => {
  if (!ctx.whatsapp.configured) {
    await ctx.repo.logError({ id: uid('e_'), at: new Date().toISOString(), service: 'whatsapp', code: 'credenciales_pendientes', message: 'Llegó un webhook pero faltan credenciales: no se procesa.' });
    return { ignored: true };
  }
  if (!ctx.whatsapp.verifySignature(raw, req.headers['x-hub-signature-256'])) {
    await ctx.repo.logError({ id: uid('e_'), at: new Date().toISOString(), service: 'whatsapp', code: 'firma_invalida', message: 'Webhook con firma X-Hub-Signature-256 no válida: descartado.' });
    throw new AppError('firma', 'Firma no válida', 401);
  }
  const { incoming, statusErrors } = ctx.whatsapp.parse(body);
  for (const s of statusErrors) {
    await ctx.repo.logError({ id: uid('e_'), at: new Date().toISOString(), service: 'whatsapp', code: 'entrega_fallida', message: JSON.stringify(s.errors || []).slice(0, 400) });
  }
  for (const m of incoming) {
    ctx.whatsapp.markRead(m.id);
    const text = m.text || '[Mensaje no textual]';
    const out = await handleIncoming({ services: ctx.services, phone: m.from, name: m.name, text, waMessageId: m.id, llm: ctx.claude.agent, channel: 'whatsapp' });
    const reply = !m.text && out.reply ? 'De momento solo puedo leer mensajes de texto. ¿Me lo escribes?' : out.reply;
    if (reply) {
      try { await ctx.whatsapp.sendText(m.from, reply); } catch { /* error ya registrado */ }
    }
  }
  return { ok: true };
});

// ================= Tareas programadas =================
on('GET', '/cron/retention', async ({ ctx, req }) => {
  if (!ctx.env.cronSecret || req.headers.authorization !== `Bearer ${ctx.env.cronSecret}`) throw new AppError('no_autorizado', 'No autorizado', 401);
  const r = await ctx.services.runRetention();
  // Marcar como finalizadas las reservas confirmadas de días pasados
  const yesterday = addDays(nowParts().date, -1);
  const past = await ctx.repo.listReservations({ to: yesterday, status: 'confirmada' });
  for (const x of past) await ctx.services.setReservationStatus(x.id, 'finalizada', 'sistema');
  return { ...r, finalized: past.length };
});

// ================= Despachador =================
async function readBody(req, max) {
  if (req.rawBody) return req.rawBody;
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > max) throw new AppError('demasiado_grande', 'Petición demasiado grande', 413);
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    const url = new URL(req.url, 'http://x');
    // En Vercel todas las rutas /api/* se reescriben a /api/index?__path=…
    const rewritten = url.searchParams.get('__path');
    url.searchParams.delete('__path');
    const path = rewritten !== null ? '/' + rewritten.replace(/^\/+/, '') : url.pathname.replace(/^\/api/, '') || '/';
    const route = routes.find((r) => r.method === req.method && r.re.test(path));
    if (!route) throw new AppError('no_encontrado', 'Ruta no encontrada', 404);
    const params = {};
    const m = route.re.exec(path);
    route.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
    const raw = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? await readBody(req, route.maxBody || 256 * 1024) : Buffer.alloc(0);
    let body = {};
    if (raw.length) {
      try { body = JSON.parse(raw.toString('utf8')); } catch { throw new AppError('json', 'JSON no válido', 400); }
    }
    const ctx = getContext();
    const user = route.admin ? await requireAdmin(ctx, req) : null;
    const out = await route.fn({ ctx, req, res, params, query: Object.fromEntries(url.searchParams), body, raw, user });
    if (res.writableEnded) return;
    res.statusCode = 200;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(out ?? { ok: true }));
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) console.error(e);
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: { code: e.code || 'error', message: status >= 500 && !e.code ? 'Error interno' : e.message, fields: e.fields, alternatives: e.alternatives } }));
  }
}
