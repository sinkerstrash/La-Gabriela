import { TIMEZONE } from './constants.js';

// ---------- Fechas y horas (siempre en hora de Jerez / Europe/Madrid) ----------

export function nowParts(date = new Date(), tz = TIMEZONE) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  const hour = p.hour === '24' ? '00' : p.hour;
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${hour}:${p.minute}` };
}

export const todayISO = () => nowParts().date;

export function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function weekday(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isValidDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export const isValidTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || '');

export function toMin(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function fromMin(n) {
  const h = Math.floor(n / 60) % 24;
  const m = n % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Minutos absolutos (desde 1970) de una fecha+hora local, para comparar con "ahora".
export function absMinutes(iso, time) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 60000 + toMin(time);
}

export function formatDateEs(iso, opts = { weekday: 'long', day: 'numeric', month: 'long' }, locale = 'es-ES') {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
}

// ---------- Identificadores ----------

function randomBytes(n) {
  const a = new Uint8Array(n);
  globalThis.crypto.getRandomValues(a);
  return a;
}

export function randomToken(bytes = 24) {
  return Array.from(randomBytes(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function uid(prefix = '') {
  return prefix + Array.from(randomBytes(8), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 12);
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function reservationCode() {
  const b = randomBytes(5);
  return 'GAB-' + Array.from(b, (x) => CODE_ALPHABET[x % CODE_ALPHABET.length]).join('');
}

// ---------- Teléfonos ----------

export function normalizePhone(raw) {
  if (!raw) return '';
  let s = String(raw).replace(/[^\d+]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  if (!s.startsWith('+')) {
    if (/^[6789]\d{8}$/.test(s)) s = '+34' + s; // número español sin prefijo
    else if (/^34\d{9}$/.test(s)) s = '+' + s; // formato WhatsApp (sin +)
    else s = '+' + s;
  }
  return s;
}

export function isValidPhone(raw) {
  const n = normalizePhone(raw);
  return /^\+\d{8,15}$/.test(n);
}

export function maskPhone(raw) {
  const n = normalizePhone(raw);
  return n.length > 4 ? n.slice(0, 3) + ' ••• ••' + n.slice(-3) : n;
}

export const isValidEmail = (e) => !e || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

export function clone(x) {
  return x === undefined ? undefined : JSON.parse(JSON.stringify(x));
}

export function money(n, lang = 'es') {
  const loc = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', de: 'de-DE' }[lang] || 'es-ES';
  return new Intl.NumberFormat(loc, { style: 'currency', currency: 'EUR' }).format(Number(n) || 0);
}

export class AppError extends Error {
  constructor(code, message, status = 400, extra = {}) {
    super(message);
    this.code = code;
    this.status = status;
    Object.assign(this, extra);
  }
}
