/** The five games for Coins. Each one is a function that returns what is on its table now. */
import { api } from './api.js';
import { h } from './draw.js';
import { number, t, waitText } from './lang.js';
import { button, face } from './parts.js';
import { player } from './top.js';
import * as sound from './sound.js';

const SIGNS = { gem: '💎', star: '⭐', tea: '☕', camel: '🐪', boat: '⛵', banana: '🍌', moon: '🌙' };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise((done) => { setTimeout(done, calm() ? 0 : ms); });
const plus = (value) => `${value > 0 ? '+' : ''}${number(value)} Coins`;

/** A field for the bet, with quick amounts. */
function bet(app) {
  let input;
  const set = (value) => { input.value = Math.max(10, Math.min(50_000, Math.floor(value) || 0)); };
  return {
    value: () => Number(input.value),
    node: () => h('div', { className: 'bet' }, h('label', {}, t('Your bet', 'Inta aad dhigayso'), h('input', { inputmode: 'numeric', maxlength: 5, value: 50, ref: (node) => { input = node; }, oninput: () => { input.value = input.value.replace(/\D/g, ''); } })),
      button('½', () => set(input.value / 2), { 'aria-label': t('Half', 'Kala badh') }), button('2×', () => set(input.value * 2), { 'aria-label': t('Double', 'Labanlaab') }), button(t('All', 'Dhan'), () => set(app.me.coins))),
  };
}
const words = (text, look = '') => h('p', { className: `say ${look}`, 'aria-live': 'polite' }, text);

