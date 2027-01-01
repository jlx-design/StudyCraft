import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import MiniChart from '../components/MiniChart';
import AnalyticsDashboard from './AnalyticsDashboard';
import { parseQuestions } from '../lib/importParser';
import { shrinkImage } from '../lib/image';

interface Overview { total_users: number; guests: number; registered: number; new_7d: number; new_30d: number;
  active_1d: number; active_7d: number; active_30d: number; quizzes_completed_total: number; quizzes_completed_7d: number;
  avg_accuracy: number | null; ai_requests_today: number; ai_requests_7d: number; ai_tokens_in_7d: number; ai_tokens_out_7d: number;
  top_subjects: { name: string; sessions: number }[] }
interface Day { day: string; new_users: number; active_users: number; quizzes: number; ai_requests: number }

const fmt = (n: number | null | undefined) => (n == null ? 'No data yet' : n.toLocaleString());
const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="panel" style={{ padding: 16 }}><p className="muted">{label}</p>
    <strong style={{ fontFamily: 'var(--font-display)', fontSize: 24 }}>{value}</strong></div>);

export default function Admin() {
  const [o, setO] = useState<Overview | null>(null); const [days, setDays] = useState<Day[] | null>(null); const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null); setO(null); setDays(null);
    const [a, b] = await Promise.all([supabase!.rpc('admin_overview'), supabase!.rpc('admin_daily_series', { p_days: 30 })]);
    if (a.error || b.error) { setError('Admin data could not be loaded. You may not have admin access.'); return; }
    setO(a.data as Overview); setDays(b.data as Day[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  if (error) return <div className="empty"><div className="error" role="alert">{error}</div><button className="btn" onClick={load}>Try again</button></div>;
  if (!o || !days) return <p className="muted" aria-busy="true">Loading admin data.</p>;
  const labels = days.map(d => d.day.slice(5));
  return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}>
      <div className="row"><h1>Admin</h1><Link to="/" className="btn btn--ghost" style={{ minHeight: 44, display: 'grid', placeItems: 'center', textDecoration: 'none' }}>Student app</Link></div>
      <p className="muted">Counts only. No emails, answers or private content are shown here. Days use UTC.</p>
      <AnalyticsDashboard />
      <div><h2>Top subjects</h2>{o.top_subjects.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>No quizzes taken yet.</p> :
        <div className="list">{o.top_subjects.map(s => <div key={s.name} className="row"><span>{s.name}</span><strong>{s.sessions}</strong></div>)}</div>}</div>
      <Link to="/admin/programmes" className="panel" style={{ color: 'inherit', textDecoration: 'none' }}><strong style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>Programmes</strong><p className="muted" style={{ marginTop: 4 }}>Add programmes and choose which subjects belong to each</p></Link>
      <Link to="/admin/extra" className="panel" style={{ color: 'inherit', textDecoration: 'none' }}><strong style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>Extra courses</strong><p className="muted" style={{ marginTop: 4 }}>Add free outside courses with certificates (coding, AI, health)</p></Link>
      <ManageSubjects />
      <ImportQuestions />
      <AddMaterial />
      <UploadSlides />
      <AddCase />
      <CaseImages />
      <PostToFeed />
      <RefreshNews />
      <FlaggedPosts />
      <ReportedMessages />
      <QuestionBank />
      <FeedStatus />
      <h2>AI usage</h2>
      <div className="grid2"><Stat label="Requests today" value={fmt(o.ai_requests_today)} /><Stat label="Requests in 7 days" value={fmt(o.ai_requests_7d)} />
        <Stat label="Tokens in, 7 days" value={fmt(o.ai_tokens_in_7d)} /><Stat label="Tokens out, 7 days" value={fmt(o.ai_tokens_out_7d)} /></div>
      <MiniChart title="AI requests, last 30 days" labels={labels} series={[{ name: 'Requests', color: 'var(--gold, var(--amber-400))', values: days.map(d => d.ai_requests) }]} />
    </div>);
}

function QuestionBank() {
  const [rows, setRows] = useState<{ name: string; total: number; reviewed: number; unreviewed: number }[] | null>(null);
  useEffect(() => { supabase!.rpc('admin_question_stats').then(({ data }) => setRows((data ?? []) as { name: string; total: number; reviewed: number; unreviewed: number }[])); }, []);
  if (!rows) return <p className="muted" aria-busy="true">Loading question bank.</p>;
  return (
    <section><h2>Question bank</h2>
      <p className="muted" style={{ marginTop: 8 }}>Target is about 100 per subject. Unreviewed drafts are labelled for students and cannot be used in Ranked races until reviewed.</p>
      <div className="list" style={{ marginTop: 8 }}>{rows.map(r => (
        <div key={r.name} className="row" style={{ padding: '12px 0' }}><span>{r.name}</span>
          <span className="muted">{r.total} total · {r.reviewed} reviewed</span></div>))}</div></section>);
}

