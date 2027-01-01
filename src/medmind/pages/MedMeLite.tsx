import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactElement } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, Check, Layers, RotateCcw, Search, Target, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { presentOptions, type DisplayOption } from '../lib/quiz';

interface Point { subject: string; topic: string; text: string }
interface TopicHit { subject_id: string; subject: string; topic_id: string; topic: string; matches: number }
interface Pick { id: string; name: string; subject_id: string }
interface LessonItem { id: string; stem: string; options: { id: string; body: string }[]; correct_option_id: string; explanation: string }
interface Weak { subject_id: string; subject: string; topic_id: string | null; topic: string; answered: number; accuracy: number }
interface FcStats { total: number; due: number; streak: number }
type View = { kind: 'learn'; topic: Pick } | null;
const DAY = 864e5;
const MM_CSS = `.mm-tile{display:grid;gap:6px;align-content:start;padding:16px;border-radius:18px}.mm-ico{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:rgba(247,201,72,.16);color:var(--amber-400,#f7c948);margin-bottom:4px}.mm-tile strong{font-family:var(--font-display);font-size:16px}.mm-tile p{margin:0;font-size:13px}.mm-acts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.mm-acts .btn{min-height:44px!important;padding:0 8px!important;width:100%;font-size:14px;text-decoration:none;display:grid;place-items:center;border-radius:12px}`;

function Learn({ topic, onClose }: { topic: Pick; onClose: () => void }) {
  const [items, setItems] = useState<LessonItem[] | null>(null); const [i, setI] = useState(0); const [phase, setPhase] = useState<'teach' | 'check' | 'fb'>('teach'); const [picked, setPicked] = useState<string | null>(null); const [score, setScore] = useState(0); const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setItems(null); setI(0); setPhase('teach'); setPicked(null); setScore(0); setError(null);
    const { data, error: e } = await supabase!.rpc('get_lesson', { p_topic: topic.id, p_n: 6 }); if (e) { setError(e.message); setItems([]); return; } setItems(data as LessonItem[]);
  }, [topic.id]);
  useEffect(() => { void load(); }, [load]);
  const cur = items?.[i]; const opts = useMemo(() => (cur ? (presentOptions(cur.options) as DisplayOption[]) : []), [cur]);
  const finished = items !== null && items.length > 0 && i >= items.length;
  const pick = (id: string) => { if (phase !== 'check' || !cur) return; setPicked(id); if (id === cur.correct_option_id) setScore(s => s + 1); setPhase('fb'); };
  return (
    <section className="stack" style={{ gap: 12 }} aria-label={`Lesson: ${topic.name}`}>
      <div className="row"><h2 style={{ fontSize: 18 }}>Lesson: {topic.name}</h2><button className="linklike" onClick={onClose}>Close</button></div>
      {error && <div className="error" role="alert">{error}</div>}
      {items === null && <p className="muted" aria-busy="true">Preparing your lesson.</p>}
      {items && items.length === 0 && !error && <p className="muted">There are no reviewed lessons for this topic yet.</p>}
      {cur && !finished && (<>
        <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={items!.length} aria-valuenow={i} aria-label="Lesson progress"><i style={{ width: `${(i / items!.length) * 100}%` }} /></div>
        <p className="muted">Step {i + 1} of {items!.length} · read it, then check yourself</p>
        {phase === 'teach' ? (
          <div className="panel stack" style={{ gap: 12 }}><span className="chip" style={{ justifySelf: 'start' }}>Learn</span><p style={{ margin: 0, fontSize: 17, lineHeight: 1.5 }}>{cur.explanation}</p><button className="btn btn--amber" onClick={() => setPhase('check')}>Now check myself</button></div>
        ) : (<>
          <h3 style={{ fontSize: 19, lineHeight: 1.35 }}>{cur.stem}</h3>
          <div className="stack" role="radiogroup" aria-label="Answer options" style={{ gap: 10 }}>{opts.map(o => {
            const right = phase === 'fb' && o.id === cur.correct_option_id; const wrong = phase === 'fb' && picked === o.id && !right;
            return <button key={o.id} role="radio" aria-checked={picked === o.id} disabled={phase === 'fb'} className="opt" data-state={right ? 'correct' : wrong ? 'wrong' : undefined} onClick={() => pick(o.id)}>
              <span className="lab">{o.label}</span><span>{o.body}</span>{right && <span className="tag"><Check size={16} aria-hidden />Correct</span>}{wrong && <span className="tag"><X size={16} aria-hidden />Your answer</span>}</button>; })}</div>
          {phase === 'fb' && <div className="panel" role="status"><strong>{picked === cur.correct_option_id ? 'Correct' : 'Not quite'}</strong><p style={{ marginTop: 6 }}>{cur.explanation}</p><button className="btn btn--amber" style={{ marginTop: 10 }} onClick={() => { setI(n => n + 1); setPhase('teach'); setPicked(null); }}>{i + 1 === items!.length ? 'Finish' : 'Next step'}</button></div>}
        </>)}
      </>)}
      {finished && <div className="panel stack" style={{ gap: 10 }} role="status"><h3>Lesson complete: {score} of {items!.length} right</h3><p>{score === items!.length ? 'Excellent. You have this topic.' : 'Revisit the steps you missed, or try the flashcards. Short, repeated practice works best.'}</p>
        <Link to={`/quiz?s=${topic.subject_id}&t=${topic.id}`} className="btn btn--amber" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Quiz me on this topic</Link>
        <button className="btn btn--ghost" onClick={() => void load()}>Another lesson on this topic</button></div>}
    </section>);
}

