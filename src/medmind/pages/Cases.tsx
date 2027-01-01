import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bone, Bookmark, Brain, Check, Clock, HeartPulse, Stethoscope, Wind, Zap } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Row { id: string; slug: string; title: string; category: string; difficulty: string; vignette: string; body_region: string | null; topic: string | null; estimated_minutes: number; detailed: boolean;
  has_images: boolean; review_status: string; questions: number; best_score: number | null; completed: boolean; bookmarked: boolean; thumb_url: string | null; thumb_path: string | null }
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const LEVELS: [string, string][] = [['all', 'All levels'], ['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
const icon = (c: string) => /nerve|neuro/i.test(c) ? (/neuro/i.test(c) ? Brain : Zap) : /muscul|ortho|rehab/i.test(c) ? Bone : /cardio/i.test(c) ? HeartPulse : /resp/i.test(c) ? Wind : Stethoscope;
const thumbSrc = (r: Row) => r.thumb_url ?? (r.thumb_path ? supabase!.storage.from('content').getPublicUrl(r.thumb_path).data.publicUrl : null);

export default function Cases() {
  const [rows, setRows] = useState<Row[] | null>(null); const [error, setError] = useState<string | null>(null);
  const [cat, setCat] = useState('All'); const [level, setLevel] = useState('all'); const [region, setRegion] = useState('All'); const [q, setQ] = useState(''); const [saved, setSaved] = useState(false);
  const load = () => supabase!.rpc('get_case_list').then(({ data, error: e }) => { if (e) setError('Cases could not be loaded.'); else { setError(null); setRows(data as Row[]); } });
  useEffect(() => { load(); }, []);
  const cats = useMemo(() => ['All', ...Array.from(new Set((rows ?? []).map(r => r.category)))], [rows]);
  const regions = useMemo(() => ['All', ...Array.from(new Set((rows ?? []).map(r => r.body_region).filter((x): x is string => !!x)))], [rows]);
  const shown = (rows ?? []).filter(r => (cat === 'All' || r.category === cat) && (level === 'all' || r.difficulty === level) && (region === 'All' || r.body_region === region) && (!saved || r.bookmarked)
    && (!q.trim() || `${r.title} ${r.topic ?? ''} ${r.vignette}`.toLowerCase().includes(q.trim().toLowerCase())));
  const toggle = async (r: Row) => {
    setRows(rs => rs && rs.map(x => (x.id === r.id ? { ...x, bookmarked: !x.bookmarked } : x)));
    const { error: e } = await supabase!.rpc('toggle_case_bookmark', { p_case: r.id });
    if (e) setRows(rs => rs && rs.map(x => (x.id === r.id ? { ...x, bookmarked: r.bookmarked } : x)));
  };
  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <h1>Cases</h1>
      <p className="muted">Learn clinical reasoning from educational cases. The patients are fictional and the cases do not replace clinical judgment.</p>
      {error && <div className="empty"><div className="error" role="alert">{error}</div><button className="btn" onClick={load}>Try again</button></div>}
      {!error && rows === null && <p className="muted" aria-busy="true">Loading cases.</p>}
      {rows && rows.length === 0 && <div className="panel"><h2>No cases yet</h2><p style={{ marginTop: 8 }}>Cases will appear here once they are added.</p></div>}
      {rows && rows.length > 0 && (<>
        <div className="range-row" role="group" aria-label="Specialty">{cats.map(c => <button key={c} className={c === cat ? 'btn btn--amber' : 'btn'} style={{ minHeight: 40, padding: '0 14px', fontSize: 14 }} aria-pressed={c === cat} onClick={() => setCat(c)}>{c}</button>)}</div>
        <div className="grid2">
          <div className="field"><label htmlFor="cl">Level</label><select id="cl" value={level} onChange={e => setLevel(e.target.value)}>{LEVELS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="cr">Body region</label><select id="cr" value={region} onChange={e => setRegion(e.target.value)}>{regions.map(r => <option key={r}>{r}</option>)}</select></div>
        </div>
        <div className="field"><label htmlFor="cs">Search by topic</label><input id="cs" value={q} onChange={e => setQ(e.target.value)} placeholder="e.g. radial nerve, chest pain" /></div>
        <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}><input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} /><span>Show saved cases only</span></label>
        <p className="muted" role="status">{shown.length} {shown.length === 1 ? 'case' : 'cases'}</p>
      </>)}
      <div className="list">{shown.map(r => { const Ico = icon(r.category); const src = thumbSrc(r); return (
        <div key={r.id} className="casecard">
          <Link to={`/cases/view?c=${r.slug}`} className="casethumb" aria-hidden tabIndex={-1}>{src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <Ico size={32} aria-hidden />}</Link>
          <div className="stack" style={{ gap: 4, minWidth: 0 }}>
            <div className="row" style={{ alignItems: 'flex-start', gap: 8 }}>
              <Link to={`/cases/view?c=${r.slug}`} style={{ color: 'inherit', textDecoration: 'none', minWidth: 0 }}><strong style={{ fontSize: 17, overflowWrap: 'anywhere' }}>{r.title}</strong></Link>
              <button className="iconbtn" aria-label={r.bookmarked ? 'Remove from saved' : 'Save for later'} aria-pressed={r.bookmarked} onClick={() => toggle(r)} style={r.bookmarked ? { color: 'var(--amber-400)' } : undefined}><Bookmark size={22} fill={r.bookmarked ? 'currentColor' : 'none'} aria-hidden /></button></div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}><span className="chip">{r.category}</span><span className="chip">{cap(r.difficulty)}</span>{r.body_region && <span className="chip">{r.body_region}</span>}{r.review_status !== 'reviewed' && <span className="chip">Unreviewed draft</span>}</div>
            <Link to={`/cases/view?c=${r.slug}`} style={{ color: 'var(--white-72)', textDecoration: 'none' }}>{r.vignette}</Link>
            <span className="muted" style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Clock size={14} aria-hidden />{r.estimated_minutes} min</span><span>{r.questions} questions</span>
              {r.has_images && <span>Images or diagram</span>}
              {r.completed ? <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Check size={14} aria-hidden />Completed · best {r.best_score} of {r.questions}</span> : <span>Not started</span>}</span>
          </div>
        </div>); })}</div>
    </div>);
}