interface FeedInfo { last_refresh_at: string | null; items: number; sources: { name: string; enabled: boolean; status: string | null; items: number | null }[] }
function FeedStatus() {
  const [info, setInfo] = useState<FeedInfo | null>(null); const [waiting, setWaiting] = useState<number | null>(null);
  const [busy, setBusy] = useState(false); const [note, setNote] = useState<string | null>(null);
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([supabase!.rpc('admin_feed_status'), supabase!.rpc('admin_waitlist_count', { p_feature: 'medme' })]);
    if (!a.error) setInfo(a.data as FeedInfo); if (!b.error) setWaiting(b.data as number);
  }, []);
  useEffect(() => { load(); }, [load]);
  const refresh = async () => {
    setBusy(true); setNote(null);
    const { data, error } = await supabase!.functions.invoke('health-feed', { body: { force: true } });
    setNote(error ? 'The feed function is not deployed yet or failed. ' + error.message : data?.refreshed ? `Refreshed. ${data.added} new items.` : 'Another refresh was already running.');
    setBusy(false); load();
  };
  return (
    <section className="stack" style={{ gap: 8 }}><h2>Health news feed</h2>
      <p className="muted">{info ? `${info.items} items stored. Last refresh: ${info.last_refresh_at ? new Date(info.last_refresh_at).toLocaleString() : 'never'}.` : 'Loading.'}</p>
      <div className="list">{(info?.sources ?? []).map(s => (
        <div key={s.name} className="row" style={{ padding: '12px 0' }}><span>{s.name}</span><span className="muted">{s.status ?? 'not checked yet'}</span></div>))}</div>
      {note && <p role="status" className="muted">{note}</p>}
      <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={refresh}>{busy ? 'Refreshing' : 'Refresh now'}</button>
      <p className="muted">People waiting for Studify: {waiting ?? 'loading'}</p>
    </section>);
}

interface SubjectOpt { slug: string; name: string }
function useSubjectOptions() {
  const [s, setS] = useState<SubjectOpt[]>([]);
  useEffect(() => { supabase!.rpc('admin_list_subjects').then(({ data }) => setS(((data ?? []) as SubjectOpt[]).map(x => ({ slug: x.slug, name: x.name })))); }, []);
  return s;
}
const PROMPT = (subject: string) => `Write 10 multiple-choice questions for medical and allied-health students on: ${subject}.
Use exactly this format for every question and add no other text:

Q: the question
A) option
B) option
C) option
D) option
Answer: B
Why: a one or two sentence explanation
Difficulty: beginner, intermediate, advanced or expert
Topic: the specific topic name

Rules: four options, one correct answer, wrong options that are plausible and similar in length, never "all of the above", accurate at university curriculum level, no repeated questions.`;

