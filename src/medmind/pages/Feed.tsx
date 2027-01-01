import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Share2, ExternalLink } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { avatarSrc } from '../lib/avatar';
import Avatar from '../components/Avatar';

interface Post { id: string; kind: 'source' | 'official' | 'student'; source_name: string; title: string; url: string; published_at: string | null; fetched_at: string; snippet: string | null;
  author_username: string | null; author_avatar: string | null; mine: boolean; likes: number; comments: number; liked: boolean }
interface Comment { id: string; body: string; created_at: string; author: string; mine: boolean }
const PAGE = 10;
const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const ago = (iso: string) => {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000); if (m < 1) return 'now'; if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h`; const d = Math.floor(h / 24); return d < 7 ? `${d}d` : new Date(iso).toLocaleDateString();
};
const external = (u: string) => /^https?:\/\//.test(u);
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

function Comments({ post, isGuest, onClose, onCount }: { post: Post; isGuest: boolean; onClose: () => void; onCount: (n: number) => void }) {
  const [list, setList] = useState<Comment[] | null>(null); const [text, setText] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data, error: e } = await supabase!.rpc('get_feed_comments', { p_item: post.id });
    if (e) setError('Comments could not be loaded.'); else { setList(data as Comment[]); onCount((data as Comment[]).length); }
  }, [post.id, onCount]);
  useEffect(() => { load(); }, [load]);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (!text.trim()) return; setBusy(true); setError(null);
    const { error: err } = await supabase!.rpc('add_feed_comment', { p_item: post.id, p_body: text });
    setBusy(false); if (err) { setError(err.message); return; } setText(''); load();
  };
  const remove = async (id: string) => { await supabase!.rpc('delete_feed_comment', { p_comment: id }); load(); };
  const report = async (id: string) => { if (window.confirm('Report this comment as inappropriate?')) { await supabase!.rpc('report_feed_comment', { p_comment: id }); setError('Thanks, your report was sent.'); } };
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Comments" onClick={e => e.stopPropagation()}>
        <div className="row"><h2>Comments</h2><button className="btn btn--ghost" style={{ minHeight: 44 }} onClick={onClose}>Close</button></div>
        <div className="sheet-body">
          {list === null && !error && <p className="muted" aria-busy="true">Loading.</p>}
          {list && list.length === 0 && <p className="muted">No comments yet. Start the conversation.</p>}
          {list?.map(c => (
            <div key={c.id} style={{ padding: '10px 0' }}>
              <p className="muted">{c.author}{c.mine ? ' (you)' : ''} · {ago(c.created_at)}</p>
              <p style={{ color: 'inherit', marginTop: 2, whiteSpace: 'pre-wrap' }}>{c.body}</p>
              <button className="linklike" onClick={() => (c.mine ? remove(c.id) : report(c.id))}>{c.mine ? 'Delete' : 'Report'}</button>
            </div>))}
        </div>
        {error && <p role="status" className="muted">{error}</p>}
        {isGuest
          ? <p className="muted">Guests can like posts. <Link to="/settings" style={{ color: 'var(--gold, var(--amber-400))' }}>Create an account</Link> to comment.</p>
          : <form className="row" onSubmit={submit} style={{ alignItems: 'stretch' }}>
              <div className="field" style={{ flex: 1 }}><label htmlFor="cm" className="sr">Add a comment</label>
                <input id="cm" value={text} onChange={e => setText(e.target.value)} placeholder="Add a comment" maxLength={500} autoComplete="off" /></div>
              <button className="btn btn--amber" style={{ padding: '0 20px' }} disabled={busy || !text.trim()}>Post</button></form>}
      </div>
    </div>);
}

function Composer({ isGuest, onPosted }: { isGuest: boolean; onPosted: () => void }) {
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  if (isGuest) return <div className="panel"><strong>Share with other students</strong><p style={{ marginTop: 6 }}>Guests can read and like posts. <Link to="/settings" style={{ color: 'var(--gold, var(--amber-400))' }}>Create an account</Link> to post.</p></div>;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (!text.trim()) return; setBusy(true); setError(null);
    const { error: err } = await supabase!.rpc('create_feed_post', { p_body: text });
    setBusy(false); if (err) { setError(err.message); return; } setText(''); onPosted();
  };
  return (
    <form className="panel stack" style={{ gap: 10 }} onSubmit={submit}>
      <div className="field"><label htmlFor="np">Share a tip or a thought with other students</label>
        <textarea id="np" style={{ minHeight: 90 }} value={text} onChange={e => setText(e.target.value)} maxLength={280} placeholder="A mnemonic, a study tip, a question..." /></div>
      <p className="muted">Posts are public to all StudyCraft students and are not checked by StudyCraft. Never share patient information or private details. {text.length}/280</p>
      {error && <div className="error" role="alert">{error}</div>}
      <button className="btn btn--amber" style={{ alignSelf: 'flex-start' }} disabled={busy || !text.trim()}>{busy ? 'Posting' : 'Post'}</button>
    </form>);
}

export default function Feed({ isGuest }: { isGuest: boolean }) {
  const [posts, setPosts] = useState<Post[] | null>(null); const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null); const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ last_refresh_at: string | null; sources_ok: number; sources_total: number } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null); const [refreshing, setRefreshing] = useState(false); const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async (offset: number) => {
    setLoading(true);
    const { data, error: e } = await supabase!.rpc('get_feed', { p_limit: PAGE + 1, p_offset: offset });
    setLoading(false);
    if (e) { setError('The feed could not be loaded.'); return; }
    const rows = data as Post[]; setError(null); setMore(rows.length > PAGE);
    setPosts(prev => (offset === 0 ? rows.slice(0, PAGE) : [...(prev ?? []), ...rows.slice(0, PAGE)]));
  }, []);

  useEffect(() => {
    let alive = true;
    supabase!.rpc('feed_status').then(({ data }) => { if (alive && data) setStatus(data); });
    (async () => {
      await load(0); setRefreshing(true);
      const { data } = await supabase!.functions.invoke('health-feed');
      if (alive && data?.refreshed) await load(0);
      if (alive) setRefreshing(false);
    })();
    return () => { alive = false; };
  }, [load]);

  const patch = (id: string, f: (p: Post) => Post) => setPosts(ps => ps && ps.map(p => (p.id === id ? f(p) : p)));
  const like = async (p: Post) => {
    patch(p.id, x => ({ ...x, liked: !x.liked, likes: x.likes + (x.liked ? -1 : 1) }));
    const { data, error: e } = await supabase!.rpc('toggle_feed_like', { p_item: p.id });
    if (e) patch(p.id, x => ({ ...x, liked: p.liked, likes: p.likes })); else patch(p.id, x => ({ ...x, liked: data.liked, likes: data.likes }));
  };
  const share = async (p: Post) => {
    const text = external(p.url) ? `${p.title} ${p.url}` : p.title;
    try { if (navigator.share) await navigator.share({ title: 'StudyCraft', text }); else await navigator.clipboard.writeText(text); } catch { /* cancelled */ }
  };
  const removePost = async (p: Post) => { if (window.confirm('Delete your post?')) { await supabase!.rpc('delete_my_feed_post', { p_id: p.id }); setPosts(ps => ps && ps.filter(x => x.id !== p.id)); } };
  const reportPost = async (p: Post) => { if (window.confirm('Report this post as inappropriate or unsafe?')) { await supabase!.rpc('report_feed_post', { p_id: p.id, p_reason: 'Reported from feed' }); setNote('Thanks, your report was sent. Posts reported by several people are hidden for review.'); } };
  const open = posts?.find(p => p.id === openId) ?? null;
  const setCount = useCallback((n: number) => setPosts(ps => ps && ps.map(p => (p.id === openId ? { ...p, comments: n } : p))), [openId]);

  const actions = (p: Post) => (
    <div className="row actions">
      <div className="row" style={{ gap: 4 }}>
        <button aria-label={p.liked ? 'Unlike' : 'Like'} aria-pressed={p.liked} onClick={() => like(p)} className="iconbtn" style={p.liked ? { color: '#FF5C7A' } : undefined}><Heart size={26} fill={p.liked ? 'currentColor' : 'none'} aria-hidden /></button>
        <button aria-label="Comments" onClick={() => setOpenId(p.id)} className="iconbtn"><MessageCircle size={26} aria-hidden /></button>
        <button aria-label="Share" onClick={() => share(p)} className="iconbtn"><Share2 size={24} aria-hidden /></button></div>
      {external(p.url) && <a href={p.url} target="_blank" rel="noopener noreferrer" className="iconbtn" aria-label="Open the original source"><ExternalLink size={24} aria-hidden /></a>}
    </div>);

  return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}>
      <h1>Health news</h1>
      <p className="muted">Headlines from public health organisations, the StudyCraft team and fellow students. StudyCraft does not check outside headlines or student posts, so read the original source and confirm anything you learn here. For information, not medical advice.</p>
      <p className="muted" style={{ fontSize: 12 }}>Headlines come from official public-health organisations and medicines regulators, and every item links to the original page. {status?.last_refresh_at ? `Last checked ${ago(status.last_refresh_at) === 'now' ? 'just now' : `${ago(status.last_refresh_at)} ago`}, ${status.sources_ok} of ${status.sources_total} sources reporting. Updated every 3 hours.` : ''}</p>
      <Composer isGuest={isGuest} onPosted={() => load(0)} />
      {note && <p role="status" className="muted">{note}</p>}
      {error && <div className="empty"><div className="error" role="alert">{error}</div><button className="btn" onClick={() => load(0)}>Try again</button></div>}
      {!error && posts === null && <p className="muted" aria-busy="true">Loading news.</p>}
      {posts && posts.length === 0 && (
        <div className="panel"><h2>{refreshing ? 'Fetching the latest news' : 'Nothing here yet'}</h2>
          <p style={{ marginTop: 8 }}>{refreshing ? 'This can take a few seconds the first time.' : 'Be the first to share something.'}</p></div>)}
      {posts?.map(p => p.kind === 'student' ? (
        <article key={p.id} className="post">
          <header className="row" style={{ justifyContent: 'flex-start', gap: 12 }}>
            <Avatar name={p.source_name} src={avatarSrc(p.author_avatar)} />
            <div style={{ minWidth: 0 }}><strong style={{ overflowWrap: 'anywhere' }}>{p.source_name}</strong><p className="muted">Student post · {ago(p.published_at ?? p.fetched_at)}</p></div></header>
          <p style={{ color: 'inherit', fontSize: 17, lineHeight: 1.45, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{p.title}</p>
          {actions(p)}
          <p><strong>{p.likes} {p.likes === 1 ? 'like' : 'likes'}</strong></p>
          <div className="row" style={{ justifyContent: 'flex-start', gap: 16 }}>
            <button className="linklike" onClick={() => setOpenId(p.id)}>{p.comments > 0 ? `View all ${p.comments} ${p.comments === 1 ? 'comment' : 'comments'}` : 'Add a comment'}</button>
            <button className="linklike" onClick={() => (p.mine ? removePost(p) : reportPost(p))}>{p.mine ? 'Delete' : 'Report'}</button></div>
          <p className="muted" style={{ fontSize: 12 }}>Unverified student post</p>
        </article>
      ) : (
        <article key={p.id} className="post">
          <header className="row" style={{ justifyContent: 'flex-start', gap: 12 }}>
            <span className="avatar" style={{ background: `hsl(${hue(p.source_name)} 55% 38%)` }} aria-hidden>{p.source_name[0]}</span>
            <div><strong>{p.source_name}</strong><p className="muted">{ago(p.published_at ?? p.fetched_at)} · {p.kind === 'official' ? 'StudyCraft team' : `Official source: ${host(p.url)}`}</p></div></header>
          <div className="postart" style={{ background: `linear-gradient(145deg, hsl(${hue(p.title)} 60% 36%), hsl(${(hue(p.title) + 40) % 360} 55% 18%))` }}><h2>{p.title}</h2></div>
          {actions(p)}
          <p><strong>{p.likes} {p.likes === 1 ? 'like' : 'likes'}</strong></p>
          {p.snippet && <p style={{ color: 'inherit' }}>{p.snippet}</p>}
          <button className="linklike" onClick={() => setOpenId(p.id)}>{p.comments > 0 ? `View all ${p.comments} ${p.comments === 1 ? 'comment' : 'comments'}` : 'Add a comment'}</button>
        </article>))}
      {more && <button className="btn" disabled={loading} onClick={() => load(posts?.length ?? 0)}>{loading ? 'Loading' : 'Load more'}</button>}
      {open && <Comments post={open} isGuest={isGuest} onClose={() => setOpenId(null)} onCount={setCount} />}
    </div>);
}
