import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Flame, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Deck { subject_id: string | null; subject: string | null; topic_id: string | null; topic: string | null; total: number; due: number }
interface Stats { total: number; due: number; new: number; learning: number; mastered: number; reviewed_today: number; streak: number; retention: number | null; reviews_30d: number; decks: Deck[]; days: { d: string; n: number }[] }
interface Card { id: string; front: string; back: string; extra: string | null; source: string; interval_days: number; ease: number; reps: number; subject: string | null; topic: string | null; subject_id: string | null; topic_id: string | null }
interface Row { id: string; front: string; back: string; extra: string | null; source: string; interval_days: number; due_at: string; reps: number; subject: string | null; topic: string | null }
interface Filter { subject: string | null; topic: string | null; label: string }
interface Opt { id: string; name: string }

// These mirror the server's scheduling rules so the buttons can show when a card will return.
const nextDays = (c: Pick<Card, 'interval_days' | 'ease' | 'reps'>, g: number) => {
  if (g === 0) return 0; let i: number;
  if (g === 1) i = Math.max(1, Math.round(Math.max(c.interval_days, 1) * 1.2));
  else if (g === 2) i = c.reps === 0 ? 1 : c.reps === 1 ? 3 : Math.round(c.interval_days * c.ease);
  else i = c.reps === 0 ? 4 : c.reps === 1 ? 7 : Math.round(c.interval_days * c.ease * 1.3);
  return Math.min(Math.max(i, 1), 365);
};
const human = (d: number) => d <= 0 ? '10 min' : d === 1 ? '1 day' : d < 14 ? `${d} days` : d < 60 ? `${Math.round(d / 7)} weeks` : `${Math.round(d / 30)} months`;
const GRADES: [number, string][] = [[0, 'Again'], [1, 'Hard'], [2, 'Good'], [3, 'Easy']];
const msg = (e: unknown) => (e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : 'Something went wrong. Please try again.');

