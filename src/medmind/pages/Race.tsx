import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

interface Player { user_id: string; name: string; ready: boolean; score: number; is_me: boolean; answered: boolean }
interface Opt { id: string; body: string }
interface MatchState {
  room: { id: string; code: string; status: string; ranked: boolean; question_count: number; seconds: number; current_index: number; is_host: boolean; winner_id: string | null; forfeited: boolean };
  phase: 'lobby' | 'countdown' | 'reveal' | 'question' | 'finished' | 'abandoned';
  players: Player[];
  question: { idx: number; stem: string; ms_left: number; options: Opt[]; my_answered: boolean } | null;
  reveal: { idx: number; stem: string; correct_option_ids: string[]; explanation_short: string; options: Opt[];
    answers: { user_id: string; option_id: string; is_correct: boolean; points: number }[] } | null;
  results: { players: { user_id: string; name: string; score: number; correct: number; answered: number; avg_time_ms: number | null }[]; my_medal: string | null; xp_awarded: number } | null;
  starts_in_ms: number | null;
}
interface HistoryRow { code: string; finished_at: string; ranked: boolean; forfeited: boolean; won: boolean; draw: boolean; my_score: number; opponent: string | null; opp_score: number | null }
const LABELS = 'ABCDEFGH';
const KEY = 'medmind.room'; // lets a refresh rejoin the same match

function RaceHome({ onEnter }: { onEnter: (id: string) => void }) {
  const [subjects, setSubjects] = useState<{ id: string; name: string }[] | null>(null);
  const [subject, setSubject] = useState(''); const [count, setCount] = useState(5); const [secs, setSecs] = useState(15); const [ranked, setRanked] = useState(false);
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [medals, setMedals] = useState<Record<string, number>>({}); const [history, setHistory] = useState<HistoryRow[] | null>(null);
  useEffect(() => {
    supabase!.from('subjects').select('id,name').eq('category', 'health').order('sort_order').then(({ data }) => { setSubjects(data ?? []); if (data?.[0]) setSubject(data[0].id); });
    supabase!.from('medals').select('tier').then(({ data }) => { const m: Record<string, number> = {}; (data ?? []).forEach(r => { m[r.tier] = (m[r.tier] ?? 0) + 1; }); setMedals(m); });
    supabase!.rpc('my_match_history').then(({ data }) => setHistory((data ?? []) as HistoryRow[]));
  }, []);
  const go = async (fn: () => PromiseLike<{ data: { room_id: string } | null; error: { message: string } | null }>) => {
    setBusy(true); setError(null); const { data, error: e } = await fn(); setBusy(false);
    if (e || !data) { setError(e?.message ?? 'Something went wrong. Please try again.'); return; } onEnter(data.room_id);
  };
  const total = (medals.gold ?? 0) + (medals.silver ?? 0) + (medals.bronze ?? 0);
  return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}>
      <h1>Race</h1>
      <p className="lede">Challenge a friend to a live head-to-head. The server runs the clock and the scoring.</p>
      <section className="stack"><h2>Create a room</h2>
        <div className="field"><label htmlFor="rs">Subject</label>
          <select id="rs" value={subject} onChange={e => setSubject(e.target.value)}>{(subjects ?? []).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        <div className="seg" role="radiogroup" aria-label="Questions">{[3, 5, 10].map(n => <button key={n} role="radio" aria-checked={count === n} onClick={() => setCount(n)}>{n} questions</button>)}</div>
        <div className="seg" role="radiogroup" aria-label="Seconds per question">{[10, 15, 20].map(n => <button key={n} role="radio" aria-checked={secs === n} onClick={() => setSecs(n)}>{n} sec</button>)}</div>
        <div className="seg" role="radiogroup" aria-label="Match type">
          <button role="radio" aria-checked={!ranked} onClick={() => setRanked(false)}>Casual</button>
          <button role="radio" aria-checked={ranked} onClick={() => setRanked(true)}>Ranked</button></div>
        <p className="muted">{ranked ? 'Ranked uses only reviewed questions and awards medals and XP.' : 'Casual uses any published question and awards no medals or XP.'}</p>
        <button className="btn btn--amber" disabled={busy || !subject} onClick={() => go(() => supabase!.rpc('create_match_room', { p_subject_id: subject, p_count: count, p_seconds: secs, p_ranked: ranked }))}>Create room</button>
      </section>
      <section className="stack"><h2>Join with a code</h2>
        <div className="field"><label htmlFor="jc">Room code</label>
          <input id="jc" value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={6} autoCapitalize="characters" autoComplete="off" /></div>
        <button className="btn" disabled={busy || code.length < 6} onClick={() => go(() => supabase!.rpc('join_match_room', { p_code: code }))}>Join room</button>
      </section>
      {error && <div className="error" role="alert">{error}</div>}
      <section><h2>Medals</h2>
        <p className="muted" style={{ marginTop: 8 }}>{total === 0 ? 'No medals yet. Medals are earned in ranked races.' : `Gold ${medals.gold ?? 0}, silver ${medals.silver ?? 0}, bronze ${medals.bronze ?? 0}`}</p></section>
      <section><h2>Match history</h2>
        {history === null ? <p className="muted" aria-busy="true">Loading.</p> : history.length === 0 ? <p className="muted" style={{ marginTop: 8 }}>No finished matches yet.</p> :
          <div className="list" style={{ marginTop: 8 }}>{history.map(h => (
            <div key={h.code + h.finished_at} className="row" style={{ padding: '14px 0' }}>
              <span>{h.won ? 'Won' : h.draw ? 'Draw' : 'Lost'} vs {h.opponent ?? 'opponent'}{h.forfeited ? ' (forfeit)' : ''}</span>
              <span className="muted">{h.my_score} to {h.opp_score ?? 0}{h.ranked ? ' · ranked' : ''}</span></div>))}</div>}</section>
    </div>);
}