function SubjectSelect({ id, value, onChange, options }: { id: string; value: string; onChange: (v: string) => void; options: SubjectOpt[] }) {
  return (<div className="field"><label htmlFor={id}>Subject</label>
    <select id={id} value={value} onChange={e => onChange(e.target.value)}>{options.map(s => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select></div>);
}

function ImportQuestions() {
  const subjects = useSubjectOptions(); const [slug, setSlug] = useState('anatomy'); const [text, setText] = useState(''); const [reviewed, setReviewed] = useState(false); const [topicName, setTopicName] = useState('');
  const [busy, setBusy] = useState(false); const [result, setResult] = useState<string | null>(null); const [error, setError] = useState<string | null>(null); const [copied, setCopied] = useState(false);
  const parsed = useMemo(() => parseQuestions(text), [text]);
  const name = subjects.find(s => s.slug === slug)?.name ?? slug;
  const copy = async () => { try { await navigator.clipboard.writeText(PROMPT(name)); setCopied(true); } catch { setCopied(false); } };
  const run = async () => {
    setBusy(true); setError(null); setResult(null);
    const items = parsed.items.map(i => ({ stem: i.stem, options: i.options, correct: i.correct, explanation: i.explanation, difficulty: i.difficulty, topic: i.topic }));
    let imported = 0, dups = 0, rej = 0; const msgs: string[] = [];
    for (let k = 0; k < items.length; k += 100) {
      const { data, error: e } = await supabase!.rpc('admin_import_questions', { p_subject_slug: slug, p_items: items.slice(k, k + 100), p_mark_reviewed: reviewed, p_topic_name: topicName || null });
      if (e) { setError(e.message); setBusy(false); return; }
      imported += data.imported; dups += data.duplicates; rej += data.rejected;
      (data.errors ?? []).forEach((x: { item: number; reason: string }) => msgs.push(`Item ${k + x.item}: ${x.reason}.`));
    }
    setBusy(false); setResult(`Added ${imported}. Skipped ${dups} duplicates. Rejected ${rej}. ${msgs.slice(0, 5).join(' ')}`); if (imported > 0) setText('');
  };
  return (
    <section className="stack" style={{ gap: 12 }}><h2>Add questions</h2>
      <p className="muted">Ask any AI to write questions, paste them here, check the preview, then add them to the bank. Plain text or JSON both work.</p>
      <SubjectSelect id="iq-s" value={slug} onChange={setSlug} options={subjects} />
      <div className="field"><label htmlFor="iq-tp">Topic for these questions (optional)</label><input id="iq-tp" value={topicName} onChange={e => setTopicName(e.target.value)} maxLength={120} placeholder="e.g. Upper limb. Leave empty to use General, or add a Topic: line to each question" /></div>
      <button className="btn btn--ghost" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={copy}>{copied ? 'Prompt copied. Paste it into your AI' : 'Copy the prompt for your AI'}</button>
      <div className="field"><label htmlFor="iq-t">Paste the AI's questions</label>
        <textarea id="iq-t" value={text} onChange={e => { setText(e.target.value); setResult(null); }} placeholder={'Q: Which nerve ...?\nA) ...\nB) ...\nC) ...\nD) ...\nAnswer: B\nWhy: ...'} /></div>
      {text.trim() && <div className="panel" role="status"><strong>{parsed.items.length} ready to add{parsed.problems.length ? `, ${parsed.problems.length} with problems` : ''}</strong>
        {parsed.problems.slice(0, 6).map(p => <p key={p} className="muted" style={{ marginTop: 4 }}>{p}</p>)}</div>}
      <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} />
        <span className="muted">I have checked these questions myself and they are correct (otherwise they are labelled as unreviewed drafts)</span></label>
      {error && <div className="error" role="alert">{error}</div>}{result && <p role="status">{result}</p>}
      <button className="btn btn--amber" disabled={busy || parsed.items.length === 0} onClick={run}>{busy ? 'Adding' : `Add ${parsed.items.length || ''} to the question bank`}</button>
    </section>);
}

const KINDS: [string, string][] = [['summary', 'Summary'], ['key_facts', 'Key facts'], ['definitions', 'Definitions'], ['clinical_application', 'Clinical application']];
function AddMaterial() {
  const subjects = useSubjectOptions(); const [slug, setSlug] = useState('anatomy'); const [topic, setTopic] = useState(''); const [title, setTitle] = useState('');
  const [kind, setKind] = useState('summary'); const [body, setBody] = useState(''); const [reviewed, setReviewed] = useState(false);
  const [image, setImage] = useState<File | null>(null); const [credit, setCredit] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setBusy(true); setError(null); setMsg(null);
    let imagePath: string | null = null;
    if (image) {
      try {
        const blob = await shrinkImage(image, 1280); imagePath = `materials/${crypto.randomUUID()}.jpg`;
        const { error: up } = await supabase!.storage.from('content').upload(imagePath, blob, { contentType: 'image/jpeg' });
        if (up) throw new Error('The image upload failed. Please try again.');
      } catch (err) { setBusy(false); setError(err instanceof Error ? err.message : 'The image could not be used.'); return; }
    }
    const { error: e } = await supabase!.rpc('admin_add_material', { p_subject_slug: slug, p_topic_name: topic, p_title: title, p_kind: kind, p_body_md: body, p_reviewed: reviewed, p_image_path: imagePath, p_image_credit: credit || null });
    if (e && imagePath) await supabase!.storage.from('content').remove([imagePath]);
    setBusy(false); if (e) { setError(e.message); return; }
    setMsg('Study note added. Students can see it under Learn.'); setTitle(''); setBody(''); setImage(null); setCredit('');
  };
  return (
    <section className="stack" style={{ gap: 12 }}><h2>Add study notes</h2>
      <p className="muted">Write or paste notes. Use ## for headings, - for bullets and **bold** for key terms.</p>
      <SubjectSelect id="am-s" value={slug} onChange={setSlug} options={subjects} />
      <div className="field"><label htmlFor="am-t">Topic (created if new)</label><input id="am-t" value={topic} onChange={e => setTopic(e.target.value)} maxLength={120} /></div>
      <div className="field"><label htmlFor="am-ti">Title</label><input id="am-ti" value={title} onChange={e => setTitle(e.target.value)} maxLength={160} /></div>
      <div className="field"><label htmlFor="am-k">Type</label><select id="am-k" value={kind} onChange={e => setKind(e.target.value)}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      <div className="field"><label htmlFor="am-b">Notes</label><textarea id="am-b" value={body} onChange={e => setBody(e.target.value)} /></div>
      <div className="field"><label htmlFor="am-i">Diagram or picture (optional)</label>
        <input id="am-i" type="file" accept="image/*" onChange={e => setImage(e.target.files?.[0] ?? null)} />
        <p className="muted">Shrunk automatically. Only upload images you drew or have permission to use.</p></div>
      {image && <div className="field"><label htmlFor="am-c">Image credit (who made it, and the licence)</label><input id="am-c" value={credit} onChange={e => setCredit(e.target.value)} maxLength={200} placeholder="e.g. Own drawing, or Wikimedia Commons, CC BY-SA" /></div>}
      <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}><input type="checkbox" checked={reviewed} onChange={e => setReviewed(e.target.checked)} /><span className="muted">I have checked these notes are correct</span></label>
      {error && <div className="error" role="alert">{error}</div>}{msg && <p role="status">{msg}</p>}
      <button className="btn" disabled={busy || !topic.trim() || !title.trim() || body.trim().length < 20} onClick={run}>{busy ? 'Adding' : 'Add study note'}</button>
    </section>);
}

