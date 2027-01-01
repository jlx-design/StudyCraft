import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { signIn, signUp, signInGuest, resetPassword } from '../lib/auth';

type Mode = 'signin' | 'signup' | 'reset';
export default function Auth() {
  const [mode, setMode] = useState<Mode>('signup');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [name, setName] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null); const [notice, setNotice] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>, ok?: string) => {
    setBusy(true); setError(null); setNotice(null);
    try { await fn(); if (ok) setNotice(ok); } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'); }
    finally { setBusy(false); }
  };
  const submit = (e: FormEvent) => { e.preventDefault();
    if (mode === 'signin') run(() => signIn(email, password));
    else if (mode === 'signup') run(() => signUp(email, password, name.trim()), 'Check your email to confirm your account, then sign in.');
    else run(() => resetPassword(email), 'If that email has an account, a reset link is on its way.'); };

  return (
    <main className="stage">
      <div className="grow stack" style={{ justifyContent: 'center' }}>
        <h1>{mode === 'signup' ? 'Create your account' : mode === 'signin' ? 'Welcome back' : 'Reset your password'}</h1>
        <p className="lede">An account keeps your progress across devices. You can also start as a guest.</p>
        <form className="stack" onSubmit={submit} noValidate>
          {mode === 'signup' && <div className="field"><label htmlFor="n">Display name</label>
            <input id="n" value={name} onChange={e => setName(e.target.value)} autoComplete="name" maxLength={60} /></div>}
          <div className="field"><label htmlFor="e">Email</label>
            <input id="e" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></div>
          {mode !== 'reset' && <div className="field"><label htmlFor="p">Password</label>
            <input id="p" type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required /></div>}
          {error && <div className="error" role="alert">{error}</div>}
          {notice && <p role="status" style={{ color: 'var(--gold, var(--amber-400))' }}>{notice}</p>}
          <button className="btn btn--amber" disabled={busy || !email || (mode !== 'reset' && password.length < 8)}>
            {busy ? 'Working' : mode === 'signup' ? 'Create account' : mode === 'signin' ? 'Sign in' : 'Send reset link'}</button>
        </form>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {mode !== 'signin' && <button className="btn btn--ghost" onClick={() => setMode('signin')}>I have an account</button>}
          {mode !== 'signup' && <button className="btn btn--ghost" onClick={() => setMode('signup')}>Create an account</button>}
          {mode === 'signin' && <button className="btn btn--ghost" onClick={() => setMode('reset')}>Forgot password</button>}
        </div>
      </div>
      <button className="btn" disabled={busy} onClick={() => run(signInGuest)}>Continue as guest</button>
      <p className="muted" style={{ marginTop: 'var(--space-3)' }}>Guest progress stays on this account until you sign out. Create an account later to keep it.</p>
      <p className="muted" style={{ marginTop: 8 }}>By continuing you agree to the <Link to="/terms" style={{ color: 'var(--gold, var(--amber-400))' }}>Terms of Use</Link> and the <Link to="/privacy" style={{ color: 'var(--gold, var(--amber-400))' }}>Privacy Policy</Link>.</p>
    </main>);
}
