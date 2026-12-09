// Tiny WebAudio synth, so we ship no audio assets. Respects the sound toggle in settings.
import { useSettings } from '@/store/settings';

let ctx;
function tone(freq, dur = 0.08, type = 'sine', gain = 0.08, delay = 0) {
  if (!useSettings.getState().sound) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch {
    /* audio unavailable */
  }
}

export const sounds = {
  move: () => tone(520, 0.06, 'triangle', 0.09),
  capture: () => {
    tone(300, 0.08, 'square', 0.05);
    tone(220, 0.08, 'triangle', 0.07, 0.03);
  },
  check: () => {
    tone(880, 0.07, 'square', 0.04);
    tone(660, 0.09, 'square', 0.04, 0.08);
  },
  end: () => {
    tone(523, 0.12, 'triangle', 0.08);
    tone(659, 0.12, 'triangle', 0.08, 0.12);
    tone(784, 0.2, 'triangle', 0.08, 0.24);
  },
  lowTime: () => tone(1000, 0.05, 'sine', 0.05),
  notify: () => tone(740, 0.1, 'sine', 0.06),
};

export function playForSan(san) {
  if (!san) return;
  if (san.includes('#')) return sounds.end();
  if (san.includes('+')) return sounds.check();
  if (san.includes('x')) return sounds.capture();
  sounds.move();
}
