import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export interface Progress {
  xp: number; rank: string; xp_to_next: number | null; streak_current: number; streak_best: number;
  quizzes: number; answered: number; accuracy: number | null;
  daily: { day: string; accuracy: number; quizzes: number }[];
  by_subject: { name: string; answered: number; correct: number; accuracy: number }[];
  recent: { created_at: string; accuracy: number; correct: number; total: number }[];
  achievements: { code: string; name: string; description: string; awarded_at: string | null }[];
}
export const MIN_EVIDENCE = 10; // answers needed in a subject before any mastery level is shown

export function useProgress() {
  const [data, setData] = useState<Progress | null>(null); const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null); setData(null);
    const { data, error } = await supabase!.rpc('my_progress');
    if (error) setError('Your progress could not be loaded.'); else setData(data as Progress);
  }, []);
  useEffect(() => { load(); }, [load]);
  return { data, error, reload: load };
}
