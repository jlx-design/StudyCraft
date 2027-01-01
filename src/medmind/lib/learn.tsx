import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export interface Subject { id: string; slug: string; name: string; description: string | null; category: string }
export interface SubjectProgress { subject_id: string; total: number; mastered: number; answered: number; last_at: string | null }

export interface ModuleRow { topic_id: string; name: string; slug: string; total: number; mastered: number; answered: number; has_notes: boolean }
/** Questions without a clear topic sit in "General", shown last as mixed practice. */
export const moduleName = (m: { name: string }) => (m.name === 'General' ? 'Mixed practice' : m.name);

export const ACCENT = '#4C7DF0';
export const pctOf = (p?: { total: number; mastered: number }) => (p && p.total > 0 ? Math.min(100, Math.floor((100 * p.mastered) / p.total)) : 0);

export function ago(iso: string | null): string {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

export function useSubjectProgress() {
  const [map, setMap] = useState<Map<string, SubjectProgress> | null>(null);
  useEffect(() => {
    supabase!.rpc('my_subject_progress').then(({ data, error }) => {
      setMap(error ? new Map() : new Map(((data ?? []) as SubjectProgress[]).map(p => [p.subject_id, p])));
    });
  }, []);
  return map;
}

export function Bar({ value, color = 'var(--amber-400)' }: { value: number; color?: string }) {
  return (<div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label="Course progress"
    style={{ height: 6, borderRadius: 99, background: 'var(--white-12)', overflow: 'hidden' }}>
    <div style={{ width: `${value}%`, height: '100%', background: color, borderRadius: 99, transition: 'width .4s' }} /></div>);
}

/** The subject the student studied most recently, with how far through it they are. */
export function useContinue() {
  const progress = useSubjectProgress(); const [names, setNames] = useState<Map<string, string>>(new Map());
  useEffect(() => { supabase!.from('subjects').select('id,name').then(({ data }) => setNames(new Map((data ?? []).map(s => [s.id as string, s.name as string])))); }, []);
  if (!progress) return null;
  const last = [...progress.values()].filter(p => p.answered > 0 && p.last_at).sort((a, b) => (b.last_at ?? '').localeCompare(a.last_at ?? ''))[0];
  if (!last || !names.get(last.subject_id)) return null;
  return { id: last.subject_id, name: names.get(last.subject_id)!, pct: pctOf(last), last_at: last.last_at };
}

/** Round progress ring. The number is the share of questions answered correctly at least once. */
export function Ring({ value, size = 52 }: { value: number; size?: number }) {
  const r = (size - 7) / 2; const c = 2 * Math.PI * r;
  return (
    <div className="ringwrap" style={{ width: size, height: size }} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label="Module progress">
      <svg width={size} height={size} aria-hidden style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--white-12)" strokeWidth={6} />
        {value > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--gold)" strokeWidth={6} strokeLinecap="round" strokeDasharray={`${(value / 100) * c} ${c}`} />}
      </svg><span>{value}%</span></div>);
}
