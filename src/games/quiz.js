/** Questions for a group, for two, for two teams, as a cup, or alone. Everyone gets the same question at the same time. */
const RULES = { showMs: 6000, pairsMs: 6000, fastMs: 5000, most: 40, least: 5, perRound: 3 };

/** What a right answer is worth: everything in the first five seconds, then less and less. */
export function speedPoints(ms, askMs) {
  const { fastMs, most, least } = RULES;
  if (ms <= fastMs) return most;
  return Math.round(most - Math.min(1, (ms - fastMs) / (askMs - fastMs)) * (most - least));
}
export const streakBonus = (streak) => (streak >= 10 ? 4 : streak >= 5 ? 2 : streak >= 2 ? 1 : 0);

const TOPICS = ['all', 'somalia', 'world', 'science', 'sport', 'faith', 'tech', 'sums'];
const time = { seconds: { options: [10, 18, 30], start: 18 }, topic: { options: TOPICS, start: 'all' } };
const many = { count: { options: [5, 10, 15, 25], start: 10 }, ...time };
const rounds = (n) => Math.max(1, Math.ceil(Math.log2(Math.max(2, n))));

function ask(t, now) {
  t.rest();
  t.g.answers = {};
  t.go('ask', now, t.state.set.seconds * 1000);
}

/** Who has to answer: everyone, but in a cup only those who are still in. */
const active = (t) => (t.g.alive ?? t.seats).filter((id) => t.players[id]);

function show(t, now) {
  const { g } = t;
  const { right } = g.questions[g.n];
  const ms = t.state.set.seconds * 1000;
  for (const id of active(t)) {
    const given = g.answers[id];
    g.time[id] = (g.time[id] ?? 0) + (given?.ms ?? ms);
    if (given?.choice === right) {
      g.streak[id] = (g.streak[id] ?? 0) + 1;
      const points = speedPoints(given.ms, ms) + streakBonus(g.streak[id]);
      t.add(id, points);
      if (g.round) g.round[id] = (g.round[id] ?? 0) + points;
    } else g.streak[id] = 0;
  }
  t.go('show', now, RULES.showMs);
}

function done(t, now) {
  const ids = active(t).filter((id) => t.on(id));
  if (t.state.stage === 'ask' && ids.length && ids.every((id) => t.g.answers[id])) show(t, now);
}

// ---------- The cup ----------

function pairs(t, now) {
  const { g } = t;
  const list = t.mix(g.alive);
  g.pairs = [];
  while (list.length > 1) g.pairs.push([list.pop(), list.pop()]);
  g.free = list[0] ?? null;
  Object.assign(g, { round: {}, time: {}, at: (g.at ?? 0) + 1 });
  t.rest();
  t.go('pairs', now, RULES.pairsMs);
}

/** The better one of each pair goes on: more points, then less time. */
function onward(t, now) {
  const { g } = t;
  const better = ([a, b]) => ((g.round[b] ?? 0) - (g.round[a] ?? 0) || (g.time[a] ?? 0) - (g.time[b] ?? 0) || -1) > 0 ? b : a;
  const winners = g.pairs.map((pair) => (pair.every((id) => t.players[id] && !g.out.includes(id)) ? better(pair) : pair.find((id) => t.players[id] && !g.out.includes(id)))).filter(Boolean);
  for (const id of g.alive) if (!winners.includes(id) && id !== g.free) g.fell[id] = g.at;
  g.alive = [...winners, ...(g.free && !g.out.includes(g.free) ? [g.free] : [])];
  for (const id of g.alive) t.add(id, 20);
  if (g.alive.length > 1 && g.n < g.questions.length) return pairs(t, now);
  if (g.alive[0]) t.add(g.alive[0], 50);
  return t.finish(now);
}

