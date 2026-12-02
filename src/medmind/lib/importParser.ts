export interface ImportItem { stem: string; options: string[]; correct: number; explanation: string; difficulty?: string; topic?: string }
export interface ParseResult { items: ImportItem[]; problems: string[] }

const LETTERS = 'ABCDEF';
const stripOpt = (s: string) => s.replace(/^\s*(?:\(?[A-Fa-f]\)|[A-Fa-f][.):])\s+/, '').trim();

/** Letter ("B", "B)", "(B)") or the full text of an option. Returns -1 when it cannot tell. */
function resolveAnswer(raw: string, options: string[]): number {
  const s = raw.trim();
  const m = s.match(/^\(?([A-Fa-f])\)?(?:[.):\s]|$)/);
  if (m) return LETTERS.indexOf(m[1].toUpperCase());
  return options.findIndex(o => o.toLowerCase() === stripOpt(s).toLowerCase());
}

function check(stem: string, opts: string[], correct: number, why: string): string | null {
  if (stem.length < 10) return 'the question text is too short';
  if (opts.length < 2 || opts.length > 6) return 'it needs 2 to 6 options';
  if (new Set(opts.map(o => o.toLowerCase())).size !== opts.length) return 'two options are identical';
  if (!(correct >= 0 && correct < opts.length)) return 'I could not tell which option is correct (use a letter such as B)';
  if (why.length < 5) return 'the explanation is missing';
  return null;
}

function fromJson(data: unknown): ParseResult {
  const arr = Array.isArray(data) ? data : Array.isArray((data as { questions?: unknown })?.questions) ? (data as { questions: unknown[] }).questions : null;
  if (!arr) return { items: [], problems: ['The JSON must be a list of questions.'] };
  const items: ImportItem[] = []; const problems: string[] = [];
  arr.forEach((q, idx) => {
    const o = (q ?? {}) as Record<string, unknown>;
    const stem = String(o.stem ?? o.question ?? '').trim();
    const rawOpts = o.options ?? o.choices;
    const opts = Array.isArray(rawOpts) ? rawOpts.map(x => stripOpt(String(x)))
      : rawOpts && typeof rawOpts === 'object' ? Object.values(rawOpts as object).map(x => stripOpt(String(x))) : [];
    const ansRaw = o.answer ?? o.correct ?? o.correct_answer;
    let correct = -1;
    if (typeof o.correct_index === 'number') correct = o.correct_index;
    else if (typeof ansRaw === 'string') correct = resolveAnswer(ansRaw, opts);
    const why = String(o.explanation ?? o.why ?? '').trim();
    const p = check(stem, opts, correct, why);
    if (p) problems.push(`Question ${idx + 1}: ${p}.`);
    else items.push({ stem, options: opts, correct, explanation: why, difficulty: o.difficulty ? String(o.difficulty) : undefined, topic: o.topic ? String(o.topic) : undefined });
  });
  return { items, problems };
}

interface Draft { stem: string; options: string[]; answer: string; why: string; diff: string; topic: string; mode: 'stem' | 'opts' | 'why' }
function fromText(raw: string): ParseResult {
  const explicitQ = /^\s*Q(?:uestion)?\s*\d*\s*[:.)]\s*(.*)$/i;
  const numQ = /^\s*\d+\s*[.)]\s+(.*)$/;
  const opt = /^\s*\(?([A-Fa-f])[.):]\s+(.*)$/;
  const ans = /^\s*(?:correct\s+)?answer\s*[:\-]\s*(.*)$/i;
  const why = /^\s*(?:explanation|why|rationale)\s*[:\-]\s*(.*)$/i;
  const diff = /^\s*difficulty\s*[:\-]\s*(.*)$/i;
  const topicRe = /^\s*topic\s*[:\-]\s*(.*)$/i;
  const drafts: Draft[] = [];
  const begin = (stem: string) => { drafts.push({ stem, options: [], answer: '', why: '', diff: '', topic: '', mode: 'stem' }); };
  for (const line of raw.replace(/\r/g, '').split('\n')) {
    if (!line.trim()) continue;
    const cur: Draft | undefined = drafts[drafts.length - 1];
    let m: RegExpMatchArray | null;
    if (cur && (m = line.match(ans))) { cur.answer = m[1].trim(); cur.mode = 'opts'; continue; }
    if (cur && (m = line.match(why))) { cur.why = m[1].trim(); cur.mode = 'why'; continue; }
    if (cur && (m = line.match(diff))) { cur.diff = m[1].trim(); continue; }
    if (cur && (m = line.match(topicRe))) { cur.topic = m[1].trim(); continue; }
    if (cur && (m = line.match(opt))) { cur.options.push(m[2].trim()); cur.mode = 'opts'; continue; }
    if ((m = line.match(explicitQ))) { begin(m[1].trim()); continue; }
    if ((m = line.match(numQ)) && (!cur || cur.options.length > 0 || cur.answer)) { begin(m[1].trim()); continue; }
    if (!cur) { begin(line.trim()); continue; }
    if (cur.mode === 'stem') cur.stem += ' ' + line.trim(); else if (cur.mode === 'why') cur.why += ' ' + line.trim();
  }
  const items: ImportItem[] = []; const problems: string[] = [];
  drafts.forEach((d, idx) => {
    const correct = resolveAnswer(d.answer, d.options);
    const p = check(d.stem, d.options, correct, d.why);
    if (p) problems.push(`Question ${idx + 1}: ${p}.`);
    else items.push({ stem: d.stem, options: d.options, correct, explanation: d.why, difficulty: d.diff || undefined, topic: d.topic || undefined });
  });
  return { items, problems };
}

export function parseQuestions(input: string): ParseResult {
  const text = input.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  if (!text) return { items: [], problems: [] };
  if (text.startsWith('[') || text.startsWith('{')) {
    try { return fromJson(JSON.parse(text)); }
    catch { return { items: [], problems: ['This looks like JSON but could not be read. Check for a missing comma or bracket.'] }; }
  }
  return fromText(text);
}
