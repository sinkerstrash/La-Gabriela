import { createContext, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useData } from '../lib/hooks.js';
import { Logo, Icon, Ill } from './art.jsx';
import { Button, cx } from './ui.jsx';
import { WEEKDAYS_ES } from '../../core/constants.js';

export const ConfigCtx = createContext(null);
export const useConfig = () => useContext(ConfigCtx);

export function ConfigProvider({ children }) {
  const { data } = useData(() => api.public.config(), [], { interval: 60000 });
  return <ConfigCtx.Provider value={data}>{children}</ConfigCtx.Provider>;
}

export const waLink = (cfg, text = 'Hola, quería hacer una consulta') => `https://wa.me/${cfg?.restaurant?.whatsapp || '34692170965'}?text=${encodeURIComponent(text)}`;
export const telLink = (n) => 'tel:+34' + String(n).replace(/\D/g, '');

const NAV = [
  ['/', 'Inicio'], ['/historia', 'Nuestra historia'], ['/carta', 'Carta'], ['/vinos', 'Vinos'], ['/galeria', 'Galería'], ['/contacto', 'Contacto'],
];

export function weeklyHours(cfg) {
  if (!cfg) return [];
  const order = [1, 2, 3, 4, 5, 6, 0];
  return order.map((d) => {
    const ids = cfg.hours.weekly[String(d)] || [];
    const txt = ids.map((id) => { const s = cfg.shifts.find((x) => x.id === id); return s ? `${s.start}–${s.end}` : ''; }).filter(Boolean).join(' · ');
    return { day: WEEKDAYS_ES[d], text: txt || 'Cerrado' };
  });
}

