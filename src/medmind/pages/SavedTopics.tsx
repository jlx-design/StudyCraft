import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';

interface Saved { topic_id: string; topic_name: string; subject_id: string; subject_name: string }

export default function SavedTopics({ isGuest }: { isGuest: boolean }) {
  const sid = useSearchParams()[0].get('s');
  const [rows, setRows] = useState<Saved[] | null>(null); const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data, error: e } = await supabase!.rpc('my_saved_topics');
    if (e) { setError('Saved topics could not be loaded.'); setRows([]); return; }
    setRows(((data ?? []) as Saved[]).filter(r => !sid || r.subject_id === sid));
  }, [sid]);
  useEffect(() => { void load(); }, [load]);
  const remove = async (id: string) => { const { error: e } = await supabase!.rpc('toggle_saved_topic', { p_topic: id }); if (e) setError('That could not be removed. Please try again.'); else await load(); };
  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <Link to={sid ? `/subject?s=${sid}` : '/learn'} className="muted" style={{ color: 'inherit' }}>Back</Link>
      <h1>Saved topics</h1>
      {isGuest && <p className="muted">Guest accounts cannot save topics. <Link to="/settings" style={{ color: 'var(--gold, var(--amber-400))' }}>Create an account</Link> to keep a list.</p>}
      {error && <div className="error" role="alert">{error}</div>}
      {rows === null && <p className="muted" aria-busy="true">Loading.</p>}
      {rows && rows.length === 0 && !isGuest && <div className="panel"><h2>Nothing saved yet</h2><p style={{ marginTop: 8 }}>Open a subject’s study notes and tap “Save topic” to keep it here.</p></div>}
      <div className="list">{rows?.map(r => (
        <div key={r.topic_id} className="row" style={{ padding: '12px 0' }}>
          <Link to={`/study?s=${r.subject_id}&t=${r.topic_id}`} style={{ color: 'inherit', textDecoration: 'none', minWidth: 0 }}><strong>{r.topic_name}</strong><p className="muted">{r.subject_name}</p></Link>
          <button className="linklike" style={{ flex: 'none' }} onClick={() => void remove(r.topic_id)}>Remove</button></div>))}</div>
    </div>);
}
