import { useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteAccount, signOut } from '../lib/auth';
import GuestPanel from '../components/GuestPanel';
import ProgrammePicker from '../components/ProgrammePicker';
import NewPassword from './NewPassword';
import type { ThemePref } from '../lib/useTheme';
import { playCorrect, setSoundOn, soundOn, unlockAudio } from '../lib/sound';

const OPTIONS: [ThemePref, string][] = [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']];

function DeleteAccount({ isGuest }: { isGuest: boolean }) {
  const [open, setOpen] = useState(false); const [text, setText] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const remove = async () => {
    setBusy(true); setError(null);
    try { await deleteAccount(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.'); setBusy(false); }
  };
  return (
    <section className="stack" style={{ gap: 8 }}>
      <h2>Delete my account</h2>
      <p className="muted">{isGuest ? 'This removes your guest account and its progress.' : 'This permanently removes your account, profile, photo, progress, messages, comments and likes.'} It cannot be undone.</p>
      {!open
        ? <button className="btn btn--ghost" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={() => setOpen(true)}>I want to delete my account</button>
        : (<div className="stack" style={{ gap: 12 }}>
            <div className="field"><label htmlFor="del">Type DELETE to confirm</label>
              <input id="del" value={text} onChange={e => setText(e.target.value)} autoCapitalize="characters" autoComplete="off" /></div>
            {error && <div className="error" role="alert">{error}</div>}
            <div className="row" style={{ justifyContent: 'flex-start', gap: 12 }}>
              <button className="btn btn--amber" disabled={busy || text.trim() !== 'DELETE'} onClick={remove}>{busy ? 'Deleting' : 'Delete everything'}</button>
              <button className="btn btn--ghost" disabled={busy} onClick={() => { setOpen(false); setText(''); setError(null); }}>Cancel</button>
            </div>
          </div>)}
    </section>);
}

export default function Settings({ pref, onTheme, isAdmin = false, isGuest = false }: { pref: ThemePref; onTheme: (p: ThemePref) => void; isAdmin?: boolean; isGuest?: boolean }) {
  const [sound, setSound] = useState(soundOn());
  const pickSound = (on: boolean) => { setSoundOn(on); setSound(on); if (on) { unlockAudio(); playCorrect(); } };
  return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}>
      <h1>Settings</h1>
      {isGuest && <GuestPanel />}
      {!isGuest && <ProgrammePicker />}
        {!isGuest && <NewPassword embedded />}
      <section className="stack" style={{ gap: 12 }} aria-labelledby="sound-h">
        <h2 id="sound-h">Quiz sounds</h2>
        <div className="seg" role="radiogroup" aria-label="Quiz sounds">
          <button role="radio" aria-checked={sound} onClick={() => pickSound(true)}>On</button>
          <button role="radio" aria-checked={!sound} onClick={() => pickSound(false)}>Off</button></div>
        <p className="muted">A click and a ding for a correct answer, a soft tone for a wrong one. Saved on this device.</p>
      </section>
      <section className="stack" style={{ gap: 12 }} aria-labelledby="theme-h">
        <h2 id="theme-h">Theme</h2>
        <div className="seg" role="radiogroup" aria-label="Theme">
          {OPTIONS.map(([k, label]) => (
            <button key={k} role="radio" aria-checked={pref === k} onClick={() => onTheme(k)}>{label}</button>))}
        </div>
        <p className="muted">System follows your device setting. More themes unlock on your profile as you level up.</p>
      </section>
      <section className="stack" style={{ gap: 8 }}>
        <h2>About StudyCraft</h2>
        <p>StudyCraft is a learning app for students in medicine, dentistry, nursing, midwifery, pharmacy, physiotherapy, medical laboratory science, computer science, engineering and more. It is designed to make learning more interactive, challenging, and engaging. By combining structured learning, intelligent quizzes, clinical reasoning, and competitive challenges, StudyCraft helps students strengthen their knowledge and track their progress.</p>
      </section>
      <section className="stack" style={{ gap: 8 }}>
        <h2>Meet the developer</h2>
        <p>StudyCraft is built and maintained by Joshua Likem Nyoape, founder of JLn Organization, which provides digital solutions. Joshua made it to give students one place to learn, practise and compete, with progress tracking that only ever shows real results.</p>
        <p className="muted">Developed by Joshua Likem Nyoape.</p>
        <p className="muted">© 2026–2027 Joshua Likem Nyoape. All rights reserved.</p>
      </section>
      <section className="stack" style={{ gap: 8 }}>
        <h2>Privacy and terms</h2>
        <p className="muted">StudyCraft records simple usage counts, such as when the app is opened and which quizzes are completed. Read how your data is used and the rules for using StudyCraft.</p>
        <div className="row" style={{ justifyContent: 'flex-start', gap: 20 }}>
          <Link to="/privacy" style={{ color: 'var(--gold, var(--amber-400))' }}>Privacy Policy</Link>
          <Link to="/terms" style={{ color: 'var(--gold, var(--amber-400))' }}>Terms of Use</Link>
        </div>
      </section>
      {isAdmin && <Link to="/admin" className="btn" style={{ alignSelf: 'flex-start', textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Open admin panel</Link>}
      <button className="btn btn--ghost" style={{ alignSelf: 'flex-start' }} onClick={signOut}>Sign out</button>
      <DeleteAccount isGuest={isGuest} />
    </div>);
}
