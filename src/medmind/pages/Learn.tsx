import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, Bookmark, CalendarDays, ChevronDown, ChevronRight, GraduationCap, Layers, Library, Search, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useProgramme } from '../lib/programme';
import { CardIcon } from '../components/CardLink';
import { ACCENT, Bar, ago, pctOf, useContinue, useSubjectProgress, type Subject, type SubjectProgress } from '../lib/learn';

interface Found { subjects: { id: string; name: string }[]; topics: { id: string; name: string; subject_id: string; subject: string }[] }

export function ContinueCard() {
  const c = useContinue();
  if (!c) return null;
  return (
    <Link to={`/subject?s=${c.id}`} className="panel" style={{ color: 'inherit', textDecoration: 'none' }}>
      <div className="row"><span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}><CardIcon icon={BookOpenCheck} size={26} /><h2 style={{ fontSize: 18 }}>Continue learning</h2></span></div>
      <div className="row" style={{ marginTop: 10, gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}><strong style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>{c.name}</strong>
          <div style={{ marginTop: 8 }}><Bar value={c.pct} /></div><p className="muted" style={{ marginTop: 6, fontSize: 13 }}>{c.pct}% complete · last studied {ago(c.last_at)}</p></div>
        <ChevronRight size={20} aria-hidden style={{ opacity: .6 }} /></div>
    </Link>);
}

function SubjectRows({ subjects, progress }: { subjects: Subject[]; progress: Map<string, SubjectProgress> | null }) {
  return (
    <div className="list">{subjects.map(s => {
      const p = progress?.get(s.id); const v = pctOf(p); const started = !!p && p.answered > 0;
      return (
        <Link key={s.id} to={`/subject?s=${s.id}`} style={{ color: 'inherit', textDecoration: 'none', padding: '14px 0', display: 'block' }}>
          <div className="row"><strong style={{ fontFamily: 'var(--font-display)', fontSize: 17 }}>{s.name}</strong>
            <span className="row" style={{ gap: 6, flex: 'none' }}><span className="muted" style={{ fontSize: 13 }}>{started ? `${v}%` : 'New'}</span><ChevronRight size={18} aria-hidden style={{ opacity: .5 }} /></span></div>
          {started && <div style={{ marginTop: 8 }}><Bar value={v} color={ACCENT} /></div>}
        </Link>); })}</div>);
}

