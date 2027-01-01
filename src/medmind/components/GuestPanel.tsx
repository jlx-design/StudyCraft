import { useState, type FormEvent } from 'react'
import { signOut, upgradeGuest } from '../lib/auth'

// Shown in Settings for guest sessions. "Create account" keeps the same user id, so progress is kept.
export default function GuestPanel() {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await upgradeGuest(email, password)
      setNotice('Check your email and tap the confirmation link. Your progress stays with this account.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="stack" style={{ gap: 12 }} aria-labelledby="guest-h">
      <h2 id="guest-h">Guest account</h2>
      <p>You are using a guest account. Create an account to keep your progress on other devices, or sign in to an account you already have.</p>
      {!open ? (
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className="btn btn--amber" onClick={() => setOpen(true)}>Create account</button>
          <button className="btn" onClick={() => signOut()}>Sign in</button>
        </div>
      ) : (
        <form className="stack" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="g-email">Email</label>
            <input id="g-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          <div className="field">
            <label htmlFor="g-pass">Password (8 characters or more)</label>
            <input id="g-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} autoComplete="new-password" required />
          </div>
          {error && <div className="error" role="alert">{error}</div>}
          {notice && <p role="status" style={{ color: 'var(--gold, var(--amber-400))' }}>{notice}</p>}
          <button className="btn btn--amber" disabled={busy || !email || password.length < 8}>{busy ? 'Working' : 'Create account'}</button>
          <button type="button" className="btn btn--ghost" onClick={() => setOpen(false)}>Cancel</button>
        </form>
      )}
      <p className="muted">Signing in to another account leaves this guest&rsquo;s progress behind.</p>
    </section>
  )
}
