import { parse } from './commands.js';
import { el, key, toast, number } from './el.js';
import { JOBS } from './words.js';
import * as sound from './sound.js';

/** Does what a button or a typed command asks for. */
export async function run(app, wish) {
  if (wish.room) return app.go(`/r/${wish.room}`);
  if (wish.open) return app.open({ game: wish.open, solo: wish.solo, count: wish.count });
  if (wish.go === 'top') return app.go('/top');
  if (wish.go) {
    if (wish.go === 'help') return toast('?quiz 10   ?tiro 5   ?solo   ?cf 50 m   ?slots 50   ?miino   ?shaqo   ?today   ?top');
    app.target = wish.go;
    return app.go('/coins');
  }
  const result = await app.act(wish);
  if (!result) return null;
  app.refresh();
  if (wish.act === 'work') toast(`${JOBS[result.job]}: +${result.coins} Coins`);
  if (wish.act === 'today') toast(`Hadiyadda maanta: +${result.coins} Coins iyo +${result.iq} IQ`);
  if (wish.act === 'flip') toast(`${result.landed === 'm' ? 'Madax' : 'Xarash'}! ${result.change > 0 ? 'Waad guulaysatay' : 'Waad lumisay'}: ${result.change > 0 ? '+' : '-'}${number(Math.abs(result.change))} Coins`);
  if (wish.act === 'slots') toast(result.times ? `${result.times} jeer! ${number(result.change)} Coins ayaad heshay` : `Maya. ${number(-result.change)} Coins ayaad lumisay`);
  if (wish.act === 'put' || wish.act === 'take') toast(result.way > 0 ? `${number(result.moved)} Coins ayaa bangiga galay` : `${number(result.moved)} Coins ayaad la baxday`);
  if (result.change) (result.change > 0 ? sound.good : sound.bad)();
  else sound.good();
  return result;
}

export function commandBar(app) {
  const input = el('input', { value: '?', autocapitalize: 'none', autocomplete: 'off', spellcheck: false, 'aria-label': 'Amarka', enterKeyHint: 'go' });
  return el('form', { className: 'command', onsubmit: (event) => {
    event.preventDefault();
    const wish = parse(input.value);
    if (!wish) return toast('Amarkaas ma garan. Isku day ?quiz 10');
    const go = () => { input.value = '?'; return run(app, wish); };
    return app.me || wish.room || wish.go === 'top' ? go() : app.need(go);
  } }, input, key('Dir', null, { look: 'mango', type: 'submit' }));
}
