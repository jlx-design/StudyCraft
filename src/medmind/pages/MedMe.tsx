import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Check, ChevronDown, Copy, Info, Layers, RotateCcw, Send } from 'lucide-react';
import { supabase } from '../lib/supabase';
import Markdown from '../components/Markdown';
import MedMeLite from './MedMeLite';

interface Msg { role: 'user' | 'assistant'; content: string; used?: { subject: string; topic: string }[] }
interface Ctx { subject: string; topic: string }
const MODES: [string, string][] = [['', 'Just answer'], ['simple', 'Explain simply'], ['steps', 'Step by step'], ['analogy', 'Analogy'], ['example', 'Worked example'], ['clinical', 'Clinical link'], ['summary', 'Summarise'], ['quiz', 'Quiz me'], ['explainback', 'I explain, you check']];
const QUICK: [string, string, string][] = [
  ["I still don't get it", "I still don't understand. Please explain it in a simpler way.", 'simple'],
  ['Explain differently', 'Can you explain that a different way, with an analogy?', 'analogy'],
  ['Give me an example', 'Please give me an example.', 'example'],
  ['Test me', 'Test me on this, one question at a time.', 'quiz'],
  ['Summarise', 'Summarise the key points for me.', 'summary'],
];
const STARTERS = ['I do not understand the brachial plexus. Can you explain it simply?', 'Why does the heart have two separate circulations?', 'What is the difference between sensitivity and specificity?', 'Help me understand how the kidney makes urine'];

/** Only credit StudyCraft notes when a real word of the topic appears in the question, so unrelated notes are not shown. */
const matched = (used: Msg['used'], question: string, ctx: Ctx | null) => {
  const words = new Set(`${question} ${ctx?.topic ?? ''}`.toLowerCase().match(/[a-z]{5,}/g) ?? []);
  return (used ?? []).filter(u => (u.topic.toLowerCase().match(/[a-z]{5,}/g) ?? []).some(w => words.has(w)));
};

function StyleSheet({ mode, onPick, onClose }: { mode: string; onPick: (m: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null; box.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k); return () => { window.removeEventListener('keydown', k); back?.focus(); };
  }, [onClose]);
  return (
    <div className="backdrop" onClick={onClose}><div ref={box} className="sheet" role="dialog" aria-modal="true" aria-label="How should Studify explain?" onClick={e => e.stopPropagation()}>
      <div className="row"><h2 style={{ fontSize: 20 }}>How should Studify explain?</h2><button className="btn btn--ghost" style={{ minHeight: 44, color: 'inherit' }} onClick={onClose}>Close</button></div>
      <div className="sheet-body stack" style={{ gap: 8 }} role="radiogroup" aria-label="Style">{MODES.map(([k, l]) => (
        <button key={k} className="opt" role="radio" aria-checked={mode === k} onClick={() => onPick(k)}>{l}{mode === k && <Check size={18} aria-hidden style={{ marginLeft: 'auto' }} />}</button>))}</div></div></div>);
}

function LessonPicker({ onStart, disabled }: { onStart: (c: Ctx) => void; disabled: boolean }) {
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]); const [sid, setSid] = useState(''); const [topics, setTopics] = useState<{ id: string; name: string }[]>([]); const [topic, setTopic] = useState(''); const [other, setOther] = useState('');
  useEffect(() => { supabase!.from('subjects').select('id,name').eq('category', 'health').order('sort_order').then(({ data }) => { const l = (data ?? []) as { id: string; name: string }[]; setSubjects(l); if (l[0]) setSid(l[0].id); }); }, []);
  useEffect(() => { if (!sid) return; setTopic(''); supabase!.rpc('get_quiz_topics', { p_subject: sid }).then(({ data }) => setTopics(((data ?? []) as { id: string; name: string }[]).filter(t => t.name !== 'General'))); }, [sid]);
  const subj = subjects.find(s => s.id === sid)?.name ?? ''; const name = other.trim() || topic;
  return (
    <details className="panel acc"><summary>Learn a topic step by step</summary><div className="acc-body">
      <p className="muted" style={{ fontSize: 13 }}>Pick what you are studying. Studify teaches it in short steps and checks you understood each one.</p>
      <div className="field"><label htmlFor="ls">Subject</label><select id="ls" value={sid} onChange={e => setSid(e.target.value)}>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
      <div className="field"><label htmlFor="lt">Topic</label><select id="lt" value={topic} onChange={e => { setTopic(e.target.value); setOther(''); }}><option value="">Choose a topic</option>{topics.map(t => <option key={t.id} value={t.name}>{t.name}</option>)}</select></div>
      <div className="field"><label htmlFor="lo">Or type the concept you are stuck on</label><input id="lo" value={other} onChange={e => setOther(e.target.value)} maxLength={80} placeholder="e.g. how the nephron concentrates urine" /></div>
      <button className="btn btn--amber" disabled={disabled || !name} onClick={() => onStart({ subject: subj, topic: name })}>Teach me this</button>
    </div></details>);
}

