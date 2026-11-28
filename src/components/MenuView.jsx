import { useMemo, useState } from 'react';
import { ALLERGENS, DIETARY } from '../../core/constants.js';
import { money } from '../../core/util.js';
import { UI, productText } from '../lib/i18n.js';
import { Icon, Ill } from './art.jsx';
import { Allergens, DishImage, Modal, Spinner, ErrorBox, cx } from './ui.jsx';

const DIET_KEYS = { vegetariano: 'vegetarian', vegano: 'vegan', sin_gluten: 'glutenFree' };

export function DietTags({ list, lang }) {
  if (!list?.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {list.map((d) => <span key={d} className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-600/20">{DIETARY[d]?.[lang]}</span>)}
    </div>
  );
}

export default function MenuView({ menu, loading, error, lang = 'es', variant = 'web', reload }) {
  const t = UI[lang];
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [diet, setDiet] = useState([]);
  const [avoid, setAvoid] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [open, setOpen] = useState(null);

  const cats = menu?.categories || [];
  const products = useMemo(() => {
    let list = menu?.products || [];
    if (cat !== 'all') list = list.filter((p) => p.categoryId === cat);
    if (q.trim()) {
      const n = q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      list = list.filter((p) => {
        const tx = productText(p, lang);
        return (tx.name + ' ' + p.name + ' ' + tx.description + ' ' + p.ingredients.join(' ')).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(n);
      });
    }
    if (diet.length) list = list.filter((p) => diet.every((d) => p.dietary.includes(d)));
    // Excluir alérgenos: solo se muestran platos con alérgenos VERIFICADOS que no los contengan
    if (avoid.length) list = list.filter((p) => p.allergensVerified && !p.allergens.some((a) => avoid.includes(a)));
    return list;
  }, [menu, cat, q, diet, avoid, lang]);

  if (loading && !menu) return <Spinner />;
  if (error && !menu) return <ErrorBox error={error} onRetry={reload} />;

  const nFilters = diet.length + avoid.length;
  const grouped = cats.filter((c) => cat === 'all' || c.id === cat).map((c) => ({ c, items: products.filter((p) => p.categoryId === c.id) })).filter((g) => g.items.length);
  const sel = open && menu.products.find((p) => p.id === open);

  return (
    <div>
      {/* Categorías */}
      <div className={cx('sticky z-30 -mx-4 border-b border-niebla bg-marfil/95 px-4 backdrop-blur', variant === 'qr' ? 'top-[64px]' : 'top-[76px] sm:top-[84px]')}>
        <div className="no-scrollbar flex gap-2 overflow-x-auto py-2.5" role="tablist">
          {[{ id: 'all', names: { [lang]: t.all } }, ...cats].map((c) => (
            <button key={c.id} role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)}
              className={cx('shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition', cat === c.id ? 'bg-turquesa text-marfil' : 'bg-white text-turquesa-800 ring-1 ring-niebla hover:ring-turquesa/40')}>
              {c.names[lang] || c.names.es}
            </button>
          ))}
        </div>
        <div className="flex gap-2 pb-2.5">
          <label className="relative flex-1">
            <span className="sr-only">{t.search}</span>
            <Icon.Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-carbon/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} className="w-full rounded-full border border-niebla bg-white py-2 pl-9 pr-3 text-[15px] outline-none focus:border-turquesa" />
          </label>
          <button onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} className={cx('flex items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold ring-1', nFilters ? 'bg-oro text-carbon ring-oro' : 'bg-white text-turquesa-800 ring-niebla')}>
            <Icon.Filter className="h-4 w-4" />{t.filters}{nFilters ? ` (${nFilters})` : ''}
          </button>
        </div>
        {showFilters && (
          <div className="space-y-3 pb-3">
            <div className="flex flex-wrap gap-2">
              {Object.keys(DIETARY).map((d) => (
                <button key={d} onClick={() => setDiet(diet.includes(d) ? diet.filter((x) => x !== d) : [...diet, d])} aria-pressed={diet.includes(d)}
                  className={cx('rounded-full px-3 py-1.5 text-sm font-semibold ring-1', diet.includes(d) ? 'bg-emerald-700 text-white ring-emerald-700' : 'bg-white text-emerald-800 ring-emerald-600/30')}>
                  {diet.includes(d) && '✓ '}{t[DIET_KEYS[d]]}
                </button>
              ))}
            </div>
            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-carbon/60">{t.avoid}</p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(ALLERGENS).map(([k, a]) => (
                  <button key={k} onClick={() => setAvoid(avoid.includes(k) ? avoid.filter((x) => x !== k) : [...avoid, k])} aria-pressed={avoid.includes(k)}
                    className={cx('rounded-full px-2.5 py-1 text-xs font-semibold ring-1', avoid.includes(k) ? 'bg-red-700 text-white ring-red-700 line-through decoration-2' : 'bg-white text-carbon ring-niebla')}>
                    <span aria-hidden="true">{a.icon}</span> {a[lang]}
                  </button>
                ))}
              </div>
            </div>
            {nFilters > 0 && <button className="text-sm font-bold text-turquesa-700 underline" onClick={() => { setDiet([]); setAvoid([]); }}>{t.clear}</button>}
            <p className="text-[11px] text-carbon/60">{t.allergenInfo}</p>
          </div>
        )}
      </div>

      {menu.isDemo && <p className="mt-4 rounded-xl bg-oro-100 px-3 py-2 text-xs font-semibold text-[#5f4700]">{t.demo}</p>}

      {!grouped.length && <p className="py-12 text-center text-carbon/60">{t.none}</p>}

      {grouped.map(({ c, items }) => (
        <section key={c.id} className="mt-8" aria-labelledby={'cat-' + c.id}>
          <div className="mb-3 flex items-center gap-3">
            <h2 id={'cat-' + c.id} className="font-serif text-3xl font-semibold text-turquesa-800">{c.names[lang] || c.names.es}</h2>
            <span className="h-px flex-1 bg-oro/60" />
          </div>
          <ul className={cx('grid gap-3', variant === 'web' && 'sm:grid-cols-2')}>
            {items.map((p) => {
              const tx = productText(p, lang);
              return (
                <li key={p.id}>
                  <button onClick={() => setOpen(p.id)} className={cx('group flex w-full gap-3 rounded-2xl bg-white p-2.5 text-left ring-1 ring-niebla transition hover:ring-turquesa/40', !p.available && 'opacity-60')}>
                    <DishImage product={p} label={t.photoDemo} pendingLabel={t.photoPending} className="h-24 w-24 shrink-0 rounded-xl xs:h-28 xs:w-28" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-serif text-xl font-semibold leading-tight text-carbon">{tx.name}</h3>
                        <span className="shrink-0 font-bold text-turquesa-700">{money(p.price, lang)}</span>
                      </div>
                      {tx.originalName && <p className="text-[11px] italic text-carbon/50">{p.name}</p>}
                      {p.priceUnit && <p className="text-[11px] text-carbon/50">{p.priceUnit}</p>}
                      <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-carbon/70">{tx.description}</p>
                      <div className="mt-auto flex flex-wrap items-center gap-1 pt-1.5">
                        {!p.available && <span className="rounded-full bg-carbon px-2 py-0.5 text-[11px] font-bold text-white">{t.soldOut}</span>}
                        <DietTags list={p.dietary} lang={lang} />
                        {p.allergensVerified
                          ? p.allergens.slice(0, 6).map((a) => <span key={a} title={ALLERGENS[a]?.[lang]} className="text-sm" aria-label={ALLERGENS[a]?.[lang]}>{ALLERGENS[a]?.icon}</span>)
                          : <span className="text-[11px] font-semibold text-[#7a5b00]">⚠ {t.allergens}</span>}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <Modal open={!!sel} onClose={() => setOpen(null)} title={sel ? productText(sel, lang).name : ''}>
        {sel && <ProductDetail p={sel} lang={lang} menu={menu} />}
      </Modal>
    </div>
  );
}

function ProductDetail({ p, lang, menu }) {
  const t = UI[lang];
  const tx = productText(p, lang);
  const pair = (p.pairing || []).map((id) => menu.products.find((x) => x.id === id)).filter(Boolean);
  return (
    <div className="space-y-4">
      <DishImage product={p} label={t.photoDemo} pendingLabel={t.photoPending} className="aspect-[4/3] w-full rounded-2xl" />
      <div className="flex items-start justify-between gap-3">
        <div>
          {tx.originalName && <p className="text-xs text-carbon/60">{t.original}: <span className="font-semibold italic">{p.name}</span></p>}
          {p.priceUnit && <p className="text-xs text-carbon/60">{p.priceUnit}</p>}
        </div>
        <p className="text-2xl font-bold text-turquesa-700">{money(p.price, lang)}<span className="block text-right text-[10px] font-normal text-carbon/50">{t.vat}</span></p>
      </div>
      {!p.available && <p className="rounded-xl bg-carbon px-3 py-2 text-sm font-bold text-white">{t.soldOut}</p>}
      <p className="leading-relaxed text-carbon/85">{tx.description}</p>
      {tx.auto && <p className="text-[11px] italic text-carbon/50">{t.autoTr}</p>}
      <DietTags list={p.dietary} lang={lang} />
      {p.wine && <p className="text-sm text-carbon/75"><Ill.Catavino className="mr-1 inline h-5 w-5 text-oro-600" />{p.wine.pairingNote} · {p.wine.servingTemp}</p>}
      <div>
        <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-carbon/60">{t.ingredients}{t.ingredientsNote && <span className="ml-1 font-normal normal-case tracking-normal">({t.ingredientsNote})</span>}</h3>
        <p className="text-sm text-carbon/85">{p.ingredients.join(', ')}</p>
      </div>
      <div>
        <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-carbon/60">{t.allergens}</h3>
        <Allergens codes={p.allergens} lang={lang} verified={p.allergensVerified} size="md" labels={t} />
      </div>
      {p.modifications?.length > 0 && (
        <div className="rounded-2xl bg-turquesa-50 p-3">
          <h3 className="text-sm font-bold text-turquesa-800">{t.options}</h3>
          <ul className="mt-1 list-inside list-disc text-sm">{p.modifications.map((m) => <li key={m.id}>{m[lang] || m.es}</li>)}</ul>
          <p className="mt-1 text-[11px] text-carbon/60">{t.optionsNote}</p>
        </div>
      )}
      {pair.length > 0 && <p className="text-sm"><span className="font-bold">{t.pairing}:</span> {pair.map((x) => productText(x, lang).name).join(', ')}</p>}
      <p className="border-t border-niebla pt-3 text-[11px] text-carbon/55">{t.allergenInfo}</p>
    </div>
  );
}
