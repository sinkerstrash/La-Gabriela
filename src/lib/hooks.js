import { useCallback, useEffect, useRef, useState } from 'react';
import { DATA_EVENT } from './api.js';

/** Carga datos y se refresca solo: al volver a la pestaña, cada `interval` ms y
 *  cuando cambian datos (mutaciones propias o de otra pestaña en la demo). */
export function useData(loader, deps = [], { interval = 20000 } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const ref = useRef(loader);
  ref.current = loader;
  const load = useCallback(async (silent) => {
    if (!silent) setState((s) => ({ ...s, loading: true }));
    try {
      const data = await ref.current();
      setState({ data, error: null, loading: false });
    } catch (error) {
      setState((s) => ({ data: s.data, error, loading: false }));
    }
  }, []);
  useEffect(() => {
    load();
    const refresh = () => load(true);
    const vis = () => document.visibilityState === 'visible' && refresh();
    window.addEventListener(DATA_EVENT, refresh);
    document.addEventListener('visibilitychange', vis);
    const t = interval ? setInterval(refresh, interval) : null;
    return () => {
      window.removeEventListener(DATA_EVENT, refresh);
      document.removeEventListener('visibilitychange', vis);
      if (t) clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { ...state, reload: () => load(true) };
}

export function useLocalState(key, initial) {
  const [v, setV] = useState(() => {
    try { const s = localStorage.getItem(key); return s !== null ? JSON.parse(s) : initial; } catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }, [key, v]);
  return [v, setV];
}
