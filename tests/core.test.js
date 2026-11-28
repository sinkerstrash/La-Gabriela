import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDemoState } from '../core/seed.js';
import { createMemoryRepo } from '../core/memoryRepo.js';
import { createServices } from '../core/service.js';
import { handleIncoming, parseSlots } from '../core/assistant.js';
import { ACTIVE_STATUSES } from '../core/constants.js';
import { addDays, weekday } from '../core/util.js';

const TODAY = '2026-12-01'; // martes
const NOW = { date: TODAY, time: '10:00' };

function setup() {
  const repo = createMemoryRepo(buildDemoState(TODAY));
  const services = createServices(repo, { now: () => NOW });
  return { repo, services };
}

const base = { name: 'Prueba Test', phone: '600111222', date: '2026-12-03', time: '21:00', partySize: 2, zone: 'terraza' };

test('la demo arranca con reservas en todos los estados y zonas', async () => {
  const { repo } = setup();
  const r = await repo.listReservations();
  for (const s of ['pendiente', 'confirmada', 'cancelada', 'rechazada', 'finalizada']) assert.ok(r.some((x) => x.status === s), s);
  assert.ok(r.some((x) => x.zone === 'terraza') && r.some((x) => x.zone === 'interior'));
  assert.ok(r.every((x) => x.isDemo));
});

test('nunca se supera la capacidad configurada', async () => {
  const { services, repo } = setup();
  const cfg = await repo.getConfig();
  const seats = cfg.tables.filter((t) => t.zone === 'terraza').reduce((n, t) => n + t.capacity, 0);
  let ok = 0, fail = 0;
  for (let i = 0; i < 20; i++) {
    try { await services.createReservation({ ...base, name: 'Grupo ' + i, partySize: 2 }, { origin: 'web', consent: true }); ok++; } catch (e) { assert.equal(e.code, 'sin_disponibilidad'); fail++; }
  }
  assert.ok(fail > 0, 'debe rechazar cuando se llena');
  const act = (await repo.listReservations({ date: base.date })).filter((r) => ACTIVE_STATUSES.includes(r.status) && r.zone === 'terraza' && r.time === '21:00');
  const used = new Set(act.flatMap((r) => r.tableIds));
  assert.equal(used.size, act.reduce((n, r) => n + r.tableIds.length, 0), 'ninguna mesa asignada dos veces');
  assert.ok(act.reduce((n, r) => n + r.partySize, 0) <= seats);
});

test('las solicitudes quedan pendientes mientras la capacidad no esté validada', async () => {
  const { services } = setup();
  const out = await services.createReservation(base, { origin: 'web', consent: true });
  assert.equal(out.reservation.status, 'pendiente');
  assert.ok(out.token.length >= 40);
});

test('sin consentimiento RGPD la web no registra', async () => {
  const { services } = setup();
  await assert.rejects(() => services.createReservation(base, { origin: 'web' }), (e) => e.code === 'consentimiento');
});

test('consultar, modificar y cancelar por enlace seguro', async () => {
  const { services, repo } = setup();
  const { token, id } = await services.createReservation(base, { origin: 'web', consent: true });
  await services.setReservationStatus(id, 'confirmada', 'admin');
  const v = await services.getByToken(token);
  assert.equal(v.status, 'confirmada');
  const m = await services.modifyByToken(token, { partySize: 4, time: '20:30' });
  assert.equal(m.status, 'pendiente');
  assert.equal(m.partySize, 4);
  const c = await services.cancelByToken(token);
  assert.equal(c.status, 'cancelada');
  assert.deepEqual((await repo.getReservation(id)).tableIds, []);
  await assert.rejects(() => services.getByToken('x'.repeat(10)));
});

