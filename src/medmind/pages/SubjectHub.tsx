import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark, Brain, Layers, NotebookPen } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { ACCENT, Bar, Ring, moduleName, pctOf, type ModuleRow, type SubjectProgress } from '../lib/learn';

const TILES = (id: string) => [
  { to: `/study?s=${id}`, title: 'Study Notes', sub: 'Read and revise topics', color: '#4C7DF0', Icon: NotebookPen },
  { to: `/quiz?s=${id}`, title: 'Practice Quiz', sub: 'Test your knowledge', color: '#2F9E6A', Icon: Brain },
  { to: '/flashcards', title: 'Flashcards', sub: 'Memorise key concepts', color: '#9B51E0', Icon: Layers },
  { to: `/saved?s=${id}`, title: 'Saved Topics', sub: 'Your bookmarked content', color: '#C98544', Icon: Bookmark },
];

export default function SubjectHub() {
  const id = useSearchParams()[0].get('s');
  const [s, setS] = useState<{ name: string } | null>(null); const [p, setP] = useState<SubjectProgress | null>(null); const [missing, setMissing] = useState(false);
  const [mods, setMods] = useState<ModuleRow[] | null>(null); const [modErr, setModErr] = useState(false);
  useEffect(() => {
    if (!id) return;
    supabase!.from('subjects').select('name').eq('id', id).maybeSingle().then(({ data }) => { if (data) setS(data); else setMissing(true); });
    setMods(null); setModErr(false);
    supabase!.rpc('my_topic_progress', { p_subject: id }).then(({ data, error }) => { if (error) setModErr(true); else setMods((data ?? []) as ModuleRow[]); });
    supabase!.rpc('my_subject_progress').then(({ data }) => setP(((data ?? []) as SubjectProgress[]).find(x => x.subject_id === id) ?? null));
  }, [id]);
  if (!id || missing) return <div className="empty"><h1>Choose a subject</h1><Link to="/learn" className="btn">Go to Learn</Link></div>;
  const v = pctOf(p ?? undefined); const color = ACCENT;
  return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}>
      <Link to="/learn" className="muted" style={{ color: 'inherit' }}>Back to My Learning</Link>
      <div><p className="muted" style={{ letterSpacing: '.08em', fontSize: 12 }}>SUBJECT</p>
        <h1>{s?.name ?? 'Loading'}</h1><p className="muted">Your learning space</p></div>
      {p && p.total > 0 && <div className="panel"><div className="row"><strong>{v}% complete</strong><span className="muted" style={{ fontSize: 13 }}>{p.mastered} of {p.total} questions answered correctly</span></div>
        <div style={{ marginTop: 10 }}><Bar value={v} color={color} /></div></div>}
      <div className="grid2">{TILES(id).map(t => (
        <Link key={t.title} to={t.to} style={{ background: `${t.color}22`, borderRadius: 18, padding: 16, minHeight: 138, color: 'inherit', textDecoration: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <t.Icon size={26} aria-hidden style={{ color: t.color }} /><div><strong style={{ fontFamily: 'var(--font-display)', fontSize: 17, display: 'block' }}>{t.title}</strong>
            <span className="muted" style={{ fontSize: 13 }}>{t.sub}</span></div></Link>))}</div>
      <section className="stack" style={{ gap: 12 }}>
        <div><h2>Modules</h2>{mods && mods.length > 0 && <p className="muted">{mods.length} {mods.length === 1 ? 'module' : 'modules'}. Each ring shows the questions you have got right.</p>}</div>
        {modErr && <div className="error" role="alert">Modules could not be loaded. Please try again.</div>}
        {!modErr && !mods && <p className="muted" aria-busy="true">Loading modules.</p>}
        {mods && mods.length === 0 && <div className="panel"><p>No questions have been added to this subject yet.</p></div>}
        {mods && mods.length > 0 && <div className="modgrid">{mods.map(m => (
          <Link key={m.topic_id} to={`/module?s=${id}&t=${m.topic_id}`} className="panel modcard"><Ring value={pctOf(m)} />
            <div><strong>{moduleName(m)}</strong><p className="muted" style={{ fontSize: 13, marginTop: 4 }}>{m.total} {m.total === 1 ? 'question' : 'questions'}</p></div></Link>))}</div>}
      </section>
    </div>);
}
