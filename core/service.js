// Lógica de negocio. Todas las operaciones (web, panel, asistente) pasan por
// aquí; el repositorio solo guarda datos. Así la regla "nunca superar la
// capacidad" se aplica igual venga la reserva de donde venga.

import { ALLERGENS, DIETARY, RESERVATION_STATUSES, ACTIVE_STATUSES, ORIGINS, LANGS } from './constants.js';
import { checkRules, findTables, dayAvailability, occupancyByShift, RULE_MESSAGES, shiftsForDate } from './availability.js';
import {
  AppError, nowParts, addDays, absMinutes, isValidPhone, isValidEmail, normalizePhone,
  reservationCode, randomToken, uid, clone,
} from './util.js';

const clean = (s, max = 500) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

export function createServices(repo, opts = {}) {
  const now = opts.now || (() => nowParts());
  const hooks = opts.hooks || {};

  async function audit(actor, action, detail = {}) {
    await repo.addAudit({ id: uid('a_'), at: new Date().toISOString(), actor: actor || 'sistema', action, detail });
  }

  async function notifyCustomer(r, event) {
    if (!hooks.notifyCustomer) return { sent: false, reason: 'sin_canal' };
    try { return await hooks.notifyCustomer(r, event); } catch (e) {
      await repo.logError({ id: uid('e_'), at: new Date().toISOString(), service: 'whatsapp', code: 'envio_fallido', message: String(e.message || e) });
      return { sent: false, reason: 'error' };
    }
  }

  // ---------------- Configuración pública ----------------
  async function publicConfig() {
    const c = await repo.getConfig();
    const today = now().date;
    return {
      isDemo: !!c.isDemo,
      capacityValidated: !!c.capacityValidated,
      hoursValidated: !!c.hoursValidated,
      restaurant: c.restaurant,
      shifts: c.shifts.filter((s) => s.active !== false).map(({ id, name, start, end, lastSeating }) => ({ id, name, start, end, lastSeating })),
      hours: c.hours,
      closedDates: (c.closedDates || []).filter((d) => d.date >= today),
      zones: c.zones.filter((z) => z.active !== false).map(({ id, name }) => ({ id, name })),
      rules: {
        minPartySize: c.rules.minPartySize, maxPartySize: c.rules.maxPartySize,
        maxAdvanceDays: c.rules.maxAdvanceDays, minAdvanceMinutes: c.rules.minAdvanceMinutes,
        conditions: c.rules.conditions, cancelUntilMinutes: c.rules.cancelUntilMinutes,
      },
      assistantEnabled: !!c.assistant?.enabled,
      today,
    };
  }

  // ---------------- Disponibilidad ----------------
  async function availability({ date, partySize = 2, zone }) {
    const c = await repo.getConfig();
    const res = await repo.listReservations({ date });
    return dayAvailability(c, res, { date, partySize: Number(partySize), zone: zone || undefined }, now());
  }

  async function availabilityRange({ from, days = 14, partySize = 2, zone }) {
    const c = await repo.getConfig();
    const start = from || now().date;
    const end = addDays(start, Math.min(62, Number(days) || 14) - 1);
    const all = await repo.listReservations({ from: start, to: end });
    const out = [];
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const a = dayAvailability(c, all.filter((r) => r.date === d), { date: d, partySize: Number(partySize), zone: zone || undefined }, now());
      out.push({ date: d, open: a.open, reason: a.reason, available: a.slots.some((s) => s.available) });
    }
    return out;
  }

  // ---------------- Reservas ----------------
  function validateInput(input, { requireName = true } = {}) {
    const r = {
      name: clean(input.name, 120),
      phone: normalizePhone(clean(input.phone, 30)),
      email: clean(input.email, 160).toLowerCase(),
      date: clean(input.date, 10),
      time: clean(input.time, 5),
      partySize: Number(input.partySize),
      zone: clean(input.zone, 30),
      notes: clean(input.notes, 600),
    };
    const errors = {};
    if (requireName && r.name.length < 2) errors.name = 'Indica nombre y apellidos.';
    if (!isValidPhone(r.phone)) errors.phone = 'Teléfono no válido.';
    if (!isValidEmail(r.email)) errors.email = 'Correo no válido.';
    if (!r.zone) errors.zone = 'Elige terraza o interior.';
    if (Object.keys(errors).length) throw new AppError('datos_invalidos', 'Revisa los datos del formulario.', 422, { fields: errors });
    return r;
  }

  function publicView(r, c) {
    if (!r) return null;
    const mins = absMinutes(r.date, r.time) - absMinutes(now().date, now().time);
    const limit = c?.rules?.cancelUntilMinutes ?? 120;
    const live = ACTIVE_STATUSES.includes(r.status);
    return {
      code: r.code, name: r.name, phone: r.phone, email: r.email, date: r.date, time: r.time,
      partySize: r.partySize, zone: r.zone, notes: r.notes, status: r.status, origin: r.origin,
      isDemo: !!r.isDemo, createdAt: r.createdAt,
      canCancel: live && mins > 0,
      canModify: live && mins > limit,
      cancelLimitMinutes: limit,
    };
  }

  async function createReservation(input, { origin = 'web', actor, skipAdvance = false, consent } = {}) {
    if (!ORIGINS.includes(origin)) throw new AppError('origen_invalido', 'Origen no válido');
    if (origin === 'web' && !consent) throw new AppError('consentimiento', 'Debes aceptar la política de privacidad.', 422, { fields: { consent: 'Necesario para gestionar tu reserva.' } });
    const c = await repo.getConfig();
    const data = validateInput(input);
    const rule = checkRules(c, data, skipAdvance ? { date: '1970-01-01', time: '00:00' } : now());
    if (rule && !(skipAdvance && ['antelacion_minima', 'demasiado_lejos'].includes(rule))) {
      throw new AppError(rule, RULE_MESSAGES[rule] || 'No es posible reservar a esa hora.', 409);
    }
    const sameDay = await repo.listReservations({ date: data.date });
    const tableIds = findTables(c, sameDay, data);
    if (!tableIds) throw new AppError('sin_disponibilidad', RULE_MESSAGES.sin_disponibilidad, 409, { alternatives: await alternatives(c, sameDay, data) });

    const autoConfirm = !!(c.capacityValidated && c.rules?.autoConfirm && origin !== 'whatsapp');
    const ts = new Date().toISOString();
    const r = {
      id: uid('r_'), code: reservationCode(), token: randomToken(24),
      ...data, status: autoConfirm ? 'confirmada' : 'pendiente', origin, tableIds,
      adminNotes: '', isDemo: false, consentAt: origin === 'web' ? ts : null,
      createdAt: ts, updatedAt: ts,
      history: [{ at: ts, action: 'creada', by: actor || origin, note: autoConfirm ? 'Confirmada automáticamente' : 'Solicitud registrada' }],
    };
    const saved = await repo.insertReservationChecked(r, c);
    await repo.addNotification({ id: uid('n_'), at: ts, type: 'nueva_reserva', reservationId: r.id, read: false, text: `Nueva solicitud (${origin}): ${r.name}, ${r.partySize} pax, ${r.date} ${r.time}, ${r.zone}` });
    if (actor) await audit(actor, 'reserva.crear', { id: r.id, code: r.code });
    if (hooks.onNewReservation) hooks.onNewReservation(saved).catch?.(() => {});
    return { reservation: publicView(saved, c), token: saved.token, id: saved.id };
  }

  async function alternatives(c, sameDay, data) {
    const out = [];
    const day = dayAvailability(c, sameDay, { date: data.date, partySize: data.partySize }, now());
    for (const s of day.slots) {
      for (const [z, ok] of Object.entries(s.zones)) if (ok) out.push({ date: data.date, time: s.time, zone: z });
    }
    return out.sort((a, b) => Math.abs(toM(a.time) - toM(data.time)) - Math.abs(toM(b.time) - toM(data.time))).slice(0, 4);
  }
  const toM = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

  async function getByToken(token) {
    if (!token || token.length < 20) throw new AppError('no_encontrada', 'Enlace no válido', 404);
    const r = await repo.getReservationByToken(token);
    if (!r) throw new AppError('no_encontrada', 'No encontramos esa reserva. Puede que el enlace haya caducado.', 404);
    return publicView(r, await repo.getConfig());
  }

  async function modifyByToken(token, changes) {
    const r = await repo.getReservationByToken(token);
    if (!r) throw new AppError('no_encontrada', 'Reserva no encontrada', 404);
    const c = await repo.getConfig();
    const view = publicView(r, c);
    if (!view.canModify) throw new AppError('no_modificable', `Solo se puede modificar hasta ${c.rules.cancelUntilMinutes} minutos antes. Llámanos y te ayudamos.`, 409);
    const next = validateInput({ ...r, ...pick(changes, ['date', 'time', 'partySize', 'zone', 'notes', 'email', 'phone', 'name']) });
    const rule = checkRules(c, next, now());
    if (rule) throw new AppError(rule, RULE_MESSAGES[rule], 409);
    const sameDay = await repo.listReservations({ date: next.date });
    const tableIds = findTables(c, sameDay, { ...next, excludeId: r.id });
    if (!tableIds) throw new AppError('sin_disponibilidad', RULE_MESSAGES.sin_disponibilidad, 409, { alternatives: await alternatives(c, sameDay.filter((x) => x.id !== r.id), next) });
    const ts = new Date().toISOString();
    const saved = await repo.updateReservationChecked(r.id, {
      ...next, tableIds, status: 'pendiente', updatedAt: ts,
      history: [...(r.history || []), { at: ts, action: 'modificada', by: 'cliente', note: 'Cambio solicitado desde el enlace; vuelve a pendiente' }],
    }, c);
    await repo.addNotification({ id: uid('n_'), at: ts, type: 'reserva_modificada', reservationId: r.id, read: false, text: `Modificación de ${r.code}: ${saved.date} ${saved.time}, ${saved.partySize} pax` });
    return publicView(saved, c);
  }

  async function cancelByToken(token) {
    const r = await repo.getReservationByToken(token);
    if (!r) throw new AppError('no_encontrada', 'Reserva no encontrada', 404);
    const c = await repo.getConfig();
    if (!publicView(r, c).canCancel) throw new AppError('no_cancelable', 'Esta reserva ya no se puede cancelar.', 409);
    const ts = new Date().toISOString();
    const saved = await repo.updateReservation(r.id, {
      status: 'cancelada', tableIds: [], updatedAt: ts,
      history: [...(r.history || []), { at: ts, action: 'cancelada', by: 'cliente', note: 'Cancelada desde el enlace seguro' }],
    });
    await repo.addNotification({ id: uid('n_'), at: ts, type: 'reserva_cancelada', reservationId: r.id, read: false, text: `Cancelación de ${r.code} (${r.name})` });
    return publicView(saved, c);
  }

  // --- Panel
  async function listReservations(filter = {}) { return repo.listReservations(filter); }

  async function adminCreateReservation(input, actor) {
    return createReservation(input, { origin: 'panel', actor, skipAdvance: true });
  }

  async function adminUpdateReservation(id, changes, actor) {
    const r = await repo.getReservation(id);
    if (!r) throw new AppError('no_encontrada', 'Reserva no encontrada', 404);
    const c = await repo.getConfig();
    const next = { ...r, ...pick(changes, ['name', 'phone', 'email', 'date', 'time', 'partySize', 'zone', 'notes', 'adminNotes']) };
    validateInput(next);
    next.phone = normalizePhone(next.phone);
    next.partySize = Number(next.partySize);
    const capacityChanged = ['date', 'time', 'partySize', 'zone'].some((k) => String(next[k]) !== String(r[k])) || changes.tableIds;
    const ts = new Date().toISOString();
    const patch = { ...pick(next, ['name', 'phone', 'email', 'date', 'time', 'partySize', 'zone', 'notes', 'adminNotes']), updatedAt: ts };
    if (capacityChanged && ACTIVE_STATUSES.includes(r.status)) {
      if (!shiftsForDate(c, next.date).open) throw new AppError('cerrado', 'El restaurante no abre ese día.', 409);
      const sameDay = await repo.listReservations({ date: next.date });
      let tableIds;
      if (Array.isArray(changes.tableIds) && changes.tableIds.length) {
        const sub = { ...c, tables: c.tables.filter((t) => changes.tableIds.includes(t.id)) };
        tableIds = findTables(sub, sameDay, { ...next, excludeId: id });
        if (!tableIds) throw new AppError('sin_disponibilidad', 'Esas mesas no están libres o no tienen sitio suficiente.', 409);
      } else {
        tableIds = findTables(c, sameDay, { ...next, excludeId: id });
        if (!tableIds) throw new AppError('sin_disponibilidad', 'No hay mesa libre para ese cambio. No se ha guardado.', 409);
      }
      patch.tableIds = tableIds;
      patch.history = [...(r.history || []), { at: ts, action: 'editada', by: actor, note: `Cambio de ${r.date} ${r.time} (${r.partySize}, ${r.zone}) a ${next.date} ${next.time} (${next.partySize}, ${next.zone})` }];
      const saved = await repo.updateReservationChecked(id, patch, c);
      await audit(actor, 'reserva.editar', { id, code: r.code });
      return saved;
    }
    patch.history = [...(r.history || []), { at: ts, action: 'editada', by: actor, note: 'Datos actualizados' }];
    const saved = await repo.updateReservation(id, patch);
    await audit(actor, 'reserva.editar', { id, code: r.code });
    return saved;
  }

  async function setReservationStatus(id, status, actor, note = '') {
    if (!RESERVATION_STATUSES.includes(status)) throw new AppError('estado_invalido', 'Estado no válido');
    const r = await repo.getReservation(id);
    if (!r) throw new AppError('no_encontrada', 'Reserva no encontrada', 404);
    if (r.status === status) return r;
    if (r.status === 'finalizada') throw new AppError('estado_invalido', 'Una reserva finalizada no se puede cambiar.');
    const c = await repo.getConfig();
    const ts = new Date().toISOString();
    const patch = { status, updatedAt: ts, history: [...(r.history || []), { at: ts, action: status, by: actor, note: clean(note, 300) }] };
    let saved;
    if (ACTIVE_STATUSES.includes(status) && !ACTIVE_STATUSES.includes(r.status)) {
      // Reactivar: hay que volver a encontrar mesa
      const sameDay = await repo.listReservations({ date: r.date });
      const tableIds = findTables(c, sameDay, { ...r, excludeId: id });
      if (!tableIds) throw new AppError('sin_disponibilidad', 'Ya no queda mesa para esa hora: no se puede reactivar.', 409);
      saved = await repo.updateReservationChecked(id, { ...patch, tableIds }, c);
    } else {
      if (!ACTIVE_STATUSES.includes(status)) patch.tableIds = status === 'finalizada' ? r.tableIds : [];
      saved = await repo.updateReservation(id, patch);
    }
    await audit(actor, 'reserva.estado', { id, code: r.code, from: r.status, to: status });
    if (['confirmada', 'rechazada', 'cancelada'].includes(status)) {
      const n = await notifyCustomer(saved, status);
      const h = { at: new Date().toISOString(), action: 'aviso_cliente', by: 'sistema', note: n.sent ? `Aviso enviado por ${n.channel}` : `Aviso al cliente pendiente (${n.reason === 'sin_canal' ? 'sin canal conectado: avisar por teléfono' : n.reason})` };
      saved = await repo.updateReservation(id, { history: [...saved.history, h] });
    }
    return saved;
  }

  async function anonymizeReservation(id, actor) {
    const r = await repo.getReservation(id);
    if (!r) throw new AppError('no_encontrada', 'Reserva no encontrada', 404);
    const ts = new Date().toISOString();
    const saved = await repo.updateReservation(id, {
      name: 'Anonimizado', phone: '', email: '', notes: '', adminNotes: '', token: null,
      status: ACTIVE_STATUSES.includes(r.status) ? 'cancelada' : r.status, tableIds: ACTIVE_STATUSES.includes(r.status) ? [] : r.tableIds,
      updatedAt: ts, history: [{ at: ts, action: 'anonimizada', by: actor, note: 'Datos personales suprimidos (RGPD)' }],
    });
    await audit(actor, 'rgpd.anonimizar_reserva', { id, code: r.code });
    return saved;
  }

  async function dashboard(date = now().date) {
    const c = await repo.getConfig();
    const [today, upcoming, pending, convs, notifications, errors] = await Promise.all([
      repo.listReservations({ date }),
      repo.listReservations({ from: date, to: addDays(date, 7), status: ['pendiente', 'confirmada'] }),
      repo.listReservations({ from: now().date, status: 'pendiente' }),
      repo.listConversations(),
      repo.listNotifications(15),
      repo.listErrors(5),
    ]);
    const msgs24 = [];
    for (const cv of convs.slice(0, 10)) msgs24.push(...(await repo.listMessages(cv.id)));
    const since = new Date(Date.now() - 86400000).toISOString();
    const recent = msgs24.filter((m) => m.at >= since);
    return {
      date,
      counts: {
        today: today.filter((r) => ACTIVE_STATUSES.includes(r.status)).length,
        todayCovers: today.filter((r) => ACTIVE_STATUSES.includes(r.status)).reduce((n, r) => n + r.partySize, 0),
        pending: pending.length,
        confirmedToday: today.filter((r) => r.status === 'confirmada').length,
        humanQueue: convs.filter((x) => x.mode === 'humano').length,
      },
      today,
      upcoming: upcoming.filter((r) => r.date > date || r.time >= now().time || r.date !== now().date).slice(0, 8),
      occupancy: occupancyByShift(c, today, date),
      conversations: convs.slice(0, 5),
      assistant: {
        enabled: !!c.assistant?.enabled,
        messages24h: recent.length,
        replies24h: recent.filter((m) => m.role === 'asistente').length,
        requests24h: recent.filter((m) => (m.tools || []).includes('registrar_solicitud_reserva')).length,
        handoffs: convs.filter((x) => x.mode === 'humano').length,
      },
      notifications,
      errors,
      flags: { isDemo: !!c.isDemo, capacityValidated: !!c.capacityValidated, hoursValidated: !!c.hoursValidated },
    };
  }

  // ---------------- Configuración (panel) ----------------
  async function getConfig() { return repo.getConfig(); }

  async function updateConfig(next, actor) {
    const cur = await repo.getConfig();
    const c = { ...cur, ...next };
    const ids = new Set();
    for (const t of c.tables || []) {
      if (!t.id || ids.has(t.id)) throw new AppError('config_invalida', `Identificador de mesa repetido o vacío: ${t.id || '(vacío)'}`);
      ids.add(t.id);
      if (!(Number(t.capacity) > 0)) throw new AppError('config_invalida', `La mesa ${t.id} necesita una capacidad mayor que 0`);
      if (!(c.zones || []).some((z) => z.id === t.zone)) throw new AppError('config_invalida', `La mesa ${t.id} tiene una zona que no existe`);
      t.capacity = Number(t.capacity);
    }
    for (const s of c.shifts || []) {
      if (!/^\d\d:\d\d$/.test(s.start) || !/^\d\d:\d\d$/.test(s.lastSeating)) throw new AppError('config_invalida', `Horas del turno ${s.name} no válidas`);
      if (s.lastSeating < s.start) throw new AppError('config_invalida', `En ${s.name}, la última entrada no puede ser antes de la apertura`);
    }
    if (c.rules.autoConfirm && !c.capacityValidated) throw new AppError('config_invalida', 'Para confirmar automáticamente, primero valida la capacidad real (mesas y aforo).');
    const saved = await repo.saveConfig(c);
    await audit(actor, 'config.actualizar', { keys: Object.keys(next) });
    return saved;
  }

  // ---------------- Carta ----------------
  async function publicMenu() {
    const [cats, prods] = await Promise.all([repo.listCategories(), repo.listProducts()]);
    const c = await repo.getConfig();
    return {
      isDemo: !!c.isDemo,
      categories: cats.filter((x) => x.active !== false),
      products: prods.filter((p) => p.active !== false).map((p) => ({
        ...p,
        modifications: (p.modifications || []).filter((m) => m.validated),
        // "Sin gluten" solo se muestra si los alérgenos están verificados
        dietary: (p.dietary || []).filter((d) => d !== 'sin_gluten' || (p.allergensVerified && !p.allergens.includes('gluten'))),
      })),
      updatedAt: prods.reduce((m, p) => (p.updatedAt > m ? p.updatedAt : m), ''),
    };
  }

  async function adminMenu() {
    const [categories, products] = await Promise.all([repo.listCategories(), repo.listProducts()]);
    return { categories, products };
  }

  function validateProduct(p) {
    const errors = {};
    if (!clean(p.name, 120)) errors.name = 'El nombre es obligatorio';
    if (!(Number(p.price) >= 0) || Number.isNaN(Number(p.price))) errors.price = 'Precio no válido';
    if (!p.categoryId) errors.categoryId = 'Elige una categoría';
    const bad = (p.allergens || []).filter((a) => !ALLERGENS[a]);
    if (bad.length) errors.allergens = 'Alérgeno desconocido: ' + bad.join(', ');
    const badD = (p.dietary || []).filter((d) => !DIETARY[d]);
    if (badD.length) errors.dietary = 'Etiqueta desconocida: ' + badD.join(', ');
    if ((p.dietary || []).includes('sin_gluten') && (p.allergens || []).includes('gluten')) errors.dietary = 'Un plato con gluten no puede marcarse "sin gluten"';
    if ((p.dietary || []).includes('vegano') && (p.allergens || []).some((a) => ['huevo', 'lacteos', 'pescado', 'crustaceos', 'moluscos'].includes(a))) errors.dietary = 'Un plato con alérgenos de origen animal no puede ser vegano';
    if (Object.keys(errors).length) throw new AppError('datos_invalidos', 'Revisa el producto', 422, { fields: errors });
  }

  async function saveProduct(input, actor) {
    validateProduct(input);
    const existing = input.id ? await repo.getProduct(input.id) : null;
    const translations = {};
    for (const l of LANGS.filter((x) => x !== 'es')) {
      const t = input.translations?.[l];
      if (t && (t.name || t.description)) translations[l] = { name: clean(t.name, 120), description: clean(t.description, 600), status: t.status === 'auto' ? 'auto' : 'revisada' };
    }
    const dietary = [...new Set(input.dietary || [])];
    if (dietary.includes('vegano') && !dietary.includes('vegetariano')) dietary.push('vegetariano');
    const p = {
      ...(existing || {}),
      id: existing?.id || slug(input.name) + '-' + uid().slice(0, 4),
      categoryId: input.categoryId,
      name: clean(input.name, 120),
      description: clean(input.description, 600),
      ingredients: (input.ingredients || []).map((x) => clean(x, 80)).filter(Boolean),
      price: Math.round(Number(input.price) * 100) / 100,
      priceUnit: clean(input.priceUnit, 40),
      allergens: [...new Set(input.allergens || [])],
      allergensVerified: !!input.allergensVerified,
      dietary,
      available: input.available !== false,
      active: input.active !== false,
      photo: input.photo || '',
      photoIsDemo: input.photo === existing?.photo ? !!existing?.photoIsDemo : false,
      featured: !!input.featured,
      modifications: (input.modifications || []).filter((m) => clean(m.es)).map((m) => ({ id: m.id || uid('mod_'), es: clean(m.es, 120), en: clean(m.en, 120), fr: clean(m.fr, 120), de: clean(m.de, 120), validated: !!m.validated })),
      translations,
      wine: input.wine || existing?.wine || null,
      pairing: input.pairing || existing?.pairing || [],
      order: Number(input.order) || existing?.order || 99,
      isDemo: existing ? !!existing.isDemo && !input.markReal : false,
      updatedAt: new Date().toISOString(),
    };
    const saved = await repo.saveProduct(p);
    await audit(actor, existing ? 'carta.editar' : 'carta.crear', { id: p.id, name: p.name, price: p.price });
    return saved;
  }

  async function patchProduct(id, patch, actor) {
    const p = await repo.getProduct(id);
    if (!p) throw new AppError('no_encontrado', 'Producto no encontrado', 404);
    const allowed = pick(patch, ['available', 'active', 'price', 'featured']);
    if ('price' in allowed) {
      allowed.price = Math.round(Number(allowed.price) * 100) / 100;
      if (!(allowed.price >= 0)) throw new AppError('datos_invalidos', 'Precio no válido', 422);
    }
    const saved = await repo.saveProduct({ ...p, ...allowed, updatedAt: new Date().toISOString() });
    await audit(actor, 'carta.cambio_rapido', { id, ...allowed });
    return saved;
  }

  async function deleteProduct(id, actor) {
    await repo.deleteProduct(id);
    await audit(actor, 'carta.eliminar', { id });
  }

  async function saveCategory(input, actor) {
    const names = {};
    for (const l of LANGS) names[l] = clean(input.names?.[l], 60);
    if (!names.es) throw new AppError('datos_invalidos', 'La categoría necesita nombre en español', 422);
    const cats = await repo.listCategories();
    const c = { id: input.id || slug(names.es), order: Number(input.order) || cats.length + 1, names, active: input.active !== false, isDemo: !!input.isDemo };
    await repo.saveCategory(c);
    await audit(actor, 'carta.categoria', { id: c.id });
    return c;
  }

  async function deleteCategory(id, actor) {
    const prods = await repo.listProducts();
    if (prods.some((p) => p.categoryId === id)) throw new AppError('categoria_con_productos', 'Mueve o elimina antes los productos de esta categoría.', 409);
    await repo.deleteCategory(id);
    await audit(actor, 'carta.categoria_eliminar', { id });
  }

  // ---------------- Asistente: datos para el panel ----------------
  async function listConversations() { return repo.listConversations(); }
  async function getConversation(id) {
    const c = await repo.getConversation(id);
    if (!c) throw new AppError('no_encontrada', 'Conversación no encontrada', 404);
    return { ...c, messages: await repo.listMessages(id) };
  }
  async function setConversationMode(id, mode, actor, reason = '') {
    const c = await repo.getConversation(id);
    if (!c) throw new AppError('no_encontrada', 'Conversación no encontrada', 404);
    if (!['bot', 'humano'].includes(mode)) throw new AppError('modo_invalido', 'Modo no válido');
    await repo.saveConversation({ ...c, mode, handoffReason: mode === 'humano' ? clean(reason, 200) || c.handoffReason || 'Transferida desde el panel' : '' });
    await repo.addMessage({ id: uid('m_'), conversationId: id, role: 'sistema', text: mode === 'humano' ? 'Conversación transferida a atención humana.' : 'El asistente vuelve a atender esta conversación.', at: new Date().toISOString() });
    await audit(actor, 'asistente.modo', { id, mode });
    return getConversation(id);
  }
  async function deleteConversation(id, actor) {
    await repo.deleteConversation(id);
    await audit(actor, 'rgpd.eliminar_conversacion', { id });
  }

  async function listAudit() { return repo.listAudit(150); }
  async function listErrors() { return repo.listErrors(100); }
  async function clearErrors(actor) { await repo.clearErrors(); await audit(actor, 'errores.limpiar'); }
  async function listNotifications() { return repo.listNotifications(30); }
  async function markNotificationsRead() { return repo.markNotificationsRead(); }

  async function runRetention() {
    const c = await repo.getConfig();
    const days = Number(c.assistant?.retentionDays) || 90;
    const cutoff = new Date(Date.now() - days * 86400000).toISOString();
    const n = await repo.purgeConversationsBefore(cutoff);
    await audit('sistema', 'rgpd.retencion', { conversacionesEliminadas: n, dias: days });
    return { deleted: n, days };
  }

  return {
    repo, now, audit,
    publicConfig, availability, availabilityRange,
    createReservation, getByToken, modifyByToken, cancelByToken,
    listReservations, adminCreateReservation, adminUpdateReservation, setReservationStatus, anonymizeReservation,
    dashboard, getConfig, updateConfig,
    publicMenu, adminMenu, saveProduct, patchProduct, deleteProduct, saveCategory, deleteCategory,
    listConversations, getConversation, setConversationMode, deleteConversation,
    listAudit, listErrors, clearErrors, listNotifications, markNotificationsRead, runRetention,
  };
}

function pick(o, keys) {
  const out = {};
  for (const k of keys) if (o && o[k] !== undefined) out[k] = o[k];
  return out;
}

export function slug(s) {
  return String(s || 'item').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'item';
}

export { clone };
