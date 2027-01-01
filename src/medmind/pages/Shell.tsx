import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { Bell, BookOpen, House, Swords, Stethoscope, User, ChevronRight, Trophy } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/useTheme';
import Settings from './Settings';
import Quiz from './Quiz';
import Mastery from './Mastery';
import Race from './Race';
import Feed from './Feed';
import MedMe from './MedMe';
import Study from './Study';
import Profile from './Profile';
import Connect from './Connect';
import PublicProfile from './PublicProfile';
import Messages from './Messages';
import Chat from './Chat';
import Cases from './Cases';
import CaseView from './CaseView';
import Bonanza from './Bonanza';
import Flashcards from './Flashcards';
import StudyCalendar from './StudyCalendar';
import Learn, { ContinueCard } from './Learn';
import SubjectHub from './SubjectHub';
import SavedTopics from './SavedTopics';
import ExtraCourses from './ExtraCourses';
import ProgrammePicker from '../components/ProgrammePicker';
import ProgrammeGate from '../components/ProgrammeGate';
import { useProgramme } from '../lib/programme';
import MedalToast from '../components/MedalToast';
import { useProgress } from '../lib/progress';

// Admin screens and charts are only downloaded when the administrator opens them.
const Admin = lazy(() => import('./Admin'));
const ManageProgrammes = lazy(() => import('./ManageProgrammes'));
const ManageExtraCourses = lazy(() => import('./ManageExtraCourses'));

function HomePage({ session }: { session: Session }) {
  const progress = useProgress().data;
  const [unread, setUnread] = useState(0); const [bz, setBz] = useState<{ state: string; seconds_to_open: number; entry: { finished: boolean } | null } | null>(null);
  useEffect(() => { supabase!.rpc('unread_message_count').then(({ data }) => setUnread((data as number) ?? 0)); supabase!.rpc('get_bonanza').then(({ data }) => { if (data) setBz(data); }); }, []);
  const [fcDue, setFcDue] = useState<number | null>(null);
  useEffect(() => { if (session.user.is_anonymous) return; supabase!.rpc('fc_stats').then(({ data }) => { if (data && typeof (data as { due?: number }).due === 'number') setFcDue((data as { due: number }).due); }); }, [session.user.is_anonymous]);
  const [nextExam, setNextExam] = useState<{ title: string; days_left: number } | null>(null);
  useEffect(() => { if (session.user.is_anonymous) return; const t = new Date().toISOString().slice(0, 10); supabase!.rpc('get_study_calendar', { p_from: t, p_to: t }).then(({ data }) => { const e = (data as { exams?: { title: string; days_left: number }[] } | null)?.exams?.[0]; if (e) setNextExam(e); }); }, [session.user.is_anonymous]);
  const [name, setName] = useState<string | null>(null);
  useEffect(() => { supabase!.from('profiles').select('display_name').eq('id', session.user.id).maybeSingle()
    .then(({ data }) => setName(data?.display_name ?? null)); }, [session.user.id]);
  return (
    <div className="stack" style={{ gap: 'var(--space-5)' }}>
      <div className="row"><h1>{name ? `Hello, ${name}` : 'Welcome'}</h1></div>
      {session.user.is_anonymous && <p className="muted">You are using a guest account. <Link to="/settings" style={{ color: 'var(--amber-400)' }}>Create an account or sign in</Link> to keep your progress.</p>}
      {progress && progress.quizzes > 0
        ? <Link to="/mastery" className="panel" style={{ color: 'inherit', textDecoration: 'none' }}>
            <h2>{progress.rank}</h2>
            <p style={{ marginTop: 8 }}>{progress.xp.toLocaleString()} XP · {progress.streak_current} day streak · {progress.quizzes} {progress.quizzes === 1 ? 'quiz' : 'quizzes'}</p>
            <p className="muted" style={{ marginTop: 4 }}>See your full progress</p></Link>
        : <div className="panel"><h2>Nothing studied yet</h2>
            <p style={{ marginTop: 8 }}>Pick a subject in Learn to start. Your progress will appear here once you complete a quiz.</p></div>}
      <Link to="/bonanza" className="panel bonanza-card" style={{ color: 'inherit', textDecoration: 'none' }}>
        <div className="row"><div><strong style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>StudyCraft Bonanza</strong>
          <p style={{ marginTop: 4 }}>{!bz ? 'Every Friday, a challenge for everyone' : bz.state === 'open' ? (bz.entry?.finished ? 'You played today. See the leaderboard' : 'Open now! 15 questions, play today') : `Next one opens in ${Math.floor(bz.seconds_to_open / 86400)}d ${Math.floor((bz.seconds_to_open % 86400) / 3600)}h`}</p></div><Trophy size={30} aria-hidden /></div></Link>
      <Link to="/flashcards" className="panel" style={{ color: 'inherit', textDecoration: 'none' }}><div className="row"><div><strong style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>Flashcards</strong><p style={{ marginTop: 4 }}>{fcDue === null ? 'Short cards, shown again before you forget' : fcDue > 0 ? `${fcDue} ${fcDue === 1 ? 'card is' : 'cards are'} due for review` : 'Build your deck and review a little each day'}</p></div><ChevronRight size={20} aria-hidden /></div></Link>
      <Link to="/calendar" className="panel" style={{ color: 'inherit', textDecoration: 'none' }}><div className="row"><div><strong style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>Study calendar</strong><p style={{ marginTop: 4 }}>{nextExam ? `${nextExam.title}: ${nextExam.days_left === 0 ? 'today' : nextExam.days_left === 1 ? 'tomorrow' : `in ${nextExam.days_left} days`}` : 'Schedule study sessions and add your exams'}</p></div><ChevronRight size={20} aria-hidden /></div></Link>
      <div className="grid2">
        <Link to="/medme" className="panel" style={{ color: 'inherit', textDecoration: 'none' }}><strong style={{ fontFamily: 'var(--font-display)' }}>Studify</strong><p className="muted" style={{ marginTop: 4 }}>Your learning partner</p></Link>
        <Link to="/feed" className="panel" style={{ color: 'inherit', textDecoration: 'none' }}><strong style={{ fontFamily: 'var(--font-display)' }}>Health news</strong><p className="muted" style={{ marginTop: 4 }}>What is happening now</p></Link>
        <Link to="/connect" className="panel" style={{ color: 'inherit', textDecoration: 'none' }}><strong style={{ fontFamily: 'var(--font-display)' }}>Connect</strong><p className="muted" style={{ marginTop: 4 }}>Find classmates</p></Link>
        <Link to="/messages" className="panel" style={{ color: 'inherit', textDecoration: 'none' }}><strong style={{ fontFamily: 'var(--font-display)' }}>Messages</strong>{unread > 0 && <span className="badge-count" style={{ marginLeft: 8 }}>{unread}</span>}<p className="muted" style={{ marginTop: 4 }}>Chat with friends</p></Link>
      </div>
      <ProgrammePicker prompt />
      <ContinueCard />
      <Link to="/learn" className="panel" style={{ color: 'inherit', textDecoration: 'none' }}><div className="row"><div><strong style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>My Learning</strong><p style={{ marginTop: 4 }}>Browse your subjects, search, and explore others</p></div><ChevronRight size={20} aria-hidden /></div></Link>
      <Link to="/extra" className="panel" style={{ color: 'inherit', textDecoration: 'none' }}><div className="row"><div><strong style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>Extra courses</strong><p style={{ marginTop: 4 }}>Free coding, AI and health courses with certificates</p></div><ChevronRight size={20} aria-hidden /></div></Link>
    </div>);
}

