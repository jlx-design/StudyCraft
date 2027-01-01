import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark, Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { presentOptions, type DisplayOption } from '../lib/quiz';
import CaseDiagram from '../components/CaseDiagram';

type Obj = Record<string, string | undefined>;
interface Img { id: string; placement: string; title: string; description: string | null; kind: string; storage_path: string | null; external_url: string | null; source_name: string; source_url: string | null; license: string; attribution: string | null; is_illustration: boolean }
interface Inv { name: string; why: string; findings?: string; image_needed?: string }
interface Presentation { patient?: Obj; hpc?: Obj; history?: Obj; examination?: Obj; investigations?: Inv[] }
interface Q { id: string; idx: number; stem: string; kind: string | null; options: { id: string; body: string }[] }
interface CaseData { id: string; slug: string; title: string; category: string; difficulty: string; vignette: string; sections: { title: string; body: string }[]; review_status: string; body_region: string | null; topic: string | null;
  estimated_minutes: number; learning_objectives: string[]; presentation: Presentation | null; images: Img[]; bookmarked: boolean; prev_slug: string | null; next_slug: string | null; questions: Q[] }
interface Fb { is_correct: boolean; correct_option_id: string; explanation: string; options: { id: string; explanation: string | null }[] }
interface Reasoning { differentials?: { name: string; why: string }[]; diagnosis?: Obj; management?: { immediate?: string[]; further_investigations?: string[]; treatment?: string[]; rehabilitation?: string[]; recovery?: string; complications?: string[]; red_flags?: string[] };
  references?: { title: string; author?: string; source?: string; url: string; note?: string }[] }
interface Result { score: number; total: number; xp_awarded: number; new_achievements: string[]; learning_points: string[]; diagram: string | null; reasoning: Reasoning | null; reveal: { id: string; reveal_description: string }[]; explanation_images: Img[] }
interface Review { question_id: string; kind: string | null; stem: string; selected: string; correct: string; is_correct: boolean; explanation: string; options: { id: string; body: string; explanation: string | null }[] }

const KIND: Record<string, string> = { diagnosis: 'Diagnosis', anatomy: 'Anatomy', examination: 'Examination', investigation: 'Investigation', management: 'Management' };
const L: Record<string, string> = { age: 'Age', sex: 'Sex', occupation: 'Occupation', history: 'Background', complaint: 'Presenting complaint',
  onset: 'Onset', mechanism: 'Mechanism of injury', location: 'Location', severity: 'Severity', character: 'Character', aggravating: 'Aggravating factors', relieving: 'Relieving factors', associated: 'Associated symptoms', pertinent: 'Relevant positives and negatives',
  pmh: 'Past medical history', medications: 'Medication history', surgical: 'Surgical history', family: 'Family history', social: 'Social history', risk_factors: 'Risk factors',
  general: 'General examination', inspection: 'Inspection', palpation: 'Palpation', movement: 'Range of movement', strength: 'Muscle strength', neurological: 'Neurological examination', special_tests: 'Special tests', vascular: 'Vascular examination',
  primary: 'Most likely diagnosis', structures: 'Structures involved', pathophysiology: 'Pathophysiology', support: 'Why the findings support it', distinguishing: 'What separates it from the others' };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const imgSrc = (i: Img) => i.external_url ?? (i.storage_path ? supabase!.storage.from('content').getPublicUrl(i.storage_path).data.publicUrl : '');

