import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../public/js/commands.js';

test('commands from Discord still work', () => {
  assert.deepEqual(parse('?quiz 10'), { open: 'quiz', count: 10 });
  assert.deepEqual(parse('? solo'), { open: 'quiz', solo: true, count: undefined });
  assert.deepEqual(parse('?cf x 50'), { act: 'flip', amount: 50, side: 'x' });
  assert.deepEqual(parse('?cf 1,000 madax'), { act: 'flip', amount: 1000, side: 'm' });
  assert.deepEqual(parse('?CF'), { go: 'flip' });
  assert.deepEqual(parse('48173'), { room: '48173' });
  assert.equal(parse('salaan'), null);
  assert.equal(parse('?'), null);
});
