/**
 * A table where a group plays: who is there, which game, and what happens next.
 * It knows nothing about the network or the clock. Everything that matters is in `state`,
 * which can be saved and loaded, and the time is always handed in.
 */
import { DOORS, QUIZ, ROOM, TIRO, speedPoints, streakBonus } from './rules.js';

const GAMES = { quiz: QUIZ, tiro: TIRO };

export class Table {
  constructor(state) {
    // A room that was opened before these existed still works.
    this.state = { seconds: QUIZ.askMs / 1000, kind: 'mix', door: 'open', allowed: Object.keys(state.players), waiting: [], ...state };
  }

  static create({ code, hostId, game = 'quiz', count, seconds, kind, door, solo = false, now }) {
    const rules = GAMES[game] ?? QUIZ;
    return new Table({
      code,
      hostId,
      solo,
      game: GAMES[game] ? game : 'quiz',
      count: rules.counts.includes(count) ? count : rules.counts[1],
      seconds: QUIZ.seconds.includes(seconds) ? seconds : QUIZ.askMs / 1000,
      kind: QUIZ.kinds.includes(kind) ? kind : 'mix',
      door: DOORS.includes(door) ? door : 'open',
      phase: 'lobby',
      players: {},
      kicked: [],
      allowed: [], // may always come back in
      waiting: [], // at the door: { id, name }
      n: 0,
      endsAt: 0,
      emptySince: now,
      hostAway: 0,
    });
  }

  get here() {
    return Object.values(this.state.players).filter((player) => player.on);
  }

  // ---------- Coming and going ----------

  /** Says why someone cannot sit down, or nothing. */
  refuse(id) {
    const { players, kicked, solo, hostId, door, allowed } = this.state;
    if (kicked.includes(id)) return 'kicked';
    if (solo && id !== hostId) return 'solo';
    if (door === 'shut' && id !== hostId && !allowed.includes(id)) return 'shut';
    if (!players[id] && Object.keys(players).length >= ROOM.most) return 'full';
    return null;
  }

  /** Whether this person has to wait until the host lets them in. */
  mustWait(id) {
    const { door, hostId, allowed } = this.state;
    return door === 'ask' && id !== hostId && !allowed.includes(id);
  }

  wait({ id, name }) {
    const s = this.state;
    s.waiting = [...s.waiting.filter((other) => other.id !== id), { id, name }].slice(-ROOM.most);
  }

  /** The host opens the door for someone, or sends them away. Returns the person. */
  answerDoor(by, id, yes) {
    const s = this.state;
    const person = by === s.hostId && s.waiting.find((other) => other.id === id);
    if (!person) return null;
    s.waiting = s.waiting.filter((other) => other !== person);
    (yes ? s.allowed : s.kicked).push(id);
    return person;
  }

  join({ id, name }, now) {
    const s = this.state;
    if (!s.allowed.includes(id)) s.allowed.push(id);
    const back = s.players[id];
    if (back) Object.assign(back, { name, on: true });
    else s.players[id] = { id, name, on: true, score: 0, streak: 0, order: Object.keys(s.players).length };
    s.emptySince = 0;
    if (id === s.hostId) s.hostAway = 0;
    else if (!s.players[s.hostId]?.on && !s.hostAway) s.hostAway = now;
  }

  leave(id, now) {
    const s = this.state;
    s.waiting = s.waiting.filter((other) => other.id !== id);
    const player = s.players[id];
    if (!player) return;
    player.on = false;
    // In the lobby nobody has points to come back to.
    if (s.phase === 'lobby') delete s.players[id];
    if (id === s.hostId) s.hostAway = now;
    if (!this.here.length) s.emptySince = now;
    this.#maybeEveryone(now);
  }

  kick(by, id, now) {
    const s = this.state;
    if (by !== s.hostId || id === by || !s.players[id]) return false;
    delete s.players[id];
    s.kicked.push(id);
    this.#maybeEveryone(now);
    return true;
  }

  // ---------- The host ----------

