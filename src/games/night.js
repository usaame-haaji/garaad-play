/**
 * Werewolf and Mafia. At night the evil ones choose a victim together, one player looks at a card, and one protects someone.
 * By day everyone talks and votes. The evil ones know each other. Nobody else knows anyone.
 */
import { chosen } from './vote.js';

const MS = { card: 18_000, night: 35_000, dawn: 7000, vote: 35_000, result: 7000 };
export const evilOf = (n) => (n >= 17 ? 4 : n >= 12 ? 3 : n >= 7 ? 2 : 1);

/** The cards for this many players. */
export function cards(theme, n) {
  const evil = Array(evilOf(n)).fill(theme.evil);
  if (theme.boss && n >= 7) evil[0] = theme.boss;
  const good = [theme.looker, theme.guard, ...(theme.king && n >= 6 ? [theme.king] : [])];
  return [...evil, ...good, ...Array(Math.max(0, n - evil.length - good.length)).fill(theme.plain)];
}

const here = (t) => t.g.alive.filter((id) => t.on(id));
const bad = (t, id) => [t.game.theme.evil, t.game.theme.boss].includes(t.g.role[id]);
/** Who has something to do at night. */
const awake = (t, id) => bad(t, id) || [t.game.theme.looker, t.game.theme.guard].includes(t.g.role[id]);

function night(t, now) { Object.assign(t.g, { picks: {}, day: t.g.day + 1 }); t.go('night', now, MS.night); }

function dawn(t, now) {
  const { g } = t;
  const { guard } = t.game.theme;
  const wishes = Object.fromEntries(Object.entries(g.picks).filter(([id]) => bad(t, id) && g.alive.includes(id)));
  const evil = Object.values(wishes);
  const victim = chosen(wishes) ?? (evil.length ? t.pick(evil) : null);
  const keeper = g.alive.find((id) => g.role[id] === guard);
  const saved = keeper ? g.picks[keeper] ?? null : null;
  g.kept = saved;
  g.news = { died: victim && victim !== saved ? victim : null, saved: Boolean(victim && victim === saved) };
  if (g.news.died) fall(t, g.news.died, 'night');
  t.go('dawn', now, MS.dawn);
}
function fall(t, id, how) { const { g } = t; g.alive = g.alive.filter((other) => other !== id); g.graves.push({ id, role: g.role[id], day: g.day, how }); }

function talk(t, now) { t.g.enough = {}; t.go('talk', now, t.state.set.talk * 1000); }
function vote(t, now) { t.g.votes = {}; t.go('vote', now, MS.vote); }
function result(t, now) {
  const { g } = t;
  const out = chosen(g.votes, (by) => (g.role[by] === t.game.theme.king ? 2 : 1));
  g.last = { out, votes: g.votes };
  for (const [by, whom] of Object.entries(g.votes)) if (!bad(t, by) && whom !== 'skip' && bad(t, whom)) t.add(by, 5);
  if (out) fall(t, out, 'vote');
  t.go('result', now, MS.result);
}

/** Is it decided? Otherwise goes on with `next`. */
function onward(t, now, next) {
  const { g } = t;
  const evil = g.alive.filter((id) => bad(t, id)).length;
  if (evil && evil < g.alive.length - evil) return next?.(t, now);
  g.won = evil ? 'evil' : 'good';
  for (const id of t.seats) if (bad(t, id) === (g.won === 'evil')) t.add(id, 40 + (g.alive.includes(id) ? 10 : 0));
  return t.finish(now);
}

function done(t, now) {
  const { g, state: { stage } } = t;
  const ids = here(t);
  if (!ids.length) return;
  if (stage === 'card' && ids.every((id) => g.seen[id])) night(t, now);
  else if (stage === 'night' && ids.filter((id) => awake(t, id)).every((id) => g.picks[id])) dawn(t, now);
  else if (stage === 'talk' && Object.keys(g.enough).length * 2 > ids.length) vote(t, now);
  else if (stage === 'vote' && ids.every((id) => g.votes[id])) result(t, now);
}

