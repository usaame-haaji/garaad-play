import test from 'node:test';
import assert from 'node:assert/strict';
import { Table } from '../src/table.js';
import { GAMES } from '../src/games/index.js';
import { speedPoints } from '../src/games/quiz.js';
import { evilOf } from '../src/games/night.js';
import { howMany } from '../src/games/imposter.js';
import { chosen } from '../src/games/vote.js';
import { makeSum } from '../src/sums.js';
import { ROOM } from '../src/rules.js';

/** Dice that fall the same way in every run. */
const dice = (seed) => () => { seed = (seed * 1_664_525 + 1_013_904_223) % 4_294_967_296; return seed / 4_294_967_296; };
const names = (n) => Array.from({ length: n }, (_, i) => `p${i}`);

function table(game, n, { seed = 1, set, door } = {}) {
  const t = Table.create({ code: '12345', hostId: 'p0', game, set, door, now: 0 }, dice(seed));
  for (const id of names(n)) t.join({ id, name: id.toUpperCase() }, 0);
  return t;
}
function begin(t) {
  const { needs } = t;
  t.start(0, { questions: needs ? Array.from({ length: needs.count }, () => makeSum(t.random)) : [] });
  t.tick(t.alarm);
  return t;
}

/** What a player could do now, seen only from what this player is shown. */
function move(view, random) {
  const { g, stage, game, me } = view;
  const one = (list) => list[Math.floor(random() * list.length)];
  const others = (g.alive ?? []).filter((id) => id !== me);
  if (['quiz', 'solo', 'duel', 'teams', 'cup'].includes(game)) return stage === 'ask' && g.plays && { choice: Math.floor(random() * 4) };
  if (game === 'imposter') {
    if (stage === 'guess') return g.guesser === me && { at: Math.floor(random() * 6) };
    if (!g.alive.includes(me)) return null;
    return { card: { do: 'seen' }, clue: { do: 'clue', text: `clue ${Math.floor(random() * 99)}` }, talk: { do: 'enough' }, vote: { do: 'vote', id: random() < 0.15 ? 'skip' : one(others) } }[stage];
  }
  if (['werewolf', 'mafia'].includes(game)) {
    if (!g.alive.includes(me)) return null;
    const prey = others.filter((id) => !(g.evil && g.known[id]));
    return { card: { do: 'seen' }, night: g.awake && { do: 'pick', id: one(prey) }, talk: { do: 'enough' }, vote: { do: 'vote', id: one(others) } }[stage];
  }
  if (game === 'lies') return { write: { do: 'write', lines: ['one true', 'two true', 'three lie'], lie: 2 }, vote: g.by !== me && { do: 'vote', at: Math.floor(random() * 3) } }[stage];
  if (game === 'dare') return stage === 'choose' ? g.who === me && { kind: one(['truth', 'dare']) } : stage === 'play' && g.who !== me && { yes: random() < 0.7 };
  if (game === 'hunt') { const [low, high] = g.target ? g.range[g.target] : [1, 100]; return (stage === 'hide' || g.turn === me) && { value: low + Math.floor(random() * (high - low + 1)) }; }
  if (game === 'bluff') {
    if (stage === 'turn') return g.turn === me && { cards: g.hand.slice(0, 1 + Math.floor(random() * 2)).map(({ r, s }) => r + s) };
    return stage === 'call' && g.last.by !== me && { do: random() < 0.25 ? 'call' : 'pass' };
  }
  return null;
}

function play(t, { lazy = 0.1, watch = () => {} } = {}) {
  const random = dice(99);
  let now = t.state.startedAt;
  for (let step = 0; step < 6000 && t.state.phase !== 'end'; step += 1) {
    let moved = false;
    for (const id of t.mix(t.seats)) {
      if (t.state.phase === 'end' || !t.on(id) || random() < lazy) continue;
      const wish = move(t.view(id, now), random);
      if (wish && t.act(id, wish, (now += 50))) { moved = true; watch(t); }
    }
    if (t.state.phase !== 'end' && (!moved || random() < 0.2)) { now = Math.max(now, t.alarm); t.tick(now); watch(t); }
  }
  return now;
}

