import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Trophy, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { presentOptions, type DisplayOption } from '../lib/quiz';
import { avatarSrc } from '../lib/avatar';
import Avatar from '../components/Avatar';

interface LB { rank: number; name: string; avatar: string | null; score: number; correct: number; total_time_ms: number; is_me: boolean }
interface Last { event_date: string; players: number; my_rank: number | null; my_score: number | null; top: { rank: number; name: string; avatar: string | null; score: number }[] }
interface State { state: 'open' | 'upcoming'; event_date: string; seconds_to_open: number; seconds_to_close: number; questions: number; time_limit: number;
  entry: { id: string; finished: boolean; score: number; correct: number; total_time_ms: number; current_index: number } | null; players: number; leaderboard: LB[]; my_rank: number | null; last: Last | null; is_guest: boolean }
interface Q { finished: boolean; index?: number; total: number; seconds_left?: number; score: number; correct?: number; question?: { id: string; stem: string; options: { id: string; body: string }[] } }
interface Ans { is_correct: boolean; timed_out: boolean; correct_option_id: string; explanation: string | null; points: number; finished: boolean; score: number; correct: number; total: number }

const dur = (s: number) => { const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return d > 0 ? `${d}d ${h}h ${m}m ${x}s` : `${h}h ${m}m ${x}s`; };
const day = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
const PRIZES = [['1st', '230 XP', 'Champion medal and podium medal'], ['2nd', '180 XP', 'Podium medal'], ['3rd', '130 XP', 'Podium medal'], ['4th to 10th', '80 XP', ''], ['Everyone who finishes', '30 XP', 'Bonanza Debut medal']];

function Board({ rows }: { rows: LB[] }) {
  return rows.length === 0 ? <p className="muted">No finished attempts yet. Be the first on the board.</p> : (
    <div className="list">{rows.map(r => (
      <div key={r.rank + r.name} className="row" style={{ padding: '10px 0', gap: 10, fontWeight: r.is_me ? 700 : 400 }}>
        <span style={{ width: 30, textAlign: 'center' }}>{r.rank <= 3 ? <Trophy size={20} aria-label={`Rank ${r.rank}`} style={{ color: ['#F7C948', '#C4CBD8', '#C27A3E'][r.rank - 1] }} /> : r.rank}</span>
        <Avatar name={r.name} src={avatarSrc(r.avatar)} /><span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{r.name}{r.is_me ? ' (you)' : ''}</span>
        <span style={{ textAlign: 'right' }}><strong>{r.score}</strong><span className="muted" style={{ display: 'block', fontSize: 12 }}>{r.correct} right · {secs(r.total_time_ms)}</span></span>
      </div>))}</div>);
}

