import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { GAMES, GROUPS, ROLES, ROOM_GAMES } from '../public/js/games.js';
import { OF, OPTIONS } from '../public/js/settings.js';
import { GAMES as RULES } from '../src/games/index.js';
import { cards } from '../src/games/night.js';
import { BOTS } from '../src/bots.js';

const pairs = (value) => (Array.isArray(value) && value.length === 2 && typeof value[0] === 'string' ? [value] : typeof value === 'object' && value ? Object.values(value).flatMap(pairs) : []);

test('every text is there in English and in Somali', () => {
  for (const [en, so] of [...pairs(GAMES), ...pairs(GROUPS), ...pairs(ROLES)]) assert.ok(en && so, `${en} / ${so}`);
});

test('the pages tell the same as the rules: who can play, and what can be chosen', () => {
  assert.deepEqual([...ROOM_GAMES].sort(), Object.keys(RULES).sort());
  assert.deepEqual(Object.keys(GAMES).filter((id) => GAMES[id].bots).sort(), [...BOTS.games].sort());
  for (const [id, { min, max, settings }] of Object.entries(RULES)) {
    assert.deepEqual([GAMES[id].min, GAMES[id].max], [min, max], id);
    assert.deepEqual(Object.fromEntries(Object.entries(settings).map(([name, { options }]) => [name, options])), OPTIONS[OF[id]] ?? {}, id);
  }
});

test('every game and every card has its picture', () => {
  for (const id of Object.keys(GAMES)) assert.ok(existsSync(`public/images/games/${id}.svg`), id);
  for (const id of Object.keys(ROLES)) assert.ok(existsSync(`public/images/roles/${id}.svg`), id);
  for (const game of ['werewolf', 'mafia']) for (const role of cards(RULES[game].theme, 20)) assert.ok(GAMES[game].roles.includes(role), role);
});
