import { api } from './api.js';
import { h } from './draw.js';
import { number, t } from './lang.js';
import { button, dialog, face, toast } from './parts.js';
import * as sound from './sound.js';

const LISTS = { iq: () => 'Top IQ', coins: () => 'Top Coins', games: () => 'Top Games' };

/** Three lists side by side: the cleverest, the richest, and who played most. */
export function boards(app, data, most) {
  return h('div', { className: 'boards' }, Object.entries(LISTS).map(([by, title]) => {
    const rows = data?.[by]?.slice(0, most) ?? [];
    return h('section', { className: 'board' }, h('h3', {}, title()),
      !data ? h('p', {}, t('One moment', 'Yara sug')) : data.error ? h('p', {}, t('The list did not load. Check your internet.', 'Liiska lama soo qaadin. Internet-ka hubi.')) : !rows.length && h('p', {}, t('Nobody yet. Be the first.', 'Weli cidna. Noqo kan ugu horreeya.')),
      h('ol', {}, rows.map((row, i) => h('li', { className: row.id === app.me?.id ? 'me' : '' }, h('b', {}, i + 1), face(row.id), h('button', { type: 'button', className: 'name', onclick: () => player(app, row) }, row.name), h('strong', {}, number(row[by]))))),
      data?.rank && h('p', { className: 'own' }, t('Your place', 'Kaalintaada'), h('b', {}, number(data.rank[by]))));
  }));
}

/** What I can do with another player. */
export function player(app, { id, name }, then = () => {}) {
  if (id === app.me?.id) return;
  const rob = async () => {
    const result = await app.act({ act: 'rob', to: id });
    if (!result) return;
    toast(result.change > 0 ? t(`You got away with ${number(result.change)} Coins!`, `Waad la fakatay ${number(result.change)} Coins!`) : t(`They caught you. You paid ${number(-result.change)} Coins.`, `Waa lagu qabtay. ${number(-result.change)} Coins ayaad bixisay.`));
    (result.change > 0 ? sound.win : sound.bad)();
    app.paint();
    then();
  };
  dialog(() => name, (close) => [
    h('div', { className: 'who' }, face(id, 'large')),
    h('p', {}, t('Rob: half of the time you get a quarter of the pocket. The other half they catch you and you pay a fifth of yours.', 'Dhac: kala badh waxaad helaysaa jeebkiisa rubuc. Kala badhka kalena waa lagu qabanayaa, jeebkaaga shan meelood meelna waad bixinaysaa.')),
    button(t('Rob', 'Dhac'), () => app.need(rob), { look: 'red' }),
    h('form', { className: 'inrow', onsubmit: (event) => {
      event.preventDefault();
      const amount = Number(event.target.elements.amount.value);
      app.need(async () => {
        const result = await app.act({ act: 'give', to: id, amount });
        if (!result) return;
        close();
        toast(t(`You gave ${number(result.given)} Coins to ${result.name}`, `${number(result.given)} Coins ayaad siisay ${result.name}`));
        app.paint();
        then();
      });
    } }, h('input', { name: 'amount', inputmode: 'numeric', maxlength: 5, value: 100, 'aria-label': 'Coins' }), h('button', { type: 'submit', className: 'key gold' }, t('Give Coins', 'Coins sii'))),
  ]);
}

/** The lists, and one table with everything about every player. */
export function top(app) {
  let data = null;
  let by = 'iq';
  const load = () => api('GET', 'top').then((top) => { data = top; app.paint(); });
  load();
  const rows = () => [...new Map(['iq', 'coins', 'games'].flatMap((list) => data?.[list] ?? []).map((row) => [row.id, row])).values()].sort((a, b) => b[by] - a[by] || b.iq - a.iq);
  const column = (name, title) => h('th', { scope: 'col', 'aria-sort': by === name ? 'descending' : null }, h('button', { type: 'button', onclick: () => { by = name; app.paint(); } }, title));
  return {
    name: 'page',
    title: () => t('Top players, Garaad Play', 'Kuwa ugu sarreeya, Garaad Play'),
    render: () => [
      h('h1', {}, t('Top players', 'Kuwa ugu sarreeya')),
      boards(app, data, 10),
      rows().length > 0 && h('section', {}, h('h2', {}, t('Everyone', 'Dhammaan')), h('div', { className: 'table' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '#'), h('th', { scope: 'col' }, t('Name', 'Magac')), column('games', t('Games', 'Ciyaaro')), column('iq', 'IQ'), column('coins', 'Coins'))),
        h('tbody', {}, rows().map((row, i) => h('tr', { className: row.id === app.me?.id ? 'me' : '' }, h('td', {}, i + 1), h('th', { scope: 'row' }, h('button', { type: 'button', className: 'name', onclick: () => player(app, row, load) }, face(row.id), h('span', {}, row.name))), h('td', {}, number(row.games)), h('td', {}, number(row.iq)), h('td', {}, number(row.coins)))))))),
      h('p', { className: 'small' }, t('Tap a name to rob that player or to give Coins.', 'Magac taabo si aad qofkaas u dhacdo ama Coins u siiso.')),
    ],
  };
}
