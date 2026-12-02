import { useId } from 'react';
import { Award, BookOpenCheck, Brain, Flame, GraduationCap, Layers, Stethoscope, Swords, Target, TrendingUp, Trophy, Users } from 'lucide-react';

interface Metal { light: string; mid: string; dark: string; deep: string }
export const METAL: Record<string, Metal> = {
  bronze: { light: '#F6C08C', mid: '#C98544', dark: '#8F5424', deep: '#5B330F' },
  silver: { light: '#FFFFFF', mid: '#CDD4DF', dark: '#929DAF', deep: '#5D697C' },
  gold: { light: '#FFF2B0', mid: '#F3C437', dark: '#B98610', deep: '#7A5504' },
  platinum: { light: '#F4FDFF', mid: '#BBD9E7', dark: '#7098AE', deep: '#3F6479' },
  diamond: { light: '#FFFFFF', mid: '#C4B3FF', dark: '#7A5CE8', deep: '#3D2CA0' },
};
// Service-ribbon colours, one per category, like real decorations
const RIBBON: Record<string, string> = { Quizzes: '#2447C9', Knowledge: '#6A3FC4', Accuracy: '#C23B3B', Streaks: '#D9741C', Levels: '#1F8A4C', 'Speed Race': '#0F8C9B',
  'Clinical Cases': '#A8243F', Topics: '#3B4BB8', Community: '#C2478B', Bonanza: '#B8860B', Courses: '#0B7A75' };
const ICONS: Record<string, typeof Award> = { Quizzes: GraduationCap, Knowledge: Brain, Accuracy: Target, Streaks: Flame, Levels: TrendingUp, 'Speed Race': Swords, 'Clinical Cases': Stethoscope, Topics: Layers, Community: Users, Bonanza: Trophy, Courses: BookOpenCheck };
export const TIER_LABEL: Record<string, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum', diamond: 'Diamond' };

