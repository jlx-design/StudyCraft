import { useId, useRef, useState, type ReactNode, type PointerEvent as RPointerEvent } from 'react';

export type Pt = number | null;
export const AMBER = '#F7C948';
export const MIST = '#98B2FA';

function segments(values: Pt[]): number[][] {
  const segs: number[][] = []; let cur: number[] = [];
  values.forEach((v, i) => { if (v == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push(i); });
  if (cur.length) segs.push(cur); return segs;
}

/** Monotone cubic interpolation (Fritsch-Carlson). The curve passes through every observation and never overshoots between them. */
export function monotonePath(pts: [number, number][]): string {
  const n = pts.length; if (n === 1) return `M${pts[0][0]},${pts[0][1]}`;
  const dx: number[] = [], m: number[] = [], t: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { dx.push(pts[i + 1][0] - pts[i][0]); m.push((pts[i + 1][1] - pts[i][1]) / dx[i]); }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = 0; t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3; d += ` C${pts[i][0] + h},${pts[i][1] + t[i] * h} ${pts[i + 1][0] - h},${pts[i + 1][1] - t[i + 1] * h} ${pts[i + 1][0]},${pts[i + 1][1]}`; }
  return d;
}

export function niceMax(v: number): number {
  if (!isFinite(v) || v <= 0) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v))); const f = v / p;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 4 ? 4 : f <= 8 ? 8 : 10;
  return Math.max(4, Math.ceil((nf * p) / 4) * 4);
}
const dayLabel = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
export const fmtDay = dayLabel;

export function Legend({ items }: { items: { name: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="chart-legend">{items.map(i => (
      <span key={i.name}><svg width="18" height="8" aria-hidden><line x1="0" y1="4" x2="18" y2="4" stroke={i.color} strokeWidth="3" strokeLinecap="round" strokeDasharray={i.dashed ? '4 4' : undefined} /></svg>{i.name}</span>))}</div>);
}

export interface Series { key: string; name: string; color: string; values: Pt[]; area?: boolean; dashed?: boolean }
const W = 360, L = 34, R = 10, T = 12, B = 26;

/** Smooth time-series chart with area gradient, gridlines, animated draw and a tooltip that follows the finger or mouse. */
export function TimeSeries({ labels, series, tooltip, height = 210, fixedMax, animKey, unit = '', fmtX = dayLabel }:
  { labels: string[]; series: Series[]; tooltip: (i: number) => ReactNode; height?: number; fixedMax?: number; animKey?: string; unit?: string; fmtX?: (s: string) => string }) {
  const uid = useId().replace(/:/g, ''); const ref = useRef<SVGSVGElement>(null); const [hover, setHover] = useState<number | null>(null);
  const n = labels.length; const H = height; const iw = W - L - R; const ih = H - T - B;
  const all = series.flatMap(s => s.values.filter((v): v is number => v != null));
  const max = fixedMax ?? niceMax(Math.max(0, ...all));
  const x = (i: number) => L + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number) => T + ih - (v / max) * ih;
  const ticks = [0, 1, 2, 3, 4].map(k => (max / 4) * k);
  const xs = n <= 5 ? labels.map((_, i) => i) : [0, 1, 2, 3, 4].map(k => Math.round((k / 4) * (n - 1)));
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    const r = ref.current!.getBoundingClientRect(); const vx = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(n - 1, Math.round(((vx - L) / iw) * (n - 1)))));
  };
  const showMarkers = n <= 14;
  return (
    <div className="chart-wrap" key={animKey}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Chart of ${series.map(s => s.name).join(', ')} from ${dayLabel(labels[0] ?? '')} to ${dayLabel(labels[n - 1] ?? '')}. Tap a point for details.`}
        onPointerMove={move} onPointerDown={move} onPointerLeave={e => { if (e.pointerType === 'mouse') setHover(null); }} style={{ touchAction: 'pan-y', overflow: 'visible' }}>
        <defs>{series.filter(s => s.area).map(s => (
          <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s.color} stopOpacity=".38" /><stop offset="1" stopColor={s.color} stopOpacity="0" /></linearGradient>))}</defs>
        {ticks.map((tv, k) => (<g key={k}><line x1={L} x2={W - R} y1={y(tv)} y2={y(tv)} stroke="currentColor" strokeOpacity={k === 0 ? 0.3 : 0.12} />
          <text x={L - 6} y={y(tv) + 3.5} textAnchor="end" fontSize="9.5" fill="currentColor" opacity=".6">{Number.isInteger(tv) ? tv : tv.toFixed(1)}{unit}</text></g>))}
        {xs.map(i => <text key={i} x={x(i)} y={H - 7} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontSize="9.5" fill="currentColor" opacity=".6">{fmtX(labels[i])}</text>)}
        {series.map(s => segments(s.values).map((seg, si) => {
          const pts = seg.map(i => [x(i), y(s.values[i] as number)] as [number, number]);
          const line = monotonePath(pts); const base = T + ih;
          return (<g key={`${s.key}${si}`}>
            {s.area && pts.length > 1 && <path className="chart-area" d={`${line} L${pts[pts.length - 1][0]},${base} L${pts[0][0]},${base} Z`} fill={`url(#${uid}-${s.key})`} />}
            {pts.length > 1 ? <path className="chart-line" d={line} pathLength={1} fill="none" stroke={s.color} strokeWidth={s.dashed ? 2 : 2.6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={s.dashed ? undefined : undefined} style={s.dashed ? { strokeDasharray: '5 5', animation: 'none', strokeDashoffset: 0 } : undefined} />
              : <circle cx={pts[0][0]} cy={pts[0][1]} r="3.5" fill={s.color} />}
            {showMarkers && !s.dashed && seg.map(i => <circle key={i} cx={x(i)} cy={y(s.values[i] as number)} r="3" fill="var(--indigo-900)" stroke={s.color} strokeWidth="2" />)}
          </g>);
        }))}
        {hover != null && (<g pointerEvents="none"><line x1={x(hover)} x2={x(hover)} y1={T} y2={T + ih} stroke="currentColor" strokeOpacity=".35" strokeDasharray="3 3" />
          {series.map(s => s.values[hover] != null && <circle key={s.key} cx={x(hover)} cy={y(s.values[hover] as number)} r="4.5" fill={s.color} stroke="var(--indigo-900)" strokeWidth="2" />)}</g>)}
      </svg>
      {hover != null && <div className="chart-tip" style={{ left: `${Math.max(20, Math.min(80, (x(hover) / W) * 100))}%` }} role="status">{tooltip(hover)}</div>}
    </div>);
}

