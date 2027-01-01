import { useState } from 'react';
import { Check, ChevronRight, ListChecks } from 'lucide-react';
import { moduleName } from '../lib/learn';
import { CardIcon } from './CardLink';
import Sheet from './Sheet';

interface Topic { id: string; name: string; count: number }
const qs = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`;

/** One tidy row showing the chosen topics. Tapping it opens the full list. Nothing chosen means every topic. */
export default function TopicPicker({ topics, sel, onChange }: { topics: Topic[]; sel: string[]; onChange: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const list = [...topics].sort((a, b) => Number(a.name === 'General') - Number(b.name === 'General'));
  const chosen = list.filter(t => sel.includes(t.id)); const total = (chosen.length ? chosen : list).reduce((s, t) => s + t.count, 0);
  const label = chosen.length === 0 ? 'All topics' : chosen.length <= 2 ? chosen.map(moduleName).join(', ') : `${chosen.length} topics chosen`;
  const toggle = (id: string) => onChange(sel.includes(id) ? sel.filter(x => x !== id) : [...sel, id]);
  const row = (key: string, name: string, count: number, on: boolean, tap: () => void) => (
    <button key={key} className="tickrow" role="checkbox" aria-checked={on} onClick={tap}><span className="tick">{on && <Check size={16} strokeWidth={3} aria-hidden />}</span><span className="grow">{name}</span><span className="muted">{count}</span></button>);
  return (<>
    <button className="panel cardrow pickrow" aria-haspopup="dialog" onClick={() => setOpen(true)}><CardIcon icon={ListChecks} />
      <span className="grow"><strong>{label}</strong><span className="muted" style={{ display: 'block', marginTop: 2 }}>{qs(total)} · tap to choose</span></span><ChevronRight size={20} aria-hidden style={{ opacity: .6, flex: 'none' }} /></button>
    {open && <Sheet title="Choose topics" onClose={() => setOpen(false)}
      action={<button className="btn btn--ghost" style={{ minHeight: 44, color: 'inherit' }} disabled={sel.length === 0} onClick={() => onChange([])}>Clear</button>}
      footer={<button className="btn btn--amber" onClick={() => setOpen(false)}>Done · {qs(total)}</button>}>
      <div className="list" role="group" aria-label="Topics">{row('all', 'All topics', list.reduce((s, t) => s + t.count, 0), sel.length === 0, () => onChange([]))}
        {list.map(t => row(t.id, moduleName(t), t.count, sel.includes(t.id), () => toggle(t.id)))}</div></Sheet>}
  </>);
}
