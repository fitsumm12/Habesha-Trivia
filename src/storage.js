// Local, per-device persistence. Every access is guarded: storage can be unavailable.
const KEY = 'habesha-trivia-v1';

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

let data = { name: '', leaderboard: { classic: [], survival: [], daily: [] }, daily: {}, stats: { games: 0, correct: 0, answered: 0, bestStreak: 0 }, ...read() };

function write() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

export const store = {
  get name() {
    return data.name;
  },
  set name(v) {
    data.name = v;
    write();
  },
  stats: () => data.stats,
  board: (mode) => data.leaderboard[mode] || [],
  qualifies(mode, score) {
    const b = this.board(mode);
    return score > 0 && (b.length < 10 || score > b[b.length - 1].score);
  },
  addScore(mode, entry) {
    const b = [...this.board(mode), entry].sort((a, z) => z.score - a.score).slice(0, 10);
    data.leaderboard[mode] = b;
    write();
    return b.indexOf(entry);
  },
  recordGame({ correct, answered, bestStreak }) {
    const s = data.stats;
    s.games++;
    s.correct += correct;
    s.answered += answered;
    s.bestStreak = Math.max(s.bestStreak, bestStreak);
    write();
  },
  daily: (day) => data.daily[day],
  setDaily(day, result) {
    data.daily[day] = result;
    write();
  },
};