  /** Changes what is given, and leaves the rest. The door can be changed at any time. */
  choose(by, { game, count, seconds, kind, door }) {
    const s = this.state;
    if (by !== s.hostId) return false;
    if (DOORS.includes(door)) s.door = door;
    if (!['lobby', 'end'].includes(s.phase)) return DOORS.includes(door);
    if (Object.hasOwn(GAMES, game) && game !== s.game) Object.assign(s, { game, count: GAMES[game].counts[1] });
    if (GAMES[s.game].counts.includes(count)) s.count = count;
    if (QUIZ.seconds.includes(seconds)) s.seconds = seconds;
    if (QUIZ.kinds.includes(kind)) s.kind = kind;
    return true;
  }

  canStart(by) {
    return by === this.state.hostId && ['lobby', 'end'].includes(this.state.phase);
  }

  /** `questions` are the ones for this game: [text, options or true/false, right]. */
  start(now, { questions = [], random = Math.random } = {}) {
    const s = this.state;
    for (const player of Object.values(s.players)) {
      if (!player.on) delete s.players[player.id];
      else Object.assign(player, { score: 0, streak: 0, right: 0, won: null });
    }
    s.n = 0;
    s.paid = false;
    if (s.game === 'quiz') {
      s.questions = questions.map((question) => mix(question, random));
      s.total = questions.length;
    } else {
      s.secrets = Array.from({ length: s.count }, () => TIRO.from + Math.floor(random() * (TIRO.to - TIRO.from + 1)));
      s.total = s.count;
    }
    this.#phase('ready', now, QUIZ.readyMs);
  }

  next(by, now) {
    if (by !== this.state.hostId || this.state.phase !== 'show') return false;
    this.#advance(now);
    return true;
  }

  /** The host ends the game early. Points that were made still count. */
  stop(by, now) {
    const s = this.state;
    if (by !== s.hostId || !['ready', 'play', 'show'].includes(s.phase)) return false;
    this.#phase('end', now, 0);
    return true;
  }

  again(by) {
    if (by !== this.state.hostId || this.state.phase !== 'end') return false;
    this.state.phase = 'lobby';
    this.state.endsAt = 0;
    for (const player of Object.values(this.state.players)) if (!player.on) delete this.state.players[player.id];
    return true;
  }

  // ---------- Playing ----------

  answer(id, choice, now) {
    const s = this.state;
    if (s.phase !== 'play' || s.game !== 'quiz' || !s.players[id] || s.answers[id]) return false;
    const question = s.questions[s.n];
    if (!Number.isInteger(choice) || choice < 0 || choice >= question.options.length) return false;
    s.answers[id] = { choice, ms: Math.max(0, now - s.startedAt) };
    this.#maybeEveryone(now);
    return true;
  }

  /** A guess narrows the range for everyone. Whoever hits the number wins the round. */
  guess(id, value, now) {
    const s = this.state;
    const player = s.players[id];
    if (s.phase !== 'play' || s.game !== 'tiro' || !player) return null;
    if (!Number.isInteger(value) || value <= s.low || value >= s.high) return { error: 'outside' };
    if (now - (player.guessedAt ?? 0) < TIRO.waitMs) return { error: 'wait' };
    player.guessedAt = now;
    const secret = s.secrets[s.n];
    const hint = value === secret ? 'found' : value < secret ? 'up' : 'down';
    if (hint === 'up') s.low = value;
    if (hint === 'down') s.high = value;
    player.score += hint === 'found' ? TIRO.found : TIRO.closer;
    player.gained += hint === 'found' ? TIRO.found : TIRO.closer;
    s.guesses = [{ id, name: player.name, value, hint }, ...s.guesses].slice(0, 6);
    if (hint === 'found') {
      s.foundBy = id;
      player.right += 1;
      this.#show(now);
    }
    return { hint };
  }

  // ---------- The clock ----------

  /** When something will happen by itself. */
  get alarm() {
    const { endsAt, emptySince, hostAway } = this.state;
    return Math.min(endsAt || Infinity, emptySince ? emptySince + ROOM.emptyMs : Infinity, hostAway && this.here.length ? hostAway + ROOM.hostAwayMs : Infinity);
  }

