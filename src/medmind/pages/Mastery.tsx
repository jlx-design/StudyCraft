import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { MIN_EVIDENCE, useProgress } from '../lib/progress';
import { AMBER, MIST, Bars, HBars, Legend, TimeSeries, fmtDay, type Pt } from '../components/charts';
import { Block, StatCard, addDays, pct, pts, today } from '../components/stats';
import MedalWall from '../components/MedalWall';

interface Day { day: string; quizzes: number; answered: number; correct: number; accuracy: number | null; xp: number }
interface Period { quizzes: number; answered: number; correct: number; accuracy: number | null; xp: number; active_days: number; avg_seconds: number | null }
interface Analytics { daily: Day[]; days: number; xp_before: number; current: Period; previous: Period }
interface TopicRow { subject_id: string; subject: string; topic_id: string | null; topic: string; answered: number; correct: number; accuracy: number }
const PRESETS: [string, string][] = [['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['365', '12 months']];
const TOPIC_MIN = 5;

function Heatmap({ days }: { days: { day: string; answered: number }[] }) {
  const map = new Map(days.map(d => [d.day, d.answered])); const end = today(); const weeks = 26;
  const endDate = new Date(end + 'T00:00:00Z'); const dow = (endDate.getUTCDay() + 6) % 7; // Monday = 0
  const start = addDays(end, -(dow + (weeks - 1) * 7));
  const cells: { day: string; n: number; future: boolean }[] = [];
  for (let i = 0; i < weeks * 7; i++) { const d = addDays(start, i); cells.push({ day: d, n: map.get(d) ?? 0, future: d > end }); }
  const level = (n: number) => (n === 0 ? 0 : n < 5 ? 1 : n < 15 ? 2 : n < 30 ? 3 : 4);
  const total = days.reduce((s, d) => s + d.answered, 0);
  return (
    <div role="img" aria-label={`Study calendar for the last ${weeks} weeks. ${days.length} days studied, ${total} questions answered.`}>
      <div className="heat">{cells.map(c => <i key={c.day} title={c.future ? '' : `${fmtDay(c.day)}: ${c.n} answered`} className={c.future ? 'heat-x' : `heat-${level(c.n)}`} />)}</div>
      <div className="row muted" style={{ fontSize: 11, marginTop: 8, justifyContent: 'flex-end', gap: 4 }}>Less <i className="heat-0 heat-key" /><i className="heat-1 heat-key" /><i className="heat-2 heat-key" /><i className="heat-3 heat-key" /><i className="heat-4 heat-key" /> More</div>
    </div>);
}

export default function Mastery() {
  const { data: p, error: pErr, reload } = useProgress();
  const [preset, setPreset] = useState('30'); const [range, setRange] = useState({ from: addDays(today(), -29), to: today() });
  const [a, setA] = useState<Analytics | null>(null); const [topics, setTopics] = useState<TopicRow[]>([]); const [dist, setDist] = useState<{ label: string; count: number }[]>([]);
  const [diff, setDiff] = useState<{ difficulty: string; answered: number; accuracy: number }[]>([]); const [cal, setCal] = useState<{ day: string; answered: number }[]>([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null);

  useEffect(() => { supabase!.rpc('my_activity_calendar', { p_weeks: 26 }).then(({ data }) => setCal((data ?? []) as typeof cal)); }, []);
  useEffect(() => {
    let alive = true; setLoading(true); setError(null);
    Promise.all([supabase!.rpc('my_analytics', { p_from: range.from, p_to: range.to }), supabase!.rpc('my_topic_performance', { p_from: range.from, p_to: range.to }),
      supabase!.rpc('my_score_distribution', { p_from: range.from, p_to: range.to }), supabase!.rpc('my_difficulty_performance', { p_from: range.from, p_to: range.to })])
      .then(([x, t, d, f]) => { if (!alive) return; if (x.error) { setError('Your analytics could not be loaded.'); setLoading(false); return; }
        setA(x.data as Analytics); if (!t.error) setTopics(t.data as TopicRow[]); if (!d.error) setDist(d.data as typeof dist); if (!f.error) setDiff(f.data as typeof diff); setLoading(false); });
    return () => { alive = false; };
  }, [range]);
  const choose = (k: string) => { setPreset(k); const n = Number(k); setRange({ from: addDays(today(), -(n - 1)), to: today() }); };

  const daily = a?.daily ?? []; const labels = daily.map(d => d.day);
  const acc: Pt[] = daily.map(d => d.accuracy);
  const rolling: Pt[] = useMemo(() => daily.map((_, i) => { if (i < 6) return null; const w = daily.slice(i - 6, i + 1); const n = w.reduce((s, d) => s + d.answered, 0); return n >= 5 ? Math.round((1000 * w.reduce((s, d) => s + d.correct, 0)) / n) / 10 : null; }), [daily]);
  const showRolling = daily.length >= 14 && rolling.some(v => v != null);
  const cumXp = useMemo(() => { let run = a?.xp_before ?? 0; return daily.map(d => (run += d.xp)); }, [daily, a]);
  const bySubject = useMemo(() => { const m = new Map<string, { name: string; answered: number; correct: number }>(); topics.forEach(t => { const e = m.get(t.subject_id) ?? { name: t.subject, answered: 0, correct: 0 }; e.answered += t.answered; e.correct += t.correct; m.set(t.subject_id, e); });
    return [...m.values()].map(e => ({ label: e.name, value: Math.round((1000 * e.correct) / e.answered) / 10, note: `${e.answered} answers`, low: e.answered < MIN_EVIDENCE })).sort((x, y) => y.value - x.value); }, [topics]);
  const enough = topics.filter(t => t.answered >= TOPIC_MIN);
  const needs = enough.filter(t => t.accuracy < 70).sort((x, y) => x.accuracy - y.accuracy).slice(0, 6);
  const strong = enough.filter(t => t.accuracy >= 80).sort((x, y) => y.accuracy - x.accuracy).slice(0, 5);
  const cur = a?.current, prev = a?.previous;

  if (pErr) return <div className="empty"><div className="error" role="alert">{pErr}</div><button className="btn" onClick={reload}>Try again</button></div>;
  if (!p) return <p className="muted" aria-busy="true">Loading your progress.</p>;
  if (p.quizzes === 0) return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}><h1>Mastery</h1>
      <div className="panel"><h2>Your mastery starts with one quiz</h2><p style={{ marginTop: 8 }}>Finish a quiz and this page shows your accuracy over time, your strongest and weakest topics, your XP, your study calendar and your achievements. Nothing here is estimated or pre-filled.</p></div>
      <Link to="/learn" className="btn btn--amber" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Start a quiz</Link></div>);

  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <h1>Mastery</h1>
      <div className="grid2">
        <StatCard label="Rank" value={p.rank} sub={p.xp_to_next == null ? 'Top rank reached' : `${p.xp_to_next} XP to the next rank`} />
        <StatCard label="Lifetime XP" value={p.xp.toLocaleString()} />
        <StatCard label="Day streak" value={`${p.streak_current}`} sub={`Best: ${p.streak_best} ${p.streak_best === 1 ? 'day' : 'days'}`} />
        <StatCard label="All-time accuracy" value={p.accuracy == null ? 'No data yet' : `${p.accuracy}%`} sub={`${p.answered} answers in ${p.quizzes} quizzes`} />
      </div>

      <div className="stack" style={{ gap: 10 }}>
        <div className="range-row" role="group" aria-label="Date range">{PRESETS.map(([k, l]) => <button key={k} className={preset === k ? 'btn btn--amber' : 'btn'} style={{ minHeight: 40, padding: '0 14px', fontSize: 14 }} aria-pressed={preset === k} onClick={() => choose(k)}>{l}</button>)}</div>
        <p className="muted" style={{ fontSize: 12 }}>{fmtDay(range.from)} to {fmtDay(range.to)} · compared with the previous {a?.days ?? ''} days{loading ? ' · updating' : ''}</p>
        {error && <div className="error" role="alert">{error}</div>}
      </div>

      <div className={`grid2 ${loading ? 'fading' : ''}`}>
        <StatCard label="Quizzes" value={cur ? String(cur.quizzes) : '…'} delta={pct(cur?.quizzes, prev?.quizzes)} deltaSuffix=" vs previous" spark={daily.map(d => d.quizzes)} />
        <StatCard label="Questions answered" value={cur ? String(cur.answered) : '…'} delta={pct(cur?.answered, prev?.answered)} deltaSuffix=" vs previous" spark={daily.map(d => d.answered)} color={MIST} />
        <StatCard label="Accuracy" value={cur?.accuracy == null ? 'No data yet' : `${cur.accuracy}%`} delta={pts(cur?.accuracy, prev?.accuracy)} deltaSuffix=" vs previous" spark={acc} />
        <StatCard label="XP earned" value={cur ? String(cur.xp) : '…'} delta={pct(cur?.xp, prev?.xp)} deltaSuffix=" vs previous" spark={daily.map(d => d.xp)} />
        <StatCard label="Days studied" value={cur ? `${cur.active_days} of ${a?.days}` : '…'} delta={pct(cur?.active_days, prev?.active_days)} deltaSuffix=" vs previous" />
        <StatCard label="Time per answer" value={cur?.avg_seconds == null ? 'No data' : `${cur.avg_seconds}s`} delta={cur?.avg_seconds != null && prev?.avg_seconds != null ? pct(cur.avg_seconds, prev.avg_seconds) : null} deltaSuffix=" vs previous" />
      </div>

      <div className={loading ? 'fading' : ''} style={{ display: 'grid', gap: 'var(--space-4)' }}>
        <Block title="Accuracy over time" note="Each point is a day you answered questions. Days you did not study are left blank, not counted as zero. The dashed line is your rolling 7-day accuracy.">
          {acc.every(v => v == null) ? <p className="muted">No answers in this range.</p> : (<>
            <Legend items={[{ name: 'Daily accuracy', color: AMBER }, ...(showRolling ? [{ name: '7-day accuracy', color: '#FFFFFF', dashed: true }] : [])]} />
            <TimeSeries animKey={`acc${range.from}-${range.to}`} labels={labels} fixedMax={100} unit="%" series={[{ key: 'a', name: 'Daily accuracy', color: AMBER, values: acc, area: true }, ...(showRolling ? [{ key: 'r', name: '7-day accuracy', color: '#FFFFFF', values: rolling, dashed: true }] : [])]}
              tooltip={i => { const d = daily[i]; return (<><strong>{fmtDay(d.day)}</strong><div>Accuracy: {d.accuracy == null ? 'no answers' : `${d.accuracy}%`}</div><div>Answered: {d.answered}</div><div>Correct: {d.correct}</div>{rolling[i] != null && <div>7-day accuracy: {rolling[i]}%</div>}</>); }} /></>)}
        </Block>

        <Block title="Questions answered" note="How much you practised each day.">
          {daily.every(d => d.answered === 0) ? <p className="muted">No answers in this range.</p> : (
            <Bars animKey={`ans${range.from}-${range.to}`} labels={labels} values={daily.map(d => d.answered)} color={MIST} tooltip={i => <><strong>{fmtDay(daily[i].day)}</strong><div>Answered: {daily[i].answered}</div><div>Correct: {daily[i].correct}</div><div>Quizzes: {daily[i].quizzes}</div></>} />)}
        </Block>

        <Block title="XP growth" note="Your total XP at the end of each day.">
          <TimeSeries animKey={`xp${range.from}-${range.to}`} labels={labels} series={[{ key: 'x', name: 'Total XP', color: AMBER, values: cumXp, area: true }]}
            tooltip={i => <><strong>{fmtDay(daily[i].day)}</strong><div>Total XP: {cumXp[i]}</div><div>Earned that day: {daily[i].xp}</div></>} />
        </Block>

        <Block title="Needs review" note={`Topics where you scored under 70% (at least ${TOPIC_MIN} answers). Practise them to improve fastest.`}>
          {needs.length === 0 ? <p className="muted">{enough.length === 0 ? `Answer at least ${TOPIC_MIN} questions in a topic to see how you are doing.` : 'No weak topics. Well done.'}</p> : (
            <div className="list">{needs.map(t => (<div key={`${t.subject_id}${t.topic_id}`} className="row" style={{ padding: '12px 0', gap: 10 }}>
              <div style={{ minWidth: 0 }}><strong style={{ overflowWrap: 'anywhere' }}>{t.topic}</strong><p className="muted">{t.subject} · {t.accuracy}% · {t.answered} answers</p></div>
              {t.topic_id && <Link to={`/quiz?s=${t.subject_id}&t=${t.topic_id}`} className="btn btn--amber" style={{ minHeight: 44, padding: '0 16px', textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Practise</Link>}</div>))}</div>)}
        </Block>

        <Block title="Strongest topics" note={`At least ${TOPIC_MIN} answers and 80% or better.`}>
          {strong.length === 0 ? <p className="muted">None yet. Keep practising.</p> : <HBars items={strong.map(t => ({ label: `${t.topic} · ${t.subject}`, value: t.accuracy, note: `${t.answered} answers` }))} />}
        </Block>

        <Block title="Subjects" note="Share of your answers that were correct. Small samples are faded.">
          {bySubject.length === 0 ? <p className="muted">No answers in this range.</p> : <HBars items={bySubject} />}
        </Block>

        <Block title="Score distribution" note="How your finished quizzes were spread across score bands.">
          {dist.every(d => d.count === 0) ? <p className="muted">No quizzes finished in this range.</p> : (
            <Bars animKey={`dist${range.from}-${range.to}`} labels={dist.map(d => d.label)} values={dist.map(d => d.count)} fmt={s => s} color={AMBER}
              tooltip={i => <><strong>{dist[i].label}%</strong><div>{dist[i].count} {dist[i].count === 1 ? 'quiz' : 'quizzes'}</div></>} />)}
        </Block>

        <Block title="By difficulty" note="How you do as questions get harder.">
          {diff.length === 0 ? <p className="muted">No answers in this range.</p> : <HBars items={diff.map(d => ({ label: d.difficulty[0].toUpperCase() + d.difficulty.slice(1), value: d.accuracy, note: `${d.answered} answers`, low: d.answered < 10 }))} />}
        </Block>
      </div>

      <Block title="Study calendar" note="The last 26 weeks. Darker squares mean more questions answered that day."><Heatmap days={cal} /></Block>

      <MedalWall />

      <section><h2>Recent quizzes</h2>
        <div className="list" style={{ marginTop: 8 }}>{p.recent.map(r => (
          <div key={r.created_at} className="row" style={{ padding: '14px 0' }}><span>{new Date(r.created_at).toLocaleDateString()}</span><span>{r.correct} of {r.total} · {Math.round(r.accuracy)}%</span></div>))}</div></section>
    </div>);
}
