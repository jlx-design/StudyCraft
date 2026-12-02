import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { configured, supabase } from './lib/supabase';
import { applyTheme, readTheme } from './lib/useTheme';
import Intro from './pages/Intro';
import Auth from './pages/Auth';
import Shell from './pages/Shell';
import BrandSplash from './components/BrandSplash';
import Logo from './components/Logo';
import Legal from './pages/Legal';
import NewPassword from './pages/NewPassword';
import { RESET_FLAG } from './lib/auth';

// A reset email was requested in this browser within the last hour.
function resetRecent() { try { const t = Number(localStorage.getItem(RESET_FLAG)); return t > 0 && Date.now() - t < 3600_000; } catch { return false; } }

const SEEN = 'medmind.introSeen'; // non-sensitive UI flag only
export default function App() {
  const loc = useLocation();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!configured);
  const [recovering, setRecovering] = useState(false);
  const [introDone, setIntroDone] = useState(() => localStorage.getItem(SEEN) === '1');
  const [brandDone, setBrandDone] = useState(() => sessionStorage.getItem('medmind.brandShown') === '1');
  const finishBrand = useCallback(() => { sessionStorage.setItem('medmind.brandShown', '1'); setBrandDone(true); }, []);

  useEffect(() => { applyTheme(readTheme()); }, []);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (data.session && new URLSearchParams(window.location.search).has('code') && resetRecent()) setRecovering(true); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((e, s) => { setSession(s); if (e === 'PASSWORD_RECOVERY') setRecovering(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  const finishIntro = () => { localStorage.setItem(SEEN, '1'); setIntroDone(true); };

  if (loc.pathname === '/privacy' || loc.pathname === '/terms') return <Legal kind={loc.pathname === '/terms' ? 'terms' : 'privacy'} />;
  if (!ready) return <main className="stage" aria-busy="true"><div className="grow stack splash-c" style={{ justifyContent: 'center' }}><Logo size={104} /></div></main>;
  if (!configured) return (
    <main className="stage"><div className="empty">
      <h1>Connect Supabase</h1>
      <p className="lede">Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to your environment, then reload.</p>
    </div></main>);
  if (recovering && session) return <NewPassword onDone={() => { setTimeout(() => { setRecovering(false); window.history.replaceState(null, '', window.location.pathname + window.location.hash); }, 1200); }} />;
  if (!brandDone && (introDone || session)) return <BrandSplash onDone={finishBrand} />;
  if (session) return <Shell session={session} />;
  if (!introDone) return <Intro onDone={finishIntro} />;
  return <Auth />;
}
