import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { presentOptions, type DisplayOption } from '../lib/quiz';
import { playCorrect, playDone, playTap, playWrong, unlockAudio } from '../lib/sound';

interface Question { id: string; stem: string; unreviewed: boolean; options: DisplayOption[] }
interface Feedback { is_correct: boolean; correct_option_ids: string[]; explanation_short: string }
interface Result { correct: number; incorrect: number; unanswered: number; accuracy: number; total_time_ms: number; xp_awarded: number; new_achievements: string[] }
interface Review { question_id: string; correct_option_ids: string[]; explanation_short: string }
interface Row { id: string; stem: string; review_status: string; question_options: { id: string; body: string }[] }
type FeedbackMode = 'immediate' | 'end';

export default function Quiz() {
  const sp = useSearchParams()[0]; const subjectId = sp.get('s'); const tParam = sp.get('t');
  const [stage, setStage] = useState<'setup' | 'run' | 'done'>('setup');
  const [subject, setSubject] = useState<string | null>(null);
  const [available, setAvailable] = useState<number | null>(null);
  const [topics, setTopics] = useState<{ id: string; name: string; count: number }[]>([]); const [sel, setSel] = useState<string[]>([]);
  const [count, setCount] = useState(10);
  const [mode, setMode] = useState<FeedbackMode>('immediate');
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [shownAt, setShownAt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [review, setReview] = useState<Review[]>([]); const [courseNote, setCourseNote] = useState<string | null>(null);

  useEffect(() => {
    if (!subjectId || !supabase) return;
    supabase.from('subjects').select('name').eq('id', subjectId).maybeSingle().then(({ data }) => setSubject(data?.name ?? null));
    supabase.rpc('get_quiz_topics', { p_subject: subjectId }).then(({ data }) => {
      const list = (data ?? []) as { id: string; name: string; count: number }[]; setTopics(list); setAvailable(list.reduce((s, x) => s + x.count, 0));
      if (tParam && list.some(x => x.id === tParam)) setSel([tParam]);
    });
  }, [subjectId, tParam]);

  if (!subjectId) return <div className="empty"><h1>Choose a subject</h1><Link to="/learn" className="btn">Go to Learn</Link></div>;

  const availableNow = sel.length ? topics.filter(t => sel.includes(t.id)).reduce((s, t) => s + t.count, 0) : available;
  const start = async () => {
    unlockAudio(); setCourseNote(null);
    setBusy(true); setError(null); setNote(null);
    const { data, error: e } = await supabase!.rpc('start_quiz_session', { p_subject_ids: [subjectId], p_count: count, p_feedback: mode, p_topic_ids: sel.length ? sel : null });
    if (e) { setError('The quiz could not be started. Please try again.'); setBusy(false); return; }
    if (!data.session_id) { setError('No questions are available for this subject yet.'); setBusy(false); return; }
    const ids: string[] = data.question_ids;
    const { data: qs, error: qe } = await supabase!.from('questions').select('id,stem,review_status,question_options(id,body)').in('id', ids);
    if (qe || !qs) { setError('The questions could not be loaded. Please try again.'); setBusy(false); return; }
    const byId = new Map((qs as unknown as Row[]).map(q => [q.id, q]));
    const ordered: Question[] = ids.flatMap(id => { const q = byId.get(id);
      return q ? [{ id: q.id, stem: q.stem, unreviewed: q.review_status !== 'reviewed', options: presentOptions(q.question_options) }] : []; });
    if (data.available < data.requested) setNote(`Only ${data.available} questions are available for this subject, so this quiz has ${data.available}.`);
    setSessionId(data.session_id); setQuestions(ordered); setI(0); setPicked(null); setAnswered(false); setFeedback(null); setAnswers({});
    setShownAt(Date.now()); setStage('run'); setBusy(false);
  };

  const advance = () => { setI(n => n + 1); setPicked(null); setAnswered(false); setFeedback(null); setShownAt(Date.now()); };
  const finish = async () => {
    setBusy(true); setError(null);
    const r = await supabase!.rpc('complete_quiz_session', { p_session_id: sessionId });
    if (r.error) { setError(`The quiz could not be finished (${r.error.message}). Please try again.`); setBusy(false); return; }
    const rv = await supabase!.rpc('get_session_review', { p_session_id: sessionId });
    setResult(r.data as Result); setReview((rv.data ?? []) as Review[]); setStage('done'); setBusy(false);
    playDone(); window.dispatchEvent(new CustomEvent('medmind-check-medals'));
    supabase!.rpc('my_subject_progress').then(({ data }) => {
      const p = ((data ?? []) as { subject_id: string; total: number; mastered: number }[]).find(x => x.subject_id === subjectId);
      if (p && p.total > 0) setCourseNote(`You have answered ${p.mastered} of ${p.total} questions correctly in ${subject ?? 'this subject'}. That is ${Math.min(100, Math.floor((100 * p.mastered) / p.total))}% of the course.`);
    });
  };
  const submit = async () => {
    if (!picked) return;
    setBusy(true); setError(null);
    const q = questions[i];
    const { data, error: e } = await supabase!.rpc('submit_answer', { p_session_id: sessionId, p_question_id: q.id, p_selected: [picked], p_time_ms: Date.now() - shownAt });
    setBusy(false);
    if (e) { setError('Your answer could not be saved. Please try again.'); return; }
    setAnswers(a => ({ ...a, [q.id]: picked })); setAnswered(true);
    if (mode === 'immediate') { const fb = data as Feedback; setFeedback(fb); if (fb.is_correct) playCorrect(); else playWrong(); }
    else if (i + 1 < questions.length) advance(); else await finish();
  };

  if (stage === 'setup') return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}>
      <h1>{subject ?? 'Practice quiz'}</h1>
      <p className="muted">{availableNow === null ? 'Checking available questions.' : availableNow === 0 ? 'No questions are published for this selection yet.' : `${availableNow} questions available.`}</p>
      <section className="stack" style={{ gap: 12 }}><h2>Questions</h2>
        <div className="seg" role="radiogroup" aria-label="Number of questions">
          {[5, 10, 20, 30, 50].map(n => <button key={n} role="radio" aria-checked={count === n} onClick={() => setCount(n)}>{n}</button>)}</div></section>
      {topics.length > 0 && (
        <section className="stack" style={{ gap: 12 }}><h2>Topics</h2>
          <p className="muted">Pick one or more topics for focused revision, for example right after a lesson. Leave them unselected to be quizzed on everything.</p>
          <div className="range-row" role="group" aria-label="Topics">
            <button className={sel.length === 0 ? 'btn btn--amber' : 'btn'} style={{ minHeight: 40, padding: '0 14px', fontSize: 14 }} aria-pressed={sel.length === 0} onClick={() => setSel([])}>All topics ({available ?? 0})</button>
            {topics.map(t => <button key={t.id} className={sel.includes(t.id) ? 'btn btn--amber' : 'btn'} style={{ minHeight: 40, padding: '0 14px', fontSize: 14 }} aria-pressed={sel.includes(t.id)}
              onClick={() => setSel(s => (s.includes(t.id) ? s.filter(x => x !== t.id) : [...s, t.id]))}>{t.name} ({t.count})</button>)}</div></section>)}
      <section className="stack" style={{ gap: 12 }}><h2>Feedback</h2>
        <div className="seg" role="radiogroup" aria-label="Feedback mode">
          <button role="radio" aria-checked={mode === 'immediate'} onClick={() => setMode('immediate')}>After each answer</button>
          <button role="radio" aria-checked={mode === 'end'} onClick={() => setMode('end')}>At the end</button></div></section>
      {error && <div className="error" role="alert">{error}</div>}
      <button className="btn btn--amber" disabled={busy || availableNow === 0} onClick={start}>{busy ? 'Starting' : 'Start quiz'}</button>
    </div>);

  if (stage === 'done' && result) {
    const key = new Map(review.map(r => [r.question_id, r]));
    const missed = questions.filter(q => { const k = key.get(q.id); return k && !k.correct_option_ids.includes(answers[q.id]); });
    return (
      <div className="stack" style={{ gap: 'var(--space-5)' }}>
        <h1>{Math.round(result.accuracy)}% accuracy</h1>
        <p className="lede">{result.correct} correct, {result.incorrect} incorrect{result.unanswered ? `, ${result.unanswered} unanswered` : ''}, in {Math.round(result.total_time_ms / 1000)} seconds.</p>
        {courseNote && <p className="muted" role="status">{courseNote}</p>}
        {result.xp_awarded > 0 && <p role="status"><strong>+{result.xp_awarded} XP</strong></p>}
        {result.new_achievements.length > 0 && <div className="panel" role="status"><strong>New achievement{result.new_achievements.length > 1 ? 's' : ''}</strong>{result.new_achievements.map(a => <p key={a} style={{ marginTop: 4 }}>{a}</p>)}</div>}
        {missed.length > 0 ? (<section className="stack"><h2>Review your misses</h2>
          {missed.map(q => { const k = key.get(q.id)!; const right = q.options.find(o => k.correct_option_ids.includes(o.id));
            return (<div key={q.id} className="panel stack" style={{ gap: 8 }}><strong>{q.stem}</strong>
              <p>Correct answer: {right?.body}</p><p className="muted">Why: {k.explanation_short}</p></div>); })}</section>)
          : <p>Every question was correct.</p>}
        <div className="row"><button className="btn btn--ghost" onClick={() => { setStage('setup'); setResult(null); }}>Practise again</button>
          <Link to="/learn" className="btn" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Back to Learn</Link></div>
      </div>);
  }

  const q = questions[i]; const last = i + 1 === questions.length;
  if (!q) return <div className="empty"><p>Something went wrong loading this quiz.</p><button className="btn" onClick={() => setStage('setup')}>Back</button></div>;
  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      {note && <p className="muted" role="status">{note}</p>}
      <p className="muted">Question {i + 1} of {questions.length}</p>
      {q.unreviewed && <p className="muted">Unreviewed draft question</p>}
      <h2 style={{ fontSize: 20, lineHeight: 1.3 }}>{q.stem}</h2>
      <div className="stack" role="radiogroup" aria-label="Answer options" style={{ gap: 10 }}>
        {q.options.map(o => {
          const isRight = !!feedback && feedback.correct_option_ids.includes(o.id);
          const isWrong = !!feedback && picked === o.id && !isRight;
          return (<button key={o.id} role="radio" aria-checked={picked === o.id} disabled={answered} className="opt"
            data-state={isRight ? 'correct' : isWrong ? 'wrong' : undefined} onClick={() => { unlockAudio(); playTap(); setPicked(o.id); }}>
            <span className="lab">{o.label}</span><span>{o.body}</span>
            {isRight && <span className="tag"><Check size={16} aria-hidden />Correct answer</span>}
            {isWrong && <span className="tag"><X size={16} aria-hidden />Your answer</span>}</button>); })}
      </div>
      {feedback && <div className="panel" role="status"><strong>{feedback.is_correct ? 'Correct' : 'Not quite'}</strong>
        <p style={{ marginTop: 6 }}>Why: {feedback.explanation_short}</p></div>}
      {error && <div className="error" role="alert">{error}</div>}
      {!answered
        ? <button className="btn btn--amber" disabled={!picked || busy} onClick={submit}>{busy ? 'Saving' : 'Submit answer'}</button>
        : <button className="btn btn--amber" disabled={busy} onClick={last ? finish : advance}>{last ? 'Finish quiz' : 'Next question'}</button>}
    </div>);
}
