// Cliente de datos del frontend. Dos modos:
//  - http  (producción): llama a /api/* — las claves viven solo en el servidor.
//  - local (vista previa estática): ejecuta la MISMA lógica de negocio (core/)
//    en el navegador sobre datos de demostración guardados en localStorage.
import { createMemoryRepo } from '../../core/memoryRepo.js';
import { createServices } from '../../core/service.js';
import { buildDemoState } from '../../core/seed.js';
import { handleIncoming } from '../../core/assistant.js';
import { AppError, uid } from '../../core/util.js';

export const MODE = import.meta.env.VITE_BACKEND === 'local' ? 'local' : 'http';
export const DATA_EVENT = 'gabriela:data';
const emit = () => window.dispatchEvent(new Event(DATA_EVENT));

// ------------------------------------------------------------------ HTTP
const TOKEN_KEY = 'gabriela_admin_token';
export const session = {
  get: () => { try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t) => { try { t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY); } catch {} },
};

async function req(method, path, body) {
  const headers = { 'content-type': 'application/json' };
  const t = session.get();
  if (t && (path.startsWith('/admin') || path.startsWith('/auth'))) headers.authorization = `Bearer ${t}`;
  let res;
  try {
    res = await fetch('/api' + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new AppError('red', 'No hay conexión con el servidor. Inténtalo de nuevo.', 0);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = json.error || {};
    if (res.status === 401 && path.startsWith('/admin')) { session.set(null); window.dispatchEvent(new Event('gabriela:logout')); }
    throw new AppError(e.code || 'error', e.message || 'Error inesperado', res.status, { fields: e.fields, alternatives: e.alternatives });
  }
  if (method !== 'GET') emit();
  return json;
}
const qs = (o) => '?' + new URLSearchParams(Object.entries(o || {}).filter(([, v]) => v !== undefined && v !== '' && v !== null)).toString();

const http = {
  public: {
    config: () => req('GET', '/public/config'),
    menu: () => req('GET', '/public/menu'),
    availability: (q) => req('GET', '/public/availability' + qs(q)),
    availabilityRange: (q) => req('GET', '/public/availability-range' + qs(q)),
    createReservation: (b) => req('POST', '/public/reservations', b),
    getReservation: (t) => req('GET', '/public/reservations/' + encodeURIComponent(t)),
    modifyReservation: (t, b) => req('PATCH', '/public/reservations/' + encodeURIComponent(t), b),
    cancelReservation: (t) => req('POST', `/public/reservations/${encodeURIComponent(t)}/cancel`),
  },
  auth: {
    login: (b) => req('POST', '/auth/login', b),
    me: () => req('GET', '/auth/me'),
  },
  admin: {
    dashboard: (date) => req('GET', '/admin/dashboard' + qs({ date })),
    reservations: (q) => req('GET', '/admin/reservations' + qs({ ...q, status: Array.isArray(q?.status) ? q.status.join(',') : q?.status })),
    availability: (q) => req('GET', '/admin/availability' + qs(q)),
    createReservation: (b) => req('POST', '/admin/reservations', b),
    updateReservation: (id, b) => req('PATCH', '/admin/reservations/' + id, b),
    setStatus: (id, status, note) => req('POST', `/admin/reservations/${id}/status`, { status, note }),
    anonymize: (id) => req('POST', `/admin/reservations/${id}/anonymize`),
    config: () => req('GET', '/admin/config'),
    saveConfig: (c) => req('PUT', '/admin/config', c),
    menu: () => req('GET', '/admin/menu'),
    createProduct: (p) => req('POST', '/admin/products', p),
    updateProduct: (id, p) => req('PUT', '/admin/products/' + id, p),
    patchProduct: (id, p) => req('PATCH', '/admin/products/' + id, p),
    deleteProduct: (id) => req('DELETE', '/admin/products/' + id),
    saveCategory: (c) => (c.id ? req('PUT', '/admin/categories/' + c.id, c) : req('POST', '/admin/categories', c)),
    deleteCategory: (id) => req('DELETE', '/admin/categories/' + id),
    upload: (dataUrl) => req('POST', '/admin/upload', { dataUrl }),
    translate: (b) => req('POST', '/admin/translate', b),
    conversations: () => req('GET', '/admin/conversations'),
    conversation: (id) => req('GET', '/admin/conversations/' + id),
    setMode: (id, mode, reason) => req('POST', `/admin/conversations/${id}/mode`, { mode, reason }),
    reply: (id, text) => req('POST', `/admin/conversations/${id}/reply`, { text }),
    deleteConversation: (id) => req('DELETE', '/admin/conversations/' + id),
    simulate: (b) => req('POST', '/admin/assistant/simulate', b),
    integrations: () => req('GET', '/admin/integrations'),
    checkIntegrations: () => req('POST', '/admin/integrations/check'),
    errors: () => req('GET', '/admin/errors'),
    clearErrors: () => req('DELETE', '/admin/errors'),
    audit: () => req('GET', '/admin/audit'),
    notifications: () => req('GET', '/admin/notifications'),
    readNotifications: () => req('POST', '/admin/notifications/read'),
    resetDemo: () => req('POST', '/admin/demo/reset'),
  },
};

// ------------------------------------------------------------------ LOCAL
function createLocal() {
  const KEY = 'gabriela_demo_v1';
  let initial;
  try { initial = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { initial = null; }
  if (!initial || !initial.config) initial = buildDemoState();
  const persist = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
  const repo = createMemoryRepo(initial, { onChange: persist });
  persist(repo._state());
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && e.newValue) { try { repo._replace(JSON.parse(e.newValue)); } catch {} emit(); }
  });
  const svc = createServices(repo);
  const me = 'demo@lagabriela.local';
  const authed = () => { if (!session.get()) throw new AppError('no_autenticado', 'Inicia sesión', 401); };
  const w = (fn, mutate = true) => async (...a) => {
    await new Promise((r) => setTimeout(r, 60)); // latencia simulada
    const out = await fn(...a);
    if (mutate) emit();
    return out;
  };
  const integrations = () => ({
    database: { state: 'demo', label: 'Demostración en este navegador (localStorage)', missing: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'] },
    whatsapp: { state: 'pendiente', label: 'Integración pendiente: faltan credenciales de Meta', missing: ['WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_APP_SECRET'] },
    anthropic: { state: 'pendiente', label: 'Sin ANTHROPIC_API_KEY: el asistente funciona en modo simulación (sin IA)', missing: ['ANTHROPIC_API_KEY'] },
    auth: { state: 'demo', label: 'Acceso de demostración' },
    templates: { reserva: null },
  });
  const A = (fn, mutate = true) => w(async (...a) => { authed(); return fn(...a); }, mutate);
  return {
    public: {
      config: w(() => svc.publicConfig(), false),
      menu: w(() => svc.publicMenu(), false),
      availability: w((q) => svc.availability(q), false),
      availabilityRange: w((q) => svc.availabilityRange(q), false),
      createReservation: w((b) => svc.createReservation(b, { origin: 'web', consent: !!b.consent })),
      getReservation: w((t) => svc.getByToken(t), false),
      modifyReservation: w((t, b) => svc.modifyByToken(t, b)),
      cancelReservation: w((t) => svc.cancelByToken(t)),
    },
    auth: {
      login: w(async ({ password }) => {
        if (password !== 'gabriela-demo') throw new AppError('credenciales', 'Contraseña incorrecta (demo: gabriela-demo)', 401);
        return { token: 'local-demo-' + uid(), user: { email: me, role: 'owner', demo: true }, mode: 'demo' };
      }, false),
      me: w(async () => { authed(); return { user: { email: me, role: 'owner', demo: true }, integrations: integrations() }; }, false),
    },
    admin: {
      dashboard: A((d) => svc.dashboard(d), false),
      reservations: A((q = {}) => svc.listReservations(q), false),
      availability: A((q) => svc.availability(q), false),
      createReservation: A((b) => svc.adminCreateReservation(b, me)),
      updateReservation: A((id, b) => svc.adminUpdateReservation(id, b, me)),
      setStatus: A((id, s, n) => svc.setReservationStatus(id, s, me, n)),
      anonymize: A((id) => svc.anonymizeReservation(id, me)),
      config: A(() => svc.getConfig(), false),
      saveConfig: A((c) => svc.updateConfig(c, me)),
      menu: A(() => svc.adminMenu(), false),
      createProduct: A((p) => svc.saveProduct({ ...p, id: undefined }, me)),
      updateProduct: A((id, p) => svc.saveProduct({ ...p, id }, me)),
      patchProduct: A((id, p) => svc.patchProduct(id, p, me)),
      deleteProduct: A((id) => svc.deleteProduct(id, me)),
      saveCategory: A((c) => svc.saveCategory(c, me)),
      deleteCategory: A((id) => svc.deleteCategory(id, me)),
      upload: A(async (dataUrl) => {
        if (dataUrl.length > 1.4e6) throw new AppError('imagen', 'En la demo del navegador, usa imágenes de menos de 1 MB', 422);
        return { url: dataUrl, storage: 'demo' };
      }),
      translate: A(async () => { throw new AppError('anthropic_pendiente', 'Traducción automática no disponible: falta ANTHROPIC_API_KEY (integración pendiente). Escribe la traducción a mano.', 503); }, false),
      conversations: A(() => svc.listConversations(), false),
      conversation: A(async (id) => {
        const c = await svc.getConversation(id);
        if (c.unread) { const { messages, ...rest } = c; await repo.saveConversation({ ...rest, unread: 0 }); }
        return c;
      }, false),
      setMode: A((id, m, r) => svc.setConversationMode(id, m, me, r)),
      reply: A(async (id, text) => {
        const c = await svc.getConversation(id);
        const delivery = c.channel === 'simulador' ? 'simulador' : 'no_enviado_integracion_pendiente';
        await repo.addMessage({ id: uid('m_'), conversationId: id, role: 'humano', text, at: new Date().toISOString(), engine: me, tools: [delivery] });
        return { ...(await svc.getConversation(id)), delivery };
      }),
      deleteConversation: A((id) => svc.deleteConversation(id, me)),
      simulate: A((b) => handleIncoming({ services: svc, phone: b.phone || '+34600000000', name: 'Simulador', text: b.text, channel: 'simulador' })),
      integrations: A(async () => integrations(), false),
      checkIntegrations: A(async () => integrations(), false),
      errors: A(() => svc.listErrors(), false),
      clearErrors: A(() => svc.clearErrors(me)),
      audit: A(() => svc.listAudit(), false),
      notifications: A(() => svc.listNotifications(), false),
      readNotifications: A(() => svc.markNotificationsRead()),
      resetDemo: A(async () => { repo._replace(buildDemoState()); }),
    },
  };
}

export const api = MODE === 'local' ? createLocal() : http;
