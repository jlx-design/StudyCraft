import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

import { THEMES, type ThemeId } from './themes';
export type ThemePref = ThemeId;
const KEY = 'medmind.theme';
const isPref = (v: unknown): v is ThemePref => THEMES.some(t => t.id === v);
export const readTheme = (): ThemePref => { const v = localStorage.getItem(KEY); return isPref(v) ? v : 'system'; };
const resolve = (p: ThemePref) => p === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : p;
export const applyTheme = (p: ThemePref) => {
  const id = resolve(p); const el = document.documentElement;
  el.dataset.theme = id; el.dataset.mode = THEMES.find(t => t.id === id)?.mode ?? 'dark'; // light themes share one set of light rules
};

export function useTheme(userId?: string) {
  const [pref, setPref] = useState<ThemePref>(readTheme);
  useEffect(() => {
    applyTheme(pref);
    if (pref !== 'system') return;
    const mq = matchMedia('(prefers-color-scheme: light)'); const h = () => applyTheme('system');
    mq.addEventListener('change', h); return () => mq.removeEventListener('change', h);
  }, [pref]);
  useEffect(() => {
    if (!supabase || !userId) return;
    supabase.from('profiles').select('theme').eq('id', userId).maybeSingle().then(({ data }) => {
      const t: unknown = data?.theme;
      if (isPref(t)) { setPref(t); localStorage.setItem(KEY, t); }
    });
  }, [userId]);
  const set = useCallback((p: ThemePref) => {
    setPref(p); localStorage.setItem(KEY, p);
    if (supabase && userId) supabase.from('profiles').update({ theme: p }).eq('id', userId).then(() => undefined);
  }, [userId]);
  return { pref, set };
}
