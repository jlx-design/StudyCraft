import { useEffect } from 'react'
import Logo from './Logo'

// Short brand moment shown once per browser session. Tap anywhere or press Skip to continue at once.
export default function BrandSplash({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1800)
    return () => clearTimeout(t)
  }, [onDone])

  return (
    <main className="stage" onClick={onDone}>
      <div className="grow stack splash splash-c" style={{ justifyContent: 'center' }}>
        <div className="orbit">
          <svg className="rings" viewBox="0 0 260 260" aria-hidden="true">
            <circle className="ring" cx="130" cy="130" r="122" fill="none" stroke="rgba(255,255,255,.4)" strokeWidth="2" strokeLinecap="round" strokeDasharray="150 620" />
            <circle className="ring r2" cx="130" cy="130" r="100" fill="none" stroke="rgba(152,178,250,.55)" strokeWidth="2" strokeLinecap="round" strokeDasharray="90 540" />
          </svg>
          <Logo size={104} />
        </div>
        <h1>StudyCraft</h1>
        <h2 style={{ color: 'var(--gold, var(--amber-400))' }}>Learn. Master. Compete.</h2>
      </div>
      <button className="btn btn--ghost" onClick={onDone}>Skip</button>
    </main>
  )
}
