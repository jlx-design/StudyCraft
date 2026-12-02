import { useState, type FormEvent } from 'react';
import { setNewPassword } from '../lib/auth';

/** Used after a reset-email link (full screen) and in Settings (embedded). */
export default function NewPassword({ embedded = false, onDone }: { embedded?: boolean; onDone?: () => void }) {
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [ok, setOk] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(null);
    if (pw.length < 8) { setError('Use at least 8 characters.'); return; }
    if (pw !== pw2) { setError('The two passwords are not the same.'); return; }
    setBusy(true);
    try { await setNewPassword(pw); setOk(true); setPw(''); setPw2(''); onDone?.(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not save the password. Try again.'); }
    finally { setBusy(false); }
  };
  const form = (
    <form className="stack" onSubmit={submit} noValidate>
      <div className="field"><label htmlFor="np1">New password</label><input id="np1" type="password" value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" /></div>
      <div className="field"><label htmlFor="np2">Repeat new password</label><input id="np2" type="password" value={pw2} onChange={e => setPw2(e.target.value)} autoComplete="new-password" /></div>
      {error && <div className="error" role="alert">{error}</div>}
      {ok && <p role="status" className="muted">Password saved.</p>}
      <button className="btn btn--amber" disabled={busy || !pw || !pw2}>{busy ? 'Saving' : 'Save new password'}</button>
    </form>);
  if (embedded) return <section className="panel stack" style={{ gap: 10 }}><h2 style={{ fontSize: 18 }}>Change password</h2>{form}</section>;
  return (
    <main className="stage"><div className="grow stack" style={{ justifyContent: 'center' }}>
      <h1>Choose a new password</h1>
      <p className="lede">You opened a reset link. Set a new password to finish.</p>
      {form}
    </div></main>);
}