const CX = 50, CY = 84;
const pt = (r: number, deg: number) => { const a = (deg * Math.PI) / 180; return [CX + r * Math.cos(a), CY + r * Math.sin(a)] as const; };
const f = (n: number) => n.toFixed(2);
// A parallelogram strap and a band across its width
const STRAP = { l: { tl: [24, 0], tr: [42, 0], br: [60, 48], bl: [42, 48] }, r: { tl: [58, 0], tr: [76, 0], br: [58, 48], bl: [40, 48] } } as const;
type P = readonly [number, number] | readonly number[];
const lerp = (a: P, b: P, t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const band = (s: typeof STRAP.l | typeof STRAP.r, t0: number, t1: number) => [lerp(s.tl, s.tr, t0), lerp(s.tl, s.tr, t1), lerp(s.bl, s.br, t1), lerp(s.bl, s.br, t0)].map(p => `${f(p[0])},${f(p[1])}`).join(' ');
const quad = (s: typeof STRAP.l | typeof STRAP.r) => [s.tl, s.tr, s.br, s.bl].map(p => `${p[0]},${p[1]}`).join(' ');

function leaves(side: 'l' | 'r') {
  return Array.from({ length: 8 }, (_, i) => {
    const t = i / 7; const th = side === 'l' ? 108 + t * 100 : 72 - t * 100; const [x, y] = pt(21.5, th);
    const rot = (side === 'l' ? th + 90 : th - 90) + (i % 2 ? 32 : -32); return { x, y, rot, s: 1 - t * 0.22 };
  });
}

/** A medal hanging from a ribbon, drawn like struck metal: reeded edge, bevelled rim, recessed field, laurel wreath and an embossed emblem. */
export default function Medal({ tier, category, size = 64, locked = false }: { tier: string; category: string; size?: number; locked?: boolean }) {
  const m = METAL[tier] ?? METAL.bronze; const Ico = ICONS[category] ?? Award; const uid = useId().replace(/:/g, ''); const id = (n: string) => `${uid}${n}`;
  const rib = RIBBON[category] ?? '#2447C9'; const detail = size >= 48; const h = size * 1.24; const diamond = tier === 'diamond';
  const lockedTone = 'rgba(128,128,160,';
  const oct = Array.from({ length: 8 }, (_, k) => pt(37.5, 22.5 + k * 45));
  return (
    <span className="medal" style={{ width: size, height: h }} role="img" aria-label={`${TIER_LABEL[tier] ?? ''} medal${locked ? ', not earned yet' : ''}`}>
      <svg viewBox="0 0 100 124" width={size} height={h} aria-hidden>
        <defs>
          <linearGradient id={id('rim')} x1=".12" y1=".05" x2=".88" y2=".95"><stop offset="0" stopColor={m.light} /><stop offset=".28" stopColor={m.mid} /><stop offset=".55" stopColor={m.dark} /><stop offset=".8" stopColor={m.mid} /><stop offset="1" stopColor={m.light} /></linearGradient>
          <radialGradient id={id('fld')} cx=".38" cy=".32" r=".85"><stop offset="0" stopColor={m.mid} /><stop offset=".72" stopColor={m.dark} /><stop offset="1" stopColor={m.deep} /></radialGradient>
          <radialGradient id={id('gem')} cx=".4" cy=".35" r=".8"><stop offset="0" stopColor="#FFFFFF" /><stop offset=".45" stopColor={m.mid} /><stop offset="1" stopColor={m.dark} /></radialGradient>
          <linearGradient id={id('bvA')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset="1" stopColor="#000" stopOpacity=".4" /></linearGradient>
          <linearGradient id={id('bvB')} x1="1" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#fff" stopOpacity=".7" /><stop offset="1" stopColor="#000" stopOpacity=".45" /></linearGradient>
          <linearGradient id={id('shn')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".34" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
          <linearGradient id={id('rs')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".3" /></linearGradient>
          <radialGradient id={id('shd')} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#000" stopOpacity=".34" /><stop offset=".7" stopColor="#000" stopOpacity=".22" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
          <pattern id={id('wv')} width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 .5H2.2M.5 0V2.2" stroke="#000" strokeOpacity=".2" strokeWidth=".55" /></pattern>
          <clipPath id={id('clp')}><circle cx={CX} cy={CY} r="28" /></clipPath>
        </defs>

        {!locked && <circle cx="52" cy="88" r="39" fill={`url(#${id('shd')})`} />}

        {/* ribbon: right strap first, then the left one over it */}
        {([STRAP.r, STRAP.l] as const).map((s, i) => (
          <g key={i}>
            <polygon points={quad(s)} fill={locked ? `${lockedTone}.28)` : rib} />
            {!locked && <>
              <polygon points={quad(s)} fill={`url(#${id('wv')})`} /><polygon points={quad(s)} fill={`url(#${id('rs')})`} />
              <polygon points={band(s, 0.1, 0.18)} fill="#fff" opacity=".92" /><polygon points={band(s, 0.82, 0.9)} fill="#fff" opacity=".92" />
              <polygon points={band(s, 0.44, 0.56)} fill={m.mid} opacity=".95" />
              <polygon points={quad(s)} fill="none" stroke="#000" strokeOpacity=".28" strokeWidth=".6" />
            </>}
          </g>))}

        {/* suspension ring */}
        <circle cx={CX} cy="47.5" r="5.2" fill="none" stroke={locked ? `${lockedTone}.5)` : `url(#${id('rim')})`} strokeWidth="2.3" />
        {!locked && <circle cx={CX} cy="47.5" r="3.9" fill="none" stroke={m.deep} strokeOpacity=".5" strokeWidth=".6" />}

        {locked ? (<>
          <circle cx={CX} cy={CY} r="34" fill={`${lockedTone}.16)`} stroke={`${lockedTone}.5)`} strokeWidth="1.2" strokeDasharray="2.4 2.4" />
          <circle cx={CX} cy={CY} r="27" fill="none" stroke={`${lockedTone}.28)`} strokeWidth=".8" />
          <g transform={`translate(${CX - 12},${CY - 12})`}><Ico size={24} color={`${lockedTone}.6)`} strokeWidth={1.8} /></g>
        </>) : (<>
          {diamond ? (<>
            {oct.map((p, k) => { const q = oct[(k + 1) % 8]; const shade = [m.light, m.mid, m.dark, m.mid, m.light, m.mid, m.dark, m.mid][k];
              return <polygon key={k} points={`${CX},${CY} ${f(p[0])},${f(p[1])} ${f(q[0])},${f(q[1])}`} fill={shade} stroke="#fff" strokeOpacity=".55" strokeWidth=".5" />; })}
            <polygon points={oct.map(p => `${f(p[0])},${f(p[1])}`).join(' ')} fill="none" stroke={m.deep} strokeOpacity=".6" strokeWidth=".9" />
            <circle cx={CX} cy={CY} r="29" fill={`url(#${id('gem')})`} stroke="#fff" strokeOpacity=".8" strokeWidth="1" />
          </>) : (<>
            <circle cx={CX} cy={CY} r="34" fill={`url(#${id('rim')})`} stroke={m.deep} strokeOpacity=".55" strokeWidth=".8" />
            {detail && <circle cx={CX} cy={CY} r="32.6" fill="none" stroke={m.deep} strokeOpacity=".38" strokeWidth="1.5" strokeDasharray="1.1 1.1" />}
            {detail && <><circle cx={CX} cy={CY} r="30.2" fill="none" stroke={`url(#${id('bvA')})`} strokeWidth="1" /><circle cx={CX} cy={CY} r="29" fill="none" stroke={`url(#${id('bvB')})`} strokeWidth=".9" /></>}
            {tier === 'platinum' && <circle cx={CX} cy={CY} r="31.4" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth=".6" />}
            <circle cx={CX} cy={CY} r="28" fill={`url(#${id('fld')})`} />
          </>)}

          {detail && <g stroke={m.light} strokeOpacity=".12" strokeWidth=".5">
            {Array.from({ length: 36 }, (_, k) => { const [x1, y1] = pt(9, k * 10); const [x2, y2] = pt(26, k * 10); return <line key={k} x1={f(x1)} y1={f(y1)} x2={f(x2)} y2={f(y2)} />; })}
            <circle cx={CX} cy={CY} r="25.6" fill="none" stroke={m.deep} strokeOpacity=".3" /></g>}

          {detail && (['l', 'r'] as const).map(side => {
            const [x1, y1] = pt(21.5, side === 'l' ? 100 : 80); const [x2, y2] = pt(21.5, side === 'l' ? 215 : -35);
            return (<g key={side}>
              <path d={`M${f(x1)} ${f(y1)}A21.5 21.5 0 0 ${side === 'l' ? 1 : 0} ${f(x2)} ${f(y2)}`} fill="none" stroke={m.deep} strokeOpacity=".7" strokeWidth=".9" strokeLinecap="round" />
              {leaves(side).map((lf, k) => <ellipse key={k} cx={f(lf.x)} cy={f(lf.y)} rx={f(4.4 * lf.s)} ry={f(1.8 * lf.s)} transform={`rotate(${f(lf.rot)} ${f(lf.x)} ${f(lf.y)})`} fill={m.light} fillOpacity=".92" stroke={m.deep} strokeOpacity=".45" strokeWidth=".4" />)}</g>);
          })}

          {/* embossed emblem: shadow below, body, thin highlight above */}
          <g transform={`translate(${CX - 11.1},${CY - 11.1})`} style={{ opacity: 0.6 }}><Ico size={24} color={m.deep} strokeWidth={2.2} /></g>
          <g transform={`translate(${CX - 12},${CY - 12})`}><Ico size={24} color={m.light} strokeWidth={2} /></g>
          <g transform={`translate(${CX - 12.5},${CY - 12.5})`} style={{ opacity: 0.75 }}><Ico size={24} color="#fff" strokeWidth={0.8} /></g>

          <g clipPath={`url(#${id('clp')})`}><polygon className="sheen" points="30,54 48,54 36,116 18,116" fill={`url(#${id('shn')})`} /></g>
          <path d={`M${f(pt(31.5, 205)[0])} ${f(pt(31.5, 205)[1])}A31.5 31.5 0 0 1 ${f(pt(31.5, 265)[0])} ${f(pt(31.5, 265)[1])}`} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2.2" strokeLinecap="round" />
          <path d={`M${f(pt(31.5, 20)[0])} ${f(pt(31.5, 20)[1])}A31.5 31.5 0 0 1 ${f(pt(31.5, 52)[0])} ${f(pt(31.5, 52)[1])}`} fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="1.6" strokeLinecap="round" />
          {diamond && <path d="M68 62l1.6 4.2 4.2 1.6-4.2 1.6L68 73.6l-1.6-4.2-4.2-1.6 4.2-1.6z" fill="#fff" opacity=".95" />}
          {/* loop the ring passes through */}
          <rect x="45" y="48.5" width="10" height="8" rx="3" fill={`url(#${id('rim')})`} stroke={m.deep} strokeOpacity=".6" strokeWidth=".7" />
          <circle cx={CX} cy="52.5" r="1.7" fill={m.deep} fillOpacity=".75" />
        </>)}
      </svg>
    </span>);
}
