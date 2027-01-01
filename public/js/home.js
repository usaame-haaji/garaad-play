import { boards } from './boards.js';
import { el, key } from './el.js';
import { codeForm } from './enter.js';
import { face } from './face.js';
import { commandBar } from './run.js';
import { GAMES } from './words.js';

const CARDS = [
  ['quiz', GAMES.quiz.name, GAMES.quiz.about, 'Fur ciyaar', '/fur?game=quiz', 'Group, ilaa 100 qof'],
  ['tiro', GAMES.tiro.name, GAMES.tiro.about, 'Fur ciyaar', '/fur?game=tiro', 'Group, ilaa 100 qof'],
  ['solo', 'Solo', 'Adiga iyo su\'aalaha keliya. IQ-gaaga kor u qaad.', 'Ciyaar', '/fur?game=solo'],
  ['mine', 'Miino', '20 god, 4 miino. Coins-ka qaado ka hor inta aanay qarxin.', 'Qod', 'mine'],
  ['flip', 'Madax ama xarash', 'Coins dhig, dhinac dooro. Haddii aad saxdo labanlaab.', 'Tuur', 'flip'],
  ['slots', 'Slots', 'Saddex isku mid ah hel. Ugu badnaan waa 10 jeer.', 'Wareeji', 'slots'],
  ['rob', 'Dhac', 'Jeebka qof hodan ah u dhac. Haddii lagu qabto adigaa bixinaya.', 'Eeg hodanka', '/top'],
];

export function home(app) {
  const { me } = app;
  const open = (to) => () => {
    if (to.startsWith('/')) return app.go(to);
    return app.need(() => { app.target = to; app.go('/coins'); });
  };
  const steps = [
    ['Fur ciyaar', 'Ciyaarta, tirada iyo waqtiga dooro. Code 5 god ah ayaa kuu soo baxaya.', el('div', { className: 'ticket' }, [...'48173'].map((digit) => el('b', { textContent: digit })))],
    ['Code-ka u dir', 'Saaxiibbadu code-ka ayay halkan ku qorayaan, ama link-ga ayay taabanayaan. Qofka aadan rabin waad saari kartaa.', el('div', { className: 'faces' }, ['1a2b3c', '2f4e11', '3c9d02', '4b0071', '5de214'].map((id) => face(id, 'large')))],
    ['Riix Bilow', 'Dhammaan hal mar ayay wada ciyaarayaan. Kan ugu dhibcaha badan ayaa Coins dheeraad ah hela.', el('div', { className: 'key mint demo', textContent: 'Bilow' })],
  ];
  const node = el('main', { className: 'home' },
    el('section', { className: 'hero' },
      el('div', { className: 'inside' },
        el('div', { className: 'words' },
          el('h1', { textContent: 'Group-ka oo dhan, hal ciyaar.' }),
          el('p', { textContent: me ? `Salaan, ${me.name}. Ciyaar fur, code-ka saaxiibbadaada u dir, kadibna riix Bilow.` : 'Ciyaar fur, code-ka saaxiibbadaada u dir, kadibna riix Bilow. App iyo password looma baahna.' })),
        el('div', { className: 'panel joinbox' },
          el('h2', { textContent: 'Code ma haysaa?' }),
          codeForm(app),
          el('p', { className: 'or', textContent: 'ama adigu noqo hoggaamiyaha' }),
          key('Fur ciyaar cusub', () => app.go('/fur'), { look: 'mint', className: 'big' }))),
      el('div', { className: 'beach', 'aria-hidden': 'true' }, el('img', { className: 'friends', src: '/images/friends.svg', alt: '', width: 800, height: 360 }))),
    el('section', { className: 'band', id: 'ciyaaraha' },
      el('h2', { textContent: 'Ciyaaraha' }),
      el('div', { className: 'cards' }, CARDS.map(([id, name, about, action, to, who]) => el('article', { className: `card ${id}` },
        el('img', { src: `/images/games/${id}.svg`, alt: '', width: 400, height: 240, loading: 'lazy' }),
        el('div', {}, el('h3', { textContent: name }), who && el('small', { textContent: who }), el('p', { textContent: about }), key(action, open(to))))))),
    el('section', { className: 'band', id: 'top' },
      el('h2', { textContent: 'Kuwa ugu sarreeya' }),
      boards(app, { most: 8 }),
      key('Liiska oo dhan', () => app.go('/top'), { look: 'quiet' })),
    el('section', { className: 'band', id: 'sida' },
      el('h2', { textContent: 'Sida loo wada ciyaaro' }),
      el('ol', { className: 'steps' }, steps.map(([title, text, picture]) => el('li', {}, el('div', { className: 'picture', 'aria-hidden': 'true' }, picture), el('h3', { textContent: title }), el('p', { textContent: text }))))),
    el('section', { className: 'band typed' },
      el('div', {}, el('h2', { textContent: 'Amarradii Garaad Bot' }), el('p', { textContent: 'Haddii aad Discord ka taqaanay, weli way shaqaynayaan: ?quiz 10, ?tiro 5, ?solo, ?cf 50 m, ?slots 50, ?miino, ?shaqo.' })),
      commandBar(app)));
  return { node };
}

export function foot(app) {
  return el('footer', {}, el('div', { className: 'inside' },
    el('div', { className: 'maker' },
      el('img', { src: '/images/usaame.webp', alt: 'Usaame Xaaji', width: 640, height: 640, loading: 'lazy' }),
      el('div', {}, el('p', { textContent: 'Waxaa sameeyay' }), el('h2', { textContent: 'Usaame Xaaji' }), el('p', { textContent: 'Muqdisho, Soomaaliya' }),
        el('p', { className: 'links' }, el('a', { href: 'https://usaamehaaji.pages.dev/', textContent: 'Website' }), el('a', { href: 'https://github.com/usaame-haaji', textContent: 'GitHub' })))),
    el('div', { className: 'small' },
      el('p', { textContent: 'Coins-ku waa ciyaar. Lama iibsado, lacag dhab ahna laguma beddelo. Ciyaartu waa dadka 18 jir iyo ka weyn.' }),
      el('p', { textContent: 'Waxaan kaydinaa naanaystaada, Coins-kaaga iyo dhibcahaaga. Lambar, email ama sawir lama weydiiyo. Naanaystaada iyo Coins-kaaga dadka kale way arki karaan.' }),
      app.me && el('button', { type: 'button', className: 'textkey', textContent: 'Naanaysta beddel', onclick: async () => {
        const name = prompt('Naanays cusub', app.me.name);
        if (name && await app.enter(name, true)) app.draw();
      } }))));
}
