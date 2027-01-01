import { useEffect, useRef, type ReactNode } from 'react';

/** A panel that slides over the bottom of the screen. Closes on Escape, on the dark area, or from its own buttons. */
export default function Sheet({ title, onClose, children, footer, action }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; action?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null); const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null; const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    (box.current?.querySelector<HTMLElement>('[aria-checked=true]') ?? box.current)?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    window.addEventListener('keydown', k); return () => { window.removeEventListener('keydown', k); document.body.style.overflow = overflow; back?.focus(); };
  }, []);
  return (
    <div className="backdrop" onClick={onClose}><div ref={box} tabIndex={-1} className="sheet" role="dialog" aria-modal="true" aria-label={title} style={{ outline: 'none' }} onClick={e => e.stopPropagation()}>
      <div className="row"><h2 style={{ fontSize: 20 }}>{title}</h2>{action ?? <button className="btn btn--ghost" style={{ minHeight: 44, color: 'inherit' }} onClick={onClose}>Close</button>}</div>
      <div className="sheet-body">{children}</div>{footer}</div></div>);
}
