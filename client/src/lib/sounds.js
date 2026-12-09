// Tiny WebAudio synth, so we ship no audio assets. Respects the sound toggle in settings.
// Browsers only allow audio after a user gesture, so nothing plays until the first click or key press.
import { useSettings } from '@/store/settings';

let ctx;
let master;
let noiseBuf;

function audio() {
  if (!useSettings.getState().sound) return null;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      // Loud but safe: boost into a compressor that catches the peaks, then a little makeup gain.
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 10;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      const out = ctx.createGain();
      out.gain.value = 1.4;
      master = ctx.createGain();
      master.gain.value = 2.2;
      master.connect(comp).connect(out).connect(ctx.destination);
    }
    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
      return null; // not unlocked yet: skip instead of queueing a burst of sounds
    }
    return ctx;
  } catch {
    return null;
  }
}

/** Call from any user gesture to unlock audio (wired globally in App). */
export function unlockAudio() {
  try {
    audio();
  } catch {
    /* ignore */
  }
}

/** Runs fn once audio is actually running (the first gesture resumes it asynchronously). */
export function afterUnlock(fn) {
  try {
    audio();
    if (ctx) ctx.resume().then(fn, () => {});
  } catch {
    /* ignore */
  }
}

function tone(freq, dur = 0.08, type = 'sine', gain = 0.08, delay = 0, slideTo = null) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(a) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // brown-ish: soft, airy
      d[i] = last * 3.5;
    }
  }
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  return src;
}

/** Filtered air sweep: the "travel" sound for scroll chapters and page changes. */
function whoosh(from = 300, to = 1400, dur = 0.7, gain = 0.18) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const src = noise(a);
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur * 0.6);
  f.frequency.exponentialRampToValueAtTime(from, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

/** Bell / gong from inharmonic partials. */
function bell(base, dur, gain) {
  [1, 2.01, 2.76, 4.07].forEach((m, i) => tone(base * m, dur / (1 + i * 0.6), 'sine', gain / (1 + i), 0));
}

let lastImpact = 0;
let ambience = null;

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

  // ---- realm / motion sounds ----
  /** Soft tick for buttons and chips. */
  tap: () => tone(1250, 0.035, 'sine', 0.06),
  /** Scroll chapter change on the journey. */
  travel: () => whoosh(260, 1200, 0.8, 0.16),
  /** Route change inside the app. */
  page: () => whoosh(420, 1600, 0.45, 0.12),
  /** A stone piece crashing onto the board in the journey. */
  impact: () => {
    const now = performance.now();
    if (now - lastImpact < 900) return;
    lastImpact = now;
    tone(70, 0.5, 'sine', 0.22, 0, 38);
    whoosh(120, 380, 0.35, 0.12);
  },
  /** The Oracle rising from the rift. */
  rise: () => {
    tone(55, 2.2, 'sine', 0.12, 0, 82);
    tone(110, 2.2, 'triangle', 0.035, 0.2, 165);
    whoosh(180, 900, 1.8, 0.08);
  },
  /** "Awaken the Oracle": a slow shimmering chord. */
  awaken: () => [392, 587.3, 784, 1174.7].forEach((f, i) => tone(f, 1.4, 'sine', 0.05, i * 0.09)),
  /** Passing the Gateway (successful login / signup). */
  gate: () => {
    whoosh(300, 2400, 0.6, 0.12);
    [523.3, 784, 1046.5].forEach((f, i) => tone(f, 0.9, 'sine', 0.05, 0.08 + i * 0.07));
  },
  /** The duel intro: a low gong. */
  duel: () => bell(98, 2.6, 0.14),
  /** Checkmate: the king crumbles to ash. */
  dust: () => {
    whoosh(2400, 5200, 2.4, 0.07);
    whoosh(600, 1400, 1.8, 0.05);
  },
  /** One of the six stones igniting in the opening (rises a step with each stone). */
  stone: (i) => {
    const f = [261.6, 293.7, 329.6, 392, 440, 523.3][i % 6];
    tone(f, 1.1, 'sine', 0.05);
    tone(f * 2, 0.6, 'sine', 0.018, 0.02);
  },
  /** The snap: a dry click, a low hit, then the world blowing away. */
  snap: () => {
    const a = audio();
    if (!a) return;
    const t = a.currentTime;
    const src = noise(a);
    const f = a.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 2500;
    const g = a.createGain();
    g.gain.setValueAtTime(0.6, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    src.connect(f).connect(g).connect(master);
    src.start(t);
    src.stop(t + 0.08);
    tone(60, 1.4, 'sine', 0.25, 0.03, 32);
    whoosh(1800, 5200, 2.8, 0.09);
  },
  /** Modal / panel opening. */
  open: () => tone(660, 0.18, 'sine', 0.04, 0, 990),

  /** Quiet wind under the journey. Returns a stop function. */
  ambience: () => {
    const a = audio();
    if (!a || ambience) return () => {};
    const src = noise(a);
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const lfo = a.createOscillator();
    const lfoGain = a.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(f.frequency);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.05, a.currentTime + 2.5);
    src.connect(f).connect(g).connect(master);
    src.start();
    lfo.start();
    ambience = { src, lfo, g };
    return () => {
      if (!ambience) return;
      const t = a.currentTime;
      ambience.g.gain.cancelScheduledValues(t);
      ambience.g.gain.setValueAtTime(ambience.g.gain.value, t);
      ambience.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      ambience.src.stop(t + 0.9);
      ambience.lfo.stop(t + 0.9);
      ambience = null;
    };
  },
};

export function playForSan(san) {
  if (!san) return;
  if (san.includes('#')) return sounds.end();
  if (san.includes('+')) return sounds.check();
  if (san.includes('x')) return sounds.capture();
  sounds.move();
}
