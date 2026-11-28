import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useData } from '../../lib/hooks.js';
import { UI } from '../../lib/i18n.js';
import { LANGS } from '../../../core/constants.js';
import { Logo } from '../../components/art.jsx';
import MenuView from '../../components/MenuView.jsx';
import { cx } from '../../components/ui.jsx';

const FLAG = { es: 'ES', en: 'EN', fr: 'FR', de: 'DE' };

function initialLang(param) {
  if (LANGS.includes(param)) return param;
  try { const s = localStorage.getItem('gabriela_lang'); if (LANGS.includes(s)) return s; } catch {}
  const n = (navigator.language || 'es').slice(0, 2);
  return LANGS.includes(n) ? n : 'es';
}

/** Carta para el QR de mesa: sin registro, sin instalación, sin pedidos ni pagos.
 *  La URL es fija (/carta-qr?mesa=N): los cambios del panel aparecen al instante
 *  sin generar códigos nuevos. */
export default function CartaQR() {
  const [params, setParams] = useSearchParams();
  const [lang, setLang] = useState(() => initialLang(params.get('lang')));
  const mesa = params.get('mesa');
  const t = UI[lang];
  const { data, error, loading, reload } = useData(() => api.public.menu(), [], { interval: 15000 });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `${t.menu} · La Gabriela`;
    try { localStorage.setItem('gabriela_lang', lang); } catch {}
  }, [lang, t.menu]);

  const change = (l) => {
    setLang(l);
    const p = new URLSearchParams(params);
    p.set('lang', l);
    setParams(p, { replace: true });
  };

  return (
    <div className="min-h-screen bg-marfil text-carbon">
      <header className="sticky top-0 z-40 border-b border-niebla bg-marfil/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2">
          <Link to="/" aria-label="La Gabriela"><Logo className="h-10" /></Link>
          <div className="flex items-center gap-1 rounded-full bg-white p-1 ring-1 ring-niebla" role="group" aria-label="Idioma / Language">
            {LANGS.map((l) => (
              <button key={l} onClick={() => change(l)} aria-pressed={lang === l} lang={l}
                className={cx('rounded-full px-2.5 py-1 text-xs font-bold transition', lang === l ? 'bg-turquesa text-marfil' : 'text-turquesa-800')}>{FLAG[l]}</button>
            ))}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-16">
        <div className="flex items-end justify-between gap-2 pt-5">
          <h1 className="font-serif text-4xl font-semibold text-turquesa-800">{t.menu}</h1>
          {mesa && <span className="rounded-full bg-oro px-3 py-1 text-sm font-bold">{t.table} {mesa.replace(/[^\w-]/g, '').slice(0, 6)}</span>}
        </div>
        <p className="mt-1 text-sm text-carbon/60">{t.noOrders}</p>
        <MenuView menu={data} error={error} loading={loading} reload={reload} lang={lang} variant="qr" />
        <p className="mt-10 text-center text-xs text-carbon/50">La Gabriela · Plaza Plateros, 3 · Jerez de la Frontera</p>
      </main>
    </div>
  );
}