function PostToFeed() {
  const [title, setTitle] = useState(''); const [body, setBody] = useState(''); const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setBusy(true); setError(null); setMsg(null);
    const { error: e } = await supabase!.rpc('admin_add_feed_post', { p_title: title, p_body: body, p_url: link || null });
    setBusy(false); if (e) { setError(e.message); return; } setMsg('Posted to the health news feed.'); setTitle(''); setBody(''); setLink('');
  };
  return (
    <section className="stack" style={{ gap: 12 }}><h2>Post to the feed</h2>
      <p className="muted">Share a discovery or tip yourself. It appears as a StudyCraft post. Add a link to the original source when there is one.</p>
      <div className="field"><label htmlFor="pf-t">Headline</label><input id="pf-t" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} /></div>
      <div className="field"><label htmlFor="pf-b">Short text (optional)</label><textarea id="pf-b" style={{ minHeight: 90 }} value={body} onChange={e => setBody(e.target.value)} maxLength={600} /></div>
      <div className="field"><label htmlFor="pf-l">Source link (optional)</label><input id="pf-l" value={link} onChange={e => setLink(e.target.value)} inputMode="url" placeholder="https://" /></div>
      {error && <div className="error" role="alert">{error}</div>}{msg && <p role="status">{msg}</p>}
      <button className="btn" disabled={busy || title.trim().length < 3} onClick={run}>{busy ? 'Posting' : 'Post'}</button>
    </section>);
}

interface Report { message_id: string; body: string; reason: string | null; created_at: string; sender: string | null; reporter: string | null }
function ReportedMessages() {
  const [rows, setRows] = useState<Report[] | null>(null);
  const load = useCallback(async () => { const { data } = await supabase!.rpc('admin_message_reports'); setRows((data ?? []) as Report[]); }, []);
  useEffect(() => { load(); }, [load]);
  const del = async (id: string) => { if (window.confirm('Delete this message for everyone?')) { await supabase!.rpc('admin_delete_message', { p_id: id }); load(); } };
  return (
    <section className="stack" style={{ gap: 8 }}><h2>Reported messages</h2>
      <p className="muted">You only see messages that a student reported. Private chats are not visible to you otherwise.</p>
      {rows === null && <p className="muted" aria-busy="true">Loading.</p>}
      {rows && rows.length === 0 && <p className="muted">No reports.</p>}
      <div className="list">{rows?.map(r => (
        <div key={r.message_id + r.created_at} className="stack" style={{ gap: 4, padding: '12px 0' }}>
          <p className="muted">From @{r.sender ?? 'unknown'}, reported by @{r.reporter ?? 'unknown'}</p>
          <p style={{ color: 'inherit' }}>{r.body}</p>
          <button className="btn btn--ghost" style={{ alignSelf: 'flex-start', padding: 0, minHeight: 40 }} onClick={() => del(r.message_id)}>Delete message</button></div>))}</div></section>);
}

