import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ambulance, Baby, Bone, Bookmark, Brain, Bug, Check, ChevronRight, Clock, Droplet, HeartPulse, Pill, Scissors, Search, SlidersHorizontal, Stethoscope, Wind, Zap } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Row { id: string; slug: string; title: string; category: string; difficulty: string; vignette: string; body_region: string | null; topic: string | null; estimated_minutes: number; detailed: boolean;
  has_images: boolean; review_status: string; questions: number; best_score: number | null; completed: boolean; bookmarked: boolean; thumb_url: string | null; thumb_path: string | null }
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const LEVELS: [string, string][] = [['all', 'All levels'], ['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']];
const ICONS: [RegExp, typeof Bone, string][] = [[/nerve/i, Zap, '#7C5CFF'], [/neuro/i, Brain, '#9B51E0'], [/muscul|ortho|rehab/i, Bone, '#C98544'], [/cardio/i, HeartPulse, '#E0486B'], [/resp/i, Wind, '#2B93C9'], [/haemat/i, Droplet, '#C93A3A'],
  [/trauma|emergency/i, Ambulance, '#D9622B'], [/pharmac/i, Pill, '#2F9E6A'], [/surg/i, Scissors, '#3C7A89'], [/obstet|paed/i, Baby, '#D1579B'], [/infect/i, Bug, '#6C9A1F']];
const look = (c: string): [typeof Bone, string] => { const f = ICONS.find(x => x[0].test(c)); return f ? [f[1], f[2]] : [Stethoscope, '#4C7DF0']; };
const thumbSrc = (r: Row) => r.thumb_url ?? (r.thumb_path ? supabase!.storage.from('content').getPublicUrl(r.thumb_path).data.publicUrl : null);

