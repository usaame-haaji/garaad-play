import test from 'node:test';
import assert from 'node:assert/strict';
import { Table } from '../src/table.js';
import { ROOM, TIRO, speedPoints } from '../src/rules.js';

const Q = [['Labo iyo labo?', ['3', '4', '5', '6'], 1], ['Qorraxdu way kulushahay', true]];
const first = () => 0.999999; // keeps the order of the answers
const table = (game = 'quiz', names = ['a', 'b', 'c']) => {
  const t = Table.create({ code: '12345', hostId: 'a', game, now: 0 });
  for (const id of names) t.join({ id, name: id.toUpperCase() }, 0);
  return t;
};
const begin = (t, options) => { t.start(0, { questions: Q, random: first, ...options }); t.tick(3000); };

test('faster answers are worth more, and a wrong one nothing', () => {
  assert.deepEqual([speedPoints(0), speedPoints(5000), speedPoints(18_000), speedPoints(99_999)], [40, 40, 5, 5]);
  const t = table();
  begin(t);
  assert.ok(t.answer('a', 1, 4000));
  assert.ok(t.answer('b', 1, 3000 + 11_500));
  assert.equal(t.answer('b', 0, 15_000), false, 'nobody answers twice');
  t.answer('c', 0, 15_000);
  assert.equal(t.state.phase, 'show', 'everyone has answered');
  assert.deepEqual(t.ranking().map(({ id, score }) => [id, score]), [['a', 40], ['b', 23], ['c', 0]]);
});

test('the right answer is hidden until the time is over', () => {
  const t = table();
  begin(t);
  const view = t.view('a', 3000);
  assert.equal(view.right, undefined);
  assert.doesNotMatch(JSON.stringify(view), /"right"/);
  t.tick(21_000);
  assert.equal(t.view('a', 21_000).right, 1);
});

test('the game walks through its questions by itself and ends', () => {
  const t = table();
  begin(t);
  let now = 3000;
  const phases = [];
  while (t.state.phase !== 'end') { now = t.alarm; t.tick(now); phases.push(t.state.phase); }
  assert.deepEqual(phases, ['show', 'play', 'show', 'end']);
  assert.equal(t.state.endsAt, 0);
});

test('someone whose phone drops comes back to the same points', () => {
  const t = table();
  begin(t);
  t.answer('b', 1, 4000);
  t.leave('b', 4500);
  t.answer('a', 1, 5000);
  t.answer('c', 1, 5000);
  assert.equal(t.state.phase, 'show', 'nobody waits for a closed phone');
  t.join({ id: 'b', name: 'B' }, 6000);
  assert.equal(t.view('b', 6000).players.find(({ id }) => id === 'b').score, 40);
});

test('only the host starts, kicks and chooses, and a kicked player stays out', () => {
  const t = table();
  assert.equal(t.canStart('b'), false);
  assert.equal(t.choose('b', { game: 'tiro' }), false);
  assert.equal(t.kick('b', 'c', 0), false);
  assert.ok(t.kick('a', 'c', 0));
  assert.equal(t.refuse('c'), 'kicked');
});

test('another player becomes host when the host is away', () => {
  const t = table();
  t.leave('a', 1000);
  t.tick(1000 + ROOM.hostAwayMs - 1);
  assert.equal(t.state.hostId, 'a');
  t.tick(1000 + ROOM.hostAwayMs);
  assert.equal(t.state.hostId, 'b');
});

test('an empty room is closed', () => {
  const t = table('quiz', ['a']);
  t.leave('a', 1000);
  assert.equal(t.alarm, 1000 + ROOM.emptyMs);
  assert.equal(t.tick(t.alarm), 'over');
});

test('tiro qabso: each guess makes the range smaller and the finder wins', () => {
  const t = table('tiro');
  begin(t, { random: () => (100 - TIRO.from) / 252 + 1e-9 });
  assert.equal(t.state.secrets[0], 100);
  assert.equal(t.guess('a', 50, 3000).hint, 'up');
  assert.equal(t.guess('b', 120, 3100).hint, 'down');
  assert.equal(t.guess('a', 60, 3200).error, 'wait');
  assert.equal(t.guess('c', 50, 3300).error, 'outside');
  assert.deepEqual([t.view('c', 3300).low, t.view('c', 3300).high], [50, 120]);
  assert.doesNotMatch(JSON.stringify(t.view('c', 3300)), /secret/);
  assert.equal(t.guess('c', 100, 3400).hint, 'found');
  assert.equal(t.state.phase, 'show');
  assert.deepEqual(t.ranking().map(({ id, score }) => [id, score]), [['c', 40], ['a', 2], ['b', 2]]);
});

test('a table survives being saved', () => {
  const t = table();
  begin(t);
  const again = new Table(JSON.parse(JSON.stringify(t.state)));
  assert.ok(again.answer('a', 1, 4000));
});

test('the host lets people in one by one, or shuts the door', () => {
  const t = table('quiz', ['a']);
  assert.ok(t.choose('a', { door: 'ask' }));
  assert.equal(t.choose('b', { door: 'open' }), false);
  assert.ok(t.mustWait('b'));
  t.wait({ id: 'b', name: 'B' });
  t.wait({ id: 'c', name: 'C' });
  assert.deepEqual(t.view('a', 0).waiting.map(({ id }) => id), ['b', 'c']);
  assert.equal(t.answerDoor('b', 'b', true), null, 'nobody lets themselves in');
  t.join(t.answerDoor('a', 'b', true), 0);
  assert.deepEqual(t.view('b', 0).waiting, [], 'only the host sees the door');
  t.answerDoor('a', 'c', false);
  assert.equal(t.refuse('c'), 'kicked');
  t.choose('a', { door: 'shut' });
  t.leave('b', 1);
  assert.equal(t.refuse('b'), null, 'who was inside comes back');
  assert.equal(t.refuse('d'), 'shut');
});

test('the host chooses the time and can end the game early', () => {
  const t = table();
  t.choose('a', { seconds: 30, kind: 'sums', count: 15 });
  t.choose('a', { seconds: 999, kind: 'x', count: 7 });
  assert.deepEqual([t.state.seconds, t.state.kind, t.state.count, t.state.game], [30, 'sums', 15, 'quiz']);
  begin(t);
  assert.equal(t.view('a', 3000).left, 30_000);
  assert.equal(t.choose('a', { count: 5 }), false, 'not while playing');
  t.answer('a', 1, 4000);
  assert.equal(t.stop('b', 5000), false);
  assert.ok(t.stop('a', 5000));
  assert.equal(t.state.phase, 'end');
  assert.equal(t.alarm, Infinity);
});