interface SubRow { id: string; slug: string; name: string; description: string | null; category: string; is_published: boolean; questions: number; topics: number }
function ManageSubjects() {
  const [rows, setRows] = useState<SubRow[] | null>(null); const [name, setName] = useState(''); const [desc, setDesc] = useState(''); const [cat, setCat] = useState('health');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [error, setError] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null); const [eName, setEName] = useState(''); const [eDesc, setEDesc] = useState('');
  const load = useCallback(async () => { const { data } = await supabase!.rpc('admin_list_subjects'); setRows((data ?? []) as SubRow[]); }, []);
  useEffect(() => { load(); }, [load]);
  const add = async () => {
    setBusy(true); setError(null); setMsg(null);
    const { error: e } = await supabase!.rpc('admin_add_subject', { p_name: name, p_description: desc, p_category: cat });
    setBusy(false); if (e) { setError(e.message); return; } setMsg('Subject added. Students see it under Learn. Reload this page to pick it in the forms below.'); setName(''); setDesc(''); load();
  };
  const toggle = async (r: SubRow) => { await supabase!.rpc('admin_set_subject_published', { p_id: r.id, p_published: !r.is_published }); load(); };
  const save = async (id: string) => {
    const { error: e } = await supabase!.rpc('admin_update_subject', { p_id: id, p_name: eName, p_description: eDesc });
    if (e) { setError(e.message); return; } setEditId(null); load();
  };
  return (
    <section className="stack" style={{ gap: 12 }}><h2>Subjects</h2>
      <p className="muted">Add a subject and it appears in Learn straight away. Hide a subject to take it off the app without deleting anything.</p>
      <div className="list">{rows?.map(r => (
        <div key={r.id} className="stack" style={{ gap: 6, padding: '12px 0' }}>
          {editId === r.id ? (<>
            <div className="field"><label htmlFor={`en-${r.id}`}>Name</label><input id={`en-${r.id}`} value={eName} onChange={e => setEName(e.target.value)} maxLength={60} /></div>
            <div className="field"><label htmlFor={`ed-${r.id}`}>Description</label><input id={`ed-${r.id}`} value={eDesc} onChange={e => setEDesc(e.target.value)} maxLength={200} /></div>
            <div className="row" style={{ justifyContent: 'flex-start', gap: 12 }}><button className="btn btn--amber" style={{ minHeight: 44 }} onClick={() => save(r.id)}>Save</button><button className="btn btn--ghost" style={{ minHeight: 44 }} onClick={() => setEditId(null)}>Cancel</button></div></>)
          : (<>
            <div className="row"><strong>{r.name}</strong><span className="muted">{r.is_published ? 'Visible' : 'Hidden'}</span></div>
            <p className="muted">{r.category === 'general' ? 'General' : 'Health'} · {r.questions} questions · {r.topics} topics</p>
            <div className="row" style={{ justifyContent: 'flex-start', gap: 16 }}>
              <button className="linklike" onClick={() => toggle(r)}>{r.is_published ? 'Hide' : 'Show'}</button>
              <button className="linklike" onClick={() => { setEditId(r.id); setEName(r.name); setEDesc(r.description ?? ''); }}>Edit</button></div></>)}
        </div>))}</div>
      <h2 style={{ fontSize: 18 }}>Add a subject</h2>
      <div className="field"><label htmlFor="ns-n">Name</label><input id="ns-n" value={name} onChange={e => setName(e.target.value)} maxLength={60} /></div>
      <div className="field"><label htmlFor="ns-d">Short description (optional)</label><input id="ns-d" value={desc} onChange={e => setDesc(e.target.value)} maxLength={200} /></div>
      <div className="field"><label htmlFor="ns-c">Group</label><select id="ns-c" value={cat} onChange={e => setCat(e.target.value)}><option value="health">Health sciences (shown in Learn)</option><option value="general">General knowledge</option></select></div>
      {error && <div className="error" role="alert">{error}</div>}{msg && <p role="status">{msg}</p>}
      <button className="btn btn--amber" disabled={busy || name.trim().length < 2} onClick={add}>{busy ? 'Adding' : 'Add subject'}</button>
    </section>);
}

const SLIDE_TYPES: Record<string, string> = {
  pdf: 'application/pdf', ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
interface LecRow { id: string; title: string; file_name: string; size_bytes: number; created_at: string; subject: string }
function UploadSlides() {
  const subjects = useSubjectOptions(); const [slug, setSlug] = useState('anatomy'); const [topic, setTopic] = useState(''); const [title, setTitle] = useState('');
  const [desc, setDesc] = useState(''); const [file, setFile] = useState<File | null>(null); const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [error, setError] = useState<string | null>(null); const [rows, setRows] = useState<LecRow[]>([]);
  const load = useCallback(async () => { const { data } = await supabase!.rpc('admin_list_lecture_files'); setRows((data ?? []) as LecRow[]); }, []);
  useEffect(() => { load(); }, [load]);
  const upload = async () => {
    if (!file) return; setBusy(true); setError(null); setMsg(null);
    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''; const mime = SLIDE_TYPES[ext];
    if (!mime) { setBusy(false); setError('Use a PDF, PowerPoint (.ppt, .pptx) or Word (.doc, .docx) file.'); return; }
    if (file.size > 25 * 1024 * 1024) { setBusy(false); setError('That file is over 25 MB. Compress it or split it.'); return; }
    const path = `lectures/${crypto.randomUUID()}.${ext}`;
    const { error: up } = await supabase!.storage.from('slides').upload(path, file, { contentType: mime });
    if (up) { setBusy(false); setError('The upload failed. Please try again.'); return; }
    const { error: e } = await supabase!.rpc('admin_add_lecture_file', { p_subject_slug: slug, p_topic_name: topic || null, p_title: title, p_description: desc || null, p_path: path, p_name: file.name, p_mime: mime, p_size: file.size, p_permission: ok });
    if (e) { await supabase!.storage.from('slides').remove([path]); setBusy(false); setError(e.message); return; }
    setBusy(false); setMsg('Slides uploaded. Signed-in students can open them under the subject in Learn.'); setTitle(''); setDesc(''); setFile(null); load();
  };
  const del = async (r: LecRow) => {
    if (!window.confirm(`Delete "${r.title}"?`)) return;
    const { data } = await supabase!.rpc('admin_delete_lecture_file', { p_id: r.id });
    if (typeof data === 'string') await supabase!.storage.from('slides').remove([data]); load();
  };
  return (
    <section className="stack" style={{ gap: 12 }}><h2>Lecture slides</h2>
      <p className="muted">PDF, PowerPoint or Word, up to 25 MB. Stored privately: only signed-in students (not guests) can open them.</p>
      <SubjectSelect id="ls-s" value={slug} onChange={setSlug} options={subjects} />
      <div className="field"><label htmlFor="ls-t">Topic (optional, must already exist)</label><input id="ls-t" value={topic} onChange={e => setTopic(e.target.value)} maxLength={120} /></div>
      <div className="field"><label htmlFor="ls-ti">Title</label><input id="ls-ti" value={title} onChange={e => setTitle(e.target.value)} maxLength={160} /></div>
      <div className="field"><label htmlFor="ls-d">Description (optional)</label><input id="ls-d" value={desc} onChange={e => setDesc(e.target.value)} maxLength={300} /></div>
      <div className="field"><label htmlFor="ls-f">File</label><input id="ls-f" type="file" accept=".pdf,.ppt,.pptx,.doc,.docx" onChange={e => setFile(e.target.files?.[0] ?? null)} /></div>
      <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} />
        <span className="muted">I have permission to share these slides with students (for example from the lecturer who owns them)</span></label>
      {error && <div className="error" role="alert">{error}</div>}{msg && <p role="status">{msg}</p>}
      <button className="btn" disabled={busy || !file || !ok || title.trim().length < 2} onClick={upload}>{busy ? 'Uploading' : 'Upload slides'}</button>
      {rows.length > 0 && <div className="list">{rows.map(r => (
        <div key={r.id} className="row" style={{ padding: '10px 0' }}><div><strong>{r.title}</strong><p className="muted">{r.subject} · {r.file_name} · {(r.size_bytes / 1048576).toFixed(1)} MB</p></div>
          <button className="linklike" onClick={() => del(r)}>Delete</button></div>))}</div>}
    </section>);
}

