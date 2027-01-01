import { api } from './api.js';
import { el, toast } from './el.js';
import { oops } from './words.js';
import { home, foot } from './home.js';
import { host } from './host.js';
import { top as tops } from './boards.js';
import { codeForm, dialog, enter } from './enter.js';
import { face } from './face.js';
import { room } from './room.js';
import { coins } from './coins.js';
import * as sound from './sound.js';

const page = document.getElementById('page');
let close;

/** What every page may use. `me` is the player, or null before a nickname is chosen. */
const app = {
  me: null,
  go(path) {
    if (path !== location.pathname + location.search) history.pushState(null, '', path);
    draw();
  },
  async enter(name, adult) {
    const result = await api('POST', 'join', { name, adult });
    if (result.error) { toast(oops(result)); return false; }
    app.me = result.me;
    return true;
  },
  /** Does something that needs a nickname, and asks for one first if there is none. */
  need(then) {
    if (app.me) return then();
    return dialog('Marka hore naanays', (close) => enter(app, () => { close(); draw(); then(); }, 'Sii wad'));
  },
  async open(wish) {
    const { code, ...rest } = await api('POST', 'room', wish);
    if (!code) return toast(oops(rest));
    return app.go(`/r/${code}`);
  },
  /** Coins: does it and says what went wrong. */
  async act(wish) {
    const result = await api('POST', 'do', wish);
    if (result.me) app.me = result.me;
    if (result.error) { toast(oops(result)); return null; }
    return result;
  },
};

const LINKS = [['/', 'Hoyga', 'home'], ['/fur', 'Fur ciyaar', 'plus'], ['/top', 'Top', 'cup'], ['/coins', 'Coins', 'coin']];
const LINES = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  plus: 'M12 5v14M5 12h14',
  code: 'M4 7h16v10H4zM8 11v2M12 11v2M16 11v2',
  cup: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3.5 5M17 6h3c0 3-1 5-3.5 5M12 14v4M8 20h8',
  coin: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8l1.3 2.6 2.7.4-2 2 .5 2.8L12 14.5 9.5 15.8l.5-2.8-2-2 2.7-.4z',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', LINES[name]);
  svg.append(path);
  return svg;
}
const askCode = () => dialog('Code-ka geli', (close) => codeForm(app, close));
const links = (pictures) => LINKS.map(([to, name, picture]) => el('a', { href: to, onclick: link, 'aria-current': location.pathname === to ? 'page' : null }, pictures && icon(picture), name));

function tabs() {
  const all = links(true);
  all.splice(1, 0, el('button', { type: 'button', onclick: askCode }, icon('code'), 'Code geli'));
  return all;
}

function top() {
  const button = el('button', { type: 'button', className: 'round', onclick: () => show(sound.toggle()) });
  const show = (on) => { button.textContent = on ? '🔊' : '🔇'; button.setAttribute('aria-label', on ? 'Codka dami' : 'Codka shid'); button.title = button.getAttribute('aria-label'); };
  show(sound.isOn());
  return el('header', {}, el('div', { className: 'inside' },
    el('a', { className: 'mark', href: '/', 'aria-label': '252 Gamers', onclick: link }, [...'252'].map((digit) => el('b', { textContent: digit })), el('span', { textContent: 'Gamers' })),
    el('nav', { 'aria-label': 'Bogagga' }, links()),
    el('button', { type: 'button', className: 'key mango code', textContent: 'Code geli', onclick: askCode }),
    app.me && el('a', { className: 'wallet', href: '/coins', id: 'wallet', onclick: link, 'aria-label': `${app.me.name}, Coins` }, face(app.me.id), el('span', { textContent: app.me.coins.toLocaleString('en-US') })),
    button));
}

function link(event) {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  app.go(event.currentTarget.getAttribute('href'));
}

function draw() {
  close?.();
  const [, code] = /^\/r\/(\d{5})\/?$/.exec(location.pathname) ?? [];
  const here = location.pathname.replace(/\/$/, '');
  const view = code ? room(app, code) : here === '/coins' ? (app.me ? coins(app) : first('Marka hore naanays', '500 Coins ayaad ku bilaabaysaa.')) : here === '/top' ? tops(app) : here === '/fur' ? host(app) : home(app);
  close = view.close;
  document.body.className = code ? 'inroom' : here ? 'inner' : 'front';
  app.refresh = () => { const wallet = document.querySelector('#wallet span'); if (wallet && app.me) wallet.textContent = app.me.coins.toLocaleString('en-US'); };
  page.replaceChildren(top(), view.node, ...(code ? [] : [foot(app), el('nav', { className: 'tabs', 'aria-label': 'Bogagga' }, tabs())]));
  scrollTo(0, 0);
}

const first = (title, text) => ({ node: el('main', { className: 'page narrow' }, el('h1', { textContent: title }), el('p', { className: 'lead', textContent: text }), el('div', { className: 'panel' }, enter(app, draw, 'Sii wad'))) });

app.draw = draw;
app.link = link;
addEventListener('popstate', draw);
const { me } = await api('GET', 'me');
app.me = me ?? null;
draw();
