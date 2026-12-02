import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export interface Programme { slug: string; name: string }

/** The student's chosen programme (profiles.programme) and the list of published programmes. Guests have none. */
export function useProgramme() {
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [slug, setSlug] = useState<string | null>(null);
  const [guest, setGuest] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const { data: u } = await supabase!.auth.getUser();
      const user = u.user;
      if (!user || user.is_anonymous) { if (live) { setGuest(true); setReady(true); } return; }
      const [pr, me] = await Promise.all([
        supabase!.rpc('get_programmes'),
        supabase!.from('profiles').select('programme').eq('id', user.id).maybeSingle(),
      ]);
      if (!live) return;
      setProgrammes((pr.data ?? []) as Programme[]);
      setSlug((me.data?.programme as string | null) ?? null);
      setReady(true);
    })();
    const onSaved = (e: Event) => setSlug((e as CustomEvent<string>).detail);
    window.addEventListener('medmind-programme', onSaved);
    return () => { live = false; window.removeEventListener('medmind-programme', onSaved); };
  }, []);

  const save = useCallback(async (next: string): Promise<boolean> => {
    setError(null);
    const { error: e } = await supabase!.rpc('set_my_programme', { p_programme_slug: next });
    if (e) { setError(e.message); return false; }
    setSlug(next); window.dispatchEvent(new CustomEvent('medmind-programme', { detail: next })); return true;
  }, []);

  return { programmes, slug, guest, ready, error, save };
}