function Chat({ firstLeft, uid }: { firstLeft: number | null; uid: string }) {
  const key = `medme.v2.${uid}`;
  const saved = (() => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') as { msgs: Msg[]; ctx: Ctx | null } | null; } catch { return null; } })();
  const [msgs, setMsgs] = useState<Msg[]>(saved?.msgs ?? []); const [ctx, setCtx] = useState<Ctx | null>(saved?.ctx ?? null); const [input, setInput] = useState(''); const [mode, setMode] = useState('simple'); const [busy, setBusy] = useState(false);
  const [save, setSave] = useState<{ i: number; front: string; back: string; note: string | null; busy: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null); const [left, setLeft] = useState<number | null>(firstLeft); const [copied, setCopied] = useState<number | null>(null); const end = useRef<HTMLDivElement>(null); const box = useRef<HTMLTextAreaElement>(null);
  const [sp, setSp] = useSearchParams(); const ask = sp.get('t') ? { subject: sp.get('s') ?? '', topic: sp.get('t')!.slice(0, 80) } : null;
  const [styleOpen, setStyleOpen] = useState(false); const [info, setInfo] = useState(false); const closeStyle = useCallback(() => setStyleOpen(false), []);
  useEffect(() => { if (msgs.length > 0 || busy) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify({ msgs: msgs.slice(-30), ctx })); } catch { /* storage may be unavailable */ } }, [msgs, ctx, key]);

  const send = async (text: string, useMode = mode, useCtx: Ctx | null = ctx) => {
    const t = text.trim(); if (!t || busy) return; const next: Msg[] = [...msgs, { role: 'user', content: t }];
    setMsgs(next); setInput(''); setBusy(true); setError(null); if (box.current) box.current.style.height = 'auto';
    const { data, error: e } = await supabase!.functions.invoke('medme', { body: { messages: next.map(m => ({ role: m.role, content: m.content })), mode: useMode, context: useCtx ?? undefined } }); setBusy(false);
    if (e || !data || data.error) {
      let m = data?.message as string | undefined; if (!m && e && 'context' in e) { try { m = (await (e as unknown as { context: Response }).context.json()).message; } catch { /* ignore */ } }
      setError(m ?? 'Studify could not answer right now. Please try again.'); if (data?.remaining === 0) setLeft(0); return;
    }
    setMsgs([...next, { role: 'assistant', content: data.reply, used: data.used }]); setLeft(data.remaining);
  };
  const lesson = (c: Ctx) => { setCtx(c); setMode('lesson'); void send(`Teach me ${c.topic} in ${c.subject}. I find it hard to understand, so please go step by step.`, 'lesson', c); };
  const quick = ([, text, m]: [string, string, string]) => { setMode(m); void send(text, m); };
  const submit = (e: FormEvent) => { e.preventDefault(); void send(input); };
  const copy = async (i: number) => { try { await navigator.clipboard.writeText(msgs[i].content); setCopied(i); setTimeout(() => setCopied(null), 1500); } catch { /* ignore */ } };
  const reset = () => { setMsgs([]); setCtx(null); setError(null); setMode('simple'); try { localStorage.removeItem(key); } catch { /* ignore */ } };
  const plain = (t: string) => t.replace(/[#*_`>]/g, '').replace(/\s+\n/g, '\n').trim();
  const openSave = (i: number) => { const prev = [...msgs.slice(0, i)].reverse().find(m => m.role === 'user'); setSave({ i, front: plain(prev?.content ?? '').slice(0, 400), back: plain(msgs[i].content).slice(0, 900), note: null, busy: false }); };
  const doSave = async () => {
    if (!save) return; setSave({ ...save, busy: true, note: null });
    const { error: e } = await supabase!.rpc('fc_add_custom', { p_front: save.front, p_back: save.back, p_subject: null, p_topic: null, p_source: 'medme' });
    setSave(e ? { ...save, busy: false, note: e.message } : { ...save, busy: false, note: 'Saved to your flashcards.' });
  };
  const explainBack = () => { setMode('explainback'); setInput('Let me explain it in my own words: '); setTimeout(() => { box.current?.focus(); }, 0); };

  return (
    <div className="stack" style={{ gap: 'var(--space-3)', minHeight: 'calc(100dvh - 210px)' }}>
      <div className="row"><h1>Studify</h1>{msgs.length > 0 && <button className="iconbtn" aria-label="Start a new conversation" onClick={reset}><RotateCcw size={20} aria-hidden /></button>}</div>
      <div className="row" style={{ gap: 8 }}><p className="muted" style={{ fontSize: 13 }}>AI tutor. It can make mistakes.{left === null ? '' : ` ${left} ${left === 1 ? 'question' : 'questions'} left today.`}</p>
        <button className="iconbtn" aria-label="About Studify" aria-expanded={info} onClick={() => setInfo(o => !o)}><Info size={20} aria-hidden /></button></div>
      {info && <div className="panel" style={{ padding: 16 }}><p style={{ fontSize: 14 }}>Studify is an AI tutor and can make mistakes. It teaches concepts and cannot advise on real patients. Check important facts with your lecturers and textbooks.</p></div>}
      {ask && <div className="panel stack" style={{ gap: 10 }}><p style={{ color: 'inherit' }}>Start a lesson on <strong>{ask.topic}</strong>{ask.subject && ` (${ask.subject})`}?</p>
        <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}><button className="btn btn--amber" style={{ minHeight: 44, padding: '0 18px' }} disabled={busy || left === 0} onClick={() => { const c = ask; setSp({}, { replace: true }); lesson(c); }}>Start lesson</button><button className="btn btn--ghost" style={{ minHeight: 44 }} onClick={() => setSp({}, { replace: true })}>Not now</button></div></div>}
      {ctx && <p className="muted" style={{ fontSize: 13 }}>Studying: <strong>{ctx.subject} · {ctx.topic}</strong></p>}
      {mode !== 'lesson' && <button className="pill" style={{ alignSelf: 'flex-start' }} aria-haspopup="dialog" onClick={() => setStyleOpen(true)}>Style: {MODES.find(m => m[0] === mode)?.[1] ?? 'Just answer'}<ChevronDown size={16} aria-hidden /></button>}
      {styleOpen && <StyleSheet mode={mode} onClose={closeStyle} onPick={k => { setStyleOpen(false); if (k === 'explainback') explainBack(); else setMode(k); }} />}
      {msgs.length === 0 && !ask && <><LessonPicker onStart={lesson} disabled={busy || left === 0} />
        <div className="stack" style={{ gap: 8 }}><p className="muted">Ask in your own words below, or try one of these.</p>{STARTERS.map(s => <button key={s} className="opt" onClick={() => send(s)}>{s}</button>)}</div></>}
      <div className="stack" style={{ gap: 8 }} aria-live="polite">{msgs.map((m, i) => (
        <div key={i} className="tg-row" style={{ alignItems: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
          <div className={`tg-b ${m.role === 'user' ? 'out' : 'in'}`} style={{ maxWidth: m.role === 'user' ? '86%' : '96%', userSelect: 'text', WebkitUserSelect: 'text' }}>
            {m.role === 'user' ? <span>{m.content}</span> : <Markdown text={m.content} />}</div>
          {m.role === 'assistant' && <div className="row" style={{ gap: 12, justifyContent: 'flex-start', flexWrap: 'wrap' }}>
            <button className="linklike" style={{ fontSize: 12, display: 'inline-flex', gap: 4, alignItems: 'center' }} onClick={() => copy(i)}><Copy size={13} aria-hidden />{copied === i ? 'Copied' : 'Copy'}</button>
            <button className="linklike" style={{ fontSize: 12, display: 'inline-flex', gap: 4, alignItems: 'center' }} onClick={() => openSave(i)}><Layers size={13} aria-hidden />Save as flashcard</button>
            {matched(m.used, msgs[i - 1]?.content ?? '', ctx).length > 0 && <span className="muted" style={{ fontSize: 12, display: 'inline-flex', gap: 4, alignItems: 'center' }}><BookOpen size={13} aria-hidden />Used StudyCraft material: {matched(m.used, msgs[i - 1]?.content ?? '', ctx).map(u => u.topic).join(', ')}</span>}</div>}
          {save && save.i === i && <div className="panel stack" style={{ gap: 8, width: '100%' }}>
            <div className="field"><label htmlFor="sf">Front (question)</label><textarea id="sf" style={{ minHeight: 70 }} value={save.front} maxLength={400} onChange={e => setSave({ ...save, front: e.target.value })} /></div>
            <div className="field"><label htmlFor="sb">Back (answer). Shorten it to the key points.</label><textarea id="sb" style={{ minHeight: 110 }} value={save.back} maxLength={900} onChange={e => setSave({ ...save, back: e.target.value })} /></div>
            <p className="muted" style={{ fontSize: 12 }}>Studify can make mistakes. Check this card is correct before you rely on it.</p>
            {save.note && <p role="status">{save.note}</p>}
            <div className="row" style={{ gap: 8, justifyContent: 'flex-start' }}><button className="btn btn--amber" style={{ minHeight: 40, padding: '0 16px' }} disabled={save.busy || !save.front.trim() || !save.back.trim()} onClick={() => void doSave()}>Save card</button><button className="btn btn--ghost" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => setSave(null)}>Close</button></div></div>}
        </div>))}
        {busy && <div className="tg-row" style={{ alignItems: 'flex-start' }}><div className="tg-b in" aria-busy="true"><span className="muted">Studify is thinking…</span></div></div>}
        <div ref={end} style={{ scrollMarginBottom: 240 }} /></div>
      {msgs.length > 0 && !busy && <div className="hscroll" role="group" aria-label="Quick replies">{QUICK.map(q => <button key={q[0]} className="pill" onClick={() => quick(q)}>{q[0]}</button>)}
        <button className="pill" onClick={explainBack}>Let me explain it back</button></div>}
      {error && <div className="error" role="alert">{error}</div>}
      <form className="composer row" onSubmit={submit} style={{ alignItems: 'flex-end', gap: 8, marginTop: 'auto' }}>
        <label htmlFor="mm" className="sr">Ask Studify</label>
        <textarea id="mm" ref={box} className="tg-input" rows={2} value={input} onChange={e => setInput(e.target.value)} maxLength={1000} placeholder="Ask about a concept you find hard" disabled={left === 0}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); void send(input); } }} />
        <button className="tg-send" aria-label="Send" disabled={busy || !input.trim() || left === 0}><Send size={20} aria-hidden /></button>
      </form>
    </div>);
}

export default function MedMe() {
  // The AI service switches itself on once its key is added on the server, with no app update needed.
  const [state, setState] = useState<{ available: boolean; remaining: number | null; uid: string } | null>(null);
  useEffect(() => {
    Promise.all([supabase!.functions.invoke('medme', { body: { ping: true } }), supabase!.auth.getUser()]).then(([{ data, error }, u]) =>
      setState({ available: !error && !!data?.available, remaining: data?.remaining ?? null, uid: u.data.user?.id ?? 'anon' }));
  }, []);
  if (!state) return <p className="muted" aria-busy="true">Loading Studify.</p>;
  return state.available ? <Chat firstLeft={state.remaining} uid={state.uid} /> : <MedMeLite />;
}
