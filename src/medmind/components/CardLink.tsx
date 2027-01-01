import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, type LucideIcon } from 'lucide-react';

export const CardIcon = ({ icon: Icon, size = 28 }: { icon: LucideIcon; size?: number }) => <Icon size={size} strokeWidth={1.8} className="cardico" aria-hidden />;

/** A wide card that links somewhere: gold icon, title, text, arrow. */
export default function CardLink({ to, icon, title, className = '', children }: { to: string; icon: LucideIcon; title: string; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={`panel cardlink ${className}`}><div className="cardrow"><CardIcon icon={icon} />
      <div className="grow"><strong style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>{title}</strong>{children}</div>
      <ChevronRight size={20} aria-hidden style={{ opacity: .6, flex: 'none' }} /></div></Link>);
}