/** Vertical bars, used for counts such as new registrations. */
export function Bars({ labels, values, color = AMBER, tooltip, height = 170, animKey, fmt = dayLabel }: { labels: string[]; values: number[]; color?: string; tooltip: (i: number) => ReactNode; height?: number; animKey?: string; fmt?: (s: string) => string }) {
  const ref = useRef<SVGSVGElement>(null); const [hover, setHover] = useState<number | null>(null);
  const n = labels.length; const H = height; const iw = W - L - R; const ih = H - T - B; const max = niceMax(Math.max(0, ...values));
  const slot = iw / Math.max(n, 1); const bw = Math.max(2, Math.min(26, slot * 0.68)); const cx = (i: number) => L + slot * (i + 0.5);
  const xs = n <= 6 ? labels.map((_, i) => i) : [0, 1, 2, 3, 4].map(k => Math.round((k / 4) * (n - 1)));
  const move = (e: RPointerEvent<SVGSVGElement>) => { const r = ref.current!.getBoundingClientRect(); const vx = ((e.clientX - r.left) / r.width) * W; setHover(Math.max(0, Math.min(n - 1, Math.floor((vx - L) / slot)))); };
  return (
    <div className="chart-wrap" key={animKey}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Bar chart, ${n} bars. Tap a bar for details.`} onPointerMove={move} onPointerDown={move} onPointerLeave={e => { if (e.pointerType === 'mouse') setHover(null); }} style={{ touchAction: 'pan-y' }}>
        {[0, 1, 2, 3, 4].map(k => { const tv = (max / 4) * k; const yy = T + ih - (tv / max) * ih; return (<g key={k}><line x1={L} x2={W - R} y1={yy} y2={yy} stroke="currentColor" strokeOpacity={k === 0 ? 0.3 : 0.12} />
          <text x={L - 6} y={yy + 3.5} textAnchor="end" fontSize="9.5" fill="currentColor" opacity=".6">{Number.isInteger(tv) ? tv : tv.toFixed(1)}</text></g>); })}
        {values.map((v, i) => { const h = (v / max) * ih; return <rect key={i} className="chart-bar" x={cx(i) - bw / 2} y={T + ih - h} width={bw} height={Math.max(h, v > 0 ? 2 : 0)} rx={Math.min(5, bw / 2)} fill={color} opacity={hover == null || hover === i ? 1 : 0.45} style={{ transformOrigin: `${cx(i)}px ${T + ih}px` }} />; })}
        {xs.map(i => <text key={i} x={cx(i)} y={H - 7} textAnchor="middle" fontSize="9.5" fill="currentColor" opacity=".6">{fmt(labels[i])}</text>)}
      </svg>
      {hover != null && <div className="chart-tip" style={{ left: `${Math.max(20, Math.min(80, (cx(hover) / W) * 100))}%` }} role="status">{tooltip(hover)}</div>}
    </div>);
}

/** Grouped bars, for example several measures per week. */
export function GroupedBars({ labels, series, height = 190 }: { labels: string[]; series: { name: string; color: string; values: number[] }[]; height?: number }) {
  const ref = useRef<SVGSVGElement>(null); const [hover, setHover] = useState<number | null>(null);
  const n = labels.length; const H = height; const iw = W - L - R; const ih = H - T - B; const max = niceMax(Math.max(0, ...series.flatMap(s => s.values)));
  const slot = iw / Math.max(n, 1); const gw = slot * 0.78; const bw = gw / series.length; const gx = (i: number) => L + slot * i + (slot - gw) / 2;
  const move = (e: RPointerEvent<SVGSVGElement>) => { const r = ref.current!.getBoundingClientRect(); const vx = ((e.clientX - r.left) / r.width) * W; setHover(Math.max(0, Math.min(n - 1, Math.floor((vx - L) / slot)))); };
  return (
    <div className="chart-wrap">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Grouped bar chart. Tap a group for details." onPointerMove={move} onPointerDown={move} onPointerLeave={e => { if (e.pointerType === 'mouse') setHover(null); }} style={{ touchAction: 'pan-y' }}>
        {[0, 1, 2, 3, 4].map(k => { const tv = (max / 4) * k; const yy = T + ih - (tv / max) * ih; return (<g key={k}><line x1={L} x2={W - R} y1={yy} y2={yy} stroke="currentColor" strokeOpacity={k === 0 ? 0.3 : 0.12} />
          <text x={L - 6} y={yy + 3.5} textAnchor="end" fontSize="9.5" fill="currentColor" opacity=".6">{tv}</text></g>); })}
        {labels.map((lb, i) => (<g key={lb} opacity={hover == null || hover === i ? 1 : 0.5}>
          {series.map((s, k) => { const h = (s.values[i] / max) * ih; return <rect key={s.name} className="chart-bar" x={gx(i) + k * bw + 1} y={T + ih - h} width={Math.max(bw - 2, 2)} height={Math.max(h, s.values[i] > 0 ? 2 : 0)} rx="3" fill={s.color} style={{ transformOrigin: `${gx(i) + k * bw}px ${T + ih}px` }} />; })}
          <text x={L + slot * (i + 0.5)} y={H - 7} textAnchor="middle" fontSize="9" fill="currentColor" opacity=".6">{dayLabel(lb)}</text></g>))}
      </svg>
      {hover != null && <div className="chart-tip" style={{ left: `${Math.max(20, Math.min(80, ((L + slot * (hover + 0.5)) / W) * 100))}%` }} role="status">
        <strong>Week of {dayLabel(labels[hover])}</strong>{series.map(s => <div key={s.name}><span style={{ color: s.color }}>●</span> {s.name}: {s.values[hover]}</div>)}</div>}
    </div>);
}

/** Horizontal bars with the sample size shown, so small samples are not mistaken for strong results. */
export function HBars({ items, max = 100, unit = '%' }: { items: { label: string; value: number; note: string; low?: boolean }[]; max?: number; unit?: string }) {
  return (
    <div className="stack" style={{ gap: 12 }}>{items.map(it => (
      <div key={it.label} className="stack" style={{ gap: 4 }}>
        <div className="row"><span style={{ overflowWrap: 'anywhere' }}>{it.label}</span><strong>{it.value}{unit}</strong></div>
        <div className="meter" role="img" aria-label={`${it.label}: ${it.value}${unit}. ${it.note}`}><i className="chart-hbar" style={{ width: `${Math.min(100, (it.value / max) * 100)}%`, opacity: it.low ? 0.5 : 1 }} /></div>
        <span className="muted" style={{ fontSize: 12 }}>{it.note}{it.low ? ' · small sample' : ''}</span></div>))}</div>);
}

export function Sparkline({ values, color = AMBER, label }: { values: Pt[]; color?: string; label: string }) {
  const nums = values.filter((v): v is number => v != null); const w = 76, h = 26;
  if (nums.length < 2) return <svg width={w} height={h} role="img" aria-label={`${label}: not enough data`}><line x1="0" x2={w} y1={h / 2} y2={h / 2} stroke="currentColor" strokeOpacity=".25" strokeDasharray="3 3" /></svg>;
  const lo = Math.min(...nums), hi = Math.max(...nums), span = hi - lo || 1; const n = values.length;
  const sx = (i: number) => 2 + (i / (n - 1)) * (w - 4); const sy = (v: number) => h - 3 - ((v - lo) / span) * (h - 8);
  const segs = segments(values).filter(s => s.length > 1).map(s => monotonePath(s.map(i => [sx(i), sy(values[i] as number)] as [number, number])));
  const last = values.map((v, i) => [v, i] as const).filter(([v]) => v != null).pop()!;
  return (<svg width={w} height={h} role="img" aria-label={`${label} trend`}>{segs.map((d, i) => <path key={i} d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />)}
    <circle cx={sx(last[1])} cy={sy(last[0] as number)} r="2.6" fill={color} /></svg>);
}
