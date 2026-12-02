import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import Medal, { TIER_LABEL } from './Medal';

interface NewMedal { code: string; name: string; description: string; tier: string; category: string }

/** Celebrates any medal the student has earned since they last looked. */
export default function MedalToast() {
  const loc = useLocation(); const [list, setList] = useState<NewMedal[]>([]);
  const check = useCallback(() => { supabase!.rpc('get_new_medals').then(({ data }) => { if (Array.isArray(data) && data.length) setList(data as NewMedal[]); }); }, []);
  useEffect(() => { check(); }, [loc.pathname, check]);
  useEffect(() => { const h = () => check(); window.addEventListener('medmind-check-medals', h); return () => window.removeEventListener('medmind-check-medals', h); }, [check]);
  useEffect(() => {
    const t = setInterval(check, 45000); const v = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', v); return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, [check]);
  const close = async () => { setList([]); await supabase!.rpc('mark_medals_seen'); };
  if (list.length === 0) return null;
  return (
    <div className="backdrop" role="presentation">
      <div className="sheet" role="dialog" aria-modal="true" aria-label="New medals" style={{ textAlign: 'center' }}>
        <h2>{list.length === 1 ? 'You earned a medal!' : `You earned ${list.length} medals!`}</h2>
        <div className="medal-row">{list.slice(0, 6).map(m => (
          <div key={m.code} className="medal-pop"><Medal tier={m.tier} category={m.category} size={72} /><strong style={{ fontSize: 14 }}>{m.name}</strong><span className="muted" style={{ fontSize: 12 }}>{TIER_LABEL[m.tier]} · {m.description}</span></div>))}</div>
        {list.length > 6 && <p className="muted">and {list.length - 6} more</p>}
        <button className="btn btn--amber" onClick={close}>Awesome</button>
        <Link to="/mastery" onClick={close} className="linklike" style={{ display: 'block', marginTop: 10 }}>See all my medals</Link>
      </div>
    </div>);
}
