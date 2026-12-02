import type { ReactNode } from 'react';
import { Sparkline, type Pt } from './charts';

export type Delta = { text: string; dir: 'up' | 'down' | 'flat' } | null;
export const today = () => new Date().toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const pct = (cur: number | null | undefined, prev: number | null | undefined): Delta => {
  if (cur == null || prev == null) return null;
  if (prev === 0) return cur === 0 ? { text: '0%', dir: 'flat' } : { text: 'new', dir: 'up' };
  const v = ((cur - prev) / prev) * 100; return { text: `${v > 0 ? '+' : ''}${v.toFixed(0)}%`, dir: v > 0.5 ? 'up' : v < -0.5 ? 'down' : 'flat' };
};
export const pts = (cur: number | null | undefined, prev: number | null | undefined): Delta => {
  if (cur == null || prev == null) return null; const v = cur - prev;
  return { text: `${v > 0 ? '+' : ''}${v.toFixed(1)} pts`, dir: v > 0.05 ? 'up' : v < -0.05 ? 'down' : 'flat' };
};
export const DeltaTag = ({ d, suffix = '' }: { d: Delta; suffix?: string }) => d
  ? <span className={`delta delta-${d.dir}`}>{d.dir === 'up' ? '▲ ' : d.dir === 'down' ? '▼ ' : '– '}{d.text}{suffix}</span>
  : <span className="muted" style={{ fontSize: 12 }}>no comparison yet</span>;
export function StatCard({ label, value, sub, delta, deltaSuffix, spark, color }: { label: string; value: string; sub?: string; delta?: Delta; deltaSuffix?: string; spark?: Pt[]; color?: string }) {
  return (
    <div className="panel stack" style={{ padding: 14, gap: 6 }}>
      <p className="muted">{label}</p>
      <div className="stat-top"><strong style={{ fontFamily: 'var(--font-display)', fontSize: 24, lineHeight: 1.1 }}>{value}</strong>{spark && <Sparkline values={spark} color={color} label={label} />}</div>
      {delta !== undefined && <DeltaTag d={delta} suffix={deltaSuffix} />}
      {sub && <span className="muted" style={{ fontSize: 12 }}>{sub}</span>}
    </div>);
}
export const Block = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="panel stack" style={{ gap: 10 }}><h2 style={{ fontSize: 18 }}>{title}</h2>{note && <p className="muted" style={{ fontSize: 12 }}>{note}</p>}{children}</section>);
