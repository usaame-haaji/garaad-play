/** All players, their Coins and what they have already been asked. `sql` is the database of the Bank. */
import { COINS, cleanName, spin, towerPrize } from './rules.js';
import { makeSum } from './sums.js';

const DAY = 86_400_000;
const MOGADISHU = 3 * 3_600_000;
const dayOf = (now) => Math.floor((now + MOGADISHU) / DAY);
const fail = (error, more) => ({ error, ...more });
const whole = (value) => (Number.isSafeInteger(value) && value > 0 ? value : 0);

export class Ledger {
  constructor(sql, { questions, random = Math.random, now = Date.now, since = 0 }) {
    Object.assign(this, { sql, questions, random, now, since });
    sql.exec(`CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY, secret TEXT NOT NULL, name TEXT NOT NULL,
      coins INTEGER NOT NULL, bank INTEGER NOT NULL DEFAULT 0, iq INTEGER NOT NULL DEFAULT 0,
      worked_at INTEGER NOT NULL DEFAULT 0, today INTEGER NOT NULL DEFAULT 0, bet_at INTEGER NOT NULL DEFAULT 0,
      rob_at INTEGER NOT NULL DEFAULT 0, robs INTEGER NOT NULL DEFAULT 0,
      earned_day INTEGER NOT NULL DEFAULT 0, earned INTEGER NOT NULL DEFAULT 0,
      given_day INTEGER NOT NULL DEFAULT 0, given INTEGER NOT NULL DEFAULT 0,
      mined_at INTEGER NOT NULL DEFAULT 0, mine TEXT, seen BLOB, last INTEGER NOT NULL)`);
    // Columns that came later.
    const has = new Set(sql.exec('SELECT name FROM pragma_table_info(\'players\')').toArray().map(({ name }) => name));
    for (const [name, kind] of [['games', 'INTEGER NOT NULL DEFAULT 0'], ['wins', 'INTEGER NOT NULL DEFAULT 0'], ['tower', 'TEXT']]) if (!has.has(name)) sql.exec(`ALTER TABLE players ADD COLUMN ${name} ${kind}`);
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

  /** Two players cannot have the same name, or nobody knows who is on the list. */
  #free(name, id = '') {
    return !this.#one('SELECT id FROM players WHERE name = ? COLLATE NOCASE AND id <> ? AND last > ?', name, id, Math.max(this.since, this.now() - 90 * DAY));
  }

