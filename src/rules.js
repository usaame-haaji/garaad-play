/** The numbers of every game, in one place. Most of them come from Garaad Bot. */
export const QUIZ = {
  counts: [5, 10, 15, 25],
  seconds: [10, 18, 30],
  kinds: ['mix', 'know', 'sums'], // one sum in five, none, or only sums
  readyMs: 3000,
  askMs: 18_000,
  showMs: 6000,
  fastMs: 5000,
  most: 40,
  least: 5,
};

export const TIRO = {
  counts: [3, 5, 7],
  from: 1,
  to: 252,
  roundMs: 60_000,
  showMs: 5000,
  waitMs: 1500, // between two guesses of one player
  found: 40,
  closer: 2, // for a guess that makes the range smaller
};

export const ROOM = { most: 100, emptyMs: 30 * 60_000, hostAwayMs: 12_000 };

export const COINS = {
  start: 500,
  aPoint: 2,
  pointsForIq: 25,
  winner: 100, // for the first of a group
  earnedADay: 3000, // from games, for one player
  work: [100, 200],
  workMs: 8 * 3_600_000,
  today: 250,
  todayIq: 5,
  bet: [10, 50_000],
  betWaitMs: 1500,
  robLeast: 1000,
  robMs: 15 * 60_000,
  robs: 2,
  robTakes: 0.25,
  robCosts: 0.2,
  giveADay: 5000,
  mineWaitMs: 3 * 60_000,
};

/** Who may come into a room: everyone with the code, only those the host lets in, or nobody new. */
export const DOORS = ['open', 'ask', 'shut'];

/** What a right answer is worth: everything in the first five seconds, then less and less. */
export function speedPoints(ms, askMs = QUIZ.askMs) {
  const { fastMs, most, least } = QUIZ;
  if (ms <= fastMs) return most;
  const late = Math.min(1, (ms - fastMs) / (askMs - fastMs));
  return Math.round(most - late * (most - least));
}

export const streakBonus = (streak) => (streak >= 10 ? 4 : streak >= 5 ? 2 : streak >= 2 ? 1 : 0);

/** What a game pays: 2 Coins for each point, and more for the winner of a group. */
export function reward(points, { winner = false } = {}) {
  const score = Math.max(0, points);
  return { coins: score * COINS.aPoint + (winner && score ? COINS.winner : 0), iq: Math.floor(score / COINS.pointsForIq) };
}

/** Three reels. Of 100 spins, 76 lose, 20 pay double, 3 pay five times and 1 pays ten times. */
export function spin(random = Math.random) {
  const roll = random();
  if (roll >= 0.99) return { reels: ['gem', 'gem', 'gem'], times: 10 };
  if (roll >= 0.96) return { reels: ['star', 'star', 'star'], times: 5 };
  if (roll >= 0.76) return { reels: ['tea', 'tea', 'tea'], times: 2 };
  const signs = ['camel', 'boat', 'banana', 'moon', 'tea', 'star'];
  const pick = () => signs[Math.floor(random() * signs.length)];
  const reels = [pick(), pick(), pick()];
  if (reels[0] === reels[1] && reels[1] === reels[2]) reels[2] = signs[(signs.indexOf(reels[2]) + 1) % signs.length];
  return { reels, times: 0 };
}

const WORDS = new Set(['was', 'wasmo', 'siil', 'gus', 'guska', 'futo', 'qaniis', 'dhillo', 'sharmuuto', 'sharmuto']);
const PARTS = /fuck|porn|nigg|hitler|rape|bitch|cunt/;

/** A nickname that can be shown to everyone, or what is wrong with it. */
export function cleanName(input) {
  const name = String(input ?? '').normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim();
  if ([...name].filter((c) => /[\p{L}\p{N}]/u.test(c)).length < 2) return { error: 'name-short' };
  const plain = name.toLowerCase();
  if (PARTS.test(plain.replace(/[^a-z]/g, '')) || plain.split(/[^a-z]+/).some((word) => WORDS.has(word))) return { error: 'name-bad' };
  return { name };
}

/** A question made of numbers: a sum, or the next number in a row. */
export const isSum = (text) => /^(Taxanaha|Xisaabi|Waxaa jir|Kaydku|Haddii|\d+ )/.test(text) && /\d/.test(text);
