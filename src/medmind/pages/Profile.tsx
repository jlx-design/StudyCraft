import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, Lock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { MAX_LEVEL, THEMES, xpForLevel, type ThemeId } from '../lib/themes';
import { useProgress } from '../lib/progress';
import Avatar from '../components/Avatar';
import { avatarSrc } from '../lib/avatar';

interface Me { id: string; avatar: string | null; allow_messages: boolean; username: string | null; display_name: string | null; about: string | null; discoverable: boolean; is_guest: boolean; xp: number; level: number;
  level_xp: number; next_level_xp: number; rank: string; followers: number; following: number; friends: number; quizzes: number }
interface ThemeCtl { pref: ThemeId; set: (p: ThemeId) => void }

export default function Profile({ theme }: { theme: ThemeCtl }) {
  const prog = useProgress().data;
  const [me, setMe] = useState<Me | null>(null); const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(''); const [username, setUsername] = useState(''); const [about, setAbout] = useState(''); const [disc, setDisc] = useState(true); const [allowMsg, setAllowMsg] = useState(true);
  const [photoBusy, setPhotoBusy] = useState(false); const [photoError, setPhotoError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [formError, setFormError] = useState<string | null>(null); const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase!.rpc('get_my_profile');
    if (e) { setError('Your profile could not be loaded.'); return; }
    const m = data as Me; setMe(m); setError(null);
    setName(m.display_name ?? ''); setUsername(m.username ?? ''); setAbout(m.about ?? ''); setDisc(m.discoverable); setAllowMsg(m.allow_messages);
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setFormError(null); setSaved(false);
    const { error: err } = await supabase!.rpc('update_my_profile', { p_display_name: name, p_username: username, p_about: about, p_discoverable: disc, p_allow_messages: allowMsg });
    setBusy(false); if (err) { setFormError(err.message); return; } setSaved(true); setEditing(false); load();
  };

  const choosePhoto = async (file: File) => {
    setPhotoBusy(true); setPhotoError(null);
    try {
      if (file.size > 15 * 1024 * 1024) throw new Error('That image is too large. Choose one under 15 MB.');
      const bmp = await createImageBitmap(file).catch(() => { throw new Error('That image could not be read. Try a JPEG or PNG.'); });
      const s = Math.min(bmp.width, bmp.height); const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 256;
      canvas.getContext('2d')!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 256, 256);
      const blob: Blob = await new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('That image could not be processed.'))), 'image/jpeg', 0.82));
      const { data: u } = await supabase!.auth.getUser();
      const { error: up } = await supabase!.storage.from('avatars').upload(`${u.user!.id}/avatar.jpg`, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' });
      if (up) throw new Error('The upload failed. Please try again.');
      const { error: rp } = await supabase!.rpc('set_my_avatar', { p_version: Date.now() });
      if (rp) throw new Error(rp.message);
      await load();
    } catch (err) { setPhotoError(err instanceof Error ? err.message : 'Something went wrong.'); }
    finally { setPhotoBusy(false); }
  };
  const removePhoto = async () => {
    setPhotoBusy(true); setPhotoError(null);
    const { data: u } = await supabase!.auth.getUser();
    await supabase!.storage.from('avatars').remove([`${u.user!.id}/avatar.jpg`]);
    await supabase!.rpc('remove_my_avatar'); await load(); setPhotoBusy(false);
  };
  if (error) return <div className="empty"><div className="error" role="alert">{error}</div><button className="btn" onClick={load}>Try again</button></div>;
  if (!me) return <p className="muted" aria-busy="true">Loading your profile.</p>;
  const shown = me.display_name?.trim() || me.username || 'Student';
  const span = me.next_level_xp - me.level_xp; const pct = me.level >= MAX_LEVEL ? 100 : span > 0 ? Math.min(100, Math.round(((me.xp - me.level_xp) / span) * 100)) : 0;

  return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}>
      <h1>You</h1>
      <div className="panel stack" style={{ gap: 14 }}>
        <div className="row" style={{ justifyContent: 'flex-start', gap: 16, alignItems: 'center' }}>
          <Avatar name={shown} size={76} ring src={avatarSrc(me.avatar)} />
          <div style={{ minWidth: 0 }}>
            <h2 style={{ overflowWrap: 'anywhere' }}>{shown}</h2>
            <p className="muted">{me.username ? `@${me.username}` : 'No username yet'}</p>
          </div>
        </div>
        {!me.is_guest && <div className="row" style={{ justifyContent: 'flex-start', gap: 16 }}>
          <label className="linklike" style={{ cursor: 'pointer', color: 'var(--amber-400)' }}>{photoBusy ? 'Working' : me.avatar ? 'Change photo' : 'Add a photo'}
            <input type="file" accept="image/*" hidden disabled={photoBusy} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) choosePhoto(f); }} /></label>
          {me.avatar && <button className="linklike" disabled={photoBusy} onClick={removePhoto}>Remove photo</button>}</div>}
        {photoError && <div className="error" role="alert">{photoError}</div>}
        <p style={{ color: 'inherit' }}>{me.about ?? <span className="muted">Add an about line that other students see on your profile.</span>}</p>
        <div className="row" style={{ justifyContent: 'flex-start', gap: 20 }}>
          <Link to="/connect?tab=followers" style={{ color: 'inherit' }}><strong>{me.followers}</strong> <span className="muted">followers</span></Link>
          <Link to="/connect?tab=following" style={{ color: 'inherit' }}><strong>{me.following}</strong> <span className="muted">following</span></Link>
          <Link to="/connect?tab=friends" style={{ color: 'inherit' }}><strong>{me.friends}</strong> <span className="muted">friends</span></Link>
        </div>
        <button className="btn btn--ghost" style={{ alignSelf: 'flex-start', padding: 0 }} onClick={() => { setEditing(!editing); setSaved(false); }}>{editing ? 'Cancel' : 'Edit profile'}</button>
        {saved && <p role="status" className="muted">Profile saved.</p>}
        {editing && (
          <form className="stack" onSubmit={save} noValidate>
            <div className="field"><label htmlFor="pn">Name</label><input id="pn" value={name} onChange={e => setName(e.target.value)} maxLength={60} autoComplete="name" /></div>
            <div className="field"><label htmlFor="pu">Username</label><input id="pu" value={username} onChange={e => setUsername(e.target.value.toLowerCase())} maxLength={20} autoCapitalize="none" autoComplete="off" placeholder="letters, numbers, _" disabled={me.is_guest} /></div>
            <div className="field"><label htmlFor="pa">About (up to 120 characters)</label><input id="pa" value={about} onChange={e => setAbout(e.target.value)} maxLength={120} /></div>
            <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}><input type="checkbox" checked={disc} disabled={me.is_guest} onChange={e => setDisc(e.target.checked)} />
              <span className="muted">Show me in Find, so other students can follow and message me. Shown: name, username, level, about line and photo.</span></label>
            <label className="row" style={{ justifyContent: 'flex-start', gap: 10 }}><input type="checkbox" checked={allowMsg} disabled={me.is_guest} onChange={e => setAllowMsg(e.target.checked)} />
              <span className="muted">Allow messages from anyone. Turn off to receive messages only from friends and people you have already written to.</span></label>
            {me.is_guest && <p className="muted">Guests cannot choose a username. <Link to="/settings" style={{ color: 'var(--amber-400)' }}>Create an account</Link> to connect with classmates.</p>}
            {formError && <div className="error" role="alert">{formError}</div>}
            <button className="btn btn--amber" disabled={busy}>{busy ? 'Saving' : 'Save profile'}</button>
          </form>)}
      </div>

      <div className="panel stack" style={{ gap: 10 }}>
        <div className="row"><div><p className="muted">Current rank</p><h2>{me.rank}</h2></div><div style={{ textAlign: 'right' }}><p className="muted">Level</p><h2>{me.level}<span className="muted" style={{ fontSize: 14 }}> / {MAX_LEVEL}</span></h2></div></div>
        <div className="meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Progress to level ${me.level + 1}`}><i style={{ width: `${pct}%` }} /></div>
        <p className="muted">{me.xp.toLocaleString()} lifetime XP · {me.level >= MAX_LEVEL ? 'Top level reached' : `${(me.next_level_xp - me.xp).toLocaleString()} XP to Level ${me.level + 1}`}</p>
      </div>

      <section className="stack" style={{ gap: 12 }}><h2>Mastery</h2>
        {prog && prog.quizzes > 0 ? (
          <div className="grid2">{([['Day streak', String(prog.streak_current)], ['Quizzes', String(prog.quizzes)], ['Accuracy', prog.accuracy == null ? 'No data yet' : `${prog.accuracy}%`], ['Best streak', String(prog.streak_best)]] as [string, string][]).map(([l, v]) => (
            <div key={l} className="panel" style={{ padding: 16 }}><p className="muted">{l}</p><strong style={{ fontFamily: 'var(--font-display)', fontSize: 22 }}>{v}</strong></div>))}</div>
        ) : <p className="muted">{prog ? 'Finish a quiz and your mastery shows up here.' : 'Loading your mastery.'}</p>}
        <Link to="/mastery" className="btn" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Open full mastery</Link>
      </section>

      <section className="stack" style={{ gap: 12 }}><h2>Appearance</h2>
        <p className="muted">You are Level {me.level}. There are {THEMES.length} themes and 150 levels. Earn XP to unlock more. Every theme works everywhere.</p>
        <div className="grid2">{THEMES.map(t => {
          const locked = t.level > me.level; const on = theme.pref === t.id;
          return (
            <button key={t.id} className="themecard" aria-pressed={on} disabled={locked} onClick={() => theme.set(t.id)}>
              <span className="themeprev" style={{ background: t.preview }} aria-hidden />
              <span className="row" style={{ width: '100%' }}><strong>{t.name}</strong>{locked ? <Lock size={16} aria-hidden /> : on ? <Check size={18} aria-hidden /> : null}</span>
              <span className="muted" style={{ textAlign: 'left' }}>{locked ? `Unlocks at Level ${t.level} (${xpForLevel(t.level)} XP)` : t.note}</span>
            </button>); })}</div></section>

      <div className="list">
        <Link to="/messages" className="row" style={{ padding: '16px 0', color: 'inherit', textDecoration: 'none' }}><div><strong>Messages</strong><p className="muted">Chat with your friends</p></div><span aria-hidden>›</span></Link>
        <Link to="/connect" className="row" style={{ padding: '16px 0', color: 'inherit', textDecoration: 'none' }}><div><strong>Connect</strong><p className="muted">Find classmates and manage friends</p></div><span aria-hidden>›</span></Link>
        <Link to="/settings" className="row" style={{ padding: '16px 0', color: 'inherit', textDecoration: 'none' }}><div><strong>Settings</strong><p className="muted">Account, privacy and about</p></div><span aria-hidden>›</span></Link>
      </div>
    </div>);
}
