/** Everyone writes two true stories and one lie. Then the group looks for the lie of each player. */
import { cleanText } from '../rules.js';

const MS = { write: 150_000, vote: 35_000, show: 9000 };
const here = (t) => t.seats.filter((id) => t.on(id));

function next(t, now) {
  const { g } = t;
  g.at += 1;
  while (g.at < g.order.length && !t.players[g.order[g.at]]) g.at += 1;
  if (g.at >= g.order.length) return t.finish(now);
  t.rest();
  g.votes = {};
  return t.go('vote', now, MS.vote);
}
function open(t, now) { t.g.order = t.mix(Object.keys(t.g.stories)); t.g.at = -1; next(t, now); }
function show(t, now) {
  const { g } = t;
  const by = g.order[g.at];
  const { lie } = g.stories[by];
  for (const [id, at] of Object.entries(g.votes)) { if (at === lie) t.add(id, 10); else t.add(by, 5); }
  t.go('show', now, MS.show);
}
function done(t, now) {
  const { g, state: { stage } } = t;
  const ids = here(t);
  if (!ids.length) return;
  if (stage === 'write' && ids.every((id) => g.stories[id])) open(t, now);
  else if (stage === 'vote' && ids.every((id) => id === g.order[g.at] || g.votes[id] !== undefined)) show(t, now);
}

export const lies = {
  min: 3, max: 12, settings: {}, skip: ['show'],
  begin(t, now) { t.g.stories = {}; t.go('write', now, MS.write); },
  act(t, id, wish, now) {
    const { g, state: { stage } } = t;
    if (stage === 'write' && wish.do === 'write') {
      const lines = Array.isArray(wish.lines) ? wish.lines.slice(0, 3).map((line) => cleanText(line, 90)) : [];
      if (lines.length !== 3 || lines.some((line) => line.length < 3) || ![0, 1, 2].includes(wish.lie)) return { error: 'three' };
      // The lie gets another place, so that nobody learns a habit.
      const order = t.mix([0, 1, 2]);
      g.stories[id] = { lines: order.map((i) => lines[i]), lie: order.indexOf(wish.lie) };
    } else if (stage === 'vote' && wish.do === 'vote' && id !== g.order[g.at] && [0, 1, 2].includes(wish.at)) g.votes[id] = wish.at;
    else return false;
    done(t, now);
    return true;
  },
  due(t, now) { ({ write: open, vote: show, show: next })[t.state.stage]?.(t, now); },
  gone: (t, id, now) => done(t, now),
  talk: (t) => (t.state.stage === 'write' ? null : 'all'),
  view(t, id) {
    const { g, state: { stage, phase } } = t;
    const by = g.order?.[g.at];
    return {
      key: `${g.at ?? ''}`, wrote: Boolean(g.stories?.[id]), done: Object.keys((stage === 'write' ? g.stories : g.votes) ?? {}),
      ...(phase === 'play' && by && { by, n: g.at + 1, total: g.order.length, lines: g.stories[by].lines, mine: g.votes[id] ?? null }),
      ...(stage === 'show' && { lie: g.stories[by].lie, votes: g.votes }),
    };
  },
};
