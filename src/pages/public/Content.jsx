import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useData } from '../../lib/hooks.js';
import { useSeo } from '../../lib/seo.js';
import { money } from '../../../core/util.js';
import { asset, Divider, Icon, Ill } from '../../components/art.jsx';
import { Button, DishImage, Modal } from '../../components/ui.jsx';
import MenuView from '../../components/MenuView.jsx';
import { telLink, useConfig, waLink, weeklyHours } from '../../components/PublicLayout.jsx';

export function PageHead({ kicker, title, children, icon: IconC = Ill.Cazuela }) {
  return (
    <header className="border-b border-niebla bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-turquesa"><IconC className="h-5 w-5 text-oro-600" />{kicker}</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-turquesa-800 sm:text-6xl">{title}</h1>
        {children && <div className="mt-3 max-w-2xl text-carbon/70">{children}</div>}
      </div>
    </header>
  );
}

export function Historia() {
  useSeo('Nuestra historia', 'Desde 2009 en Plaza Plateros: la historia de La Gabriela y su cocina tradicional jerezana.');
  return (
    <>
      <PageHead kicker="Desde 2009" title="Nuestra historia" icon={Ill.Cazo}>Una cocina de casa en el centro de Jerez.</PageHead>
      <article className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-5">
        <div className="space-y-5 text-[17px] leading-relaxed text-carbon/85 md:col-span-3">
          <p className="font-serif text-2xl italic text-turquesa-800">La Gabriela abrió sus puertas en 2009 en Plaza Plateros con una idea sencilla: cocinar como se ha cocinado siempre en Jerez.</p>
          <p>Guisos a fuego lento, tapas de toda la vida y el vino de la tierra en la mesa. Platos como la carrillada al oloroso, el atún encebollado, los riñones al Jerez o las albóndigas de choco forman parte de la memoria gastronómica de la ciudad, y aquí se preparan con el tiempo que necesitan.</p>
          <p>La cocina jerezana nace de la bodega y del mar: del fino y el oloroso que perfuman las salsas, del atún de almadraba de la costa gaditana y de la huerta de la campiña. Esa mezcla es la que intentamos poner en cada plato.</p>
          <p>Más de quince años después seguimos en la misma plaza, con la misma cazuela y las mismas ganas: que te sientes, pruebes y te vayas pensando en volver.</p>
          <p className="rounded-2xl bg-oro-100 p-4 text-sm text-[#5f4700]"><b>Nota de demostración:</b> este texto es una propuesta redactada a partir de información pública. El restaurante debe revisarlo y completarlo con su historia real (fundadores, anécdotas, fotografías de época).</p>
          <Button as={Link} to="/reservas">Reserva tu mesa</Button>
        </div>
        <div className="space-y-4 md:col-span-2">
          <img src={asset('/img/demo/cocina.jpg')} alt="Cocina (foto ilustrativa)" className="aspect-[4/5] w-full rounded-3xl object-cover" loading="lazy" />
          <div className="grid grid-cols-3 gap-2 text-center">
            {[['2009', 'Apertura'], ['Jerez', 'Cocina de la tierra'], ['Plateros', 'Centro histórico']].map(([a, b]) => (
              <div key={a} className="rounded-2xl bg-turquesa p-3 text-marfil"><p className="font-serif text-2xl font-semibold text-oro">{a}</p><p className="text-[11px]">{b}</p></div>
            ))}
          </div>
        </div>
      </article>
    </>
  );
}

export function Carta() {
  useSeo('Carta', 'Carta de La Gabriela: tapas frías y calientes, guisos tradicionales jerezanos, carnes, pescados, arroces, postres y vinos de Jerez. Con alérgenos.');
  const { data, error, loading, reload } = useData(() => api.public.menu(), []);
  return (
    <>
      <PageHead kicker="Consulta nuestra carta" title="La carta" icon={Ill.Cuchara}>
        Precios con IVA incluido. Toca un plato para ver ingredientes, alérgenos y adaptaciones. <Link to="/carta-qr" className="font-semibold text-turquesa-700 underline">¿En otro idioma?</Link>
      </PageHead>
      <div className="mx-auto max-w-6xl px-4 pb-16">
        <MenuView menu={data} error={error} loading={loading} reload={reload} lang="es" />
        <div className="mt-12 rounded-3xl bg-turquesa p-6 text-center text-marfil">
          <p className="font-serif text-3xl">¿Te ha entrado hambre?</p>
          <Button as={Link} to="/reservas" className="mt-4">Reservar mesa</Button>
        </div>
      </div>
    </>
  );
}

