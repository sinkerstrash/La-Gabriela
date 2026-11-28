# La Gabriela · Plataforma digital

Web pública, reservas online, carta QR multiidioma, asistente de WhatsApp con IA y panel de administración para **La Gabriela** (Plaza Plateros, 3 · Jerez de la Frontera).

> **Estado:** todo funciona y se puede probar **sin credenciales**, con datos de demostración marcados como «Demo». Al añadir las variables de entorno se activan la base de datos real (Supabase), WhatsApp Business (Meta Cloud API) y Claude (Anthropic). Mientras falten, el panel muestra «Integración pendiente» y nunca finge estar conectado.

## Arranque rápido

```bash
npm install
npm run dev          # http://localhost:5173  (web + /api con datos demo en memoria)
npm test             # 16 pruebas: capacidad, reservas, carta, asistente, webhook, secretos
```

Panel: `/admin` · contraseña de demostración `gabriela-demo` (solo cuando no hay Supabase ni `ADMIN_PASSWORD`; se desactiva con `DEMO_MODE=false`).

Vista previa 100 % estática (sin servidor, datos en `localStorage`): `npm run build:demo` → `dist-demo/`.

## Arquitectura

```
core/        Lógica de negocio compartida (la misma en servidor y demo)
  availability.js  Motor de disponibilidad: turnos, mesas, combinaciones, topes
  service.js       Reservas, carta, configuración, panel, RGPD, auditoría
  agentTools.js    Funciones del asistente (lectura + registrar solicitud + transferir)
  assistant.js     Orquestación de mensajes + «modo simulación» sin IA
  seed.js          DATOS DE DEMOSTRACIÓN (ficticios y marcados)
  memoryRepo.js    Repositorio en memoria
server/      Solo servidor (claves aquí)
  router.js        Todas las rutas /api/*
  supabaseRepo.js  Repositorio PostgreSQL
  whatsapp.js      WhatsApp Business Cloud API: firma, envío, plantillas, comprobación
  claude.js        Agente Claude con tool use + traducción automática de descripciones
  auth.js          Supabase Auth / contraseña de entorno / demo
api/[...path].js Única función serverless de Vercel
supabase/schema.sql  Tablas, RLS, inserción atómica de reservas
src/         React + Tailwind (web, carta QR, panel cargado aparte)
```

**Separación de datos:** el navegador nunca habla con Supabase. Hay rutas públicas (`/api/public/*`), administrativas con sesión (`/api/admin/*`) y del agente (webhook → funciones de `agentTools.js`). El agente no tiene acceso libre a la base de datos: solo lee carta/horarios/disponibilidad, registra **solicitudes pendientes** y transfiere a una persona.

**Capacidad:** cada reserva activa (pendiente o confirmada) ocupa mesas concretas durante `durationMinutes`. Web, panel y asistente usan el mismo `findTables()`. En Supabase, `insert_reservation_checked()` vuelve a comprobar con bloqueo por fecha, de modo que dos solicitudes simultáneas no pueden quedarse la misma mesa. Mientras `capacityValidated = false` (mesas de demo), nada se confirma automáticamente.

## Puesta en producción

1. **Supabase**: crea el proyecto y ejecuta `supabase/schema.sql` en el SQL Editor.
   Carga datos iniciales: `SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… npm run seed:supabase -- --sin-demo` (sin `--sin-demo` incluye reservas de ejemplo).
   Crea los usuarios del personal en Authentication y añádelos a `admin_users` (`insert into admin_users(user_id,email,role) values ('<uuid>','encargado@…','owner');`).
2. **Vercel**: importa el repositorio, copia las variables de `.env.example` (sin prefijo `VITE_`: nunca llegan al navegador). `CRON_SECRET` activa la tarea diaria (borrado de conversaciones antiguas y paso a «finalizada»).
3. **WhatsApp (Meta)**: en tu app de Meta → WhatsApp → Configuración, webhook `https://TU-DOMINIO/api/whatsapp/webhook`, token de verificación = `WHATSAPP_VERIFY_TOKEN`, suscribe el campo `messages`. Añade `WHATSAPP_ACCESS_TOKEN` (token permanente de usuario de sistema), `WHATSAPP_PHONE_NUMBER_ID` y `WHATSAPP_APP_SECRET`. En el panel → Asistente → «Comprobar conexión».
   Para avisar por WhatsApp a quien reservó **por la web** hace falta una plantilla aprobada (`WHATSAPP_TEMPLATE_RESERVA`, 4 variables: nombre, código, estado, fecha). Sin ella, el historial de la reserva indica que hay que avisar por teléfono.
4. **Anthropic**: `ANTHROPIC_API_KEY` (y opcionalmente `ANTHROPIC_MODEL`). Sin clave el asistente usa el modo simulación.
5. **Logotipo**: copia el archivo original en `public/brand/logo-la-gabriela.png` (o `.jpg`). No se redibuja; se respeta su proporción con `object-contain`.
6. `SITE_URL` con el dominio definitivo: el build genera HTML por ruta con metadatos/Open Graph propios y `sitemap.xml`.

## Pendiente de validar por el restaurante

Todo lo marcado «Demo»: precios, ingredientes, alérgenos (el plato «Rabo de toro» está a propósito sin verificar para mostrar el aviso), fotos (ilustrativas de Unsplash), mesas y aforo, horario, texto de «Nuestra historia», datos del titular en los textos legales y teléfonos públicos. En el panel: Ajustes → marcar horario/mesas/contacto como validados; Carta → «Datos reales validados» en cada plato.

## RGPD / LOPDGDD

Consentimiento obligatorio en el formulario · política de privacidad, aviso legal y cookies (sin cookies de terceros) · supresión de datos por reserva y borrado de conversaciones desde el panel · retención automática configurable · registro de actividad administrativa · al modelo de IA no se envía el teléfono del cliente · claves solo en variables de servidor · HTTPS y cabeceras de seguridad (`vercel.json`) · RLS activado sin políticas públicas.