const base = {
  min: 4, max: 20,
  settings: { talk: { options: [60, 120, 180, 300], start: 120 } },
  skip: ['card', 'dawn', 'talk', 'result'],
  begin(t, now) {
    const deck = t.mix(cards(t.game.theme, t.seats.length));
    Object.assign(t.g, { role: Object.fromEntries(t.seats.map((id, i) => [id, deck[i]])), alive: [...t.seats], graves: [], day: 0, seen: {}, looks: {}, kept: null });
    t.go('card', now, MS.card);
  },
  act(t, id, wish, now) {
    const { g, state: { stage } } = t;
    const { looker, guard, boss } = t.game.theme;
    if (!g.alive.includes(id)) return false;
    const whom = g.alive.includes(wish.id) ? wish.id : null;
    if (stage === 'card' && wish.do === 'seen') g.seen[id] = true;
    else if (stage === 'night' && wish.do === 'pick' && whom && awake(t, id)) {
      if (bad(t, id) && bad(t, whom)) return false;
      if (g.role[id] === guard && whom === g.kept) return { error: 'same-guard' };
      if (g.role[id] === looker) {
        if (whom === id || g.picks[id]) return false;
        // The boss of the mafia looks innocent.
        (g.looks[id] ??= []).push({ id: whom, evil: bad(t, whom) && g.role[whom] !== boss });
      }
      g.picks[id] = whom;
    } else if (stage === 'talk' && wish.do === 'enough') g.enough[id] = true;
    else if (stage === 'vote' && wish.do === 'vote' && (wish.id === 'skip' || (whom && whom !== id))) g.votes[id] = wish.id;
    else return false;
    done(t, now);
    return true;
  },
  due(t, now) {
    const next = { card: night, night: dawn, dawn: () => onward(t, now, talk), talk: vote, vote: result, result: () => onward(t, now, night) };
    next[t.state.stage]?.(t, now);
  },
  gone: (t, id, now) => done(t, now),
  out(t, id, now) { if (t.g.alive.includes(id)) fall(t, id, 'left'); onward(t, now); },
  talk(t, id) {
    if (!t.g.alive.includes(id)) return null;
    if (t.state.stage === 'night') return bad(t, id) ? 'evil' : null;
    return ['dawn', 'talk', 'vote'].includes(t.state.stage) ? 'all' : null;
  },
  view(t, id) {
    const { g, state: { stage, phase } } = t;
    const end = phase === 'end';
    const evil = g.role[id] && bad(t, id);
    const known = Object.fromEntries(g.graves.map((grave) => [grave.id, grave.role]));
    if (evil) for (const other of t.seats) if (bad(t, other)) known[other] = g.role[other];
    return {
      key: `${g.day}`, day: g.day, alive: g.alive, graves: g.graves, role: g.role[id] ?? null, evil: Boolean(evil), many: evilOf(t.seats.length),
      known: end ? g.role : known,
      awake: stage === 'night' && g.alive.includes(id) && awake(t, id),
      mine: stage === 'night' ? g.picks[id] ?? null : stage === 'vote' ? g.votes[id] ?? null : null,
      picks: stage === 'night' && evil ? Object.fromEntries(Object.entries(g.picks).filter(([other]) => bad(t, other))) : undefined,
      looks: g.looks[id], kept: g.role[id] === t.game.theme.guard ? g.kept : undefined,
      // At night nobody may learn who is awake.
      done: Object.keys({ card: g.seen, talk: g.enough, vote: g.votes }[stage] ?? {}),
      news: stage === 'dawn' ? g.news : undefined, last: stage === 'result' ? g.last : undefined,
      ...(end && { won: g.won ?? null }),
    };
  },
};

export const werewolf = { ...base, theme: { evil: 'wolf', looker: 'seer', guard: 'knight', king: 'king', plain: 'villager' } };
export const mafia = { ...base, theme: { evil: 'mafia', boss: 'boss', looker: 'detective', guard: 'doctor', plain: 'citizen' } };
