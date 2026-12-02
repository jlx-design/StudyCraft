// Tiny sound effects made with the Web Audio API, so no audio files are downloaded.
// Browsers only allow sound after a tap, so call unlockAudio() inside a tap handler first.
const KEY = 'medmind.sound';
let ctx: AudioContext | null = null;

export function soundOn(): boolean { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } }
export function setSoundOn(on: boolean) { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* optional */ } }

export function unlockAudio() {
  if (!soundOn()) return;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = ctx ?? new AC();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* sound is optional */ }
}

function tone(c: AudioContext, freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine', endFreq?: number) {
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, at);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(c.destination); o.start(at); o.stop(at + dur + 0.02);
}

function play(fn: (c: AudioContext, t: number) => void) {
  if (!soundOn()) return;
  try { unlockAudio(); if (ctx) fn(ctx, ctx.currentTime + 0.005); } catch { /* sound is optional */ }
}

/** A soft click when an option is chosen. */
export const playTap = () => play((c, t) => tone(c, 1500, t, 0.035, 0.05, 'triangle'));
/** A crisp click followed by a bright two-note ding. */
export const playCorrect = () => play((c, t) => {
  tone(c, 1900, t, 0.02, 0.07, 'square');
  tone(c, 880, t + 0.03, 0.22, 0.17); tone(c, 1318.5, t + 0.12, 0.38, 0.17);
});
/** A gentle low tone, not harsh. */
export const playWrong = () => play((c, t) => { tone(c, 220, t, 0.28, 0.13, 'triangle', 165); tone(c, 165, t + 0.12, 0.3, 0.1, 'triangle', 130); });
/** A short rising phrase when a quiz finishes. */
export const playDone = () => play((c, t) => { [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => tone(c, f, t + k * 0.11, 0.3, 0.14)); });