for (const game of Object.keys(GAMES)) {
  test(`${game}: many groups play to the end`, () => {
    const { min, max } = GAMES[game];
    for (const n of new Set([min, Math.min(max, min + 1), Math.min(max, 7), Math.min(max, 20)])) {
      for (const seed of [1, 2, 3]) {
        const t = begin(table(game, n, { seed }));
        play(t, { lazy: seed === 3 ? 0.7 : 0.1 });
        assert.equal(t.state.phase, 'end', `${n} players, seed ${seed}, stopped at ${t.state.stage}`);
        assert.equal(t.alarm, Infinity);
        for (const id of t.seats) JSON.stringify(t.view(id, 0));
        assert.ok(t.ranking()[0].score > 0 || seed === 3, 'somebody gets points');
        assert.ok(t.again('p0'));
        assert.deepEqual(t.state.g, {});
      }
    }
  });
  test(`${game}: people leave, are removed and come back`, () => {
    const t = begin(table(game, Math.min(GAMES[game].max, Math.max(GAMES[game].min, 7))));
    const random = dice(5);
    play(t, { watch: () => {
      const id = `p${1 + Math.floor(random() * 6)}`;
      const roll = random();
      if (roll < 0.06 && t.players[id]) t.leave(id, t.state.startedAt);
      else if (roll < 0.1 && t.players[id] && t.seats.length > 1) t.kick('p0', id, t.state.startedAt);
      else if (roll < 0.3 && !t.refuse(id)) t.join({ id, name: id }, t.state.startedAt);
      for (const who of [...Object.keys(t.players), 'stranger']) t.view(who, 0);
    } });
    assert.equal(t.state.phase, 'end');
  });
}

test('the evil ones know each other, and nobody else is told anything', () => {
  for (const game of ['werewolf', 'mafia']) {
    const t = begin(table(game, 13));
    const { role } = t.g;
    const bad = t.seats.filter((id) => ['wolf', 'mafia', 'boss'].includes(role[id]));
    assert.equal(bad.length, evilOf(13));
    for (const id of t.seats) {
      const { g } = t.view(id, 0);
      assert.equal(g.role, role[id]);
      assert.deepEqual(Object.keys(g.known).sort(), bad.includes(id) ? [...bad].sort() : []);
    }
    for (const id of t.seats) t.act(id, { do: 'seen' }, 10);
    assert.equal(t.state.stage, 'night');
    const victim = t.seats.find((id) => !bad.includes(id));
    t.act(bad[0], { do: 'pick', id: victim }, 20);
    assert.equal(t.act(bad[0], { do: 'pick', id: bad[1] }, 20), false);
    assert.deepEqual(t.view(bad[1], 30).g.picks, { [bad[0]]: victim });
    assert.equal(t.view(victim, 30).g.picks, undefined);
    assert.deepEqual(t.view(victim, 30).g.done, [], 'nobody learns who is awake');
    assert.ok(t.say(bad[0], 'him', 5000));
    assert.equal(t.view(bad[1], 5000).chat.length, 1);
    assert.equal(t.view(victim, 5000).chat.length, 0);
    assert.equal(t.say(victim, 'hello', 5000), false, 'the village sleeps');
  }
});

test('the knight saves, the seer sees, and the king counts twice', () => {
  const t = begin(table('werewolf', 6));
  const who = Object.fromEntries(Object.entries(t.g.role).map(([id, role]) => [role, id]));
  for (const id of t.seats) t.act(id, { do: 'seen' }, 10);
  t.act(who.wolf, { do: 'pick', id: who.king }, 20);
  t.act(who.seer, { do: 'pick', id: who.wolf }, 20);
  assert.deepEqual(t.view(who.seer, 20).g.looks, [{ id: who.wolf, evil: true }]);
  t.act(who.knight, { do: 'pick', id: who.king }, 20);
  assert.equal(t.state.stage, 'dawn');
  assert.deepEqual(t.view('p0', 20).g.news, { died: null, saved: true });
  t.tick(t.alarm); t.tick(t.alarm);
  assert.equal(t.state.stage, 'vote');
  const other = who.seer;
  t.act(who.king, { do: 'vote', id: who.wolf }, 30);
  t.act(who.wolf, { do: 'vote', id: other }, 30);
  t.tick(t.alarm);
  assert.equal(t.g.last.out, who.wolf);
  t.tick(t.alarm);
  assert.deepEqual([t.state.phase, t.view('p0', 0).g.won], ['end', 'good']);
});

