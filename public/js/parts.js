/** Small parts that many pages use. */
import { draw, h } from './draw.js';
import { t } from './lang.js';
import { ROLES } from './games.js';
import { say } from './lang.js';

const LINES = {
  games: 'M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z',
  code: 'M4 7h16v10H4zM8 11v2M12 11v2M16 11v2',
  top: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3.5 5M17 6h3c0 3-1 5-3.5 5M12 14v5M8 20h8',
  coins: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v8M9.5 10h5M9.5 14h5',
  sound: 'M5 9v6h4l5 4V5L9 9zM17 9c1.500 2 1.500 4 0 6',
  quiet: 'M5 9v6h4l5 4V5L9 9zM17 10l4 4M21 10l-4 4',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M14 6l-6 6 6 6',
};
export const icon = (name) => h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: LINES[name] }));

export const button = (text, onclick, { look = 'plain', className = '', ...props } = {}) => h('button', { type: 'button', className: `key ${look} ${className}`, onclick, ...props }, text);
export const cover = (game, className = '') => h('img', { className, src: `/images/games/${game}.svg`, alt: '', width: 400, height: 240, draggable: 'false' });

const FACES = ['🦁', '🐪', '⛵', '🌙', '🐆', '🦒', '🐠', '🥭', '☕', '🏀', '⚽', '🌴', '🦅', '🐬', '🔥', '🎧'];
const GROUNDS = ['#ffc83d', '#58b4ff', '#ff9d85', '#5fe0ae', '#f4ead6', '#c9b6ff'];
/** The same player always has the same picture. */
export function face(id, className = '') {
  if (String(id).startsWith('bot')) return h('i', { className: `face ${className}`, 'aria-hidden': 'true', style: 'background:#dfe7ea' }, '🤖');
  const code = Number.parseInt(String(id).slice(0, 6), 16) || 0;
  return h('i', { className: `face ${className}`, 'aria-hidden': 'true', style: `background:${GROUNDS[code % GROUNDS.length]}` }, FACES[Math.floor(code / 7) % FACES.length]);
}

/** A card with a role on it, as the players get it. `word` is for Find the Imposter. */
export function rolecard(role, { word, className = '', text = true } = {}) {
  const { name, does, ground, dark } = ROLES[role];
  return h('div', { className: `card ${dark ? 'dark' : ''} ${word ? 'worded' : ''} ${className}`, style: `background-color:${ground}` },
    word ? [h('p', {}, t('The secret word', 'Erayga qarsoon')), h('strong', {}, say([word.en, word.so])), h('small', {}, say([word.so, word.en]))] : [h('strong', {}, say(name)), text && h('p', {}, say(does))],
    h('img', { src: `/images/roles/${role}.svg`, alt: '', width: 240, height: 340, draggable: 'false' }));
}

const open = new Set();
/** A window over the page. `body` gets a function that closes it, and is drawn again with the page. */
export function dialog(title, body) {
  const box = document.createElement('dialog');
  const close = () => box.close();
  const paint = () => draw(box, h('div', { className: 'box' },
    h('button', { type: 'button', className: 'x', 'aria-label': t('Close', 'Xir'), onclick: close }, icon('close')),
    h('h2', {}, title()), body(close, paint)));
  box.onclose = () => { open.delete(paint); box.remove(); };
  box.onclick = (event) => { if (event.target === box) close(); };
  open.add(paint);
  paint();
  document.body.append(box);
  box.showModal();
  return close;
}
export const paintDialogs = () => open.forEach((paint) => paint());
export const closeDialogs = () => document.querySelectorAll('dialog').forEach((box) => box.close());

/** A question before something that cannot be undone. Chat apps block the windows of the browser itself. */
export const ask = (title, text, yes, then) => dialog(() => t(...title), (close) => [
  h('p', {}, t(...text)),
  h('div', { className: 'row' }, button(t('No', 'Maya'), close), button(t(...yes), () => { close(); then(); }, { look: 'red' })),
]);

let timer;
export function toast(text) {
  const node = document.getElementById('toast');
  // An open window lies above the page, so the words go into it.
  (document.querySelector('dialog[open]') ?? document.body).append(node);
  node.textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => { node.textContent = ''; }, 3600);
}
