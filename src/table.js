/**
 * A table where a group plays: who is there, who may come in, which game, and who is the host.
 * What happens inside a game is in src/games. Nothing here knows about the network, and the time is always handed in,
 * so everything that matters is in `state`, which can be saved and loaded.
 */
import { BOTS, isBot, pause, think } from './bots.js';
import { DOORS, ROOM, cleanText } from './rules.js';
import { GAMES } from './games/index.js';

const READY = 3000;

/** Takes only what the game offers, and its normal choice for the rest. */
function settle(game, wish = {}, old = {}) {
  return Object.fromEntries(Object.entries(GAMES[game].settings ?? {}).map(([name, { options, start }]) => [name, options.includes(wish[name]) ? wish[name] : options.includes(old[name]) ? old[name] : start]));
}

export class Table {
  constructor(state, random = Math.random) {
    this.state = state;
    this.random = random;
  }

  static create({ code, hostId, game = 'imposter', set, door, now }, random) {
    const name = Object.hasOwn(GAMES, game) ? game : 'imposter';
    return new Table({
      code, hostId, game: name, set: settle(name, set), door: DOORS.includes(door) ? door : 'open',
      phase: 'lobby', players: {}, seats: [], kicked: [], allowed: [], waiting: [], chat: [], g: {},
      stage: '', startedAt: 0, endsAt: 0, whole: 0, emptySince: now, hostAway: 0, paid: false,
    }, random);
  }

  get game() { return GAMES[this.state.game]; }
  /** The people, without the players of the computer. */
  get people() { return this.here.filter((player) => !player.bot); }
  get g() { return this.state.g; }
  get players() { return this.state.players; }
  get here() { return Object.values(this.state.players).filter((player) => player.on); }
  get seats() { return this.state.seats; }
  on(id) { return Boolean(this.state.players[id]?.on); }
  name(id) { return this.state.players[id]?.name ?? '?'; }

  // ---------- For the games ----------

  pick(list) { return list[Math.floor(this.random() * list.length)]; }
  mix(list) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(this.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
  go(stage, now, ms) { Object.assign(this.state, { stage, startedAt: now, endsAt: ms ? now + ms : 0, whole: ms }); }
  add(id, points) { const player = this.state.players[id]; if (player) { player.score += points; player.gained += points; } }
  rest() { for (const player of Object.values(this.state.players)) player.gained = 0; }
  finish(now) { this.state.phase = 'end'; this.go('end', now, 0); }

  // ---------- Coming and going ----------

  /** Says why someone cannot come in, or nothing. */
  refuse(id) {
    const { players, kicked, hostId, door, allowed } = this.state;
    if (kicked.includes(id)) return 'kicked';
    if (this.game.max === 1 && id !== hostId) return 'solo';
    if (door === 'shut' && id !== hostId && !allowed.includes(id)) return 'shut';
    if (!players[id] && Object.keys(players).length >= ROOM.most) return 'full';
    return null;
  }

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
    else {
      const order = 1 + Math.max(0, ...Object.values(s.players).map((player) => player.order));
      s.players[id] = { id, name, on: true, score: 0, gained: 0, order };
      if (s.phase === 'play' && this.game.late) s.seats.push(id);
    }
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
    // Who sits in a game keeps the place and the points. Everyone else is simply gone.
    if (s.phase === 'lobby' || !s.seats.includes(id)) delete s.players[id];
    if (id === s.hostId) s.hostAway = now;
    if (!this.people.length) s.emptySince = now;
    if (s.phase === 'play') this.game.gone?.(this, id, now);
  }

  kick(by, id, now) {
    const s = this.state;
    if (by !== s.hostId || id === by || !s.players[id]) return false;
    if (!isBot(id)) s.kicked.push(id);
    s.allowed = s.allowed.filter((other) => other !== id);
    if (s.phase === 'play' && s.seats.includes(id)) {
      s.players[id].on = false;
      this.game.out?.(this, id, now);
      this.game.gone?.(this, id, now);
    } else {
      delete s.players[id];
      s.seats = s.seats.filter((other) => other !== id);
    }
    return true;
  }

  // ---------- The host ----------