test('the boss of the mafia looks innocent', () => {
  const t = begin(table('mafia', 8));
  const of = (role) => Object.keys(t.g.role).find((id) => t.g.role[id] === role);
  for (const id of t.seats) t.act(id, { do: 'seen' }, 10);
  t.act(of('detective'), { do: 'pick', id: of('boss') }, 20);
  assert.equal(t.view(of('detective'), 20).g.looks[0].evil, false);
});

test('the imposter never gets the word, and can steal the game at the end', () => {
  const t = begin(table('imposter', 4));
  const liar = t.g.liars[0];
  const town = t.seats.filter((id) => id !== liar);
  const text = JSON.stringify(t.view(liar, 0));
  assert.ok(!text.includes(JSON.stringify(t.g.word.so)) && !text.includes(JSON.stringify(t.g.word.en)));
  assert.deepEqual(t.view(town[0], 0).g.word, t.g.word);
  assert.ok(!('liars' in t.view(town[0], 0).g));
  for (const id of t.seats) t.act(id, { do: 'seen' }, 10);
  assert.equal(t.act(town[0], { do: 'clue', text: `it is ${t.g.word.so}!` }, 20).error, 'the-word');
  for (const id of t.seats) t.act(id, { do: 'clue', text: 'nice' }, 20);
  t.tick(t.alarm);
  for (const id of town) t.act(id, { do: 'vote', id: liar }, 30);
  t.act(liar, { do: 'vote', id: town[0] }, 30);
  assert.equal(t.view('p0', 30).g.last.liar, true);
  t.tick(t.alarm);
  assert.equal(t.state.stage, 'guess');
  t.act(liar, { at: t.view(liar, 30).g.options.findIndex(({ so }) => so === t.g.word.so) }, 40);
  assert.equal(t.view('p0', 40).g.won, 'liars');
  assert.deepEqual([3, 7, 12, 25].map(howMany), [1, 2, 3, 4]);
});

test('votes: the most wins, a tie or a skip saves', () => {
  assert.equal(chosen({ a: 'x', b: 'x', c: 'y' }), 'x');
  assert.equal(chosen({ a: 'x', b: 'y' }), null);
  assert.equal(chosen({ a: 'skip', b: 'skip', c: 'y' }), null);
  assert.equal(chosen({}), null);
  assert.equal(chosen({ a: 'x', b: 'y' }, (by) => (by === 'a' ? 2 : 1)), 'x');
});

test('a question: fast is better, and the answer is hidden until the time is over', () => {
  assert.deepEqual([speedPoints(0, 18_000), speedPoints(5000, 18_000), speedPoints(18_000, 18_000)], [40, 40, 5]);
  const t = begin(table('quiz', 3));
  const at = t.state.startedAt;
  assert.doesNotMatch(JSON.stringify(t.view('p0', at)), /"right"/);
  const { right } = t.g.questions[0];
  assert.equal(t.act('p0', { choice: right }, at + 1000), 'quiet');
  assert.equal(t.act('p0', { choice: right }, at + 1000), false, 'nobody answers twice');
  t.act('p1', { choice: (right + 1) % 4 }, at + 1000);
  t.act('p2', { choice: right }, at + 11_500);
  assert.equal(t.state.stage, 'show', 'nobody waits when everyone has answered');
  assert.deepEqual(t.ranking().map(({ id, score }) => [id, score]), [['p0', 40], ['p2', 23], ['p1', 0]]);
});

