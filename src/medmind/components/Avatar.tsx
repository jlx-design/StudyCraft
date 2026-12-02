import { useEffect, useState } from 'react';
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const hue = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
/** Profile photo when there is one, otherwise initials. */
export default function Avatar({ name, size = 44, ring = false, src }: { name: string; size?: number; ring?: boolean; src?: string | null }) {
  const [bad, setBad] = useState(false);
  useEffect(() => { setBad(false); }, [src]);
  const cls = ring ? 'avatar avatar-ring' : 'avatar';
  if (src && !bad) return <img src={src} alt="" aria-hidden width={size} height={size} onError={() => setBad(true)} className={cls} style={{ width: size, height: size, objectFit: 'cover' }} />;
  return (
    <span aria-hidden className={cls}
      style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(145deg, hsl(${hue(name)} 60% 42%), hsl(${(hue(name) + 30) % 360} 55% 28%))` }}>{initials(name)}</span>);
}
