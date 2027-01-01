import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { AMBER, MIST, Bars, GroupedBars, HBars, Legend, Sparkline, TimeSeries, fmtDay, type Pt } from '../components/charts';

interface DayRow { day: string; new_users: number; active_users: number | null; quizzes: number; accuracy: number | null; total_users: number }
interface Period { new_users: number; new_registered: number; quizzes: number; avg_accuracy: number | null; unique_active: number; avg_daily_active: number; peak_active: number | null; peak_day: string | null }
interface Analytics { daily: DayRow[]; days: number; tracking_start: string | null; current: Period; previous: Period }
interface Windows { total_users: number; registered: number; guests: number; active_today: number; active_yesterday: number; active_7d: number; active_prev_7d: number; active_30d: number; active_prev_30d: number;
  quizzes_total: number; accuracy_all: number | null; retention_eligible: number; retention_retained: number; tracking_start: string | null }
interface Cohort { week: string; size: number; w1: number | null; w2: number | null; w3: number | null; w4: number | null }
type Delta = { text: string; dir: 'up' | 'down' | 'flat' } | null;

const today = () => new Date().toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const pct = (cur: number | null | undefined, prev: number | null | undefined): Delta => {
  if (cur == null || prev == null) return null;
  if (prev === 0) return cur === 0 ? { text: '0%', dir: 'flat' } : { text: 'new', dir: 'up' };
  const v = ((cur - prev) / prev) * 100; return { text: `${v > 0 ? '+' : ''}${v.toFixed(0)}%`, dir: v > 0.5 ? 'up' : v < -0.5 ? 'down' : 'flat' };
};
const pts = (cur: number | null | undefined, prev: number | null | undefined): Delta => {
  if (cur == null || prev == null) return null; const v = cur - prev;
  return { text: `${v > 0 ? '+' : ''}${v.toFixed(1)} pts`, dir: v > 0.05 ? 'up' : v < -0.05 ? 'down' : 'flat' };
};
const DeltaTag = ({ d, suffix = '' }: { d: Delta; suffix?: string }) => d ? <span className={`delta delta-${d.dir}`}>{d.dir === 'up' ? '▲ ' : d.dir === 'down' ? '▼ ' : '– '}{d.text}{suffix}</span> : <span className="muted" style={{ fontSize: 12 }}>no comparison yet</span>;

function Card({ label, value, sub, delta, deltaSuffix, spark, color }: { label: string; value: string; sub?: string; delta?: Delta; deltaSuffix?: string; spark?: Pt[]; color?: string }) {
  return (
    <div className="panel stack" style={{ padding: 14, gap: 6 }}>
      <p className="muted">{label}</p>
      <div className="stat-top"><strong style={{ fontFamily: 'var(--font-display)', fontSize: 24, lineHeight: 1.1 }}>{value}</strong>{spark && <Sparkline values={spark} color={color} label={label} />}</div>
      {delta !== undefined && <DeltaTag d={delta} suffix={deltaSuffix} />}
      {sub && <span className="muted" style={{ fontSize: 12 }}>{sub}</span>}
    </div>);
}
const Block = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="panel stack" style={{ gap: 10 }}><h2 style={{ fontSize: 18 }}>{title}</h2>{note && <p className="muted" style={{ fontSize: 12 }}>{note}</p>}{children}</section>);

