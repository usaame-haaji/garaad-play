/** Everyone gets the same secret word, except the imposters. Each player writes one clue, then the group talks and votes. */
import WORDS from '../../data/words.js';
import { cleanText } from '../rules.js';
import { chosen } from './vote.js';

const MS = { card: 15_000, clue: 50_000, vote: 35_000, result: 7000, guess: 25_000 };
export const howMany = (n) => (n >= 19 ? 4 : n >= 12 ? 3 : n >= 7 ? 2 : 1);

const liars = (t) => t.g.alive.filter((id) => t.g.liars.includes(id));
const here = (t) => t.g.alive.filter((id) => t.on(id));
const all = (t, what) => here(t).length > 0 && here(t).every((id) => t.g[what][id]);

function clue(t, now) { Object.assign(t.g, { clues: {}, round: t.g.round + 1 }); t.go('clue', now, MS.clue); }
function talk(t, now) { t.g.enough = {}; t.go('talk', now, t.state.set.talk * 1000); }
function vote(t, now) { t.g.votes = {}; t.go('vote', now, MS.vote); }

function result(t, now) {
  const { g } = t;
  const out = chosen(g.votes);
  g.last = { out, liar: g.liars.includes(out), votes: g.votes };
  for (const [by, whom] of Object.entries(g.votes)) if (!g.liars.includes(by) && g.liars.includes(whom)) t.add(by, 5);
  if (out) g.alive = g.alive.filter((id) => id !== out);
  t.go('result', now, MS.result);
}

function over(t, now, side) {
  const { g } = t;
  g.won = side;
  for (const id of t.seats) if (g.liars.includes(id) === (side === 'liars')) t.add(id, 40 + (g.alive.includes(id) ? 10 : 0));
  t.finish(now);
}

/** After someone is out: is it decided? */
function onward(t, now) {
  const { g } = t;
  const bad = liars(t).length;
  if (!bad) {
    // The last imposter to be caught may still steal the game by naming the word.
    const last = g.last?.out && g.last.liar && t.on(g.last.out) ? g.last.out : null;
    if (!last) return over(t, now, 'town');
    g.guesser = last;
    g.options = t.mix([g.word, ...t.mix(WORDS[g.topic].filter(({ so }) => so !== g.word.so)).slice(0, 5)]);
    return t.go('guess', now, MS.guess);
  }
  if (bad >= g.alive.length - bad) return over(t, now, 'liars');
  return clue(t, now);
}

export const imposter = {
  min: 3, max: 25,
  settings: { topic: { options: ['all', ...Object.keys(WORDS)], start: 'all' }, talk: { options: [30, 60, 120, 180], start: 60 }, hint: { options: ['yes', 'no'], start: 'yes' } },
  skip: ['card', 'talk', 'result'],
  begin(t, now) {
    const topic = t.state.set.topic === 'all' ? t.pick(Object.keys(WORDS)) : t.state.set.topic;
    Object.assign(t.g, { topic, word: t.pick(WORDS[topic]), liars: t.mix(t.seats).slice(0, howMany(t.seats.length)), alive: [...t.seats], round: 0, seen: {} });
    t.go('card', now, MS.card);
  },
  act(t, id, wish, now) {
    const { g, state: { stage } } = t;
    if (stage === 'guess') {
      if (id !== g.guesser || !g.options[wish.at]) return false;
      g.guess = g.options[wish.at];
      over(t, now, g.guess.so === g.word.so ? 'liars' : 'town');
      return true;
    }
    if (!g.alive.includes(id)) return false;
    if (stage === 'card' && wish.do === 'seen') { g.seen[id] = true; if (all(t, 'seen')) clue(t, now); return true; }
    if (stage === 'clue' && wish.do === 'clue') {
      const text = cleanText(wish.text, 40);
      if (!text) return false;
      // Writing the word itself would end the game for everyone.
      const plain = (word) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      if (!g.liars.includes(id) && [g.word.so, g.word.en].some((word) => plain(text).includes(plain(word)))) return { error: 'the-word' };
      g.clues[id] = text;
      if (all(t, 'clues')) talk(t, now);
      return true;
    }
    if (stage === 'talk' && wish.do === 'enough') { g.enough[id] = true; if (Object.keys(g.enough).length * 2 > here(t).length) vote(t, now); return true; }
    if (stage === 'vote' && wish.do === 'vote' && (wish.id === 'skip' || (g.alive.includes(wish.id) && wish.id !== id))) { g.votes[id] = wish.id; if (all(t, 'votes')) result(t, now); return true; }
    return false;
  },
  due(t, now) {
    const next = { card: clue, clue: talk, talk: vote, vote: result, result: onward, guess: () => over(t, now, 'town') };
    next[t.state.stage]?.(t, now);
  },
  gone(t, id, now) {
    const { stage } = t.state;
    if (stage === 'clue' && all(t, 'clues')) talk(t, now);
    if (stage === 'vote' && all(t, 'votes')) result(t, now);
  },
  out(t, id, now) {
    const { g } = t;
    g.alive = g.alive.filter((other) => other !== id);
    if (!liars(t).length) over(t, now, 'town');
    else if (liars(t).length >= g.alive.length - liars(t).length) over(t, now, 'liars');
  },
  talk: (t, id) => (['talk', 'vote'].includes(t.state.stage) && t.g.alive.includes(id) ? 'all' : null),
  view(t, id) {
    const { g, state: { stage, phase, set } } = t;
    const liar = g.liars.includes(id);
    const end = phase === 'end';
    const open = ['talk', 'vote', 'result', 'guess'].includes(stage) || end;
    return {
      key: `${g.round}`, round: g.round, alive: g.alive, role: liar ? 'imposter' : t.seats.includes(id) ? 'citizen' : null,
      word: liar && !end ? null : t.seats.includes(id) || end ? g.word : null,
      topic: set.hint === 'yes' || end || !liar ? g.topic : null,
      partners: liar || end ? g.liars.filter((other) => other !== id) : [],
      many: g.liars.length,
      clues: open ? g.clues : undefined, mine: stage === 'vote' ? g.votes[id] ?? null : g.clues?.[id] ?? null,
      done: Object.keys({ card: g.seen, clue: g.clues, talk: g.enough, vote: g.votes }[stage] ?? {}),
      last: ['result', 'guess'].includes(stage) || end ? g.last : undefined,
      guesser: g.guesser, options: stage === 'guess' ? g.options : undefined,
      ...(end && { liars: g.liars, won: g.won ?? null, guess: g.guess }),
    };
  },
};
