import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import Markdown from '../components/Markdown';

interface Material { id: string; title: string; kind: string; body_md: string | null; review_status: string; image_url: string | null; image_attribution: string | null }
interface Slide { id: string; title: string; description: string | null; file_name: string; size_bytes: number; path: string; topic: string | null }
const contentUrl = (path: string) => supabase!.storage.from('content').getPublicUrl(path).data.publicUrl;
interface Topic { id: string; name: string; learning_materials: Material[] }
const KIND: Record<string, string> = { summary: 'Summary', definitions: 'Definitions', key_facts: 'Key facts', clinical_application: 'Clinical application', diagram: 'Diagram' };

export default function Study() {
  const sp = useSearchParams()[0]; const subjectId = sp.get('s'); const tParam = sp.get('t');
  const [saved, setSaved] = useState<Set<string>>(new Set()); const [saveNote, setSaveNote] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null); const [fcNote, setFcNote] = useState<Record<string, string>>({});
  const [slides, setSlides] = useState<Slide[]>([]); const [slidesNote, setSlidesNote] = useState<string | null>(null);
  useEffect(() => {
    if (!subjectId) return;
    supabase!.rpc('list_lecture_files', { p_subject: subjectId }).then(({ data, error: e }) => { if (e) setSlidesNote(e.message); else setSlides((data ?? []) as Slide[]); });
  }, [subjectId]);
  const makeCards = async (id: string) => {
    const { data, error: e } = await supabase!.rpc('fc_add_topic', { p_topic: id, p_n: 10 });
    setFcNote(n => ({ ...n, [id]: e ? (e.message.includes('account') ? 'Create an account to use flashcards.' : 'Could not add cards. Try again.') : Number(data) > 0 ? `${data} cards added to your deck.` : 'You already have every card from this topic.' }));
  };
  useEffect(() => { supabase!.rpc('my_saved_topics').then(({ data }) => setSaved(new Set(((data ?? []) as { topic_id: string }[]).map(r => r.topic_id)))); }, []);
  const toggleSave = async (id: string) => {
    setSaveNote(null);
    const { data, error: e } = await supabase!.rpc('toggle_saved_topic', { p_topic: id });
    if (e) { setSaveNote(e.message.includes('account') ? 'Create an account to save topics.' : 'Could not save. Try again.'); return; }
    setSaved(s => { const n = new Set(s); if (data === true) n.add(id); else n.delete(id); return n; });
  };
  const openSlide = async (path: string) => {
    const w = window.open('', '_blank'); // opened first so phones do not block it
    const { data, error: e } = await supabase!.storage.from('slides').createSignedUrl(path, 3600);
    if (e || !data?.signedUrl) { w?.close(); setSlidesNote('The file could not be opened. Please try again.'); return; }
    if (w) w.location.href = data.signedUrl; else window.location.assign(data.signedUrl);
  };

  useEffect(() => {
    if (!subjectId) return;
    supabase!.from('subjects').select('name').eq('id', subjectId).maybeSingle().then(({ data }) => setName(data?.name ?? null));
    supabase!.from('topics').select('id,name,learning_materials(id,title,kind,body_md,review_status,image_url,image_attribution)').eq('subject_id', subjectId).order('sort_order').order('name')
      .then(({ data, error: e }) => { if (e) setError('Study notes could not be loaded.'); else setTopics(((data ?? []) as unknown as Topic[]).filter(t => t.learning_materials.length > 0)); });
  }, [subjectId]);

  useEffect(() => { if (tParam && topics) document.getElementById(`topic-${tParam}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [tParam, topics]);
  if (!subjectId) return <div className="empty"><h1>Choose a subject</h1><Link to="/learn" className="btn">Go to Learn</Link></div>;
  return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}>
      <h1>{name ?? 'Study'}</h1>
      <Link to={`/quiz?s=${subjectId}`} className="btn btn--amber" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Practice quiz</Link>
      {(slides.length > 0 || slidesNote) && (
        <section className="stack" style={{ gap: 8 }}><h2>Lecture slides</h2>
          {slidesNote && <p className="muted">{slidesNote}{slidesNote.includes('Create an account') && <> <Link to="/settings" style={{ color: 'var(--gold, var(--amber-400))' }}>Create an account</Link></>}</p>}
          <div className="list">{slides.map(s => (
            <div key={s.id} className="row" style={{ padding: '12px 0' }}>
              <div style={{ minWidth: 0 }}><strong style={{ overflowWrap: 'anywhere' }}>{s.title}</strong>
                <p className="muted">{s.topic ? `${s.topic} · ` : ''}{s.file_name} · {(s.size_bytes / 1048576).toFixed(1)} MB</p></div>
              <button className="btn" style={{ minHeight: 44, padding: '0 18px' }} onClick={() => openSlide(s.path)}>Open</button></div>))}</div></section>)}
      {error && <div className="error" role="alert">{error}</div>}
      {!error && topics === null && <p className="muted" aria-busy="true">Loading notes.</p>}
      {topics && topics.length === 0 && <div className="panel"><h2>No study notes yet</h2><p style={{ marginTop: 8 }}>Notes for this subject have not been added. You can still practise with the quiz.</p></div>}
      {topics && topics.map(t => (
        <section key={t.id} id={`topic-${t.id}`}><div className="row"><h2>{t.name}</h2><span className="row" style={{ gap: 14, flex: 'none' }}><button className="linklike" style={{ whiteSpace: 'nowrap' }} onClick={() => void makeCards(t.id)}>Make flashcards</button><Link to={`/quiz?s=${subjectId}&t=${t.id}`} className="linklike" style={{ whiteSpace: 'nowrap' }}>Quiz this topic</Link></span></div>
          <p style={{ marginTop: 4 }}><button className="linklike" aria-pressed={saved.has(t.id)} onClick={() => void toggleSave(t.id)}>{saved.has(t.id) ? 'Saved. Tap to remove' : 'Save topic'}</button></p>
          {saveNote && <p className="muted" role="status">{saveNote} <Link to="/settings" style={{ color: 'var(--gold, var(--amber-400))' }}>Settings</Link></p>}
          {fcNote[t.id] && <p className="muted" role="status" style={{ marginTop: 4 }}>{fcNote[t.id]} <Link to="/flashcards" style={{ color: 'var(--gold, var(--amber-400))' }}>Open flashcards</Link></p>}
          <div className="list" style={{ marginTop: 8 }}>{t.learning_materials.map(m => (
            <div key={m.id}>
              <button style={{ width: '100%', padding: '14px 0' }} aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? null : m.id)}>
                <span style={{ flex: 1 }}><strong>{m.title}</strong>
                  <span className="muted" style={{ display: 'block' }}>{KIND[m.kind] ?? m.kind}{m.review_status !== 'reviewed' ? ' · unreviewed' : ''}</span></span>
                <span aria-hidden>{open === m.id ? '−' : '+'}</span></button>
              {open === m.id && (
                <div className="stack" style={{ paddingBottom: 16, gap: 12 }}>
                  {m.image_url && <figure style={{ margin: 0 }}><img src={contentUrl(m.image_url)} alt={`Diagram for ${m.title}`} loading="lazy" style={{ width: '100%', borderRadius: 12, background: '#fff' }} />
                    {m.image_attribution && <figcaption className="muted" style={{ marginTop: 6 }}>{m.image_attribution}</figcaption>}</figure>}
                  {m.body_md && <Markdown text={m.body_md} />}
                </div>)}
            </div>))}</div></section>))}
    </div>);
}
