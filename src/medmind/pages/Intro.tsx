import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import Logo from '../components/Logo';

const STEPS = [
  { title: 'Build your foundation', body: 'Explore health, science and technology subjects through structured revision, essential concepts, diagrams, and concise summaries.' },
  { title: 'Strengthen your knowledge', body: 'Use active recall, challenging questions, and targeted revision to identify weaknesses and build lasting understanding.' },
  { title: 'Challenge your limits', body: 'Race against real students, challenge friends, and test your knowledge in competitive learning battles.' },
];

export default function Intro({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(-1); // -1 = splash
  if (i === -1) return (
    <main className="stage">
      <div className="grow stack splash splash-c" style={{ justifyContent: 'center' }}>
        <div className="orbit"><svg className="rings" viewBox="0 0 260 260" aria-hidden>
          <circle className="ring" cx="130" cy="130" r="122" fill="none" stroke="rgba(255,255,255,.4)" strokeWidth="2" strokeLinecap="round" strokeDasharray="150 620" />
          <circle className="ring r2" cx="130" cy="130" r="100" fill="none" stroke="rgba(152,178,250,.55)" strokeWidth="2" strokeLinecap="round" strokeDasharray="90 540" /></svg>
          <Logo size={104} /></div>
        <h1>StudyCraft</h1>
        <h2 style={{ color: 'var(--gold, var(--amber-400))' }}>Learn. Master. Compete.</h2>
        <p className="lede">Your knowledge is your greatest asset. Build it, test it, and master it.</p>
      </div>
      <button className="btn btn--amber" onClick={() => setI(0)}>Get started</button>
    </main>);
  const s = STEPS[i], last = i === STEPS.length - 1;
  return (
    <main className="stage">
      <div className="row" style={{ marginBottom: 'var(--space-5)' }}>
        <strong style={{ fontFamily: 'var(--font-display)' }}>StudyCraft</strong>
        <button className="btn btn--ghost" style={{ minHeight: 44 }} onClick={onDone}>Skip</button>
      </div>
      <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={i + 1} aria-label="Introduction progress">
        {STEPS.map((_, n) => <i key={n} className={n < i ? 'on' : n === i ? 'cur' : ''} />)}
      </div>
      <div className="grow stack" style={{ justifyContent: 'center' }} key={i}>
        <p className="muted">{i + 1} of {STEPS.length}</p>
        <h1>{s.title}</h1>
        <p className="lede">{s.body}</p>
      </div>
      <div className="row">
        <button className="btn btn--ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
        <button className="btn" onClick={() => (last ? onDone() : setI(i + 1))}>
          {last ? 'Continue' : 'Next'} <ArrowRight size={18} style={{ verticalAlign: -3, marginLeft: 6 }} aria-hidden />
        </button>
      </div>
    </main>);
}
