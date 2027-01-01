import { Link } from 'react-router-dom';
import Markdown from '../components/Markdown';
import { PRIVACY, TERMS } from '../lib/legal';

// Public page: works before sign-in, so people can read it on the sign-up screen.
export default function Legal({ kind }: { kind: 'privacy' | 'terms' }) {
  return (
    <main className="stage">
      <div className="stack" style={{ gap: 'var(--space-5)' }}>
        <Link to="/" className="muted" style={{ color: 'inherit' }}>Back to StudyCraft</Link>
        <h1>{kind === 'privacy' ? 'Privacy Policy' : 'Terms of Use'}</h1>
        <Markdown text={kind === 'privacy' ? PRIVACY : TERMS} />
        <p className="muted">{kind === 'privacy' ? <Link to="/terms" style={{ color: 'var(--gold, var(--amber-400))' }}>Read the Terms of Use</Link> : <Link to="/privacy" style={{ color: 'var(--gold, var(--amber-400))' }}>Read the Privacy Policy</Link>}</p>
      </div>
    </main>);
}
