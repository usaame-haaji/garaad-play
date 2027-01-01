import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Ledger } from '../src/ledger.js';
import { COINS, cleanName, cleanText, reward, spin, towerPrize } from '../src/rules.js';
import { makeSum } from '../src/sums.js';
import questions from '../data/questions.js';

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

test('every question has four different answers in both languages', () => {
  for (const [topic, en, so, enOptions, soOptions = enOptions] of questions) {
    assert.ok(['somalia', 'world', 'science', 'sport', 'faith', 'tech'].includes(topic));
    assert.ok(en.length > 6 && so.length > 6);
    assert.equal(new Set(enOptions).size, 4, en);
    assert.equal(new Set(soOptions).size, 4, so);
  }
  for (let i = 0; i < 400; i += 1) { const { en } = makeSum(); assert.equal(new Set(en.options).size, 4, en.text); assert.ok(Number.isInteger(Number(en.options[0])), en.text); }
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

test('a group is not asked the same question again, and one in five is a sum', () => {
  const { ledger } = setup();
  const texts = new Set(questions.map(([, en]) => en));
  const seen = new Set();
  for (let game = 0; game < 20; game += 1) {
    const asked = ledger.pick(['ayaan', 'cali'], { count: 10, topic: 'all' }).map(({ en }) => en.text);
    const known = asked.filter((text) => texts.has(text));
    assert.equal(known.length, 8);
    for (const text of known) { assert.ok(!seen.has(text), text); seen.add(text); }
  }
  for (let game = 0; game < 30; game += 1) assert.equal(new Set(ledger.pick(['ayaan'], { count: 15, topic: 'faith' }).map(({ en }) => en.text)).size, 15);
  assert.equal(ledger.pick(['ayaan'], { count: 5, topic: 'sums' }).length, 5);
});

test('a name belongs to one player, and logging out deletes everything', () => {
  const { ledger } = setup();
  assert.equal(ledger.create({ id: 'x', secret: 's', name: 'AYAAN' }).error, 'name-taken');
  assert.equal(ledger.rename('cali', 'Ayaan').error, 'name-taken');
  assert.equal(ledger.rename('ayaan', 'Ayaan').name, 'Ayaan');
  ledger.forget('ayaan');
  assert.equal(ledger.me('ayaan'), null);
  assert.equal(ledger.knows('ayaan', 's'), null);
  assert.equal(ledger.create({ id: 'x', secret: 's', name: 'Ayaan' }).coins, COINS.start);
});

test('the tower: pay, climb, leave or fall', () => {
  const { ledger, clock, dice } = setup();
  dice.random = () => 0; // the first tile of every floor breaks
  assert.deepEqual(ledger.do('ayaan', { act: 'tower', amount: 100 }).me.tower, { bet: 100, steps: [], bad: [], prize: 100, next: 128 });
  assert.equal(ledger.do('ayaan', { act: 'leave' }).error, 'tower-first');
  ledger.do('ayaan', { act: 'step', at: 2 });
  const up = ledger.do('ayaan', { act: 'step', at: 3 });
  assert.equal(up.up, 2);
  assert.deepEqual(up.me.tower.bad, [0, 0], 'floors above stay secret');
  assert.equal(ledger.do('ayaan', { act: 'leave' }).won, towerPrize(100, 2));
  assert.equal(ledger.me('ayaan').coins, 500 - 100 + 163);
  clock.now += 5000;
  ledger.do('ayaan', { act: 'tower', amount: 100 });
  assert.equal(ledger.do('ayaan', { act: 'step', at: 0 }).lost, 100);
  assert.equal(ledger.me('ayaan').tower, null);
});

test('the lists: Coins, IQ and games, with everything about each player', () => {
  const { ledger } = setup();
  ledger.pay([{ id: 'ayaan', coins: 100, iq: 3, win: true }, { id: 'cali', coins: 20, iq: 9 }, { id: 'cali', coins: 0, iq: 0, played: false }]);
  const top = ledger.top('cali');
  assert.deepEqual([top.coins[0].name, top.iq[0].name, top.games.length], ['ayaan', 'cali', 2]);
  assert.deepEqual(Object.keys(top.coins[0]).sort(), ['coins', 'games', 'id', 'iq', 'name']);
  assert.deepEqual(top.rank, { coins: 2, iq: 1, games: 1 });
  assert.equal(ledger.me('cali').games, 1);
});

test('what people write: no insults, but English and fruit are fine', () => {
  assert.equal(cleanText('  it was   a grape\n yes '), 'it was a grape yes');
  assert.equal(cleanText('you fucking wolf'), 'you *** wolf');
  assert.equal(cleanText('x'.repeat(500)).length, 120);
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


test('players of the old address are not listed and do not keep their names', () => {
  const { ledger, clock } = setup();
  ledger.since = clock.now + 1;
  clock.now += 10;
  assert.equal(ledger.top('ayaan').coins.length, 0);
  assert.equal(ledger.create({ id: 'x', secret: 's', name: 'Ayaan' }).name, 'Ayaan');
  assert.deepEqual(ledger.top('x').rank, { coins: 1, iq: 1, games: 1 });
});
