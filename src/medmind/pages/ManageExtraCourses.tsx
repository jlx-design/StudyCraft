import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { CATEGORY, CERT } from './ExtraCourses';

interface Row { id: string; title: string; provider: string; url: string; category: string; description: string; certificate: string; duration: string; is_published: boolean }
const EMPTY = { title: '', provider: '', url: 'https://', category: 'coding', description: '', certificate: 'check', duration: '' };

function CourseForm({ initial, id, published, onDone, onError }: { initial: typeof EMPTY; id: string | null; published: boolean; onDone: () => Promise<void>; onError: (m: string | null) => void }) {
  const [f, setF] = useState(initial); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof EMPTY, v: string) => setF(x => ({ ...x, [k]: v }));
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); onError(null);
    const { error } = await supabase!.rpc('admin_save_extra_course', { p_id: id, p_title: f.title, p_provider: f.provider, p_url: f.url, p_category: f.category, p_description: f.description, p_certificate: f.certificate, p_duration: f.duration, p_published: published });
    setBusy(false);
    if (error) { onError(error.message.includes('check') ? 'Check the title, provider and the link (it must start with https://).' : error.message); return; }
    if (!id) setF(EMPTY);
    await onDone();
  };
  return (
    <form className="stack" style={{ gap: 8 }} onSubmit={save}>
      <div className="field"><label>Course title<input value={f.title} onChange={e => set('title', e.target.value)} maxLength={120} /></label></div>
      <div className="field"><label>Website or provider<input value={f.provider} onChange={e => set('provider', e.target.value)} maxLength={80} /></label></div>
      <div className="field"><label>Link (https://)<input inputMode="url" value={f.url} onChange={e => set('url', e.target.value)} maxLength={500} /></label></div>
      <div className="field"><label>Topic<select value={f.category} onChange={e => set('category', e.target.value)}>{Object.entries(CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></div>
      <div className="field"><label>Certificate<select value={f.certificate} onChange={e => set('certificate', e.target.value)}>{Object.entries(CERT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></div>
      <div className="field"><label>Length (optional)<input value={f.duration} onChange={e => set('duration', e.target.value)} maxLength={60} /></label></div>
      <div className="field"><label>Short description<textarea rows={3} value={f.description} onChange={e => set('description', e.target.value)} maxLength={400} /></label></div>
      <button className="btn btn--amber" disabled={busy || !f.title.trim() || !f.provider.trim() || !f.url.trim()}>{busy ? 'Saving' : id ? 'Save changes' : 'Add course'}</button>
    </form>);
}

export default function ManageExtraCourses() {
  const [rows, setRows] = useState<Row[] | null>(null); const [error, setError] = useState<string | null>(null); const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data, error: e } = await supabase!.rpc('admin_list_extra_courses');
    if (e) { setError('Courses could not be loaded. You may not have admin access.'); setRows([]); return; }
    setRows((data ?? []) as Row[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const toggle = async (r: Row) => {
    setError(null);
    const { error: e } = await supabase!.rpc('admin_save_extra_course', { p_id: r.id, p_title: r.title, p_provider: r.provider, p_url: r.url, p_category: r.category, p_description: r.description, p_certificate: r.certificate, p_duration: r.duration, p_published: !r.is_published });
    if (e) setError(e.message); else await load();
  };
  const remove = async (r: Row) => {
    if (!window.confirm(`Delete "${r.title}"? Students' progress on it is deleted too.`)) return;
    const { error: e } = await supabase!.rpc('admin_delete_extra_course', { p_id: r.id }); if (e) setError(e.message); else await load();
  };
  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <Link to="/admin" className="muted" style={{ color: 'inherit' }}>Back to admin</Link>
      <h1>Extra courses</h1>
      <p className="muted">Free courses from other websites. Only add courses you have opened yourself and checked: is it free, and does it give a certificate? Choose “Check certificate rules on the site” if you are not sure.</p>
      {error && <div className="error" role="alert">{error}</div>}
      <section className="panel stack" style={{ gap: 8 }}><h2 style={{ fontSize: 18 }}>Add a course</h2><CourseForm initial={EMPTY} id={null} published onDone={load} onError={setError} /></section>
      {rows === null && <p className="muted" aria-busy="true">Loading.</p>}
      {rows?.map(r => (
        <section key={r.id} className="panel stack" style={{ gap: 8 }}>
          <div className="row"><div style={{ minWidth: 0 }}><strong>{r.title}</strong><p className="muted">{r.provider} · {CATEGORY[r.category]} · {r.is_published ? 'Visible' : 'Hidden'}</p></div>
            <button className="btn btn--ghost" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id}>{open === r.id ? 'Close' : 'Edit'}</button></div>
          {open === r.id && <>
            <CourseForm initial={{ title: r.title, provider: r.provider, url: r.url, category: r.category, description: r.description, certificate: r.certificate, duration: r.duration }} id={r.id} published={r.is_published} onDone={load} onError={setError} />
            <div className="row" style={{ justifyContent: 'flex-start', gap: 12 }}>
              <button className="btn btn--ghost" onClick={() => void toggle(r)}>{r.is_published ? 'Hide from students' : 'Show to students'}</button>
              <button className="linklike" onClick={() => void remove(r)}>Delete</button></div></>}
        </section>))}
    </div>);
}
