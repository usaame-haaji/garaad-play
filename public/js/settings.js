import { el, key } from './el.js';
import { DOORS, GAMES, KINDS } from './words.js';

/** A row of choices, one of which is pressed. */
export const pick = (label, options, now, choose) => el('div', { className: 'pick', role: 'group', 'aria-label': label },
  el('span', { textContent: label }),
  el('div', {}, options.map(([value, text]) => key(text, () => choose(value), { 'aria-pressed': String(value === now) }))));

/** What the host can set. `change` gets only what is new. */
export function settings(now, change, { solo = false, making = false } = {}) {
  const { unit, counts } = GAMES[now.game];
  return [
    pick(`Immisa ${unit}`, counts.map((n) => [n, `${n}`]), now.count, (count) => change({ count })),
    now.game === 'quiz' && pick('Waqtiga su\'aal kasta', [[10, '10 ilbiriqsi'], [18, '18'], [30, '30']], now.seconds, (seconds) => change({ seconds })),
    now.game === 'quiz' && pick("Nooca su'aalaha", Object.entries(KINDS), now.kind, (kind) => change({ kind })),
    !solo && pick('Yaa soo geli kara', Object.entries(DOORS).filter(([door]) => !making || door !== 'shut'), now.door, (door) => change({ door })),
  ].filter(Boolean);
}
