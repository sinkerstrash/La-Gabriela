// Motor de disponibilidad. Funciones puras: reciben la configuración y las
// reservas existentes y deciden qué mesas quedan libres. Lo usan la web, el
// panel y el asistente de WhatsApp, así que todos ven exactamente lo mismo.

import { ACTIVE_STATUSES } from './constants.js';
import { toMin, fromMin, weekday, absMinutes, nowParts, addDays, isValidDate, isValidTime } from './util.js';

export function shiftsForDate(config, date) {
  if (!isValidDate(date)) return { open: false, reason: 'fecha_invalida', shifts: [] };
  const closed = (config.closedDates || []).find((c) => c.date === date);
  if (closed) return { open: false, reason: 'cerrado', note: closed.reason || '', shifts: [] };
  const ids = (config.hours?.weekly || {})[String(weekday(date))] || [];
  const shifts = (config.shifts || []).filter((s) => ids.includes(s.id) && s.active !== false);
  if (!shifts.length) return { open: false, reason: 'descanso', shifts: [] };
  return { open: true, shifts };
}

export function slotsForShift(config, shift) {
  const step = Math.max(5, Number(config.slotMinutes) || 30);
  const out = [];
  for (let m = toMin(shift.start); m <= toMin(shift.lastSeating || shift.start); m += step) out.push(fromMin(m));
  return out;
}

export function shiftForTime(config, date, time) {
  const { shifts } = shiftsForDate(config, date);
  return shifts.find((s) => toMin(time) >= toMin(s.start) && toMin(time) <= toMin(s.lastSeating || s.start)) || null;
}

const duration = (config) => Math.max(30, Number(config.durationMinutes) || 105);

export function overlaps(config, a, b) {
  const d = duration(config);
  const s1 = toMin(a.time), s2 = toMin(b.time);
  return s1 < s2 + d && s2 < s1 + d;
}

export function activeOnDate(reservations, date, excludeId) {
  return reservations.filter((r) => r.date === date && ACTIVE_STATUSES.includes(r.status) && r.id !== excludeId);
}

export function occupiedTableIds(config, reservations, { date, time, excludeId }) {
  const busy = new Set();
  for (const r of activeOnDate(reservations, date, excludeId)) {
    if (overlaps(config, r, { time })) (r.tableIds || []).forEach((t) => busy.add(t));
  }
  return busy;
}

function coversInShift(config, reservations, { date, shiftId, zone, excludeId }) {
  return activeOnDate(reservations, date, excludeId)
    .filter((r) => r.zone === zone && shiftForTime(config, date, r.time)?.id === shiftId)
    .reduce((n, r) => n + Number(r.partySize || 0), 0);
}

/**
 * Busca mesas libres para una solicitud. Devuelve los ids de mesa o null.
 * 1) La mesa individual más pequeña que quepa.
 * 2) Si no hay, combina hasta 3 mesas combinables de la misma zona.
 * Además respeta el tope de comensales por turno y zona si está configurado.
 */
export function findTables(config, reservations, { date, time, partySize, zone, excludeId }) {
  const party = Number(partySize);
  const zoneCfg = (config.zones || []).find((z) => z.id === zone && z.active !== false);
  if (!zoneCfg) return null;
  const shift = shiftForTime(config, date, time);
  if (!shift) return null;

  const cap = Number((config.maxCoversPerShift || {})[zone]) || 0;
  if (cap > 0 && coversInShift(config, reservations, { date, shiftId: shift.id, zone, excludeId }) + party > cap) return null;

  const busy = occupiedTableIds(config, reservations, { date, time, excludeId });
  const free = (config.tables || []).filter((t) => t.zone === zone && t.active !== false && !busy.has(t.id));

  const single = free.filter((t) => Number(t.capacity) >= party).sort((a, b) => a.capacity - b.capacity)[0];
  if (single) return [single.id];

  const comb = free.filter((t) => t.combinable).sort((a, b) => b.capacity - a.capacity);
  const picked = [];
  let seats = 0;
  for (const t of comb) {
    if (picked.length >= 3) break;
    picked.push(t.id);
    seats += Number(t.capacity);
    if (seats >= party) return picked;
  }
  return null;
}