function Recall({ points }: { points: Point[] }) {
  const top = points.slice(0, 5); const [text, setText] = useState(''); const [shown, setShown] = useState(false); const [tick, setTick] = useState<Set<number>>(new Set());
  return (
    <details className="panel acc"><summary>Test yourself first: explain it from memory</summary>
      <div className="acc-body">
        <div className="field"><label htmlFor="rc">Write what you remember, in your own words</label><textarea id="rc" style={{ minHeight: 90 }} value={text} onChange={e => setText(e.target.value)} /></div>
        {!shown ? <button className="btn btn--amber" disabled={text.trim().length < 10} onClick={() => setShown(true)}>Check against StudyCraft</button> : (<>
          <p className="muted">Tick each point you covered.</p>
          {top.map((p, i) => <label key={i} className="row" style={{ justifyContent: 'flex-start', gap: 10, alignItems: 'flex-start' }}><input type="checkbox" checked={tick.has(i)} onChange={() => setTick(t => { const n = new Set(t); if (n.has(i)) n.delete(i); else n.add(i); return n; })} /><span>{p.text}</span></label>)}
          <p role="status"><strong>You covered {tick.size} of {top.length} key points.</strong> {tick.size === top.length ? 'Great recall.' : 'Read the ones you missed again, then try once more.'}</p></>)}
      </div></details>);
}

function Plan({ due, weak, onLearn }: { due: number | null; weak: Weak[] | null; onLearn: (p: Pick) => void }) {
  if (due === null && weak === null) return null;
  const w = weak?.[0]; const steps: { key: string; node: ReactElement }[] = [];
  if (due && due > 0) steps.push({ key: 'fc', node: <div className="row" style={{ gap: 10 }}><span>Review {due} due {due === 1 ? 'flashcard' : 'flashcards'}</span><Link to="/flashcards" className="btn btn--amber" style={{ minHeight: 40, padding: '0 16px', textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Start</Link></div> });
  if (w && w.topic_id) steps.push({ key: 'learn', node: <div className="row" style={{ gap: 10 }}><span>Learn <strong>{w.topic}</strong> <span className="muted">({w.accuracy}% so far)</span></span><button className="btn" style={{ minHeight: 40, padding: '0 16px' }} onClick={() => onLearn({ id: w.topic_id!, name: w.topic, subject_id: w.subject_id })}>Learn</button></div> });
  if (w && w.topic_id) steps.push({ key: 'quiz', node: <div className="row" style={{ gap: 10 }}><span>Then quiz yourself on it</span><Link to={`/quiz?s=${w.subject_id}&t=${w.topic_id}`} className="btn btn--ghost" style={{ minHeight: 40, padding: '0 14px', textDecoration: 'none', display: 'grid', placeItems: 'center', border: '1px solid var(--white-12)' }}>Quiz</Link></div> });
  return (
    <section className="panel stack" style={{ gap: 10 }} aria-label="Your study plan for today">
      <h2 style={{ fontSize: 18 }}>Your plan for today</h2>
      {steps.length === 0 ? <p className="muted">Finish a few quizzes and add flashcards, and Studify will plan your day here from your own results.</p>
        : <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 10 }}>{steps.map(s => <li key={s.key}>{s.node}</li>)}</ol>}
      <p className="muted" style={{ fontSize: 12 }}>Built only from your own quiz results and flashcard schedule.</p>
    </section>);
}