function Room({ roomId, onLeave }: { roomId: string; onLeave: () => void }) {
  const [s, setS] = useState<MatchState | null>(null); const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null); const [copied, setCopied] = useState(false);
  const [, setTick] = useState(0); const fetchedAt = useRef(0); const phaseRef = useRef('');
  const fetchState = useCallback(async () => {
    const { data, error: e } = await supabase!.rpc('get_match_state', { p_room: roomId });
    if (e) { if (/not a participant/.test(e.message)) onLeave(); else setError('Connection problem. Retrying.'); return; }
    setError(null); fetchedAt.current = performance.now(); phaseRef.current = (data as MatchState).phase; setS(data as MatchState);
  }, [roomId, onLeave]);
  useEffect(() => {
    fetchState();
    const poll = setInterval(() => { if (phaseRef.current !== 'finished' && phaseRef.current !== 'abandoned') fetchState(); }, 1200);
    const tick = setInterval(() => setTick(n => n + 1), 200);
    const ch = supabase!.channel(`room-${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'match_rooms', filter: `id=eq.${roomId}` }, () => fetchState())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'match_participants', filter: `room_id=eq.${roomId}` }, () => fetchState())
      .subscribe();
    return () => { clearInterval(poll); clearInterval(tick); supabase!.removeChannel(ch); };
  }, [roomId, fetchState]);
  const qIdx = s?.question?.idx;
  useEffect(() => { setPicked(null); }, [qIdx]);

  if (!s) return <p className="muted" aria-busy="true">Connecting to the room.</p>;
  const elapsed = performance.now() - fetchedAt.current;
  const me = s.players.find(p => p.is_me); const opp = s.players.find(p => !p.is_me);
  const leave = async () => { await supabase!.rpc('leave_match', { p_room: roomId }); onLeave(); };
  const secsLeft = (ms: number | null | undefined) => Math.max(0, Math.ceil(((ms ?? 0) - elapsed) / 1000));
  const scoreBar = (<div className="row"><strong>{me?.name ?? 'You'}: {me?.score ?? 0}</strong><strong>{opp?.name ?? 'Opponent'}: {opp?.score ?? 0}</strong></div>);

  if (s.phase === 'abandoned') return <div className="empty"><h1>Room closed</h1><p className="lede">The host closed this room.</p><button className="btn" onClick={onLeave}>Back to Race</button></div>;

  if (s.phase === 'lobby') {
    const both = s.players.length === 2 && s.players.every(p => p.ready);
    const share = async () => {
      const text = `Join my StudyCraft race with code ${s.room.code}`;
      try { if (navigator.share) await navigator.share({ title: 'StudyCraft Race', text }); else { await navigator.clipboard.writeText(s.room.code); setCopied(true); } } catch { /* cancelled */ }
    };
    return (
      <div className="stack" style={{ gap: 'var(--space-5)' }}>
        <h1>Lobby</h1>
        <div className="panel"><p className="muted">Room code</p><p className="code" aria-label={`Room code ${s.room.code.split('').join(' ')}`}>{s.room.code}</p>
          <button className="btn btn--ghost" style={{ padding: 0 }} onClick={share}>{copied ? 'Code copied' : 'Share code'}</button></div>
        <p className="muted">{s.room.ranked ? 'Ranked' : 'Casual'} · {s.room.question_count} questions · {s.room.seconds} seconds each</p>
        <div className="list">{s.players.map(p => (<div key={p.user_id} className="row" style={{ padding: '14px 0' }}><span>{p.name}{p.is_me ? ' (you)' : ''}</span><span className="muted">{p.ready ? 'Ready' : 'Not ready'}</span></div>))}
          {s.players.length < 2 && <div className="row" style={{ padding: '14px 0' }}><span className="muted">Waiting for an opponent to join</span></div>}</div>
        {error && <div className="error" role="alert">{error}</div>}
        <button className="btn" onClick={() => supabase!.rpc('set_match_ready', { p_room: roomId, p_ready: !me?.ready }).then(fetchState)}>{me?.ready ? 'Not ready' : 'I am ready'}</button>
        {s.room.is_host && <button className="btn btn--amber" disabled={!both} onClick={async () => { const { error: e } = await supabase!.rpc('start_match', { p_room: roomId }); if (e) setError(e.message); else fetchState(); }}>Start match</button>}
        <button className="btn btn--ghost" onClick={leave}>Leave room</button>
      </div>);
  }

  if (s.phase === 'countdown' || s.phase === 'reveal') {
    const r = s.reveal; const correct = r?.options.find(o => r.correct_option_ids.includes(o.id)); const mine = r?.answers.find(a => a.user_id === me?.user_id);
    return (
      <div className="stack" style={{ gap: 'var(--space-5)' }}>
        {scoreBar}
        {s.phase === 'countdown' ? <div className="empty"><h1>Get ready</h1><p className="lede">Starts in {secsLeft(s.starts_in_ms)}</p></div> :
          <div className="stack"><h2>{mine?.is_correct ? 'You got it' : mine ? 'Not this time' : 'No answer'}{mine?.points ? `, +${mine.points}` : ''}</h2>
            <p>Correct answer: {correct?.body}</p><p className="muted">Why: {r?.explanation_short}</p>
            <p className="muted">Next question in {secsLeft(s.starts_in_ms)}</p></div>}
      </div>);
  }

  if (s.phase === 'question' && s.question) {
    const q = s.question; const locked = q.my_answered || picked !== null; const left = secsLeft(q.ms_left);
    return (
      <div className="stack" style={{ gap: 'var(--space-4)' }}>
        {scoreBar}
        <div className="row"><p className="muted">Question {q.idx + 1} of {s.room.question_count}</p><strong aria-live="off">{left}s</strong></div>
        <div className="meter" aria-hidden><i style={{ width: `${Math.min(100, (Math.max(0, q.ms_left - elapsed) / (s.room.seconds * 1000)) * 100)}%` }} /></div>
        <h2 style={{ fontSize: 20, lineHeight: 1.3 }}>{q.stem}</h2>
        <div className="stack" style={{ gap: 10 }}>{q.options.map((o, n) => (
          <button key={o.id} className="opt" role="radio" aria-checked={picked === o.id} disabled={locked}
            onClick={async () => { setPicked(o.id); const { error: e } = await supabase!.rpc('submit_match_answer', { p_room: roomId, p_idx: q.idx, p_option: o.id }); if (e) { setPicked(null); setError(e.message); } fetchState(); }}>
            <span className="lab">{LABELS[n]}</span><span>{o.body}</span></button>))}</div>
        {locked && <p role="status" className="muted">Answer locked in. Waiting for {opp?.answered ? 'the round to close' : 'your opponent'}.</p>}
        {error && <div className="error" role="alert">{error}</div>}
      </div>);
  }

  if (s.phase === 'finished') {
    const res = s.results; const iWon = s.room.winner_id === me?.user_id; const draw = s.room.winner_id === null;
    return (
      <div className="stack" style={{ gap: 'var(--space-5)' }}>
        <h1>{draw ? 'Draw' : iWon ? 'You won' : 'You lost'}</h1>
        {s.room.forfeited && <p className="muted">The match ended because a player left or disconnected.</p>}
        {res?.my_medal && <div className="panel" role="status"><strong>{res.my_medal[0].toUpperCase() + res.my_medal.slice(1)} medal</strong>{res.xp_awarded > 0 && <p style={{ marginTop: 4 }}>+{res.xp_awarded} XP</p>}</div>}
        <div className="list">{(res?.players ?? []).map(p => (
          <div key={p.user_id} className="stack" style={{ gap: 4, padding: '14px 0' }}>
            <div className="row"><strong>{p.name}{p.user_id === me?.user_id ? ' (you)' : ''}</strong><strong>{p.score}</strong></div>
            <p className="muted">{p.correct} of {s.room.question_count} correct{p.avg_time_ms ? ` · average ${(p.avg_time_ms / 1000).toFixed(1)}s` : ''}</p></div>))}</div>
        {!s.room.ranked && <p className="muted">Casual match. No medals or XP.</p>}
        <button className="btn btn--amber" onClick={onLeave}>Back to Race</button>
      </div>);
  }
  return <p className="muted">Loading.</p>;
}

export default function Race() {
  const [roomId, setRoomId] = useState<string | null>(() => sessionStorage.getItem(KEY));
  const enter = (id: string) => { sessionStorage.setItem(KEY, id); setRoomId(id); };
  const leave = useCallback(() => { sessionStorage.removeItem(KEY); setRoomId(null); }, []);
  return roomId ? <Room roomId={roomId} onLeave={leave} /> : <RaceHome onEnter={enter} />;
}
