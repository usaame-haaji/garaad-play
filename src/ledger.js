/** All players, their Coins and what they have already been asked. `sql` is the database of the Bank. */
import { COINS, cleanName, isSum, spin } from './rules.js';

const DAY = 86_400_000;
const MOGADISHU = 3 * 3_600_000;
const dayOf = (now) => Math.floor((now + MOGADISHU) / DAY);
const fail = (error, more) => ({ error, ...more });
const whole = (value) => (Number.isSafeInteger(value) && value > 0 ? value : 0);

export class Ledger {
  constructor(sql, { questions, random = Math.random, now = Date.now }) {
    Object.assign(this, { sql, questions, random, now });
    sql.exec(`CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY, secret TEXT NOT NULL, name TEXT NOT NULL,
      coins INTEGER NOT NULL, bank INTEGER NOT NULL DEFAULT 0, iq INTEGER NOT NULL DEFAULT 0,
      worked_at INTEGER NOT NULL DEFAULT 0, today INTEGER NOT NULL DEFAULT 0, bet_at INTEGER NOT NULL DEFAULT 0,
      rob_at INTEGER NOT NULL DEFAULT 0, robs INTEGER NOT NULL DEFAULT 0,
      earned_day INTEGER NOT NULL DEFAULT 0, earned INTEGER NOT NULL DEFAULT 0,
      given_day INTEGER NOT NULL DEFAULT 0, given INTEGER NOT NULL DEFAULT 0,
      mined_at INTEGER NOT NULL DEFAULT 0, mine TEXT, seen BLOB, last INTEGER NOT NULL)`);
    sql.exec('CREATE INDEX IF NOT EXISTS players_wealth ON players (coins + bank)');
    sql.exec('CREATE INDEX IF NOT EXISTS players_iq ON players (iq)');
  }

