import { Bot, BrainCircuit, CodeXml, Database, Globe, Monitor, ShieldPlus, type LucideIcon } from 'lucide-react';

interface Look { Icon: LucideIcon; color: string }

// Each course gets its own rounded tile. Words in the title or provider pick the icon;
// courses added later fall back to an icon for their topic.
const BY_WORD: [RegExp, Look][] = [
  [/cs50|computer science/i, { Icon: Monitor, color: '#8b7bf0' }],
  [/claude|fluency|assistant|chatbot/i, { Icon: Bot, color: '#34c08a' }],
  [/kaggle|pandas|sql|data/i, { Icon: Database, color: '#3ba6e8' }],
  [/elements of ai|machine learning|artificial intelligence/i, { Icon: BrainCircuit, color: '#e0a32e' }],
  [/\bwho\b|health|outbreak/i, { Icon: ShieldPlus, color: '#ef6b73' }],
  [/freecodecamp|web design|javascript|python|coding/i, { Icon: CodeXml, color: '#5b8def' }],
];
const BY_CATEGORY: Record<string, Look> = {
  coding: { Icon: CodeXml, color: '#5b8def' }, ai: { Icon: BrainCircuit, color: '#e0a32e' },
  data: { Icon: Database, color: '#3ba6e8' }, health: { Icon: ShieldPlus, color: '#ef6b73' },
};

export function courseLook(title: string, provider: string, category: string): Look {
  const text = `${title} ${provider}`;
  return BY_WORD.find(([re]) => re.test(text))?.[1] ?? BY_CATEGORY[category] ?? { Icon: Globe, color: '#98b2fa' };
}

export default function CourseIcon({ title, provider, category, size = 56 }: { title: string; provider: string; category: string; size?: number }) {
  const { Icon, color } = courseLook(title, provider, category);
  return (
    <span aria-hidden style={{ flex: '0 0 auto', width: size, height: size, borderRadius: 16, display: 'grid', placeItems: 'center', background: `color-mix(in srgb, ${color} 20%, transparent)`, border: `1px solid color-mix(in srgb, ${color} 35%, transparent)`, color }}>
      <Icon size={Math.round(size * 0.5)} strokeWidth={1.8} />
    </span>);
}
