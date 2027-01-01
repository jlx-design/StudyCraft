import { useState } from 'react';
import { useProgramme } from '../lib/programme';

/** Full-screen step shown once to a registered student who has not chosen a programme yet. */
export default function ProgrammeGate() {
  const { programmes, error, save } = useProgramme();
  const [pick, setPick] = useState(''); const [busy, setBusy] = useState(false);
  const go = async () => { if (!pick) return; setBusy(true); await save(pick); setBusy(false); };
  return (
    <main className="stage">
      <div className="stack" style={{ gap: 'var(--space-5)' }}>
        <h1>Welcome to StudyCraft</h1>
        <p className="lede" style={{ color: 'inherit' }}>Which programme are you in? We will show the subjects for your course. You can change this later in Settings.</p>
        <div className="stack" role="radiogroup" aria-label="Programme" style={{ gap: 10 }}>
          {programmes.map(p => <button key={p.slug} role="radio" aria-checked={pick === p.slug} className="opt" data-state={pick === p.slug ? 'correct' : undefined} onClick={() => setPick(p.slug)}><span>{p.name}</span></button>)}
        </div>
        {error && <div className="error" role="alert">{error}</div>}
        <button className="btn btn--amber" disabled={!pick || busy} onClick={go}>{busy ? 'Saving' : 'Continue'}</button>
      </div>
    </main>);
}