  create({ id, secret, name: wanted }) {
    const { name, error } = cleanName(wanted);
    if (error) return fail(error);
    if (!this.#free(name)) return fail('name-taken');
    this.sql.exec('INSERT INTO players (id, secret, name, coins, last) VALUES (?, ?, ?, ?, ?)', id, secret, name, COINS.start, this.now());
    return this.me(id);
  }

  rename(id, wanted) {
    const { name, error } = cleanName(wanted);
    if (error) return fail(error);
    if (!this.#free(name, id)) return fail('name-taken');
    this.#set(id, { name, last: this.now() });
    return this.me(id);
  }

  /** Logging out of a guest name: everything about this player is deleted. */
  forget(id) {
    this.sql.exec('DELETE FROM players WHERE id = ?', id);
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
      games: p.games,
      wins: p.wins,
      workIn: Math.max(0, p.worked_at + COINS.workMs - now),
      mineIn: Math.max(0, p.mined_at + COINS.mineWaitMs - now),
      today: p.today !== dayOf(now),
      mine: p.mine ? this.#field(JSON.parse(p.mine)) : null,
      tower: p.tower ? this.#floors(JSON.parse(p.tower)) : null,
    };
  }

  /** Three lists, and one table with everything. */
  top(id) {
    const list = (by) => this.sql.exec(`SELECT id, name, games, iq, coins + bank AS coins FROM players WHERE ${by} > 0 AND last > ? ORDER BY ${by} DESC, last LIMIT 50`, Math.max(this.since, this.now() - 60 * DAY)).toArray().map((row) => ({ ...row }));
    const me = this.#get(id);
    const rank = (by, mine) => this.#one(`SELECT COUNT(*) + 1 AS n FROM players WHERE ${by} > ? AND last > ?`, mine, this.since).n;
    return {
      coins: list('coins + bank'), iq: list('iq'), games: list('games'),
      rank: me && { coins: rank('coins + bank', me.coins + me.bank), iq: rank('iq', me.iq), games: rank('games', me.games) },
    };
  }

  // ---------- Questions ----------

  /**
   * The questions this group has seen least, in a random order. In a mixed game one in five is a sum.
   * They count as seen from now on.
   */
  pick(ids, { count, topic = 'all' }) {
    const sums = topic === 'sums' ? count : topic === 'all' ? Math.round(count / 5) : 0;
    const size = Math.ceil(this.questions.length / 8);
    const has = (bits, at) => (bits[at >> 3] >> (at & 7)) & 1;
    const seen = ids.map((id) => {
      const old = this.#one('SELECT seen FROM players WHERE id = ?', id)?.seen;
      const bits = new Uint8Array(size);
      if (old) bits.set(new Uint8Array(old).subarray(0, size));
      return bits;
    });
    const same = this.questions.flatMap(([kind], at) => (topic === 'all' || kind === topic ? [at] : []));
    const rows = same.map((at) => ({ at, times: seen.reduce((all, bits) => all + has(bits, at), 0), dice: this.random() }));
    const chosen = rows.sort((a, b) => a.times - b.times || a.dice - b.dice).slice(0, count - sums).map(({ at }) => at);
    seen.forEach((bits, i) => {
      // Someone who has now seen all of them starts again.
      if (same.every((at) => has(bits, at) || chosen.includes(at))) for (const at of same) bits[at >> 3] &= ~(1 << (at & 7));
      for (const at of chosen) bits[at >> 3] |= 1 << (at & 7);
      this.#set(ids[i], { seen: bits.slice().buffer, last: this.now() });
    });
    const questions = chosen.map((at) => { const [, en, so, enOptions, soOptions = enOptions] = this.questions[at]; return { en: { text: en, options: enOptions }, so: { text: so, options: soOptions } }; });
    for (let i = 0; i < sums; i += 1) questions.push(makeSum(this.random));
    return questions.map((question) => ({ question, dice: this.random() })).sort((a, b) => a.dice - b.dice).map(({ question }) => question);
  }

  // ---------- Earning ----------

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
    return Object.fromEntries(rewards.map(({ id, coins, iq, win, played = true }) => {
      this.sql.exec('UPDATE players SET games = games + ?, wins = wins + ?, last = ? WHERE id = ?', played ? 1 : 0, win ? 1 : 0, this.now(), id);
      return [id, this.#earn(id, coins, iq)];
    }));
  }

  // ---------- Coins ----------

  do(id, { act, amount, side, to, at }) {
    const p = this.#get(id);
    if (!p) return fail('who');
    const acts = { work: () => this.#work(p), today: () => this.#today(p), flip: () => this.#flip(p, whole(amount), side), slots: () => this.#slots(p, whole(amount)), put: () => this.#bank(p, whole(amount), 1), take: () => this.#bank(p, whole(amount), -1), give: () => this.#give(p, to, whole(amount)), rob: () => this.#rob(p, to), mine: () => this.#mine(p), dig: () => this.#dig(p, at), stop: () => this.#stop(p), tower: () => this.#tower(p, whole(amount)), step: () => this.#step(p, at), leave: () => this.#leave(p) };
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

  // ---------- The tower: on each floor one of four tiles breaks ----------

  #floors({ bet, bad, steps }) {
    return { bet, steps, bad: bad.slice(0, steps.length), prize: towerPrize(bet, steps.length), next: towerPrize(bet, steps.length + 1) };
  }

  #tower(p, amount) {
    if (p.tower) return {};
    const wrong = this.#bet(p, amount);
    if (wrong) return wrong;
    const bad = Array.from({ length: COINS.towerRows }, () => Math.floor(this.random() * 4));
    this.#set(p.id, { coins: p.coins - amount, tower: JSON.stringify({ bet: amount, bad, steps: [] }), bet_at: this.now(), last: this.now() });
    return {};
  }

  #step(p, at) {
    if (!p.tower) return fail('tower-none');
    const game = JSON.parse(p.tower);
    if (![0, 1, 2, 3].includes(at)) return fail('tile');
    const row = game.steps.length;
    game.steps.push(at);
    if (game.bad[row] === at) {
      this.#set(p.id, { tower: null });
      return { fell: row, steps: game.steps, bad: game.bad, lost: game.bet };
    }
    if (game.steps.length === COINS.towerRows) return this.#down(p, game);
    this.#set(p.id, { tower: JSON.stringify(game) });
    return { up: row + 1 };
  }

  #leave(p) {
    if (!p.tower) return fail('tower-none');
    const game = JSON.parse(p.tower);
    return game.steps.length ? this.#down(p, game) : fail('tower-first');
  }

  #down(p, game) {
    const won = towerPrize(game.bet, game.steps.length);
    this.#set(p.id, { coins: p.coins + won, tower: null });
    return { won, steps: game.steps, bad: game.bad, change: won - game.bet };
  }
}