export default function Cases() {
  const [rows, setRows] = useState<Row[] | null>(null); const [error, setError] = useState<string | null>(null);
  const [cat, setCat] = useState('All'); const [level, setLevel] = useState('all'); const [region, setRegion] = useState('All'); const [q, setQ] = useState(''); const [saved, setSaved] = useState(false); const [allCats, setAllCats] = useState(false); const [filters, setFilters] = useState(false);
  const load = () => supabase!.rpc('get_case_list').then(({ data, error: e }) => { if (e) setError('Cases could not be loaded.'); else { setError(null); setRows(data as Row[]); } });
  useEffect(() => { load(); }, []);
  const cats = useMemo(() => { const n = new Map<string, number>(); (rows ?? []).forEach(r => n.set(r.category, (n.get(r.category) ?? 0) + 1)); return ['All', ...[...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0])]; }, [rows]);
  const regions = useMemo(() => ['All', ...Array.from(new Set((rows ?? []).map(r => r.body_region).filter((x): x is string => !!x)))], [rows]);
  const shown = (rows ?? []).filter(r => (cat === 'All' || r.category === cat) && (level === 'all' || r.difficulty === level) && (region === 'All' || r.body_region === region) && (!saved || r.bookmarked)
    && (!q.trim() || `${r.title} ${r.topic ?? ''} ${r.category} ${r.body_region ?? ''} ${r.vignette}`.toLowerCase().includes(q.trim().toLowerCase())));
  const toggle = async (r: Row) => {
    setRows(rs => rs && rs.map(x => (x.id === r.id ? { ...x, bookmarked: !x.bookmarked } : x)));
    const { error: e } = await supabase!.rpc('toggle_case_bookmark', { p_case: r.id });
    if (e) setRows(rs => rs && rs.map(x => (x.id === r.id ? { ...x, bookmarked: r.bookmarked } : x)));
  };
  const active = (level !== 'all' ? 1 : 0) + (region !== 'All' ? 1 : 0);
  const clear = () => { setCat('All'); setLevel('all'); setRegion('All'); setQ(''); setSaved(false); };
  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <div><h1>Cases</h1><p style={{ marginTop: 6 }}>Practise clinical reasoning, one patient at a time.</p>
        <p className="muted" style={{ marginTop: 4, fontSize: 13 }}>The patients are fictional. Cases are for learning and do not replace clinical judgment.</p></div>
      {error && <div className="empty"><div className="error" role="alert">{error}</div><button className="btn" onClick={load}>Try again</button></div>}
      {!error && rows === null && <p className="muted" aria-busy="true">Loading cases.</p>}
      {rows && rows.length === 0 && <div className="panel"><h2>No cases yet</h2><p style={{ marginTop: 8 }}>Cases will appear here once they are added.</p></div>}
      {rows && rows.length > 0 && (<>
        <div className="searchbox"><Search size={20} aria-hidden /><input type="search" value={q} onChange={e => setQ(e.target.value)} aria-label="Search cases" placeholder="Search cases or symptoms" /></div>
        <section><div className="row" style={{ marginBottom: 8 }}><h2 style={{ fontSize: 18 }}>Specialty</h2><button className="linklike" style={{ minHeight: 44, alignSelf: 'center' }} aria-expanded={allCats} onClick={() => setAllCats(o => !o)}>{allCats ? 'Show less' : 'See all'}</button></div>
          <div className={`hscroll${allCats ? ' wrap' : ''}`} role="group" aria-label="Specialty">{cats.map(c => <button key={c} className="pill" aria-pressed={c === cat} onClick={() => setCat(c)}>{c}</button>)}</div></section>
        <div className="row" style={{ justifyContent: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
          <button className="pill" aria-expanded={filters} onClick={() => setFilters(o => !o)}><SlidersHorizontal size={16} aria-hidden />Filters{active > 0 && ` (${active})`}</button>
          <button className="pill" aria-pressed={saved} onClick={() => setSaved(o => !o)}><Bookmark size={16} aria-hidden fill={saved ? 'currentColor' : 'none'} />Saved cases</button></div>
        {filters && <div className="panel grid2" style={{ padding: 16 }}>
          <div className="field"><label htmlFor="cl">Level</label><select id="cl" value={level} onChange={e => setLevel(e.target.value)}>{LEVELS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="field"><label htmlFor="cr">Body region</label><select id="cr" value={region} onChange={e => setRegion(e.target.value)}>{regions.map(r => <option key={r}>{r}</option>)}</select></div></div>}
        <p className="muted" role="status">{shown.length} {shown.length === 1 ? 'case' : 'cases'}</p>
        {shown.length === 0 && <div className="panel stack" style={{ gap: 10 }}><p>{saved ? 'No saved cases match. Tap the bookmark on a case to save it.' : 'No cases match. Try a shorter word or fewer filters.'}</p><button className="btn" style={{ alignSelf: 'flex-start', minHeight: 44 }} onClick={clear}>Show all cases</button></div>}
      </>)}
      <div className="stack" style={{ gap: 12 }}>{shown.map(r => { const [Ico, tint] = look(r.category); const src = thumbSrc(r); const to = `/cases/view?c=${r.slug}`; return (
        <div key={r.id} className="panel caserow">
          <Link to={to} className="casethumb" aria-hidden tabIndex={-1} style={src ? undefined : { background: `linear-gradient(150deg, ${tint}, color-mix(in srgb, ${tint} 55%, #05063F))`, color: '#fff' }}>{src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <Ico size={32} strokeWidth={1.8} aria-hidden />}</Link>
          <Link to={to} className="cardlink" style={{ minWidth: 0 }}>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: 16, lineHeight: 1.25, overflowWrap: 'anywhere' }}>{r.title}</strong>
            <span className="muted" style={{ display: 'block', marginTop: 2 }}>{r.category}</span>
            <span style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 10px', alignItems: 'center', marginTop: 8 }}><span className={`lvl lvl-${r.difficulty}`}>{cap(r.difficulty)}</span>
              <span className="muted" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Clock size={14} aria-hidden />{r.estimated_minutes} min</span>
              {r.completed && <span className="muted" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Check size={14} aria-hidden />Best {r.best_score} of {r.questions}</span>}
              {r.review_status !== 'reviewed' && <span className="chip">Unreviewed draft</span>}</span></Link>
          <div style={{ display: 'grid', justifyItems: 'center', gap: 4 }}>
            <button className="iconbtn" aria-label={r.bookmarked ? `Remove ${r.title} from saved` : `Save ${r.title}`} aria-pressed={r.bookmarked} onClick={() => toggle(r)} style={r.bookmarked ? { color: 'var(--gold)' } : undefined}><Bookmark size={22} fill={r.bookmarked ? 'currentColor' : 'none'} aria-hidden /></button>
            <ChevronRight size={20} aria-hidden style={{ opacity: .5 }} /></div>
        </div>); })}</div>
    </div>);
}
