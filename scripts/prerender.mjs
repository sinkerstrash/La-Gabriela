// Post-build: genera un HTML por ruta pública con su <title>, descripción, canonical y
// Open Graph propios (SEO sin servidor) y el sitemap.xml. SITE_URL define el dominio.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const SITE = (process.env.SITE_URL || 'https://www.lagabrielajerez.es').replace(/\/$/, '');
const html = readFileSync('dist/index.html', 'utf8').replaceAll('https://www.lagabrielajerez.es', SITE);
const routes = {
  '/': ['La Gabriela · Restaurante de cocina tradicional en Jerez de la Frontera', 'Restaurante de cocina tradicional jerezana en Plaza Plateros, Jerez. Tapas, guisos, vinos de Jerez y terraza. Reserva online o por WhatsApp.'],
  '/historia': ['Nuestra historia | La Gabriela, Jerez', 'Desde 2009 en Plaza Plateros: la historia de La Gabriela y su cocina tradicional jerezana.'],
  '/carta': ['Carta | La Gabriela, Jerez', 'Tapas frías y calientes, guisos tradicionales jerezanos, carnes, pescados, arroces, postres y vinos de Jerez. Con alérgenos.'],
  '/vinos': ['Vinos de Jerez | La Gabriela', 'Fino, manzanilla, amontillado, oloroso, palo cortado y Pedro Ximénez con propuestas de maridaje.'],
  '/galeria': ['Galería | La Gabriela, Jerez', 'Terraza en Plaza Plateros, comedor y gastronomía de La Gabriela.'],
  '/contacto': ['Contacto y cómo llegar | La Gabriela, Jerez', 'Dónde comer en Plaza Plateros: La Gabriela, Plaza Plateros 3, Jerez de la Frontera. Teléfono, WhatsApp, horario y mapa.'],
  '/reservas': ['Reservar mesa | La Gabriela, Jerez', 'Reserva tu mesa en La Gabriela, restaurante con terraza en Jerez. Disponibilidad real y reserva online sin llamar.'],
  '/carta-qr': ['Carta · Menu · Carte · Speisekarte | La Gabriela', 'Carta digital de La Gabriela en español, inglés, francés y alemán, con alérgenos.'],
  '/privacidad': ['Política de privacidad | La Gabriela', 'Política de privacidad (RGPD y LOPDGDD).'],
  '/aviso-legal': ['Aviso legal | La Gabriela', 'Aviso legal del sitio web.'],
  '/cookies': ['Cookies | La Gabriela', 'Política de cookies.'],
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
for (const [path, [title, desc]] of Object.entries(routes)) {
  const out = html
    .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${SITE}${path === '/' ? '/' : path}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${SITE}${path === '/' ? '/' : path}`);
  if (path === '/') { writeFileSync('dist/index.html', out); continue; }
  mkdirSync('dist' + path, { recursive: true });
  writeFileSync(`dist${path}/index.html`, out);
}
const today = new Date().toISOString().slice(0, 10);
const urls = Object.keys(routes).filter((p) => !['/aviso-legal', '/cookies'].includes(p));
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((p) => `  <url><loc>${SITE}${p === '/' ? '/' : p}</loc><lastmod>${today}</lastmod><changefreq>${p === '/carta' || p === '/carta-qr' ? 'daily' : 'monthly'}</changefreq><priority>${p === '/' ? '1.0' : p === '/carta' || p === '/reservas' ? '0.9' : '0.6'}</priority></url>`).join('\n')}\n</urlset>\n`);
writeFileSync('dist/robots.txt', readFileSync('dist/robots.txt', 'utf8').replace(/Sitemap: .*/, `Sitemap: ${SITE}/sitemap.xml`));
console.log(`Prerender: ${Object.keys(routes).length} rutas + sitemap.xml (${SITE})`);
