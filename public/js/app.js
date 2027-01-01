import { api } from './api.js';
import { el, toast } from './el.js';
import { oops } from './words.js';
import { home } from './home.js';
import { room } from './room.js';
import { coins } from './coins.js';
import * as sound from './sound.js';

const page = document.getElementById('page');
let close;

/** What every page may use. `me` is the player, or null before a nickname is chosen. */
const app = {
  me: null,
  go(path) {
    if (path !== location.pathname) history.pushState(null, '', path);
    draw();
  },
  async enter(name, adult) {
    const result = await api('POST', 'join', { name, adult });
    if (result.error) { toast(oops(result)); return false; }
    app.me = result.me;
    return true;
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

function top() {
  const button = el('button', { type: 'button', className: 'plainkey', onclick: () => show(sound.toggle()) });
  const show = (on) => { button.textContent = on ? '🔊' : '🔇'; button.setAttribute('aria-label', on ? 'Codka dami' : 'Codka shid'); button.title = button.getAttribute('aria-label'); };
  show(sound.isOn());
  return el('header', {},
    el('a', { className: 'mark', href: '/', 'aria-label': '252 Gamers', onclick: link }, [...'252'].map((digit) => el('b', { textContent: digit })), el('span', { textContent: 'Gamers' })),
    app.me && el('a', { className: 'wallet', href: '/coins', id: 'wallet', onclick: link }, el('i'), el('span', { textContent: app.me.coins.toLocaleString('en-US') }), el('span', { className: 'unseen', textContent: ' Coins' })),
    button,
  );
}

function link(event) {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  app.go(event.currentTarget.getAttribute('href'));
}

function draw() {
  close?.();
  const [, code] = /^\/r\/(\d{5})\/?$/.exec(location.pathname) ?? [];
  const view = code ? room(app, code) : location.pathname === '/coins' && app.me ? coins(app) : home(app);
  close = view.close;
  const header = top();
  app.refresh = () => { const wallet = document.querySelector('#wallet span'); if (wallet && app.me) wallet.textContent = app.me.coins.toLocaleString('en-US'); };
  page.replaceChildren(header, view.node);
  scrollTo(0, 0);
}

app.draw = draw;
app.link = link;
addEventListener('popstate', draw);
const { me } = await api('GET', 'me');
app.me = me ?? null;
draw();
