import test from 'node:test';
import assert from 'node:assert/strict';
import { Table } from '../src/table.js';
import { BOTS } from '../src/bots.js';
import { GAMES } from '../public/js/games.js';
import { makeSum } from '../src/sums.js';

const dice = (seed) => () => { seed = (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296; return seed / 4_294_967_296; };
function begin(game, people, bots, seed) {
  const t = Table.create({ code: '12345', hostId: 'p0', game, now: 0 }, dice(seed));
  for (let i = 0; i < people; i += 1) t.join({ id: `p${i}`, name: `P${i}` }, 0);
  t.addBots('p0', bots);
  const { needs } = t;
  t.start(0, { questions: needs ? Array.from({ length: needs.count }, () => makeSum(t.random)) : [] });
  return t;
}
/** Lets the clock run. The people do nothing unless `move` does. */
function run(t, move = () => {}) {
  let now = 0;
  for (let i = 0; i < 4000 && t.state.phase !== 'end'; i += 1) { t.plan(now); now = Math.max(now, t.alarm); assert.ok(Number.isFinite(now)); t.tick(now); move(now); }
  return now;
}

for (const game of BOTS.games) {
  test(`${game}: one person against the computer, to the end`, () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const t = begin(game, 1, GAMES[game].bots, seed);
      run(t);
      assert.equal(t.state.phase, 'end', `seed ${seed} stopped at ${t.state.stage}`);
      assert.ok(t.ranking().some(({ bot, score }) => bot && score > 0), 'the computer gets points');
    }
  });
}

test('people and the computer at one table, and the host decides', () => {
  const t = begin('hunt', 2, 2, 9);
  assert.equal(t.here.length, 4);
  assert.equal(t.people.length, 2);
  assert.equal(t.addBots('p0'), false, 'not during a game');
  run(t);
  t.again('p0');
  assert.equal(t.addBots('p1'), false, 'only the host');
  assert.ok(t.kick('p0', 'bot1', 0));
  assert.ok(t.addBots('p0'));
  assert.ok(t.choose('p0', { game: 'dare' }));
  assert.equal(t.here.length, 2, 'the computer cannot play this one');
  assert.equal(t.addBots('p0'), false);
});

test('a table with only the computer is an empty table', () => {
  const t = begin('bluff', 1, 3, 2);
  t.tick(t.alarm);
  t.leave('p0', 5000);
  t.plan(5000);
  assert.deepEqual(t.state.plans, {});
  assert.equal(t.state.emptySince, 5000);
  assert.equal(t.tick(5000 + 31 * 60_000), 'over');
});

test('at night the computer speaks by day, listens, and waits for the people', () => {
  let spoke = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const t = begin('werewolf', 1, 6, seed);
    run(t, () => {
      if (t.state.stage === 'talk' && t.g.alive.includes('p0')) assert.ok(!Object.keys(t.g.enough).length, 'nobody hurries the person');
      spoke += t.state.chat.length;
    });
    assert.ok(['evil', 'good'].includes(t.g.won));
  }
  assert.ok(spoke > 0);
});
