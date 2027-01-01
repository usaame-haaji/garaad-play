import { el, key, number, waitText } from './el.js';
import { run } from './run.js';
import * as sound from './sound.js';

const SIGNS = { gem: '💎', star: '⭐', tea: '☕', camel: '🐪', boat: '⛵', banana: '🍌', moon: '🌙' };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });

/** A field for Coins with quick amounts. */
function bet(app, start = 50) {
  const input = el('input', { inputMode: 'numeric', value: start, maxLength: 6, 'aria-label': 'Coins', oninput: () => { input.value = input.value.replace(/\D/g, ''); } });
  const set = (value) => { input.value = Math.max(10, Math.min(50_000, Math.floor(value))); };
  return { node: el('div', { className: 'bet' }, input, key('½', () => set(Number(input.value) / 2), { 'aria-label': 'Kala bar' }), key('2×', () => set(Number(input.value) * 2), { 'aria-label': 'Labanlaab' }), key('Dhan', () => set(app.me.coins))), value: () => Number(input.value) };
}

export function coins(app) {
  const money = el('dl', { className: 'money' });
  const show = () => {
    app.refresh?.();
    const { me } = app;
    money.replaceChildren(...[['Jeebka', me.coins], ['Bangiga', me.bank], ['IQ', me.iq]].map(([name, value]) => el('div', {}, el('dt', { textContent: name }), el('dd', { textContent: number(value) }))));
    work.disabled = me.workIn > 0;
    work.textContent = me.workIn > 0 ? `Shaqo: ${waitText(me.workIn)} kadib` : 'Shaqo tag';
    today.disabled = !me.today;
    today.textContent = me.today ? 'Hadiyadda maanta' : 'Hadiyadda waad qaadatay';
  };
  const does = async (wish) => { const result = await run(app, wish); show(); return result; };
  const work = key('', () => does({ act: 'work' }), { look: 'mint' });
  const today = key('', () => does({ act: 'today' }), { look: 'mango' });

  // ---------- Heads or tails ----------
  const flipBet = bet(app);
  const coin = el('div', { className: 'coin', 'aria-hidden': 'true', textContent: '?' });
  const flipSay = el('p', { className: 'say', 'aria-live': 'polite', textContent: 'Dooro dhinac.' });
  const flip = async (side) => {
    sides.forEach((button) => { button.disabled = true; });
    const result = await app.act({ act: 'flip', amount: flipBet.value(), side });
    if (result) {
      coin.textContent = '';
      coin.classList.add('turning');
      await sleep(calm() ? 0 : 700);
      coin.classList.remove('turning');
      coin.textContent = result.landed === 'm' ? 'M' : 'X';
      flipSay.textContent = `${result.landed === 'm' ? 'Madax' : 'Xarash'}. ${result.change > 0 ? `+${number(result.change)} Coins` : `${number(result.change)} Coins`}`;
      (result.change > 0 ? sound.good : sound.bad)();
      show();
      await sleep(700);
    }
    sides.forEach((button) => { button.disabled = false; });
  };
  const sides = [key('Madax', () => flip('m'), { look: 'mango' }), key('Xarash', () => flip('x'), { look: 'coral' })];

  // ---------- Slots ----------
  const slotBet = bet(app);
  const reels = ['tea', 'star', 'gem'].map((sign) => el('b', { textContent: SIGNS[sign] }));
  const slotSay = el('p', { className: 'say', 'aria-live': 'polite', textContent: 'Saddex isku mid ah hel.' });
  const pull = key('Wareeji', async () => {
    pull.disabled = true;
    const result = await app.act({ act: 'slots', amount: slotBet.value() });
    if (result) {
      const all = Object.values(SIGNS);
      for (let i = 0; i < 3; i += 1) {
        for (let turn = 0; turn < (calm() ? 0 : 6); turn += 1) {
          for (let j = i; j < 3; j += 1) reels[j].textContent = all[(turn * 3 + j * 2 + i) % all.length];
          await sleep(55);
        }
        reels[i].textContent = SIGNS[result.reels[i]];
        sound.press(i + 1);
      }
      slotSay.textContent = result.times ? `${result.times} jeer! +${number(result.change)} Coins` : `${number(result.change)} Coins`;
      (result.times ? sound.win : sound.bad)();
      show();
      await sleep(500);
    }
    pull.disabled = false;
  }, { look: 'mint', className: 'big' });

  // ---------- Mines ----------
  const mineSay = el('p', { className: 'say', 'aria-live': 'polite' });
  const field = el('div', { className: 'field' });
  const mineKey = el('div');
  const mines = (over) => {
    const game = app.me.mine;
    const open = new Map(game?.open ?? []);
    field.hidden = !game && !over;
    field.replaceChildren(...Array.from({ length: 20 }, (_, at) => {
      const value = over ? over.tiles[at] : open.get(at);
      const seen = value !== undefined;
      return key(seen ? (value ? `${value}` : '💥') : '', () => dig(at), { look: seen ? (value ? 'mint' : 'coral') : 'white', disabled: seen || !game, 'aria-label': seen ? undefined : `God ${at + 1}` });
    }));
    if (game) {
      mineSay.textContent = game.prize ? `${game.prize} Coins ayaad haysaa. Ma sii wadaysaa?` : 'God fur.';
      mineKey.replaceChildren(key(game.prize ? `Qaado ${game.prize} Coins` : 'Qaado', stop, { look: 'mango', className: 'big', disabled: !game.prize }));
    } else {
      if (!over) mineSay.textContent = '4 ka mid ah 20-ka god miino ayaa ku jirta. Bilaash waa.';
      mineKey.replaceChildren(key(app.me.mineIn > 0 ? 'Mid kale' : 'Bilow', async () => { if (await app.act({ act: 'mine' })) mines(); }, { look: 'mint', className: 'big' }));
    }
  };
  const dig = async (at) => {
    const result = await app.act({ act: 'dig', at });
    if (!result) return mines();
    if (result.boom !== undefined) { mineSay.textContent = `Way qaraxday! ${result.lost} Coins ayaa ku luntay.`; sound.bad(); return mines(result); }
    if (result.won !== undefined) return paid(result);
    sound.press(1 + (at % 9));
    return mines();
  };
  const stop = async () => { const result = await app.act({ act: 'stop' }); if (result) paid(result); };
  const paid = (result) => { mineSay.textContent = `+${number(result.won)} Coins ayaad la baxday.`; sound.win(); show(); mines(result); };

  // ---------- The bank ----------
  const bankBet = bet(app, 100);
  const part = (id, title, ...inside) => el('section', { id }, el('h2', { textContent: title }), ...inside);
  const node = el('main', { className: 'page coins' },
    el('h1', { textContent: 'Coins-kaaga' }), money,
    el('div', { className: 'two' }, work, today),
    el('div', { className: 'tables' },
      part('flip', 'Madax ama xarash', coin, flipSay, flipBet.node, el('div', { className: 'two' }, sides)),
      part('slots', 'Slots', el('div', { className: 'reels', 'aria-hidden': 'true' }, reels), slotSay, slotBet.node, pull, el('p', { className: 'odds', textContent: '100 jeer: 76 waa khasaare, 20 waa 2 jeer, 3 waa 5 jeer, 1 waa 10 jeer.' })),
      part('mine', 'Miino', field, mineSay, mineKey),
      part('bank', 'Bangiga', el('p', { textContent: 'Coins-ka bangiga ku jira lama dhici karo.' }), bankBet.node, el('div', { className: 'two' }, key('Dhig', () => does({ act: 'put', amount: bankBet.value() }), { look: 'mint' }), key('La bax', () => does({ act: 'take', amount: bankBet.value() }))))),
    el('p', { className: 'odds', textContent: 'Coins-ku waa ciyaar. Lama iibsado, lacag dhab ahna laguma beddelo.' }));
  show();
  mines();
  if (app.target) {
    const { target } = app;
    app.target = null;
    setTimeout(() => node.querySelector(`#${target}`)?.scrollIntoView({ block: 'start' }), 60);
  }
  return { node };
}
