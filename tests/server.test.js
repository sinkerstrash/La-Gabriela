// Pruebas del router HTTP y del webhook de WhatsApp (sin red: se intercepta fetch).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';

process.env.WHATSAPP_ACCESS_TOKEN = 'test-token';
process.env.WHATSAPP_PHONE_NUMBER_ID = '123';
process.env.WHATSAPP_VERIFY_TOKEN = 'verify-me';
process.env.WHATSAPP_APP_SECRET = 'app-secret';
const sent = [];
globalThis.fetch = async (url, opts) => {
  sent.push({ url: String(url), body: opts?.body ? JSON.parse(opts.body) : null });
  return new Response(JSON.stringify({ messages: [{ id: 'wamid.out' }] }), { status: 200 });
};
const { default: handler } = await import('../server/router.js');

function call(method, url, body, headers = {}) {
  const raw = body ? Buffer.from(typeof body === 'string' ? body : JSON.stringify(body)) : null;
  const req = Readable.from(raw ? [raw] : []);
  Object.assign(req, { method, url, headers: { 'content-type': 'application/json', ...headers }, socket: { remoteAddress: '1.2.3.4' } });
  return new Promise((resolve) => {
    const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.writableEnded = true; resolve({ status: this.statusCode, body: b && b.startsWith?.('{') ? JSON.parse(b) : b }); } };
    handler(req, res);
  });
}

test('verificación del webhook (GET hub.challenge)', async () => {
  const ok = await call('GET', '/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=42');
  assert.equal(ok.status, 200);
  assert.equal(ok.body, '42');
  const bad = await call('GET', '/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=no&hub.challenge=42');
  assert.equal(bad.status, 403);
});

test('webhook rechaza firmas no válidas', async () => {
  const r = await call('POST', '/api/whatsapp/webhook', { entry: [] }, { 'x-hub-signature-256': 'sha256=bad' });
  assert.equal(r.status, 401);
});

test('mensaje entrante firmado → respuesta enviada por la Cloud API y registrada', async () => {
  const payload = JSON.stringify({ entry: [{ changes: [{ value: {
    contacts: [{ wa_id: '34600777888', profile: { name: 'Cliente Test' } }],
    messages: [{ id: 'wamid.in1', from: '34600777888', type: 'text', text: { body: '¿Qué horario tenéis?' } }],
  } }] }] });
  const sig = 'sha256=' + crypto.createHmac('sha256', 'app-secret').update(payload).digest('hex');
  const r = await call('POST', '/api/whatsapp/webhook', payload, { 'x-hub-signature-256': sig });
  assert.equal(r.status, 200);
  const out = sent.filter((s) => s.url.includes('/123/messages') && s.body?.type === 'text');
  assert.equal(out.length, 1);
  assert.equal(out[0].body.to, '34600777888');
  assert.match(out[0].body.text.body, /Plaza Plateros/);
  // reintento de Meta con el mismo id: no se duplica
  await call('POST', '/api/whatsapp/webhook', payload, { 'x-hub-signature-256': sig });
  assert.equal(sent.filter((s) => s.url.includes('/123/messages') && s.body?.type === 'text').length, 1);
});

test('el panel exige sesión y las claves nunca salen en las respuestas', async () => {
  assert.equal((await call('GET', '/api/admin/dashboard')).status, 401);
  const login = await call('POST', '/api/auth/login', { password: 'gabriela-demo' });
  const auth = { authorization: 'Bearer ' + login.body.token };
  const st = await call('GET', '/api/admin/integrations', null, auth);
  assert.equal(st.status, 200);
  const text = JSON.stringify(st.body) + JSON.stringify((await call('GET', '/api/public/config')).body);
  for (const secret of ['test-token', 'app-secret', 'verify-me']) assert.ok(!text.includes(secret), 'filtra ' + secret);
});