  /** Changes what is given, and leaves the rest. The door can be changed at any time. */
  choose(by, { game, set, door }) {
    const s = this.state;
    if (by !== s.hostId) return false;
    if (DOORS.includes(door)) s.door = door;
    if (!['lobby', 'end'].includes(s.phase)) return DOORS.includes(door);
    if (Object.hasOwn(GAMES, game) && game !== s.game && (GAMES[game].max === 1) === (this.game.max === 1)) { Object.assign(s, { game, set: settle(game, set) }); if (!BOTS.games.includes(game)) this.#dismiss(); }
    else if (set && typeof set === 'object') s.set = settle(s.game, set, s.set);
    return true;
  }

  /** Adds players of the computer. */
  addBots(by, many = 1) {
    const s = this.state;
    if (by !== s.hostId || !['lobby', 'end'].includes(s.phase) || !BOTS.games.includes(s.game)) return false;
    for (let i = 0; i < many; i += 1) {
      const players = Object.values(s.players);
      if (players.filter((player) => player.bot).length >= BOTS.most || this.here.length >= this.game.max) return i > 0;
      const free = BOTS.names.filter((name) => !players.some((player) => player.name === name));
      let n = 1;
      while (s.players[`bot${n}`]) n += 1;
      s.players[`bot${n}`] = { id: `bot${n}`, name: this.pick(free.length ? free : BOTS.names), bot: true, on: true, score: 0, gained: 0, order: 1 + Math.max(0, ...players.map((player) => player.order)) };
    }
    return true;
  }
  #dismiss() { for (const { id, bot } of Object.values(this.state.players)) if (bot) { delete this.state.players[id]; this.state.seats = this.state.seats.filter((other) => other !== id); } }

  /** Why the game cannot start, or nothing. */
  trouble(by) {
    const { hostId, phase } = this.state;
    if (by !== hostId || !['lobby', 'end'].includes(phase)) return 'host';
    const many = this.here.length;
    return many < this.game.min ? 'few' : many > this.game.max ? 'many' : null;
  }

  /** What the game needs from outside: how many questions, and about what. */
  get needs() { return this.game.needs?.(this.state.set, this.here.length) ?? null; }

  start(now, { questions = [] } = {}) {
    const s = this.state;
    for (const player of Object.values(s.players)) {
      if (!player.on) delete s.players[player.id];
      else Object.assign(player, { score: 0, gained: 0, won: null });
    }
    Object.assign(s, { phase: 'ready', paid: false, chat: [], seats: this.here.sort((a, b) => a.order - b.order).map(({ id }) => id), g: { questions } });
    this.go('ready', now, READY);
  }

  /** The host does not want to wait for the clock. */
  next(by, now) {
    const s = this.state;
    if (by !== s.hostId || s.phase !== 'play' || !this.game.skip?.includes(s.stage)) return false;
    this.game.due(this, now);
    return true;
  }

  /** The host ends the game early. Points that were made still count. */
  stop(by, now) {
    if (by !== this.state.hostId || !['ready', 'play'].includes(this.state.phase)) return false;
    this.game.stopped?.(this);
    this.g.stopped = true;
    this.finish(now);
    return true;
  }

  again(by) {
    const s = this.state;
    if (by !== s.hostId || s.phase !== 'end') return false;
    Object.assign(s, { phase: 'lobby', stage: '', endsAt: 0, seats: [], g: {}, chat: [] });
    for (const player of Object.values(s.players)) { if (!player.on) delete s.players[player.id]; else Object.assign(player, { score: 0, gained: 0, won: null }); }
    return true;
  }

  // ---------- Playing ----------

  /** Does what a player wants. Returns what went wrong, 'quiet' when only a number changed for the others, true, or false. */
  act(id, wish, now) {
    const s = this.state;
    if (s.phase !== 'play' || !s.seats.includes(id) || !s.players[id]) return false;
    return this.game.act(this, id, wish, now);
  }

  /** Decides when each player of the computer will move. Called after every change. */
  plan(now) {
    const s = this.state;
    const old = s.plans ?? {};
    s.plans = {};
    if (s.phase !== 'play' || !this.people.length) return;
    const key = `${s.stage}${s.startedAt}`;
    for (const id of s.seats) {
      if (!s.players[id]?.bot || !s.players[id].on || !think(this, id, now)) continue;
      s.plans[id] = s.planned === key && old[id] ? old[id] : now + pause(this);
    }
    s.planned = key;
  }

  #botMoves(id, now) {
    const wish = think(this, id, now);
    if (!wish) return;
    const { g } = this;
    if (wish.say) this.#line(id, wish.say, 'all', now);
    if (wish.whom) (g.said ??= []).push({ by: id, whom: wish.whom, sure: Boolean(wish.sure), day: g.day });
    else if (wish.quiet) (g.silent ??= []).push(`${g.day}${id}`);
    else this.act(id, wish, now);
  }
  #line(id, text, channel) {
    const s = this.state;
    s.chat = [...s.chat, { id, name: s.players[id].name, text, channel, n: (s.chat.at(-1)?.n ?? 0) + 1 }].slice(-ROOM.chat);
  }

  /** Where this person may write now: 'all', a secret channel, or nowhere. */
  channel(id) {
    const s = this.state;
    if (!s.players[id]) return null;
    if (['lobby', 'end'].includes(s.phase)) return 'all';
    return s.phase === 'play' && s.seats.includes(id) ? this.game.talk?.(this, id) ?? null : null;
  }

  say(id, text, now) {
    const s = this.state;
    const channel = this.channel(id);
    const line = cleanText(text);
    if (!channel || !line) return false;
    const player = s.players[id];
    if (now - (player.saidAt ?? 0) < ROOM.sayMs) return { error: 'slow' };
    player.saidAt = now;
    this.#line(id, line, channel);
    // The computer listens: who names somebody by day, means that one.
    if (s.stage === 'talk' && this.g.day) for (const other of this.g.alive ?? []) if (other !== id && line.toLowerCase().includes(this.name(other).toLowerCase())) (this.g.said ??= []).push({ by: id, whom: other, sure: false, day: this.g.day });
    return true;
  }

  // ---------- The clock ----------

  /** When something will happen by itself. */
  get alarm() {
    const { endsAt, emptySince, hostAway } = this.state;
    return Math.min(endsAt || Infinity, emptySince ? emptySince + ROOM.emptyMs : Infinity, hostAway && this.people.length ? hostAway + ROOM.hostAwayMs : Infinity, ...Object.values(this.state.plans ?? {}));
  }

  /** Does everything that is due. Returns 'over' when nobody has been here for long. */
  tick(now) {
    const s = this.state;
    if (s.emptySince && now >= s.emptySince + ROOM.emptyMs) return 'over';
    if (s.hostAway && now >= s.hostAway + ROOM.hostAwayMs && this.people.length) {
      s.hostId = this.people.sort((a, b) => a.order - b.order)[0].id;
      s.hostAway = 0;
    }
    if (s.endsAt && now >= s.endsAt) {
      if (s.phase === 'ready') { s.phase = 'play'; this.game.begin(this, now); } else if (s.phase === 'play') this.game.due(this, now);
    }
    const key = s.startedAt;
    for (const [id, at] of Object.entries(s.plans ?? {}).sort(([, a], [, b]) => a - b)) {
      if (now < at || s.phase !== 'play' || s.startedAt !== key) break;
      delete s.plans[id];
      this.#botMoves(id, now);
    }
    return null;
  }

  // ---------- What each person may see ----------

  ranking() {
    const players = Object.values(this.state.players).filter(({ id }) => this.state.phase === 'lobby' || this.state.seats.includes(id));
    return players.sort(this.state.phase === 'lobby' ? (a, b) => a.order - b.order : (a, b) => (this.game.place?.(this, a.id, b.id) ?? 0) || b.score - a.score || a.order - b.order);
  }

  view(id, now) {
    const s = this.state;
    const seated = this.ranking();
    const watching = s.phase === 'lobby' ? [] : Object.values(s.players).filter((player) => !s.seats.includes(player.id));
    const show = ({ id: pid, name, score, on, gained, won, bot }) => ({ id: pid, name, score, on, gained, won, ...(bot && { bot }) });
    const channel = this.channel(id);
    return {
      code: s.code, game: s.game, set: s.set, door: s.door, phase: s.phase, stage: s.stage, host: s.hostId, me: id,
      min: this.game.min, max: this.game.max, stopped: Boolean(s.g.stopped),
      left: s.endsAt ? Math.max(0, s.endsAt - now) : 0, whole: s.whole,
      waiting: id === s.hostId ? s.waiting : [],
      players: seated.map(show), watching: watching.map(show), seated: s.seats.includes(id),
      channel, chat: s.chat.filter((line) => line.channel === 'all' || line.channel === channel || (s.phase === 'end')),
      skip: id === s.hostId && s.phase === 'play' && Boolean(this.game.skip?.includes(s.stage)),
      g: ['play', 'end'].includes(s.phase) ? this.game.view(this, id, now) : {},
    };
  }
}
