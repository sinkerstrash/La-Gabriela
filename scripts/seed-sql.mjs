// Genera SQL de carga inicial (config + carta de demostración, sin reservas ficticias).
import { buildDemoState } from '../core/seed.js';
const s = buildDemoState();
const j = (o) => `$j$${JSON.stringify(o)}$j$::jsonb`;
const out = [];
out.push(`insert into app_config (id, data) values (1, ${j(s.config)}) on conflict (id) do nothing;`);
for (const c of s.categories) out.push(`insert into categories (id, "order", names, active, is_demo) values ('${c.id}', ${c.order}, ${j(c.names)}, true, true) on conflict (id) do nothing;`);
for (const p of s.products) {
  const { id, categoryId, price, available, active, order, isDemo, updatedAt, ...data } = p;
  out.push(`insert into products (id, category_id, data, price, available, active, "order", is_demo) values ('${id}', '${categoryId}', ${j(data)}, ${price}, ${available}, ${active}, ${order}, true) on conflict (id) do nothing;`);
}
console.log(out.join('\n'));