  /** Does everything that is due. Returns 'over' when nobody has been here for long. */
  tick(now) {
    const s = this.state;
    if (s.emptySince && now >= s.emptySince + ROOM.emptyMs) return 'over';
    if (s.hostAway && now >= s.hostAway + ROOM.hostAwayMs && this.here.length) {
      s.hostId = this.here.sort((a, b) => a.order - b.order)[0].id;
      s.hostAway = 0;
    }
    if (s.endsAt && now >= s.endsAt) this.#advance(now);
    return null;
  }

  #advance(now) {
    const s = this.state;
    if (s.phase === 'ready') return this.#play(now);
    if (s.phase === 'play') return this.#show(now);
    if (s.phase !== 'show') return undefined;
    s.n += 1;
    if (s.n < s.total) return this.#play(now);
    s.n = s.total - 1;
    return this.#phase('end', now, 0);
  }

  #phase(phase, now, ms) {
    this.state.phase = phase;
    this.state.startedAt = now;
    this.state.endsAt = ms ? now + ms : 0;
    this.state.whole = ms;
  }

  #play(now) {
    const s = this.state;
    for (const player of Object.values(s.players)) player.gained = 0;
    if (s.game === 'quiz') {
      s.answers = {};
      this.#phase('play', now, s.seconds * 1000);
    } else {
      Object.assign(s, { low: TIRO.from - 1, high: TIRO.to + 1, guesses: [], foundBy: null });
      this.#phase('play', now, TIRO.roundMs);
    }
  }

  #show(now) {
    const s = this.state;
    if (s.game === 'quiz') {
      const { right } = s.questions[s.n];
      for (const player of Object.values(s.players)) {
        const given = s.answers[player.id];
        if (given?.choice === right) {
          player.streak += 1;
          player.right += 1;
          player.gained = speedPoints(given.ms, s.seconds * 1000) + streakBonus(player.streak);
          player.score += player.gained;
        } else player.streak = 0;
      }
    }
    this.#phase('show', now, s.game === 'quiz' ? QUIZ.showMs : TIRO.showMs);
  }

  /** Nobody waits for the clock when everyone who is here has answered. */
  #maybeEveryone(now) {
    const s = this.state;
    if (s.phase === 'play' && s.game === 'quiz' && this.here.length && this.here.every(({ id }) => s.answers[id])) this.#show(now);
  }

  // ---------- What each person may see ----------

  ranking() {
    return Object.values(this.state.players).sort((a, b) => b.score - a.score || b.right - a.right || a.order - b.order);
  }

  view(id, now) {
    const s = this.state;
    const ranking = this.ranking();
    const me = s.players[id];
    const view = {
      code: s.code,
      solo: s.solo,
      game: s.game,
      count: s.count,
      seconds: s.seconds,
      kind: s.kind,
      door: s.door,
      phase: s.phase,
      host: s.hostId,
      me: id,
      left: s.endsAt ? Math.max(0, s.endsAt - now) : 0,
      whole: s.whole ?? 0,
      waiting: id === s.hostId ? s.waiting : [],
      n: s.n,
      total: s.total ?? 0,
      players: ranking.map(({ id: pid, name, score, on, gained, won }) => ({ id: pid, name, score, on, gained, won })),
    };
    if (s.game === 'quiz' && ['play', 'show'].includes(s.phase)) {
      const { text, options, right } = s.questions[s.n];
      view.question = { text, options };
      view.answered = Object.keys(s.answers).length;
      view.mine = s.answers[id]?.choice ?? null;
      if (s.phase === 'show') {
        view.right = right;
        view.votes = options.map((_, at) => Object.values(s.answers).filter(({ choice }) => choice === at).length);
        view.streak = me?.streak ?? 0;
      }
    }
    if (s.game === 'tiro' && ['play', 'show'].includes(s.phase)) {
      Object.assign(view, { low: s.low, high: s.high, guesses: s.guesses });
      if (s.phase === 'show') Object.assign(view, { secret: s.secrets[s.n], foundBy: s.foundBy });
    }
    return view;
  }
}

/** The answers in another order each time. True and false stay where they are. */
function mix([text, options, right], random) {
  if (typeof options === 'boolean') return { text, options: ['Run', 'Been'], right: options ? 0 : 1 };
  const order = options.map((_, at) => at);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { text, options: order.map((at) => options[at]), right: order.indexOf(right) };
}
