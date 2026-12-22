// Data and game-logic checks: run with `npm test`.
import { QUESTIONS, CATEGORIES } from '../src/questions.js';
import { buildDeck, scoreFor, askFitsum, MODES, DIFFICULTY } from '../src/game.js';

let failures = 0;
const fail = (m) => {
  failures++;
  console.error('FAIL', m);
};

const cats = new Set(CATEGORIES.map((c) => c.key));
const seen = new Set();
for (const q of QUESTIONS) {
  if (!cats.has(q.category)) fail(`#${q.id} bad category ${q.category}`);
  if (![1, 2, 3].includes(q.difficulty)) fail(`#${q.id} bad difficulty`);
  if (q.options.length !== 4 || new Set(q.options).size !== 4) fail(`#${q.id} options not 4 unique: ${q.q}`);
  if (q.options.some((o) => !o?.trim())) fail(`#${q.id} empty option`);
  if (!q.fact || q.fact.length < 20) fail(`#${q.id} missing fact`);
  if (seen.has(q.q)) fail(`duplicate question: ${q.q}`);
  seen.add(q.q);
}
for (const c of CATEGORIES) {
  const n = QUESTIONS.filter((q) => q.category === c.key).length;
  if (n < 12) fail(`${c.key} has only ${n} questions`);
}

// decks
for (const mode of Object.keys(MODES)) {
  for (const category of ['all', ...cats]) {
    for (const difficulty of Object.keys(DIFFICULTY)) {
      const deck = buildDeck({ mode, category, difficulty, day: '2026-12-22' });
      const want = mode === 'survival' ? QUESTIONS.filter((q) => category === 'all' || q.category === category).length : 10;
      if (mode !== 'daily' && deck.length !== Math.min(want, mode === 'survival' ? Infinity : 10)) fail(`${mode}/${category}/${difficulty} deck size ${deck.length}`);
      if (new Set(deck.map((d) => d.id)).size !== deck.length) fail(`${mode}/${category} duplicate in deck`);
      for (const d of deck) {
        const orig = QUESTIONS[d.id];
        if (d.options[d.answer] !== orig.options[0]) fail(`answer index wrong for #${d.id}`);
        if (mode !== 'daily' && category !== 'all' && d.category !== category) fail('category filter leak');
      }
      for (let i = 1; i < deck.length; i++) if (mode !== 'survival' && deck[i].difficulty < deck[i - 1].difficulty) fail(`${mode} deck not ramping`);
    }
  }
}
const d1 = buildDeck({ mode: 'daily', category: 'all', difficulty: 'normal', day: '2026-12-22' }).map((q) => q.id + ':' + q.answer).join();
const d2 = buildDeck({ mode: 'daily', category: 'all', difficulty: 'normal', day: '2026-12-22' }).map((q) => q.id + ':' + q.answer).join();
const d3 = buildDeck({ mode: 'daily', category: 'all', difficulty: 'normal', day: '2026-12-23' }).map((q) => q.id + ':' + q.answer).join();
if (d1 !== d2) fail('daily deck not deterministic');
if (d1 === d3) fail('daily deck identical on different days');

// scoring
const fast = scoreFor({ timeLeft: 18, timeLimit: 18, streak: 0, difficulty: 'normal', qDifficulty: 1 });
const slow = scoreFor({ timeLeft: 1, timeLimit: 18, streak: 0, difficulty: 'normal', qDifficulty: 1 });
const combo = scoreFor({ timeLeft: 18, timeLimit: 18, streak: 10, difficulty: 'normal', qDifficulty: 1 });
if (!(fast > slow)) fail('faster answers should score more');
if (combo !== fast * 2) fail(`max streak should double points (${combo} vs ${fast})`);

// Ask Fitsum never points at a removed option
const q = buildDeck({ mode: 'classic', category: 'all', difficulty: 'easy' })[0];
const removed = [0, 1, 2, 3].filter((k) => k !== q.answer).slice(0, 2);
for (let i = 0; i < 200; i++) if (removed.includes(askFitsum(q, removed, 0.5))) fail('Fitsum picked a removed option');

console.log(failures ? `${failures} failure(s)` : `All checks passed (${QUESTIONS.length} questions, ${CATEGORIES.length} categories).`);
process.exit(failures ? 1 : 0);
