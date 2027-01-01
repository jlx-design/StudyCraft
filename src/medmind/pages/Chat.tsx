import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, Check, CheckCheck, ChevronLeft, MoreVertical, Send } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { avatarSrc } from '../lib/avatar';
import Avatar from '../components/Avatar';

interface Msg { id: string; body: string; created_at: string; read_at: string | null; mine: boolean; status?: 'sending' | 'failed' }
interface Person { id: string; username: string; name: string; avatar: string | null }
const PAGE = 40;
const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const dayKey = (iso: string) => new Date(iso).toDateString();
const dayLabel = (iso: string) => { const d = new Date(iso); const t = new Date(); const y = new Date(Date.now() - 864e5);
  return d.toDateString() === t.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }); };

export default function Chat() {
  const withId = useSearchParams()[0].get('with'); const nav = useNavigate();
  const [msgs, setMsgs] = useState<Msg[] | null>(null); const [pending, setPending] = useState<Msg[]>([]); const [who, setWho] = useState<Person | null>(null); const [more, setMore] = useState(false);
  const [text, setText] = useState(''); const [error, setError] = useState<string | null>(null); const [note, setNote] = useState<string | null>(null);
  const [menu, setMenu] = useState<Msg | null>(null); const [top, setTop] = useState(false); const [typing, setTyping] = useState(false); const [below, setBelow] = useState(0); const [atBottom, setAtBottom] = useState(true);
  const body = useRef<HTMLDivElement>(null); const box = useRef<HTMLTextAreaElement>(null); const stick = useRef(true); const lastLen = useRef(0); const me = useRef<string | null>(null);
  const press = useRef<number | undefined>(undefined); const typingCh = useRef<ReturnType<NonNullable<typeof supabase>['channel']> | null>(null); const lastTypingSent = useRef(0); const typingOff = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    if (!withId) return;
    const { data, error: e } = await supabase!.rpc('get_messages', { p_with: withId, p_limit: PAGE });
    if (e) { setError(e.message); setMsgs([]); return; }
    setError(null); const rows = data as Msg[];
    if (rows.some(m => !m.mine && !m.read_at)) supabase!.rpc('mark_conversation_read', { p_with: withId }).then(() => undefined);
    setMsgs(prev => { const older = (prev ?? []).filter(m => rows.length > 0 && m.created_at < rows[0].created_at); return [...older, ...rows]; }); setMore(rows.length === PAGE);
  }, [withId]);

  useEffect(() => {
    if (!withId) return; setMsgs(null); setPending([]); stick.current = true;
    supabase!.rpc('get_public_profile_by_id', { p_id: withId }).then(({ data }) => { if (data) setWho({ id: data.id, username: data.username ?? '', name: data.name, avatar: data.avatar }); });
    load(); const poll = setInterval(load, 10000);
    let ch: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
    supabase!.auth.getUser().then(({ data }) => {
      const uid = data.user?.id; if (!uid) return; me.current = uid; const key = [uid, withId].sort().join(':');
      ch = supabase!.channel(`chat:${key}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient_id=eq.${uid}` }, () => load())
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `sender_id=eq.${uid}` }, () => load()).subscribe();
      typingCh.current = supabase!.channel(`typing:${key}`, { config: { broadcast: { self: false } } })
        .on('broadcast', { event: 'typing' }, () => { setTyping(true); window.clearTimeout(typingOff.current); typingOff.current = window.setTimeout(() => setTyping(false), 3500); }).subscribe();
    });
    return () => { clearInterval(poll); if (ch) supabase!.removeChannel(ch); if (typingCh.current) supabase!.removeChannel(typingCh.current); window.clearTimeout(typingOff.current); };
  }, [withId, load]);

  const items = useMemo(() => {
    const all = [...(msgs ?? []), ...pending]; const out: ({ kind: 'day'; label: string; key: string } | { kind: 'msg'; m: Msg; first: boolean; last: boolean })[] = [];
    all.forEach((m, i) => {
      const prev = all[i - 1]; const next = all[i + 1]; const newDay = !prev || dayKey(prev.created_at) !== dayKey(m.created_at);
      if (newDay) out.push({ kind: 'day', label: dayLabel(m.created_at), key: m.created_at });
      const close = (a: Msg, b: Msg) => a.mine === b.mine && dayKey(a.created_at) === dayKey(b.created_at) && Math.abs(+new Date(b.created_at) - +new Date(a.created_at)) < 5 * 60000;
      out.push({ kind: 'msg', m, first: newDay || !prev || !close(prev, m), last: !next || !close(m, next) });
    });
    return out;
  }, [msgs, pending]);

  useEffect(() => {
    const n = (msgs?.length ?? 0) + pending.length; const el = body.current; if (!el) return;
    if (n > lastLen.current) { if (stick.current || pending.length > 0) el.scrollTo({ top: el.scrollHeight, behavior: lastLen.current === 0 ? 'auto' : 'smooth' }); else setBelow(b => b + (n - lastLen.current)); }
    lastLen.current = n;
  }, [msgs, pending]);
  const onScroll = () => { const el = body.current!; const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120; stick.current = near; setAtBottom(near); if (near) setBelow(0); };
  const toBottom = () => { body.current?.scrollTo({ top: body.current.scrollHeight, behavior: 'smooth' }); setBelow(0); };
  const older = async () => {
    if (!msgs || msgs.length === 0 || !withId) return; const el = body.current!; const h = el.scrollHeight;
    const { data } = await supabase!.rpc('get_messages', { p_with: withId, p_before: msgs[0].created_at, p_limit: PAGE });
    const rows = (data ?? []) as Msg[]; setMore(rows.length === PAGE); setMsgs([...rows, ...msgs]); requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - h; });
  };

  const send = async (retry?: Msg) => {
    const t = (retry ? retry.body : text).trim(); if (!t || !withId) return;
    const tmp: Msg = retry ? { ...retry, status: 'sending' } : { id: `tmp-${Date.now()}`, body: t, created_at: new Date().toISOString(), read_at: null, mine: true, status: 'sending' };
    setPending(p => (retry ? p.map(x => (x.id === retry.id ? tmp : x)) : [...p, tmp])); if (!retry) { setText(''); if (box.current) box.current.style.height = 'auto'; } setError(null);
    const { error: err } = await supabase!.rpc('send_message', { p_to: withId, p_body: t });
    if (err) { setPending(p => p.map(x => (x.id === tmp.id ? { ...x, status: 'failed' } : x))); setError(err.message); return; }
    await load(); setPending(p => p.filter(x => x.id !== tmp.id));
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) { e.preventDefault(); void send(); } };
  const onInput = (v: string) => {
    setText(v); const el = box.current; if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 120)}px`; }
    if (v && typingCh.current && Date.now() - lastTypingSent.current > 2500) { lastTypingSent.current = Date.now(); void typingCh.current.send({ type: 'broadcast', event: 'typing', payload: {} }); }
  };
  const open = (m: Msg) => { if (m.status) return; setMenu(m); };
  const down = (m: Msg) => { window.clearTimeout(press.current); press.current = window.setTimeout(() => open(m), 450); };
  const cancel = () => window.clearTimeout(press.current);
  const remove = async (m: Msg) => { setMenu(null); if (window.confirm('Delete this message for everyone?')) { await supabase!.rpc('delete_message', { p_id: m.id }); setMsgs(ms => ms && ms.filter(x => x.id !== m.id)); } };
  const report = async (m: Msg) => { setMenu(null); if (window.confirm('Report this message? An administrator will read it.')) { await supabase!.rpc('report_message', { p_id: m.id, p_reason: 'Reported from chat' }); setNote('Thanks, your report was sent.'); } };
  const copy = async (m: Msg) => { setMenu(null); try { await navigator.clipboard.writeText(m.body); setNote('Copied.'); } catch { setNote('Could not copy.'); } };
  const block = async () => { setTop(false); if (withId && window.confirm(`Block ${who?.name ?? 'this person'}? You will not be able to message each other.`)) { await supabase!.rpc('block_user', { p_user: withId }); nav('/messages', { replace: true }); } };
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(null), 2500); return () => clearTimeout(t); }, [note]);

  if (!withId) return <div className="empty"><h1>Chat</h1><Link to="/messages" className="btn">Back to Messages</Link></div>;
  return (
    <div className="stage stage--app chatscreen">
      <header className="tg-head">
        <Link to="/messages" className="iconbtn" aria-label="Back to chats"><ChevronLeft size={26} aria-hidden /></Link>
        <Link to={`/u?id=${withId}`} className="tg-who" aria-label={`${who?.name ?? 'Profile'}, view profile`}>
          <Avatar name={who?.name ?? '?'} src={avatarSrc(who?.avatar ?? null)} size={42} />
          <span style={{ minWidth: 0 }}><strong className="tg-name">{who?.name ?? 'Chat'}</strong><span className="tg-sub" style={typing ? { color: 'var(--gold, var(--amber-400))' } : undefined} aria-live="polite">{typing ? 'typing…' : who?.username ? `@${who.username}` : 'StudyCraft student'}</span></span></Link>
        <button className="iconbtn" aria-label="More options" onClick={() => setTop(true)}><MoreVertical size={22} aria-hidden /></button>
      </header>

      <div className="tg-body" ref={body} onScroll={onScroll} aria-live="polite">
        {more && <button className="linklike" style={{ alignSelf: 'center', margin: '6px 0' }} onClick={older}>Show earlier messages</button>}
        {msgs === null && !error && <p className="muted" style={{ alignSelf: 'center' }} aria-busy="true">Loading.</p>}
        {msgs && msgs.length === 0 && pending.length === 0 && !error && <div className="tg-empty"><Avatar name={who?.name ?? '?'} src={avatarSrc(who?.avatar ?? null)} size={72} /><strong>{who?.name}</strong><span className="muted">No messages yet. Say hello!</span></div>}
        {items.map(it => it.kind === 'day' ? <div key={`d${it.key}`} className="tg-day">{it.label}</div> : (
          <div key={it.m.id} className={`tg-row ${it.m.mine ? 'out' : 'in'}${it.first ? ' first' : ''}`}>
            <div className={`tg-b ${it.m.mine ? 'out' : 'in'}${it.last ? ' last' : ''}`} role="button" tabIndex={0} aria-label={`${it.m.mine ? 'You' : who?.name ?? 'They'}: ${it.m.body}. Press and hold for options.`}
              onPointerDown={() => down(it.m)} onPointerUp={cancel} onPointerLeave={cancel} onPointerCancel={cancel} onContextMenu={e => { e.preventDefault(); open(it.m); }}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(it.m); } }}>
              <span>{it.m.body}</span>
              <span className="tg-meta">{clock(it.m.created_at)}{it.m.mine && (it.m.status === 'sending' ? <span aria-label="Sending">…</span> : it.m.status === 'failed' ? <span aria-label="Failed to send">!</span> : it.m.read_at ? <CheckCheck size={15} aria-label="Seen" /> : <Check size={15} aria-label="Sent" />)}</span>
            </div>
            {it.m.status === 'failed' && <button className="linklike tg-retry" onClick={() => send(it.m)}>Not sent. Tap to retry</button>}
          </div>))}
      </div>

      {!atBottom && <button className="tg-down" onClick={toBottom} aria-label={below > 0 ? `${below} new messages, scroll to latest` : 'Scroll to latest'}><ArrowDown size={20} aria-hidden />{below > 0 && <span className="badge-count">{below}</span>}</button>}
      {note && <p role="status" className="tg-note">{note}</p>}
      {error && <div className="error tg-error" role="alert">{error}</div>}
      <form className="tg-compose" onSubmit={e => { e.preventDefault(); void send(); }}>
        <label htmlFor="msg" className="sr">Message</label>
        <textarea id="msg" ref={box} className="tg-input" rows={1} value={text} onChange={e => onInput(e.target.value)} onKeyDown={onKey} placeholder="Message" maxLength={1000} autoComplete="off" enterKeyHint="send" />
        <button type="submit" className="tg-send" aria-label="Send message" disabled={!text.trim()}><Send size={20} aria-hidden /></button>
      </form>

      {menu && <div className="backdrop" onClick={() => setMenu(null)}><div className="sheet" role="dialog" aria-modal="true" aria-label="Message options" onClick={e => e.stopPropagation()}>
        <p className="muted" style={{ overflowWrap: 'anywhere' }}>{menu.body.length > 120 ? `${menu.body.slice(0, 120)}…` : menu.body}</p>
        <button className="btn" onClick={() => copy(menu)}>Copy text</button>
        {menu.mine ? <button className="btn btn--ghost" onClick={() => remove(menu)}>Delete for everyone</button> : <button className="btn btn--ghost" onClick={() => report(menu)}>Report this message</button>}
        <button className="linklike" onClick={() => setMenu(null)}>Cancel</button></div></div>}
      {top && <div className="backdrop" onClick={() => setTop(false)}><div className="sheet" role="dialog" aria-modal="true" aria-label="Chat options" onClick={e => e.stopPropagation()}>
        <Link to={`/u?id=${withId}`} className="btn" style={{ textDecoration: 'none', display: 'grid', placeItems: 'center' }}>View profile</Link>
        <button className="btn btn--ghost" onClick={block}>Block {who?.name ?? 'this person'}</button><button className="linklike" onClick={() => setTop(false)}>Close</button></div></div>}
    </div>);
}