export default function MedMeLite() {
  const nav = useNavigate();
  const [q, setQ] = useState(''); const [res, setRes] = useState<{ points: Point[]; topics: TopicHit[] } | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>(null); const [fc, setFc] = useState<FcStats | null>(null); const [weak, setWeak] = useState<Weak[] | null>(null); const [showWeak, setShowWeak] = useState(false);
  const [joined, setJoined] = useState<boolean | null>(null); const [wl, setWl] = useState(false); const [picker, setPicker] = useState(false);
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]); const [sid, setSid] = useState(''); const [topics, setTopics] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    supabase!.rpc('fc_stats').then(({ data }) => { if (data) setFc(data as FcStats); });
    supabase!.from('feature_waitlist').select('feature').eq('feature', 'medme').maybeSingle().then(({ data }) => setJoined(!!data));
    supabase!.from('subjects').select('id,name').eq('category', 'health').order('sort_order').then(({ data }) => { const l = (data ?? []) as { id: string; name: string }[]; setSubjects(l); if (l[0]) setSid(l[0].id); });
    const to = new Date().toISOString().slice(0, 10); const from = new Date(Date.now() - 90 * DAY).toISOString().slice(0, 10);
    supabase!.rpc('my_topic_performance', { p_from: from, p_to: to }).then(({ data, error: e }) => { if (e) return; setWeak(((data ?? []) as Weak[]).filter(w => w.topic_id && w.answered >= 5 && w.accuracy < 70).sort((a, b) => a.accuracy - b.accuracy).slice(0, 6)); });
  }, []);
  useEffect(() => { if (!sid) return; supabase!.rpc('get_quiz_topics', { p_subject: sid }).then(({ data }) => setTopics(((data ?? []) as { id: string; name: string }[]).filter(t => t.name !== 'General'))); }, [sid]);
  const search = async (e: FormEvent) => {
    e.preventDefault(); if (!q.trim()) return; setBusy(true); setError(null); setView(null);
    const { data, error: err } = await supabase!.rpc('medme_lite', { p_query: q }); setBusy(false);
    if (err) { setError('The search could not run. Please try again.'); return; } setRes(data as { points: Point[]; topics: TopicHit[] });
  };
  const toggleWl = async () => { setWl(true); if (joined) await supabase!.from('feature_waitlist').delete().eq('feature', 'medme'); else await supabase!.from('feature_waitlist').insert({ feature: 'medme' }); setJoined(!joined); setWl(false); };
  const pk = (id: string, name: string, subject_id: string): Pick => ({ id, name, subject_id });
  const cardsFor = (t: Pick) => nav(`/flashcards?add=${t.id}`);
  const tile = { textAlign: 'left' as const, cursor: 'pointer', color: 'inherit', border: 0 };
  const due = fc?.due ?? 0;

  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <style>{MM_CSS}</style>
      <h1>Studify</h1>
      <p className="lede" style={{ color: 'inherit' }}>Your personal study tutor. Understand a concept, then lock it into memory.</p>
      <p className="muted" style={{ fontSize: 13 }}>The conversational AI tutor is not switched on yet. These tools use only StudyCraft&apos;s own reviewed material, so nothing you type leaves the app.</p>

      {view?.kind === 'learn' && <Learn topic={view.topic} onClose={() => setView(null)} />}

      {!view && <Plan due={fc ? fc.due : null} weak={weak} onLearn={t => setView({ kind: 'learn', topic: t })} />}

      {!view && <div className="grid2">
        <Link to="/flashcards?mistakes=1" className="panel mm-tile" style={{ ...tile, textDecoration: 'none' }}><span className="mm-ico"><RotateCcw size={20} aria-hidden /></span><strong>Revise my mistakes</strong><p className="muted">Turn wrong answers into flashcards</p></Link>
        <Link to="/flashcards" className="panel mm-tile" style={{ ...tile, textDecoration: 'none' }}><span className="mm-ico"><Layers size={20} aria-hidden /></span><strong>Flashcards{due > 0 ? ` (${due} due)` : ''}</strong><p className="muted">{due > 0 ? 'Spaced repetition' : 'Your decks'}</p></Link>
        <button className="panel mm-tile" style={tile} onClick={() => { setShowWeak(s => !s); setPicker(false); }}><span className="mm-ico"><Target size={20} aria-hidden /></span><strong>Fix my weak spots</strong><p className="muted">Topics under 70%</p></button>
        <button className="panel mm-tile" style={tile} onClick={() => { setPicker(p => !p); setShowWeak(false); }}><span className="mm-ico"><BookOpen size={20} aria-hidden /></span><strong>Learn a topic</strong><p className="muted">Read, then check</p></button>
      </div>}

      {!view && showWeak && <section className="panel stack" style={{ gap: 8 }}><h2 style={{ fontSize: 18 }}>Your weak spots</h2>
        {!weak || weak.length === 0 ? <p className="muted">No weak topics yet. Answer at least 5 questions in a topic and any that need work will show here.</p> : weak.map(w => (
          <div key={`${w.subject_id}${w.topic_id}`} className="stack" style={{ gap: 6, padding: '8px 0' }}><div><strong>{w.topic}</strong><p className="muted">{w.subject} · {w.accuracy}% · {w.answered} answers</p></div>
            <div className="mm-acts">
              <button className="btn btn--amber" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => setView({ kind: 'learn', topic: pk(w.topic_id!, w.topic, w.subject_id) })}>Learn it</button>
              <button className="btn" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => cardsFor(pk(w.topic_id!, w.topic, w.subject_id))}>Flashcards</button>
              <Link to={`/quiz?s=${w.subject_id}&t=${w.topic_id}`} className="btn btn--ghost" style={{ minHeight: 40, padding: '0 14px', textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Quiz</Link></div></div>))}</section>}

      {!view && picker && <section className="panel stack" style={{ gap: 10 }}><h2 style={{ fontSize: 18 }}>Pick a topic</h2>
        <div className="field"><label htmlFor="ms">Subject</label><select id="ms" value={sid} onChange={e => setSid(e.target.value)}>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        {topics.slice(0, 14).map(t => <div key={t.id} className="row" style={{ gap: 8 }}><span style={{ minWidth: 0 }}>{t.name}</span><span className="row" style={{ gap: 8, flex: 'none' }}>
          <button className="btn btn--amber" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => setView({ kind: 'learn', topic: pk(t.id, t.name, sid) })}>Learn</button>
          <button className="btn" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => cardsFor(pk(t.id, t.name, sid))}>Cards</button></span></div>)}</section>}

      {!view && (<>
        <form className="stack" style={{ gap: 8 }} onSubmit={search}>
          <div className="field"><label htmlFor="ml">What do you want to understand?</label><input id="ml" value={q} onChange={e => setQ(e.target.value)} maxLength={200} placeholder="e.g. brachial plexus, sensitivity and specificity, how the kidney makes urine" autoComplete="off" /></div>
          <button className="btn btn--amber" disabled={busy || !q.trim()}><Search size={16} aria-hidden /> {busy ? 'Looking' : 'Explain it'}</button>
        </form>
        {error && <div className="error" role="alert">{error}</div>}
        {res && (res.points.length === 0 ? <div className="panel"><p>Nothing in StudyCraft matches that yet. Try different words, or pick a topic above.</p></div> : (<>
          <Recall points={res.points} />
          {res.topics.length > 0 && <section className="stack" style={{ gap: 8 }}><h2 style={{ fontSize: 18 }}>Practise these topics</h2>
            {res.topics.map(t => <div key={t.topic_id} className="stack" style={{ gap: 6, padding: '6px 0' }}><div><strong>{t.topic}</strong><p className="muted">{t.subject}</p></div>
              <div className="mm-acts">
                <button className="btn btn--amber" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => setView({ kind: 'learn', topic: pk(t.topic_id, t.topic, t.subject_id) })}>Learn</button>
                <button className="btn" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => cardsFor(pk(t.topic_id, t.topic, t.subject_id))}>Flashcards</button>
                <Link to={`/quiz?s=${t.subject_id}&t=${t.topic_id}`} className="btn btn--ghost" style={{ minHeight: 40, padding: '0 14px', textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Quiz</Link></div></div>)}</section>}
          <section className="stack" style={{ gap: 8 }}><h2 style={{ fontSize: 18 }}>Key points from StudyCraft</h2>
            <div className="list">{res.points.map((p, i) => <div key={i} className="stack" style={{ gap: 4, padding: '12px 0' }}><span className="chip" style={{ justifySelf: 'start' }}>{p.subject} · {p.topic}</span><p style={{ margin: 0 }}>{p.text}</p></div>)}</div>
            <p className="muted" style={{ fontSize: 12 }}>These are explanations from StudyCraft&apos;s reviewed question bank, not a full textbook. Check anything important with your lecturer.</p></section>
        </>))}
      </>)}

      <button className="btn btn--ghost" disabled={wl || joined === null} onClick={toggleWl}>{joined ? 'You will be told when the AI tutor is ready. Tap to undo' : 'Tell me when the AI tutor is ready'}</button>
    </div>);
}
