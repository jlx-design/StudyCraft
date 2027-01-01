// Every theme works everywhere. Extra themes unlock as the student levels up (cosmetic only).
export type ThemeId = 'system' | 'dark' | 'light' | 'cobalt' | 'lagoon' | 'dusk' | 'forest' | 'mint' | 'ember' | 'sky' | 'rose' | 'sand' | 'aurora' | 'blush' | 'obsidian' | 'ocean' | 'lavender' | 'crimson' | 'peach' | 'plum' | 'lemon' | 'emerald' | 'ice' | 'graphite' | 'amethyst' | 'copper' | 'cloud' | 'nebula' | 'rosewater' | 'volcano' | 'pistachio' | 'arctic' | 'linen' | 'royal' | 'jade';
export interface ThemeInfo { id: ThemeId; name: string; note: string; level: number; mode: 'dark' | 'light'; preview: string }
export const THEMES: ThemeInfo[] = [
  { id: 'system', name: 'System', note: 'Follows your device: Light or Dark.', level: 1, mode: 'dark', preview: 'linear-gradient(90deg,#E8EEFF 50%,#0B1048 50%)' },
  { id: 'dark', name: 'Dark', note: 'Deep midnight for night study.', level: 1, mode: 'dark', preview: 'linear-gradient(180deg,#0B1048,#05063F)' },
  { id: 'light', name: 'Light', note: 'Soft white-blue for daylight.', level: 1, mode: 'light', preview: '#F4F6FF' },
  { id: 'cobalt', name: 'Cobalt', note: 'The StudyCraft classic look.', level: 1, mode: 'dark', preview: 'linear-gradient(165deg,#2F55F5,#0A0F6B)' },
  { id: 'lagoon', name: 'Lagoon', note: 'Calm, deep teal.', level: 2, mode: 'dark', preview: 'linear-gradient(180deg,#0B4A52,#041E26)' },
  { id: 'dusk', name: 'Dusk', note: 'Rich violet evening.', level: 3, mode: 'dark', preview: 'linear-gradient(180deg,#34206E,#130B36)' },
  { id: 'forest', name: 'Forest', note: 'Deep woodland green.', level: 4, mode: 'dark', preview: 'linear-gradient(180deg,#0E3B2C,#04170F)' },
  { id: 'mint', name: 'Mint', note: 'Fresh light green.', level: 5, mode: 'light', preview: '#EAF8F0' },
  { id: 'ember', name: 'Ember', note: 'Warm glowing dark.', level: 6, mode: 'dark', preview: 'linear-gradient(180deg,#4A1F10,#1C0A05)' },
  { id: 'sky', name: 'Sky', note: 'Clear light blue.', level: 7, mode: 'light', preview: '#E8F2FD' },
  { id: 'rose', name: 'Rose', note: 'Deep wine and rose.', level: 8, mode: 'dark', preview: 'linear-gradient(180deg,#5A1630,#1F0812)' },
  { id: 'sand', name: 'Sand', note: 'Warm paper tones.', level: 9, mode: 'light', preview: '#F6EFE0' },
  { id: 'aurora', name: 'Aurora', note: 'Northern lights, teal to violet.', level: 10, mode: 'dark', preview: 'linear-gradient(160deg,#0B4A52,#34206E 70%,#130B36)' },
  { id: 'blush', name: 'Blush', note: 'Soft light pink.', level: 11, mode: 'light', preview: '#FCEDF1' },
  { id: 'obsidian', name: 'Obsidian', note: 'Near-black for the dedicated.', level: 12, mode: 'dark', preview: 'linear-gradient(180deg,#17171F,#07070B)' },
  { id: 'ocean', name: 'Ocean', note: 'Deep sea blue.', level: 14, mode: 'dark', preview: 'linear-gradient(180deg,#0A3A6B,#03142B)' },
  { id: 'lavender', name: 'Lavender', note: 'Soft purple tints.', level: 16, mode: 'light', preview: '#EFEAFD' },
  { id: 'crimson', name: 'Crimson', note: 'Bold deep red.', level: 18, mode: 'dark', preview: 'linear-gradient(180deg,#5B0F1E,#1E0509)' },
  { id: 'peach', name: 'Peach', note: 'Warm light orange.', level: 20, mode: 'light', preview: '#FFF0E6' },
  { id: 'plum', name: 'Plum', note: 'Rich purple and magenta.', level: 25, mode: 'dark', preview: 'linear-gradient(180deg,#4B1C5E,#190A22)' },
  { id: 'lemon', name: 'Lemon', note: 'Fresh light yellow.', level: 30, mode: 'light', preview: '#FFF9DB' },
  { id: 'emerald', name: 'Emerald', note: 'Jewel green.', level: 35, mode: 'dark', preview: 'linear-gradient(180deg,#0B5A3C,#03251A)' },
  { id: 'ice', name: 'Ice', note: 'Pale glacier blue.', level: 40, mode: 'light', preview: '#E6F6FA' },
  { id: 'graphite', name: 'Graphite', note: 'Calm neutral grey.', level: 45, mode: 'dark', preview: 'linear-gradient(180deg,#2B2F3A,#0F1117)' },
  { id: 'amethyst', name: 'Amethyst', note: 'Royal violet.', level: 50, mode: 'dark', preview: 'linear-gradient(180deg,#5B2A86,#1B0B30)' },
  { id: 'copper', name: 'Copper', note: 'Warm metallic brown.', level: 60, mode: 'dark', preview: 'linear-gradient(180deg,#6B3A1B,#241107)' },
  { id: 'cloud', name: 'Cloud', note: 'Light cool grey.', level: 70, mode: 'light', preview: '#F1F3F8' },
  { id: 'nebula', name: 'Nebula', note: 'Deep space, violet to indigo.', level: 80, mode: 'dark', preview: 'linear-gradient(160deg,#1B1464,#5B1E78 55%,#0B0B2E)' },
  { id: 'rosewater', name: 'Rosewater', note: 'Pale rose.', level: 90, mode: 'light', preview: '#FDEEF0' },
  { id: 'volcano', name: 'Volcano', note: 'Molten red and black.', level: 100, mode: 'dark', preview: 'linear-gradient(180deg,#7A1F0B,#2A0A04)' },
  { id: 'pistachio', name: 'Pistachio', note: 'Soft light green.', level: 110, mode: 'light', preview: '#EEF7E3' },
  { id: 'arctic', name: 'Arctic', note: 'Cold steel blue.', level: 120, mode: 'dark', preview: 'linear-gradient(180deg,#164B6E,#0A2036)' },
  { id: 'linen', name: 'Linen', note: 'Natural light cream.', level: 130, mode: 'light', preview: '#F7F1E7' },
  { id: 'royal', name: 'Royal', note: 'Majestic navy.', level: 140, mode: 'dark', preview: 'linear-gradient(180deg,#14286B,#070F2E)' },
  { id: 'jade', name: 'Jade', note: 'Deep green-teal, the top-level prize.', level: 150, mode: 'dark', preview: 'linear-gradient(180deg,#0F5E4F,#04261F)' },
];
// Same curve as the server: 40 x (level - 1) to the power 1.5. There are 150 levels.
export const MAX_LEVEL = 150;
export const xpForLevel = (level: number) => Math.round(40 * Math.pow(Math.max(level, 1) - 1, 1.5));
