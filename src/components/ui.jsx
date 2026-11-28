import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ALLERGENS, STATUS_LABELS } from '../../core/constants.js';
import { asset, Icon, Ill } from './art.jsx';

export const cx = (...a) => a.filter(Boolean).join(' ');

export function Button({ variant = 'primary', size = 'md', className = '', as: As = 'button', ...p }) {
  const v = {
    primary: 'bg-oro text-carbon hover:bg-oro-600 shadow-sm',
    turquesa: 'bg-turquesa text-marfil hover:bg-turquesa-700',
    outline: 'border-2 border-turquesa text-turquesa-700 hover:bg-turquesa-50',
    ghost: 'text-turquesa-700 hover:bg-turquesa-50',
    light: 'bg-marfil/95 text-turquesa-800 hover:bg-white',
    danger: 'bg-red-700 text-white hover:bg-red-800',
    whatsapp: 'bg-[#1f9d55] text-white hover:bg-[#188046]',
  }[variant];
  const s = { sm: 'px-3 py-1.5 text-sm', md: 'px-4 py-2.5 text-sm', lg: 'px-6 py-3.5 text-base' }[size];
  return <As className={cx('inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquesa', v, s, className)} {...p} />;
}

export function Field({ label, error, hint, children, className = '', required }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1 block text-sm font-semibold text-carbon">{label}{required && <span className="text-red-700"> *</span>}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-carbon/60">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-semibold text-red-700" role="alert">{error}</span>}
    </label>
  );
}

const base = 'w-full rounded-xl border border-niebla bg-white px-3 py-2.5 text-[15px] text-carbon outline-none transition focus:border-turquesa focus:ring-2 focus:ring-turquesa/20 disabled:bg-niebla/50';
export const Input = ({ className = '', ...p }) => <input className={cx(base, className)} {...p} />;
export const Textarea = ({ className = '', ...p }) => <textarea className={cx(base, 'min-h-[90px]', className)} {...p} />;
export const Select = ({ className = '', children, ...p }) => <select className={cx(base, 'pr-8', className)} {...p}>{children}</select>;

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <label className={cx('inline-flex cursor-pointer items-center gap-2 text-sm', disabled && 'opacity-50')}>
      <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className={cx('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-turquesa' : 'bg-carbon/25')}>
        <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
      {label && <span>{label}</span>}
    </label>
  );
}

