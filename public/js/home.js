import { el, key, toast } from './el.js';
import { enter } from './enter.js';
import { run, commandBar } from './run.js';
import { GAMES } from './words.js';
import * as sound from './sound.js';

const KEYS = [['2', 'ABC'], ['5', 'JKL'], ['2', 'ABC']];

/** The name of the game, as keys that sound like a phone. */
const dial = () => el('h1', { className: 'dial', 'aria-label': '252 Gamers' },
  KEYS.map(([digit, letters]) => el('button', { type: 'button', className: 'key white', tabIndex: -1, 'aria-hidden': 'true', onpointerdown: () => sound.press(digit) }, el('b', { textContent: digit }), el('small', { textContent: letters }))),
  el('button', { type: 'button', className: 'key yellow', tabIndex: -1, 'aria-hidden': 'true', onpointerdown: () => sound.press('#') }, 'Gamers'));

const row = (title, text, command, button) => el('li', {}, el('div', {}, el('h3', {}, title, command && el('code', { textContent: command })), el('p', { textContent: text })), button);

export function home(app) {
  const { me } = app;
  const need = () => { toast('Marka hore naanays qor.'); document.querySelector('.enter input')?.focus(); };
  const does = (wish) => () => (app.me ? run(app, wish) : need());

  const code = el('input', { inputMode: 'numeric', pattern: '[0-9]{5}', maxLength: 5, placeholder: '00000', 'aria-label': 'Lambarka qolka, 5 god', oninput: (event) => { event.target.value = event.target.value.replace(/\D/g, ''); } });
  const join = el('form', { className: 'join', onsubmit: (event) => { event.preventDefault(); if (/^\d{5}$/.test(code.value)) app.go(`/r/${code.value}`); else toast('Lambarka qolku waa 5 god.'); } },
    el('label', {}, el('span', { textContent: '252-' }), code), key('Gal qol', null, { type: 'submit' }));

  const node = el('main', { className: 'home' },
    el('section', { className: 'hero' },
      dial(),
      el('div', { className: 'start' },
        el('p', { className: 'say', textContent: 'Hal link fur, group-ka u dir, dhammaantiin wada ciyaara.' }),
        me
          ? [el('p', { className: 'hello' }, 'Salaan, ', el('b', { textContent: me.name })), key("Qol su'aalo ah fur", does({ open: 'quiz' }), { look: 'yellow', className: 'big' }), key('Qol tiro qabso ah fur', does({ open: 'tiro' }), { className: 'big' })]
          : enter(app, app.draw, 'Bilow'),
        join,
      ),
    ),
    el('section', {},
      el('h2', { textContent: 'Group-ka la ciyaar' }),
      el('ul', { className: 'games' }, ['quiz', 'tiro'].map((game) => row(GAMES[game].name, GAMES[game].about, GAMES[game].command, key('Fur qol', does({ open: game })))))),
    el('section', {},
      el('h2', { textContent: 'Keligaa ciyaar' }),
      el('ul', { className: 'games' },
        row('Solo', "10 su'aalood adiga oo keliya: aqoon guud iyo xoogaa xisaab ah. Mid aad aragtay dib kuuma soo noqonayso ilaa ay ka dhammaadaan.", '?solo 10', key('Ciyaar', does({ open: 'quiz', solo: true }))),
        row('Miino', '20 god ayaa jira, 4 ka mid ah miino ayaa ku jirta. Coins ururi, kana bax ka hor inta aanay qarxin.', '?miino', key('Qod', does({ go: 'mine' }))),
        row('Madax ama xarash', 'Coins dhig, lacagta tuur. Haddii aad saxdo labanlaab.', '?cf 50 m', key('Tuur', does({ go: 'flip' }))),
        row('Slots', 'Saddex isku mid ah hel. Abaalmarinta ugu weyni waa 10 jeer.', '?slots 50', key('Wareeji', does({ go: 'slots' }))),
        row('Dhac', 'Jeebka qof hodan ah u dhac. Haddii lagu qabto adigaa bixinaya.', '?rob', key('Eeg hodanka', does({ go: 'top' }))))),
    el('section', { className: 'typed' },
      el('h2', { textContent: 'Amar ku qor' }),
      el('p', { textContent: 'Sidii Garaad Bot: calaamadda ? ka dibna magaca ciyaarta.' }),
      commandBar(app, need)),
    el('footer', {},
      el('div', { className: 'maker' },
        el('img', { src: '/images/usaame.webp', alt: 'Usaame Xaaji', width: 640, height: 640, loading: 'lazy' }),
        el('div', {}, el('p', { textContent: 'Waxaa sameeyay' }), el('h2', { textContent: 'Usaame Xaaji' }), el('p', { textContent: 'Muqdisho, Soomaaliya' }), el('p', { className: 'links' }, el('a', { href: 'https://usaamehaaji.pages.dev/', textContent: 'Website' }), el('a', { href: 'https://github.com/usaame-haaji', textContent: 'GitHub' })))),
      el('p', { textContent: 'Coins-ku waa ciyaar. Lama iibsado, lacag dhab ahna laguma beddelo. Ciyaartu waa dadka 18 jir iyo ka weyn.' }),
      el('p', { textContent: 'Waxaan kaydinaa naanaystaada iyo Coins-kaaga oo keliya. Lambar, email ama sawir lama weydiiyo.' }),
      me && el('button', { type: 'button', className: 'textkey', textContent: 'Naanaysta beddel', onclick: async () => {
        const name = prompt('Naanays cusub', app.me.name);
        if (name && await app.enter(name, true)) app.draw();
      } })),
  );
  return { node };
}
