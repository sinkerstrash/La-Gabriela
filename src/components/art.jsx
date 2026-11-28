// Logotipo original + ilustraciones de utensilios (trazo, inspiradas en la carta
// gráfica: cazo, cuchara, tenedor, catavino, venencia, cazuela) + iconos de UI.
import { useState } from 'react';

export const asset = (p) => (p && p.startsWith('/') ? import.meta.env.BASE_URL + p.slice(1) : p);

// El logotipo NO se redibuja: se carga el archivo original. Colócalo en
// public/brand/logo-la-gabriela.png (o .jpg) o indica otra URL en VITE_LOGO_URL.
// Logotipo original (extraído de la carta impresa del restaurante): amarillo sobre turquesa.
// Sobre fondo turquesa se usa la versión con transparencia.
const sources = (onDark) => [
  import.meta.env.VITE_LOGO_URL,
  asset(onDark ? '/brand/logo-la-gabriela-transparente.png' : '/brand/logo-la-gabriela.png'),
].filter(Boolean);

export function Logo({ className = 'h-12', onDark = false }) {
  const [i, setI] = useState(0);
  const LOGO_SOURCES = sources(onDark);
  if (i >= LOGO_SOURCES.length) {
    // Sin archivo disponible: se muestra solo el nombre en texto (no es una versión del logo)
    return <span className={`font-serif text-2xl font-semibold leading-none ${onDark ? 'text-marfil' : 'text-turquesa-700'}`} title="Logotipo original pendiente de cargar">La Gabriela</span>;
  }
  return (
    <img
      src={LOGO_SOURCES[i]}
      alt="La Gabriela"
      onError={() => setI(i + 1)}
      className={`${className} w-auto object-contain ${onDark ? '' : 'rounded-lg'}`}
      style={{ aspectRatio: 'auto' }}
    />
  );
}

