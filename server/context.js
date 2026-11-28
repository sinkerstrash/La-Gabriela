// Contexto del servidor: elige repositorio (Supabase o memoria de demo),
// crea los servicios y expone el estado REAL de cada integración.
// Las claves solo se leen de process.env y nunca se devuelven al navegador.

import { createMemoryRepo } from '../core/memoryRepo.js';
import { createServices } from '../core/service.js';
import { buildDemoState } from '../core/seed.js';
import { createSupabaseRepo } from './supabaseRepo.js';
import { createWhatsApp } from './whatsapp.js';
import { createClaude } from './claude.js';
import { uid } from '../core/util.js';

const env = (k) => (process.env[k] || '').trim();

export function readEnv() {
  return {
    supabaseUrl: env('SUPABASE_URL'),
    supabaseServiceKey: env('SUPABASE_SERVICE_ROLE_KEY') || env('SUPABASE_SERVICE_KEY') || env('SUPABASE_SECRET_KEY'),
    supabaseAnonKey: env('SUPABASE_ANON_KEY'),
    anthropicKey: env('ANTHROPIC_API_KEY'),
    anthropicModel: env('ANTHROPIC_MODEL') || 'claude-sonnet-5-5',
    waToken: env('WHATSAPP_ACCESS_TOKEN'),
    waPhoneId: env('WHATSAPP_PHONE_NUMBER_ID'),
    waVerifyToken: env('WHATSAPP_VERIFY_TOKEN'),
    waAppSecret: env('WHATSAPP_APP_SECRET'),
    waApiVersion: env('WHATSAPP_API_VERSION') || 'v21.0',
    waTemplateReserva: env('WHATSAPP_TEMPLATE_RESERVA'),
    adminPassword: env('ADMIN_PASSWORD'),
    sessionSecret: env('ADMIN_SESSION_SECRET'),
    cronSecret: env('CRON_SECRET'),
    siteUrl: env('SITE_URL') || 'https://lagabriela.vercel.app',
    staffWebhook: env('STAFF_NOTIFY_WEBHOOK_URL'),
    demoMode: env('DEMO_MODE') !== 'false',
  };
}

let cached;

export function getContext() {
  if (cached) return cached;
  const e = readEnv();
  const useSupabase = !!(e.supabaseUrl && e.supabaseServiceKey);
  const repo = useSupabase
    ? createSupabaseRepo({ url: e.supabaseUrl, serviceKey: e.supabaseServiceKey })
    : (globalThis.__gabrielaMemoryRepo ||= createMemoryRepo(buildDemoState()));

  const whatsapp = createWhatsApp(e, repo);
  const claude = createClaude(e, repo);

  const services = createServices(repo, {
    hooks: {
      async notifyCustomer(r, event) {
        if (!whatsapp.configured) return { sent: false, reason: 'sin_canal' };
        if (!r.phone) return { sent: false, reason: 'sin_telefono' };
        const text = {
          confirmada: `¡Hola, ${r.name.split(' ')[0]}! Tu reserva ${r.code} en La Gabriela está CONFIRMADA: ${r.date} a las ${r.time}, ${r.partySize} personas (${r.zone}). ¡Te esperamos!`,
          rechazada: `Hola, ${r.name.split(' ')[0]}. Sentimos no poder atender tu solicitud ${r.code} para el ${r.date} a las ${r.time}. Si quieres, te ayudamos a buscar otra hora.`,
          cancelada: `Hola, ${r.name.split(' ')[0]}. Tu reserva ${r.code} del ${r.date} a las ${r.time} ha quedado cancelada.`,
        }[event];
        if (r.origin === 'whatsapp') {
          await whatsapp.sendText(r.phone, text);
          return { sent: true, channel: 'WhatsApp' };
        }
        if (e.waTemplateReserva) {
          await whatsapp.sendTemplate(r.phone, e.waTemplateReserva, [r.name.split(' ')[0], r.code, event, `${r.date} ${r.time}`]);
          return { sent: true, channel: 'WhatsApp (plantilla)' };
        }
        return { sent: false, reason: 'falta plantilla de WhatsApp aprobada para avisar a reservas web' };
      },
      async onNewReservation(r) {
        if (!e.staffWebhook) return;
        try {
          await fetch(e.staffWebhook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: `Nueva solicitud ${r.code}: ${r.partySize} pax, ${r.date} ${r.time}, ${r.zone} (${r.origin})` }) });
        } catch (err) {
          await repo.logError({ id: uid('e_'), at: new Date().toISOString(), service: 'aviso_personal', code: 'webhook_fallido', message: String(err.message || err) });
        }
      },
    },
  });

  cached = { env: e, repo, services, whatsapp, claude, useSupabase };
  return cached;
}

export function integrationStatus(ctx) {
  const e = ctx.env;
  const waMissing = [
    !e.waToken && 'WHATSAPP_ACCESS_TOKEN', !e.waPhoneId && 'WHATSAPP_PHONE_NUMBER_ID',
    !e.waVerifyToken && 'WHATSAPP_VERIFY_TOKEN', !e.waAppSecret && 'WHATSAPP_APP_SECRET',
  ].filter(Boolean);
  return {
    database: ctx.useSupabase
      ? { state: 'configurado', label: 'Supabase (PostgreSQL)' }
      : { state: 'demo', label: 'Memoria de demostración (se reinicia al redesplegar)', missing: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'] },
    whatsapp: waMissing.length
      ? { state: 'pendiente', label: 'Integración pendiente: faltan credenciales de Meta', missing: waMissing }
      : { state: ctx.whatsapp.lastCheck?.ok ? 'conectado' : ctx.whatsapp.lastCheck ? 'error' : 'configurado', label: ctx.whatsapp.lastCheck?.message || 'Credenciales presentes, sin comprobar todavía', checkedAt: ctx.whatsapp.lastCheck?.at },
    anthropic: e.anthropicKey
      ? { state: 'configurado', label: `Claude (${e.anthropicModel})` }
      : { state: 'pendiente', label: 'Sin ANTHROPIC_API_KEY: el asistente funciona en modo simulación (sin IA)', missing: ['ANTHROPIC_API_KEY'] },
    auth: ctx.useSupabase ? { state: 'supabase', label: 'Supabase Auth' } : e.adminPassword ? { state: 'password', label: 'Contraseña de entorno' } : { state: 'demo', label: 'Acceso de demostración' },
    templates: { reserva: e.waTemplateReserva || null },
  };
}