export const tables = {
  flip(app) {
    const money = bet(app);
    let last = null;
    let busy = false;
    const flip = async (side) => {
      busy = true;
      app.paint();
      const result = await app.act({ act: 'flip', amount: money.value(), side });
      if (result) { last = { turning: true }; app.paint(); await sleep(800); last = result; (result.change > 0 ? sound.good : sound.bad)(); }
      busy = false;
      app.paint();
    };
    const name = (side) => (side === 'm' ? t('Heads', 'Madax') : t('Tails', 'Xarash'));
    return () => [
      h('div', { className: `coin ${last?.turning ? 'turning' : ''}`, 'aria-hidden': 'true' }, last?.landed ? name(last.landed)[0] : '?'),
      last?.landed ? words(`${name(last.landed)}. ${plus(last.change)}`, last.change > 0 ? 'good' : 'bad') : words(t('Choose a side.', 'Dhinac dooro.')),
      money.node(),
      h('div', { className: 'row two' }, ['m', 'x'].map((side) => button(name(side), () => flip(side), { look: side === 'm' ? 'gold' : 'red', className: 'big', disabled: busy }))),
    ];
  },

  slots(app) {
    const money = bet(app);
    let reels = ['tea', 'star', 'gem'];
    let last = null;
    let busy = false;
    const pull = async () => {
      busy = true;
      last = null;
      app.paint();
      const result = await app.act({ act: 'slots', amount: money.value() });
      if (result) {
        const all = Object.keys(SIGNS);
        for (let i = 0; i < 3; i += 1) {
          for (let turn = 0; turn < (calm() ? 0 : 7); turn += 1) { reels = reels.map((sign, j) => (j < i ? sign : all[(turn * 3 + j * 2 + i) % all.length])); app.paint(); await sleep(55); }
          reels = reels.map((sign, j) => (j === i ? result.reels[i] : sign));
          sound.press(i + 1);
          app.paint();
        }
        last = result;
        (result.times ? sound.win : sound.bad)();
      }
      busy = false;
      app.paint();
    };
    return () => [
      h('div', { className: 'reels', 'aria-hidden': 'true' }, reels.map((sign) => h('b', {}, SIGNS[sign]))),
      last ? words(last.times ? t(`${last.times} times your bet! ${plus(last.change)}`, `${last.times} jeer! ${plus(last.change)}`) : plus(last.change), last.times ? 'good' : 'bad') : words(t('Get three the same.', 'Saddex isku mid ah hel.')),
      money.node(),
      button(t('Turn', 'Wareeji'), pull, { look: 'red', className: 'big', disabled: busy }),
    ];
  },

  mine(app) {
    let over = null;
    let tell = null;
    const end = (result) => {
      over = result;
      if (result.boom !== undefined) { tell = [t(`A mine! You lost ${result.lost} Coins.`, `Miino! ${result.lost} Coins ayaa kaa lumay.`), 'bad']; sound.bad(); } else { tell = [t(`You took ${number(result.won)} Coins home.`, `${number(result.won)} Coins ayaad la baxday.`), 'good']; sound.win(); }
      app.paint();
    };
    const dig = async (at) => {
      const result = await app.act({ act: 'dig', at });
      if (!result) return;
      if (result.tiles) end(result); else { sound.press(1 + (at % 9)); app.paint(); }
    };
    return () => {
      const game = app.me.mine;
      if (game) over = null;
      const open = new Map(game?.open ?? []);
      return [
        h('div', { className: 'field' }, Array.from({ length: 20 }, (_, at) => {
          const value = over ? over.tiles[at] : open.get(at);
          const seen = value !== undefined;
          return h('button', { type: 'button', className: seen ? (value ? 'found' : 'boom') : '', disabled: seen || !game, onclick: () => dig(at), 'aria-label': seen ? null : t(`Tile ${at + 1}`, `God ${at + 1}`) }, seen ? value || '💥' : '');
        })),
        game ? words(game.prize ? t(`You hold ${game.prize} Coins. Go on?`, `${game.prize} Coins ayaad haysaa. Ma sii wadaysaa?`) : t('Open a tile.', 'God fur.')) : tell ? words(...tell) : words(t('4 of the 20 tiles hide a mine. It costs nothing.', '20-ka god 4 ka mid ah miino ayaa ku jirta. Waa bilaash.')),
        game ? button(game.prize ? t(`Take ${game.prize} Coins`, `${game.prize} Coins qaado`) : t('Take the Coins', 'Coins-ka qaado'), async () => { const result = await app.act({ act: 'stop' }); if (result) end(result); }, { look: 'gold', className: 'big', disabled: !game.prize })
          : button(app.me.mineIn ? t(`Opens in ${waitText(app.me.mineIn)}`, `${waitText(app.me.mineIn)} kadib ayuu furmayaa`) : t('Start', 'Bilow'), async () => { if (await app.act({ act: 'mine' })) app.paint(); }, { look: 'red', className: 'big' }),
      ];
    };
  },

  tower(app) {
    const money = bet(app);
    let over = null;
    const step = async (at) => {
      const result = await app.act({ act: 'step', at });
      if (!result) return;
      if (result.up) sound.press(result.up); else { over = result; (result.won ? sound.win : sound.bad)(); }
      app.paint();
    };
    return () => {
      const game = app.me.tower;
      if (game) over = null;
      const { steps = [], bad = [] } = game ?? over ?? {};
      return [
        h('div', { className: 'tower' }, [7, 6, 5, 4, 3, 2, 1, 0].map((row) => h('div', { className: game && row === steps.length ? 'now' : '' }, [0, 1, 2, 3].map((at) => {
          const mine = steps[row] === at;
          const broken = bad[row] === at;
          return h('button', { type: 'button', className: broken ? 'boom' : mine ? 'found' : '', disabled: !game || row !== steps.length, onclick: () => step(at), 'aria-label': t(`Floor ${row + 1}, tile ${at + 1}`, `Dabaq ${row + 1}, god ${at + 1}`) }, broken ? '💥' : mine ? '⭐' : '');
        })))),
        game ? words(steps.length ? t(`Floor ${steps.length}. Your prize is ${number(game.prize)} Coins, next ${number(game.next)}.`, `Dabaqa ${steps.length}. Abaalmarintaadu waa ${number(game.prize)} Coins, ta xigta ${number(game.next)}.`) : t('Choose a tile on the first floor.', 'Dabaqa koowaad god ka dooro.'))
          : over ? words(over.won ? t(`You are down with ${number(over.won)} Coins!`, `Waad la soo degtay ${number(over.won)} Coins!`) : t(`The tile broke. You lost ${number(over.lost)} Coins.`, `Godkii wuu jabay. ${number(over.lost)} Coins ayaa kaa lumay.`), over.won ? 'good' : 'bad')
            : words(t('On each floor one of four tiles breaks.', 'Dabaq kasta afartii god mid baa jabaya.')),
        game ? button(steps.length ? t(`Go down with ${number(game.prize)} Coins`, `La deg ${number(game.prize)} Coins`) : t('Go down', 'Deg'), async () => { const result = await app.act({ act: 'leave' }); if (result) { over = result; sound.win(); app.paint(); } }, { key: 'down', look: 'gold', className: 'big', disabled: !steps.length })
          : [money.node(), button(t('Climb', 'Fuul'), async () => { if (await app.act({ act: 'tower', amount: money.value() })) app.paint(); }, { key: 'up', look: 'red', className: 'big' })],
      ];
    };
  },

  rob(app) {
    let rows = null;
    const load = () => api('GET', 'top').then((top) => { rows = top.coins ?? []; app.paint(); });
    load();
    return () => {
      const others = (rows ?? []).filter(({ id, coins }) => id !== app.me.id && coins >= 1000);
      return [
        h('p', {}, t(`You have ${number(app.me.coins)} Coins in your pocket. If they catch you, you pay a fifth of that.`, `Jeebkaaga ${number(app.me.coins)} Coins ayaa ku jira. Haddii lagu qabto, shan meelood meel ayaad bixinaysaa.`)),
        rows && !others.length && h('p', {}, t('Nobody has 1,000 Coins yet. Play with your friends first.', 'Weli cidna 1,000 Coins ma haysato. Marka hore saaxiibbadaa la ciyaar.')),
        h('ol', { className: 'victims' }, others.slice(0, 20).map((row) => h('li', {}, face(row.id), h('b', {}, row.name), h('span', {}, `${number(row.coins)} Coins`), button(t('Rob', 'Dhac'), () => player(app, row, load), { look: 'red', 'aria-label': t(`Rob ${row.name}`, `${row.name} dhac`) })))),
      ];
    };
  },
};
