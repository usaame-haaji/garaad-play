/**
 * Number Hunt, as in Garaad Bot: everyone hides a number from 1 to 100, and guesses the number of the next player.
 * Each guess is answered with higher or lower. When someone finds a number, the others still get as many turns.
 */
const MS = { hide: 45_000, turn: 30_000 };
const MOST = 100;
const sitting = (t, id) => t.players[id] && !t.g.out.includes(id);

const target = (t, id) => { const { order } = t.g; return order[(order.indexOf(id) + 1) % order.length]; };

function turn(t, now) {
  const { g } = t;
  for (let step = 0; step <= g.order.length; step += 1) {
    g.at += 1;
    if (g.at >= g.order.length) {
      g.at = 0;
      if (g.found.length) return over(t, now);
      g.round += 1;
      if (g.round > 30) return t.finish(now);
    }
    const id = g.order[g.at];
    if (sitting(t, id) && t.on(id) && !g.found.includes(id)) return t.go('turn', now, MS.turn);
  }
  return over(t, now);
}
function over(t, now) { for (const id of t.g.found) t.add(id, t.g.found.length > 1 ? 40 : 60); t.finish(now); }
function start(t, now) {
  const { g } = t;
  for (const id of t.seats) g.number[id] ??= 1 + Math.floor(t.random() * MOST);
  g.order = t.mix(t.seats);
  for (const id of t.seats) g.range[id] = [1, MOST];
  Object.assign(g, { at: -1, round: 1 });
  turn(t, now);
}

export const hunt = {
  min: 2, max: 8, settings: {}, skip: [],
  begin(t, now) { Object.assign(t.g, { number: {}, range: {}, guesses: [], found: [], out: [] }); t.go('hide', now, MS.hide); },
  act(t, id, { value }, now) {
    const { g, state: { stage } } = t;
    if (!Number.isInteger(value) || value < 1 || value > MOST) return { error: 'outside' };
    if (stage === 'hide') {
      g.number[id] = value;
      if (t.seats.every((other) => g.number[other] || !t.on(other))) start(t, now);
      return true;
    }
    if (stage !== 'turn' || g.order[g.at] !== id) return false;
    const whose = target(t, id);
    const secret = g.number[whose];
    const range = g.range[whose];
    const hint = value === secret ? 'found' : value < secret ? 'up' : 'down';
    if (hint === 'up') range[0] = Math.max(range[0], value + 1);
    if (hint === 'down') range[1] = Math.min(range[1], value - 1);
    if (hint === 'found') { g.found.push(id); g.range[whose] = [secret, secret]; }
    g.guesses = [{ id, whose, value, hint }, ...g.guesses].slice(0, 12);
    turn(t, now);
    return true;
  },
  due(t, now) { if (t.state.stage === 'hide') start(t, now); else turn(t, now); },
  gone(t, id, now) {
    const { g, state: { stage } } = t;
    if (stage === 'hide' && t.here.length && t.seats.every((other) => g.number[other] || !t.on(other))) start(t, now);
    else if (stage === 'turn' && g.order[g.at] === id && t.here.length) turn(t, now);
  },
  out(t, id) { t.g.out.push(id); },
  place: (t, a, b) => Number(t.g.found?.includes(b) ?? 0) - Number(t.g.found?.includes(a) ?? 0),
  talk: () => 'all',
  view(t, id) {
    const { g, state: { stage, phase } } = t;
    const view = { key: stage === 'turn' ? '' : stage, mine: g.number[id] ?? null, done: stage === 'hide' ? Object.keys(g.number) : [] };
    if (g.order) Object.assign(view, { order: g.order, turn: phase === 'play' ? g.order[g.at] : null, target: t.seats.includes(id) ? target(t, id) : null, range: g.range, guesses: g.guesses, found: g.found, round: g.round });
    if (phase === 'end') view.numbers = g.number;
    return view;
  },
};
