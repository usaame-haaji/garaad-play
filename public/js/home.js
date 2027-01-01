import { api } from './api.js';
import { h } from './draw.js';
import { people, say, t } from './lang.js';
import { GAMES, GROUPS } from './games.js';
import { button, cover, rolecard } from './parts.js';
import { askCode } from './enter.js';
import { boards } from './top.js';

const players = ({ min, max, alone }) => (alone || max === 1 ? t('Alone', 'Keligaa') : min === max ? people(min) : t(`${min} to ${max} players`, `${min} ilaa ${max} qof`));
export const howMany = (game) => `${players(game)}${game.bots ? t(', or the computer', ', ama computer-ka') : ''}`;

export function home(app) {
  let data = null;
  api('GET', 'top').then((top) => { data = top; app.paint(); });
  const tile = (id) => h('a', { className: 'tile', href: `/g/${id}`, onclick: app.link }, cover(id), h('div', {}, h('h3', {}, say(GAMES[id].name)), h('p', {}, say(GAMES[id].line)), h('small', {}, howMany(GAMES[id]))));
  return {
    name: 'home',
    title: () => t('Garaad Play: party games in English and Somali for your group', 'Garaad Play: ciyaaro Soomaali ah oo kooxdaadu wada ciyaarto'),
    render: () => [
      h('section', { className: 'hero' }, h('div', { className: 'inside' },
        h('div', { className: 'words' },
          h('h1', {}, t('One of your friends is lying.', 'Saaxiibbadaa mid baa been sheegaya.')),
          h('p', {}, t('Open a room, send the code to your group, and find out who. Everyone plays on their own phone.', 'Qol fur, code-ka kooxda u dir, oo soo ogow kuma. Qof kasta telefoonkiisa ayuu ku ciyaarayaa.')),
          h('div', { className: 'row' }, button(t('Open a room', 'Qol fur'), () => app.open({ game: 'imposter' }), { look: 'red', className: 'big' }), button(t('Enter a code', 'Code geli'), () => askCode(app), { look: 'line', className: 'big' }))),
        h('div', { className: 'fan', 'aria-hidden': 'true' }, h('i', { className: 'moon' }), ['seer', 'king', 'villager', 'knight', 'wolf'].map((role) => rolecard(role, { className: role, text: false }))))),
      Object.entries(GROUPS).map(([group, name]) => h('section', { className: `group g-${group}`, id: group }, h('h2', {}, say(name)), h('div', { className: 'tiles' }, Object.keys(GAMES).filter((id) => GAMES[id].group === group).map(tile)))),
      h('section', { className: 'group', id: 'players' }, h('h2', {}, t('Top players', 'Kuwa ugu sarreeya')), boards(app, data, 5), h('p', {}, h('a', { className: 'key line', href: '/top', onclick: app.link }, t('See everyone', 'Dhammaan arag')))),
    ],
  };
}
