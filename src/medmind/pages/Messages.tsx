import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCheck, PenSquare, Search } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { avatarSrc } from '../lib/avatar';
import Avatar from '../components/Avatar';

interface Conv { id: string; username: string | null; name: string; avatar: string | null; last_body: string; last_at: string; last_mine: boolean; unread: number }
interface Friend { id: string; username: string | null; name: string; avatar: string | null }
const stamp = (iso: string) => {
  const d = new Date(iso); const now = new Date(); const days = Math.floor((now.setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5);
  return days <= 0 ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : days === 1 ? 'Yesterday' : days < 7 ? d.toLocaleDateString(undefined, { weekday: 'short' }) : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

export default function Messages({ isGuest }: { isGuest: boolean }) {
  const [convs, setConvs] = useState<Conv[] | null>(null); const [friends, setFriends] = useState<Friend[]>([]); const [error, setError] = useState<string | null>(null); const [q, setQ] = useState('');
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([supabase!.rpc('list_conversations'), supabase!.rpc('list_connections', { p_kind: 'friends' })]);
    if (a.error) { setError('Your chats could not be loaded.'); return; }
    setError(null); setConvs(a.data as Conv[]); if (!b.error) setFriends(b.data as Friend[]);
  }, []);
  useEffect(() => {
    if (isGuest) return; load(); const poll = setInterval(load, 30000); let ch: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
    supabase!.auth.getUser().then(({ data }) => { if (!data.user) return; ch = supabase!.channel('inbox').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient_id=eq.${data.user.id}` }, () => load()).subscribe(); });
    return () => { clearInterval(poll); if (ch) supabase!.removeChannel(ch); };
  }, [load, isGuest]);

  if (isGuest) return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}><h1>Chats</h1>
      <div className="panel"><h2>Create an account to chat</h2><p style={{ marginTop: 8 }}>Chatting is for registered students. Make an account to find classmates and message them.</p></div>
      <Link to="/settings" className="btn btn--amber" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Create an account</Link></div>);

  const talked = new Set((convs ?? []).map(c => c.id)); const fresh = friends.filter(f => !talked.has(f.id));
  const shown = (convs ?? []).filter(c => !q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase()) || (c.username ?? '').toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="stack" style={{ gap: 'var(--space-3)' }}>
      <div className="row"><h1>Chats</h1><Link to="/connect" className="iconbtn" aria-label="Find people to message"><PenSquare size={24} aria-hidden /></Link></div>
      <div className="tg-search"><Search size={18} aria-hidden /><label htmlFor="cs" className="sr">Search chats</label><input id="cs" value={q} onChange={e => setQ(e.target.value)} placeholder="Search" autoComplete="off" /></div>
      {error && <div className="error" role="alert">{error}</div>}
      {convs === null && !error && <p className="muted" aria-busy="true">Loading.</p>}
      {convs && convs.length === 0 && <div className="tg-empty"><strong>No chats yet</strong><span className="muted">Find a classmate and say hello.</span><Link to="/connect" className="btn btn--amber" style={{ textDecoration: 'none' }}>Find people</Link></div>}
      {fresh.length > 0 && <div className="tg-strip" aria-label="Friends you have not messaged yet">{fresh.map(f => (
        <Link key={f.id} to={`/chat?with=${f.id}`} className="tg-chip"><Avatar name={f.name} src={avatarSrc(f.avatar)} size={52} /><span>{f.name.split(' ')[0]}</span></Link>))}</div>}
      <div className="list">{shown.map(c => (
        <Link key={c.id} to={`/chat?with=${c.id}`} className="tg-conv">
          <Avatar name={c.name} src={avatarSrc(c.avatar)} size={54} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="row" style={{ gap: 8 }}><strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</strong><span className="muted" style={{ fontSize: 12, flex: 'none', color: c.unread ? 'var(--amber-400)' : undefined }}>{stamp(c.last_at)}</span></div>
            <div className="row" style={{ gap: 8 }}><span className="tg-preview" style={{ fontWeight: c.unread ? 600 : 400 }}>{c.last_mine ? <><span className="muted">You: </span></> : null}{c.last_body}</span>
              {c.unread > 0 ? <span className="badge-count" aria-label={`${c.unread} unread`}>{c.unread}</span> : c.last_mine ? <CheckCheck size={16} aria-hidden style={{ opacity: .55 }} /> : <Check size={0} aria-hidden />}</div>
          </div></Link>))}</div>
      {convs && convs.length > 0 && shown.length === 0 && <p className="muted">No chats match that search.</p>}
      <p className="muted" style={{ fontSize: 12 }}>Chats are private between you and the other person. You can report a message or block someone from inside a chat.</p>
    </div>);
}
