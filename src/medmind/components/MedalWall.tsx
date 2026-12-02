import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import Medal, { METAL, TIER_LABEL } from './Medal';

interface Ach { code: string; name: string; description: string; category: string; tier: string; threshold: number; progress: number; earned_at: string | null }

export default function MedalWall() {
  const [rows, setRows] = useState<Ach[] | null>(null); const [error, setError] = useState<string | null>(null);
  useEffect(() => { supabase!.rpc('my_achievements').then(({ data, error: e }) => { if (e) setError('Your medals could not be loaded.'); else setRows(data as Ach[]); }); }, []);
  const groups = useMemo(() => { const m = new Map<string, Ach[]>(); (rows ?? []).forEach(r => m.set(r.category, [...(m.get(r.category) ?? []), r])); return [...m.entries()]; }, [rows]);
  if (error) return <div className="error" role="alert">{error}</div>;
  if (!rows) return <p className="muted" aria-busy="true">Loading your medals.</p>;
  const earned = rows.filter(r => r.earned_at); const tiers = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];
  return (
    <section className="stack" style={{ gap: 14 }}>
      <h2>Medals</h2>
      <div className="panel stack" style={{ gap: 10 }}>
        <p><strong>{earned.length}</strong> of {rows.length} medals earned</p>
        <div className="medal-row" style={{ justifyContent: 'flex-start' }}>{tiers.map(t => (
          <span key={t} className="row" style={{ gap: 6, justifyContent: 'flex-start' }}><Medal tier={t} category="Quizzes" size={28} /><span className="muted" style={{ fontSize: 13 }}>{TIER_LABEL[t]} {earned.filter(r => r.tier === t).length}</span></span>))}</div>
      </div>
      {groups.map(([cat, list]) => (
        <div key={cat} className="stack" style={{ gap: 8 }}><h3 style={{ fontSize: 16 }}>{cat}</h3>
          <div className="medalwall">{list.map(a => (
            <div key={a.code} className="medalcard" data-earned={!!a.earned_at} style={a.earned_at ? ({ '--glow': METAL[a.tier]?.mid } as React.CSSProperties) : undefined}>
              <Medal tier={a.tier} category={a.category} size={56} locked={!a.earned_at} />
              <strong style={{ fontSize: 14, overflowWrap: 'anywhere' }}>{a.name}</strong>
              <span className="muted" style={{ fontSize: 12 }}>{a.description}</span>
              {a.earned_at ? <span style={{ fontSize: 12 }}>Earned {new Date(a.earned_at).toLocaleDateString()}</span> : (
                <><div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={a.threshold} aria-valuenow={a.progress} aria-label={`${a.name} progress`}><i style={{ width: `${Math.min(100, (a.progress / a.threshold) * 100)}%` }} /></div>
                  <span className="muted" style={{ fontSize: 12 }}>{Math.floor(a.progress).toLocaleString()} of {a.threshold.toLocaleString()}</span></>)}
            </div>))}</div></div>))}
    </section>);
}
