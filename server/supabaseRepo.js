// Repositorio sobre Supabase (PostgreSQL). Misma interfaz que core/memoryRepo.js.
// Usa la service_role key: este archivo SOLO se ejecuta en el servidor.

import { createClient } from '@supabase/supabase-js';
import { AppError, normalizePhone } from '../core/util.js';

const resFromRow = (x) => x && ({
  id: x.id, code: x.code, token: x.token, name: x.name, phone: x.phone, email: x.email,
  date: typeof x.date === 'string' ? x.date.slice(0, 10) : x.date, time: x.time, partySize: x.party_size, zone: x.zone,
  notes: x.notes, adminNotes: x.admin_notes, status: x.status, origin: x.origin, tableIds: x.table_ids || [],
  isDemo: x.is_demo, consentAt: x.consent_at, history: x.history || [], createdAt: x.created_at, updatedAt: x.updated_at,
});
const resToRow = (r) => {
  const m = {
    id: r.id, code: r.code, token: r.token, name: r.name, phone: r.phone, email: r.email, date: r.date, time: r.time,
    party_size: r.partySize, zone: r.zone, notes: r.notes, admin_notes: r.adminNotes, status: r.status, origin: r.origin,
    table_ids: r.tableIds, is_demo: r.isDemo, consent_at: r.consentAt, history: r.history, updated_at: r.updatedAt,
  };
  Object.keys(m).forEach((k) => m[k] === undefined && delete m[k]);
  return m;
};
const prodFromRow = (x) => x && ({ ...x.data, id: x.id, categoryId: x.category_id, price: Number(x.price), available: x.available, active: x.active, order: x.order, isDemo: x.is_demo, updatedAt: x.updated_at });
const prodToRow = (p) => {
  const { id, categoryId, price, available, active, order, isDemo, updatedAt, ...data } = p;
  return { id, category_id: categoryId, price, available, active, order, is_demo: !!isDemo, updated_at: updatedAt || new Date().toISOString(), data };
};
const convFromRow = (x) => x && ({ id: x.id, phone: x.phone, name: x.name, mode: x.mode, state: x.state, unread: x.unread, handoffReason: x.handoff_reason, channel: x.channel, isDemo: x.is_demo, createdAt: x.created_at, lastMessageAt: x.last_message_at });
const convToRow = (c) => ({ id: c.id, phone: c.phone, name: c.name || '', mode: c.mode, state: c.state || {}, unread: c.unread || 0, handoff_reason: c.handoffReason || '', channel: c.channel || 'whatsapp', is_demo: !!c.isDemo, last_message_at: c.lastMessageAt || new Date().toISOString() });
const msgFromRow = (x) => ({ id: x.id, conversationId: x.conversation_id, role: x.role, text: x.text, waId: x.wa_id, tools: x.tools || [], engine: x.engine, at: x.at });