export default function Learn() {
  const prog = useProgramme(); const progress = useSubjectProgress();
  const [all, setAll] = useState<Subject[] | null>(null); const [mineIds, setMineIds] = useState<Set<string> | null>(null); const [error, setError] = useState<string | null>(null);
  const [other, setOther] = useState(false);
  const [q, setQ] = useState(''); const [found, setFound] = useState<Found | null>(null); const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!prog.ready) return;
    let live = true;
    Promise.all([supabase!.rpc('get_programme_subjects', { p_programme_slug: null }), supabase!.rpc('get_programme_subjects', { p_programme_slug: prog.slug })]).then(([a, m]) => {
      if (!live) return;
      if (a.error || m.error) { setError('Subjects could not be loaded.'); return; }
      setAll(a.data as Subject[]); setMineIds(new Set((m.data as Subject[]).map(s => s.id)));
    });
    return () => { live = false; };
  }, [prog.ready, prog.slug]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setFound(null); setSearching(false); return; }
    setSearching(true);
    const t = setTimeout(() => { supabase!.rpc('search_learning', { p_q: term }).then(({ data }) => { setFound((data as Found) ?? { subjects: [], topics: [] }); setSearching(false); }); }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const mine = useMemo(() => (all && mineIds ? all.filter(s => mineIds.has(s.id)) : []), [all, mineIds]);
  const rest = useMemo(() => (all && mineIds ? all.filter(s => !mineIds.has(s.id)) : []), [all, mineIds]);
  const programmeName = prog.programmes.find(p => p.slug === prog.slug)?.name;
  const chip = { minHeight: 40, padding: '0 14px', display: 'inline-flex', gap: 6, alignItems: 'center', textDecoration: 'none', border: '1px solid var(--white-12)' } as const;

  return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}>
      <div style={{ background: 'linear-gradient(165deg,#2F55F5,#0A0F6B)', borderRadius: 22, padding: 18, color: '#fff' }}>
        <div className="cardrow"><Library size={30} strokeWidth={1.8} color="#F7C948" aria-hidden /><h1 style={{ color: '#fff' }}>My Learning</h1></div>
        <p style={{ color: '#fff', opacity: .88, marginTop: 4 }}>{programmeName ? <>{programmeName} · <Link to="/settings" style={{ color: 'inherit' }}>change</Link></> : 'All subjects'}</p>
        <div style={{ position: 'relative', marginTop: 14 }}>
          <Search size={18} aria-hidden style={{ position: 'absolute', left: 14, top: 15, opacity: .8 }} />
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search subjects and topics" aria-label="Search subjects and topics"
            style={{ width: '100%', minHeight: 48, borderRadius: 14, border: 0, padding: '0 40px 0 42px', background: 'rgba(255,255,255,.16)', color: '#fff', fontSize: 16 }} />
          {q && <button onClick={() => setQ('')} aria-label="Clear search" style={{ position: 'absolute', right: 8, top: 8, width: 32, height: 32, color: '#fff' }}><X size={18} aria-hidden /></button>}
        </div>
      </div>

      {q.trim().length >= 2 ? (
        <section className="stack" style={{ gap: 12 }} aria-live="polite">
          {searching && !found && <p className="muted">Searching.</p>}
          {found && found.subjects.length === 0 && found.topics.length === 0 && <div className="panel"><p>Nothing matches “{q.trim()}”. Try a shorter word.</p></div>}
          {found && found.subjects.length > 0 && <><h2 style={{ fontSize: 18 }}>Subjects</h2>
            <div className="list">{found.subjects.map(s => (<Link key={s.id} to={`/subject?s=${s.id}`} className="row" style={{ padding: '12px 0', color: 'inherit', textDecoration: 'none' }}>
              <strong>{s.name}</strong><ChevronRight size={18} aria-hidden style={{ opacity: .5 }} /></Link>))}</div></>}
          {found && found.topics.length > 0 && <><h2 style={{ fontSize: 18 }}>Topics</h2>
            <div className="list">{found.topics.map(t => (<Link key={t.id} to={`/study?s=${t.subject_id}&t=${t.id}`} className="row" style={{ padding: '12px 0', color: 'inherit', textDecoration: 'none' }}>
              <div><strong>{t.name}</strong><p className="muted">{t.subject}</p></div><ChevronRight size={18} aria-hidden style={{ opacity: .5 }} /></Link>))}</div></>}
        </section>
      ) : (<>
        <div className="row" style={{ justifyContent: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/flashcards" className="btn btn--ghost" style={chip}><Layers size={18} className="cardico" aria-hidden />Flashcards</Link>
          <Link to="/calendar" className="btn btn--ghost" style={chip}><CalendarDays size={18} className="cardico" aria-hidden />Study calendar</Link>
          <Link to="/saved" className="btn btn--ghost" style={chip}><Bookmark size={18} className="cardico" aria-hidden />Saved</Link>
          <Link to="/extra" className="btn btn--ghost" style={chip}><GraduationCap size={18} className="cardico" aria-hidden />Extra courses</Link>
        </div>
        <ContinueCard />
        {error && <div className="empty"><div className="error" role="alert">{error}</div></div>}
        {!error && !all && <p className="muted" aria-busy="true">Loading subjects.</p>}
        {all && <section className="stack" style={{ gap: 8 }}>
          <h2>Your subjects</h2>
          {mine.length === 0 ? <div className="panel"><p>No subjects are published for your programme yet.</p></div> : <SubjectRows subjects={mine} progress={progress} />}
        </section>}
        {rest.length > 0 && <section className="stack" style={{ gap: 8 }}>
          <button className="row" onClick={() => setOther(o => !o)} aria-expanded={other} style={{ width: '100%', textAlign: 'left' }}>
            <span><h2>Explore other subjects</h2><span className="muted" style={{ fontSize: 13 }}>{rest.length} more from other programmes</span></span>
            {other ? <ChevronDown size={20} aria-hidden /> : <ChevronRight size={20} aria-hidden />}</button>
          {other && <SubjectRows subjects={rest} progress={progress} />}
        </section>}
      </>)}
    </div>);
}