export default function Bonanza() {
  const [st, setSt] = useState<State | null>(null); const [error, setError] = useState<string | null>(null); const anchor = useRef(Date.now()); const [, tick] = useState(0);
  const [entryId, setEntryId] = useState<string | null>(null); const [q, setQ] = useState<Q | null>(null); const [opts, setOpts] = useState<DisplayOption[]>([]);
  const [picked, setPicked] = useState<string | null>(null); const [ans, setAns] = useState<Ans | null>(null); const [busy, setBusy] = useState(false); const [done, setDone] = useState<Ans | null>(null);
  const deadline = useRef(0); const [left, setLeft] = useState(20000); const submitting = useRef(false);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase!.rpc('get_bonanza');
    if (e) { setError('The Bonanza could not be loaded.'); return; } setError(null); anchor.current = Date.now(); setSt(data as State);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t); }, []);
  const elapsed = Math.floor((Date.now() - anchor.current) / 1000);
  const toOpen = st ? Math.max(0, st.seconds_to_open - elapsed) : 0; const toClose = st ? Math.max(0, st.seconds_to_close - elapsed) : 0;
  useEffect(() => { if (st && st.state === 'upcoming' && st.seconds_to_open > 0 && toOpen === 0) load(); }, [st, toOpen, load]);

  const fetchNext = useCallback(async (id: string) => {
    const { data, error: e } = await supabase!.rpc('bonanza_next', { p_entry: id });
    if (e) { setError(e.message); setQ(null); return; }
    const r = data as Q; setError(null);
    if (r.finished) { setQ(null); setDone({ is_correct: false, timed_out: false, correct_option_id: '', explanation: null, points: 0, finished: true, score: r.score, correct: r.correct ?? 0, total: r.total }); load(); return; }
    setQ(r); setOpts(presentOptions(r.question!.options) as DisplayOption[]); setPicked(null); setAns(null); submitting.current = false; deadline.current = Date.now() + (r.seconds_left ?? 20) * 1000; setLeft((r.seconds_left ?? 20) * 1000);
  }, [load]);
  const start = async () => {
    setBusy(true); setError(null); const { data, error: e } = await supabase!.rpc('start_bonanza'); setBusy(false);
    if (e) { setError(e.message); return; } const id = (data as { entry_id: string }).entry_id; setEntryId(id); setDone(null); await fetchNext(id);
  };
  const submit = useCallback(async (opt: string | null) => {
    if (!entryId || !q?.question || submitting.current) return; submitting.current = true; setBusy(true);
    const { data, error: e } = await supabase!.rpc('bonanza_answer', { p_entry: entryId, p_question: q.question.id, p_option: opt });
    setBusy(false); if (e) { setError(e.message); submitting.current = false; return; }
    const a = data as Ans; setAns(a);
    setTimeout(() => { if (a.finished) { setQ(null); setDone(a); load(); } else void fetchNext(entryId); }, a.finished ? 2200 : 1700);
  }, [entryId, q, fetchNext, load]);
  useEffect(() => {
    if (!q || ans) return; const t = setInterval(() => { const l = deadline.current - Date.now(); setLeft(Math.max(0, l)); if (l <= 0) void submit(null); }, 100); return () => clearInterval(t);
  }, [q, ans, submit]);

  if (error && !st) return <div className="empty"><div className="error" role="alert">{error}</div><button className="btn" onClick={load}>Try again</button></div>;
  if (!st) return <p className="muted" aria-busy="true">Loading the Bonanza.</p>;

  if (q?.question) { const pctLeft = (left / (st.time_limit * 1000)) * 100; return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <div className="row"><span className="muted">Question {(q.index ?? 0) + 1} of {q.total}</span><strong aria-live="off">{q.score} pts</strong></div>
      <div className="meter" role="timer" aria-label={`${Math.ceil(left / 1000)} seconds left`}><i style={{ width: `${pctLeft}%`, background: pctLeft < 25 ? '#FF8A8A' : undefined, transition: 'width .1s linear' }} /></div>
      <p className="muted" style={{ textAlign: 'right' }}>{Math.ceil(left / 1000)}s</p>
      <h2 style={{ fontSize: 20, lineHeight: 1.3 }}>{q.question.stem}</h2>
      <div className="stack" role="radiogroup" aria-label="Answer options" style={{ gap: 10 }}>{opts.map(o => {
        const right = !!ans && ans.correct_option_id === o.id; const wrong = !!ans && picked === o.id && !right;
        return (<button key={o.id} role="radio" aria-checked={picked === o.id} disabled={busy || !!ans} className="opt" data-state={right ? 'correct' : wrong ? 'wrong' : undefined}
          onClick={() => { setPicked(o.id); void submit(o.id); }}><span className="lab">{o.label}</span><span>{o.body}</span>
          {right && <span className="tag"><Check size={16} aria-hidden />Correct</span>}{wrong && <span className="tag"><X size={16} aria-hidden />Your answer</span>}</button>); })}</div>
      {ans && <div className="panel" role="status"><strong>{ans.timed_out ? 'Time is up' : ans.is_correct ? `Correct! +${ans.points}` : 'Not this time'}</strong>{ans.explanation && <p style={{ marginTop: 6 }}>{ans.explanation}</p>}</div>}
      {error && <div className="error" role="alert">{error}</div>}
    </div>); }

  const mine = st.entry; const finished = done ?? (mine?.finished ? { score: mine.score, correct: mine.correct, total: st.questions } : null);
  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <h1>StudyCraft Bonanza</h1>
      <p className="lede" style={{ color: 'inherit' }}>Every Friday, everyone plays the same {st.questions} questions. {st.time_limit} seconds each. Fast, correct answers score the most.</p>

      {st.state === 'upcoming' && <div className="panel stack" style={{ gap: 6 }}><p className="muted">Next Bonanza</p><h2>{day(st.event_date)}</h2><p style={{ fontSize: 22, fontFamily: 'var(--font-display)' }} aria-live="off">Opens in {dur(toOpen)}</p><p className="muted">Open all day Friday, from midnight to midnight (UTC, which is Ghana time).</p></div>}
      {st.state === 'open' && !finished && <div className="panel stack" style={{ gap: 8 }}><h2>It is Friday. The Bonanza is open!</h2><p>{st.players} {st.players === 1 ? 'player has' : 'players have'} finished so far. Closes in {dur(toClose)}.</p>
        {st.is_guest ? <><p className="muted">Create an account to join in.</p><Link to="/settings" className="btn btn--amber" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Create an account</Link></>
          : <button className="btn btn--amber" disabled={busy} onClick={start}>{busy ? 'Starting' : mine ? 'Continue your attempt' : 'Play now'}</button>}
        <p className="muted" style={{ fontSize: 13 }}>You get one attempt. The clock runs on the server, so closing the app does not pause it.</p></div>}
      {finished && <div className="panel stack" style={{ gap: 6 }} role="status"><p className="muted">Your result</p><h2>{finished.score} points</h2><p>{finished.correct} of {finished.total} correct{st.my_rank ? ` · rank ${st.my_rank} so far` : ''}</p>
        <p className="muted">Come back next Friday. Prizes are paid when the day ends, with medals for the top three.</p></div>}
      {error && <div className="error" role="alert">{error}</div>}

      {st.state === 'open' && <section className="stack" style={{ gap: 6 }}><h2>Today&apos;s leaderboard</h2><Board rows={st.leaderboard} /></section>}
      {st.last && <section className="stack" style={{ gap: 6 }}><h2>Last Bonanza</h2><p className="muted">{day(st.last.event_date)} · {st.last.players} players{st.last.my_rank ? ` · you finished ${st.last.my_rank}` : ''}</p>
        <Board rows={st.last.top.map(t => ({ rank: t.rank, name: t.name, avatar: t.avatar, score: t.score, correct: 0, total_time_ms: 0, is_me: false }))} /></section>}
      <section className="stack" style={{ gap: 6 }}><h2>Prizes</h2><div className="list">{PRIZES.map(([p, x, m]) => <div key={p} className="row" style={{ padding: '10px 0' }}><span>{p}</span><span style={{ textAlign: 'right' }}><strong>{x}</strong>{m && <span className="muted" style={{ display: 'block', fontSize: 12 }}>{m}</span>}</span></div>)}</div>
        <p className="muted" style={{ fontSize: 13 }}>Score: 100 points for each correct answer plus up to 50 for speed. Ties go to the faster player. Questions come from reviewed health subjects.</p></section>
    </div>);
}
