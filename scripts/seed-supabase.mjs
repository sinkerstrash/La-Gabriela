// Carga la configuración, la carta y los datos de demostración en Supabase.
// Uso: SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… npm run seed:supabase [-- --sin-demo]
import { createSupabaseRepo } from '../server/supabaseRepo.js';
import { buildDemoState } from '../core/seed.js';

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) { console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY'); process.exit(1); }
const state = buildDemoState();
if (process.argv.includes('--sin-demo')) { state.reservations = []; state.conversations = []; state.messages = []; }
await createSupabaseRepo({ url, serviceKey })._seed(state);
console.log(`OK: config, ${state.categories.length} categorías, ${state.products.length} productos, ${state.reservations.length} reservas demo.`);