const Acc = ({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) => (<details className="panel acc" open={open}><summary>{title}</summary><div className="acc-body">{children}</div></details>);
const KV = ({ o }: { o?: Obj }) => (o ? <dl className="kv" style={{ margin: 0 }}>{Object.entries(o).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{L[k] ?? cap(k)}</dt><dd>{v}</dd></div>)}</dl> : null);
const Bullets = ({ items }: { items?: string[] }) => (items && items.length ? <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>{items.map(x => <li key={x}>{x}</li>)}</ul> : null);
function Figure({ img, reveal }: { img: Img; reveal?: string }) {
  return (
    <figure className="fig">
      <img src={imgSrc(img)} alt={img.title} loading="lazy" decoding="async" />
      <figcaption style={{ fontSize: 13 }}>
        <strong>{img.title}</strong>{img.is_illustration && <span className="chip" style={{ marginLeft: 8 }}>Illustration, not a real patient image</span>}
        {img.description && <div>{img.description}</div>}{reveal && <div style={{ marginTop: 4 }}>{reveal}</div>}
        <div className="muted">Source: {img.source_url ? <a href={img.source_url} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit' }}>{img.source_name}</a> : img.source_name} · Licence: {img.license}{img.attribution ? ` · ${img.attribution}` : ''}</div>
      </figcaption>
    </figure>);
}

export default function CaseView() {
  const slug = useSearchParams()[0].get('c');
  const [data, setData] = useState<CaseData | null>(null); const [error, setError] = useState<string | null>(null); const [marked, setMarked] = useState(false);
  const [stage, setStage] = useState<'read' | 'q' | 'done'>('read'); const [attempt, setAttempt] = useState(''); const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<string | null>(null); const [fb, setFb] = useState<Fb | null>(null); const [busy, setBusy] = useState(false); const [result, setResult] = useState<Result | null>(null); const [review, setReview] = useState<Review[] | null>(null);

  useEffect(() => {
    if (!slug) return; setData(null); setStage('read'); setResult(null); setReview(null); setError(null);
    supabase!.rpc('get_case', { p_slug: slug }).then(({ data: d, error: e }) => { if (e) setError('This case could not be loaded.'); else { setData(d as CaseData); setMarked((d as CaseData).bookmarked); } });
  }, [slug]);
  const qs = useMemo(() => (data?.questions ?? []).map(q => ({ ...q, options: presentOptions(q.options) as DisplayOption[] })), [data]);

  if (!slug) return <div className="empty"><h1>Choose a case</h1><Link to="/cases" className="btn">Go to Cases</Link></div>;
  if (error && !data) return <div className="empty"><div className="error" role="alert">{error}</div><Link to="/cases" className="btn">Back to Cases</Link></div>;
  if (!data) return <p className="muted" aria-busy="true">Loading case.</p>;

  const bookmark = async () => { setMarked(m => !m); const { error: e } = await supabase!.rpc('toggle_case_bookmark', { p_case: data.id }); if (e) setMarked(m => !m); };
  const start = async () => {
    setBusy(true); setError(null);
    const { data: id, error: e } = await supabase!.rpc('start_case_attempt', { p_case_id: data.id });
    setBusy(false); if (e) { setError('The case could not be started.'); return; }
    setAttempt(id as string); setQi(0); setPicked(null); setFb(null); setResult(null); setReview(null); setStage('q'); window.scrollTo({ top: 0 });
  };
  const submit = async () => {
    if (!picked) return; setBusy(true);
    const { data: r, error: e } = await supabase!.rpc('answer_case_question', { p_attempt: attempt, p_question: qs[qi].id, p_option: picked });
    setBusy(false); if (e) { setError('Your answer could not be saved. Please try again.'); return; } setError(null); setFb(r as Fb);
  };
  const next = async () => {
    if (qi + 1 < qs.length) { setQi(qi + 1); setPicked(null); setFb(null); window.scrollTo({ top: 0 }); return; }
    setBusy(true); const { data: r, error: e } = await supabase!.rpc('complete_case_attempt', { p_attempt: attempt }); setBusy(false);
    if (e) { setError('The case could not be finished. Please try again.'); return; } setError(null); setResult(r as Result); setStage('done'); window.scrollTo({ top: 0 });
  };
  const loadReview = async () => { const { data: r, error: e } = await supabase!.rpc('get_case_review', { p_attempt: attempt }); if (e) setError('The review could not be loaded.'); else setReview(r as Review[]); };

  const pres = data.presentation; const present = data.images.filter(i => i.placement === 'presentation'); const exam = data.images.filter(i => i.placement === 'examination'); const inv = data.images.filter(i => i.placement === 'investigations');
  let slot = 0;
  const nav = (
    <div className="row" style={{ gap: 8 }}>
      {data.prev_slug ? <Link to={`/cases/view?c=${data.prev_slug}`} className="btn btn--ghost" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0 14px' }}><ChevronLeft size={18} aria-hidden />Previous case</Link> : <span />}
      {data.next_slug ? <Link to={`/cases/view?c=${data.next_slug}`} className="btn btn--ghost" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0 14px' }}>Next case<ChevronRight size={18} aria-hidden /></Link> : <span />}
    </div>);
  const head = (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row"><Link to="/cases" className="muted" style={{ color: 'inherit' }}>Back to Cases</Link>
        <button className="iconbtn" aria-pressed={marked} aria-label={marked ? 'Remove from saved' : 'Save for later'} onClick={bookmark} style={marked ? { color: 'var(--gold, var(--amber-400))' } : undefined}><Bookmark size={24} fill={marked ? 'currentColor' : 'none'} aria-hidden /></button></div>
      <h1>{data.title}</h1>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}><span className="chip">{data.category}</span><span className="chip">{cap(data.difficulty)}</span>{data.body_region && <span className="chip">{data.body_region}</span>}
        <span className="chip">{data.estimated_minutes} min</span><span className="chip">{data.questions.length} questions</span>{data.images.length > 0 && <span className="chip">Images</span>}{data.review_status !== 'reviewed' && <span className="chip">Unreviewed draft</span>}</div>
    </div>);

  if (stage === 'read') return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      {head}
      <p className="lede" style={{ color: 'inherit' }}>{data.vignette}</p>
      <p className="muted" style={{ fontSize: 13 }}>Educational simulation. The patient is fictional and this is not a real patient record. It does not replace clinical judgment or local guidelines.</p>
      {data.learning_objectives.length > 0 && <Acc title="Learning objectives" open><Bullets items={data.learning_objectives} /></Acc>}
      {pres ? (<>
        <Acc title="Patient and presentation" open>{present.map(i => <Figure key={i.id} img={i} />)}<KV o={pres.patient} /></Acc>
        <Acc title="History of presenting complaint" open><KV o={pres.hpc} /></Acc>
        <Acc title="Relevant clinical history"><KV o={pres.history} /></Acc>
        <Acc title="Physical examination" open><KV o={pres.examination} />{exam.map(i => <Figure key={i.id} img={i} />)}</Acc>
        <Acc title="Investigations" open>
          {(pres.investigations ?? []).map(v => (
            <div key={v.name} className="stack" style={{ gap: 6 }}>
              <strong>{v.name}</strong><p style={{ margin: 0 }}><span className="muted">Why: </span>{v.why}</p>{v.findings && <p style={{ margin: 0 }}><span className="muted">Findings: </span>{v.findings}</p>}
              {v.image_needed && (() => { const im = inv[slot++]; return im ? <Figure img={im} /> : <div className="ph" role="img" aria-label="Image placeholder">Image not yet added. This case calls for: {v.image_needed}. No unrelated picture is shown.</div>; })()}
            </div>))}
          {slot < inv.length && inv.slice(slot).map(i => <Figure key={i.id} img={i} />)}
        </Acc></>) : data.sections.map(s => <div key={s.title} className="panel"><h2>{s.title}</h2><p style={{ marginTop: 8, color: 'inherit' }}>{s.body}</p></div>)}
      {error && <div className="error" role="alert">{error}</div>}
      <button className="btn btn--amber" disabled={busy} onClick={start}>{busy ? 'Starting' : `Start ${qs.length} questions`}</button>
      {nav}
    </div>);

  if (stage === 'done' && result) { const r = result.reasoning; const reveal = new Map(result.reveal.map(x => [x.id, x.reveal_description])); return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      {head}
      <div className="panel" role="status"><h2>{result.score} of {result.total} correct</h2>{result.xp_awarded > 0 && <p style={{ marginTop: 6 }}><strong>+{result.xp_awarded} XP</strong></p>}
        {result.new_achievements.map(a => <p key={a} style={{ marginTop: 4 }}>New achievement: {a}</p>)}<p className="muted" style={{ marginTop: 6 }}>XP is awarded the first time you complete each case.</p></div>
      {data.images.filter(i => reveal.has(i.id)).length > 0 && <Acc title="What the images showed" open>{data.images.filter(i => reveal.has(i.id)).map(i => <Figure key={i.id} img={i} reveal={reveal.get(i.id)} />)}</Acc>}
      {r?.differentials && <Acc title="Differential diagnosis" open><div className="stack" style={{ gap: 10 }}>{r.differentials.map(d => <div key={d.name}><strong>{d.name}</strong><p style={{ margin: '2px 0 0' }}>{d.why}</p></div>)}</div></Acc>}
      {r?.diagnosis && <Acc title="Most likely diagnosis" open><KV o={r.diagnosis} /></Acc>}
      {(result.diagram || result.explanation_images.length > 0) && <Acc title="Anatomy and diagrams" open>{result.diagram && <CaseDiagram kind={result.diagram} />}{result.explanation_images.map(i => <Figure key={i.id} img={i} />)}</Acc>}
      {r?.management && <Acc title="Management" open>
        {r.management.immediate && <><strong>Immediate management</strong><Bullets items={r.management.immediate} /></>}
        {r.management.further_investigations && <><strong>Further investigations</strong><Bullets items={r.management.further_investigations} /></>}
        {r.management.treatment && <><strong>Medical and surgical treatment</strong><Bullets items={r.management.treatment} /></>}
        {r.management.rehabilitation && <><strong>Physiotherapy and rehabilitation</strong><Bullets items={r.management.rehabilitation} /></>}
        {r.management.recovery && <><strong>Expected recovery</strong><p style={{ margin: 0 }}>{r.management.recovery}</p></>}
        {r.management.complications && <><strong>Complications</strong><Bullets items={r.management.complications} /></>}</Acc>}
      {r?.management?.red_flags && <div className="panel warn stack" style={{ gap: 8 }}><h2 style={{ fontSize: 18 }}>Red flags needing urgent referral</h2><Bullets items={r.management.red_flags} /></div>}
      <Acc title="Key learning points" open><Bullets items={result.learning_points} /></Acc>
      {r?.references && <Acc title="References and further reading"><div className="stack" style={{ gap: 12 }}>{r.references.map(x => (
        <div key={x.url}><a href={x.url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--gold, var(--amber-400))', overflowWrap: 'anywhere' }}>{x.title}</a>
          <div className="muted" style={{ fontSize: 13 }}>{[x.author, x.source].filter(Boolean).join(' · ')}</div>{x.note && <div style={{ fontSize: 13 }}>{x.note}</div>}</div>))}</div></Acc>}
      <p className="muted" style={{ fontSize: 13 }}>This is educational information from a simulated case, not clinical advice. Guidelines differ between organisations and countries, so follow your local protocols and your supervisors.</p>
      {error && <div className="error" role="alert">{error}</div>}
      {!review ? <button className="btn" onClick={loadReview}>Review my answers</button> : (
        <section className="stack" style={{ gap: 10 }}><h2>Your answers</h2>{review.map((q, n) => (
          <details key={q.question_id} className="panel acc" open={!q.is_correct}><summary>{n + 1}. {q.is_correct ? 'Correct' : 'Incorrect'}{q.kind ? ` · ${KIND[q.kind] ?? q.kind}` : ''}</summary>
            <div className="acc-body"><strong>{q.stem}</strong>{q.options.map(o => (<div key={o.id}><span>{o.id === q.correct ? 'Correct answer: ' : o.id === q.selected ? 'Your answer: ' : ''}</span><strong>{o.body}</strong>{o.explanation && <div className="muted">{o.explanation}</div>}</div>))}</div></details>))}</section>)}
      <div className="row"><button className="btn btn--ghost" onClick={start}>Try again</button><button className="btn btn--ghost" onClick={bookmark} aria-pressed={marked}>{marked ? 'Saved' : 'Save for later'}</button></div>
      {nav}
    </div>); }

  const q = qs[qi]; const last = qi + 1 === qs.length;
  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={qs.length} aria-valuenow={qi + (fb ? 1 : 0)} aria-label="Case progress"><i style={{ width: `${((qi + (fb ? 1 : 0)) / qs.length) * 100}%` }} /></div>
      <p className="muted">{data.title} · Question {qi + 1} of {qs.length}{q.kind ? ` · ${KIND[q.kind] ?? q.kind}` : ''}</p>
      <h2 style={{ fontSize: 20, lineHeight: 1.3 }}>{q.stem}</h2>
      <div className="stack" role="radiogroup" aria-label="Answer options" style={{ gap: 10 }}>{q.options.map(o => {
        const right = !!fb && fb.correct_option_id === o.id; const wrong = !!fb && picked === o.id && !right; const why = fb?.options.find(x => x.id === o.id)?.explanation;
        return (<div key={o.id} className="stack" style={{ gap: 6 }}>
          <button role="radio" aria-checked={picked === o.id} disabled={!!fb} className="opt" data-state={right ? 'correct' : wrong ? 'wrong' : undefined} onClick={() => setPicked(o.id)}>
            <span className="lab">{o.label}</span><span>{o.body}</span>{right && <span className="tag"><Check size={16} aria-hidden />Correct answer</span>}{wrong && <span className="tag"><X size={16} aria-hidden />Your answer</span>}</button>
          {fb && why && <p className="muted" style={{ margin: '0 4px', fontSize: 14 }}>{why}</p>}</div>); })}</div>
      {fb && <div className="panel" role="status"><strong>{fb.is_correct ? 'Correct' : 'Not quite'}</strong><p style={{ marginTop: 6 }}>{fb.explanation}</p></div>}
      {error && <div className="error" role="alert">{error}</div>}
      {!fb ? <button className="btn btn--amber" disabled={!picked || busy} onClick={submit}>{busy ? 'Saving' : 'Submit answer'}</button>
           : <button className="btn btn--amber" disabled={busy} onClick={next}>{last ? 'Finish case' : 'Next question'}</button>}
    </div>);
}