export function Modal({ open, onClose, title, children, wide, footer }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-carbon/60 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx('flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-marfil shadow-2xl sm:rounded-3xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
        <div className="flex items-center justify-between gap-3 border-b border-niebla px-5 py-4">
          <h2 className="font-serif text-2xl font-semibold text-turquesa-800">{title}</h2>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-niebla" aria-label="Cerrar"><Icon.X /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-niebla bg-white/60 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

// Confirmación propia (window.confirm no funciona en todos los entornos embebidos)
let confirmImpl = (msg) => Promise.resolve(window.confirm(msg));
export const askConfirm = (msg) => confirmImpl(msg);
function ConfirmHost() {
  const [q, setQ] = useState(null);
  useEffect(() => { confirmImpl = (message) => new Promise((resolve) => setQ({ message, resolve })); }, []);
  const done = (v) => { q?.resolve(v); setQ(null); };
  return (
    <Modal open={!!q} onClose={() => done(false)} title="¿Seguro?"
      footer={<div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => done(false)}>No</Button><Button onClick={() => done(true)}>Sí, continuar</Button></div>}>
      <p className="text-[15px]">{q?.message}</p>
    </Modal>
  );
}

const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, kind = 'ok') => {
    const id = Math.random();
    setItems((x) => [...x, { id, text, kind }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <ConfirmHost />
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx('pointer-events-auto max-w-md rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg', t.kind === 'error' ? 'bg-red-700 text-white' : 'bg-carbon text-marfil')}>{t.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

const STATUS_STYLE = {
  pendiente: 'bg-oro-100 text-[#7a5b00] ring-oro-500/40',
  confirmada: 'bg-emerald-50 text-emerald-800 ring-emerald-600/30',
  rechazada: 'bg-red-50 text-red-800 ring-red-600/30',
  cancelada: 'bg-niebla text-carbon/70 ring-carbon/20',
  finalizada: 'bg-turquesa-50 text-turquesa-800 ring-turquesa/30',
};
export const StatusBadge = ({ status }) => <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset', STATUS_STYLE[status])}>{STATUS_LABELS[status] || status}</span>;

export const Pill = ({ children, className = '' }) => <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide', className)}>{children}</span>;
export const DemoPill = ({ children = 'Demo' }) => <Pill className="bg-oro-100 text-[#7a5b00] ring-1 ring-oro-500/50">{children}</Pill>;

export function Spinner({ label = 'Cargando…' }) {
  return <div className="flex items-center justify-center gap-3 py-10 text-turquesa-700" role="status"><Ill.Cazo className="h-8 w-8 animate-pulse" /><span className="text-sm font-semibold">{label}</span></div>;
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">
      <Icon.Alert className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="flex-1">{error.message || String(error)}</div>
      {onRetry && <button className="font-bold underline" onClick={onRetry}>Reintentar</button>}
    </div>
  );
}

/** Foto de plato; si no hay foto validada, una lámina ilustrada (nunca un hueco roto). */
export function DishImage({ product, className = '', label, small, pendingLabel = 'Foto pendiente' }) {
  const [broken, setBroken] = useState(false);
  const IllC = [Ill.Cazuela, Ill.Cazo, Ill.Catavino, Ill.Cuchara][(product?.name?.length || 0) % 4];
  if (!product?.photo || broken) {
    return (
      <div className={cx('relative flex items-center justify-center overflow-hidden bg-turquesa-50 text-turquesa/70', className)}>
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'radial-gradient(#08718A 1px, transparent 1px)', backgroundSize: '10px 10px' }} />
        <IllC className="h-1/2 max-h-20 w-1/2 max-w-20" />
        {!small && <span className="absolute bottom-1.5 left-0 right-0 text-center text-[10px] font-semibold uppercase tracking-wider text-turquesa-700/70">{pendingLabel}</span>}
      </div>
    );
  }
  return (
    <div className={cx('relative overflow-hidden bg-niebla', className)}>
      <img src={asset(product.photo)} alt={product.name} loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover" />
      {product.photoIsDemo && !small && <span className="absolute bottom-1.5 left-1.5 rounded-full bg-carbon/70 px-2 py-0.5 text-[10px] font-semibold text-white">{label || 'Foto ilustrativa'}</span>}
    </div>
  );
}

export function Allergens({ codes = [], lang = 'es', verified = true, size = 'sm', labels }) {
  if (!verified) {
    return <p className="flex items-center gap-1.5 text-xs font-semibold text-[#7a5b00]"><Icon.Alert className="h-4 w-4" />{labels?.notVerified || 'Alérgenos pendientes de verificar: pregunta al personal'}</p>;
  }
  if (!codes.length) return <p className="text-xs text-carbon/60">{labels?.noAllergens || 'Sin alérgenos declarados'}</p>;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={labels?.allergens || 'Alérgenos'}>
      {codes.map((c) => (
        <li key={c} className={cx('inline-flex items-center gap-1 rounded-full border border-turquesa/25 bg-white font-semibold text-turquesa-800', size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs')}>
          <span aria-hidden="true">{ALLERGENS[c]?.icon}</span>{ALLERGENS[c]?.[lang] || c}
        </li>
      ))}
    </ul>
  );
}

export function Empty({ children, icon: IconC = Ill.Cazuela }) {
  return <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-turquesa/30 px-4 py-10 text-center text-sm text-carbon/60"><IconC className="h-10 w-10 text-turquesa/50" />{children}</div>;
}
