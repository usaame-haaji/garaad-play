import { DurableObject } from 'cloudflare:workers';
import { Table } from './table.js';
import { reward } from './rules.js';

/** One group. It sleeps between messages, so a quiet room costs nothing; its table is saved after every change. */
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      const state = await ctx.storage.get('table');
      this.table = state ? new Table(state) : null;
    });
  }

  get bank() {
    return this.env.BANK.get(this.env.BANK.idFromName('all'));
  }

  async open(wish) {
    if (this.table) return false;
    this.table = Table.create({ ...wish, now: Date.now() });
    await this.#save();
    return true;
  }

  info() {
    if (!this.table) return null;
    const { game, phase, solo, hostId, players } = this.table.state;
    return { game, phase, solo, here: this.table.here.length, host: players[hostId]?.name ?? null };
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
    if (this.table.state.solo && this.table.state.phase === 'lobby') await this.#start(now);
    await this.#changed();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    const [id] = this.ctx.getTags(ws);
    if (!this.table || typeof raw !== 'string' || raw.length > 300) return;
    let wish;
    try { wish = JSON.parse(raw); } catch { return; }
    const { table } = this;
    const now = Date.now();
    table.tick(now);
    if (wish.t === 'answer') {
      if (!table.answer(id, wish.choice, now)) return;
      // Only a number changed for the others, unless this was the last answer.
      if (table.state.phase === 'play') {
        await this.#save();
        ws.send(JSON.stringify({ t: 'mine', choice: wish.choice }));
        this.#tell({ t: 'answered', answered: Object.keys(table.state.answers).length });
        return;
      }
    } else if (wish.t === 'guess') {
      const result = table.guess(id, wish.value, now);
      if (!result || result.error) { ws.send(JSON.stringify({ t: 'oops', why: result?.error ?? 'late' })); return; }
    } else if (wish.t === 'start') {
      if (!table.canStart(id)) return;
      await this.#start(now);
    } else if (wish.t === 'choose') {
      if (!table.choose(id, wish)) return;
    } else if (wish.t === 'next') {
      if (!table.next(id, now)) return;
    } else if (wish.t === 'again') {
      if (!table.again(id)) return;
      if (table.state.solo) await this.#start(now);
    } else if (wish.t === 'stop') {
      if (!table.stop(id, now)) return;
    } else if (wish.t === 'kick') {
      if (!table.kick(id, wish.id, now)) return;
      this.#sendOff(wish.id, 'kicked');
    } else if (wish.t === 'door') {
      const person = table.answerDoor(id, wish.id, wish.yes === true);
      if (!person) return;
      if (wish.yes === true) table.join(person, now);
      else this.#sendOff(person.id, 'refused');
    } else if (wish.t === 'close') {
      if (id !== table.state.hostId) return;
      // A game that was being played is still paid.
      if (table.stop(id, now)) await this.#changed();
      for (const other of this.ctx.getWebSockets()) this.#no(other, 'closed');
      await this.#forget();
      return;
    } else return;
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

  async #start(now) {
    const { state } = this.table;
    const questions = state.game === 'quiz' ? await this.bank.pick(this.table.here.map(({ id }) => id), state.count, state.kind) : [];
    this.table.start(now, { questions });
  }

  /** Pays when a game has just ended, saves, and shows everyone the table. */
  async #changed() {
    const { state } = this.table;
    if (state.phase === 'end' && !state.paid) {
      state.paid = true;
      const group = this.table.ranking();
      const won = await this.bank.pay(group.map(({ id, score }, at) => ({ id, ...reward(score, { winner: at === 0 && group.length > 2 }) })));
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
    await this.ctx.storage.put('table', this.table.state);
    const at = this.table.alarm;
    if (Number.isFinite(at)) await this.ctx.storage.setAlarm(at);
    else await this.ctx.storage.deleteAlarm();
  }
}

function send(ws, message) {
  try { ws.send(JSON.stringify(message)); } catch { /* It is closing. */ }
}
