// Original schematic diagrams drawn for StudyCraft. They are simplified teaching diagrams, not real images of patients.
const AMBER = '#F7C948';
type Kind = 'root' | 'trunk' | 'div' | 'cord' | 'branch';
const N: Record<string, { x: number; y: number; label: string; kind: Kind }> = {
  C5: { x: 26, y: 30, label: 'C5', kind: 'root' }, C6: { x: 26, y: 80, label: 'C6', kind: 'root' }, C7: { x: 26, y: 130, label: 'C7', kind: 'root' },
  C8: { x: 26, y: 180, label: 'C8', kind: 'root' }, T1: { x: 26, y: 230, label: 'T1', kind: 'root' },
  UT: { x: 100, y: 55, label: 'Upper', kind: 'trunk' }, MT: { x: 100, y: 130, label: 'Middle', kind: 'trunk' }, LT: { x: 100, y: 205, label: 'Lower', kind: 'trunk' },
  UA: { x: 168, y: 38, label: '', kind: 'div' }, UP: { x: 168, y: 72, label: '', kind: 'div' }, MA: { x: 168, y: 113, label: '', kind: 'div' },
  MP: { x: 168, y: 147, label: '', kind: 'div' }, LA: { x: 168, y: 188, label: '', kind: 'div' }, LP: { x: 168, y: 222, label: '', kind: 'div' },
  LAT: { x: 236, y: 75, label: 'Lateral', kind: 'cord' }, POST: { x: 236, y: 148, label: 'Posterior', kind: 'cord' }, MED: { x: 236, y: 215, label: 'Medial', kind: 'cord' },
  MC: { x: 318, y: 30, label: 'Musculocut.', kind: 'branch' }, MEDIAN: { x: 318, y: 92, label: 'Median', kind: 'branch' }, AX: { x: 318, y: 140, label: 'Axillary', kind: 'branch' },
  RAD: { x: 318, y: 188, label: 'Radial', kind: 'branch' }, ULNAR: { x: 318, y: 238, label: 'Ulnar', kind: 'branch' },
};
const E: [string, string][] = [['C5', 'UT'], ['C6', 'UT'], ['C7', 'MT'], ['C8', 'LT'], ['T1', 'LT'], ['UT', 'UA'], ['UT', 'UP'], ['MT', 'MA'], ['MT', 'MP'], ['LT', 'LA'], ['LT', 'LP'],
  ['UA', 'LAT'], ['MA', 'LAT'], ['UP', 'POST'], ['MP', 'POST'], ['LP', 'POST'], ['LA', 'MED'], ['LAT', 'MC'], ['LAT', 'MEDIAN'], ['MED', 'MEDIAN'], ['MED', 'ULNAR'], ['POST', 'AX'], ['POST', 'RAD']];
const PATH: Record<string, string[]> = {
  axillary: ['C5', 'C6', 'UT', 'UP', 'POST', 'AX'],
  radial: ['C5', 'C6', 'C7', 'C8', 'T1', 'UT', 'MT', 'LT', 'UP', 'MP', 'LP', 'POST', 'RAD'],
  median: ['C5', 'C6', 'C7', 'C8', 'T1', 'UT', 'MT', 'LT', 'UA', 'MA', 'LA', 'LAT', 'MED', 'MEDIAN'],
  ulnar: ['C8', 'T1', 'LT', 'LA', 'MED', 'ULNAR'],
};
const SIZE: Record<Kind, [number, number]> = { root: [0, 0], trunk: [58, 24], div: [0, 0], cord: [66, 22], branch: [78, 24] };
const DY = 22;

