export interface Option { id: string; body: string }
export interface DisplayOption extends Option { label: string }
const LABELS = 'ABCDEFGH';

export function shuffle<T>(items: readonly T[], rand: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Shuffles options, then assigns labels by display position. Identity is always the option id. */
export function presentOptions(options: readonly Option[], rand?: () => number): DisplayOption[] {
  return shuffle(options, rand).map((o, i) => ({ ...o, label: LABELS[i] ?? String(i + 1) }));
}
export function validateOptions(options: readonly Option[]): string | null {
  if (options.length < 2) return 'A question needs at least two options.';
  if (new Set(options.map(o => o.id)).size !== options.length) return 'Duplicate option ids.';
  if (new Set(options.map(o => o.body.trim().toLowerCase())).size !== options.length) return 'Duplicate option text.';
  return null;
}