interface Flagged { id: string; body: string; is_hidden: boolean; created_at: string; reports: number; author: string | null }
function FlaggedPosts() {
  const [rows, setRows] = useState<Flagged[] | null>(null);
  const load = useCallback(async () => { const { data } = await supabase!.rpc('admin_flagged_posts'); setRows((data ?? []) as Flagged[]); }, []);
  useEffect(() => { load(); }, [load]);
  const del = async (id: string) => { if (window.confirm('Delete this post for everyone?')) { await supabase!.rpc('admin_delete_feed_item', { p_id: id }); load(); } };
  const restore = async (id: string) => { await supabase!.rpc('admin_hide_feed_item', { p_id: id, p_hidden: false }); load(); };
  return (
    <section className="stack" style={{ gap: 8 }}><h2>Reported student posts</h2>
      <p className="muted">Student posts that were reported. Three different reports hide a post automatically until you decide.</p>
      {rows === null && <p className="muted" aria-busy="true">Loading.</p>}
      {rows && rows.length === 0 && <p className="muted">Nothing reported.</p>}
      <div className="list">{rows?.map(r => (
        <div key={r.id} className="stack" style={{ gap: 4, padding: '12px 0' }}>
          <p className="muted">@{r.author ?? 'unknown'} · {r.reports} {r.reports === 1 ? 'report' : 'reports'} · {r.is_hidden ? 'Hidden' : 'Visible'}</p>
          <p style={{ color: 'inherit' }}>{r.body}</p>
          <div className="row" style={{ justifyContent: 'flex-start', gap: 16 }}>
            {r.is_hidden && <button className="linklike" onClick={() => restore(r.id)}>Restore</button>}<button className="linklike" onClick={() => del(r.id)}>Delete</button></div></div>))}</div></section>);
}

const CASE_TEMPLATE = `Write one educational clinical case as JSON only. Use a fictional patient. Keys:
slug (lowercase-with-hyphens), title, category (e.g. Nerve injuries, Musculoskeletal, Cardiovascular, Neurology, Respiratory medicine, Orthopaedics, Trauma and emergency medicine, Anatomy and clinical examination, Rehabilitation medicine, Clinical pharmacology), difficulty (beginner, intermediate or advanced), body_region, topic, estimated_minutes, vignette (2 sentences), learning_objectives (list), learning_points (list), diagram (optional),
detail: { presentation: { patient{age,sex,occupation,history,complaint}, hpc{onset,mechanism,location,severity,character,aggravating,relieving,associated,pertinent}, history{pmh,medications,surgical,family,social,risk_factors}, examination{general,inspection,palpation,movement,strength,neurological,special_tests,vascular}, investigations[{name,why,findings,image_needed}] }, reasoning: { differentials[{name,why}], diagnosis{primary,structures,pathophysiology,support,distinguishing}, management{immediate[],further_investigations[],treatment[],rehabilitation[],recovery,complications[],red_flags[]}, references[{title,author,source,url,note}] } },
questions: 5 items { kind (diagnosis, anatomy, examination, investigation, management), stem, explanation, options[{body, correct (true for exactly one), explanation for EVERY option}] }.
Only include references you can open and that really support the content. Never invent a reference, DOI or guideline.`;

