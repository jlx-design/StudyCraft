import type { ReactNode } from 'react';

// Small, safe renderer: headings, bullet and numbered lists, **bold**. Everything is plain text, never raw HTML.
function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') && p.endsWith('**') && p.length > 4 ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>));
}
export default function Markdown({ text }: { text: string }) {
  return (
    <div className="stack" style={{ gap: 12 }}>
      {text.replace(/\r/g, '').replace(/^#{1,4}\s+.*$/gm, '\n$&\n').split(/\n{2,}/).map((block, i) => {
        const lines = block.split('\n').filter(l => l.trim());
        if (lines.length === 0) return null;
        const h = lines.length === 1 ? lines[0].match(/^#{1,4}\s+(.*)$/) : null;
        if (h) return <h2 key={i} style={{ fontSize: 18 }}>{inline(h[1])}</h2>;
        if (lines.every(l => /^\s*[-*]\s+/.test(l))) return <ul key={i} style={{ margin: 0, paddingLeft: 20 }}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*]\s+/, ''))}</li>)}</ul>;
        if (lines.every(l => /^\s*\d+[.)]\s+/.test(l))) return <ol key={i} style={{ margin: 0, paddingLeft: 22 }}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*\d+[.)]\s+/, ''))}</li>)}</ol>;
        return <p key={i} style={{ color: 'inherit' }}>{inline(lines.join(' '))}</p>;
      })}
    </div>);
}
