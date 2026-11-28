import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useData } from '../../lib/hooks.js';
import { useSeo } from '../../lib/seo.js';
import { money } from '../../../core/util.js';
import { asset, Divider, Icon, Ill } from '../../components/art.jsx';
import { Button, DishImage } from '../../components/ui.jsx';
import { useConfig, waLink, weeklyHours } from '../../components/PublicLayout.jsx';

export default function Home() {
  useSeo(null, 'La Gabriela, restaurante de cocina tradicional jerezana en Plaza Plateros (Jerez de la Frontera). Tapas, guisos, vinos de Jerez y terraza. Reserva online o por WhatsApp.');
  const cfg = useConfig();
  const { data: menu } = useData(() => api.public.menu(), []);
  const featured = (menu?.products || []).filter((p) => p.featured).slice(0, 4);

  return (
    <>
      {/* Portada */}
      <section className="relative isolate overflow-hidden bg-turquesa-900">
        <img src={asset('/img/demo/hero.jpg')} alt="Arroz y platos de cocina tradicional sobre la mesa" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-55" fetchpriority="high" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-turquesa-900 via-turquesa-900/60 to-turquesa-900/20" />
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-20 sm:pb-24 sm:pt-32">
          <p className="inline-flex items-center gap-2 rounded-full bg-marfil/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-oro ring-1 ring-oro/40">
            <Ill.Cazo className="h-4 w-4" /> Cocina tradicional desde 2009
          </p>
          <h1 className="mt-5 max-w-3xl font-serif text-[2.6rem] font-semibold leading-[1.02] text-marfil xs:text-5xl sm:text-7xl">
            Estamos aquí <span className="italic text-oro">pa darte gloria</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-marfil/90 sm:text-lg">
            Tapas, guisos de los de siempre y vinos de Jerez en Plaza Plateros, en pleno centro. Cocina jerezana hecha con calma y producto fresco.
          </p>
          <div className="mt-8 flex flex-col gap-3 xs:flex-row xs:flex-wrap">
            <Button as={Link} to="/reservas" size="lg"><Icon.Calendar />Reservar tu mesa</Button>
            <Button as={Link} to="/carta" size="lg" variant="light"><Ill.Cuchara className="h-5 w-5" />Consultar la carta</Button>
            <Button as="a" href={waLink(cfg, 'Hola, quería consultar disponibilidad')} target="_blank" rel="noopener" size="lg" variant="whatsapp"><Icon.WhatsApp />WhatsApp</Button>
          </div>
        </div>
      </section>

      {/* Franja práctica */}
      <section className="border-b border-niebla bg-white">
        <div className="mx-auto grid max-w-6xl gap-4 px-4 py-5 text-sm sm:grid-cols-3">
          <div className="flex items-center gap-3"><Icon.Pin className="h-6 w-6 shrink-0 text-turquesa" /><div><p className="font-bold">Plaza Plateros, 3</p><p className="text-carbon/60">Centro de Jerez · con terraza</p></div></div>
          <div className="flex items-center gap-3"><Icon.Clock className="h-6 w-6 shrink-0 text-turquesa" /><div><p className="font-bold">Comidas y cenas</p><p className="text-carbon/60">{weeklyHours(cfg).find((h) => h.text !== 'Cerrado')?.text || '—'}{cfg && !cfg.hoursValidated ? ' (ejemplo)' : ''}</p></div></div>
          <div className="flex items-center gap-3"><Icon.Phone className="h-6 w-6 shrink-0 text-turquesa" /><div><p className="font-bold">{cfg?.restaurant.phones[0] || '956 34 47 26'}</p><p className="text-carbon/60">o escríbenos por WhatsApp</p></div></div>
        </div>
      </section>

      {/* Platos */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <Divider />
        <h2 className="mt-4 text-center font-serif text-4xl font-semibold text-turquesa-800 sm:text-5xl">Descubre nuestra cocina tradicional</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-carbon/70">Recetas de casa jerezana: la carrillada que se deshace en el oloroso, el atún encebollado, las albóndigas de choco… Platos para compartir y repetir.</p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((p) => (
            <Link key={p.id} to="/carta" className="group overflow-hidden rounded-3xl bg-white ring-1 ring-niebla transition hover:-translate-y-0.5 hover:shadow-lg">
              <DishImage product={p} className="aspect-[4/3] w-full transition group-hover:scale-[1.02]" />
              <div className="p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-serif text-2xl font-semibold leading-tight">{p.name}</h3>
                  <span className="font-bold text-turquesa-700">{money(p.price)}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-carbon/70">{p.description}</p>
              </div>
            </Link>
          ))}
        </div>
        <div className="mt-8 text-center"><Button as={Link} to="/carta" variant="outline">Ver la carta completa</Button></div>
      </section>

      {/* Vino */}
      <section className="relative overflow-hidden bg-turquesa text-marfil">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2">
          <div>
            <Ill.Venencia className="h-14 w-14 text-oro" />
            <h2 className="mt-3 font-serif text-4xl font-semibold sm:text-5xl">Un buen plato y un buen vino de Jerez</h2>
            <p className="mt-4 max-w-lg leading-relaxed text-marfil/90">Del fino frío con la ensaladilla al oloroso con la carrillada y un Pedro Ximénez para cerrar. Te recomendamos el maridaje de cada plato.</p>
            <Button as={Link} to="/vinos" className="mt-6">Nuestros vinos</Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <img src={asset('/img/demo/vino-copa.jpg')} alt="Copa de vino" loading="lazy" className="aspect-[3/4] w-full rounded-3xl object-cover" />
            <img src={asset('/img/demo/vinedo.jpg')} alt="Viñedo" loading="lazy" className="mt-10 aspect-[3/4] w-full rounded-3xl object-cover" />
          </div>
        </div>
      </section>

      {/* Terraza */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2">
        <img src={asset('/img/demo/terraza.jpg')} alt="Mesas en terraza (foto ilustrativa)" loading="lazy" className="aspect-[4/3] w-full rounded-3xl object-cover" />
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-turquesa">Terraza en Plaza Plateros</p>
          <h2 className="mt-2 font-serif text-4xl font-semibold text-turquesa-800">Al fresco, en el corazón de Jerez</h2>
          <p className="mt-4 leading-relaxed text-carbon/75">Comer en una plaza del casco histórico, con el ritmo tranquilo del centro de Jerez. Al reservar puedes elegir terraza o interior.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button as={Link} to="/reservas">Reserva tu mesa en La Gabriela</Button>
            <Button as={Link} to="/galeria" variant="ghost">Ver galería</Button>
          </div>
          <p className="mt-3 text-xs text-carbon/50">Fotografías ilustrativas de demostración.</p>
        </div>
      </section>
    </>
  );
}
