import { createContext, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { api, session, MODE } from '../../lib/api.js';
import { useData } from '../../lib/hooks.js';
import { Icon, Logo } from '../../components/art.jsx';
import { Button, ErrorBox, Field, Input, Spinner, cx } from '../../components/ui.jsx';

const AdminCtx = createContext(null);
export const useAdmin = () => useContext(AdminCtx);

const NAV = [
  ['/admin', 'Panel', Icon.Home, true],
  ['/admin/reservas', 'Reservas', Icon.Calendar],
  ['/admin/carta', 'Carta', Icon.Book],
  ['/admin/asistente', 'Asistente', Icon.Chat],
  ['/admin/configuracion', 'Ajustes', Icon.Gear],
  ['/admin/actividad', 'Actividad', Icon.List],
];

function Login({ onDone }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const st = useData(() => (MODE === 'local' ? Promise.resolve({ demoLogin: true }) : fetch('/api/public/status').then((r) => r.json())), [], { interval: 0 });
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { const r = await api.auth.login({ email, password }); session.set(r.token); onDone(); } catch (ex) { setErr(ex); } finally { setBusy(false); }
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-turquesa p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-3xl bg-marfil p-6 shadow-2xl">
        <div className="flex justify-center"><Logo className="h-16" /></div>
        <h1 className="text-center font-serif text-3xl font-semibold text-turquesa-800">Panel del restaurante</h1>
        <Field label="Correo"><Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="personal@lagabriela.es" /></Field>
        <Field label="Contraseña"><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
        <ErrorBox error={err} />
        <Button type="submit" className="w-full" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</Button>
        {st.data?.demoLogin && <p className="rounded-xl bg-oro-100 px-3 py-2 text-xs text-[#5f4700]"><b>Demo:</b> contraseña <code className="font-mono font-bold">gabriela-demo</code>. En producción el acceso es con Supabase Auth (personal dado de alta) o con la contraseña de entorno.</p>}
        <Link to="/" className="block text-center text-sm text-turquesa-700 underline">Volver a la web</Link>
      </form>
    </div>
  );
}

export default function AdminLayout() {
  const [tick, setTick] = useState(0);
  const [me, setMe] = useState(null);
  const [state, setState] = useState(session.get() ? 'checking' : 'login');
  const nav = useNavigate();

  useEffect(() => {
    if (!session.get()) { setState('login'); return; }
    api.auth.me().then((m) => { setMe(m); setState('ok'); }).catch(() => { session.set(null); setState('login'); });
  }, [tick]);
  useEffect(() => {
    const out = () => setState('login');
    window.addEventListener('gabriela:logout', out);
    document.documentElement.lang = 'es';
    return () => window.removeEventListener('gabriela:logout', out);
  }, []);

  const notif = useData(() => (state === 'ok' ? api.admin.notifications() : Promise.resolve([])), [state], { interval: 15000 });
  const unread = (notif.data || []).filter((n) => !n.read).length;

  if (state === 'checking') return <Spinner label="Comprobando sesión…" />;
  if (state === 'login') return <Login onDone={() => setTick(tick + 1)} />;

  const logout = () => { session.set(null); setState('login'); nav('/admin'); };
  const integ = me?.integrations;

  return (
    <AdminCtx.Provider value={{ me, integrations: integ, refreshMe: () => setTick(tick + 1) }}>
      <div className="min-h-screen bg-[#f6f8f8] text-carbon lg:flex">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-turquesa-800 text-marfil lg:flex">
          <div className="p-4"><div className="rounded-2xl bg-marfil p-2"><Logo className="mx-auto h-12" /></div></div>
          <nav className="flex-1 space-y-1 px-3">
            {NAV.map(([to, label, I, end]) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition', isActive ? 'bg-oro text-carbon' : 'hover:bg-white/10')}>
                <I />{label}{to === '/admin/actividad' && unread > 0 && <span className="ml-auto rounded-full bg-oro px-2 text-xs text-carbon">{unread}</span>}
              </NavLink>
            ))}
          </nav>
          <div className="space-y-2 p-4 text-xs text-marfil/70">
            <p className="truncate">{me?.user?.email}</p>
            <div className="flex gap-2">
              <Link to="/" className="underline">Ver web</Link>
              <button onClick={logout} className="underline">Salir</button>
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1 pb-20 lg:pb-0">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-niebla bg-white/95 px-4 py-2.5 backdrop-blur lg:hidden">
            <Logo className="h-9" />
            <div className="flex items-center gap-1">
              <Link to="/admin/actividad" className="relative rounded-full p-2" aria-label="Avisos"><Icon.Bell />{unread > 0 && <span className="absolute right-0.5 top-0.5 h-4 min-w-4 rounded-full bg-oro px-1 text-[10px] font-bold">{unread}</span>}</Link>
              <button onClick={logout} className="rounded-full p-2" aria-label="Salir"><Icon.Logout /></button>
            </div>
          </header>
          {(MODE === 'local' || integ?.database?.state === 'demo') && (
            <div className="bg-oro-100 px-4 py-1.5 text-center text-[11px] font-semibold text-[#5f4700]">
              Modo demostración · datos ficticios {MODE === 'local' ? 'guardados solo en este navegador' : 'en memoria (se reinician al redesplegar)'} · WhatsApp: {integ?.whatsapp?.state === 'pendiente' ? 'integración pendiente' : integ?.whatsapp?.state}
            </div>
          )}
          <main className="mx-auto max-w-7xl p-4 sm:p-6"><Outlet /></main>
        </div>

        <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-turquesa-900 bg-turquesa-800 text-marfil lg:hidden" aria-label="Panel">
          {NAV.map(([to, label, I, end]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('flex flex-col items-center gap-0.5 py-2 text-[10px] font-bold', isActive ? 'bg-oro text-carbon' : '')}>
              <I className="h-5 w-5" />{label}
            </NavLink>
          ))}
        </nav>
      </div>
    </AdminCtx.Provider>
  );
}

export function AdminTitle({ title, children, actions }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-turquesa-800 sm:text-4xl">{title}</h1>
        {children && <p className="mt-0.5 text-sm text-carbon/60">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export const Card = ({ className = '', children, title, action }) => (
  <section className={cx('min-w-0 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-niebla', className)}>
    {(title || action) && <div className="mb-3 flex items-center justify-between gap-2">{title && <h2 className="font-serif text-xl font-semibold text-turquesa-800">{title}</h2>}{action}</div>}
    {children}
  </section>
);

export function IntegrationBadge({ s }) {
  if (!s) return null;
  const st = { conectado: 'bg-emerald-100 text-emerald-800', configurado: 'bg-turquesa-50 text-turquesa-800', supabase: 'bg-emerald-100 text-emerald-800', password: 'bg-turquesa-50 text-turquesa-800', pendiente: 'bg-oro-100 text-[#7a5b00]', demo: 'bg-oro-100 text-[#7a5b00]', error: 'bg-red-100 text-red-800' }[s.state] || 'bg-niebla';
  const label = { conectado: 'Conectado', configurado: 'Configurado', pendiente: 'Integración pendiente', demo: 'Demo', error: 'Error', supabase: 'Supabase Auth', password: 'Contraseña' }[s.state] || s.state;
  return <span className={cx('rounded-full px-2 py-0.5 text-xs font-bold', st)}>{label}</span>;
}
