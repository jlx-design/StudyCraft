export interface Series { name: string; color: string; values: number[] }
/** Dependency-free line chart. Renders an honest empty state when every value is zero. */
export default function MiniChart({ title, labels, series }: { title: string; labels: string[]; series: Series[] }) {
  const max = Math.max(0, ...series.flatMap(s => s.values));
  if (max === 0) return (<div><h2>{title}</h2><p className="muted" style={{ marginTop: 8 }}>No activity recorded yet. This chart fills in as students use the app.</p></div>);
  const W = 320, H = 120, n = labels.length, x = (i: number) => (n === 1 ? W / 2 : (i / (n - 1)) * W), y = (v: number) => H - (v / max) * (H - 8) - 4;
  return (
    <figure style={{ margin: 0 }}>
      <h2>{title}</h2>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${title}. Peak value ${max}.`} style={{ marginTop: 12, overflow: 'visible' }}>
        <line x1="0" x2={W} y1={H - 4} y2={H - 4} stroke="var(--white-12)" />
        {series.map(s => <polyline key={s.name} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
          points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />)}
      {n <= 31 && series.map(s => s.values.map((v, i) => <circle key={`${s.name}-${i}`} cx={x(i)} cy={y(v)} r="3" fill={s.color} />))}
      </svg>
      <figcaption className="row muted" style={{ marginTop: 8 }}>
        <span>{labels[0]}</span>
        <span>{series.map(s => <span key={s.name} style={{ color: s.color, marginLeft: 10 }}>{s.name}</span>)}</span>
        <span>{labels[n - 1]}</span>
      </figcaption>
    </figure>);
}