  #one(query, ...values) {
    return this.sql.exec(query, ...values).toArray()[0];
  }
  #get(id) {
    return this.#one('SELECT * FROM players WHERE id = ?', id);
  }
  #set(id, changes) {
    const keys = Object.keys(changes);
    this.sql.exec(`UPDATE players SET ${keys.map((key) => `${key} = ?`).join(', ')} WHERE id = ?`, ...Object.values(changes), id);
  }

  // ---------- Who it is ----------

  create({ id, secret, name: wanted }) {
    const { name, error } = cleanName(wanted);
    if (error) return fail(error);
    this.sql.exec('INSERT INTO players (id, secret, name, coins, last) VALUES (?, ?, ?, ?, ?)', id, secret, name, COINS.start, this.now());
    return this.me(id);
  }

  rename(id, wanted) {
    const { name, error } = cleanName(wanted);
    if (error) return fail(error);
    this.#set(id, { name, last: this.now() });
    return this.me(id);
  }

  knows(id, secret) {
    const player = this.#one('SELECT id, name FROM players WHERE id = ? AND secret = ?', id, secret);
    return player ? { ...player } : null;
  }

  me(id) {
    const p = this.#get(id);
    if (!p) return null;
    const now = this.now();
    return {
      id: p.id,
      name: p.name,
      coins: p.coins,
      bank: p.bank,
      iq: p.iq,
      workIn: Math.max(0, p.worked_at + COINS.workMs - now),
      mineIn: Math.max(0, p.mined_at + COINS.mineWaitMs - now),
      today: p.today !== dayOf(now),
      mine: p.mine ? this.#field(JSON.parse(p.mine)) : null,
    };
  }

  top(id) {
    const list = (by) => this.sql.exec(`SELECT id, name, ${by} AS amount FROM players WHERE ${by} > 0 AND last > ? ORDER BY ${by} DESC, last LIMIT 50`, this.now() - 60 * DAY).toArray().map((row) => ({ ...row }));
    const me = this.#get(id);
    return {
      rich: list('coins + bank'),
      wise: list('iq'),
      rank: me && this.#one('SELECT COUNT(*) + 1 AS n FROM players WHERE coins + bank > ?', me.coins + me.bank).n,
      rankIq: me && this.#one('SELECT COUNT(*) + 1 AS n FROM players WHERE iq > ?', me.iq).n,
      players: this.#one('SELECT COUNT(*) AS n FROM players').n,
    };
  }

  // ---------- Questions ----------

  /**
   * The questions this group has seen least, in a random order: mostly general ones with one sum in five, or only one kind.
   * They count as seen from now on.
   */
  pick(ids, count, kind = 'mix') {
    const size = Math.ceil(this.questions.length / 8);
    const has = (bits, at) => (bits[at >> 3] >> (at & 7)) & 1;
    const seen = ids.map((id) => {
      const old = this.#one('SELECT seen FROM players WHERE id = ?', id)?.seen;
      const bits = new Uint8Array(size);
      if (old) bits.set(new Uint8Array(old).subarray(0, size));
      return bits;
    });
    const sums = { mix: Math.round(count / 5), know: 0, sums: count }[kind];
    const chosen = [[true, sums], [false, count - sums]].flatMap(([sum, many]) => {
      const same = this.questions.flatMap(([text], at) => (isSum(text) === sum ? [at] : []));
      const times = new Map(same.map((at) => [at, { seen: seen.reduce((all, bits) => all + has(bits, at), 0), dice: this.random() }]));
      const picked = [...same].sort((a, b) => times.get(a).seen - times.get(b).seen || times.get(a).dice - times.get(b).dice).slice(0, many);
      for (const bits of seen) {
        // Someone who has now seen all of a kind starts that kind again.
        if (same.every((at) => has(bits, at) || picked.includes(at))) for (const at of same) bits[at >> 3] &= ~(1 << (at & 7));
        for (const at of picked) bits[at >> 3] |= 1 << (at & 7);
      }
      return picked;
    });
    seen.forEach((bits, i) => this.#set(ids[i], { seen: bits.slice().buffer, last: this.now() }));
    return chosen.map((at) => ({ at, dice: this.random() })).sort((a, b) => a.dice - b.dice).map(({ at }) => this.questions[at]);
  }

  // ---------- Earning ----------

  /** Coins from games, up to a limit for each day. */
  #earn(id, coins, iq = 0) {
    const p = this.#get(id);
    if (!p) return { coins: 0, iq: 0 };
    const today = dayOf(this.now());
    const already = p.earned_day === today ? p.earned : 0;
    const given = Math.max(0, Math.min(coins, COINS.earnedADay - already));
    this.#set(id, { coins: p.coins + given, iq: p.iq + iq, earned_day: today, earned: already + given });
    return { coins: given, iq };
  }

  pay(rewards) {
    return Object.fromEntries(rewards.map(({ id, coins, iq }) => [id, this.#earn(id, coins, iq)]));
  }

  // ---------- Coins ----------

  do(id, { act, amount, side, to, at }) {
    const p = this.#get(id);
    if (!p) return fail('who');
    const acts = { work: () => this.#work(p), today: () => this.#today(p), flip: () => this.#flip(p, whole(amount), side), slots: () => this.#slots(p, whole(amount)), put: () => this.#bank(p, whole(amount), 1), take: () => this.#bank(p, whole(amount), -1), give: () => this.#give(p, to, whole(amount)), rob: () => this.#rob(p, to), mine: () => this.#mine(p), dig: () => this.#dig(p, at), stop: () => this.#stop(p) };
    if (!Object.hasOwn(acts, act)) return fail('act');
    const result = acts[act]();
    return { ...result, me: this.me(id) };
  }

  #work(p) {
    const left = p.worked_at + COINS.workMs - this.now();
    if (left > 0) return fail('work-wait', { left });
    const [least, most] = COINS.work;
    const coins = least + Math.floor(this.random() * (most - least + 1));
    this.#set(p.id, { coins: p.coins + coins, worked_at: this.now(), last: this.now() });
    return { coins, job: Math.floor(this.random() * 8) };
  }

  #today(p) {
    const today = dayOf(this.now());
    if (p.today === today) return fail('today-done');
    this.#set(p.id, { coins: p.coins + COINS.today, iq: p.iq + COINS.todayIq, today, last: this.now() });
    return { coins: COINS.today, iq: COINS.todayIq };
  }

  /** What is wrong with a bet, or nothing. */
  #bet(p, amount) {
    const [least, most] = COINS.bet;
    if (amount < least || amount > most) return fail('bet');
    if (p.coins < amount) return fail('poor');
    if (this.now() - p.bet_at < COINS.betWaitMs) return fail('slow');
    return null;
  }

  #flip(p, amount, side) {
    if (!['m', 'x'].includes(side)) return fail('side');
    const wrong = this.#bet(p, amount);
    if (wrong) return wrong;
    const landed = this.random() < 0.5 ? 'm' : 'x';
    const change = landed === side ? amount : -amount;
    this.#set(p.id, { coins: p.coins + change, bet_at: this.now(), last: this.now() });
    return { landed, change };
  }

  #slots(p, amount) {
    const wrong = this.#bet(p, amount);
    if (wrong) return wrong;
    const { reels, times } = spin(this.random);
    const change = amount * times - amount;
    this.#set(p.id, { coins: p.coins + change, bet_at: this.now(), last: this.now() });
    return { reels, times, change };
  }

  /** Coins in the bank are safe from thieves. */
  #bank(p, amount, way) {
    if (!amount) return fail('amount');
    if ((way > 0 ? p.coins : p.bank) < amount) return fail('poor');
    this.#set(p.id, { coins: p.coins - way * amount, bank: p.bank + way * amount, last: this.now() });
    return { moved: amount, way };
  }

  #give(p, to, amount) {
    const other = typeof to === 'string' && to !== p.id && this.#get(to);
    if (!other) return fail('whom');
    if (!amount) return fail('amount');
    if (p.coins < amount) return fail('poor');
    const today = dayOf(this.now());
    const given = p.given_day === today ? p.given : 0;
    if (given + amount > COINS.giveADay) return fail('give-limit', { left: COINS.giveADay - given });
    this.#set(p.id, { coins: p.coins - amount, given_day: today, given: given + amount, last: this.now() });
    this.#set(other.id, { coins: other.coins + amount });
    return { given: amount, name: other.name };
  }

  #rob(p, to) {
    const other = typeof to === 'string' && to !== p.id && this.#get(to);
    if (!other) return fail('whom');
    const now = this.now();
    const fresh = now - p.rob_at >= COINS.robMs;
    if (!fresh && p.robs >= COINS.robs) return fail('rob-wait', { left: p.rob_at + COINS.robMs - now });
    if (other.coins < COINS.robLeast) return fail('rob-poor', { name: other.name });
    const tries = { rob_at: fresh ? now : p.rob_at, robs: fresh ? 1 : p.robs + 1, last: now };
    if (this.random() < 0.5) {
      const loot = Math.floor(other.coins * COINS.robTakes);
      this.#set(other.id, { coins: other.coins - loot });
      this.#set(p.id, { coins: p.coins + loot, ...tries });
      return { change: loot, name: other.name };
    }
    const fine = Math.floor(p.coins * COINS.robCosts);
    this.#set(p.id, { coins: p.coins - fine, ...tries });
    return { change: -fine, name: other.name };
  }

  // ---------- Mines: twenty tiles, four of them bad ----------

  #field({ tiles, open, prize }) {
    return { open: open.map((at) => [at, tiles[at]]), prize };
  }

  #mine(p) {
    if (p.mine) return {};
    const left = p.mined_at + COINS.mineWaitMs - this.now();
    if (left > 0) return fail('mine-wait', { left });
    const tiles = Array.from({ length: 20 }, () => 10 + Math.floor(this.random() * 4) * 5);
    for (let bad = 0; bad < 4;) {
      const at = Math.floor(this.random() * 20);
      if (tiles[at]) { tiles[at] = 0; bad += 1; }
    }
    this.#set(p.id, { mine: JSON.stringify({ tiles, open: [], prize: 0 }), last: this.now() });
    return {};
  }

  #dig(p, at) {
    if (!p.mine) return fail('mine-none');
    const game = JSON.parse(p.mine);
    if (!Number.isInteger(at) || at < 0 || at >= 20 || game.open.includes(at)) return fail('tile');
    game.open.push(at);
    if (!game.tiles[at]) {
      this.#set(p.id, { mine: null, mined_at: this.now() });
      return { boom: at, tiles: game.tiles, lost: game.prize };
    }
    game.prize += game.tiles[at];
    if (game.open.length === 16) {
      this.#set(p.id, { mine: null, mined_at: this.now() });
      return { won: this.#earn(p.id, game.prize).coins, tiles: game.tiles };
    }
    this.#set(p.id, { mine: JSON.stringify(game) });
    return { safe: game.tiles[at] };
  }

  #stop(p) {
    if (!p.mine) return fail('mine-none');
    const game = JSON.parse(p.mine);
    if (!game.prize) return fail('mine-empty');
    this.#set(p.id, { mine: null, mined_at: this.now() });
    return { won: this.#earn(p.id, game.prize).coins, tiles: game.tiles };
  }
}
