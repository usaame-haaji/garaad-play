/**
 * Players that the computer plays. They decide from the same view that a person gets, so they know no secrets.
 * Two things are simulated, because they cannot read or hear: how often they know an answer, and how often an
 * innocent one has a right feeling about who is lying.
 */
const between = (t, least, most) => least + Math.floor(t.random() * (most - least + 1));
const QUIZ = ['quiz', 'duel', 'teams', 'cup'];
const EVIL = ['wolf', 'mafia', 'boss'];

export const BOTS = {
  names: ['Cawaale', 'Dahabo', 'Geelle', 'Hufan', 'Jaamac', 'Kaltuun', 'Liibaan', 'Magool', 'Nuur', 'Raxma', 'Samatar', 'Ubax'],
  most: 11,
  /** The games they can play. The others are about real stories, clues and dares. */
  games: [...QUIZ, 'hunt', 'bluff', 'werewolf', 'mafia'],
  rightOf100: 58,
  feelingOf100: { werewolf: 45, mafia: 65 },
};
export const isBot = (id) => String(id).startsWith('bot');

/** What this one would do now, or nothing. */
export function think(t, id, now) {
  const view = t.view(id, now);
  const { g, stage, game } = view;
  if (QUIZ.includes(game)) {
    if (stage !== 'ask' || !g.plays || g.mine !== null) return null;
    const { right } = t.g.questions[g.n];
    return { choice: between(t, 1, 100) <= BOTS.rightOf100 ? right : (right + between(t, 1, 3)) % 4 };
  }
  if (game === 'hunt') {
    if (stage === 'hide') return g.mine ? null : { value: between(t, 1, 100) };
    if (g.turn !== id) return null;
    const [low, high] = g.range[g.target];
    const space = high - low;
    // Near the middle, but not as exact as a machine.
    return { value: Math.min(high, Math.max(low, Math.round(low + space * (0.3 + t.random() * 0.4)))) };
  }
  if (game === 'bluff') return bluff(t, id, view);
  return night(t, id, view);
}

function bluff(t, id, { stage, g }) {
  const mine = g.hand.filter(({ r }) => r === g.rank);
  const names = (cards) => cards.map(({ r, s }) => r + s);
  if (stage === 'turn') {
    if (g.turn !== id) return null;
    const others = g.hand.filter(({ r }) => r !== g.rank);
    const extra = others.length && mine.length < 4 && t.random() < (mine.length ? 0.2 : 1) ? [t.pick(others)] : [];
    return { cards: names([...mine, ...extra]) };
  }
  if (stage !== 'call' || g.last.by === id || g.passed) return null;
  const own = g.hand.filter(({ r }) => r === g.last.rank).length;
  // There are only four of each, so sometimes it is certain.
  const doubt = own + g.last.n > 4 ? 1 : g.counts[g.last.by] === 0 ? 0.6 : 0.06 * g.last.n + 0.06 * own;
  return { do: t.random() < doubt ? 'call' : 'pass' };
}

function night(t, id, { stage, g, game }) {
  if (!g.alive.includes(id)) return null;
  const others = g.alive.filter((other) => other !== id);
  const friends = g.evil ? Object.keys(g.known).filter((other) => EVIL.includes(g.known[other])) : [];
  const strangers = others.filter((other) => !friends.includes(other));
  if (stage === 'card') return g.done.includes(id) ? null : { do: 'seen' };
  if (stage === 'night') {
    if (!g.awake || g.mine) return null;
    if (g.evil) {
      const chosen = Object.values(g.picks ?? {});
      return { do: 'pick', id: chosen[0] ?? t.pick(strangers) };
    }
    if (['seer', 'detective'].includes(g.role)) {
      const fresh = others.filter((other) => !g.looks?.some((look) => look.id === other));
      return fresh.length ? { do: 'pick', id: t.pick(fresh) } : null;
    }
    return { do: 'pick', id: t.pick(g.alive.filter((other) => other !== g.kept)) };
  }
  const found = g.looks?.filter((look) => look.evil && g.alive.includes(look.id)).at(-1);
  const said = (t.g.said ?? []).filter(({ whom, day }) => day === g.day && g.alive.includes(whom));
  if (stage === 'talk') {
    if (!said.some(({ by }) => by === id) && !t.g.silent?.includes(`${g.day}${id}`)) {
      if (found) return { say: accuse(t, game, found.id, true), whom: found.id, sure: true };
      if (t.random() < 0.55 && strangers.length) { const whom = suspect(t, game, g.evil, strangers); return { say: accuse(t, game, whom, false), whom }; }
      return { quiet: true };
    }
    // They wait until the people have said that they are ready.
    const people = others.filter((other) => !isBot(other) && t.on(other));
    return !g.done.includes(id) && people.every((other) => g.done.includes(other)) ? { do: 'enough' } : null;
  }
  if (stage !== 'vote' || g.mine) return null;
  if (found) return { do: 'vote', id: found.id };
  const against = said.filter(({ whom }) => strangers.includes(whom));
  const sure = against.filter((one) => one.sure);
  if (sure.length && t.random() < 0.75) return { do: 'vote', id: sure.at(-1).whom };
  // Most of them follow the name that was said most.
  const times = (whom) => against.filter((one) => one.whom === whom).length;
  if (against.length && t.random() < 0.6) return { do: 'vote', id: [...against].sort((a, b) => times(b.whom) - times(a.whom))[0].whom };
  return { do: 'vote', id: strangers.length ? suspect(t, game, g.evil, strangers) : 'skip' };
}

function suspect(t, game, evil, strangers) {
  const liars = strangers.filter((other) => EVIL.includes(t.g.role[other]));
  return t.pick(!evil && liars.length && between(t, 1, 100) <= BOTS.feelingOf100[game] ? liars : strangers);
}

/** One line in both languages. */
function accuse(t, game, whom, sure) {
  const name = t.name(whom);
  if (sure) return game === 'mafia' ? [`I checked ${name}. ${name} is mafia!`, `${name} waan baadhay. ${name} waa mafia!`] : [`I looked at ${name}. ${name} is a wolf!`, `${name} waan eegay. ${name} waa yeey!`];
  return t.pick([
    [`I do not trust ${name}.`, `${name} kuma kalsooni.`], [`${name} is too quiet.`, `${name} aad buu u aamusan yahay.`],
    [`I think it is ${name}.`, `Waxaan u malaynayaa inay tahay ${name}.`], [`Where were you last night, ${name}?`, `${name}, xalay xaggee joogtay?`],
  ]);
}

/** Nobody answers at once. */
export function pause(t) {
  const { stage, game, whole } = { ...t.state };
  if (QUIZ.includes(game)) return between(t, 2500, Math.max(3000, Math.min(14_000, whole * 0.7)));
  if (game === 'hunt') return between(t, 1800, 3800);
  if (game === 'bluff') return stage === 'call' ? between(t, 2200, 4800) : between(t, 1500, 3500);
  return stage === 'night' ? between(t, 3000, 9000) : stage === 'talk' ? between(t, 3000, 16_000) : between(t, 2500, 9000);
}