const S = ({ children, className = '', vb = '0 0 64 64', sw = 2 }) => (
  <svg viewBox={vb} className={className} fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const Ill = {
  Cazo: (p) => <S {...p}><path d="M8 26h30a0 0 0 0 1 0 0v4a14 14 0 0 1-14 14h-2A14 14 0 0 1 8 30v-4Z" /><path d="M38 28h18" /><path d="M14 20c0-3 3-3 3-6M22 20c0-3 3-3 3-6M30 20c0-3 3-3 3-6" /></S>,
  Cuchara: (p) => <S {...p}><ellipse cx="32" cy="16" rx="8" ry="11" /><path d="M32 27v31" /></S>,
  Tenedor: (p) => <S {...p}><path d="M24 6v14a8 8 0 0 0 16 0V6M32 6v14M32 28v30" /></S>,
  Catavino: (p) => <S {...p}><path d="M24 6h16l-2 22a6 6 0 0 1-12 0Z" /><path d="M25 18h14" /><path d="M32 34v20M24 58h16" /></S>,
  Venencia: (p) => <S {...p}><path d="M44 4 22 46" /><path d="M18 42h10v12a5 5 0 0 1-10 0Z" /><path d="M44 4c4 0 6 2 6 5" /></S>,
  Cazuela: (p) => <S {...p}><path d="M6 30h52" /><path d="M10 30c0 12 9 20 22 20s22-8 22-20" /><path d="M4 30c0-2 2-4 6-4M60 30c0-2-2-4-6-4" /><path d="M22 22c0-3 3-4 3-7M32 22c0-3 3-4 3-7M42 22c0-3 3-4 3-7" /></S>,
  Aceituna: (p) => <S {...p}><ellipse cx="28" cy="38" rx="11" ry="14" transform="rotate(-20 28 38)" /><path d="M34 25c4-8 10-12 18-14" /><path d="M44 14c4 0 8 2 10 6-6 2-10 0-10-6Z" /></S>,
};

export function Divider({ className = '' }) {
  return (
    <div className={`flex items-center justify-center gap-3 text-oro-600 ${className}`} aria-hidden="true">
      <span className="h-px w-12 bg-current opacity-60" />
      <Ill.Tenedor className="h-6 w-6" />
      <Ill.Catavino className="h-7 w-7" />
      <Ill.Cuchara className="h-6 w-6" />
      <span className="h-px w-12 bg-current opacity-60" />
    </div>
  );
}

const I = ({ d, className = 'h-5 w-5', fill }) => (
  <svg viewBox="0 0 24 24" className={className} fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {Array.isArray(d) ? d.map((x, i) => <path key={i} d={x} />) : <path d={d} />}
  </svg>
);

export const Icon = {
  WhatsApp: ({ className = 'h-5 w-5' }) => (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.4 5 5.2-1.36A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.2-1.15l-.3-.18-3.08.8.82-3-.2-.31a8.2 8.2 0 1 1 6.96 3.84Zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.55.12-.16.25-.63.8-.78.96-.14.17-.29.19-.53.07a6.7 6.7 0 0 1-3.34-2.92c-.25-.43.25-.4.72-1.33.08-.16.04-.3-.02-.43-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.3 2.74 2.74 0 0 0-.86 2.04 4.76 4.76 0 0 0 1 2.53 10.9 10.9 0 0 0 4.17 3.68c1.55.67 2.16.73 2.94.61.47-.07 1.46-.6 1.66-1.17.2-.58.2-1.07.15-1.17-.06-.1-.22-.16-.47-.28Z" /></svg>
  ),
  Phone: (p) => <I {...p} d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />,
  Pin: (p) => <I {...p} d={['M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Z', 'M12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z']} />,
  Clock: (p) => <I {...p} d={['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7v5l3 2']} />,
  Calendar: (p) => <I {...p} d={['M4 6h16v15H4z', 'M4 10h16M9 3v4M15 3v4']} />,
  Users: (p) => <I {...p} d={['M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M2 21a7 7 0 0 1 14 0', 'M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3']} />,
  Menu: (p) => <I {...p} d="M4 7h16M4 12h16M4 17h16" />,
  X: (p) => <I {...p} d="M6 6l12 12M18 6 6 18" />,
  Check: (p) => <I {...p} d="m5 12 5 5 9-10" />,
  ChevronL: (p) => <I {...p} d="m15 5-7 7 7 7" />,
  ChevronR: (p) => <I {...p} d="m9 5 7 7-7 7" />,
  Search: (p) => <I {...p} d={['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z', 'm20 20-4-4']} />,
  Insta: (p) => <I {...p} d={['M4 8a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z', 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM17.2 6.8h.01']} />,
  Globe: (p) => <I {...p} d={['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z']} />,
  Alert: (p) => <I {...p} d={['M12 3 2 20h20L12 3Z', 'M12 10v4M12 17h.01']} />,
  Info: (p) => <I {...p} d={['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 11v6M12 7.5h.01']} />,
  Filter: (p) => <I {...p} d="M4 5h16l-6 8v5l-4 2v-7L4 5Z" />,
  Plus: (p) => <I {...p} d="M12 5v14M5 12h14" />,
  Edit: (p) => <I {...p} d={['M4 20h4L19 9l-4-4L4 16v4Z', 'm13.5 6.5 4 4']} />,
  Trash: (p) => <I {...p} d={['M4 7h16M10 11v6M14 11v6', 'M6 7l1 13h10l1-13M9 7V4h6v3']} />,
  Home: (p) => <I {...p} d={['M3 11 12 4l9 7', 'M5 10v10h14V10']} />,
  Chat: (p) => <I {...p} d="M4 5h16v11H9l-5 4V5Z" />,
  Gear: (p) => <I {...p} d={['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.8-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.3 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.8l-.1-.1A2 2 0 1 1 7 4.3l.1.1a1.7 1.7 0 0 0 2.8-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.8H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z']} />,
  Book: (p) => <I {...p} d={['M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z', 'M4 19a2 2 0 0 1 2-2h13v4H6a2 2 0 0 1-2-2Z']} />,
  List: (p) => <I {...p} d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  Logout: (p) => <I {...p} d={['M15 4h4v16h-4', 'M10 8l-4 4 4 4M6 12h10']} />,
  Bell: (p) => <I {...p} d={['M6 9a6 6 0 1 1 12 0c0 6 2 8 2 8H4s2-2 2-8Z', 'M10 21h4']} />,
  Qr: (p) => <I {...p} d={['M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z', 'M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2']} />,
  Robot: (p) => <I {...p} d={['M5 9h14v10H5z', 'M12 5v4M9 14h.01M15 14h.01M9 17h6']} />,
};