const WINE_STYLE = {
  Fino: 'bg-[#f6eaa6]', Manzanilla: 'bg-[#f3eebc]', Amontillado: 'bg-[#d9a55a]', Oloroso: 'bg-[#a8642b]', 'Palo cortado': 'bg-[#9b5a2a]', 'Pedro Ximénez': 'bg-[#3d1d12]',
};

export function Vinos() {
  useSeo('Vinos de Jerez', 'Selección de vinos de Jerez en La Gabriela: fino, manzanilla, amontillado, oloroso, palo cortado y Pedro Ximénez, con propuestas de maridaje.');
  const { data } = useData(() => api.public.menu(), []);
  const wines = (data?.products || []).filter((p) => p.categoryId === 'vinos-jerez');
  const dish = (id) => (data?.products || []).filter((p) => (p.pairing || []).includes(id));
  return (
    <>
      <PageHead kicker="Un buen plato y un buen vino de Jerez" title="Vinos de Jerez" icon={Ill.Catavino}>
        Del más seco y salino al más dulce. Pregúntanos: te ponemos la copa que mejor va con lo que pidas.
      </PageHead>
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {wines.map((w) => (
            <article key={w.id} className="flex flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-niebla">
              <div className="flex items-center gap-4 p-5">
                <div className={`flex h-16 w-12 shrink-0 items-end justify-center rounded-b-full rounded-t-lg ${WINE_STYLE[w.wine?.type] || 'bg-oro'} ring-4 ring-niebla`} aria-hidden="true" />
                <div>
                  <h2 className="font-serif text-3xl font-semibold">{w.name}</h2>
                  <p className="text-sm text-carbon/60">{money(w.price)} / {w.priceUnit || 'copa'} · {w.wine?.servingTemp}</p>
                </div>
              </div>
              <p className="px-5 text-[15px] text-carbon/80">{w.description}</p>
              <div className="mt-auto p-5">
                <p className="rounded-2xl bg-turquesa-50 p-3 text-sm"><span className="font-bold text-turquesa-800">Maridaje: </span>{w.wine?.pairingNote}
                  {dish(w.id).length > 0 && <span className="mt-1 block text-[13px] text-carbon/70">En nuestra carta: {dish(w.id).map((d) => d.name).join(', ')}</span>}
                </p>
              </div>
            </article>
          ))}
        </div>
        <div className="mt-12 grid items-center gap-8 rounded-3xl bg-turquesa p-6 text-marfil sm:p-10 md:grid-cols-2">
          <div>
            <Ill.Venencia className="h-12 w-12 text-oro" />
            <h2 className="mt-2 font-serif text-3xl font-semibold">El vino en la cocina</h2>
            <p className="mt-3 text-marfil/90">En Jerez el vino no solo se bebe: se cocina. El oloroso da cuerpo a la carrillada y al rabo de toro, el fino alegra los riñones y el Pedro Ximénez acaba en el postre.</p>
          </div>
          <img src={asset('/img/demo/vino-brindis.jpg')} alt="Brindis con vino" className="aspect-video w-full rounded-2xl object-cover" loading="lazy" />
        </div>
        {data?.isDemo && <p className="mt-4 text-xs text-carbon/50">Selección y precios de demostración. La carta de vinos real (bodegas, añadas) la completa el restaurante desde el panel.</p>}
      </section>
    </>
  );
}

const GALLERY = [
  ['terraza', 'Terraza', 'Terraza'], ['comedor', 'Comedor interior', 'Comedor'], ['platos', 'Platos para compartir', 'Gastronomía'],
  ['mesa-compartir', 'Mesa para compartir', 'Gastronomía'], ['comedor2', 'Ambiente', 'Comedor'], ['albondigas', 'Albóndigas de choco', 'Gastronomía'],
  ['sobremesa', 'Sobremesa', 'Comedor'], ['noche', 'De noche', 'Terraza'], ['gambas', 'Gambas al ajillo', 'Gastronomía'],
  ['historia', 'La mesa puesta', 'Comedor'], ['guiso', 'Guiso de la casa', 'Gastronomía'], ['vino-copa', 'Vinos de Jerez', 'Gastronomía'],
];

