import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import Avatar from '../components/Avatar';
import { avatarSrc } from '../lib/avatar';

interface P { can_message?: boolean; id: string; username: string | null; name: string; avatar: string | null; is_friend: boolean; about: string | null; level: number; rank: string; followers: number; following: number; is_me: boolean; you_follow: boolean; follows_you: boolean }

export default function PublicProfile() {
  const sp = useSearchParams()[0]; const id = sp.get('id'); const name = sp.get('name'); const nav = useNavigate();
  const [p, setP] = useState<P | null>(null); const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!id && !name) return;
    (id ? supabase!.rpc('get_public_profile_by_id', { p_id: id }) : supabase!.rpc('get_public_profile', { p_username: name })).then(({ data, error: e }) => { if (e) setError('This profile is not available.'); else setP(data as P); });
  }, [id, name]);
  const toggle = async () => {
    if (!p) return; const next = !p.you_follow;
    setP({ ...p, you_follow: next, followers: p.followers + (next ? 1 : -1) });
    const { error: e } = next ? await supabase!.rpc('follow_user', { p_user: p.id }) : await supabase!.rpc('unfollow_user', { p_user: p.id });
    if (e) { setP(p); setError(e.message); }
  };
  const block = async () => {
    if (!p || !window.confirm(`Block ${p.name}? You will no longer see each other.`)) return;
    await supabase!.rpc('block_user', { p_user: p.id }); nav('/connect');
  };
  if (error && !p) return <div className="empty"><h1>Profile</h1><div className="error" role="alert">{error}</div><Link to="/connect" className="btn">Back to Connect</Link></div>;
  if (!p) return <p className="muted" aria-busy="true">Loading.</p>;
  return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}>
      <Link to="/connect" className="muted" style={{ color: 'inherit' }}>Back to Connect</Link>
      <div className="panel stack" style={{ gap: 14 }}>
        <div className="row" style={{ justifyContent: 'flex-start', gap: 16 }}><Avatar name={p.name} size={72} ring src={avatarSrc(p.avatar)} />
          <div style={{ minWidth: 0 }}><h2 style={{ overflowWrap: 'anywhere' }}>{p.name}</h2>{p.username && <p className="muted">@{p.username}</p>}</div></div>
        {p.about && <p style={{ color: 'inherit' }}>{p.about}</p>}
        <p className="muted">{p.rank} · Level {p.level} · {p.followers} followers · {p.following} following{p.follows_you && !p.is_me ? ' · Follows you' : ''}</p>
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      {!p.is_me && <div className="row"><button className={p.you_follow ? 'btn btn--ghost' : 'btn btn--amber'} onClick={toggle}>{p.you_follow ? 'Following' : p.follows_you ? 'Follow back' : 'Follow'}</button>
        <button className="btn btn--ghost" onClick={block}>Block</button></div>}
      {!p.is_me && (p.can_message ?? p.is_friend) && <Link to={`/chat?with=${p.id}`} className="btn btn--amber" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Message</Link>}
    </div>);
}