export function createSupabaseRepo({ url, serviceKey }) {
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const ok = ({ data, error }) => {
    if (error) throw new AppError('bd_error', 'Error de base de datos: ' + error.message, 500);
    return data;
  };
  const duration = (config) => Math.max(30, Number(config.durationMinutes) || 105);

  return {
    kind: 'supabase',
    db,
    async getConfig() {
      const d = ok(await db.from('app_config').select('data').eq('id', 1).maybeSingle());
      if (!d) throw new AppError('sin_config', 'Falta la configuración inicial. Ejecuta npm run seed:supabase.', 500);
      return d.data;
    },
    async saveConfig(cfg) { ok(await db.from('app_config').upsert({ id: 1, data: cfg, updated_at: new Date().toISOString() })); return cfg; },

    async listReservations({ from, to, status, date, q } = {}) {
      let s = db.from('reservations').select('*').order('date').order('time');
      if (date) s = s.eq('date', date);
      if (from) s = s.gte('date', from);
      if (to) s = s.lte('date', to);
      if (status) s = Array.isArray(status) ? s.in('status', status) : s.eq('status', status);
      if (q) s = s.or(`name.ilike.%${q.replace(/[%,()]/g, '')}%,code.ilike.%${q.replace(/[%,()]/g, '')}%`);
      return ok(await s.limit(2000)).map(resFromRow);
    },
    async getReservation(id) { return resFromRow(ok(await db.from('reservations').select('*').eq('id', id).maybeSingle())); },
    async getReservationByToken(token) { return resFromRow(ok(await db.from('reservations').select('*').eq('token', token).maybeSingle())); },
    async getReservationByCode(code) { return resFromRow(ok(await db.from('reservations').select('*').eq('code', String(code).toUpperCase().trim()).maybeSingle())); },
    async listReservationsByPhone(phone) { return ok(await db.from('reservations').select('*').eq('phone', normalizePhone(phone))).map(resFromRow); },
    async insertReservationChecked(r, config) {
      const { data, error } = await db.rpc('insert_reservation_checked', { p: r, p_duration: duration(config) });
      if (error) {
        if (/sin_disponibilidad/.test(error.message)) throw new AppError('sin_disponibilidad', 'Las mesas acaban de ocuparse. Elige otra hora.', 409);
        throw new AppError('bd_error', error.message, 500);
      }
      return resFromRow(data);
    },
    async updateReservationChecked(id, patch, config) {
      const cur = await this.getReservation(id);
      const merged = { ...cur, ...patch };
      const { data, error } = await db.rpc('update_reservation_checked', { p_id: id, p: merged, p_duration: duration(config) });
      if (error) {
        if (/sin_disponibilidad/.test(error.message)) throw new AppError('sin_disponibilidad', 'No hay mesa libre para ese cambio.', 409);
        throw new AppError('bd_error', error.message, 500);
      }
      return resFromRow(data);
    },
    async updateReservation(id, patch) {
      return resFromRow(ok(await db.from('reservations').update({ ...resToRow(patch), updated_at: new Date().toISOString() }).eq('id', id).select().single()));
    },

    async listCategories() { return ok(await db.from('categories').select('*').order('order')).map((c) => ({ id: c.id, order: c.order, names: c.names, active: c.active, isDemo: c.is_demo })); },
    async saveCategory(c) { ok(await db.from('categories').upsert({ id: c.id, order: c.order, names: c.names, active: c.active, is_demo: !!c.isDemo })); return c; },
    async deleteCategory(id) { ok(await db.from('categories').delete().eq('id', id)); },
    async listProducts() { return ok(await db.from('products').select('*').order('order')).map(prodFromRow); },
    async getProduct(id) { return prodFromRow(ok(await db.from('products').select('*').eq('id', id).maybeSingle())); },
    async saveProduct(p) { ok(await db.from('products').upsert(prodToRow(p))); return p; },
    async deleteProduct(id) { ok(await db.from('products').delete().eq('id', id)); },

    async listConversations() { return ok(await db.from('conversations').select('*').order('last_message_at', { ascending: false }).limit(200)).map(convFromRow); },
    async getConversation(id) { return convFromRow(ok(await db.from('conversations').select('*').eq('id', id).maybeSingle())); },
    async getConversationByPhone(phone) { return convFromRow(ok(await db.from('conversations').select('*').eq('phone', phone).maybeSingle())); },
    async saveConversation(c) { ok(await db.from('conversations').upsert(convToRow(c))); return c; },
    async deleteConversation(id) { ok(await db.from('conversations').delete().eq('id', id)); },
    async listMessages(conversationId) { return ok(await db.from('messages').select('*').eq('conversation_id', conversationId).order('at').limit(500)).map(msgFromRow); },
    async addMessage(m) {
      ok(await db.from('messages').insert({ id: m.id, conversation_id: m.conversationId, role: m.role, text: m.text, wa_id: m.waId || null, tools: m.tools || [], engine: m.engine || null, at: m.at }));
      return m;
    },
    async purgeConversationsBefore(iso) { return ok(await db.rpc('purge_conversations_before', { p_before: iso })); },

    async logError(e) { await db.from('integration_errors').insert({ id: e.id, at: e.at, service: e.service, code: e.code, message: e.message, conversation_id: e.conversationId || null, is_demo: !!e.isDemo }); },
    async listErrors(limit = 50) { return ok(await db.from('integration_errors').select('*').order('at', { ascending: false }).limit(limit)).map((e) => ({ ...e, conversationId: e.conversation_id, isDemo: e.is_demo })); },
    async clearErrors() { ok(await db.from('integration_errors').delete().neq('id', '')); },
    async addAudit(a) { await db.from('audit_log').insert(a); },
    async listAudit(limit = 100) { return ok(await db.from('audit_log').select('*').order('at', { ascending: false }).limit(limit)); },
    async addNotification(n) { await db.from('notifications').insert({ id: n.id, at: n.at, type: n.type, reservation_id: n.reservationId || null, text: n.text, read: false }); },
    async listNotifications(limit = 30) { return ok(await db.from('notifications').select('*').order('at', { ascending: false }).limit(limit)).map((n) => ({ ...n, reservationId: n.reservation_id })); },
    async markNotificationsRead() { ok(await db.from('notifications').update({ read: true }).eq('read', false)); },

    // Para el script de carga inicial
    async _seed(state) {
      await this.saveConfig(state.config);
      for (const c of state.categories) await this.saveCategory(c);
      for (const p of state.products) await this.saveProduct(p);
      for (const r of state.reservations) ok(await db.from('reservations').upsert({ ...resToRow(r), created_at: r.createdAt }));
      for (const c of state.conversations) await this.saveConversation(c);
      for (const m of state.messages) await this.addMessage(m);
    },
  };
}