export default function PublicLayout() {
  const cfg = useConfig();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  const r = cfg?.restaurant;

  return (
    <div className="flex min-h-screen flex-col bg-marfil text-carbon">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">Saltar al contenido</a>
      <div className="bg-turquesa-800 text-marfil">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-1.5 text-xs">
          <span className="flex items-center gap-1.5 truncate"><Icon.Pin className="h-3.5 w-3.5 shrink-0" />Plaza Plateros, 3 · Jerez de la Frontera</span>
          {r && <a href={telLink(r.phones[0])} className="hidden items-center gap-1.5 font-semibold hover:text-oro sm:flex"><Icon.Phone className="h-3.5 w-3.5" />{r.phones[0]}</a>}
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-niebla bg-marfil/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <Link to="/" className="flex items-center" aria-label="La Gabriela, inicio"><Logo className="h-14 sm:h-16" /></Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Principal">
            {NAV.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx('rounded-full px-3 py-2 text-sm font-semibold transition', isActive ? 'bg-turquesa-50 text-turquesa-800' : 'text-carbon/80 hover:text-turquesa-700')}>{label}</NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Button as={Link} to="/reservas" size="sm" className="hidden xs:inline-flex">Reservar</Button>
            <button className="rounded-full p-2 text-turquesa-800 hover:bg-niebla lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menú">{open ? <Icon.X className="h-6 w-6" /> : <Icon.Menu className="h-6 w-6" />}</button>
          </div>
        </div>
        {open && (
          <nav className="border-t border-niebla bg-marfil px-4 pb-4 lg:hidden" aria-label="Móvil">
            {NAV.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => cx('block border-b border-niebla py-3 font-serif text-xl', isActive ? 'text-turquesa-700' : 'text-carbon')}>{label}</NavLink>
            ))}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button as={Link} to="/reservas">Reservar mesa</Button>
              <Button as="a" href={waLink(cfg)} target="_blank" rel="noopener" variant="whatsapp"><Icon.WhatsApp />WhatsApp</Button>
            </div>
          </nav>
        )}
      </header>

      {cfg?.isDemo && (
        <div className="bg-oro-100 text-[#5f4700]">
          <p className="mx-auto max-w-6xl px-4 py-1.5 text-center text-[11px] font-semibold sm:text-xs">Versión de demostración · precios, horarios, mesas y fotos son datos de ejemplo pendientes de validar por el restaurante.</p>
        </div>
      )}

      <main id="contenido" className="flex-1 pb-20 lg:pb-0"><Outlet /></main>

      <footer className="bg-turquesa text-marfil">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo className="h-16" onDark />
            <p className="mt-3 font-serif text-xl italic text-oro">{r?.tagline || 'Cocina tradicional desde 2009'}</p>
            <p className="mt-1 text-sm text-marfil/80">«{r?.claim || 'Estamos aquí pa darte gloria'}»</p>
          </div>
          <div>
            <h3 className="font-serif text-xl font-semibold text-oro">Dónde estamos</h3>
            <p className="mt-2 text-sm leading-relaxed">Plaza Plateros, 3<br />11403 Jerez de la Frontera<br />Cádiz</p>
            <Link to="/contacto" className="mt-2 inline-block text-sm font-semibold underline decoration-oro underline-offset-4">Cómo llegar</Link>
          </div>
          <div>
            <h3 className="font-serif text-xl font-semibold text-oro">Horario</h3>
            <ul className="mt-2 space-y-0.5 text-sm">
              {weeklyHours(cfg).map((h) => <li key={h.day} className="flex justify-between gap-2"><span className="capitalize">{h.day}</span><span className="text-marfil/85">{h.text}</span></li>)}
            </ul>
            {cfg && !cfg.hoursValidated && <p className="mt-2 text-[11px] text-oro-100/80">Horario de ejemplo pendiente de confirmar.</p>}
          </div>
          <div>
            <h3 className="font-serif text-xl font-semibold text-oro">Contacto</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {r?.phones.map((p) => <li key={p}><a href={telLink(p)} className="flex items-center gap-2 hover:text-oro"><Icon.Phone className="h-4 w-4" />{p}</a></li>)}
              <li><a href={waLink(cfg)} target="_blank" rel="noopener" className="flex items-center gap-2 hover:text-oro"><Icon.WhatsApp className="h-4 w-4" />WhatsApp</a></li>
              <li><a href={`https://www.instagram.com/${r?.instagram || 'lagabrielajerez'}/`} target="_blank" rel="noopener" className="flex items-center gap-2 hover:text-oro"><Icon.Insta className="h-4 w-4" />@{r?.instagram || 'lagabrielajerez'}</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-marfil/15">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-marfil/75">
            <span>© {new Date().getFullYear()} La Gabriela · Jerez de la Frontera</span>
            <nav className="flex flex-wrap gap-4" aria-label="Legal">
              <Link to="/privacidad" className="hover:text-oro">Privacidad</Link>
              <Link to="/aviso-legal" className="hover:text-oro">Aviso legal</Link>
              <Link to="/cookies" className="hover:text-oro">Cookies</Link>
              <Link to="/carta-qr" className="hover:text-oro">Carta QR</Link>
              <Link to="/admin" className="hover:text-oro">Acceso personal</Link>
            </nav>
          </div>
        </div>
      </footer>

      {/* Barra de acciones fija en móvil */}
      <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-turquesa-800 bg-turquesa-800 text-marfil shadow-[0_-6px_20px_rgba(0,0,0,.15)] lg:hidden">
        <Link to="/reservas" className="flex flex-col items-center gap-0.5 bg-oro py-2 text-carbon"><Icon.Calendar /><span className="text-[11px] font-bold">Reservar</span></Link>
        <Link to="/carta" className="flex flex-col items-center gap-0.5 py-2"><Ill.Cuchara className="h-5 w-5" /><span className="text-[11px] font-bold">Carta</span></Link>
        <a href={waLink(cfg)} target="_blank" rel="noopener" className="flex flex-col items-center gap-0.5 py-2"><Icon.WhatsApp /><span className="text-[11px] font-bold">WhatsApp</span></a>
      </div>
    </div>
  );
}
