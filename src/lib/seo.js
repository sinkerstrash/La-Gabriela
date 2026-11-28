import { useEffect } from 'react';

export const SITE = {
  name: 'La Gabriela · Restaurante en Jerez',
  url: (typeof window !== 'undefined' && window.location.origin) || 'https://www.lagabrielajerez.es',
};

/** Título y descripción por página (además del HTML pre-renderizado en el build). */
export function useSeo(title, description) {
  useEffect(() => {
    document.title = title ? `${title} | La Gabriela, Jerez` : 'La Gabriela · Restaurante de cocina tradicional en Jerez de la Frontera';
    const set = (sel, attr, val) => { const el = document.querySelector(sel); if (el && val) el.setAttribute(attr, val); };
    set('meta[name="description"]', 'content', description);
    set('meta[property="og:title"]', 'content', document.title);
    set('meta[property="og:description"]', 'content', description);
  }, [title, description]);
}
