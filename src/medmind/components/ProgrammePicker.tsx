import { useState } from 'react';
import { useProgramme } from '../lib/programme';

/** Asks "Which programme are you in?" and saves the answer. `prompt` shows it as a Home card until chosen. */
export default function ProgrammePicker({ prompt = false }: { prompt?: boolean }) {
  const { programmes, slug, guest, ready, error, save } = useProgramme();
  const [pick, setPick] = useState(''); const [busy, setBusy] = useState(false); const [saved, setSaved] = useState(false);
  if (!ready || guest || programmes.length === 0) return null;
  if (prompt && slug) return null;
  const value = pick || slug || '';
  const go = async () => { if (!value) return; setBusy(true); setSaved(false); const ok = await save(value); setBusy(false); if (ok) setSaved(true); };
  const body = (
    <>
      <div className="field"><label htmlFor="prog">Which programme are you in?</label>
        <select id="prog" value={value} onChange={e => { setPick(e.target.value); setSaved(false); }}>
          <option value="" disabled>Choose your programme</option>
          {programmes.map(p => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select></div>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="row" style={{ justifyContent: 'flex-start', gap: 12 }}>
        <button className="btn btn--amber" disabled={busy || !value || value === slug} onClick={go}>{busy ? 'Saving' : 'Save'}</button>
        {saved && <span role="status" className="muted">Saved. Your subjects now match your programme.</span>}</div>
    </>);
  return prompt
    ? <section className="panel stack" style={{ gap: 10 }}><h2 style={{ fontSize: 18 }}>Set up your subjects</h2><p className="muted">Pick your programme so Learn shows the subjects for your course.</p>{body}</section>
    : <section className="stack" style={{ gap: 10 }}><h2>My programme</h2><p className="muted">Learn shows the subjects for your programme. You can still open every subject from Learn.</p>{body}</section>;
}
