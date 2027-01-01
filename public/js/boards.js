import { api } from './api.js';
import { el, key, number, toast } from './el.js';
import { face } from './face.js';
import * as sound from './sound.js';

const BOARDS = { rich: { title: 'Top Coins', unit: 'Coins', rank: 'rank' }, wise: { title: 'Top IQ', unit: 'IQ', rank: 'rankIq' } };

function steps(rows, unit) {
  return el('ol', { className: 'podium' }, [1, 0, 2].map((i) => el('li', { className: `place${i + 1} ${rows[i] ? '' : 'nobody'}` },
    rows[i] ? face(rows[i].id, 'large') : el('i', { className: 'face large', textContent: '?' }),
    el('span', { textContent: rows[i]?.name ?? 'Bannaan' }),
    el('div', {}, el('b', { textContent: i + 1 }), el('small', { textContent: rows[i] ? `${number(rows[i].amount)} ${unit}` : '' })))));
}

/** The richest and the cleverest, for everyone to see. `acts` adds the keys to rob and to give. */
export function boards(app, { most = 10, acts = false } = {}) {
  const node = el('div', { className: 'boards' });
  const draw = async () => {
    const data = await api('GET', 'top');
    node.replaceChildren(...Object.entries(BOARDS).map(([id, { title, unit, rank }]) => {
      const rows = (data[id] ?? []).slice(0, most);
      const place = data[rank];
      const from = acts && id === 'rich' ? 0 : 3; // The first three can be robbed too.
      return el('section', { className: `panel board ${id}`, id }, el('h3', { textContent: title }),
        data.error ? el('p', { textContent: "Liiska lama soo qaadin. Internet-ka hubi." }) : steps(rows, unit),
        rows.length > from && el('ol', { className: `ranking ${from ? '' : 'acting'}` }, rows.slice(from).map((row, i) => line(row, i + from + 1))),
        app.me && place && el('p', { className: 'own' }, face(app.me.id), el('span', { textContent: 'Kaalintaada' }), el('b', { textContent: number(place) })));
      function line(row, at) {
        return el('li', { className: row.id === app.me?.id ? 'me' : '' }, el('b', { textContent: at }), face(row.id), el('span', { textContent: row.name }), el('strong', { textContent: number(row.amount) }),
          acts && id === 'rich' && row.id !== app.me?.id && el('span', { className: 'acts' },
            key('Dhac', () => app.need(() => rob(row)), { look: 'coral', 'aria-label': `${row.name} dhac` }),
            key('Sii', () => app.need(() => give(row)), { 'aria-label': `${row.name} Coins sii` })));
      }
    }));
  };
  const rob = async ({ id, name }) => {
    if (!confirm(`${name} ma dhacaysaa? Haddii lagu qabto 20% Coins-ka jeebkaaga ayaad bixinaysaa.`)) return;
    const result = await app.act({ act: 'rob', to: id });
    if (!result) return;
    toast(result.change > 0 ? `Waad ka fakatay! +${number(result.change)} Coins` : `Waa lagu qabtay! ${number(result.change)} Coins`);
    (result.change > 0 ? sound.win : sound.bad)();
    app.refresh();
    draw();
  };
  const give = async ({ id, name }) => {
    const amount = Number(prompt(`Immisa Coins ayaad ${name} siinaysaa?`, '100'));
    if (!amount) return;
    const result = await app.act({ act: 'give', to: id, amount });
    if (result) { toast(`${number(result.given)} Coins ayaad ${result.name} siisay`); app.refresh(); draw(); }
  };
  draw();
  return node;
}

export const top = (app) => ({ node: el('main', { className: 'page' },
  el('h1', { textContent: 'Kuwa ugu sarreeya' }),
  el('p', { className: 'lead', textContent: 'Coins ku ururi ciyaaraha, IQ-na jawaabaha saxda ah. Hodanka waad dhici kartaa, laakiin Coins-ka bangigooda ku jira lama taabto.' }),
  boards(app, { most: 25, acts: true })) });
