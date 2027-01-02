import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { useProgramme } from './programme';

export interface Opt { id: string; name: string }
interface Row extends Opt { category?: string }

/**
 * Subjects for a picker: the student's programme first, then the rest.
 * Guests and students without a programme see everything in one list.
 * If the programme lookup fails, falls back to the plain list so a picker is never empty.
 */
export function useSubjectOptions() {
  const prog = useProgramme();
  const [mine, setMine] = useState<Opt[]>([]); const [rest, setRest] = useState<Opt[]>([]); const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!prog.ready) return;
    let live = true;
    (async () => {
      const [a, m] = await Promise.all([
        supabase!.rpc('get_programme_subjects', { p_programme_slug: null }),
        prog.slug ? supabase!.rpc('get_programme_subjects', { p_programme_slug: prog.slug }) : Promise.resolve({ data: null, error: null }),
      ]);
      if (!live) return;
      const health = (l: Row[]) => l.filter(s => !s.category || s.category === 'health').map(s => ({ id: s.id, name: s.name }));
      if (a.error || m.error) {
        const { data } = await supabase!.from('subjects').select('id,name').eq('category', 'health').order('sort_order');
        if (live) { setMine([]); setRest((data ?? []) as Opt[]); setReady(true); }
        return;
      }
      const all = health((a.data ?? []) as Row[]);
      const ids = new Set(health(((m.data ?? []) as Row[])).map(s => s.id));
      setMine(prog.slug ? all.filter(s => ids.has(s.id)) : []);
      setRest(prog.slug ? all.filter(s => !ids.has(s.id)) : all);
      setReady(true);
    })();
    return () => { live = false; };
  }, [prog.ready, prog.slug]);
  return { mine, rest, all: [...mine, ...rest], ready };
}

/** The <option> list for a subject picker, grouped when the student has a programme. */
export function SubjectOptionList({ mine, rest }: { mine: Opt[]; rest: Opt[] }) {
  if (mine.length === 0) return <>{rest.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</>;
  return <>
    <optgroup label="Your programme">{mine.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
    {rest.length > 0 && <optgroup label="Other subjects">{rest.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>}
  </>;
}