/** Comprueba reglas de reserva (antelación, tamaño de grupo, horario). Devuelve código de error o null. */
export function checkRules(config, { date, time, partySize }, now = nowParts()) {
  const rules = config.rules || {};
  if (!isValidDate(date)) return 'fecha_invalida';
  if (!isValidTime(time)) return 'hora_invalida';
  const p = Number(partySize);
  if (!Number.isInteger(p) || p < (rules.minPartySize || 1)) return 'comensales_invalidos';
  if (p > (rules.maxPartySize || 10)) return 'grupo_grande';
  const day = shiftsForDate(config, date);
  if (!day.open) return day.reason;
  const shift = shiftForTime(config, date, time);
  if (!shift || !slotsForShift(config, shift).includes(time)) return 'fuera_de_horario';
  const diff = absMinutes(date, time) - absMinutes(now.date, now.time);
  if (diff < (rules.minAdvanceMinutes ?? 120)) return 'antelacion_minima';
  if (date > addDays(now.date, rules.maxAdvanceDays ?? 60)) return 'demasiado_lejos';
  return null;
}

export const RULE_MESSAGES = {
  fecha_invalida: 'La fecha no es válida.',
  hora_invalida: 'La hora no es válida.',
  comensales_invalidos: 'El número de comensales no es válido.',
  grupo_grande: 'Para grupos grandes, contacta directamente con el restaurante.',
  cerrado: 'El restaurante está cerrado ese día.',
  descanso: 'Ese día es de descanso.',
  fuera_de_horario: 'Esa hora está fuera del horario de reservas.',
  antelacion_minima: 'No hay margen suficiente para esa hora. Llámanos y lo miramos.',
  demasiado_lejos: 'Todavía no aceptamos reservas para esa fecha.',
  sin_disponibilidad: 'No queda mesa disponible para esa hora y zona.',
};

/** Disponibilidad de un día: franjas horarias con las zonas libres para ese tamaño de grupo. */
export function dayAvailability(config, reservations, { date, partySize = 2, zone }, now = nowParts()) {
  const day = shiftsForDate(config, date);
  if (!day.open) return { date, open: false, reason: day.reason, note: day.note || '', slots: [] };
  const zones = (config.zones || []).filter((z) => z.active !== false && (!zone || z.id === zone));
  const slots = [];
  for (const shift of day.shifts) {
    for (const time of slotsForShift(config, shift)) {
      const rule = checkRules(config, { date, time, partySize }, now);
      const z = {};
      for (const zz of zones) z[zz.id] = !rule && !!findTables(config, reservations, { date, time, partySize, zone: zz.id });
      slots.push({ time, shiftId: shift.id, shiftName: shift.name, zones: z, available: Object.values(z).some(Boolean), rule });
    }
  }
  return { date, open: true, slots };
}

/** Ocupación por turno (para el panel). */
export function occupancyByShift(config, reservations, date) {
  const day = shiftsForDate(config, date);
  const active = activeOnDate(reservations, date);
  return (day.shifts || []).map((s) => {
    const inShift = active.filter((r) => shiftForTime(config, date, r.time)?.id === s.id);
    const zones = (config.zones || []).filter((z) => z.active !== false).map((z) => {
      const seats = (config.tables || []).filter((t) => t.zone === z.id && t.active !== false).reduce((n, t) => n + Number(t.capacity), 0);
      const cap = Number((config.maxCoversPerShift || {})[z.id]) || seats;
      const covers = inShift.filter((r) => r.zone === z.id).reduce((n, r) => n + Number(r.partySize), 0);
      return { zone: z.id, name: z.name, covers, capacity: Math.min(cap, seats) || cap };
    });
    const covers = zones.reduce((n, z) => n + z.covers, 0);
    const capacity = zones.reduce((n, z) => n + z.capacity, 0);
    return { shiftId: s.id, name: s.name, covers, capacity, pct: capacity ? Math.round((covers / capacity) * 100) : 0, zones, count: inShift.length };
  });
}
