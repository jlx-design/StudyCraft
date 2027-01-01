import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface Exam { id: string; title: string; kind: string; date: string; days_left: number; subject_id: string | null; subject: string | null }
interface Day { d: string; friday: boolean; answered: number; correct: number; cards_reviewed: number; cards_due: number; exams: { id: string; title: string; kind: string }[] }
interface Sess { id: string; title: string; session_date: string; start_time: string; minutes: number; note: string | null; done: boolean; subject_id: string | null; subject: string | null }
interface Cal { today: string; exams: Exam[]; days: Day[] }
interface Item { date: string; exam_id: string; exam: string; exam_kind: string; days_left: number; subject_id: string | null; subject: string | null; item: 'topic' | 'final' | 'exam'; topic_id: string | null; topic: string; reason: string | null; done: boolean }

const KINDS: [string, string][] = [['exam', 'Exam'], ['quiz', 'Quiz'], ['test', 'Test'], ['assignment', 'Assignment']];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const monthStart = (s: string) => s.slice(0, 8) + '01';
const addMonths = (s: string, n: number) => { const d = new Date(monthStart(s) + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return iso(d); };
const monthName = (s: string) => new Date(s + 'T00:00:00Z').toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
const longDay = (s: string) => new Date(s + 'T00:00:00Z').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const hm = (t: string) => { const [h, m] = t.split(':').map(Number); const d = new Date(2000, 0, 1, h, m); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
const LEN: [number, string][] = [[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour'], [90, '1 hour 30'], [120, '2 hours'], [180, '3 hours']];
const icsEsc = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function downloadIcs(x: Sess) {
  const d = x.session_date.replace(/-/g, ''); const [h, m] = x.start_time.split(':').map(Number);
  const st = `${d}T${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}00`;
  const e = new Date(Date.UTC(+x.session_date.slice(0, 4), +x.session_date.slice(5, 7) - 1, +x.session_date.slice(8, 10), h, m + x.minutes));
  const en = `${e.getUTCFullYear()}${String(e.getUTCMonth() + 1).padStart(2, '0')}${String(e.getUTCDate()).padStart(2, '0')}T${String(e.getUTCHours()).padStart(2, '0')}${String(e.getUTCMinutes()).padStart(2, '0')}00`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//StudyCraft//Study session//EN', 'BEGIN:VEVENT', `UID:${x.id}@studycraft`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, `DTSTART:${st}`, `DTEND:${en}`, `SUMMARY:${icsEsc('Study: ' + x.title)}`, `DESCRIPTION:${icsEsc([x.subject, x.note].filter(Boolean).join(' - '))}`, 'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', 'DESCRIPTION:Study session', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
  const a = document.createElement('a'); a.href = url; a.download = 'study-session.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const countdown = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`);

const CSS = `.sc-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.sc-h{font-size:12px;text-align:center;opacity:.6;padding:4px 0}
.sc-c{aspect-ratio:1/1.05;border-radius:12px;border:1px solid var(--white-12,rgba(255,255,255,.12));background:transparent;color:inherit;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding:5px 0 0;font:inherit;font-size:14px;cursor:pointer;position:relative}
.sc-c[data-out=true]{opacity:.28}.sc-c[data-today=true]{border-color:var(--amber-400,#f7c948);border-width:2px}.sc-c[aria-pressed=true]{background:var(--white-12,rgba(255,255,255,.12))}
.sc-dots{display:flex;gap:3px;margin-top:4px;flex-wrap:wrap;justify-content:center;max-width:90%}.sc-dot{width:6px;height:6px;border-radius:50%}
.sc-se{background:#b48cff}.sc-ex{background:#ff6b6b}.sc-cd{background:#6ea8ff}.sc-ok{background:#4cd18a}.sc-fr{background:var(--amber-400,#f7c948)}
.sc-lg{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;opacity:.8}.sc-lg span{display:inline-flex;align-items:center;gap:6px}
.sc-x{display:flex;gap:10px;overflow-x:auto;padding-bottom:4px;scroll-snap-type:x proximity}.sc-card{flex:0 0 220px;scroll-snap-align:start;display:grid;gap:4px}`;

export default function StudyCalendar({ isGuest }: { isGuest: boolean }) {
  const [cal, setCal] = useState<Cal | null>(null); const [plan, setPlan] = useState<Item[] | null>(null); const [error, setError] = useState<string | null>(null);
  const [month, setMonth] = useState<string | null>(null); const [sel, setSel] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [sess, setSess] = useState<Sess[]>([]); const [sOpen, setSOpen] = useState(false); const [sTitle, setSTitle] = useState(''); const [sDate, setSDate] = useState(''); const [sTime, setSTime] = useState('18:00'); const [sMin, setSMin] = useState(60); const [sSub, setSSub] = useState(''); const [sNote, setSNote] = useState('');
  const [open, setOpen] = useState(false); const [title, setTitle] = useState(''); const [kind, setKind] = useState('exam'); const [date, setDate] = useState(''); const [subject, setSubject] = useState(''); const [busy, setBusy] = useState(false);

  const load = useCallback(async (m: string | null) => {
    const base = m ?? monthStart(iso(new Date()));
    const first = new Date(base + 'T00:00:00Z'); const lead = (first.getUTCDay() + 6) % 7; // week starts Monday
    const from = addDays(base, -lead); const to = addDays(from, 41);
    const [c, p, ss] = await Promise.all([supabase!.rpc('get_study_calendar', { p_from: from, p_to: to }), supabase!.rpc('get_study_plan', { p_days: 28 }), supabase!.rpc('get_study_sessions', { p_from: from, p_to: to })]);
    if (c.error) { setError(c.error.message); return; }
    setError(null); const data = c.data as Cal; setCal(data); setMonth(base); setSel(s => s ?? data.today);
    if (!p.error) setPlan(p.data as Item[]);
    if (!ss.error) setSess((ss.data ?? []) as Sess[]);
  }, []);
  useEffect(() => { if (!isGuest) void load(null); }, [isGuest, load]);
  useEffect(() => { if (isGuest) return; supabase!.from('subjects').select('id,name').eq('is_published', true).order('sort_order').then(({ data }) => setSubjects((data ?? []) as { id: string; name: string }[])); }, [isGuest]);

  const byDay = useMemo(() => { const m = new Map<string, Day>(); cal?.days.forEach(d => m.set(d.d, d)); return m; }, [cal]);
  const planByDay = useMemo(() => {
    const m = new Map<string, Item[]>(); const seen = new Set<string>();
    (plan ?? []).forEach(i => { const k = `${i.date}|${i.topic_id ?? i.exam_id + i.item}`; if (seen.has(k)) return; seen.add(k); m.set(i.date, [...(m.get(i.date) ?? []), i]); });
    return m;
  }, [plan]);

  const sessByDay = useMemo(() => { const m = new Map<string, Sess[]>(); sess.forEach(x => m.set(x.session_date, [...(m.get(x.session_date) ?? []), x])); return m; }, [sess]);
  const addSession = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    const { error: err } = await supabase!.rpc('study_add_session', { p_title: sTitle, p_date: sDate, p_time: sTime, p_minutes: sMin, p_subject: sSub || null, p_note: sNote || null });
    setBusy(false); if (err) { setError(err.message); return; }
    setSel(sDate); setSTitle(''); setSNote(''); setSSub(''); setSOpen(false); await load(sDate.slice(0, 8) + '01');
  };
  const delSession = async (id: string) => { const { error: err } = await supabase!.rpc('study_delete_session', { p_id: id }); if (err) { setError(err.message); return; } await load(month); };
  const doneSession = async (x: Sess) => { const { error: err } = await supabase!.rpc('study_set_session_done', { p_id: x.id, p_done: !x.done }); if (err) { setError(err.message); return; } await load(month); };
  const add = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    const { error: err } = await supabase!.rpc('study_add_exam', { p_title: title, p_kind: kind, p_date: date, p_subject: subject || null });
    setBusy(false); if (err) { setError(err.message); return; }
    setTitle(''); setDate(''); setSubject(''); setOpen(false); await load(month);
  };
  const del = async (id: string) => { const { error: err } = await supabase!.rpc('study_delete_exam', { p_id: id }); if (err) { setError(err.message); return; } await load(month); };

  if (isGuest) return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}><h1>Study calendar</h1>
      <div className="panel"><h2>Create an account to plan your studies</h2><p style={{ marginTop: 8 }}>Your exam dates and plan are saved to your account. Guests cannot save them.</p></div>
      <Link to="/settings" className="btn btn--amber" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Create an account</Link></div>);

  const first = month ? new Date(month + 'T00:00:00Z') : null; const lead = first ? (first.getUTCDay() + 6) % 7 : 0; const start = month ? addDays(month, -lead) : '';
  const cells = month ? Array.from({ length: 42 }, (_, i) => addDays(start, i)) : [];
  const day = sel ? byDay.get(sel) : undefined; const items = sel ? planByDay.get(sel) ?? [] : []; const isFuture = !!(sel && cal && sel > cal.today); const isToday = sel === cal?.today;

  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <style>{CSS}</style>
      <h1>Study calendar</h1>
      <p className="muted">Schedule your own study sessions, and add your real exams and quizzes. StudyCraft builds each day from your own results, so weak topics come first and the days before an exam turn into revision.</p>
      {error && <div className="error" role="alert">{error}</div>}

      {cal && cal.exams.length > 0 && <section className="stack" style={{ gap: 8 }} aria-label="Upcoming">
        <div className="sc-x">{cal.exams.map(x => (
          <div key={x.id} className="panel sc-card">
            <span className="chip" style={{ justifySelf: 'start' }}>{KINDS.find(k => k[0] === x.kind)?.[1] ?? x.kind}</span>
            <strong style={{ overflowWrap: 'anywhere' }}>{x.title}</strong>
            <span className="muted">{x.subject ?? 'No subject'}</span>
            <strong style={{ color: x.days_left <= 3 ? '#ff8a8a' : 'var(--amber-400)' }}>{countdown(x.days_left)}</strong>
            <span className="row" style={{ justifyContent: 'space-between' }}><span className="muted">{longDay(x.date)}</span>
              <button className="linklike" aria-label={`Delete ${x.title}`} onClick={() => void del(x.id)}><Trash2 size={16} aria-hidden /></button></span>
          </div>))}</div></section>}

      {cal && cal.exams.length === 0 && <div className="panel"><h2 style={{ fontSize: 18 }}>No exams added yet</h2><p style={{ marginTop: 6 }}>Add your next exam or quiz and the calendar will plan the days before it.</p></div>}

      {!sOpen ? <button className="btn btn--amber" onClick={() => { setSDate(sel ?? cal?.today ?? ''); setSOpen(true); setOpen(false); }}>Schedule a study session</button> : (
        <form className="panel stack" style={{ gap: 10 }} onSubmit={addSession}>
          <h2 style={{ fontSize: 18 }}>Schedule a study session</h2>
          <div className="field"><label htmlFor="sst">What will you study?</label><input id="sst" value={sTitle} onChange={e => setSTitle(e.target.value)} maxLength={80} placeholder="e.g. Revise the heart and circulation" required /></div>
          <div className="grid2">
            <div className="field"><label htmlFor="ssd">Date</label><input id="ssd" type="date" value={sDate} min={cal?.today} onChange={e => setSDate(e.target.value)} required /></div>
            <div className="field"><label htmlFor="ssh">Start time</label><input id="ssh" type="time" value={sTime} onChange={e => setSTime(e.target.value)} required /></div></div>
          <div className="grid2">
            <div className="field"><label htmlFor="ssl">How long?</label><select id="ssl" value={sMin} onChange={e => setSMin(Number(e.target.value))}>{LEN.map(l => <option key={l[0]} value={l[0]}>{l[1]}</option>)}</select></div>
            <div className="field"><label htmlFor="sss">Subject</label><select id="sss" value={sSub} onChange={e => setSSub(e.target.value)}><option value="">Any / other</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div></div>
          <div className="field"><label htmlFor="ssn">Note (optional)</label><input id="ssn" value={sNote} onChange={e => setSNote(e.target.value)} maxLength={300} placeholder="e.g. Do 20 quiz questions after" /></div>
          <div className="row" style={{ gap: 8 }}><button className="btn btn--amber" disabled={busy || !sTitle.trim() || !sDate || !sTime}>{busy ? 'Saving' : 'Save session'}</button><button type="button" className="btn btn--ghost" onClick={() => setSOpen(false)}>Cancel</button></div>
        </form>)}

      {!open ? <button className="btn btn--ghost" onClick={() => { setOpen(true); setSOpen(false); }}>Add an exam or quiz</button> : (
        <form className="panel stack" style={{ gap: 10 }} onSubmit={add}>
          <div className="field"><label htmlFor="sct">What is it?</label><input id="sct" value={title} onChange={e => setTitle(e.target.value)} maxLength={80} placeholder="e.g. Anatomy mid-semester" required /></div>
          <div className="grid2">
            <div className="field"><label htmlFor="sck">Type</label><select id="sck" value={kind} onChange={e => setKind(e.target.value)}>{KINDS.map(k => <option key={k[0]} value={k[0]}>{k[1]}</option>)}</select></div>
            <div className="field"><label htmlFor="scd">Date</label><input id="scd" type="date" value={date} min={cal?.today} onChange={e => setDate(e.target.value)} required /></div></div>
          <div className="field"><label htmlFor="scs">Subject (so StudyCraft can plan topics)</label><select id="scs" value={subject} onChange={e => setSubject(e.target.value)}><option value="">Not sure / other</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div className="row" style={{ gap: 8 }}><button className="btn btn--amber" disabled={busy || !title.trim() || !date}>{busy ? 'Saving' : 'Save'}</button><button type="button" className="btn btn--ghost" onClick={() => setOpen(false)}>Cancel</button></div>
        </form>)}

      {!cal && !error && <p className="muted" aria-busy="true">Loading your calendar.</p>}

      {cal && month && <section className="panel stack" style={{ gap: 10 }} aria-label="Calendar">
        <div className="row"><button className="linklike" aria-label="Previous month" onClick={() => void load(addMonths(month, -1))}><ChevronLeft size={20} aria-hidden /></button>
          <strong style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>{monthName(month)}</strong>
          <button className="linklike" aria-label="Next month" onClick={() => void load(addMonths(month, 1))}><ChevronRight size={20} aria-hidden /></button></div>
        <div className="sc-grid" role="grid">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, i) => <div key={i} className="sc-h">{w}</div>)}
          {cells.map(c => { const d = byDay.get(c); const out = c.slice(0, 7) !== month.slice(0, 7);
            return <button key={c} className="sc-c" data-out={out} data-today={c === cal.today} aria-pressed={sel === c} onClick={() => setSel(c)} aria-label={longDay(c)}>
              <span>{Number(c.slice(8))}</span>
              <span className="sc-dots">{d && d.exams.length > 0 && <i className="sc-dot sc-ex" />}{sessByDay.has(c) && <i className="sc-dot sc-se" />}{d && d.cards_due > 0 && <i className="sc-dot sc-cd" />}{d && (d.answered > 0 || d.cards_reviewed > 0) && <i className="sc-dot sc-ok" />}{d?.friday && <i className="sc-dot sc-fr" />}</span></button>; })}</div>
        <div className="sc-lg"><span><i className="sc-dot sc-se" />My session</span><span><i className="sc-dot sc-ex" />Exam</span><span><i className="sc-dot sc-cd" />Cards due</span><span><i className="sc-dot sc-ok" />Studied</span><span><i className="sc-dot sc-fr" />Friday Bonanza</span></div>
      </section>}

      {cal && sel && <section className="panel stack" style={{ gap: 10 }} aria-label={longDay(sel)}>
        <h2 style={{ fontSize: 18 }}>{isToday ? 'Today' : longDay(sel)}</h2>
        {(sessByDay.get(sel) ?? []).map(x => (
          <div key={x.id} className="stack" style={{ gap: 6, padding: '8px 0', borderBottom: '1px solid var(--white-12, rgba(255,255,255,.12))' }}>
            <div className="row" style={{ justifyContent: 'flex-start', gap: 8, alignItems: 'flex-start' }}>
              {x.done ? <Check size={18} aria-label="Done" style={{ color: '#4cd18a', flex: 'none', marginTop: 2 }} /> : <i className="sc-dot sc-se" style={{ marginTop: 8, flex: 'none' }} />}
              <div style={{ minWidth: 0 }}><strong style={{ overflowWrap: 'anywhere', textDecoration: x.done ? 'line-through' : 'none' }}>{x.title}</strong>
                <p className="muted">{hm(x.start_time)} · {LEN.find(l => l[0] === x.minutes)?.[1] ?? `${x.minutes} min`}{x.subject ? ` · ${x.subject}` : ''}</p>{x.note && <p className="muted" style={{ overflowWrap: 'anywhere' }}>{x.note}</p>}</div></div>
            <div className="row" style={{ gap: 8, justifyContent: 'flex-start', flexWrap: 'wrap' }}>
              {x.subject_id && !x.done && <Link to={`/study?s=${x.subject_id}`} className="btn" style={{ minHeight: 40, padding: '0 14px', textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Open notes</Link>}
              {x.subject_id && !x.done && <Link to={`/quiz?s=${x.subject_id}`} className="btn btn--amber" style={{ minHeight: 40, padding: '0 14px', textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Quiz</Link>}
              <button className="btn btn--ghost" style={{ minHeight: 40, padding: '0 14px' }} onClick={() => void doneSession(x)}>{x.done ? 'Mark not done' : 'Mark done'}</button>
              <button className="btn btn--ghost" style={{ minHeight: 40, padding: '0 14px', display: 'inline-flex', alignItems: 'center', gap: 6 }} onClick={() => downloadIcs(x)}><CalendarPlus size={16} aria-hidden />Add to phone calendar</button>
              <button className="linklike" aria-label={`Delete ${x.title}`} onClick={() => void delSession(x.id)}><Trash2 size={16} aria-hidden /></button></div>
          </div>))}
        {day?.exams.map(x => <div key={x.id} className="row" style={{ justifyContent: 'flex-start', gap: 8 }}><i className="sc-dot sc-ex" /><strong>{x.title}</strong><span className="muted">{KINDS.find(k => k[0] === x.kind)?.[1]}</span></div>)}
        {day?.friday && <div className="row" style={{ justifyContent: 'flex-start', gap: 8 }}><i className="sc-dot sc-fr" /><span>Friday: StudyCraft Bonanza is open.</span> <Link to="/bonanza" style={{ color: 'var(--gold, var(--amber-400))' }}>Open</Link></div>}
        {items.map((i, k) => (
          <div key={`${i.exam_id}${i.topic_id ?? i.item}${k}`} className="stack" style={{ gap: 6, padding: '8px 0', borderTop: '1px solid var(--white-12, rgba(255,255,255,.12))' }}>
            <div className="row" style={{ justifyContent: 'flex-start', gap: 8, alignItems: 'flex-start' }}>
              {i.done ? <Check size={18} aria-label="Done" style={{ color: '#4cd18a', flex: 'none', marginTop: 2 }} /> : <i className="sc-dot sc-cd" style={{ marginTop: 8, flex: 'none' }} />}
              <div><strong>{i.item === 'exam' ? `${i.exam} is today` : i.topic}</strong>
                <p className="muted">{i.item === 'topic' ? `${i.subject ?? ''} · for ${i.exam}${i.reason ? ' · ' + i.reason : ''}` : i.item === 'final' ? `Last day before ${i.exam}. Quiz yourself across ${i.subject ?? 'your subject'}.` : 'Good luck. Stay calm and read each question twice.'}</p></div></div>
            {i.item === 'topic' && i.topic_id && i.subject_id && !i.done && <div className="row" style={{ gap: 8, justifyContent: 'flex-start', flexWrap: 'wrap' }}>
              <Link to={`/study?s=${i.subject_id}`} className="btn" style={{ minHeight: 40, padding: '0 14px', textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Notes</Link>
              <Link to={`/quiz?s=${i.subject_id}&t=${i.topic_id}`} className="btn btn--amber" style={{ minHeight: 40, padding: '0 14px', textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Quiz</Link></div>}
            {i.item === 'final' && i.subject_id && !i.done && <Link to={`/quiz?s=${i.subject_id}`} className="btn btn--amber" style={{ minHeight: 40, padding: '0 14px', textDecoration: 'none', display: 'grid', placeItems: 'center', justifySelf: 'start' }}>Start revision quiz</Link>}
          </div>))}
        {day && day.cards_due > 0 && <div className="row" style={{ gap: 8, borderTop: '1px solid var(--white-12, rgba(255,255,255,.12))', paddingTop: 8 }}><span>{day.cards_due} {day.cards_due === 1 ? 'flashcard' : 'flashcards'} {isToday ? 'due now' : 'due'}</span>{isToday && <Link to="/flashcards" className="btn btn--amber" style={{ minHeight: 40, padding: '0 16px', textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Review</Link>}</div>}
        {day && (day.answered > 0 || day.cards_reviewed > 0) && <p className="muted"><i className="sc-dot sc-ok" style={{ display: 'inline-block', marginRight: 6 }} />Studied: {day.answered} questions answered ({day.correct} right), {day.cards_reviewed} cards reviewed.</p>}
        {!day?.exams.length && !(sessByDay.get(sel)?.length) && !day?.friday && items.length === 0 && !(day && (day.cards_due > 0 || day.answered > 0 || day.cards_reviewed > 0)) &&
          <p className="muted">{isFuture ? 'Nothing planned. Schedule a study session, or add an exam with a subject and StudyCraft will fill your days.' : 'Nothing recorded on this day.'}</p>}
      </section>}
    </div>);
}
