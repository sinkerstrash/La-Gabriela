// Herramientas del asistente. Son la ÚNICA vía que tiene el agente para tocar
// datos: todas son de solo lectura salvo registrar_solicitud_reserva (que crea
// una reserva en estado "pendiente" pasando por las mismas validaciones que la
// web) y transferir_a_humano. El agente nunca recibe acceso libre a la BD.

import { ALLERGENS, DIETARY, WEEKDAYS_ES } from './constants.js';
import { shiftsForDate } from './availability.js';
import { addDays, weekday, normalizePhone, formatDateEs, uid } from './util.js';

export const TOOL_DEFINITIONS = [
  {
    name: 'consultar_info_restaurante',
    description: 'Devuelve dirección, contacto público, horarios semanales, días de cierre próximos, condiciones de reserva e información general del restaurante.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'consultar_carta',
    description: 'Busca en la carta actual (precios, disponibilidad, etiquetas dietéticas). Úsala antes de mencionar cualquier plato o precio.',
    input_schema: {
      type: 'object',
      properties: {
        categoria: { type: 'string', description: 'Id de categoría opcional (entrantes, tapas-frias, tapas-calientes, guisos, carnes, pescados, arroces, postres, bebidas, vinos-jerez)' },
        busqueda: { type: 'string', description: 'Texto a buscar en nombre o descripción' },
        dieta: { type: 'string', enum: ['vegetariano', 'vegano', 'sin_gluten'] },
        sin_alergenos: { type: 'array', items: { type: 'string' }, description: 'Códigos de alérgenos a excluir' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'consultar_plato',
    description: 'Detalle de un plato: ingredientes, alérgenos (solo los registrados por el restaurante e indicando si están verificados), modificaciones validadas y precio.',
    input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false },
  },
  {
    name: 'consultar_disponibilidad',
    description: 'Consulta la disponibilidad REAL de mesas para una fecha y número de personas. Obligatorio antes de ofrecer cualquier hora.',
    input_schema: {
      type: 'object',
      properties: {
        fecha: { type: 'string', description: 'YYYY-MM-DD' },
        comensales: { type: 'integer', minimum: 1 },
        zona: { type: 'string', enum: ['terraza', 'interior'] },
      },
      required: ['fecha', 'comensales'],
      additionalProperties: false,
    },
  },
  {
    name: 'registrar_solicitud_reserva',
    description: 'Registra una SOLICITUD de reserva (queda pendiente de que el restaurante la confirme). Solo tras comprobar disponibilidad y con el nombre del cliente. El teléfono se toma del propio WhatsApp salvo que el cliente pida otro.',
    input_schema: {
      type: 'object',
      properties: {
        nombre: { type: 'string' },
        fecha: { type: 'string', description: 'YYYY-MM-DD' },
        hora: { type: 'string', description: 'HH:MM' },
        comensales: { type: 'integer', minimum: 1 },
        zona: { type: 'string', enum: ['terraza', 'interior'] },
        observaciones: { type: 'string' },
        telefono_alternativo: { type: 'string' },
      },
      required: ['nombre', 'fecha', 'hora', 'comensales', 'zona'],
      additionalProperties: false,
    },
  },
  {
    name: 'consultar_estado_reserva',
    description: 'Consulta el estado de una reserva por su código (GAB-XXXXX). Solo devuelve datos si la reserva pertenece al número de WhatsApp de este cliente. Sin código, lista sus reservas próximas.',
    input_schema: { type: 'object', properties: { codigo: { type: 'string' } }, additionalProperties: false },
  },
  {
    name: 'transferir_a_humano',
    description: 'Pasa la conversación a una persona del restaurante. Úsala si el cliente lo pide, hay una queja, un grupo grande, un evento o algo que no sabes resolver.',
    input_schema: { type: 'object', properties: { motivo: { type: 'string' } }, required: ['motivo'], additionalProperties: false },
  },
];

function productSummary(p, catNames) {
  return {
    id: p.id, nombre: p.name, categoria: catNames[p.categoryId] || p.categoryId,
    precio: p.price, unidad: p.priceUnit || undefined,
    disponible: p.available, dieta: p.dietary,
    descripcion: p.description,
  };
}

/** Ejecuta una herramienta. ctx = { services, conversation } */
export async function executeTool(name, input = {}, ctx) {
  const { services, conversation } = ctx;
  const repo = services.repo;
  switch (name) {
    case 'consultar_info_restaurante': {
      const c = await services.publicConfig();
      const cfg = await repo.getConfig();
      const week = {};
      for (let d = 0; d < 7; d++) {
        const ids = c.hours.weekly[String(d)] || [];
        week[WEEKDAYS_ES[d]] = ids.length ? ids.map((id) => { const s = c.shifts.find((x) => x.id === id); return s ? `${s.name} ${s.start}-${s.end} (última entrada ${s.lastSeating})` : id; }) : ['cerrado'];
      }
      return {
        nombre: c.restaurant.name, lema: c.restaurant.tagline,
        direccion: `${c.restaurant.address}, ${c.restaurant.city} (${c.restaurant.province})`,
        telefonos: c.restaurant.phones, instagram: '@' + c.restaurant.instagram,
        horario_semanal: week, horario_validado: c.hoursValidated,
        cierres_proximos: c.closedDates,
        zonas: c.zones.map((z) => z.name),
        condiciones_reserva: c.rules.conditions,
        maximo_grupo_online: c.rules.maxPartySize,
        info: cfg.assistant?.businessInfo, faq: cfg.assistant?.faq || [],
        hoy: c.today, dia_semana_hoy: WEEKDAYS_ES[weekday(c.today)],
        aviso: c.isDemo ? 'Datos de demostración: horario y precios pendientes de validar por el restaurante.' : undefined,
      };
    }
    case 'consultar_carta': {
      const m = await services.publicMenu();
      const catNames = Object.fromEntries(m.categories.map((c) => [c.id, c.names.es]));
      let list = m.products;
      if (input.categoria) list = list.filter((p) => p.categoryId === input.categoria);
      if (input.busqueda) {
        const q = norm(input.busqueda);
        list = list.filter((p) => norm(p.name + ' ' + p.description + ' ' + p.ingredients.join(' ')).includes(q));
      }
      if (input.dieta) list = list.filter((p) => p.dietary.includes(input.dieta));
      if (input.sin_alergenos?.length) list = list.filter((p) => p.allergensVerified && !p.allergens.some((a) => input.sin_alergenos.includes(a)));
      return { resultados: list.slice(0, 15).map((p) => productSummary(p, catNames)), total: list.length, categorias: catNames, demo: m.isDemo };
    }
    case 'consultar_plato': {
      const m = await services.publicMenu();
      const p = m.products.find((x) => x.id === input.id) || m.products.find((x) => norm(x.name) === norm(input.id));
      if (!p) return { error: 'Plato no encontrado en la carta.' };
      return {
        id: p.id, nombre: p.name, precio: p.price, unidad: p.priceUnit || undefined, disponible: p.available,
        ingredientes: p.ingredients,
        alergenos: p.allergens.map((a) => ALLERGENS[a]?.es || a),
        alergenos_verificados: p.allergensVerified,
        nota_alergenos: p.allergensVerified ? 'Alérgenos registrados y verificados por el restaurante.' : 'Alérgenos NO verificados: no afirmar nada, derivar al personal.',
        dieta: p.dietary.map((d) => DIETARY[d]?.es || d),
        modificaciones_validadas: p.modifications.map((x) => x.es),
        maridaje: p.pairing, vino: p.wine || undefined,
      };
    }
    case 'consultar_disponibilidad': {
      const a = await services.availability({ date: input.fecha, partySize: input.comensales, zone: input.zona });
      if (!a.open) {
        const next = await nextOpenDays(services, input.fecha, input.comensales, input.zona);
        return { fecha: input.fecha, abierto: false, motivo: a.reason, siguientes_dias_con_hueco: next };
      }
      const free = a.slots.filter((s) => s.available).map((s) => ({ hora: s.time, turno: s.shiftName, zonas: Object.entries(s.zones).filter(([, v]) => v).map(([k]) => k) }));
      const res = { fecha: input.fecha, dia: formatDateEs(input.fecha), comensales: input.comensales, abierto: true, horas_libres: free };
      if (!free.length) res.siguientes_dias_con_hueco = await nextOpenDays(services, addDays(input.fecha, 1), input.comensales, input.zona);
      const rule = a.slots.find((s) => s.rule)?.rule;
      if (rule === 'grupo_grande') res.nota = 'Grupo mayor que el máximo online: transferir a humano.';
      return res;
    }
    case 'registrar_solicitud_reserva': {
      const phone = input.telefono_alternativo ? normalizePhone(input.telefono_alternativo) : conversation.phone;
      try {
        const out = await services.createReservation({
          name: input.nombre, phone, date: input.fecha, time: input.hora,
          partySize: input.comensales, zone: input.zona, notes: input.observaciones || '',
        }, { origin: 'whatsapp', actor: 'asistente' });
        return { registrada: true, codigo: out.reservation.code, estado: out.reservation.status, fecha: out.reservation.date, hora: out.reservation.time, comensales: out.reservation.partySize, zona: out.reservation.zone, aviso: 'Es una SOLICITUD pendiente: el restaurante la revisará y confirmará.' };
      } catch (e) {
        return { registrada: false, error: e.code || 'error', mensaje: e.message, alternativas: e.alternatives || [] };
      }
    }
    case 'consultar_estado_reserva': {
      const mine = await repo.listReservationsByPhone(conversation.phone);
      if (input.codigo) {
        const r = mine.find((x) => x.code.toUpperCase() === String(input.codigo).toUpperCase().trim());
        if (!r) return { encontrada: false, mensaje: 'No hay ninguna reserva con ese código asociada a este número.' };
        return { encontrada: true, codigo: r.code, estado: r.status, fecha: r.date, hora: r.time, comensales: r.partySize, zona: r.zone };
      }
      const today = services.now().date;
      return { reservas: mine.filter((r) => r.date >= today).map((r) => ({ codigo: r.code, estado: r.status, fecha: r.date, hora: r.time, comensales: r.partySize, zona: r.zone })) };
    }
    case 'transferir_a_humano': {
      const c = await repo.getConversation(conversation.id);
      await repo.saveConversation({ ...c, mode: 'humano', handoffReason: String(input.motivo || '').slice(0, 200), unread: (c.unread || 0) + 1 });
      await repo.addMessage({ id: uid('m_'), conversationId: conversation.id, role: 'sistema', text: 'Conversación transferida a atención humana: ' + (input.motivo || ''), at: new Date().toISOString() });
      await repo.addNotification({ id: uid('n_'), at: new Date().toISOString(), type: 'transferencia', read: false, text: `WhatsApp: ${c.name || 'cliente'} necesita atención humana (${input.motivo})` });
      const cfg = await repo.getConfig();
      return { transferida: true, dentro_de_horario_humano: inHumanHours(cfg, services.now()), horario_humano: cfg.assistant?.humanHours };
    }
    default:
      return { error: 'Herramienta desconocida' };
  }
}

async function nextOpenDays(services, from, party, zone) {
  const range = await services.availabilityRange({ from, days: 10, partySize: party, zone });
  return range.filter((d) => d.available).slice(0, 3).map((d) => d.date);
}

export function inHumanHours(cfg, now) {
  const h = cfg.assistant?.humanHours;
  if (!h) return false;
  const wd = weekday(now.date);
  return (h.days || []).includes(wd) && now.time >= h.start && now.time <= h.end;
}

export function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

export { shiftsForDate };
