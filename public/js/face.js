import { el } from './el.js';

const FACES = ['🦁', '🐪', '⛵', '🌙', '🐆', '🦒', '🐠', '🥭', '☕', '🏀', '⚽', '🌴', '🦅', '🐬', '🔥', '🎧'];
const COLORS = ['#ffc83d', '#58b4ff', '#ff7a5c', '#5fe0ae', '#ffe6bd', '#c9b6ff'];

/** The same player always has the same picture. */
export function face(id, className = '') {
  const number = Number.parseInt(String(id).slice(0, 6), 16) || 0;
  return el('i', { className: `face ${className}`, 'aria-hidden': 'true', style: `background:${COLORS[number % COLORS.length]}`, textContent: FACES[Math.floor(number / 7) % FACES.length] });
}