function AddCase() {
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setError(null); setMsg(null); let obj: unknown;
    try { obj = JSON.parse(text); } catch { setError('That is not valid JSON. Paste the whole case exactly as written by the AI.'); return; }
    setBusy(true); const { data, error: e } = await supabase!.rpc('admin_import_case', { p: obj }); setBusy(false);
    if (e) { setError(e.message); return; } setMsg(`Case added: ${data}. It is labelled as an unreviewed draft until you review it.`); setText('');
  };
  return (
    <section className="stack" style={{ gap: 12 }}><h2>Add a clinical case</h2>
      <p className="muted">Paste a case in the StudyCraft case format. Check every clinical statement and every reference link yourself, or ask a lecturer to, before students rely on it.</p>
      <details><summary className="linklike">Show the prompt to give your AI</summary><pre style={{ whiteSpace: 'pre-wrap', fontSize: 12, marginTop: 8 }}>{CASE_TEMPLATE}</pre></details>
      <div className="field"><label htmlFor="ac-t">Case JSON</label><textarea id="ac-t" style={{ minHeight: 180, fontFamily: 'monospace', fontSize: 12 }} value={text} onChange={e => setText(e.target.value)} /></div>
      {error && <div className="error" role="alert">{error}</div>}{msg && <p role="status">{msg}</p>}
      <button className="btn btn--amber" disabled={busy || text.trim().length < 20} onClick={run}>{busy ? 'Adding' : 'Add case'}</button>
    </section>);
}