function Plexus({ nerve }: { nerve: string }) {
  const hi = new Set(PATH[nerve] ?? []);
  const cols: [string, number][] = [['Roots', 26], ['Trunks', 100], ['Divisions', 168], ['Cords', 236], ['Branches', 318]];
  return (
    <svg viewBox="0 0 360 290" width="100%" role="img" aria-label={`Schematic of the brachial plexus with the ${nerve} nerve pathway highlighted`}>
      {cols.map(([t, x]) => <text key={t} x={x} y={12} textAnchor="middle" fontSize="10" fill="currentColor" opacity=".6">{t}</text>)}
      {E.map(([a, b]) => { const on = hi.has(a) && hi.has(b);
        return <line key={a + b} x1={N[a].x} y1={N[a].y + DY} x2={N[b].x} y2={N[b].y + DY} stroke={on ? AMBER : 'currentColor'} strokeOpacity={on ? 1 : 0.28} strokeWidth={on ? 3 : 1.5} strokeLinecap="round" />; })}
      {Object.entries(N).map(([id, n]) => { const on = hi.has(id); const [w, h] = SIZE[n.kind]; const y = n.y + DY;
        const fill = on ? AMBER : 'rgba(128,128,160,.22)'; const stroke = on ? AMBER : 'currentColor'; const tc = on ? '#05063F' : 'currentColor';
        if (n.kind === 'div') return <circle key={id} cx={n.x} cy={y} r={5} fill={fill} stroke={stroke} strokeOpacity={on ? 1 : 0.4} />;
        return (<g key={id}>{n.kind === 'root' ? <circle cx={n.x} cy={y} r={13} fill={fill} stroke={stroke} strokeOpacity={on ? 1 : 0.4} /> : <rect x={n.x - w / 2} y={y - h / 2} width={w} height={h} rx={7} fill={fill} stroke={stroke} strokeOpacity={on ? 1 : 0.4} />}
          <text x={n.x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight={on ? 700 : 500} fill={tc}>{n.label}</text></g>); })}
    </svg>);
}

function Knee() {
  const line = { stroke: 'currentColor', strokeOpacity: 0.55, strokeWidth: 3, strokeLinecap: 'round' as const };
  return (
    <svg viewBox="0 0 300 300" width="100%" role="img" aria-label="Schematic of the right knee from the front with the anterior cruciate ligament highlighted">
      <g fill="rgba(128,128,160,.22)" stroke="currentColor" strokeOpacity=".45">
        <rect x="105" y="8" width="90" height="62" rx="10" /><circle cx="128" cy="95" r="34" /><circle cx="172" cy="95" r="34" />
        <rect x="92" y="150" width="116" height="22" rx="8" /><rect x="120" y="172" width="60" height="120" rx="8" /><ellipse cx="98" cy="188" rx="12" ry="16" />
      </g>
      <ellipse cx="118" cy="146" rx="22" ry="6" fill="currentColor" opacity=".35" /><ellipse cx="182" cy="146" rx="22" ry="6" fill="currentColor" opacity=".35" />
      <line x1="100" y1="92" x2="98" y2="174" {...line} /><line x1="200" y1="92" x2="196" y2="196" {...line} />
      <line x1="154" y1="108" x2="142" y2="148" {...line} />
      <line x1="146" y1="108" x2="158" y2="148" stroke={AMBER} strokeWidth="6" strokeLinecap="round" />
      <text x="40" y="96" fontSize="11" fill="currentColor" opacity=".7" textAnchor="middle">LCL</text><text x="258" y="96" fontSize="11" fill="currentColor" opacity=".7" textAnchor="middle">MCL</text>
      <text x="40" y="20" fontSize="10" fill="currentColor" opacity=".6" textAnchor="middle">Lateral</text><text x="258" y="20" fontSize="10" fill="currentColor" opacity=".6" textAnchor="middle">Medial</text>
      <text x="150" y="292" fontSize="10" fill="currentColor" opacity=".6" textAnchor="middle">Tibia</text><text x="150" y="40" fontSize="10" fill="currentColor" opacity=".6" textAnchor="middle">Femur</text>
    </svg>);
}

function Sciatic() {
  const box = (x: number, y: number, w: number, label: string, on: boolean) => (
    <g key={label}><rect x={x} y={y} width={w} height={30} rx={8} fill={on ? AMBER : 'rgba(128,128,160,.22)'} stroke={on ? AMBER : 'currentColor'} strokeOpacity={on ? 1 : 0.4} />
      <text x={x + w / 2} y={y + 19} textAnchor="middle" fontSize="10.5" fontWeight={on ? 700 : 500} fill={on ? '#05063F' : 'currentColor'}>{label}</text></g>);
  const ln = (x1: number, y1: number, x2: number, y2: number, on: boolean) => <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on ? AMBER : 'currentColor'} strokeOpacity={on ? 1 : 0.3} strokeWidth={on ? 3 : 1.5} strokeLinecap="round" />;
  const note = (x: number, y: number, t: string) => <text x={x} y={y} textAnchor="middle" fontSize="9.5" fill="currentColor" opacity=".7">{t}</text>;
  return (
    <svg viewBox="0 0 330 250" width="100%" role="img" aria-label="Schematic of the sciatic nerve dividing into tibial and common fibular branches, with the common fibular pathway highlighted">
      {ln(165, 38, 62, 100, false)}{ln(165, 38, 245, 100, true)}{ln(245, 130, 170, 180, true)}{ln(245, 130, 272, 180, true)}
      {box(105, 8, 120, 'Sciatic nerve (L4 to S3)', true)}{box(12, 100, 100, 'Tibial nerve', false)}{box(175, 100, 140, 'Common fibular nerve', true)}
      {box(122, 180, 96, 'Superficial fibular', true)}{box(224, 180, 96, 'Deep fibular', true)}
      {note(62, 146, 'Plantarflexion, inversion')}{note(170, 226, 'Eversion, lateral leg skin')}{note(272, 226, 'Dorsiflexion, toe extension')}
    </svg>);
}

const CAPTION: Record<string, string> = {
  plexus: 'Schematic of the brachial plexus. The amber pathway shows where the nerve in this case comes from.',
  knee: 'Schematic of the right knee, front view. The amber line is the anterior cruciate ligament.',
  sciatic: 'Schematic of the sciatic nerve and its branches. The amber pathway is the common fibular nerve.',
};
export default function CaseDiagram({ kind }: { kind: string }) {
  const [type, arg] = kind.split(':');
  return (
    <figure style={{ margin: 0 }} className="diagram">
      {type === 'plexus' ? <Plexus nerve={arg} /> : type === 'knee' ? <Knee /> : type === 'sciatic' ? <Sciatic /> : null}
      <figcaption className="muted" style={{ marginTop: 8 }}>{CAPTION[type]} This is a simplified teaching drawing.</figcaption>
    </figure>);
}
