import { h } from './draw.js';
import { say, t } from './lang.js';
import { GAMES, GROUPS } from './games.js';
import { button, cover, icon, rolecard } from './parts.js';
import { howMany } from './home.js';
import { settings } from './settings.js';
import { tables } from './tables.js';

/** One game: what it is, how it goes, and the button to start. */
export function game(app, id) {
  const info = GAMES[id];
  const table = info.alone && tables[id](app);
  const set = { count: 10, seconds: 18, topic: 'all' };
  return {
    name: 'page game',
    title: () => `${say(info.name)}, Garaad Play`,
    render: () => [
      h('a', { className: 'back', href: `/#${info.group}`, onclick: app.link }, icon('back'), say(GROUPS[info.group])),
      h('div', { className: 'split' },
        h('div', {},
          h('h1', {}, say(info.name)),
          h('p', { className: 'lead' }, say(info.line)),
          !table && id !== 'solo' && cover(id, 'picture'),
          table ? h('div', { className: 'panel' }, app.me ? table() : h('div', { className: 'calm' }, cover(id, 'picture'), h('p', {}, t('You start with 500 Coins.', '500 Coins ayaad ku bilaabaysaa.')), button(t('Choose a nickname', 'Naanays dooro'), () => app.need(() => app.paint()), { look: 'red', className: 'big' })))
            : id === 'solo' ? h('div', { className: 'panel' }, settings('solo', set, (wish) => { Object.assign(set, wish.set); app.paint(); }), button(t('Start', 'Bilow'), () => app.open({ game: id, set }), { look: 'red', className: 'big' }))
              : [h('div', { className: 'row' }, button(t('Play with friends', 'Saaxiibbo la ciyaar'), () => app.open({ game: id }), { look: 'red', className: 'big' }), info.bots && button(t('Play against the computer', 'Computer-ka la ciyaar'), () => app.open({ game: id, bots: info.bots }), { look: 'gold', className: 'big' })),
                h('p', { className: 'small under' }, howMany(info))]),
        h('section', { className: 'how' }, h('h2', {}, t('How to play', 'Sida loo ciyaaro')), h('ol', {}, info.steps.map((step) => h('li', {}, say(step)))))),
      info.roles && h('section', {}, h('h2', {}, t('The cards', 'Kaadhadhka')), h('div', { className: 'cards' }, info.roles.map((role) => rolecard(role)))),
    ],
  };
}