function StudyView({ filter, mode, onExit }: { filter: Filter; mode: 'due' | 'all'; onExit: () => void }) {
  const [queue, setQueue] = useState<Card[] | null>(null); const [total, setTotal] = useState(0); const [done, setDone] = useState(0);
  const [first, setFirst] = useState({ ok: 0, miss: 0 }); const [seen, setSeen] = useState<Set<string>>(new Set());
  const [flip, setFlip] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setQueue(null); setError(null); setDone(0); setFirst({ ok: 0, miss: 0 }); setSeen(new Set()); setFlip(false);
    const { data, error: e } = await supabase!.rpc('fc_queue', { p_subject: filter.subject, p_topic: filter.topic, p_limit: 20, p_mode: mode });
    if (e) { setError(msg(e)); setQueue([]); return; } const l = (data ?? []) as Card[]; setQueue(l); setTotal(l.length);
  }, [filter.subject, filter.topic, mode]);
  useEffect(() => { void load(); }, [load]);
  const cur = queue?.[0];
  const grade = useCallback(async (g: number) => {
    if (!cur || busy) return; setBusy(true); setError(null);
    const { error: e } = await supabase!.rpc('fc_review', { p_id: cur.id, p_grade: g }); setBusy(false);
    if (e) { setError(msg(e)); return; }
    if (!seen.has(cur.id)) { setSeen(s => new Set(s).add(cur.id)); setFirst(f => g === 0 ? { ...f, miss: f.miss + 1 } : { ...f, ok: f.ok + 1 }); }
    setFlip(false);
    if (g === 0) setQueue(q => q ? [...q.slice(1), { ...cur, reps: 0, interval_days: 0, ease: Math.max(1.3, cur.ease - 0.2) }] : q);
    else { setQueue(q => q ? q.slice(1) : q); setDone(n => n + 1); }
  }, [cur, busy, seen]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!cur || e.metaKey || e.ctrlKey || e.altKey) return; const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return;
      if (!flip && (e.key === ' ' || e.key === 'Enter') && t.tagName !== 'BUTTON') { e.preventDefault(); setFlip(true); }
      else if (flip && ['1', '2', '3', '4'].includes(e.key)) { e.preventDefault(); void grade(Number(e.key) - 1); }
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [cur, flip, grade]);
  const finished = queue !== null && queue.length === 0 && total > 0;
  return (
    <section className="stack" style={{ gap: 12 }} aria-label={`Studying ${filter.label}`}>
      <div className="row"><h2 style={{ fontSize: 18 }}>{filter.label}</h2><button className="linklike" onClick={onExit}>Close</button></div>
      {error && <div className="error" role="alert">{error}</div>}
      {queue === null && <p className="muted" aria-busy="true">Getting your cards.</p>}
      {queue && queue.length === 0 && total === 0 && !error && <div className="panel stack" style={{ gap: 8 }} role="status"><h3>Nothing due here</h3><p>You have reviewed every card that was due. Cards come back on their own schedule, so check again later.</p><button className="btn btn--ghost" onClick={onExit}>Back to flashcards</button></div>}
      {cur && (<>
        <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Cards finished"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
        <p className="muted">{done} of {total} done · {flip ? 'How well did you know it?' : 'Think of the answer first, then flip'}</p>
        <div className="fc-scene">
          <div className="fc-card" data-flip={flip} role="button" tabIndex={0} aria-label={flip ? 'Card answer' : 'Card question. Press to show the answer'}
            onClick={() => setFlip(true)} onKeyDown={e => { if (!flip && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setFlip(true); } }}>
            <div className="fc-face fc-front" aria-hidden={flip}>
              {(cur.topic || cur.subject) && <span className="chip" style={{ alignSelf: 'flex-start' }}>{[cur.subject, cur.topic].filter(Boolean).join(' · ')}</span>}
              <p className="fc-text">{cur.front}</p><p className="muted" style={{ fontSize: 13 }}>Tap to flip</p>
            </div>
            <div className="fc-face fc-back" aria-hidden={!flip}>
              <span className="chip" style={{ alignSelf: 'flex-start' }}>Answer</span>
              <p className="fc-text"><strong>{cur.back}</strong></p>
              {cur.extra && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>{cur.extra}</p>}
            </div>
          </div>
        </div>
        {flip && <div className="fc-grades" role="group" aria-label="How well did you know it?">{GRADES.map(([g, l]) => (
          <button key={g} className={g === 0 ? 'btn' : g === 2 ? 'btn btn--amber' : 'btn btn--ghost'} style={{ minHeight: 60, padding: '0 6px', flexDirection: 'column', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2, border: g === 1 || g === 3 ? '1px solid var(--white-12)' : undefined }} disabled={busy} onClick={() => void grade(g)}>
            <span>{l}</span><span style={{ fontSize: 11, fontWeight: 500, opacity: .75 }}>{human(nextDays(cur, g))}</span></button>))}</div>}
        {flip && <p className="muted" style={{ fontSize: 12 }}>On a keyboard: press 1 to 4 to answer.</p>}
      </>)}
      {finished && (() => { const n = first.ok + first.miss; const acc = n ? Math.round((first.ok / n) * 100) : 0; return (
        <div className="panel stack" style={{ gap: 10 }} role="status"><h3>Session complete</h3>
          <p>You reviewed {n} {n === 1 ? 'card' : 'cards'}: {first.ok} remembered first time{first.miss > 0 ? `, ${first.miss} to see again soon` : ''}. That is {acc}%.</p>
          <p className="muted">Cards you knew come back after a longer gap each time, so they stay in memory.</p>
          <button className="btn btn--amber" onClick={() => void load()}>Check for more due cards</button>
          <button className="btn btn--ghost" onClick={onExit}>Back to flashcards</button></div>); })()}
    </section>);
}

