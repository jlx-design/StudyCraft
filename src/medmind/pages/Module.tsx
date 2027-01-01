import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark, Brain, HeartPulse, Layers, NotebookPen } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Ring, moduleName, pctOf, type ModuleRow } from '../lib/learn';
import CardLink, { CardIcon } from '../components/CardLink';

/** One module (topic) of a subject: progress, practice, notes, flashcards and the AI helper. */
export default function Module() {
  const sp = useSearchParams()[0]; const sid = sp.get('s'); const tid = sp.get('t');
  const [subject, setSubject] = useState(''); const [m, setM] = useState<ModuleRow | null>(null); const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [saved, setSaved] = useState(false); const [note, setNote] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!sid || !tid) { setState('missing'); return; }
    let live = true; setState('loading'); setNote(null);
    Promise.all([supabase!.from('subjects').select('name').eq('id', sid).maybeSingle(), supabase!.rpc('my_topic_progress', { p_subject: sid }), supabase!.rpc('my_saved_topics')]).then(([s, t, sv]) => {
      if (!live) return;
      if (t.error) { setState('error'); return; }
      const row = ((t.data ?? []) as ModuleRow[]).find(x => x.topic_id === tid) ?? null;
      setSubject((s.data as { name: string } | null)?.name ?? ''); setM(row); setState(row ? 'ready' : 'missing');
      setSaved(((sv.data ?? []) as { topic_id: string }[]).some(x => x.topic_id === tid));
    });
    return () => { live = false; };
  }, [sid, tid]);
  if (state === 'loading') return <p className="muted" aria-busy="true">Loading this module.</p>;
  if (state === 'error') return <div className="error" role="alert">This module could not be loaded. Please try again.</div>;
  if (state === 'missing' || !m) return <div className="empty"><h1>Module not found</h1><Link to="/learn" className="btn" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Go to Learn</Link></div>;

  const makeCards = async () => {
    setBusy(true); setNote(null);
    const { data, error } = await supabase!.rpc('fc_add_topic', { p_topic: m.topic_id, p_n: 10 }); setBusy(false);
    setNote(error ? (error.message.includes('account') ? 'Create an account in Settings to use flashcards.' : 'Could not add cards. Try again.') : Number(data) > 0 ? `${data} cards added to your deck.` : 'You already have every card from this module.');
  };
  const save = async () => {
    setNote(null); const { data, error } = await supabase!.rpc('toggle_saved_topic', { p_topic: m.topic_id });
    if (error) { setNote(error.message.includes('account') ? 'Create an account in Settings to save modules.' : 'Could not save. Try again.'); return; }
    setSaved(data === true);
  };
  const mixed = m.name === 'General';
  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <Link to={`/subject?s=${sid}`} className="muted" style={{ color: 'inherit' }}>Back to {subject || 'the subject'}</Link>
      <div className="row" style={{ alignItems: 'flex-start' }}><div style={{ minWidth: 0 }}><p className="muted">{subject}</p><h1 style={{ overflowWrap: 'anywhere' }}>{moduleName(m)}</h1></div>
        <button className="iconbtn" aria-label={saved ? 'Remove from saved' : 'Save this module'} aria-pressed={saved} onClick={() => void save()} style={saved ? { color: 'var(--gold)' } : undefined}><Bookmark size={24} fill={saved ? 'currentColor' : 'none'} aria-hidden /></button></div>
      <div className="panel cardrow"><Ring value={pctOf(m)} size={76} />
        <div><strong>{m.mastered} of {m.total} answered correctly</strong><p className="muted" style={{ marginTop: 4 }}>{m.answered === 0 ? 'Not started yet' : `${m.answered} tried so far`}</p></div></div>
      <Link to={`/quiz?s=${sid}&t=${m.topic_id}`} className="btn btn--amber" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}><Brain size={20} aria-hidden />Practise questions</Link>
      {m.has_notes && <CardLink to={`/study?s=${sid}&t=${m.topic_id}`} icon={NotebookPen} title="Study notes"><p style={{ marginTop: 4 }}>Read the notes for this module</p></CardLink>}
      <button className="panel cardrow" disabled={busy} onClick={() => void makeCards()} style={{ border: 0, width: '100%', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}><CardIcon icon={Layers} />
        <span className="grow"><strong style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>{busy ? 'Adding cards' : 'Make flashcards'}</strong><span className="muted" style={{ display: 'block', marginTop: 4 }}>Add up to 10 cards from this module to your deck</span></span></button>
      {note && <p role="status" className="muted">{note} <Link to="/flashcards" style={{ color: 'inherit' }}>Open flashcards</Link></p>}
      {!mixed && <CardLink to={`/medme?s=${encodeURIComponent(subject)}&t=${encodeURIComponent(m.name)}`} icon={HeartPulse} title="Ask Studify"><p style={{ marginTop: 4 }}>Get this module explained step by step</p></CardLink>}
    </div>);
}