export function Galeria() {
  useSeo('Galería', 'Fotografías del restaurante La Gabriela en Jerez: terraza en Plaza Plateros, comedor y gastronomía.');
  const [f, setF] = useState('Todas');
  const [open, setOpen] = useState(null);
  const list = GALLERY.filter((g) => f === 'Todas' || g[2] === f);
  return (
    <>
      <PageHead kicker="Terraza, comedor y cocina" title="Galería" icon={Ill.Aceituna}>Fotografías ilustrativas de demostración: se sustituirán por fotos reales del establecimiento.</PageHead>
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-6 flex flex-wrap gap-2">
          {['Todas', 'Terraza', 'Comedor', 'Gastronomía'].map((x) => (
            <button key={x} onClick={() => setF(x)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${f === x ? 'bg-turquesa text-marfil' : 'bg-white ring-1 ring-niebla'}`}>{x}</button>
          ))}
        </div>
        <div className="columns-2 gap-3 md:columns-3 [&>*]:mb-3">
          {list.map(([img, alt]) => (
            <button key={img} onClick={() => setOpen([img, alt])} className="block w-full overflow-hidden rounded-2xl">
              <img src={asset(`/img/demo/${img}.jpg`)} alt={alt} loading="lazy" className="w-full transition hover:scale-[1.03]" />
            </button>
          ))}
        </div>
      </section>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.[1] || ''} wide>
        {open && <img src={asset(`/img/demo/${open[0]}.jpg`)} alt={open[1]} className="w-full rounded-2xl" />}
      </Modal>
    </>
  );
}

export function Contacto() {
  useSeo('Contacto y cómo llegar', 'Dónde comer en Plaza Plateros: La Gabriela, Plaza Plateros 3, Jerez de la Frontera. Teléfono, WhatsApp, horario y mapa.');
  const cfg = useConfig();
  const r = cfg?.restaurant;
  const g = r?.geo || { lat: 36.68505, lng: -6.13617 };
  const bbox = [g.lng - 0.004, g.lat - 0.0025, g.lng + 0.004, g.lat + 0.0025].join(',');
  return (
    <>
      <PageHead kicker="Te esperamos" title="Contacto" icon={Ill.Tenedor}>Plaza Plateros, 3 · 11403 Jerez de la Frontera (Cádiz)</PageHead>
      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-3xl bg-white p-5 ring-1 ring-niebla">
            <h2 className="font-serif text-2xl font-semibold text-turquesa-800">Llámanos o escríbenos</h2>
            <div className="mt-4 grid gap-2">
              {r?.phones.map((p) => <Button key={p} as="a" href={telLink(p)} variant="outline" className="justify-start"><Icon.Phone />{p}</Button>)}
              <Button as="a" href={waLink(cfg)} target="_blank" rel="noopener" variant="whatsapp" className="justify-start"><Icon.WhatsApp />WhatsApp</Button>
              <Button as="a" href={`https://www.instagram.com/${r?.instagram || 'lagabrielajerez'}/`} target="_blank" rel="noopener" variant="ghost" className="justify-start"><Icon.Insta />@{r?.instagram || 'lagabrielajerez'}</Button>
            </div>
            {r && !r.contactValidated && <p className="mt-3 text-[11px] text-carbon/50">Datos de contacto públicos pendientes de validación por el propietario.</p>}
          </div>
          <div className="rounded-3xl bg-white p-5 ring-1 ring-niebla">
            <h2 className="font-serif text-2xl font-semibold text-turquesa-800">Horario</h2>
            <ul className="mt-3 divide-y divide-niebla text-sm">
              {weeklyHours(cfg).map((h) => <li key={h.day} className="flex justify-between py-1.5"><span className="capitalize">{h.day}</span><span className={h.text === 'Cerrado' ? 'text-carbon/50' : 'font-semibold'}>{h.text}</span></li>)}
            </ul>
            {cfg?.closedDates?.length > 0 && <p className="mt-2 text-xs text-red-800">Cierres próximos: {cfg.closedDates.map((d) => d.date).join(', ')}</p>}
            {cfg && !cfg.hoursValidated && <p className="mt-2 text-[11px] text-carbon/50">Horario de demostración pendiente de confirmar.</p>}
          </div>
        </div>
        <div className="lg:col-span-3">
          <div className="overflow-hidden rounded-3xl ring-1 ring-niebla">
            <iframe title="Mapa: La Gabriela, Plaza Plateros 3, Jerez" className="h-[340px] w-full sm:h-[460px]" loading="lazy"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${g.lat},${g.lng}`} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button as="a" href="https://www.google.com/maps/search/?api=1&query=La+Gabriela+Plaza+Plateros+3+Jerez+de+la+Frontera" target="_blank" rel="noopener" variant="turquesa"><Icon.Pin />Abrir en Google Maps</Button>
            <Button as={Link} to="/reservas">Reservar mesa</Button>
          </div>
        </div>
      </section>
    </>
  );
}

export function NotFound() {
  useSeo('Página no encontrada', '');
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <Ill.Cazuela className="mx-auto h-16 w-16 text-turquesa" />
      <h1 className="mt-4 font-serif text-5xl font-semibold text-turquesa-800">Esta cazuela está vacía</h1>
      <p className="mt-2 text-carbon/70">La página que buscas no existe.</p>
      <Button as={Link} to="/" className="mt-6">Volver al inicio</Button>
    </div>
  );
}

export { Divider, DishImage };