const Soon = ({ title, body }: { title: string; body: string }) => (
  <div className="empty"><h1>{title}</h1><p className="lede">{body}</p></div>);

export default function Shell({ session }: { session: Session }) {
  const theme = useTheme(session.user.id);
  const navigate = useNavigate();
  const loc = useLocation();
  const [unread, setUnread] = useState(0);
  const loadUnread = useCallback(() => { supabase!.rpc('unread_message_count').then(({ data }) => setUnread(typeof data === 'number' ? data : 0)); }, []);
  useEffect(() => { loadUnread(); }, [loc.pathname, loadUnread]);
  useEffect(() => {
    const t = setInterval(loadUnread, 60000);
    const ch = supabase!.channel('bell').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient_id=eq.${session.user.id}` }, () => loadUnread()).subscribe();
    return () => { clearInterval(t); supabase!.removeChannel(ch); };
  }, [session.user.id, loadUnread]);
  const onYou = ['/profile', '/mastery', '/connect', '/messages', '/chat', '/u', '/settings', '/admin'].some(p => loc.pathname === p || loc.pathname.startsWith(p + '/'));
  const navRef = useRef(navigate); navRef.current = navigate;
  const [isAdmin, setIsAdmin] = useState(false); const [adminChecked, setAdminChecked] = useState(false);
  const prog = useProgramme();
  useEffect(() => {
    // Anonymous usage count: one 'app_open' per browser session. Rows hold only user id, type and time.
    if (sessionStorage.getItem('medmind.opened') !== '1') {
      sessionStorage.setItem('medmind.opened', '1');
      supabase!.from('usage_events').insert({ event_type: 'app_open' }).then(() => undefined);
    }
    supabase!.rpc('is_admin').then(({ data }) => {
      setAdminChecked(true);
      if (data !== true) return;
      setIsAdmin(true);
      // Admins land on the admin panel once per browser session, then can move freely.
      if (sessionStorage.getItem('medmind.adminLanded') !== '1') { sessionStorage.setItem('medmind.adminLanded', '1'); navRef.current('/admin', { replace: true }); }
    });
  }, [session.user.id]);
  const tab = (to: string, label: string, Icon: typeof House, cls = '') => (
    <NavLink to={to} end={to === '/'} className={`tab ${cls}`}>
      {cls ? <span className="disc"><Icon size={28} aria-hidden /></span> : <Icon size={22} aria-hidden />}<span>{label}</span></NavLink>);
  if (adminChecked && !isAdmin && prog.ready && !prog.guest && prog.programmes.length > 0 && !prog.slug) return <ProgrammeGate />;
  return (<>
    <MedalToast />
    <main className="stage stage--app">
      <div className="topbar"><Link to="/messages" className="bell" aria-label={unread > 0 ? `Messages, ${unread} unread` : 'Messages'}><Bell size={24} aria-hidden />
        {unread > 0 && <span className="bell-badge" aria-hidden>{unread > 99 ? '99+' : unread}</span>}</Link></div>
      <Routes>
        <Route path="/" element={<HomePage session={session} />} />
        <Route path="/learn" element={<Learn />} />
        <Route path="/subject" element={<SubjectHub />} />
        <Route path="/extra" element={<ExtraCourses isGuest={session.user.is_anonymous ?? false} />} />
        <Route path="/admin/extra" element={isAdmin ? <Suspense fallback={<p className="muted" aria-busy="true">Loading.</p>}><ManageExtraCourses /></Suspense> : <Soon title="Admin" body="This area is only for the StudyCraft administrator." />} />
        <Route path="/saved" element={<SavedTopics isGuest={session.user.is_anonymous ?? false} />} />
        <Route path="/race" element={<Race />} />
        <Route path="/bonanza" element={<Bonanza />} />
        <Route path="/flashcards" element={<Flashcards />} />
        <Route path="/calendar" element={<StudyCalendar isGuest={session.user.is_anonymous ?? false} />} />
        <Route path="/admin" element={isAdmin ? <Suspense fallback={<p className="muted" aria-busy="true">Loading.</p>}><Admin /></Suspense> : <Soon title="Admin" body="This area is only for the StudyCraft administrator." />} />
        <Route path="/admin/programmes" element={isAdmin ? <Suspense fallback={<p className="muted" aria-busy="true">Loading.</p>}><ManageProgrammes /></Suspense> : <Soon title="Admin" body="This area is only for the StudyCraft administrator." />} />
        <Route path="/quiz" element={<Quiz />} />
        <Route path="/medme" element={<MedMe />} />
        <Route path="/feed" element={<Feed isGuest={session.user.is_anonymous ?? false} />} />
        <Route path="/study" element={<Study />} />
        <Route path="/profile" element={<Profile theme={theme} />} />
        <Route path="/connect" element={<Connect isGuest={session.user.is_anonymous ?? false} />} />
        <Route path="/u" element={<PublicProfile />} />
        <Route path="/messages" element={<Messages isGuest={session.user.is_anonymous ?? false} />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/settings" element={<Settings pref={theme.pref} onTheme={theme.set} isAdmin={isAdmin} isGuest={session.user.is_anonymous ?? false} />} />
        <Route path="/cases" element={<Cases />} />
        <Route path="/cases/view" element={<CaseView />} />
        <Route path="/mastery" element={<><Link to="/profile" className="muted" style={{ color: 'inherit', display: 'inline-block', marginBottom: 12 }}>Back to You</Link><Mastery /></>} />
        <Route path="*" element={<Soon title="Page not found" body="Use the navigation below to get back." />} />
      </Routes>
    </main>
    <nav className="tabs" aria-label="Primary">
      {tab('/', 'Home', House)}{tab('/learn', 'Learn', BookOpen)}{tab('/race', 'Race', Swords, 'tab--race')}
      {tab('/cases', 'Cases', Stethoscope)}
      <Link to="/profile" className="tab" aria-current={onYou ? 'page' : undefined}><User size={22} aria-hidden /><span>You</span></Link>
    </nav></>);
}