function Browse({ onClose, onChanged }: { onClose: () => void; onChanged: () => void }) {
  const [q, setQ] = useState(''); const [items, setItems] = useState<Row[] | null>(null); const [total, setTotal] = useState(0); const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null); const [confirm, setConfirm] = useState<string | null>(null);
  const load = useCallback(async (offset: number, term: string) => {
    const { data, error: e } = await supabase!.rpc('fc_list', { p_subject: null, p_topic: null, p_q: term || null, p_limit: 30, p_offset: offset });
    if (e) { setError(msg(e)); setItems(i => i ?? []); return; } const d = data as { total: number; items: Row[] };
    setTotal(d.total); setItems(i => offset === 0 ? d.items : [...(i ?? []), ...d.items]); setError(null);
  }, []);
  useEffect(() => { const t = setTimeout(() => void load(0, q.trim()), 250); return () => clearTimeout(t); }, [q, load]);
  const del = async (id: string) => {
    const { error: e } = await supabase!.rpc('fc_delete', { p_id: id }); if (e) { setError(msg(e)); return; }
    setItems(l => (l ?? []).filter(c => c.id !== id)); setTotal(t => t - 1); setConfirm(null); onChanged();
  };
  return (
    <section className="stack" style={{ gap: 12 }} aria-label="My cards">
      <div className="row"><h2 style={{ fontSize: 18 }}>My cards ({total})</h2><button className="linklike" onClick={onClose}>Close</button></div>
      <div className="field"><label htmlFor="fcq">Search my cards</label><input id="fcq" value={q} onChange={e => setQ(e.target.value)} maxLength={60} placeholder="Type a word from the question or answer" autoComplete="off" /></div>
      {error && <div className="error" role="alert">{error}</div>}
      {items === null && <p className="muted" aria-busy="true">Loading.</p>}
      {items && items.length === 0 && !error && <p className="muted">{q ? 'No cards match that search.' : 'You have no cards yet. Add some from a topic.'}</p>}
      <div className="list">{(items ?? []).map(c => (
        <div key={c.id} style={{ padding: '10px 0' }}>
          <button style={{ width: '100%', textAlign: 'left', display: 'block' }} aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>
            <strong style={{ overflowWrap: 'anywhere' }}>{c.front.length > 140 ? `${c.front.slice(0, 140)}…` : c.front}</strong>
            <span className="muted" style={{ display: 'block', fontSize: 13 }}>{[c.topic, c.source === 'custom' ? 'Your card' : c.source === 'medme' ? 'From Studify' : null].filter(Boolean).join(' · ') || 'Card'} · {c.reps === 0 ? 'not studied yet' : `next in ${human(Math.max(0, Math.round((new Date(c.due_at).getTime() - Date.now()) / 864e5)))}`}</span></button>
          {open === c.id && <div className="stack" style={{ gap: 8, marginTop: 8 }}>
            <p style={{ margin: 0 }}><strong>{c.back}</strong></p>{c.extra && <p className="muted" style={{ margin: 0 }}>{c.extra}</p>}
            {confirm === c.id ? <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}><button className="btn" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => void del(c.id)}>Yes, delete</button><button className="btn btn--ghost" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => setConfirm(null)}>Keep it</button></div>
              : <button className="linklike" style={{ justifySelf: 'start', display: 'inline-flex', gap: 4, alignItems: 'center' }} onClick={() => setConfirm(c.id)}><Trash2 size={14} aria-hidden />Delete card</button>}
          </div>}
        </div>))}</div>
      {items && items.length < total && <button className="btn btn--ghost" onClick={() => void load(items.length, q.trim())}>Show more</button>}
    </section>);
}

