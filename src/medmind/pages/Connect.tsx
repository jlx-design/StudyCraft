import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import Avatar from '../components/Avatar';
import { avatarSrc } from '../lib/avatar';

export interface Person { id: string; username: string | null; name: string; avatar: string | null; level: number; you_follow: boolean; follows_you: boolean; allow_messages?: boolean; is_friend?: boolean }
type Tab = 'find' | 'friends' | 'following' | 'followers';
const TABS: [Tab, string][] = [['find', 'Find'], ['friends', 'Friends'], ['following', 'Following'], ['followers', 'Followers']];
const PAGE = 30;

export default function Connect({ isGuest }: { isGuest: boolean }) {
  const initial = useSearchParams()[0].get('tab') as Tab | null;
  const [tab, setTab] = useState<Tab>(TABS.some(t => t[0] === initial) ? (initial as Tab) : 'find');
  const [query, setQuery] = useState(''); const [rows, setRows] = useState<Person[] | null>(null); const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false); const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    if (isGuest) return;
    setError(null); setRows(null);
    if (tab === 'find') {
      // Everyone registered is listed. Typing narrows the list by name or username.
      const timer = setTimeout(async () => {
        const { data, error: e } = await supabase!.rpc('browse_people', { p_query: query.trim() || null, p_offset: 0, p_limit: PAGE + 1 });
        if (e) { setError(e.message); setRows([]); setMore(false); return; }
        const list = data as Person[]; setMore(list.length > PAGE); setRows(list.slice(0, PAGE));
      }, query ? 350 : 0);
      return () => clearTimeout(timer);
    }
    setMore(false);
    supabase!.rpc('list_connections', { p_kind: tab }).then(({ data, error: e }) => { if (e) { setError('The list could not be loaded.'); setRows([]); } else setRows(data as Person[]); });
  }, [tab, query, isGuest]);

  const loadMore = useCallback(async () => {
    if (!rows) return; setLoadingMore(true);
    const { data, error: e } = await supabase!.rpc('browse_people', { p_query: query.trim() || null, p_offset: rows.length, p_limit: PAGE + 1 });
    setLoadingMore(false); if (e) { setError(e.message); return; }
    const list = data as Person[]; setMore(list.length > PAGE); setRows([...rows, ...list.slice(0, PAGE)]);
  }, [rows, query]);

  const toggle = useCallback(async (p: Person) => {
    const next = !p.you_follow;
    setRows(rs => rs && rs.map(r => (r.id === p.id ? { ...r, you_follow: next } : r)));
    const { error: e } = next ? await supabase!.rpc('follow_user', { p_user: p.id }) : await supabase!.rpc('unfollow_user', { p_user: p.id });
    if (e) { setRows(rs => rs && rs.map(r => (r.id === p.id ? { ...r, you_follow: p.you_follow } : r))); setError(e.message); }
  }, []);

  if (isGuest) return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}><h1>Connect</h1>
      <div className="panel"><h2>Create an account to connect</h2><p style={{ marginTop: 8 }}>Guests cannot be found or follow others. Make an account to find classmates and chat with them.</p></div>
      <Link to="/settings" className="btn btn--amber" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>Create an account</Link></div>);

  return (
    <div className="stack" style={{ gap: 'var(--space-4)' }}>
      <h1>Connect</h1>
      <p className="muted">Find every registered student, follow them and send a message. You can hide yourself or limit who messages you in your profile, and you can block or report anyone.</p>
      <div className="seg" role="tablist" aria-label="Connect">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} aria-checked={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'find' && <div className="field"><label htmlFor="cq">Search by name or username</label><input id="cq" value={query} onChange={e => setQuery(e.target.value)} autoCapitalize="none" autoComplete="off" placeholder="Leave empty to see everyone" /></div>}
      {error && <div className="error" role="alert">{error}</div>}
      {rows === null && <p className="muted" aria-busy="true">Loading.</p>}
      {rows && rows.length === 0 && <p className="muted">{tab === 'find' ? (query.trim() ? 'No one found with that name.' : 'No other students have joined yet. Share StudyCraft with your classmates.') : tab === 'friends' ? 'No friends yet. Follow classmates and they can follow you back.' : `Nobody in your ${tab} list yet.`}</p>}
      <style>{`.pg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}@media(min-width:640px){.pg{grid-template-columns:repeat(3,minmax(0,1fr))}}.pc{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:18px 12px 14px;border:1px solid rgba(128,128,128,.25);border-radius:16px;background:rgba(255,255,255,.04)}.pc a.pc-top{display:flex;flex-direction:column;align-items:center;gap:8px;color:inherit;text-decoration:none;width:100%;min-width:0}.pc-ring{padding:3px;border-radius:50%;background:conic-gradient(#f9a825,#ef5350,#ab47bc,#f9a825);display:inline-flex}.pc strong{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pc-sub{font-size:13px;opacity:.7;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block}.pc-btns{display:flex;flex-direction:column;gap:8px;width:100%;margin-top:10px}.pc-btns .btn{min-height:40px;padding:0 12px;width:100%;font-size:14px;text-decoration:none;display:grid;place-items:center}`}</style>
      <div className="pg">{rows?.map(p => (
        <div key={p.id} className="pc">
          <Link to={`/u?id=${p.id}`} className="pc-top">
            <span className="pc-ring"><Avatar name={p.name} size={72} src={avatarSrc(p.avatar)} /></span>
            <div style={{ minWidth: 0, width: '100%' }}><strong>{p.name}</strong><span className="pc-sub">{p.username ? `@${p.username}` : `Level ${p.level}`}</span><span className="pc-sub">{p.follows_you && !p.you_follow ? 'Follows you' : `Level ${p.level}`}</span></div></Link>
          <div className="pc-btns">
            <button className={p.you_follow ? 'btn btn--ghost' : 'btn btn--amber'} onClick={() => toggle(p)} aria-pressed={p.you_follow}>{p.you_follow ? 'Following' : p.follows_you ? 'Follow back' : 'Follow'}</button>
            {(tab === 'friends' || (tab === 'find' && (p.is_friend || p.allow_messages !== false))) && <Link to={`/chat?with=${p.id}`} className="btn btn--ghost">Message</Link>}
          </div>
        </div>))}</div>
      {tab === 'find' && more && <button className="btn" disabled={loadingMore} onClick={loadMore}>{loadingMore ? 'Loading' : 'Show more'}</button>}
    </div>);
}
