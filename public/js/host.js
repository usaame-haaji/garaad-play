import { el, key } from './el.js';
import { settings } from './settings.js';
import { DOORS_ABOUT, GAMES } from './words.js';

/** The page where a game is made. The code comes after this. */
export function host(app) {
  const asked = new URLSearchParams(location.search).get('game');
  const now = { game: asked === 'tiro' ? 'tiro' : 'quiz', solo: asked === 'solo', count: 10, seconds: 18, kind: 'mix', door: 'open' };
  if (now.game === 'tiro') now.count = 5;
  const box = el('div', { className: 'panel make' });
  const games = el('div', { className: 'choices', role: 'group', 'aria-label': 'Ciyaarta' });
  const all = [['quiz', GAMES.quiz.name, 'Group'], ['tiro', GAMES.tiro.name, 'Group'], ['solo', 'Solo', 'Adiga keliya']];
  const draw = () => {
    const chosen = now.solo ? 'solo' : now.game;
    games.replaceChildren(...all.map(([id, name, who]) => el('button', { type: 'button', className: `choice ${id}`, 'aria-pressed': String(id === chosen), onclick: () => {
      const game = id === 'tiro' ? 'tiro' : 'quiz';
      if (game !== now.game) now.count = GAMES[game].counts[1];
      Object.assign(now, { game, solo: id === 'solo' });
      draw();
    } }, el('img', { src: `/images/games/${id}.svg`, alt: '', width: 400, height: 240 }), el('b', { textContent: name }), el('small', { textContent: who }))));
    box.replaceChildren(
      el('p', { className: 'about', textContent: now.solo ? 'Adiga oo keliya ayaa ciyaaraya. Cidna code kuma soo geli karto.' : GAMES[now.game].about }),
      ...settings(now, (change) => { Object.assign(now, change); draw(); }, { solo: now.solo, making: true }),
      ...(now.solo ? [] : [el('p', { className: 'note', textContent: DOORS_ABOUT[now.door] })]),
      key(now.solo ? 'Bilow ciyaarta' : 'Samee code-ka', () => app.need(() => app.open(now)), { look: 'mango', className: 'big' }),
    );
  };
  draw();
  return { node: el('main', { className: 'page narrow' }, el('h1', { textContent: 'Fur ciyaar' }), games, box) };
}
