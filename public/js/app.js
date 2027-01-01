import { api } from './api.js';
import { draw, h } from './draw.js';
import { lang, number, swap, t } from './lang.js';
import { GAMES } from './games.js';
import { closeDialogs, face, icon, paintDialogs, toast } from './parts.js';
import { account, askCode, signIn } from './enter.js';
import { oops } from './words.js';
import { home } from './home.js';
import { game } from './game.js';
import { top } from './top.js';
import { coins } from './coins.js';
import { room } from './room.js';

const root = document.getElementById('page');
let view;

/** What every page may use. `me` is the player, or null before a nickname is chosen. */
const app = {
  me: null,
  paint() {
    if (!view) return;
    document.documentElement.lang = lang();
    document.title = view.title?.() ?? 'Garaad Play';
    const room = Boolean(view.room);
    draw(root, [header(), h('main', { key: location.pathname, id: 'main', className: view.name }, view.render()), !room && founder(), !room && tabs()]);
    paintDialogs();
    view.after?.();
  },
  go(path) {
    const [to, part] = path.split('#');
    if (to !== location.pathname) { history.pushState(null, '', path); show(); } else if (part) history.replaceState(null, '', path);
    if (part) document.getElementById(part)?.scrollIntoView();
    else scrollTo(0, 0);
  },
  link(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    app.go(event.currentTarget.getAttribute('href'));
  },
  async enter(name) {
    const result = await api('POST', 'join', { name, adult: true });
    if (result.error) { toast(oops(result)); return false; }
    app.me = result.me;
    app.paint();
    return true;
  },
  /** Everything about this player is deleted. */
  async logOut() {
    const result = await api('POST', 'leave', {});
    if (result.error) { toast(oops(result)); return false; }
    app.me = null;
    history.pushState(null, '', '/');
    show();
    toast(t('You are logged out. Everything was deleted.', 'Waad ka baxday. Wax kasta waa la tirtiray.'));
    return true;
  },
  /** Does something that needs a nickname, and asks for one first if there is none. */
  need(then) { if (app.me) then(); else signIn(app, then); },
  open(wish) {
    app.need(async () => {
      const { code, ...rest } = await api('POST', 'room', wish);
      if (code) app.go(`/r/${code}`); else toast(oops(rest));
    });
  },
  /** Something with Coins. Says what went wrong, or returns what happened. */
  async act(wish) {
    const result = await api('POST', 'do', wish);
    if (result.me) app.me = result.me;
    if (result.error) { toast(oops(result)); app.paint(); return null; }
    return result;
  },
  async refresh() { const { me } = await api('GET', 'me'); if (me) { app.me = me; app.paint(); } },
};

function show() {
  view?.close?.();
  closeDialogs();
  const here = location.pathname.replace(/\/$/, '');
  const [, code] = /^\/r\/(\d{5})$/.exec(here) ?? [];
  const [, id] = /^\/g\/(\w+)$/.exec(here) ?? [];
  view = null;
  view = code ? room(app, code) : id && Object.hasOwn(GAMES, id) ? game(app, id) : here === '/top' ? top(app) : here === '/coins' ? coins(app) : home(app);
  app.paint();
}

const anchor = (to, className, ...inside) => h('a', { href: to, className, onclick: app.link, 'aria-current': location.pathname === to ? 'page' : null }, inside);

function header() {
  return h('header', { key: 'header' }, h('div', { className: 'inside' },
    anchor('/', 'mark', h('img', { src: '/images/icon.svg', alt: '', width: 40, height: 40 }), 'Garaad Play'),
    h('nav', { 'aria-label': t('Pages', 'Bogagga') }, Object.entries({ liar: ['Find the liar', 'Beenaalaha'], head: ['Questions', "Su'aalo"], table: ['Table games', 'Miiska'], coins: ['Coins', 'Coins'] }).map(([group, name]) => anchor(`/#${group}`, '', t(...name))), anchor('/top', '', t('Top players', 'Kuwa ugu sarreeya'))),
    h('button', { type: 'button', className: 'language', lang: lang() === 'so' ? 'en' : 'so', onclick: () => { swap(); app.paint(); } }, t('Soomaali', 'English')),
    !view?.room && h('button', { type: 'button', className: 'key gold code', onclick: () => askCode(app) }, t('Enter a code', 'Code geli')),
    app.me ? h('button', { key: 'me', type: 'button', className: 'wallet', onclick: () => account(app), 'aria-label': t(`${app.me.name}, your player`, `${app.me.name}, ciyaaryahankaaga`) }, face(app.me.id), h('span', {}, h('b', {}, app.me.name), h('small', {}, `${number(app.me.coins)} Coins`)))
      : h('button', { key: 'in', type: 'button', className: 'key line in', onclick: () => signIn(app) }, t('Sign in', 'Gal'))));
}

/** On a phone the pages are at the bottom, under the thumb. */
const tabs = () => h('nav', { key: 'tabs', className: 'tabs', 'aria-label': t('Pages', 'Bogagga') },
  anchor('/', '', icon('games'), t('Games', 'Ciyaaro')),
  h('button', { type: 'button', onclick: () => askCode(app) }, icon('code'), t('Code', 'Code')),
  anchor('/top', '', icon('top'), t('Top', 'Top')),
  anchor('/coins', '', icon('coins'), 'Coins'));

/** Who made it. */
const founder = () => h('footer', { key: 'footer' }, h('div', { className: 'founder' },
  h('b', { className: 'letter', 'aria-hidden': 'true' }, 'U'),
  h('p', {}, h('small', {}, t('Garaad Play was made by', 'Garaad Play waxaa sameeyay')), h('strong', {}, 'Usaame Xaaji'), h('span', {}, t('Software Developer', 'Software Developer')))),
h('p', { className: 'small' }, t('Free to play, for people of 18 and older. Coins are only for the game: they cannot be bought and are not worth money.', 'Waa bilaash, waxaana loogu talagalay dadka 18 jir iyo ka weyn. Coins-ku waa ciyaar oo keliya: lama iibsado, lacagna ma aha.')));

addEventListener('popstate', show);
const { me } = await api('GET', 'me');
app.me = me ?? null;
show();
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
