/** The numbers shared by the whole website. The numbers of one game are in its own file in src/games. */
export const ROOM = { most: 100, emptyMs: 30 * 60_000, hostAwayMs: 12_000, chat: 40, sayMs: 900 };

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
  towerRows: 8,
  towerStep: 1.28, // a right tile makes the bet this much bigger; three of four tiles are right
};

/** Who may come into a room: everyone with the code, only those the host lets in, or nobody new. */
export const DOORS = ['open', 'ask', 'shut'];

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

const bad = (text) => { const plain = text.toLowerCase(); return PARTS.test(plain.replace(/[^a-z]/g, '')) || plain.split(/[^a-z]+/).some((word) => WORDS.has(word)); };
/** In a sentence "was" is English, and "grapes" are fruit. */
const rude = (word) => { const plain = word.toLowerCase().replace(/[^a-z]/g, ''); return (WORDS.has(plain) && plain !== 'was') || /^(fuck|nigg|bitch|cunt|porn|motherf)/.test(plain); };

/** What someone writes to the others: one short line without insults. Empty when nothing is left. */
export const cleanText = (input, most = 120) => String(input ?? '').normalize('NFC').replace(/\p{C}/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, most).split(' ').map((word) => (rude(word) ? '***' : word)).join(' ');

/** The prize for standing on this row of the tower. */
export const towerPrize = (bet, row) => Math.floor(bet * COINS.towerStep ** row);

/** A nickname that can be shown to everyone, or what is wrong with it. */
export function cleanName(input) {
  const name = String(input ?? '').normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim();
  if ([...name].filter((c) => /[\p{L}\p{N}]/u.test(c)).length < 2) return { error: 'name-short' };
  if (bad(name)) return { error: 'name-bad' };
  return { name };
}