test('reglas: día de descanso, fuera de horario y grupo grande', async () => {
  const { services } = setup();
  let monday = TODAY; while (weekday(monday) !== 1) monday = addDays(monday, 1);
  await assert.rejects(() => services.createReservation({ ...base, date: monday }, { origin: 'web', consent: true }), (e) => e.code === 'descanso');
  await assert.rejects(() => services.createReservation({ ...base, time: '18:00' }, { origin: 'web', consent: true }), (e) => e.code === 'fuera_de_horario');
  await assert.rejects(() => services.createReservation({ ...base, partySize: 14 }, { origin: 'web', consent: true }), (e) => e.code === 'grupo_grande');
});

test('reactivar una reserva cancelada vuelve a comprobar mesa', async () => {
  const { services } = setup();
  const { id } = await services.createReservation({ ...base, partySize: 6, zone: 'interior' }, { origin: 'web', consent: true });
  await services.setReservationStatus(id, 'cancelada', 'admin');
  // ocupar todo el interior a esa hora
  for (let i = 0; i < 12; i++) { try { await services.createReservation({ ...base, zone: 'interior', partySize: 2, name: 'X' + i }, { origin: 'web', consent: true }); } catch {} }
  await assert.rejects(() => services.setReservationStatus(id, 'pendiente', 'admin'), (e) => e.code === 'sin_disponibilidad');
});

test('carta: sin gluten solo si está verificado y sin gluten real', async () => {
  const { services } = setup();
  const p = (await services.adminMenu()).products.find((x) => x.id === 'rabo-toro');
  assert.equal(p.allergensVerified, false);
  const pub = (await services.publicMenu()).products.find((x) => x.id === 'rabo-toro');
  assert.ok(!pub.dietary.includes('sin_gluten'));
  await assert.rejects(() => services.saveProduct({ ...p, allergens: ['gluten'], dietary: ['sin_gluten'] }, 'admin'));
});

test('cambio de precio se refleja en la carta pública', async () => {
  const { services } = setup();
  await services.patchProduct('salmorejo', { price: 8.25, available: false }, 'admin');
  const pub = (await services.publicMenu()).products.find((x) => x.id === 'salmorejo');
  assert.equal(pub.price, 8.25);
  assert.equal(pub.available, false);
});

test('parser del modo simulación', () => {
  assert.deepEqual(parseSlots('Hola, ¿tenéis mesa para cuatro personas mañana?', TODAY), { date: '2026-12-02', partySize: 4 });
  assert.equal(parseSlots('a las 2 y media no, a las 21:30', TODAY).time, '21:30');
  assert.equal(parseSlots('en la terraza', TODAY).zone, 'terraza');
});

test('asistente (simulación): flujo completo de solicitud por WhatsApp y transferencia', async () => {
  const { services, repo } = setup();
  const phone = '+34600999888';
  const say = (text) => handleIncoming({ services, phone, name: 'Test', text, channel: 'simulador' });
  let r = await say('Hola, ¿tenéis mesa para cuatro personas mañana?');
  assert.match(r.reply, /terraza o en el interior/);
  r = await say('En la terraza');
  assert.ok(r.tools.includes('consultar_disponibilidad'), 'consulta antes de ofrecer horas');
  r = await say('a las 21:00');
  assert.match(r.reply, /nombre/i);
  r = await say('Ana Prueba');
  assert.match(r.reply, /Registro la solicitud/);
  r = await say('sí');
  assert.ok(r.tools.includes('registrar_solicitud_reserva'));
  const mine = await repo.listReservationsByPhone(phone);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].origin, 'whatsapp');
  assert.equal(mine[0].status, 'pendiente');
  r = await say(`¿cómo va la reserva ${mine[0].code}?`);
  assert.match(r.reply, /pendiente/);
  r = await say('quiero hablar con una persona');
  assert.ok(r.tools.includes('transferir_a_humano'));
  r = await say('hola?');
  assert.equal(r.reply, null, 'en modo humano el bot no responde');
});

test('el asistente no da estado de reservas de otro número', async () => {
  const { services, repo } = setup();
  const other = (await repo.listReservations()).find((x) => x.status === 'confirmada');
  const r = await handleIncoming({ services, phone: '+34600000999', text: `estado ${other.code}`, channel: 'simulador' });
  assert.match(r.reply, /No encuentro/);
});
