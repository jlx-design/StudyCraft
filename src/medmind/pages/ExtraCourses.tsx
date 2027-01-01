import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { supabase } from '../lib/supabase';
import CourseIcon from '../components/CourseIcon';

export interface Extra { id: string; title: string; provider: string; url: string; category: string; description: string; certificate: string; duration: string; verified_on: string | null; status: string | null; certificate_url: string | null }
export const CATEGORY: Record<string, string> = { coding: 'Coding', ai: 'AI literacy', data: 'Data', health: 'Health', other: 'Other' };
export const CERT: Record<string, string> = { free: 'Free certificate', some: 'Certificate on some courses', check: 'Check certificate rules on the site' };

function Card({ c, isGuest, onChanged }: { c: Extra; isGuest: boolean; onChanged: () => Promise<void> }) {
  const [url, setUrl] = useState(c.certificate_url ?? ''); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null);
  const set = async (status: string | null) => {
    setBusy(true); setMsg(null);
    const { error } = await supabase!.rpc('set_extra_course_status', { p_course: c.id, p_status: status, p_cert_url: status === 'completed' ? url : null });
    setBusy(false);
    if (error) { setMsg(error.message.includes('https') ? 'The certificate link must start with https://' : 'Could not save. Please try again.'); return; }
    await onChanged();
  };
  return (
    <section className="panel stack" style={{ gap: 10 }}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <CourseIcon title={c.title} provider={c.provider} category={c.category} />
        <div style={{ minWidth: 0 }}><span className="muted" style={{ fontSize: 12, letterSpacing: '.06em' }}>{CATEGORY[c.category]?.toUpperCase()} · {c.provider}</span>
          <h2 style={{ fontSize: 18, marginTop: 2 }}>{c.title}</h2></div></div>
      <p>{c.description}</p>
      <p className="muted" style={{ fontSize: 13 }}><strong style={{ color: 'inherit' }}>{CERT[c.certificate]}</strong>{c.duration ? ` · ${c.duration}` : ''}{c.verified_on ? ` · checked ${new Date(c.verified_on).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</p>
      <a href={c.url} target="_blank" rel="noopener noreferrer" className="btn btn--amber" style={{ textDecoration: 'none', display: 'inline-flex', gap: 8, alignItems: 'center', justifyContent: 'center' }}>Open course <ExternalLink size={16} aria-hidden /></a>
      {isGuest ? <p className="muted" style={{ fontSize: 13 }}><Link to="/settings" style={{ color: 'var(--gold, var(--amber-400))' }}>Create an account</Link> to track your progress.</p> : (
        <div className="stack" style={{ gap: 8 }}>
          <div className="seg" role="radiogroup" aria-label={`Progress in ${c.title}`}>
            <button role="radio" aria-checked={!c.status} disabled={busy} onClick={() => set(null)}>Not started</button>
            <button role="radio" aria-checked={c.status === 'started'} disabled={busy} onClick={() => set('started')}>Started</button>
            <button role="radio" aria-checked={c.status === 'completed'} disabled={busy} onClick={() => set('completed')}>Completed</button></div>
          {c.status === 'completed' && (
            <div className="stack" style={{ gap: 6 }}>
              <div className="field"><label htmlFor={`cu${c.id}`}>Link to your certificate (optional, only you can see it)</label>
                <input id={`cu${c.id}`} inputMode="url" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://" maxLength={500} /></div>
              <div className="row" style={{ justifyContent: 'flex-start', gap: 12 }}>
                <button className="btn" style={{ minHeight: 40, padding: '0 16px' }} disabled={busy} onClick={() => set('completed')}>Save link</button>
                {c.certificate_url && <a href={c.certificate_url} target="_blank" rel="noopener noreferrer nofollow" className="linklike">View my certificate</a>}</div></div>)}
          {msg && <p className="error" role="alert">{msg}</p>}
        </div>)}
    </section>);
}

export default function ExtraCourses({ isGuest }: { isGuest: boolean }) {
  const [rows, setRows] = useState<Extra[] | null>(null); const [error, setError] = useState<string | null>(null); const [cat, setCat] = useState('all');
  const load = useCallback(async () => {
    const { data, error: e } = await supabase!.rpc('get_extra_courses');
    if (e) { setError('Courses could not be loaded.'); setRows([]); return; }
    setRows((data ?? []) as Extra[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const cats = ['all', ...Array.from(new Set((rows ?? []).map(r => r.category)))];
  const shown = (rows ?? []).filter(r => cat === 'all' || r.category === cat);
  const done = (rows ?? []).filter(r => r.status === 'completed').length;
  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <Link to="/learn" className="muted" style={{ color: 'inherit' }}>Back to My Learning</Link>
      <h1>Extra courses</h1>
      <p className="muted">Free courses from other websites to build skills beyond your programme. They open in a new tab, and any certificate is issued by that website, not by StudyCraft. Rules can change, so read each course page before you start.</p>
      {rows && rows.length > 0 && !isGuest && <p><strong>{done}</strong> of {rows.length} completed</p>}
      <div className="row" style={{ justifyContent: 'flex-start', gap: 8, flexWrap: 'wrap' }} role="group" aria-label="Filter by topic">
        {cats.map(k => <button key={k} className={cat === k ? 'btn btn--amber' : 'btn'} style={{ minHeight: 38, padding: '0 14px', fontSize: 14 }} aria-pressed={cat === k} onClick={() => setCat(k)}>{k === 'all' ? 'All' : CATEGORY[k]}</button>)}</div>
      {error && <div className="error" role="alert">{error}</div>}
      {rows === null && <p className="muted" aria-busy="true">Loading.</p>}
      {rows && rows.length === 0 && !error && <div className="panel"><p>No extra courses have been added yet.</p></div>}
      {shown.map(c => <Card key={c.id} c={c} isGuest={isGuest} onChanged={load} />)}
    </div>);
}