test('teams get the mean, and a cup has one champion', () => {
  const t = begin(table('teams', 5));
  assert.deepEqual(Object.values(t.view('p0', 0).g.teams).sort(), [0, 0, 0, 1, 1]);
  const c = begin(table('cup', 6));
  play(c);
  assert.equal(c.g.alive.length, 1);
  assert.equal(c.ranking()[0].id, c.g.alive[0]);
});

test('Number Hunt hides the numbers and is fair to who plays last', () => {
  const t = begin(table('hunt', 2));
  t.act('p0', { value: 20 }, 10);
  assert.ok(!JSON.stringify(t.view('p1', 10)).includes('20'));
  t.act('p1', { value: 70 }, 10);
  const [first, second] = t.g.order;
  const number = { p0: 20, p1: 70 };
  assert.equal(t.act(second, { value: 5 }, 20), false, 'not your turn');
  t.act(first, { value: number[second] }, 20);
  assert.equal(t.state.phase, 'play', 'the other one still has a turn');
  t.act(second, { value: number[first] }, 30);
  assert.deepEqual([t.state.phase, t.players.p0.score, t.players.p1.score], ['end', 40, 40]);
});

test('Bluff shows only your own cards, and the liar takes the pile', () => {
  const t = begin(table('bluff', 3));
  const [a, b, c] = t.g.order;
  const view = t.view(b, 0);
  assert.ok(!('hands' in view.g));
  assert.equal(view.g.hand.length, 8);
  const lie = t.g.hands[a].find(({ r }) => r !== 'A');
  t.act(a, { cards: [lie.r + lie.s] }, 10);
  assert.ok(!('cards' in t.view(b, 10).g));
  assert.equal(t.act(a, { do: 'call' }, 11), false);
  t.act(c, { do: 'pass' }, 11);
  t.act(b, { do: 'call' }, 12);
  assert.equal(t.view(c, 12).g.taker, a);
  assert.equal(t.g.hands[a].length, 8);
});

test('the door: open, one by one, or shut', () => {
  const t = table('quiz', 1);
  assert.ok(t.choose('p0', { door: 'ask' }));
  assert.equal(t.choose('p1', { door: 'open' }), false);
  assert.ok(t.mustWait('p1'));
  t.wait({ id: 'p1', name: 'B' });
  t.wait({ id: 'p2', name: 'C' });
  assert.equal(t.view('p0', 0).waiting.length, 2);
  assert.equal(t.answerDoor('p1', 'p1', true), null, 'nobody lets themselves in');
  t.join(t.answerDoor('p0', 'p1', true), 0);
  assert.deepEqual(t.view('p1', 0).waiting, []);
  t.answerDoor('p0', 'p2', false);
  assert.equal(t.refuse('p2'), 'kicked');
  t.choose('p0', { door: 'shut' });
  t.leave('p1', 1);
  assert.equal(t.refuse('p1'), null, 'who was inside comes back');
  assert.equal(t.refuse('p3'), 'shut');
});

test('the host: what can be chosen, and who starts', () => {
  const t = table('quiz', 3, { set: { count: 999 } });
  assert.deepEqual(t.state.set, { count: 10, seconds: 18, topic: 'all' });
  t.choose('p0', { set: { topic: 'sport' } });
  assert.deepEqual(t.state.set, { count: 10, seconds: 18, topic: 'sport' });
  t.choose('p0', { game: 'duel' });
  assert.equal(t.trouble('p0'), 'many');
  t.choose('p0', { game: 'werewolf' });
  assert.equal(t.trouble('p0'), 'few');
  assert.equal(t.trouble('p1'), 'host');
  t.choose('p0', { game: 'solo' });
  assert.equal(t.state.game, 'werewolf', 'a group room does not become a room for one');
  assert.equal(table('solo', 1).refuse('p5'), 'solo');
});

test('someone else becomes host, and an empty room ends', () => {
  const t = table('quiz', 3);
  t.leave('p0', 1000);
  t.tick(1000 + ROOM.hostAwayMs);
  assert.equal(t.state.hostId, 'p1');
  t.leave('p1', 20_000);
  t.leave('p2', 20_000);
  assert.equal(t.tick(20_000 + ROOM.emptyMs), 'over');
});
