import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useData } from '../../lib/hooks.js';
import { ALLERGENS, DIETARY, LANGS, LANG_LABELS } from '../../../core/constants.js';
import { money } from '../../../core/util.js';
import { Icon } from '../../components/art.jsx';
import { Button, DemoPill, DishImage, ErrorBox, Field, Input, Modal, Select, Spinner, Textarea, Toggle, cx, useToast, askConfirm } from '../../components/ui.jsx';
import { AdminTitle, Card } from './AdminLayout.jsx';

const EMPTY = { name: '', description: '', ingredients: [], price: 0, priceUnit: '', allergens: [], allergensVerified: false, dietary: [], available: true, active: true, photo: '', featured: false, modifications: [], translations: {}, categoryId: '' };

export default function Carta() {
  const toast = useToast();
  const { data, error, reload } = useData(() => api.admin.menu(), []);
  const [editing, setEditing] = useState(null);
  const [cats, setCats] = useState(false);
  const [filter, setFilter] = useState('');
  if (!data) return error ? <ErrorBox error={error} onRetry={reload} /> : <Spinner />;

  const quick = async (p, patch, msg) => {
    try { await api.admin.patchProduct(p.id, patch); toast(msg); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const list = data.products.filter((p) => !filter || p.name.toLowerCase().includes(filter.toLowerCase()));

  return (
    <>
      <AdminTitle title="Carta" actions={<>
        <Button size="sm" variant="outline" onClick={() => setCats(true)}>Categorías</Button>
        <Button size="sm" variant="outline" as={Link} to="/carta-qr" target="_blank">Ver carta QR</Button>
        <Button size="sm" onClick={() => setEditing({ ...EMPTY, categoryId: data.categories[0]?.id })}><Icon.Plus />Nuevo plato</Button>
      </>}>
        Los cambios se publican al instante en la web y en la carta QR (los códigos QR no cambian).
      </AdminTitle>
      <Input placeholder="Buscar plato…" value={filter} onChange={(e) => setFilter(e.target.value)} className="mb-4 max-w-xs" />
      <div className="space-y-5">
        {data.categories.map((c) => {
          const ps = list.filter((p) => p.categoryId === c.id);
          if (!ps.length && filter) return null;
          return (
            <Card key={c.id} title={`${c.names.es}${c.active === false ? ' (oculta)' : ''}`}>
              <ul className="divide-y divide-niebla">
                {ps.map((p) => (
                  <li key={p.id} className={cx('flex flex-wrap items-center gap-3 py-2.5', !p.active && 'opacity-50')}>
                    <DishImage product={p} small className="h-14 w-14 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{p.name} {p.isDemo && <DemoPill />} {!p.allergensVerified && <span className="ml-1 rounded-full bg-oro-100 px-1.5 text-[10px] font-bold text-[#7a5b00]">alérgenos sin verificar</span>}</p>
                      <p className="truncate text-xs text-carbon/60">{p.allergens.map((a) => ALLERGENS[a]?.icon).join(' ')} {p.dietary.map((d) => DIETARY[d].es).join(' · ')}</p>
                    </div>
                    <PriceInput p={p} onSave={(price) => quick(p, { price }, `Precio de ${p.name}: ${money(price)}`)} />
                    <Toggle checked={p.available} onChange={(v) => quick(p, { available: v }, v ? `${p.name} disponible` : `${p.name} marcado agotado`)} label={p.available ? 'Disponible' : 'Agotado'} />
                    <Toggle checked={p.active} onChange={(v) => quick(p, { active: v }, v ? 'Visible en la carta' : 'Oculto de la carta')} label="Visible" />
                    <Button size="sm" variant="ghost" onClick={() => setEditing(p)} aria-label={`Editar ${p.name}`}><Icon.Edit /></Button>
                  </li>
                ))}
                {!ps.length && <li className="py-3 text-sm text-carbon/50">Sin platos.</li>}
              </ul>
            </Card>
          );
        })}
      </div>
      {editing && <ProductEditor product={editing} categories={data.categories} products={data.products} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {cats && <CategoryManager categories={data.categories} onClose={() => setCats(false)} onChange={reload} />}
    </>
  );
}

function PriceInput({ p, onSave }) {
  const [v, setV] = useState(String(p.price));
  const changed = Number(v.replace(',', '.')) !== p.price;
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(Number(v.replace(',', '.'))); }} className="flex items-center gap-1">
      <input aria-label={`Precio de ${p.name}`} value={v} onChange={(e) => setV(e.target.value)} inputMode="decimal" className="w-20 rounded-lg border border-niebla px-2 py-1 text-right text-sm font-bold" />
      <span className="text-sm">€</span>
      {changed && <Button size="sm" type="submit">OK</Button>}
    </form>
  );
}

function ProductEditor({ product, categories, products, onClose, onSaved }) {
  const toast = useToast();
  const [p, setP] = useState({ ...EMPTY, ...product, ingredientsText: (product.ingredients || []).join(', ') });
  const [tab, setTab] = useState('es');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));
  const toggleIn = (k, v) => set(k, p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v]);
  const tr = (l, k, v) => set('translations', { ...p.translations, [l]: { ...(p.translations[l] || {}), [k]: v, status: 'revisada' } });

  const upload = async (file) => {
    if (!file) return;
    const dataUrl = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); });
    try { const out = await api.admin.upload(dataUrl); set('photo', out.url); toast('Foto subida'); } catch (e) { toast(e.message, 'error'); }
  };
  const autoTranslate = async () => {
    try {
      const out = await api.admin.translate({ name: p.name, description: p.description });
      set('translations', { ...p.translations, ...out });
      toast('Traducción automática generada: revísala');
    } catch (e) { toast(e.message, 'error'); }
  };
  const save = async () => {
    setBusy(true); setErr(null);
    const body = { ...p, ingredients: p.ingredientsText.split(',').map((x) => x.trim()).filter(Boolean), price: Number(String(p.price).replace(',', '.')) };
    try { product.id ? await api.admin.updateProduct(product.id, body) : await api.admin.createProduct(body); toast('Plato guardado'); onSaved(); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const del = async () => {
    if (!await askConfirm(`¿Eliminar "${product.name}" de la carta? Si solo quieres ocultarlo, desactiva "Visible".`)) return;
    try { await api.admin.deleteProduct(product.id); toast('Plato eliminado'); onSaved(); } catch (e) { setErr(e); }
  };

  return (
    <Modal open onClose={onClose} title={product.id ? `Editar: ${product.name}` : 'Nuevo plato'} wide
      footer={<div className="flex flex-wrap justify-between gap-2"><div className="flex gap-2"><Button onClick={save} disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</Button><Button variant="ghost" onClick={onClose}>Cancelar</Button></div>{product.id && <Button variant="ghost" className="text-red-700" onClick={del}><Icon.Trash />Eliminar</Button>}</div>}>
      <div className="space-y-4">
        {product.isDemo && <p className="rounded-xl bg-oro-100 px-3 py-2 text-xs text-[#5f4700]">Plato de demostración. Al guardar con datos reales, marca «Datos reales validados».
          <label className="ml-2 inline-flex items-center gap-1 font-bold"><input type="checkbox" checked={!!p.markReal} onChange={(e) => set('markReal', e.target.checked)} />Datos reales validados</label></p>}
        <div className="flex gap-1 rounded-full bg-niebla p-1">
          {LANGS.map((l) => <button key={l} onClick={() => setTab(l)} className={cx('flex-1 rounded-full py-1 text-sm font-semibold', tab === l ? 'bg-white shadow' : '')}>{l.toUpperCase()}</button>)}
        </div>
        {tab === 'es' ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Nombre comercial" required error={err?.fields?.name} className="sm:col-span-2"><Input value={p.name} onChange={(e) => set('name', e.target.value)} /></Field>
              <Field label="Categoría" error={err?.fields?.categoryId}><Select value={p.categoryId} onChange={(e) => set('categoryId', e.target.value)}>{categories.map((c) => <option key={c.id} value={c.id}>{c.names.es}</option>)}</Select></Field>
              <Field label="Precio (€)" required error={err?.fields?.price}><Input inputMode="decimal" value={p.price} onChange={(e) => set('price', e.target.value)} /></Field>
              <Field label="Unidad (opcional)" hint="tapa, ración, copa…"><Input value={p.priceUnit} onChange={(e) => set('priceUnit', e.target.value)} /></Field>
              <div className="flex flex-col justify-end gap-2 pb-1">
                <Toggle checked={p.available} onChange={(v) => set('available', v)} label={p.available ? 'Disponible' : 'Agotado'} />
                <Toggle checked={p.featured} onChange={(v) => set('featured', v)} label="Destacado en inicio" />
              </div>
            </div>
            <Field label="Descripción"><Textarea value={p.description} onChange={(e) => set('description', e.target.value)} /></Field>
            <Field label="Ingredientes" hint="Separados por comas. Se muestran tal cual: revisa que estén completos."><Textarea className="min-h-[60px]" value={p.ingredientsText} onChange={(e) => set('ingredientsText', e.target.value)} /></Field>
            <div>
              <p className="mb-1 text-sm font-semibold">Foto</p>
              <div className="flex items-center gap-3">
                <DishImage product={p} small className="h-20 w-20 rounded-xl" />
                <label className="cursor-pointer rounded-full bg-turquesa-50 px-3 py-2 text-sm font-semibold text-turquesa-800">Subir foto<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} /></label>
                {p.photo && <button className="text-sm underline" onClick={() => set('photo', '')}>Quitar</button>}
              </div>
            </div>
            <div className="rounded-2xl bg-marfil p-3 ring-1 ring-niebla">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">Alérgenos (Reglamento UE 1169/2011)</p>
                <Toggle checked={p.allergensVerified} onChange={(v) => set('allergensVerified', v)} label="Verificados por el restaurante" />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {Object.entries(ALLERGENS).map(([k, a]) => (
                  <button type="button" key={k} onClick={() => toggleIn('allergens', k)} aria-pressed={p.allergens.includes(k)}
                    className={cx('rounded-full px-2.5 py-1 text-xs font-semibold ring-1', p.allergens.includes(k) ? 'bg-red-700 text-white ring-red-700' : 'bg-white ring-niebla')}>{a.icon} {a.es}</button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-carbon/55">Los alérgenos solo los marca el personal. Nunca se rellenan ni se traducen con IA. Si no están verificados, la carta avisa al cliente de que pregunte.</p>
              {err?.fields?.allergens && <p className="text-xs font-semibold text-red-700">{err.fields.allergens}</p>}
            </div>
            <div>
              <p className="mb-1 text-sm font-semibold">Etiquetas dietéticas</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(DIETARY).map(([k, d]) => (
                  <label key={k} className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={p.dietary.includes(k)} onChange={() => toggleIn('dietary', k)} className="accent-turquesa" />{d.es}</label>
                ))}
              </div>
              <p className="text-[11px] text-carbon/55">«Sin gluten» solo aparece en la carta pública si los alérgenos están verificados y no incluyen gluten.</p>
              {err?.fields?.dietary && <p className="text-xs font-semibold text-red-700">{err.fields.dietary}</p>}
            </div>
            <div>
              <p className="mb-1 text-sm font-semibold">Modificaciones permitidas</p>
              {p.modifications.map((m, i) => (
                <div key={m.id || i} className="mb-2 flex flex-wrap items-center gap-2">
                  <Input className="flex-1" value={m.es} placeholder="p. ej. Sin cebolla" onChange={(e) => set('modifications', p.modifications.map((x, j) => (j === i ? { ...x, es: e.target.value } : x)))} />
                  <Toggle checked={!!m.validated} onChange={(v) => set('modifications', p.modifications.map((x, j) => (j === i ? { ...x, validated: v } : x)))} label="Validada por cocina" />
                  <button className="text-red-700" onClick={() => set('modifications', p.modifications.filter((_, j) => j !== i))} aria-label="Quitar"><Icon.Trash /></button>
                </div>
              ))}
              <Button size="sm" variant="ghost" onClick={() => set('modifications', [...p.modifications, { es: '', validated: false }])}><Icon.Plus />Añadir modificación</Button>
              <p className="text-[11px] text-carbon/55">Solo las validadas se muestran al cliente. Traduce cada una en las pestañas de idioma.</p>
            </div>
            {p.categoryId !== 'vinos-jerez' && (
              <Field label="Maridaje sugerido">
                <div className="flex flex-wrap gap-2">{products.filter((x) => x.categoryId === 'vinos-jerez').map((w) => (
                  <label key={w.id} className="flex items-center gap-1 text-sm"><input type="checkbox" className="accent-turquesa" checked={(p.pairing || []).includes(w.id)} onChange={() => set('pairing', (p.pairing || []).includes(w.id) ? p.pairing.filter((x) => x !== w.id) : [...(p.pairing || []), w.id])} />{w.name}</label>
                ))}</div>
              </Field>
            )}
          </>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-carbon/70">{LANG_LABELS[tab]} · estado: <b>{p.translations[tab]?.status === 'auto' ? 'automática (sin revisar)' : p.translations[tab] ? 'revisada' : 'sin traducir'}</b></p>
              <Button size="sm" variant="outline" onClick={autoTranslate}>Traducir automáticamente (EN/FR/DE)</Button>
            </div>
            <Field label="Nombre traducido (opcional)" hint="El nombre comercial original siempre se muestra también."><Input value={p.translations[tab]?.name || ''} onChange={(e) => tr(tab, 'name', e.target.value)} /></Field>
            <Field label="Descripción"><Textarea value={p.translations[tab]?.description || ''} onChange={(e) => tr(tab, 'description', e.target.value)} /></Field>
            {p.modifications.length > 0 && p.modifications.map((m, i) => (
              <Field key={i} label={`Modificación: ${m.es}`}><Input value={m[tab] || ''} onChange={(e) => set('modifications', p.modifications.map((x, j) => (j === i ? { ...x, [tab]: e.target.value } : x)))} /></Field>
            ))}
            <p className="rounded-xl bg-turquesa-50 p-3 text-xs text-turquesa-900">Precio, ingredientes y alérgenos no se traducen aquí: se toman siempre de los datos originales (los alérgenos tienen traducción oficial fija). Al editar a mano, la traducción pasa a «revisada».</p>
          </div>
        )}
        <ErrorBox error={err} />
      </div>
    </Modal>
  );
}

function CategoryManager({ categories, onClose, onChange }) {
  const toast = useToast();
  const [list, setList] = useState(categories.map((c) => ({ ...c })));
  const [err, setErr] = useState(null);
  const save = async (c) => { try { await api.admin.saveCategory(c); toast('Categoría guardada'); onChange(); } catch (e) { setErr(e); } };
  const del = async (c) => { if (!await askConfirm(`¿Eliminar la categoría ${c.names.es}?`)) return; try { await api.admin.deleteCategory(c.id); setList(list.filter((x) => x.id !== c.id)); onChange(); } catch (e) { setErr(e); } };
  return (
    <Modal open onClose={onClose} title="Categorías" wide>
      <ErrorBox error={err} />
      <div className="space-y-3">
        {list.map((c, i) => (
          <div key={c.id || i} className="rounded-2xl bg-white p-3 ring-1 ring-niebla">
            <div className="grid gap-2 sm:grid-cols-5">
              {LANGS.map((l) => <Input key={l} aria-label={`Nombre ${l}`} placeholder={l.toUpperCase()} value={c.names[l] || ''} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, names: { ...x.names, [l]: e.target.value } } : x)))} />)}
              <Input type="number" aria-label="Orden" value={c.order} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, order: Number(e.target.value) } : x)))} />
            </div>
            <div className="mt-2 flex items-center gap-3">
              <Toggle checked={c.active !== false} onChange={(v) => setList(list.map((x, j) => (j === i ? { ...x, active: v } : x)))} label="Visible" />
              <Button size="sm" onClick={() => save(c)}>Guardar</Button>
              {c.id && <button className="text-sm text-red-700 underline" onClick={() => del(c)}>Eliminar</button>}
            </div>
          </div>
        ))}
        <Button variant="outline" size="sm" onClick={() => setList([...list, { names: { es: '', en: '', fr: '', de: '' }, order: list.length + 1, active: true }])}><Icon.Plus />Nueva categoría</Button>
      </div>
    </Modal>
  );
}
