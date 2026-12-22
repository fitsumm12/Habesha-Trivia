import { QUESTIONS } from './questions.js';

export const DIFFICULTY = {
  easy: { key: 'easy', name: 'Easy', time: 25, mult: 1, levels: [1, 1, 1, 2], fitsumOdds: 0.9 },
  normal: { key: 'normal', name: 'Normal', time: 18, mult: 1.5, levels: [1, 2, 2, 3], fitsumOdds: 0.8 },
  hard: { key: 'hard', name: 'Hard', time: 12, mult: 2, levels: [2, 3, 3, 3], fitsumOdds: 0.65 },
};

export const MODES = {
  classic: { key: 'classic', name: 'Classic', desc: '10 questions. Beat the clock, build streaks.', count: 10, lives: Infinity },
  survival: { key: 'survival', name: 'Survival', desc: 'Endless questions. Three mistakes and you\'re out.', count: Infinity, lives: 3 },
  daily: { key: 'daily', name: 'Daily Challenge', desc: 'The same 10 questions for everyone today. One try.', count: 10, lives: Infinity },
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function seedFrom(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Build the question deck. Questions are ordered so difficulty ramps up, and options
 * are shuffled per question. `answer` is the index of the correct option after shuffling.
 */
export function buildDeck({ mode, category, difficulty, day }) {
  const rnd = mode === 'daily' ? mulberry32(seedFrom(day)) : Math.random;
  const pool = QUESTIONS.filter((q) => mode === 'daily' || category === 'all' || q.category === category);
  let picked;
  if (mode === 'daily') {
    picked = shuffle(pool, rnd).slice(0, 10).sort((a, b) => a.difficulty - b.difficulty);
  } else {
    // weight questions toward the chosen difficulty's levels, then ramp easy → hard
    const lv = DIFFICULTY[difficulty].levels;
    const weight = (q) => lv.filter((l) => l === q.difficulty).length + 0.15;
    picked = pool
      .map((q) => ({ q, k: rnd() ** (1 / weight(q)) }))
      .sort((a, b) => b.k - a.k)
      .map((x) => x.q);
    const n = Math.min(picked.length, MODES[mode].count);
    picked = picked.slice(0, n).sort((a, b) => a.difficulty - b.difficulty || rnd() - 0.5);
  }
  return picked.map((q) => {
    const order = shuffle([0, 1, 2, 3], rnd);
    return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(0) };
  });
}

/** Points for a correct answer. */
export function scoreFor({ timeLeft, timeLimit, streak, difficulty, qDifficulty }) {
  const base = 100 + (qDifficulty - 1) * 50;
  const speed = Math.round((Math.max(0, timeLeft) / timeLimit) * 100);
  const combo = 1 + Math.min(streak, 10) * 0.1;
  return Math.round((base + speed) * combo * DIFFICULTY[difficulty].mult);
}

export function starsFor(accuracy) {
  return accuracy >= 0.9 ? 3 : accuracy >= 0.7 ? 2 : accuracy >= 0.4 ? 1 : 0;
}

export function rankFor(accuracy) {
  if (accuracy >= 0.9) return { title: 'Habesha Legend', amharic: 'አፈ ታሪክ' };
  if (accuracy >= 0.7) return { title: 'Scholar of Axum', amharic: 'ሊቅ' };
  if (accuracy >= 0.4) return { title: 'Explorer', amharic: 'ተጓዥ' };
  return { title: 'Curious Tourist', amharic: 'ጎብኚ' };
}

/** Ask Fitsum: returns the index he recommends. He is right most of the time. */
export function askFitsum(question, removed, odds, rnd = Math.random) {
  if (rnd() < odds) return question.answer;
  const wrong = [0, 1, 2, 3].filter((i) => i !== question.answer && !removed.includes(i));
  return wrong.length ? wrong[Math.floor(rnd() * wrong.length)] : question.answer;
}

export const FITSUM_LINES = [
  'Fitsum is 100% sure. Fitsum is usually 60% sure.',
  'Fitsum says this one. He also says he once out-ran a hyena.',
  'Fitsum checked with his grandmother. She agrees. Probably.',
  'Fitsum is on his third buna. He can see the answer. And sounds.',
  'Fitsum would bet his favourite netela on it.',
  'Fitsum read this on a sign in Lalibela. Or was it a menu?',
  'Fitsum says trust him. Fitsum has said this before.',
  'Fitsum closed his eyes and pointed. Very scientific.',
];
