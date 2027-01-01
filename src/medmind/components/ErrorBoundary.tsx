import { Component, type ReactNode } from 'react';

// If any screen crashes, show a friendly page instead of a blank one.
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err: unknown) { console.error('StudyCraft screen error', err); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="stage"><div className="grow stack" style={{ justifyContent: 'center' }}>
        <h1>Something went wrong</h1>
        <p className="lede">Please reload the page. If it keeps happening, tell the StudyCraft team using the contact email in the Privacy Policy.</p>
        <button className="btn btn--amber" onClick={() => window.location.reload()}>Reload</button>
      </div></main>);
  }
}
