/** Put cards face down and say what they are. It may be a lie. Whoever is wrong takes the whole pile. First with no cards wins. */
const MS = { turn: 45_000, call: 12_000, show: 6500 };
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS = ['s', 'h', 'd', 'c'];

const rank = (t) => t.g.ranks[t.g.step % t.g.ranks.length];
const by = (t) => t.g.order[t.g.at];
const playing = (t, id) => t.players[id] && !t.g.out.includes(id);
const sort = (t, hand) => hand.sort((a, b) => t.g.ranks.indexOf(a.r) - t.g.ranks.indexOf(b.r) || a.s.localeCompare(b.s));

function turn(t, now, first = false) {
  const { g } = t;
  if (!first) {
    g.step += 1;
    let step = 0;
    do { g.at = (g.at + 1) % g.order.length; step += 1; } while (!playing(t, by(t)) && step <= g.order.length);
  }
  if (g.step > 150 || g.order.filter((id) => playing(t, id)).length < 2) return over(t, now);
  return t.go('turn', now, MS.turn);
}
function lay(t, now, ids) {
  const { g } = t;
  const me = by(t);
  const cards = g.hands[me].filter((card) => ids.includes(card.r + card.s));
  g.hands[me] = g.hands[me].filter((card) => !ids.includes(card.r + card.s));
  g.pile.push(...cards);
  Object.assign(g, { last: { by: me, n: cards.length, cards, rank: rank(t) }, pass: {}, caller: null });
  t.go('call', now, MS.call);
}
function after(t, now) { return t.g.hands[t.g.last.by].length ? turn(t, now) : over(t, now); }
function over(t, now) {
  const { g } = t;
  const left = (id) => (g.out.includes(id) ? 999 : g.hands[id].length);
  const least = Math.min(...g.order.map(left));
  for (const id of g.order) if (playing(t, id)) t.add(id, left(id) === least ? 60 : Math.max(0, 30 - 3 * left(id)));
  t.finish(now);
}

export const bluff = {
  min: 3, max: 6, settings: {}, skip: ['show'],
  begin(t, now) {
    const { g } = t;
    const ranks = RANKS.slice(0, t.seats.length + 3);
    const deck = t.mix(ranks.flatMap((r) => SUITS.map((s) => ({ r, s }))));
    Object.assign(g, { ranks, order: t.mix(t.seats), at: 0, step: 0, pile: [], out: [], hands: Object.fromEntries(t.seats.map((id) => [id, []])) });
    deck.forEach((card, i) => g.hands[g.order[i % g.order.length]].push(card));
    for (const id of t.seats) sort(t, g.hands[id]);
    turn(t, now, true);
  },
  act(t, id, wish, now) {
    const { g, state: { stage } } = t;
    if (stage === 'turn' && id === by(t) && Array.isArray(wish.cards)) {
      const ids = [...new Set(wish.cards)].filter((card) => g.hands[id].some(({ r, s }) => r + s === card));
      if (ids.length < 1 || ids.length > 4 || ids.length !== wish.cards.length) return false;
      lay(t, now, ids);
      return true;
    }
    if (stage !== 'call' || id === g.last.by || !playing(t, id)) return false;
    if (wish.do === 'call') {
      const lied = g.last.cards.some(({ r }) => r !== g.last.rank);
      const taker = lied ? g.last.by : id;
      Object.assign(g, { caller: id, lied, taker, took: g.pile.length });
      g.hands[taker] = sort(t, [...g.hands[taker], ...g.pile]);
      g.pile = [];
      t.add(lied ? id : g.last.by, 5);
      t.go('show', now, MS.show);
      return true;
    }
    if (wish.do === 'pass') { g.pass[id] = true; if (t.seats.every((other) => other === g.last.by || g.pass[other] || !t.on(other) || !playing(t, other))) after(t, now); return true; }
    return false;
  },
  due(t, now) {
    const { g, state: { stage } } = t;
    if (stage === 'turn') {
      // Nobody waits for a sleeping player: one card goes down, an honest one if there is one.
      const hand = g.hands[by(t)];
      const card = hand.find(({ r }) => r === rank(t)) ?? hand[0];
      return lay(t, now, [card.r + card.s]);
    }
    return after(t, now);
  },
  gone(t, id, now) { if (t.state.stage === 'turn' && by(t) === id && t.here.length) bluff.due(t, now); },
  out(t, id) { t.g.out.push(id); },
  talk: () => 'all',
  view(t, id) {
    const { g, state: { stage, phase } } = t;
    const view = { key: `${g.step}`, order: g.order, turn: by(t), rank: rank(t), hand: g.hands[id] ?? [], counts: Object.fromEntries(Object.entries(g.hands).map(([who, hand]) => [who, hand.length])), pile: g.pile.length };
    if (stage === 'call' || stage === 'show') Object.assign(view, { last: { by: g.last.by, n: g.last.n, rank: g.last.rank }, passed: Boolean(g.pass[id]) });
    if (stage === 'show') Object.assign(view, { cards: g.last.cards, caller: g.caller, lied: g.lied, taker: g.taker, took: g.took });
    return phase === 'play' ? view : { key: 'end', counts: view.counts };
  },
};
