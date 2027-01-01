import { DurableObject } from 'cloudflare:workers';
import questions from '../data/questions.js';
import { Ledger } from './ledger.js';

/** Players from before this moment belong to the old address of the website and cannot come back. */
const MOVED = 1_798_794_200_000;

/** The one place that knows all players. Everything here is one step, so Coins cannot be spent twice. */
export class Bank extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ledger = new Ledger(ctx.storage.sql, { questions, random: () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, since: MOVED });
  }
  create(player) { return this.ledger.create(player); }
  rename(id, name) { return this.ledger.rename(id, name); }
  knows(id, secret) { return this.ledger.knows(id, secret); }
  me(id) { return this.ledger.me(id); }
  top(id) { return this.ledger.top(id); }
  forget(id) { return this.ledger.forget(id); }
  pick(ids, wish) { return this.ledger.pick(ids, wish); }
  pay(rewards) { return this.ledger.pay(rewards); }
  do(id, wish) { return this.ledger.do(id, wish); }
}