function AddPanel({ onAdded }: { onAdded: (notice: string) => void }) {
  const [subjects, setSubjects] = useState<Opt[]>([]); const [sid, setSid] = useState(''); const [topics, setTopics] = useState<Opt[]>([]); const [tid, setTid] = useState(''); const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [front, setFront] = useState(''); const [back, setBack] = useState('');
  useEffect(() => { supabase!.from('subjects').select('id,name').eq('category', 'health').order('sort_order').then(({ data }) => { const l = (data ?? []) as Opt[]; setSubjects(l); if (l[0]) setSid(l[0].id); }); }, []);
  useEffect(() => { if (!sid) return; setTid(''); supabase!.rpc('get_quiz_topics', { p_subject: sid }).then(({ data }) => setTopics(((data ?? []) as Opt[]).filter(t => t.name !== 'General'))); }, [sid]);
  const run = async (fn: () => PromiseLike<{ data: unknown; error: { message: string } | null }>, ok: (n: number) => string) => {
    setBusy(true); setError(null); const { data, error: e } = await fn(); setBusy(false); if (e) { setError(msg(e)); return false; } onAdded(ok(Number(data))); return true;
  };
  const addTopic = () => run(() => supabase!.rpc('fc_add_topic', { p_topic: tid, p_n: count }), n => n > 0 ? `${n} new ${n === 1 ? 'card' : 'cards'} added.` : 'No new cards to add. You already have every reviewed card from this topic, or it has none yet.');
  const addMistakes = () => run(() => supabase!.rpc('fc_add_mistakes', { p_n: 15 }), n => n > 0 ? `${n} ${n === 1 ? 'card' : 'cards'} added from questions you got wrong.` : 'No new cards. Questions you get wrong in quizzes will appear here.');
  const addCustom = async (e: FormEvent) => {
    e.preventDefault(); const ok = await run(() => supabase!.rpc('fc_add_custom', { p_front: front, p_back: back, p_subject: sid || null, p_topic: tid || null, p_source: 'custom' }), () => 'Your card was added.'); if (ok) { setFront(''); setBack(''); }
  };
  return (
    <section className="panel stack" style={{ gap: 12 }}>
      <h2 style={{ fontSize: 18 }}>Add cards</h2>
      <div className="field"><label htmlFor="fs">Subject</label><select id="fs" value={sid} onChange={e => setSid(e.target.value)}>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
      <div className="field"><label htmlFor="ft">Topic</label><select id="ft" value={tid} onChange={e => setTid(e.target.value)}><option value="">Choose a topic</option>{topics.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
      <div className="row" style={{ gap: 8 }}>
        <div className="field" style={{ flex: 1 }}><label htmlFor="fn">How many</label><select id="fn" value={count} onChange={e => setCount(Number(e.target.value))}>{[5, 10, 15, 25].map(n => <option key={n} value={n}>{n} cards</option>)}</select></div>
        <button className="btn btn--amber" style={{ alignSelf: 'flex-end', flex: 1 }} disabled={busy || !tid} onClick={() => void addTopic()}><Plus size={16} aria-hidden /> Add from topic</button></div>
      <button className="btn btn--ghost" style={{ border: '1px solid var(--white-12)' }} disabled={busy} onClick={() => void addMistakes()}>Add cards from my mistakes</button>
      <details className="acc-lite"><summary style={{ cursor: 'pointer', fontWeight: 600 }}>Write my own card</summary>
        <form className="stack" style={{ gap: 10, marginTop: 10 }} onSubmit={addCustom}>
          <div className="field"><label htmlFor="cf">Front (question)</label><textarea id="cf" style={{ minHeight: 80 }} value={front} onChange={e => setFront(e.target.value)} maxLength={400} /></div>
          <div className="field"><label htmlFor="cb">Back (answer)</label><textarea id="cb" style={{ minHeight: 80 }} value={back} onChange={e => setBack(e.target.value)} maxLength={900} /></div>
          <p className="muted" style={{ fontSize: 12 }}>The topic above is attached if you pick one. Your own cards are private to you and are not checked by StudyCraft, so make sure they are correct.</p>
          <button className="btn btn--amber" disabled={busy || !front.trim() || !back.trim()}>Save card</button></form></details>
      {error && <div className="error" role="alert">{error}</div>}
    </section>);
}

export default function Flashcards() {
  const nav = useNavigate(); const [sp] = useSearchParams();
  const [stats, setStats] = useState<Stats | null>(null); const [error, setError] = useState<string | null>(null); const [notice, setNotice] = useState<string | null>(null);
  const [study, setStudy] = useState<{ filter: Filter; mode: 'due' | 'all' } | null>(null); const [browse, setBrowse] = useState(false); const ran = useRef(false);
  const load = useCallback(async () => {
    const { data, error: e } = await supabase!.rpc('fc_stats'); if (e) { setError(msg(e)); return; } setStats(data as Stats); setError(null);
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (ran.current) return; const add = sp.get('add'); const mis = sp.get('mistakes'); if (!add && !mis) return; ran.current = true;
    (async () => {
      const { data, error: e } = add ? await supabase!.rpc('fc_add_topic', { p_topic: add, p_n: 10 }) : await supabase!.rpc('fc_add_mistakes', { p_n: 15 });
      nav('/flashcards', { replace: true }); if (e) { setError(msg(e)); return; }
      const n = Number(data); setNotice(n > 0 ? `${n} new ${n === 1 ? 'card' : 'cards'} added.` : 'No new cards were added. You may already have them all.'); await load();
      setStudy({ filter: { subject: null, topic: add, label: add ? 'Topic flashcards' : 'My mistakes' }, mode: 'due' });
    })();
  }, [sp, nav, load]);
  const bars = stats?.days ?? []; const maxN = Math.max(1, ...bars.map(b => b.n));
  const guest = !!error && error.toLowerCase().includes('create an account');
  const close = () => { setStudy(null); void load(); };

  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <h1>Flashcards</h1>
      <p className="lede" style={{ color: 'inherit' }}>Short cards, shown again just before you would forget them.</p>
      {guest && <div className="panel stack" style={{ gap: 8 }}><h2 style={{ fontSize: 18 }}>Create an account to use flashcards</h2><p>Your decks and review schedule are saved to your account, so they follow you to any device.</p><Link to="/settings" className="btn btn--amber" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Create an account</Link></div>}
      {error && !guest && <div className="error" role="alert">{error} <button className="linklike" onClick={() => void load()}>Try again</button></div>}
      {notice && <p className="panel" role="status">{notice}</p>}
      {!guest && stats === null && !error && <p className="muted" aria-busy="true">Loading your deck.</p>}
      {study && <StudyView filter={study.filter} mode={study.mode} onExit={close} />}
      {!study && browse && <Browse onClose={() => { setBrowse(false); void load(); }} onChanged={() => void load()} />}
      {!study && !browse && stats && (<>
        <div className="panel stack" style={{ gap: 14 }}>
          <div className="grid2" style={{ gridTemplateColumns: 'repeat(3, 1fr)', textAlign: 'center' }}>
            <div><div className="fc-big" style={{ color: 'var(--gold, var(--amber-400))' }}>{stats.due}</div><p className="muted">Due now</p></div>
            <div><div className="fc-big">{stats.total}</div><p className="muted">In deck</p></div>
            <div><div className="fc-big">{stats.mastered}</div><p className="muted">Mastered</p></div></div>
          {stats.total > 0 && <div className="meter" role="img" aria-label={`${stats.mastered} of ${stats.total} cards mastered`}><i style={{ width: `${(stats.mastered / stats.total) * 100}%` }} /></div>}
          <p className="muted" style={{ fontSize: 13 }}>{stats.reviewed_today} reviewed today{stats.streak > 0 && <> · <Flame size={13} aria-hidden style={{ verticalAlign: '-2px' }} /> {stats.streak}-day streak</>}{stats.retention !== null && <> · {stats.retention}% remembered over 30 days</>} · {stats.new} new · {stats.learning} learning</p>
          {stats.due > 0 ? <button className="btn btn--amber" onClick={() => setStudy({ filter: { subject: null, topic: null, label: 'Cards due now' }, mode: 'due' })}>Study {Math.min(stats.due, 20)} due {Math.min(stats.due, 20) === 1 ? 'card' : 'cards'}</button>
            : stats.total > 0 ? <><p role="status"><strong>You are all caught up.</strong> Your next cards will appear here when they are due.</p><button className="btn btn--ghost" style={{ border: '1px solid var(--white-12)' }} onClick={() => setStudy({ filter: { subject: null, topic: null, label: 'Extra practice' }, mode: 'all' })}><RotateCcw size={16} aria-hidden /> Practise 20 random cards anyway</button></>
              : <p>Your deck is empty. Add cards from a topic below and they will show up here to study.</p>}
          {stats.reviews_30d > 0 && <figure style={{ margin: 0 }} aria-label="Cards reviewed in the last 14 days"><svg viewBox="0 0 280 48" width="100%" role="img" aria-label={`Cards reviewed per day, last 14 days. Most in a day: ${maxN}`}>
            {bars.map((b, i) => { const h = b.n === 0 ? 2 : Math.max(4, (b.n / maxN) * 44); return <rect key={b.d} x={i * 20 + 2} y={46 - h} width="14" height={h} rx="4" fill={b.n === 0 ? 'var(--white-12)' : 'var(--amber-400)'} />; })}</svg>
            <figcaption className="muted" style={{ fontSize: 12 }}>Last 14 days</figcaption></figure>}
        </div>
        {stats.decks.length > 0 && <section className="stack" style={{ gap: 8 }}><div className="row"><h2 style={{ fontSize: 18 }}>My decks</h2><button className="linklike" onClick={() => setBrowse(true)}><Search size={14} aria-hidden style={{ verticalAlign: '-2px' }} /> Browse cards</button></div>
          <div className="list">{stats.decks.map(d => { const label = d.topic ?? d.subject ?? 'Ungrouped cards'; return (
            <div key={`${d.subject_id}${d.topic_id}`} className="row" style={{ padding: '12px 0', gap: 10 }}>
              <div style={{ minWidth: 0 }}><strong style={{ overflowWrap: 'anywhere' }}>{label}</strong><p className="muted">{d.subject && d.topic ? `${d.subject} · ` : ''}{d.total} {d.total === 1 ? 'card' : 'cards'}{d.due > 0 ? ` · ${d.due} due` : ''}</p></div>
              <button className="btn" style={{ minHeight: 44, padding: '0 16px', flex: 'none' }} disabled={d.due === 0} onClick={() => setStudy({ filter: { subject: d.topic_id ? null : d.subject_id, topic: d.topic_id, label }, mode: 'due' })}>{d.due > 0 ? 'Study' : 'Done'}</button></div>); })}</div></section>}
        <AddPanel onAdded={n => { setNotice(n); void load(); }} />
        <p className="muted" style={{ fontSize: 12 }}>Cards made from StudyCraft questions use reviewed answers and explanations. They are for study and are not medical advice.</p>
      </>)}
    </div>);
}
