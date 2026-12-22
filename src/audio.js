// Tiny Web Audio synth for UI sounds. No audio files needed.
let ctx = null;
let muted = false;
try {
  muted = localStorage.getItem('ht-muted') === '1';
} catch {
  /* storage unavailable */
}

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, { type = 'triangle', vol = 0.12, slide = 0 } = {}) {
  const c = ac();
  if (!c || muted) return;
  const t = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  click: () => tone(660, 0, 0.06, { vol: 0.06 }),
  correct: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.22, { vol: 0.1 })),
  wrong: () => {
    tone(220, 0, 0.25, { type: 'sawtooth', vol: 0.06, slide: 0.6 });
    tone(180, 0.12, 0.3, { type: 'sawtooth', vol: 0.05, slide: 0.6 });
  },
  tick: () => tone(1400, 0, 0.03, { type: 'square', vol: 0.03 }),
  streak: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.05, 0.15, { type: 'square', vol: 0.05 })),
  lifeline: () => tone(500, 0, 0.25, { vol: 0.08, slide: 2 }),
  fanfare: () => [62, 66, 69, 74, 71, 74, 78].forEach((m, i) => tone(440 * 2 ** ((m - 69) / 12), i * 0.12, i === 6 ? 0.8 : 0.18, { vol: 0.1 })),
  timeout: () => tone(300, 0, 0.5, { type: 'square', vol: 0.05, slide: 0.5 }),
};

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  try {
    localStorage.setItem('ht-muted', m ? '1' : '0');
  } catch {
    /* ignore */
  }
}
