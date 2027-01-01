import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { Ledger } from '../src/ledger.js';
import { isSum, COINS, cleanName, reward, spin } from '../src/rules.js';

const questions = JSON.parse(readFileSync(new URL('../data/questions.json', import.meta.url), 'utf8'));

function setup(random = Math.random) {
  const db = new DatabaseSync(':memory:');
  const clock = { now: Date.UTC(2027, 0, 1, 9) };
  const dice = { random };
  const sql = { exec: (query, ...values) => {
    const ready = db.prepare(query);
    const rows = ready.all(...values.map((value) => (value instanceof ArrayBuffer ? new Uint8Array(value) : value)));
    return { toArray: () => rows };
  } };
  const ledger = new Ledger(sql, { questions, random: () => dice.random(), now: () => clock.now });
  for (const id of ['ayaan', 'cali']) ledger.create({ id, secret: 's', name: id });
  return { ledger, clock, dice };
}

test('every question has one right answer', () => {
  for (const [text, options, right] of questions) {
    assert.ok(text.length > 4);
    if (typeof options === 'boolean') continue;
    assert.equal(new Set(options).size, 4, text);
    assert.ok(right >= 0 && right < 4, text);
  }
  assert.ok(questions.length > 1000);
});

test('names: short, clean and safe to show', () => {
  assert.equal(cleanName('  Xasan   <b>Cali</b> ').name, 'Xasan bCalib');
  assert.equal(cleanName('a').error, 'name-short');
  assert.equal(cleanName('🔥🔥').error, 'name-short');
  assert.equal(cleanName('F.u.c.k').error, 'name-bad');
  assert.equal(cleanName('Warsame').name, 'Warsame');
});

test('a player is known only with the secret', () => {
  const { ledger } = setup();
  assert.equal(ledger.knows('ayaan', 'x'), null);
  assert.equal(ledger.knows('ayaan', 's').name, 'ayaan');
});

test('work and the daily gift wait', () => {
  const { ledger, clock } = setup();
  const { coins } = ledger.do('ayaan', { act: 'work' });
  assert.ok(coins >= 100 && coins <= 200);
  assert.equal(ledger.do('ayaan', { act: 'work' }).error, 'work-wait');
  assert.equal(ledger.do('ayaan', { act: 'today' }).coins, COINS.today);
  assert.equal(ledger.do('ayaan', { act: 'today' }).error, 'today-done');
  clock.now += 24 * 3_600_000;
  assert.equal(ledger.do('ayaan', { act: 'today' }).error, undefined);
});

test('a bet can never take more than there is', () => {
  const { ledger, clock, dice } = setup();
  dice.random = () => 0.9;
  assert.equal(ledger.do('ayaan', { act: 'flip', amount: 501, side: 'm' }).error, 'poor');
  for (const amount of [5, -50, 1.5, '50', NaN, 1e9]) assert.equal(ledger.do('ayaan', { act: 'flip', amount, side: 'm' }).error, 'bet');
  assert.equal(ledger.do('ayaan', { act: 'flip', amount: 500, side: 'm' }).me.coins, 0);
  clock.now += 2000;
  dice.random = () => 0.1;
  assert.equal(ledger.do('cali', { act: 'flip', amount: 500, side: 'm' }).me.coins, 1000);
  assert.equal(ledger.do('cali', { act: 'flip', amount: 500, side: 'm' }).error, 'slow');
});

test('slots pay what the page says', () => {
  assert.deepEqual([0.5, 0.8, 0.97, 0.995].map((roll) => spin(() => roll).times), [0, 2, 5, 10]);
  for (let i = 0; i < 3000; i += 1) {
    const { reels, times } = spin();
    assert.equal(new Set(reels).size === 1, times > 0);
  }
});

test('thieves cannot reach the bank, and a failed one pays', () => {
  const { ledger, clock, dice } = setup();
  ledger.do('cali', { act: 'put', amount: 400 });
  assert.equal(ledger.do('ayaan', { act: 'rob', to: 'cali' }).error, 'rob-poor');
  for (let day = 0; day < 4; day += 1) { ledger.do('cali', { act: 'today' }); clock.now += 86_400_000; }
  assert.equal(ledger.me('cali').coins, 1100);
  dice.random = () => 0.1;
  assert.equal(ledger.do('ayaan', { act: 'rob', to: 'cali' }).change, 275);
  assert.equal(ledger.do('ayaan', { act: 'rob', to: 'ayaan' }).error, 'whom');
  assert.equal(ledger.me('cali').bank, 400);
});

test('gifts stop at the daily limit', () => {
  const { ledger } = setup();
  assert.equal(ledger.do('ayaan', { act: 'give', to: 'cali', amount: 200 }).name, 'cali');
  assert.deepEqual([ledger.me('ayaan').coins, ledger.me('cali').coins], [300, 700]);
  assert.equal(ledger.do('ayaan', { act: 'give', to: 'nobody', amount: 1 }).error, 'whom');
});

test('coins from games have a limit for each day', () => {
  const { ledger } = setup();
  assert.deepEqual(reward(400), { coins: 800, iq: 16 });
  assert.deepEqual(reward(44, { winner: true }), { coins: 188, iq: 1 });
  assert.equal(reward(0, { winner: true }).coins, 0);
  for (let i = 0; i < 6; i += 1) ledger.pay([{ id: 'ayaan', coins: 800, iq: 16 }]);
  assert.equal(ledger.me('ayaan').coins, COINS.start + COINS.earnedADay);
  assert.equal(ledger.me('ayaan').iq, 96);
});

test('a game has one sum in five, and a group is not asked the same question again', () => {
  const { ledger } = setup();
  const seen = new Set();
  for (let game = 0; game < 10; game += 1) {
    const questions = ledger.pick(['ayaan', 'cali'], 10);
    assert.equal(questions.filter(([text]) => isSum(text)).length, 2);
    for (const [text] of questions) { assert.ok(!seen.has(text), text); seen.add(text); }
  }
  assert.ok(ledger.pick(['ayaan'], 10, 'know').every(([text]) => !isSum(text)));
  assert.ok(ledger.pick(['ayaan'], 10, 'sums').every(([text]) => isSum(text)));
  // All general questions are used up after a while. Then they start again.
  for (let game = 0; game < 30; game += 1) assert.equal(new Set(ledger.pick(['ayaan', 'cali'], 25).map(([text]) => text)).size, 25);
});

test('mines: dig, stop and be paid once', () => {
  const { ledger } = setup();
  ledger.do('ayaan', { act: 'mine' });
  assert.equal(ledger.do('ayaan', { act: 'stop' }).error, 'mine-empty');
  let result;
  for (let at = 0; at < 20; at += 1) { result = ledger.do('ayaan', { act: 'dig', at }); if (result.tiles) break; }
  assert.ok(result.boom !== undefined || result.won);
  assert.equal(result.me.mine, null);
  assert.equal(ledger.do('ayaan', { act: 'mine' }).error, 'mine-wait');
});

test('the top list shows names and amounts only', () => {
  const { ledger } = setup();
  assert.deepEqual(Object.keys(ledger.top('ayaan').rich[0]).sort(), ['amount', 'id', 'name']);
});