const PRESETS: [string, string][] = [['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['365', '12 months'], ['custom', 'Custom']];

export default function AnalyticsDashboard() {
  const [preset, setPreset] = useState('30'); const [cFrom, setCFrom] = useState(addDays(today(), -29)); const [cTo, setCTo] = useState(today());
  const [range, setRange] = useState({ from: addDays(today(), -29), to: today() });
  const [data, setData] = useState<Analytics | null>(null); const [dist, setDist] = useState<{ label: string; count: number }[]>([]);
  const [subj, setSubj] = useState<{ name: string; answered: number; accuracy: number }[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null);
  const [win, setWin] = useState<Windows | null>(null); const [monthly, setMonthly] = useState<{ month: string; new_users: number; total_users: number }[]>([]);
  const [weekly, setWeekly] = useState<{ week: string; active_users: number; quizzes: number; races: number }[]>([]); const [cohorts, setCohorts] = useState<Cohort[]>([]);

  useEffect(() => {
    Promise.all([supabase!.rpc('admin_active_windows'), supabase!.rpc('admin_monthly_growth', { p_months: 12 }), supabase!.rpc('admin_weekly_engagement', { p_weeks: 8 }), supabase!.rpc('admin_cohort_retention', { p_weeks: 8 })])
      .then(([a, b, c, d]) => { if (!a.error) setWin(a.data as Windows); if (!b.error) setMonthly(b.data as typeof monthly); if (!c.error) setWeekly(c.data as typeof weekly); if (!d.error) setCohorts(d.data as Cohort[]); });
  }, []);
  useEffect(() => {
    let alive = true; setLoading(true); setError(null);
    Promise.all([supabase!.rpc('admin_analytics', { p_from: range.from, p_to: range.to }), supabase!.rpc('admin_accuracy_distribution', { p_from: range.from, p_to: range.to }), supabase!.rpc('admin_subject_performance', { p_from: range.from, p_to: range.to })])
      .then(([a, b, c]) => { if (!alive) return; if (a.error) { setError(a.error.message); setLoading(false); return; }
        setData(a.data as Analytics); if (!b.error) setDist(b.data as typeof dist); if (!c.error) setSubj(c.data as typeof subj); setLoading(false); });
    return () => { alive = false; };
  }, [range]);

  const choose = (p: string) => { setPreset(p); if (p !== 'custom') { const n = Number(p); setRange({ from: addDays(today(), -(n - 1)), to: today() }); } };
  const applyCustom = () => { if (cFrom && cTo && cFrom <= cTo) setRange({ from: cFrom, to: cTo }); else setError('Choose a start date that is on or before the end date.'); };

  const daily = data?.daily ?? []; const labels = daily.map(d => d.day);
  const active: Pt[] = daily.map(d => d.active_users); const newU = daily.map(d => d.new_users); const acc: Pt[] = daily.map(d => d.accuracy);
  const ma: Pt[] = useMemo(() => active.map((_, i) => { if (i < 6) return null; const w = active.slice(i - 6, i + 1); return w.every(v => v != null) ? (w as number[]).reduce((s, v) => s + v, 0) / 7 : null; }), [active]);
  const showMA = daily.length >= 14 && ma.some(v => v != null);
  const weeklyReg = useMemo(() => { if (daily.length <= 90) return null; const l: string[] = [], v: number[] = []; for (let i = 0; i < daily.length; i += 7) { l.push(daily[i].day); v.push(daily.slice(i, i + 7).reduce((s, d) => s + d.new_users, 0)); } return { l, v }; }, [daily]);
  const trend = useMemo(() => { const v = active.slice(-14); if (v.length < 14 || v.some(x => x == null)) return null; const a = (v.slice(7) as number[]).reduce((s, x) => s + x, 0), b = (v.slice(0, 7) as number[]).reduce((s, x) => s + x, 0); return pct(a, b); }, [active]);
  const untracked = data?.tracking_start && daily.length > 0 && daily[0].day < data.tracking_start;
  const cur = data?.current, prev = data?.previous;
  const retRate = win && win.retention_eligible >= 5 ? Math.round((win.retention_retained / win.retention_eligible) * 100) : null;
  const tail = (n: number) => active.slice(-n);

  if (error && !data) return <div className="empty"><div className="error" role="alert">{error}</div><button className="btn" onClick={() => setRange({ ...range })}>Try again</button></div>;
  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <div className="stack" style={{ gap: 10 }}>
        <h2>Analytics</h2>
        <div className="range-row" role="group" aria-label="Date range">{PRESETS.map(([k, l]) => <button key={k} className={preset === k ? 'btn btn--amber' : 'btn'} style={{ minHeight: 40, padding: '0 14px', fontSize: 14 }} aria-pressed={preset === k} onClick={() => choose(k)}>{l}</button>)}</div>
        {preset === 'custom' && <div className="row" style={{ alignItems: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
          <div className="field"><label htmlFor="af">From</label><input id="af" type="date" value={cFrom} max={cTo} onChange={e => setCFrom(e.target.value)} /></div>
          <div className="field"><label htmlFor="at">To</label><input id="at" type="date" value={cTo} max={today()} onChange={e => setCTo(e.target.value)} /></div>
          <button className="btn btn--amber" style={{ minHeight: 52 }} onClick={applyCustom}>Apply</button></div>}
        {error && <div className="error" role="alert">{error}</div>}
        <p className="muted" style={{ fontSize: 12 }}>{fmtDay(range.from)} to {fmtDay(range.to)} · UTC days · compared with the previous {data?.days ?? ''} days{loading ? ' · updating' : ''}</p>
        {untracked && <p className="muted" style={{ fontSize: 12 }}>Activity tracking began on {fmtDay(data!.tracking_start!)}. Earlier days show no activity data. They are left blank, not counted as zero.</p>}
      </div>

      <div className={`grid2 ${loading ? 'fading' : ''}`}>
        <Card label="Total users" value={win ? win.total_users.toLocaleString() : '…'} sub={win ? `${win.registered} registered · ${win.guests} guests` : undefined} delta={cur ? { text: `+${cur.new_users} in period`, dir: cur.new_users > 0 ? 'up' : 'flat' } : undefined} spark={daily.map(d => d.total_users)} />
        <Card label="New users" value={cur ? String(cur.new_users) : '…'} sub={cur ? `${cur.new_registered} registered` : undefined} delta={pct(cur?.new_users, prev?.new_users)} deltaSuffix=" vs previous" spark={newU} color={MIST} />
        <Card label="Active today" value={win ? String(win.active_today) : '…'} delta={win ? pct(win.active_today, win.active_yesterday) : undefined} deltaSuffix=" vs yesterday" spark={tail(14)} />
        <Card label="Active, last 7 days" value={win ? String(win.active_7d) : '…'} delta={win ? pct(win.active_7d, win.active_prev_7d) : undefined} deltaSuffix=" vs prior 7" spark={tail(7)} />
        <Card label="Active, last 30 days" value={win ? String(win.active_30d) : '…'} delta={win ? pct(win.active_30d, win.active_prev_30d) : undefined} deltaSuffix=" vs prior 30" spark={tail(30)} />
        <Card label="Week-2 retention" value={retRate == null ? 'Not enough data' : `${retRate}%`} sub={win ? (retRate == null ? `${win.retention_eligible} eligible users. Needs 5.` : `${win.retention_retained} of ${win.retention_eligible} returned on days 7 to 13`) : undefined} />
        <Card label="Quizzes completed" value={cur ? String(cur.quizzes) : '…'} sub={win ? `${win.quizzes_total} all time` : undefined} delta={pct(cur?.quizzes, prev?.quizzes)} deltaSuffix=" vs previous" spark={daily.map(d => d.quizzes)} />
        <Card label="Average quiz accuracy" value={cur?.avg_accuracy == null ? 'No data yet' : `${cur.avg_accuracy}%`} sub={win?.accuracy_all != null ? `${win.accuracy_all}% all time` : undefined} delta={pts(cur?.avg_accuracy, prev?.avg_accuracy)} deltaSuffix=" vs previous" spark={acc} />
      </div>

      <div className={loading ? 'fading' : ''} style={{ display: 'grid', gap: 'var(--space-4)' }}>
        <Block title="User activity" note="Each point is one real day. The curve joins the points without overshooting them. The dashed line is the 7-day average.">
          {daily.length === 0 ? <p className="muted">No data in this range.</p> : (<>
            <Legend items={[{ name: 'Active users', color: AMBER }, { name: 'New users', color: MIST }, ...(showMA ? [{ name: '7-day average', color: '#FFFFFF', dashed: true }] : [])]} />
            <TimeSeries animKey={`${range.from}-${range.to}`} labels={labels} series={[{ key: 'a', name: 'Active users', color: AMBER, values: active, area: true }, { key: 'n', name: 'New users', color: MIST, values: newU, area: false },
              ...(showMA ? [{ key: 'm', name: '7-day average', color: '#FFFFFF', values: ma, dashed: true }] : [])]}
              tooltip={i => { const d = daily[i]; const p = i > 0 ? daily[i - 1] : null; const ch = p && d.active_users != null && p.active_users != null ? pct(d.active_users, p.active_users) : null;
                return (<><strong>{fmtDay(d.day)}</strong><div>Active users: {d.active_users ?? 'no data'}</div><div>New users: {d.new_users}</div>{ma[i] != null && <div>7-day average: {(ma[i] as number).toFixed(1)}</div>}<div>Total users: {d.total_users}</div>{ch && <div>Active vs previous day: {ch.text}</div>}</>); }} />
          </>)}
          <div className="grid2" style={{ marginTop: 6 }}>
            <Card label="Peak activity day" value={cur?.peak_day ? fmtDay(cur.peak_day) : 'No data'} sub={cur?.peak_active != null ? `${cur.peak_active} active users` : undefined} />
            <Card label="Average daily active" value={cur ? String(cur.avg_daily_active) : '…'} delta={pct(cur?.avg_daily_active, prev?.avg_daily_active)} deltaSuffix=" vs previous" />
            <Card label="New registrations" value={cur ? String(cur.new_users) : '…'} sub={cur ? `${cur.new_registered} registered, ${cur.new_users - cur.new_registered} guests` : undefined} />
            <Card label="Engagement trend" value={trend ? trend.text : 'Not enough data'} sub={trend ? 'Last 7 days vs the 7 before' : 'Needs 14 days of tracked activity'} delta={trend ?? undefined} />
          </div>
        </Block>

        <Block title="New registrations" note={weeklyReg ? 'Grouped by week for long ranges.' : 'New accounts per day, guests included.'}>
          {daily.length === 0 ? <p className="muted">No data in this range.</p> : weeklyReg
            ? <Bars animKey={`w${range.from}-${range.to}`} labels={weeklyReg.l} values={weeklyReg.v} color={MIST} tooltip={i => <><strong>Week of {fmtDay(weeklyReg.l[i])}</strong><div>New users: {weeklyReg.v[i]}</div></>} />
            : <Bars animKey={`d${range.from}-${range.to}`} labels={labels} values={newU} color={MIST} tooltip={i => <><strong>{fmtDay(labels[i])}</strong><div>New users: {newU[i]}</div><div>Total users: {daily[i].total_users}</div></>} />}
        </Block>

        <Block title="Weekly engagement" note="The last 8 weeks (weeks start on Monday, UTC).">
          {weekly.length === 0 ? <p className="muted">No data yet.</p> : (<><Legend items={[{ name: 'Active users', color: AMBER }, { name: 'Quizzes', color: MIST }, { name: 'Races', color: '#5B7CFA' }]} />
            <GroupedBars labels={weekly.map(w => w.week)} series={[{ name: 'Active users', color: AMBER, values: weekly.map(w => w.active_users) }, { name: 'Quizzes', color: MIST, values: weekly.map(w => w.quizzes) }, { name: 'Races', color: '#5B7CFA', values: weekly.map(w => w.races) }]} /></>)}
        </Block>

        <Block title="Monthly user growth" note="Total accounts at the end of each month.">
          {monthly.length === 0 ? <p className="muted">No data yet.</p> : (<TimeSeries labels={monthly.map(m => m.month)} fmtX={s => new Date(s + 'T00:00:00Z').toLocaleDateString(undefined, { month: 'short', year: '2-digit', timeZone: 'UTC' })}
            series={[{ key: 't', name: 'Total users', color: AMBER, values: monthly.map(m => m.total_users), area: true }]}
            tooltip={i => <><strong>{new Date(monthly[i].month + 'T00:00:00Z').toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })}</strong><div>Total users: {monthly[i].total_users}</div><div>New this month: {monthly[i].new_users}</div></>} />)}
        </Block>

        <Block title="Quiz accuracy over time" note="Average accuracy of quizzes finished each day. Days with no quizzes are left blank.">
          {acc.every(v => v == null) ? <p className="muted">No quizzes finished in this range.</p> : (
            <TimeSeries animKey={`acc${range.from}-${range.to}`} labels={labels} fixedMax={100} unit="%" series={[{ key: 'q', name: 'Accuracy', color: AMBER, values: acc, area: true }]}
              tooltip={i => <><strong>{fmtDay(daily[i].day)}</strong><div>Accuracy: {daily[i].accuracy == null ? 'no quizzes' : `${daily[i].accuracy}%`}</div><div>Quizzes: {daily[i].quizzes}</div></>} />)}
        </Block>

        <Block title="Quiz score distribution" note="How many finished quizzes fall in each accuracy band.">
          {dist.every(d => d.count === 0) ? <p className="muted">No quizzes finished in this range.</p> : (
            <Bars animKey={`dist${range.from}-${range.to}`} labels={dist.map(d => d.label)} values={dist.map(d => d.count)} fmt={s => s} color={MIST}
              tooltip={i => <><strong>{dist[i].label}% accuracy</strong><div>{dist[i].count} {dist[i].count === 1 ? 'quiz' : 'quizzes'}</div></>} />)}
        </Block>

        <Block title="Subject performance" note="Average share of answers that were correct. Small samples are shown faded.">
          {subj.length === 0 ? <p className="muted">No answers recorded in this range.</p> : <HBars items={subj.map(s => ({ label: s.name, value: s.accuracy, note: `${s.answered} answers`, low: s.answered < 10 }))} />}
        </Block>

        <Block title="Cohort retention" note="Of the users who joined in each week, the share who were active again 1 to 4 weeks later.">
          {!win || win.total_users < 10 ? <p className="muted">Cohort retention needs at least 10 users. You have {win?.total_users ?? 0}.</p> :
            cohorts.length === 0 ? <p className="muted">No cohorts since tracking began.</p> : (
              <div style={{ overflowX: 'auto' }}><table className="cohort"><thead><tr><th>Joined</th><th>Users</th><th>Wk 1</th><th>Wk 2</th><th>Wk 3</th><th>Wk 4</th></tr></thead>
                <tbody>{cohorts.map(c => (<tr key={c.week}><td>{fmtDay(c.week)}</td><td>{c.size}</td>{([c.w1, c.w2, c.w3, c.w4] as (number | null)[]).map((v, k) => (
                  <td key={k} className="c" style={v == null ? undefined : { background: `rgba(247,201,72,${Math.min(0.75, (v / c.size) * 0.75)})`, color: (v / c.size) > 0.5 ? '#05063F' : undefined }}>{v == null ? '–' : `${Math.round((v / c.size) * 100)}%`}</td>))}</tr>))}</tbody></table></div>)}
        </Block>
      </div>
    </div>);
}