const base = {
  late: true,
  skip: ['show', 'pairs'],
  begin(t, now) {
    const { g } = t;
    Object.assign(g, {
      n: 0, streak: {}, time: {}, out: [],
      questions: g.questions.map(({ en, so }) => { const order = t.mix([0, 1, 2, 3]); return { en: { text: en.text, options: order.map((i) => en.options[i]) }, so: { text: so.text, options: order.map((i) => so.options[i]) }, right: order.indexOf(0) }; }),
    });
    if (t.state.game === 'teams') g.teams = Object.fromEntries(t.mix(t.seats).map((id, i) => [id, i % 2]));
    if (t.state.game === 'cup') { Object.assign(g, { alive: [...t.seats], fell: {} }); return pairs(t, now); }
    return ask(t, now);
  },
  act(t, id, { choice }, now) {
    const { g } = t;
    if (t.state.stage !== 'ask' || g.answers[id] || !active(t).includes(id) || ![0, 1, 2, 3].includes(choice)) return false;
    if (g.teams && g.teams[id] === undefined) return false;
    g.answers[id] = { choice, ms: Math.max(0, now - t.state.startedAt) };
    done(t, now);
    return t.state.stage === 'ask' ? 'quiet' : true;
  },
  due(t, now) {
    const { g } = t;
    if (t.state.stage === 'ask') return show(t, now);
    if (t.state.stage === 'pairs') return ask(t, now);
    g.n += 1;
    if (g.alive && g.n % RULES.perRound === 0) return onward(t, now);
    if (g.n >= g.questions.length) {
      if (g.teams) { const sum = sums(t); for (const [id, team] of Object.entries(g.teams)) if (sum[team] > sum[1 - team]) t.add(id, 20); }
      g.n -= 1;
      return t.finish(now);
    }
    return ask(t, now);
  },
  gone: (t, id, now) => done(t, now),
  out(t, id) { t.g.out.push(id); if (t.g.alive) t.g.alive = t.g.alive.filter((other) => other !== id); },
  place(t, a, b) {
    const { alive, fell } = t.g;
    if (!fell) return 0;
    const of = (id) => (alive.includes(id) ? 99 : fell[id] ?? 0);
    return of(b) - of(a);
  },
  view(t, id) {
    const { g, state: { stage, phase } } = t;
    const view = { n: g.n, total: g.questions.length, key: `${g.n}${g.at ?? ''}` };
    if (g.teams) Object.assign(view, { teams: g.teams, sums: sums(t) });
    if (g.fell) Object.assign(view, { alive: g.alive, pairs: g.pairs, free: g.free, at: g.at, round: g.round });
    if (phase === 'play' && stage !== 'pairs') {
      const { en, so, right } = g.questions[g.n];
      Object.assign(view, { question: { en, so }, done: Object.keys(g.answers).length, of: active(t).filter((other) => t.on(other)).length, mine: g.answers[id]?.choice ?? null, plays: active(t).includes(id) && (!g.teams || g.teams[id] !== undefined) });
      if (stage === 'show') Object.assign(view, { right, hits: Object.values(g.answers).filter(({ choice }) => choice === right).length, streak: g.streak[id] ?? 0 });
    }
    return view;
  },
};
/** The mean of each team, so that one more player is no advantage. */
function sums(t) {
  const of = (team) => Object.keys(t.g.teams).filter((id) => t.g.teams[id] === team && t.players[id]);
  return [0, 1].map((team) => Math.round(of(team).reduce((all, id) => all + t.players[id].score, 0) / Math.max(1, of(team).length)));
}

const needs = ({ count, topic }) => ({ count, topic });
export const quiz = { ...base, min: 1, max: 100, settings: many, needs };
export const solo = { ...base, min: 1, max: 1, settings: many, needs };
export const duel = { ...base, late: false, min: 2, max: 2, settings: many, needs };
export const teams = { ...base, late: false, min: 4, max: 40, settings: many, needs };
export const cup = { ...base, late: false, min: 3, max: 32, settings: time, needs: ({ topic }, n) => ({ topic, count: rounds(n) * RULES.perRound }) };
