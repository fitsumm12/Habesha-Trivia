import './style.css';
import { CATEGORIES, QUESTIONS } from './questions.js';
import { DIFFICULTY, MODES, buildDeck, scoreFor, starsFor, rankFor, askFitsum, FITSUM_LINES, todayKey } from './game.js';
import { sfx, isMuted, setMuted } from './audio.js';
import { store } from './storage.js';

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const screen = $('#screen');
const LETTERS = ['A', 'B', 'C', 'D'];

const ICONS = {
  all: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
  history: '<path d="M10 21V7l2-4 2 4v14z"/><path d="M7 21h10" /><path d="M10.5 10h3M10.5 14h3"/>',
  geography: '<path d="M2 20l6-10 4 6 3-4 7 8z"/><circle cx="17" cy="6" r="2"/>',
  culture: '<path d="M9 8c-3 1-4 4-4 7a6 6 0 0012 0c0-3-1-6-4-7"/><path d="M9 8V4h4v4"/><path d="M17 12c2 0 3 1 3 3"/><path d="M8 14h8"/>',
  nature: '<path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15"/><path d="M5 19l8-8"/>',
  sports: '<circle cx="14" cy="4.5" r="2"/><path d="M8 21l3-6 3 2v4"/><path d="M6 12l3-4h5l3 4"/><path d="M11 15l1-7"/>',
  language: '<text x="12" y="18" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor" stroke="none">ሀ</text>',
};
const icon = (k, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg>`;
const catOf = (k) => CATEGORIES.find((c) => c.key === k) || { key: 'all', name: 'Everything', amharic: 'ሁሉም', color: '#ffd23f' };

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const setup = { mode: 'classic', category: 'all', difficulty: 'normal' };
let game = null;
let keyHandler = null;

// ------------------------------------------------------------------ screen plumbing
function show(html, onMount) {
  screen.classList.remove('enter');
  void screen.offsetWidth;
  screen.innerHTML = html;
  screen.classList.add('enter');
  keyHandler = null;
  window.scrollTo(0, 0);
  onMount?.();
  const focus = screen.querySelector('[data-autofocus]');
  focus?.focus({ preventScroll: true });
}

document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  keyHandler?.(e);
});

screen.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b && !b.disabled) sfx.click();
});

function updateMute() {
  const b = $('#mute');
  b.setAttribute('aria-pressed', String(isMuted()));
  b.title = isMuted() ? 'Sound off' : 'Sound on';
  b.innerHTML = isMuted()
    ? '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>'
    : '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 8a5 5 0 010 8M19.5 5.5a9 9 0 010 13"/></svg>';
}
$('#mute').addEventListener('click', () => {
  setMuted(!isMuted());
  updateMute();
  sfx.click();
});
$('#brand').addEventListener('click', () => {
  stopTimer();
  home();
});

// ------------------------------------------------------------------ home
function home() {
  const s = store.stats();
  const acc = s.answered ? Math.round((s.correct / s.answered) * 100) : 0;
  const day = todayKey();
  const daily = store.daily(day);
  show(
    `
    <section class="hero">
      <p class="eyebrow">ሀበሻ ጥያቄ · How well do you know Ethiopia?</p>
      <h1 class="title"><span>Habesha</span> <span class="title-2">Trivia</span></h1>
      <p class="lede">${QUESTIONS.length} questions on history, geography, food, wildlife, sport and language. Answer fast, build streaks, and ask Fitsum when you're stuck. He's usually right.</p>
    </section>
    <section class="modes">
      ${Object.values(MODES)
        .map(
          (m, i) => `
        <button class="mode-card ${m.key}" data-mode="${m.key}" ${i === 0 ? 'data-autofocus' : ''}>
          <span class="mode-badge">${m.key === 'classic' ? '10' : m.key === 'survival' ? '♥♥♥' : day.slice(5).replace('-', '/')}</span>
          <span class="mode-name">${m.name}</span>
          <span class="mode-desc">${m.desc}</span>
          ${m.key === 'daily' && daily ? `<span class="mode-done">Done today · ${daily.score.toLocaleString()} pts</span>` : '<span class="mode-go">Play →</span>'}
        </button>`,
        )
        .join('')}
    </section>
    <section class="stats-row">
      <div class="stat"><b>${s.games}</b><span>games</span></div>
      <div class="stat"><b>${acc}%</b><span>accuracy</span></div>
      <div class="stat"><b>${s.bestStreak}</b><span>best streak</span></div>
    </section>
    <div class="row center">
      <button class="btn ghost" id="lb">Leaderboard</button>
      <button class="btn ghost" id="how">How to play</button>
    </div>`,
    () => {
      screen.querySelectorAll('[data-mode]').forEach((b) =>
        b.addEventListener('click', () => {
          setup.mode = b.dataset.mode;
          if (setup.mode === 'daily') {
            if (store.daily(todayKey())) return toast('You already played today\'s challenge. Come back tomorrow!');
            return start();
          }
          chooser();
        }),
      );
      $('#lb').addEventListener('click', () => leaderboard(setup.mode === 'daily' ? 'daily' : setup.mode));
      $('#how').addEventListener('click', howTo);
    },
  );
}

// ------------------------------------------------------------------ category & difficulty
function chooser() {
  const cats = [{ key: 'all', name: 'Everything', amharic: 'ሁሉም', color: '#ffd23f' }, ...CATEGORIES];
  show(
    `
    <div class="screen-head">
      <button class="btn icon-btn" id="back" aria-label="Back">←</button>
      <h2>${MODES[setup.mode].name}</h2>
    </div>
    <h3 class="label">Pick a category</h3>
    <div class="cats" role="radiogroup">
      ${cats
        .map(
          (c) => `
        <button class="cat ${setup.category === c.key ? 'on' : ''}" role="radio" aria-checked="${setup.category === c.key}" data-cat="${c.key}" style="--c:${c.color}">
          <span class="cat-icon">${icon(c.key)}</span>
          <span class="cat-name">${c.name}</span>
          <span class="cat-am">${c.amharic}</span>
          <span class="cat-count">${c.key === 'all' ? QUESTIONS.length : QUESTIONS.filter((q) => q.category === c.key).length} questions</span>
        </button>`,
        )
        .join('')}
    </div>
    <h3 class="label">Difficulty</h3>
    <div class="seg" role="radiogroup">
      ${Object.values(DIFFICULTY)
        .map((d) => `<button class="seg-btn ${setup.difficulty === d.key ? 'on' : ''}" role="radio" aria-checked="${setup.difficulty === d.key}" data-diff="${d.key}"><b>${d.name}</b><span>${d.time}s · ×${d.mult}</span></button>`)
        .join('')}
    </div>
    <button class="btn primary big" id="go" data-autofocus>Start ${MODES[setup.mode].name}</button>`,
    () => {
      $('#back').addEventListener('click', home);
      screen.querySelectorAll('[data-cat]').forEach((b) =>
        b.addEventListener('click', () => {
          setup.category = b.dataset.cat;
          screen.querySelectorAll('[data-cat]').forEach((o) => {
            o.classList.toggle('on', o === b);
            o.setAttribute('aria-checked', String(o === b));
          });
        }),
      );
      screen.querySelectorAll('[data-diff]').forEach((b) =>
        b.addEventListener('click', () => {
          setup.difficulty = b.dataset.diff;
          screen.querySelectorAll('[data-diff]').forEach((o) => {
            o.classList.toggle('on', o === b);
            o.setAttribute('aria-checked', String(o === b));
          });
        }),
      );
      $('#go').addEventListener('click', start);
      keyHandler = (e) => e.key === 'Escape' && home();
    },
  );
}

// ------------------------------------------------------------------ game
function start() {
  const day = todayKey();
  const difficulty = setup.mode === 'daily' ? 'normal' : setup.difficulty;
  game = {
    mode: setup.mode,
    category: setup.mode === 'daily' ? 'all' : setup.category,
    difficulty,
    day,
    deck: buildDeck({ mode: setup.mode, category: setup.category, difficulty, day }),
    i: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    lives: MODES[setup.mode].lives,
    correct: 0,
    history: [],
    lifelines: { fifty: true, time: true, fitsum: true },
  };
  ask();
}

const timer = { raf: 0, end: 0, limit: 0, left: 0, paused: false, lastTick: 0 };

function stopTimer() {
  cancelAnimationFrame(timer.raf);
  timer.raf = 0;
}

document.addEventListener('visibilitychange', () => {
  if (!timer.raf && !timer.paused) return;
  if (document.hidden) {
    timer.left = (timer.end - performance.now()) / 1000;
    timer.paused = true;
    stopTimer();
  } else if (timer.paused) {
    timer.paused = false;
    timer.end = performance.now() + timer.left * 1000;
    runTimer();
  }
});

function runTimer() {
  const ring = $('#ring');
  const num = $('#time');
  const C = 2 * Math.PI * 26;
  const step = () => {
    const left = Math.max(0, (timer.end - performance.now()) / 1000);
    timer.left = left;
    const frac = left / timer.limit;
    if (ring) {
      ring.style.strokeDashoffset = String(C * (1 - frac));
      ring.parentElement.parentElement.classList.toggle('warn', left <= 5);
    }
    if (num) num.textContent = String(Math.ceil(left));
    if (left <= 5 && Math.ceil(left) !== timer.lastTick && left > 0) {
      timer.lastTick = Math.ceil(left);
      sfx.tick();
    }
    if (left <= 0) {
      stopTimer();
      answer(-1);
      return;
    }
    timer.raf = requestAnimationFrame(step);
  };
  timer.raf = requestAnimationFrame(step);
}

function hud() {
  const g = game;
  const total = g.deck.length;
  const progress =
    g.mode === 'survival'
      ? `<div class="lives" aria-label="${g.lives} lives left">${[0, 1, 2].map((k) => `<span class="heart ${k < g.lives ? '' : 'lost'}">♥</span>`).join('')}</div>`
      : `<div class="progress" aria-label="Question ${g.i + 1} of ${total}"><div class="bar" style="width:${(g.i / total) * 100}%"></div><span>${g.i + 1} / ${total}</span></div>`;
  return `
    <div class="hud">
      ${progress}
      <div class="streak ${g.streak >= 3 ? 'hot' : ''}" title="Streak"><svg class="icon flame" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 4 5 6 5 11a5 5 0 01-10 0c0-2 1-3.5 2-4.5.3 2 1.3 3 2.5 3.5C11 9 11 5 12 2z"/></svg><b>${g.streak}</b></div>
      <div class="score" aria-live="polite"><b id="score">${g.score.toLocaleString()}</b><span>pts</span></div>
    </div>`;
}

function ask() {
  const g = game;
  const q = g.deck[g.i];
  const cat = catOf(q.category);
  const limit = DIFFICULTY[g.difficulty].time;
  g.removed = [];
  g.locked = false;
  show(
    `
    ${hud()}
    <article class="qcard" style="--c:${cat.color}">
      <div class="qmeta">
        <span class="chip">${icon(cat.key, 'sm')} ${cat.name}</span>
        <span class="dots" aria-label="Difficulty ${q.difficulty} of 3">${'●'.repeat(q.difficulty)}<i>${'●'.repeat(3 - q.difficulty)}</i></span>
        <div class="timer" aria-hidden="true">
          <svg viewBox="0 0 60 60"><circle class="track" cx="30" cy="30" r="26"/><circle id="ring" class="ring" cx="30" cy="30" r="26"/></svg>
          <b id="time">${limit}</b>
        </div>
      </div>
      <h2 class="question">${esc(q.q)}</h2>
      <div class="answers">
        ${q.options.map((o, k) => `<button class="ans" data-k="${k}"><span class="letter">${LETTERS[k]}</span><span class="txt">${esc(o)}</span></button>`).join('')}
      </div>
      <div class="fitsum" id="fitsum" hidden></div>
    </article>
    <div class="lifelines" role="group" aria-label="Lifelines">
      <button class="life" id="ll-fifty" ${g.lifelines.fifty ? '' : 'disabled'}><b>50:50</b><span>remove two</span></button>
      <button class="life" id="ll-time" ${g.lifelines.time ? '' : 'disabled'}><b>+10s</b><span>more time</span></button>
      <button class="life fitsum-btn" id="ll-fitsum" ${g.lifelines.fitsum ? '' : 'disabled'}><b>Ask Fitsum</b><span>usually right</span></button>
    </div>
    <div id="feedback"></div>`,
    () => {
      const ring = $('#ring');
      const C = 2 * Math.PI * 26;
      ring.style.strokeDasharray = String(C);
      screen.querySelectorAll('.ans').forEach((b) => b.addEventListener('click', () => answer(Number(b.dataset.k))));
      $('#ll-fifty').addEventListener('click', fifty);
      $('#ll-time').addEventListener('click', addTime);
      $('#ll-fitsum').addEventListener('click', fitsum);
      keyHandler = (e) => {
        const map = { 1: 0, 2: 1, 3: 2, 4: 3, a: 0, b: 1, c: 2, d: 3 };
        const k = map[e.key.toLowerCase()];
        if (!g.locked && k !== undefined && !g.removed.includes(k)) answer(k);
        else if (g.locked && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          $('#next')?.click();
        } else if (e.key === 'Escape') quitPrompt();
      };
      timer.limit = limit;
      timer.end = performance.now() + limit * 1000;
      timer.lastTick = 0;
      timer.paused = false;
      stopTimer();
      runTimer();
    },
  );
}

function fifty() {
  const g = game;
  if (!g.lifelines.fifty || g.locked) return;
  g.lifelines.fifty = false;
  sfx.lifeline();
  const q = g.deck[g.i];
  const wrong = [0, 1, 2, 3].filter((k) => k !== q.answer && !g.removed.includes(k)).sort(() => Math.random() - 0.5).slice(0, 2);
  wrong.forEach((k) => {
    g.removed.push(k);
    const b = screen.querySelector(`.ans[data-k="${k}"]`);
    b.disabled = true;
    b.classList.add('gone');
  });
  $('#ll-fifty').disabled = true;
}

function addTime() {
  const g = game;
  if (!g.lifelines.time || g.locked) return;
  g.lifelines.time = false;
  sfx.lifeline();
  timer.end += 10000;
  timer.limit = Math.max(timer.limit, (timer.end - performance.now()) / 1000);
  $('#ll-time').disabled = true;
  const t = $('.timer');
  t.classList.add('boost');
}

function fitsum() {
  const g = game;
  if (!g.lifelines.fitsum || g.locked) return;
  g.lifelines.fitsum = false;
  sfx.lifeline();
  const q = g.deck[g.i];
  const pick = askFitsum(q, g.removed, DIFFICULTY[g.difficulty].fitsumOdds);
  g.fitsumPick = pick;
  const line = FITSUM_LINES[Math.floor(Math.random() * FITSUM_LINES.length)];
  const box = $('#fitsum');
  box.hidden = false;
  box.innerHTML = `<span class="fitsum-face" aria-hidden="true">F</span><p><b>Fitsum picks ${LETTERS[pick]}.</b> ${esc(line)}</p>`;
  screen.querySelector(`.ans[data-k="${pick}"]`).classList.add('hinted');
  $('#ll-fitsum').disabled = true;
}

function answer(k) {
  const g = game;
  if (g.locked) return;
  g.locked = true;
  stopTimer();
  const q = g.deck[g.i];
  const ok = k === q.answer;
  const timeLeft = timer.left;
  let gained = 0;
  if (ok) {
    g.streak++;
    g.bestStreak = Math.max(g.bestStreak, g.streak);
    g.correct++;
    gained = scoreFor({ timeLeft, timeLimit: DIFFICULTY[g.difficulty].time, streak: g.streak - 1, difficulty: g.difficulty, qDifficulty: q.difficulty });
    g.score += gained;
    sfx.correct();
    if (g.streak > 0 && g.streak % 5 === 0) setTimeout(sfx.streak, 300);
  } else {
    g.streak = 0;
    if (g.mode === 'survival') g.lives--;
    k === -1 ? sfx.timeout() : sfx.wrong();
  }
  g.history.push({ q, picked: k, ok, gained, fitsumPick: g.fitsumPick });
  g.fitsumPick = undefined;

  screen.querySelectorAll('.ans').forEach((b) => {
    const bk = Number(b.dataset.k);
    b.disabled = true;
    if (bk === q.answer) b.classList.add('right');
    else if (bk === k) b.classList.add('wrong');
    else b.classList.add('dim');
  });
  screen.querySelectorAll('.life').forEach((b) => (b.disabled = true));

  const done = g.mode === 'survival' ? g.lives <= 0 || g.i + 1 >= g.deck.length : g.i + 1 >= g.deck.length;
  const head = ok ? (g.streak >= 3 ? `Correct! ${g.streak} in a row` : 'Correct!') : k === -1 ? "Time's up!" : 'Not quite';
  $('#feedback').innerHTML = `
    <div class="feedback ${ok ? 'ok' : 'bad'}" role="status">
      <div class="fb-head"><b>${head}</b>${ok ? `<span class="gain">+${gained.toLocaleString()}</span>` : ''}</div>
      ${ok ? '' : `<p class="fb-answer">Answer: <b>${esc(q.options[q.answer])}</b></p>`}
      <p class="fact">${esc(q.fact)}</p>
      <button class="btn primary" id="next" data-autofocus>${done ? 'See results' : 'Next question'} <kbd>Enter</kbd></button>
    </div>`;
  $('#score').textContent = g.score.toLocaleString();
  if (!ok) $('.qcard').classList.add('shake');
  if (g.mode === 'survival') screen.querySelector('.lives').outerHTML = hud().match(/<div class="lives"[\s\S]*?<\/div>/)[0];
  const next = $('#next');
  next.focus({ preventScroll: true });
  next.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
  next.addEventListener('click', () => {
    if (done) return results();
    g.i++;
    ask();
  });
}

function quitPrompt() {
  stopTimer();
  timer.paused = true;
  timer.left = Math.max(0, (timer.end - performance.now()) / 1000);
  modal(
    `<h2>Quit this game?</h2><p>Your progress in this round will be lost.</p>
     <div class="row center"><button class="btn ghost" data-close data-autofocus>Keep playing</button><button class="btn danger" id="quit">Quit</button></div>`,
    (close) => {
      $('#quit').addEventListener('click', () => {
        close();
        if (game.mode === 'daily') store.setDaily(game.day, { score: game.score, correct: game.correct, abandoned: true });
        game = null;
        home();
      });
    },
    () => {
      if (!game || game.locked) return;
      timer.paused = false;
      timer.end = performance.now() + timer.left * 1000;
      runTimer();
    },
  );
}

// ------------------------------------------------------------------ results
function results() {
  const g = game;
  const answered = g.history.length;
  const accuracy = answered ? g.correct / answered : 0;
  const stars = starsFor(accuracy);
  const rank = rankFor(accuracy);
  store.recordGame({ correct: g.correct, answered, bestStreak: g.bestStreak });
  if (g.mode === 'daily') store.setDaily(g.day, { score: g.score, correct: g.correct });
  const qualifies = store.qualifies(g.mode, g.score);
  sfx.fanfare();
  show(
    `
    <section class="results">
      <div class="rays" aria-hidden="true"></div>
      <p class="eyebrow">${MODES[g.mode].name} · ${catOf(g.category).name}${g.mode === 'daily' ? ` · ${g.day}` : ` · ${DIFFICULTY[g.difficulty].name}`}</p>
      <div class="stars" aria-label="${stars} of 3 stars">${[0, 1, 2].map((k) => `<span class="star ${k < stars ? 'on' : ''}" style="--d:${k * 0.18}s">★</span>`).join('')}</div>
      <h1 class="rank">${rank.title}</h1>
      <p class="rank-am">${rank.amharic}</p>
      <div class="big-score"><b id="final">0</b><span>points</span></div>
      <div class="stats-row">
        <div class="stat"><b>${g.correct}/${answered}</b><span>correct</span></div>
        <div class="stat"><b>${Math.round(accuracy * 100)}%</b><span>accuracy</span></div>
        <div class="stat"><b>${g.bestStreak}</b><span>best streak</span></div>
      </div>
      ${
        qualifies
          ? `<form class="name-form" id="nameForm"><label for="name">New high score! Your name for the leaderboard</label><div class="row"><input id="name" maxlength="16" autocomplete="nickname" value="${esc(store.name)}" placeholder="Your name" required /><button class="btn primary">Save</button></div></form>`
          : ''
      }
      <div class="row center wrap">
        ${g.mode === 'daily' ? '' : `<button class="btn primary" id="again" ${qualifies ? '' : 'data-autofocus'}>Play again</button>`}
        <button class="btn ghost" id="share">Share score</button>
        <button class="btn ghost" id="home">Home</button>
      </div>
      <details class="review">
        <summary>Review your answers</summary>
        <ol>
          ${g.history
            .map(
              (h) => `<li class="${h.ok ? 'ok' : 'bad'}"><p>${esc(h.q.q)}</p><p class="rv">${h.ok ? '✓' : '✗'} ${
                h.picked === -1 ? 'No answer' : esc(h.q.options[h.picked])
              }${h.ok ? '' : ` → <b>${esc(h.q.options[h.q.answer])}</b>`}${h.fitsumPick !== undefined ? ` <i>(Fitsum said ${LETTERS[h.fitsumPick]}${h.fitsumPick === h.q.answer ? ', and he was right' : '. Never again'})</i>` : ''}</p></li>`,
            )
            .join('')}
        </ol>
      </details>
    </section>`,
    () => {
      countUp($('#final'), g.score);
      if (stars >= 2) confetti();
      $('#again')?.addEventListener('click', start);
      $('#home').addEventListener('click', home);
      $('#share').addEventListener('click', () => share(g, accuracy));
      $('#nameForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = $('#name').value.trim().slice(0, 16) || 'Anonymous';
        store.name = name;
        const pos = store.addScore(g.mode, { name, score: g.score, correct: g.correct, total: answered, date: todayKey() });
        leaderboard(g.mode, pos);
      });
      if (qualifies) $('#name').focus();
    },
  );
}

function countUp(el, to) {
  if (reducedMotion) {
    el.textContent = to.toLocaleString();
    return;
  }
  const t0 = performance.now();
  const dur = 1100;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = Math.round(to * (1 - (1 - k) ** 3)).toLocaleString();
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

async function share(g, accuracy) {
  const squares = g.history.map((h) => (h.ok ? '🟩' : '🟥')).join('');
  const text = `Habesha Trivia ${g.mode === 'daily' ? `Daily ${g.day}` : MODES[g.mode].name}\n${squares}\n${g.score.toLocaleString()} pts · ${Math.round(accuracy * 100)}% · ${rankFor(accuracy).title}\n${location.origin}${location.pathname}`;
  try {
    if (navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      toast('Result copied to clipboard');
    }
  } catch {
    /* user cancelled */
  }
}

// ------------------------------------------------------------------ leaderboard & help
function leaderboard(mode = 'classic', highlight = -1) {
  const render = (m, hl) => {
    const board = store.board(m);
    $('#board').innerHTML = board.length
      ? `<ol class="board">${board
          .map(
            (e, i) => `<li class="${i === hl ? 'me' : ''}"><span class="pos">${i + 1}</span><span class="who">${esc(e.name)}</span><span class="meta">${e.correct}/${e.total} · ${e.date}</span><b>${e.score.toLocaleString()}</b></li>`,
          )
          .join('')}</ol>`
      : '<p class="empty">No scores yet. Be the first!</p>';
    screen.querySelectorAll('[data-tab]').forEach((t) => {
      t.classList.toggle('on', t.dataset.tab === m);
      t.setAttribute('aria-selected', String(t.dataset.tab === m));
    });
  };
  show(
    `
    <div class="screen-head">
      <button class="btn icon-btn" id="back" aria-label="Back">←</button>
      <h2>Leaderboard</h2>
    </div>
    <p class="note">Scores are saved on this device.</p>
    <div class="seg tabs" role="tablist">${Object.values(MODES).map((m) => `<button class="seg-btn" role="tab" data-tab="${m.key}"><b>${m.name}</b></button>`).join('')}</div>
    <div id="board"></div>
    <div class="row center"><button class="btn primary" id="play" data-autofocus>Play</button></div>`,
    () => {
      $('#back').addEventListener('click', home);
      $('#play').addEventListener('click', home);
      screen.querySelectorAll('[data-tab]').forEach((t) => t.addEventListener('click', () => render(t.dataset.tab, -1)));
      render(mode, highlight);
      keyHandler = (e) => e.key === 'Escape' && home();
    },
  );
}

function howTo() {
  modal(`
    <h2>How to play</h2>
    <ul class="how">
      <li><b>Answer before the timer runs out.</b> Faster answers score more points.</li>
      <li><b>Build streaks.</b> Each correct answer in a row adds +10% to your points, up to ×2.</li>
      <li><b>Harder difficulty, bigger multiplier:</b> Easy ×1, Normal ×1.5, Hard ×2.</li>
      <li><b>Three lifelines per game:</b> 50:50, +10 seconds, and Ask Fitsum. Fitsum is right most of the time.</li>
      <li><b>Keyboard:</b> 1–4 or A–D to answer, Enter for the next question, Esc to quit.</li>
      <li><b>Daily Challenge:</b> the same 10 questions for everyone, once per day.</li>
    </ul>
    <div class="row center"><button class="btn primary" data-close data-autofocus>Got it</button></div>`);
}

// ------------------------------------------------------------------ overlays & fx
function modal(html, onMount, onClose) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(wrap);
  const prevKey = keyHandler;
  const close = () => {
    wrap.remove();
    keyHandler = prevKey;
    onClose?.();
  };
  keyHandler = (e) => e.key === 'Escape' && close();
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.closest('[data-close]')) close();
  });
  onMount?.(close);
  wrap.querySelector('[data-autofocus]')?.focus();
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('out'), 2200);
  setTimeout(() => t.remove(), 2700);
}

function confetti() {
  if (reducedMotion) return;
  const c = document.createElement('canvas');
  c.className = 'confetti';
  document.body.appendChild(c);
  const ctx = c.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  c.width = innerWidth * dpr;
  c.height = innerHeight * dpr;
  ctx.scale(dpr, dpr);
  const colors = ['#078930', '#fcdd09', '#da121a', '#0f47af', '#ffffff'];
  const parts = Array.from({ length: 140 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 120,
    y: innerHeight * 0.3,
    vx: (Math.random() - 0.5) * 12,
    vy: -Math.random() * 12 - 4,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    s: 5 + Math.random() * 6,
    c: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  const step = (t) => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts.forEach((p) => {
      p.vy += 0.35;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx.restore();
    });
    if (t - t0 < 3200) requestAnimationFrame(step);
    else c.remove();
  };
  requestAnimationFrame(step);
}

updateMute();
home();
