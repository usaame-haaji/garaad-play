/** The bottle turns and points at someone. Truth or dare? The others say whether it was done. */
import DARES from '../../data/dares.js';

const MS = { spin: 3600, choose: 20_000, play: 100_000 };
const others = (t) => t.seats.filter((id) => t.on(id) && id !== t.g.who);

function spin(t, now) {
  const { g } = t;
  const ids = t.seats.filter((id) => t.on(id));
  if (g.n >= t.state.set.rounds || ids.length < 2) return t.finish(now);
  // Who was chosen least comes first, so that nobody waits all evening.
  const least = Math.min(...ids.filter((id) => id !== g.who).map((id) => g.turns[id] ?? 0));
  g.who = t.pick(ids.filter((id) => id !== g.who && (g.turns[id] ?? 0) === least));
  g.turns[g.who] = (g.turns[g.who] ?? 0) + 1;
  Object.assign(g, { n: g.n + 1, kind: null, text: null, says: {} });
  t.rest();
  return t.go('spin', now, MS.spin);
}
function give(t, now, kind) {
  const { g } = t;
  const left = DARES[kind].map((_, at) => at).filter((at) => !g.used[kind].includes(at));
  if (!left.length) g.used[kind] = [];
  const at = t.pick(left.length ? left : DARES[kind].map((_, i) => i));
  g.used[kind].push(at);
  const [en, so] = DARES[kind][at];
  Object.assign(g, { kind, text: { en, so } });
  t.go('play', now, MS.play);
}
function judge(t, now) {
  const says = Object.values(t.g.says);
  if (says.filter(Boolean).length * 2 >= says.length && says.length) t.add(t.g.who, t.g.kind === 'dare' ? 15 : 10);
  spin(t, now);
}

export const dare = {
  min: 2, max: 30, late: true, settings: { rounds: { options: [5, 10, 20, 40], start: 10 } }, skip: ['play'],
  begin(t, now) { Object.assign(t.g, { n: 0, turns: {}, used: { truth: [], dare: [] } }); spin(t, now); },
  act(t, id, wish, now) {
    const { g, state: { stage } } = t;
    if (stage === 'choose' && id === g.who && ['truth', 'dare'].includes(wish.kind)) { give(t, now, wish.kind); return true; }
    if (stage === 'play' && id !== g.who && typeof wish.yes === 'boolean') {
      g.says[id] = wish.yes;
      if (others(t).every((other) => g.says[other] !== undefined)) judge(t, now);
      return true;
    }
    return false;
  },
  due(t, now) {
    if (t.state.stage === 'spin') return t.go('choose', now, MS.choose);
    if (t.state.stage === 'choose') return give(t, now, t.pick(['truth', 'dare']));
    return judge(t, now);
  },
  gone(t, id, now) {
    if (id === t.g.who) spin(t, now);
    else if (t.state.stage === 'play' && others(t).length && others(t).every((other) => t.g.says[other] !== undefined)) judge(t, now);
  },
  talk: () => 'all',
  view(t, id) {
    const { g } = t;
    return { key: `${g.n}`, n: g.n, total: t.state.set.rounds, who: g.who, kind: g.kind, text: g.text, mine: g.says?.[id] ?? null, yes: Object.values(g.says ?? {}).filter(Boolean).length, no: Object.values(g.says ?? {}).filter((say) => !say).length };
  },
};
