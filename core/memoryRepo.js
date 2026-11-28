// Repositorio en memoria. Se usa en la demo (navegador, con persistencia en
// localStorage) y en el servidor cuando todavía no hay Supabase configurado.
// Implementa la misma interfaz que server/supabaseRepo.js.

import { findTables } from './availability.js';
import { AppError, clone, normalizePhone } from './util.js';

export function createMemoryRepo(initialState, { onChange } = {}) {
  let s = clone(initialState);
  const changed = () => onChange && onChange(s);
  const byId = (arr, id) => arr.find((x) => x.id === id);

  const repo = {
    kind: 'memory',
    _state: () => s,
    _replace(next) { s = clone(next); changed(); },

    // ---- configuración
    async getConfig() { return clone(s.config); },
    async saveConfig(cfg) { s.config = clone(cfg); changed(); return clone(s.config); },

    // ---- reservas
    async listReservations({ from, to, status, date, q } = {}) {
      let r = s.reservations;
      if (date) r = r.filter((x) => x.date === date);
      if (from) r = r.filter((x) => x.date >= from);
      if (to) r = r.filter((x) => x.date <= to);
      if (status) r = r.filter((x) => (Array.isArray(status) ? status.includes(x.status) : x.status === status));
      if (q) {
        const n = q.toLowerCase();
        r = r.filter((x) => x.name.toLowerCase().includes(n) || x.code.toLowerCase().includes(n) || (x.phone || '').includes(n));
      }
      return clone(r.slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)));
    },
    async getReservation(id) { return clone(byId(s.reservations, id) || null); },
    async getReservationByToken(token) { return clone(s.reservations.find((r) => r.token && r.token === token) || null); },
    async getReservationByCode(code) {
      return clone(s.reservations.find((r) => r.code.toUpperCase() === String(code).toUpperCase().trim()) || null);
    },
    async listReservationsByPhone(phone) {
      const n = normalizePhone(phone);
      return clone(s.reservations.filter((r) => normalizePhone(r.phone) === n));
    },
    // Inserción atómica: vuelve a comprobar, en el mismo paso, que las mesas
    // siguen libres. En memoria (un solo hilo) basta con hacerlo sin await.
    async insertReservationChecked(r, config) {
      if (r.tableIds?.length) {
        const ok = findTables({ ...config, tables: config.tables.filter((t) => r.tableIds.includes(t.id)) }, s.reservations, r);
        if (!ok) throw new AppError('sin_disponibilidad', 'Las mesas acaban de ocuparse. Elige otra hora.', 409);
      }
      s.reservations.push(clone(r));
      changed();
      return clone(r);
    },
    async updateReservationChecked(id, patch, config) {
      const cur = byId(s.reservations, id);
      if (!cur) throw new AppError('no_encontrada', 'Reserva no encontrada', 404);
      const next = { ...cur, ...patch };
      if (next.tableIds?.length && ['pendiente', 'confirmada'].includes(next.status)) {
        const ok = findTables({ ...config, tables: config.tables.filter((t) => next.tableIds.includes(t.id)) }, s.reservations, { ...next, excludeId: id });
        if (!ok) throw new AppError('sin_disponibilidad', 'No hay mesa libre para ese cambio.', 409);
      }
      Object.assign(cur, clone(patch));
      changed();
      return clone(cur);
    },
    async updateReservation(id, patch) {
      const cur = byId(s.reservations, id);
      if (!cur) throw new AppError('no_encontrada', 'Reserva no encontrada', 404);
      Object.assign(cur, clone(patch));
      changed();
      return clone(cur);
    },

    // ---- carta
    async listCategories() { return clone(s.categories.slice().sort((a, b) => a.order - b.order)); },
    async saveCategory(c) {
      const i = s.categories.findIndex((x) => x.id === c.id);
      if (i >= 0) s.categories[i] = clone(c); else s.categories.push(clone(c));
      changed();
      return clone(c);
    },
    async deleteCategory(id) { s.categories = s.categories.filter((c) => c.id !== id); changed(); },
    async listProducts() { return clone(s.products.slice().sort((a, b) => a.order - b.order)); },
    async getProduct(id) { return clone(byId(s.products, id) || null); },
    async saveProduct(p) {
      const i = s.products.findIndex((x) => x.id === p.id);
      if (i >= 0) s.products[i] = clone(p); else s.products.push(clone(p));
      changed();
      return clone(p);
    },
    async deleteProduct(id) { s.products = s.products.filter((p) => p.id !== id); changed(); },

    // ---- conversaciones del asistente
    async listConversations() { return clone(s.conversations.slice().sort((a, b) => (b.lastMessageAt || '').localeCompare(a.lastMessageAt || ''))); },
    async getConversation(id) { return clone(byId(s.conversations, id) || null); },
    async getConversationByPhone(phone) { return clone(s.conversations.find((c) => c.phone === phone) || null); },
    async saveConversation(c) {
      const i = s.conversations.findIndex((x) => x.id === c.id);
      if (i >= 0) s.conversations[i] = clone(c); else s.conversations.push(clone(c));
      changed();
      return clone(c);
    },
    async deleteConversation(id) {
      s.conversations = s.conversations.filter((c) => c.id !== id);
      s.messages = s.messages.filter((m) => m.conversationId !== id);
      changed();
    },
    async listMessages(conversationId) { return clone(s.messages.filter((m) => m.conversationId === conversationId)); },
    async addMessage(m) { s.messages.push(clone(m)); changed(); return clone(m); },
    async purgeConversationsBefore(iso) {
      const old = s.conversations.filter((c) => (c.lastMessageAt || '') < iso).map((c) => c.id);
      s.conversations = s.conversations.filter((c) => !old.includes(c.id));
      s.messages = s.messages.filter((m) => !old.includes(m.conversationId));
      changed();
      return old.length;
    },

    // ---- errores, auditoría, avisos
    async logError(e) { s.errors.unshift(clone(e)); s.errors = s.errors.slice(0, 200); changed(); },
    async listErrors(limit = 50) { return clone(s.errors.slice(0, limit)); },
    async clearErrors() { s.errors = []; changed(); },
    async addAudit(a) { s.audit.unshift(clone(a)); s.audit = s.audit.slice(0, 500); changed(); },
    async listAudit(limit = 100) { return clone(s.audit.slice(0, limit)); },
    async addNotification(n) { s.notifications.unshift(clone(n)); s.notifications = s.notifications.slice(0, 200); changed(); },
    async listNotifications(limit = 30) { return clone(s.notifications.slice(0, limit)); },
    async markNotificationsRead() { s.notifications.forEach((n) => { n.read = true; }); changed(); },
  };
  return repo;
}
