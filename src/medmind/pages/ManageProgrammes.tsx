import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

interface Prog { id: string; slug: string; name: string; is_published: boolean; subject_ids: string[] }
interface Subj { id: string; name: string; category: string }

function Card({ p, subjects, onChanged, onError }: { p: Prog; subjects: Subj[]; onChanged: () => Promise<void>; onError: (m: string | null) => void }) {
  const [open, setOpen] = useState(false); const [sel, setSel] = useState<Set<string>>(new Set(p.subject_ids)); const [name, setName] = useState(p.name); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null);
  const [ns, setNs] = useState(''); const [nd, setNd] = useState(''); const [nc, setNc] = useState('health');
  useEffect(() => { setSel(new Set(p.subject_ids)); setName(p.name); }, [p]);
  const toggle = (id: string) => setSel(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const run = async (fn: () => PromiseLike<{ error: { message: string } | null }>, done: string) => {
    setBusy(true); setMsg(null); onError(null); const { error } = await fn(); setBusy(false);
    if (error) { onError(error.message); return; } setMsg(done); await onChanged();
  };
  const saveSubjects = () => run(() => supabase!.rpc('admin_set_programme_subjects', { p_programme_id: p.id, p_subject_ids: Array.from(sel) }), 'Subjects saved.');
  const saveName = () => run(() => supabase!.rpc('admin_update_programme', { p_id: p.id, p_name: name.trim(), p_published: p.is_published }), 'Name saved.');
  const publish = () => run(() => supabase!.rpc('admin_update_programme', { p_id: p.id, p_name: p.name, p_published: !p.is_published }), p.is_published ? 'Hidden from students.' : 'Now visible to students.');
  const addSubject = (e: FormEvent) => { e.preventDefault(); void run(async () => { const r = await supabase!.rpc('admin_add_subject_to_programme', { p_name: ns.trim(), p_description: nd.trim(), p_category: nc, p_programme_id: p.id }); if (!r.error) { setNs(''); setNd(''); } return r; }, 'Subject created and added.'); };
  return (
    <section className="panel stack" style={{ gap: 10 }}>
      <div className="row"><div><strong style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>{p.name}</strong>
        <p className="muted">{p.subject_ids.length} subjects · {p.is_published ? 'Visible to students' : 'Hidden from students'}</p></div>
        <button className="btn btn--ghost" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => setOpen(o => !o)} aria-expanded={open}>{open ? 'Close' : 'Edit'}</button></div>
      {open && <div className="stack" style={{ gap: 12 }}>
        <div className="field"><label htmlFor={`pn${p.id}`}>Programme name</label><input id={`pn${p.id}`} value={name} onChange={e => setName(e.target.value)} maxLength={80} /></div>
        <div className="row" style={{ justifyContent: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" disabled={busy || !name.trim() || name.trim() === p.name} onClick={saveName}>Save name</button>
          <button className="btn btn--ghost" disabled={busy} onClick={publish}>{p.is_published ? 'Hide from students' : 'Show to students'}</button></div>
        <h3 style={{ fontSize: 16 }}>Subjects in this programme</h3>
        <div className="stack" style={{ gap: 6 }}>{subjects.map(s => (
          <label key={s.id} className="row" style={{ justifyContent: 'flex-start', gap: 10 }}><input type="checkbox" checked={sel.has(s.id)} onChange={() => toggle(s.id)} /><span>{s.name}</span></label>))}</div>
        <button className="btn btn--amber" disabled={busy} onClick={saveSubjects}>{busy ? 'Saving' : `Save subjects (${sel.size} ticked)`}</button>
        <form className="stack" style={{ gap: 8, borderTop: '1px solid var(--white-12, rgba(255,255,255,.12))', paddingTop: 12 }} onSubmit={addSubject}>
          <h3 style={{ fontSize: 16 }}>Create a new subject here</h3>
          <div className="field"><label htmlFor={`ns${p.id}`}>Subject name</label><input id={`ns${p.id}`} value={ns} onChange={e => setNs(e.target.value)} maxLength={80} /></div>
          <div className="field"><label htmlFor={`nd${p.id}`}>Short description (optional)</label><input id={`nd${p.id}`} value={nd} onChange={e => setNd(e.target.value)} maxLength={200} /></div>
          <div className="field"><label htmlFor={`nc${p.id}`}>Type</label><select id={`nc${p.id}`} value={nc} onChange={e => setNc(e.target.value)}><option value="health">Health or science course</option><option value="general">General</option></select></div>
          <button className="btn" disabled={busy || !ns.trim()}>Create and add</button></form>
        {msg && <p role="status" className="muted">{msg}</p>}
      </div>}
    </section>);
}

export default function ManageProgrammes() {
  const [progs, setProgs] = useState<Prog[] | null>(null); const [subjects, setSubjects] = useState<Subj[]>([]); const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([supabase!.rpc('admin_list_programmes'), supabase!.from('subjects').select('id,name,category').order('name')]);
    if (a.error) { setError('Programmes could not be loaded. You may not have admin access.'); setProgs([]); return; }
    setProgs((a.data ?? []) as Prog[]); setSubjects((b.data ?? []) as Subj[]);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const add = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    const { error: err } = await supabase!.rpc('admin_add_programme', { p_name: name.trim() }); setBusy(false);
    if (err) { setError(err.message); return; } setName(''); await load();
  };
  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <Link to="/admin" className="muted" style={{ color: 'inherit' }}>Back to admin</Link>
      <h1>Programmes</h1>
      <p className="muted">Students choose a programme and then see only its subjects. Subjects that belong to no programme are shown to everyone. A new programme stays hidden until you show it.</p>
      {error && <div className="error" role="alert">{error}</div>}
      <form className="panel stack" style={{ gap: 10 }} onSubmit={add}>
        <div className="field"><label htmlFor="np">Add a programme</label><input id="np" value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder="e.g. Biological Sciences" /></div>
        <button className="btn btn--amber" disabled={busy || !name.trim()}>{busy ? 'Adding' : 'Add programme'}</button></form>
      {progs === null && <p className="muted" aria-busy="true">Loading.</p>}
      {progs?.map(p => <Card key={p.id} p={p} subjects={subjects} onChanged={load} onError={setError} />)}
    </div>);
}