function CaseImages() {
  const [cases, setCases] = useState<{ slug: string; title: string }[]>([]); const [slug, setSlug] = useState(''); const [placement, setPlacement] = useState('investigations'); const [kind, setKind] = useState('radiograph');
  const [title, setTitle] = useState(''); const [desc, setDesc] = useState(''); const [reveal, setReveal] = useState(''); const [srcName, setSrcName] = useState(''); const [srcUrl, setSrcUrl] = useState(''); const [lic, setLic] = useState('');
  const [attr, setAttr] = useState(''); const [illus, setIllus] = useState(false); const [file, setFile] = useState<File | null>(null); const [ext, setExt] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<{ id: string; title: string; kind: string; source_name: string; license: string; case_title: string }[]>([]);
  const load = useCallback(async () => { const { data } = await supabase!.rpc('admin_list_case_images'); setRows((data ?? []) as typeof rows); }, []);
  useEffect(() => { load(); supabase!.rpc('get_case_list').then(({ data }) => { const l = (data ?? []) as { slug: string; title: string }[]; setCases(l); if (l[0]) setSlug(l[0].slug); }); }, [load]);
  const ready = slug && title.trim().length >= 3 && srcName.trim().length >= 2 && lic.trim().length >= 2 && (file || ext.startsWith('https://'));
  const add = async () => {
    setBusy(true); setError(null); setMsg(null); let path: string | null = null;
    if (file) {
      try { const blob = await shrinkImage(file, 1280); path = `cases/${crypto.randomUUID()}.jpg`;
        const { error: up } = await supabase!.storage.from('content').upload(path, blob, { contentType: 'image/jpeg' }); if (up) throw new Error('The image upload failed. Please try again.');
      } catch (err) { setBusy(false); setError(err instanceof Error ? err.message : 'The image could not be used.'); return; }
    }
    const { error: e } = await supabase!.rpc('admin_add_case_image', { p_slug: slug, p_placement: placement, p_title: title, p_description: desc || null, p_reveal: reveal || null, p_kind: kind, p_storage_path: path, p_external_url: file ? null : ext,
      p_source_name: srcName, p_source_url: srcUrl || null, p_license: lic, p_attribution: attr || null, p_is_illustration: illus });
    if (e && path) await supabase!.storage.from('content').remove([path]);
    setBusy(false); if (e) { setError(e.message); return; }
    setMsg('Image added. Students see it with its source and licence.'); setTitle(''); setDesc(''); setReveal(''); setFile(null); setExt(''); load();
  };
  const del = async (id: string, t: string) => { if (!window.confirm(`Remove "${t}"?`)) return; const { data } = await supabase!.rpc('admin_delete_case_image', { p_id: id }); if (typeof data === 'string') await supabase!.storage.from('content').remove([data]); load(); };
  return (
    <section className="stack" style={{ gap: 12 }}><h2>Case images</h2>
      <p className="muted">Add real medical images only with permission: your own, public domain, or an open licence such as Wikimedia Commons or PubMed Central open access. Credit the source and licence. No stock photos. Mark drawings as illustrations. If you have no suitable image, leave the placeholder.</p>
      <div className="field"><label htmlFor="ci-c">Case</label><select id="ci-c" value={slug} onChange={e => setSlug(e.target.value)}>{cases.map(c => <option key={c.slug} value={c.slug}>{c.title}</option>)}</select></div>
      <div className="grid2"><div className="field"><label htmlFor="ci-p">Shown in</label><select id="ci-p" value={placement} onChange={e => setPlacement(e.target.value)}><option value="presentation">Presentation</option><option value="examination">Examination</option><option value="investigations">Investigations</option><option value="explanation">After answering (diagrams)</option></select></div>
        <div className="field"><label htmlFor="ci-k">Type</label><select id="ci-k" value={kind} onChange={e => setKind(e.target.value)}>{['radiograph', 'mri', 'ct', 'ultrasound', 'ecg', 'photo', 'illustration', 'diagram'].map(k => <option key={k} value={k}>{k}</option>)}</select></div></div>
      <div className="field"><label htmlFor="ci-t">Title (do not give away the diagnosis)</label><input id="ci-t" value={title} onChange={e => setTitle(e.target.value)} maxLength={160} placeholder="e.g. Right shoulder radiograph, AP view" /></div>
      <div className="field"><label htmlFor="ci-d">Short description (optional)</label><input id="ci-d" value={desc} onChange={e => setDesc(e.target.value)} maxLength={400} /></div>
      <div className="field"><label htmlFor="ci-r">What it shows (revealed after the case)</label><input id="ci-r" value={reveal} onChange={e => setReveal(e.target.value)} maxLength={600} placeholder="e.g. The humeral head lies in front of and below the socket" /></div>
      <div className="field"><label htmlFor="ci-f">Upload the picture</label><input id="ci-f" type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] ?? null)} /></div>
      {!file && <div className="field"><label htmlFor="ci-e">Or link to the picture (https, for example Wikimedia Commons)</label><input id="ci-e" value={ext} onChange={e => setExt(e.target.value)} placeholder="https://" autoCapitalize="none" /></div>}
      <div className="field"><label htmlFor="ci-s">Source name</label><input id="ci-s" value={srcName} onChange={e => setSrcName(e.target.value)} maxLength={160} placeholder="e.g. Wikimedia Commons" /></div>
      <div className="field"><label htmlFor="ci-u">Source page link</label><input id="ci-u" value={srcUrl} onChange={e => setSrcUrl(e.target.value)} placeholder="https://" autoCapitalize="none" /></div>
      <div className="field"><label htmlFor="ci-l">Licence or permission</label><input id="ci-l" value={lic} onChange={e => setLic(e.target.value)} maxLength={160} placeholder="e.g. CC BY-SA 4.0, public domain, or own work" /></div>
      <div className="field"><label htmlFor="ci-a">Author or credit (optional)</label><input id="ci-a" value={attr} onChange={e => setAttr(e.target.value)} /></div>
      <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}><input type="checkbox" checked={illus} onChange={e => setIllus(e.target.checked)} /><span className="muted">This is an illustration or diagram, not a real patient image</span></label>
      {error && <div className="error" role="alert">{error}</div>}{msg && <p role="status">{msg}</p>}
      <button className="btn btn--amber" disabled={busy || !ready} onClick={add}>{busy ? 'Adding' : 'Add image'}</button>
      {rows.length > 0 && <div className="list">{rows.map(r => (<div key={r.id} className="row" style={{ padding: '10px 0' }}><div><strong>{r.title}</strong><p className="muted">{r.case_title} · {r.kind} · {r.source_name} · {r.license}</p></div><button className="linklike" onClick={() => del(r.id, r.title)}>Remove</button></div>))}</div>}
    </section>);
}

function RefreshNews() {
  const [busy, setBusy] = useState(false); const [res, setRes] = useState<{ name: string; status: string }[] | null>(null); const [msg, setMsg] = useState<string | null>(null);
  const run = async () => {
    setBusy(true); setMsg(null); setRes(null);
    const { data, error } = await supabase!.functions.invoke('health-feed', { body: { force: true } }); setBusy(false);
    if (error || !data) { setMsg('The refresh could not be started.'); return; }
    if (!data.refreshed) { setMsg('Another refresh was already running. Try again in a minute.'); return; }
    setRes(data.sources); setMsg(`${data.added} new headlines added.`);
  };
  return (
    <section className="stack" style={{ gap: 8 }}><h2>Refresh the news now</h2>
      <p className="muted">The news refreshes by itself every 3 hours from the official sources. Use this to fetch the latest straight away.</p>
      <button className="btn" disabled={busy} onClick={run}>{busy ? 'Checking all sources' : 'Refresh now'}</button>
      {msg && <p role="status">{msg}</p>}
      {res && <div className="list">{res.map(r => <div key={r.name} className="row" style={{ padding: '8px 0' }}><span>{r.name}</span><span className="muted">{r.status}</span></div>)}</div>}
    </section>);
}
