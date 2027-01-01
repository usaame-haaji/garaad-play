import { DurableObject } from 'cloudflare:workers';
import { Table } from './table.js';
import { reward } from './rules.js';
import { isBot } from './bots.js';

/** Cards and secrets need better dice than Math.random. */
const dice = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

/** One group. It sleeps between messages, so a quiet room costs nothing; its table is saved after every change. */
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      let state = await ctx.storage.get('table');
      // A room from before the many games cannot be read any more.
      if (state && !state.set) { await ctx.storage.deleteAll(); state = null; }
      this.table = state ? new Table(state, dice) : null;
    });
  }

  get bank() {
    return this.env.BANK.get(this.env.BANK.idFromName('all'));
  }

  async open({ bots, ...wish }) {
    if (this.table) return false;
    this.table = Table.create({ ...wish, now: Date.now() }, dice);
    // Against the computer: the game begins as soon as its host is there.
    this.table.state.at = bots ? { bots } : null;
    await this.#save();
    return true;
  }

  info() {
    if (!this.table) return null;
    const { game, phase, hostId, players } = this.table.state;
    return { game, phase, solo: this.table.game.max === 1, here: this.table.here.length, host: players[hostId]?.name ?? null };
  }

  /** The Worker has already checked who this is. */
  async fetch(request) {
    const id = request.headers.get('x-player');
    const name = decodeURIComponent(request.headers.get('x-name'));
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [id]);
    const refused = this.table ? this.table.refuse(id) : 'gone';
    if (refused) {
      this.#no(server, refused);
      return new Response(null, { status: 101, webSocket: client });
    }
    const now = Date.now();
    if (this.table.mustWait(id)) this.table.wait({ id, name });
    else this.table.join({ id, name }, now);
    const { state } = this.table;
    if (state.at && id === state.hostId) { this.table.addBots(id, state.at.bots); state.at = null; await this.#start(id, now); }
    if (this.table.game.max === 1 && state.phase === 'lobby') await this.#start(id, now);
    await this.#changed();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    const [id] = this.ctx.getTags(ws);
    if (!this.table || typeof raw !== 'string' || raw.length > 900) return;
    let wish;
    try { wish = JSON.parse(raw); } catch { return; }
    if (!wish || typeof wish !== 'object') return;
    const { table } = this;
    const now = Date.now();
    table.tick(now);
    const does = {
      act: () => table.act(id, wish, now),
      say: () => table.say(id, wish.text, now),
      start: () => this.#start(id, now),
      choose: () => table.choose(id, wish),
      next: () => table.next(id, now),
      stop: () => table.stop(id, now),
      bot: () => table.addBots(id),
      again: () => table.again(id) && (table.game.max === 1 ? this.#start(id, now) : true),
      kick: () => table.kick(id, wish.id, now) && (this.#sendOff(wish.id, 'kicked'), true),
      door: () => {
        const person = table.answerDoor(id, wish.id, wish.yes === true);
        if (!person) return false;
        if (wish.yes === true) table.join(person, now); else this.#sendOff(person.id, 'refused');
        return true;
      },
      close: () => id === table.state.hostId && 'close',
    };
    const done = Object.hasOwn(does, wish.t) ? await does[wish.t]() : false;
    if (done?.error) { send(ws, { t: 'oops', why: done.error }); return; }
    if (!done) return;
    if (done === 'close') {
      // A game that was being played is still paid.
      if (table.stop(id, now)) await this.#changed();
      for (const other of this.ctx.getWebSockets()) this.#no(other, 'closed');
      await this.#forget();
      return;
    }
    if (done === 'quiet') {
      // Only a number changed for the others.
      await this.#save();
      const view = table.view(id, now);
      send(ws, { t: 'table', ...view });
      for (const other of this.ctx.getWebSockets()) if (other !== ws) send(other, { t: 'done', done: view.g.done });
      return;
    }
    await this.#changed();
  }

  async webSocketClose(ws) {
    const [id] = this.ctx.getTags(ws);
    if (!this.table || this.ctx.getWebSockets(id).some((other) => other !== ws && other.readyState === WebSocket.OPEN)) return;
    this.table.leave(id, Date.now());
    await this.#changed();
  }
  webSocketError(ws) { return this.webSocketClose(ws); }

  async alarm() {
    if (!this.table) return;
    if (this.table.tick(Date.now()) === 'over') {
      for (const ws of this.ctx.getWebSockets()) this.#no(ws, 'closed');
      await this.#forget();
      return;
    }
    await this.#changed();
  }

  async #forget() {
    this.table = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  #sendOff(id, why) {
    for (const ws of this.ctx.getWebSockets(id)) this.#no(ws, why);
  }

  #no(ws, why) {
    send(ws, { t: 'no', why });
    try { ws.close(4000, why); } catch { /* It was closed. */ }
  }

  async #start(id, now) {
    const { table } = this;
    const error = table.trouble(id);
    if (error) return { error };
    const { needs } = table;
    table.start(now, { questions: needs ? await this.bank.pick(table.people.map((player) => player.id), needs) : [] });
    return true;
  }

  /** Pays when a game has just ended, saves, and shows everyone the table. */
  async #changed() {
    const { state } = this.table;
    if (state.phase === 'end' && !state.paid) {
      state.paid = true;
      const group = this.table.ranking();
      const best = group[0]?.score ?? 0;
      const people = group.filter(({ id }) => !isBot(id));
      const won = await this.bank.pay(people.map(({ id, score }) => {
        const win = !state.g.stopped && group.length > 1 && best > 0 && score === best;
        const prize = reward(score, { winner: win && people.length > 2 });
        // Against the computer alone, only questions make you cleverer.
        if (people.length === 1 && group.length > 1 && !this.table.game.needs) prize.iq = 0;
        return { id, win, played: !state.g.stopped, ...prize };
      }));
      for (const player of Object.values(state.players)) player.won = won[player.id];
    }
    await this.#save();
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const [id] = this.ctx.getTags(ws);
      if (this.table.state.players[id]) send(ws, { t: 'table', ...this.table.view(id, now) });
      else if (this.table.state.waiting.some((other) => other.id === id)) send(ws, { t: 'wait', host: this.table.state.players[this.table.state.hostId]?.name ?? null });
    }
  }

  #tell(message) {
    for (const ws of this.ctx.getWebSockets()) send(ws, message);
  }

  async #save() {
    this.table.plan(Date.now());
    await this.ctx.storage.put('table', this.table.state);
    const at = this.table.alarm;
    if (Number.isFinite(at)) await this.ctx.storage.setAlarm(at);
    else await this.ctx.storage.deleteAlarm();
  }
}

function send(ws, message) {
  try { ws.send(JSON.stringify(message)); } catch { /* It is closing. */ }
}
