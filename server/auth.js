// Autenticación del panel.
// - Producción: Supabase Auth + tabla admin_users (solo personal autorizado).
// - Sin Supabase: ADMIN_PASSWORD + sesión firmada (HMAC) con ADMIN_SESSION_SECRET.
// - Demo en memoria sin contraseña configurada: acceso de demostración visible.
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { AppError } from '../core/util.js';

export const DEMO_PASSWORD = 'gabriela-demo';
const TTL = 12 * 3600 * 1000;

function sign(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${mac}`;
}
function verifySigned(token, secret) {
  const [body, mac] = String(token).split('.');
  if (!body || !mac) return null;
  const exp = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  if (exp.length !== mac.length || !crypto.timingSafeEqual(Buffer.from(exp), Buffer.from(mac))) return null;
  const p = JSON.parse(Buffer.from(body, 'base64url').toString());
  return p.exp > Date.now() ? p : null;
}
const safeEq = (a, b) => {
  const x = crypto.createHash('sha256').update(String(a)).digest();
  const y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};

// Secreto efímero solo para la demo en memoria (las sesiones caducan al reiniciar)
const ephemeral = (globalThis.__gabrielaSecret ||= crypto.randomBytes(32).toString('hex'));

export async function login(ctx, { email, password }) {
  const e = ctx.env;
  if (ctx.useSupabase) {
    if (!e.supabaseAnonKey) throw new AppError('config', 'Falta SUPABASE_ANON_KEY en el servidor', 500);
    const sb = createClient(e.supabaseUrl, e.supabaseAnonKey, { auth: { persistSession: false } });
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw new AppError('credenciales', 'Correo o contraseña incorrectos', 401);
    const { data: adm } = await ctx.repo.db.from('admin_users').select('role,email').eq('user_id', data.user.id).maybeSingle();
    if (!adm) throw new AppError('sin_permiso', 'Este usuario no tiene acceso al panel', 403);
    return { token: data.session.access_token, user: { email: adm.email, role: adm.role }, mode: 'supabase', expiresAt: data.session.expires_at * 1000 };
  }
  if (e.adminPassword) {
    if (!e.sessionSecret || e.sessionSecret.length < 32) throw new AppError('config', 'ADMIN_SESSION_SECRET debe tener al menos 32 caracteres', 500);
    if (!safeEq(password, e.adminPassword)) throw new AppError('credenciales', 'Contraseña incorrecta', 401);
    const user = { email: email || 'admin', role: 'owner' };
    return { token: sign({ ...user, exp: Date.now() + TTL }, e.sessionSecret), user, mode: 'password', expiresAt: Date.now() + TTL };
  }
  if (!e.demoMode) throw new AppError('config', 'Configura ADMIN_PASSWORD o Supabase para activar el panel', 500);
  if (!safeEq(password, DEMO_PASSWORD)) throw new AppError('credenciales', 'Contraseña incorrecta (demo: gabriela-demo)', 401);
  const user = { email: 'demo@lagabriela.local', role: 'owner', demo: true };
  return { token: sign({ ...user, exp: Date.now() + TTL }, ephemeral), user, mode: 'demo', expiresAt: Date.now() + TTL };
}

export async function requireAdmin(ctx, req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token) throw new AppError('no_autenticado', 'Inicia sesión', 401);
  const e = ctx.env;
  if (ctx.useSupabase) {
    const { data, error } = await ctx.repo.db.auth.getUser(token);
    if (error || !data?.user) throw new AppError('no_autenticado', 'Sesión caducada', 401);
    const { data: adm } = await ctx.repo.db.from('admin_users').select('role,email').eq('user_id', data.user.id).maybeSingle();
    if (!adm) throw new AppError('sin_permiso', 'Sin acceso al panel', 403);
    return { email: adm.email, role: adm.role };
  }
  const p = verifySigned(token, e.adminPassword ? e.sessionSecret : ephemeral);
  if (!p) throw new AppError('no_autenticado', 'Sesión caducada', 401);
  return { email: p.email, role: p.role, demo: !!p.demo };
}
