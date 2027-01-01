import { connect } from './api.js';
import { el, key, number, toast } from './el.js';
import { enter } from './enter.js';
import { GAMES, NO_ENTRY, oops } from './words.js';
import * as sound from './sound.js';

/** A room shows what the server says. Each part is drawn once and then only updated, so that no press is lost. */
export function room(app, code) {
  const node = el('main', { className: 'room' });
  const plain = (title, text, ...more) => node.replaceChildren(el('div', { className: 'plain' }, el('h1', { textContent: title }), text && el('p', { textContent: text }), ...more));
  let line;
  let part;
  let drawn;
  let lost;

  const begin = () => {
    plain('Qolka ayaan ku gelaynaa…');
    line = connect(code, {
      onstate: (on) => {
        clearTimeout(lost);
        node.classList.toggle('offline', false);
        if (!on) lost = setTimeout(() => { node.classList.add('offline'); toast('Internet-ku wuu go\'ay. Dib ayaan u xirayaa…'); }, 1500);
      },
      onmessage: (message) => {
        if (message.t === 'no') return plain(...NO_ENTRY[message.why], key('Bogga hore', () => app.go('/'), { look: 'yellow' }));
        if (message.t === 'answered' || message.t === 'mine') return part?.hear?.(message);
        if (message.t === 'oops') return toast(oops({ error: message.why }));
        if (message.t !== 'table') return undefined;
        const name = [message.phase, message.n, message.game].join();
        if (name !== drawn) {
          part?.close?.();
          drawn = name;
          const make = { lobby, ready, end, play: message.game === 'quiz' ? ask : hunt, show: message.game === 'quiz' ? answer : found }[message.phase];
          part = make(message, line, app);
          node.replaceChildren(part.node);
          node.className = `room ${message.phase}`;
          scrollTo(0, 0);
        }
        part.update?.(message);
        return undefined;
      },
    });
  };
  if (app.me) begin();
  else {
    plain('Waa lagu casuumay', 'Naanays qor, kadibna toos ayaad qolka u gelaysaa.', enter(app, app.draw, 'Gal qolka'));
  }
  return { node, close: () => { clearTimeout(lost); part?.close?.(); line?.close(); } };
}

const person = (view, id) => view.players.find((player) => player.id === id);
const isHost = (view) => view.host === view.me;
const exit = (app) => key('Ka bax', () => app.go('/'), { look: 'quiet' });

// ---------- Before the game ----------

function lobby(first, line, app) {
  const url = `${location.origin}/r/${first.code}`;
  const text = `Kaalay 252 Gamers! Qolka ${first.code}: ${url}`;
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast('Link-ga waa la koobiyeeyay'); } catch { prompt('Link-ga koobi garee', url); } };
  const share = async () => { if (!navigator.share) return copy(); try { await navigator.share({ title: '252 Gamers', text: `Kaalay 252 Gamers! Qolka ${first.code}`, url }); } catch { /* Closed again. */ } return undefined; };
  const people = el('ul', { className: 'people' });
  const count = el('h2');
  const control = el('div', { className: 'control' });
  const node = el('div', { className: 'lobby' },
    el('section', { className: 'invite' },
      el('p', { textContent: 'Qolka' }),
      el('h1', { className: 'code', 'aria-label': `252 ${first.code}` }, el('span', { textContent: '252-' }), [...first.code].map((digit) => el('b', { textContent: digit }))),
      el('div', { className: 'two' }, key('U dir group-ka', share, { look: 'yellow' }), key('Link-ga koobi', copy)),
      el('p', { className: 'unseen', textContent: text })),
    control,
    el('section', {}, count, people),
    exit(app));
  let shown;
  const update = (view) => {
    count.textContent = view.players.length === 1 ? 'Adiga keliya ayaa jooga' : `${view.players.length} qof ayaa jooga`;
    people.replaceChildren(...view.players.map(({ id, name }) => el('li', { className: id === view.me ? 'me' : '' }, name, id === view.host && el('small', { textContent: 'hoggaamiye' }),
      isHost(view) && id !== view.me && el('button', { type: 'button', textContent: '✕', 'aria-label': `${name} ka saar`, onclick: () => confirm(`${name} ma ka saaraysaa qolka?`) && line.send({ t: 'kick', id }) }))));
    const now = [isHost(view), view.game, view.count, view.host, person(view, view.host)?.name].join();
    if (now === shown) return;
    shown = now;
    const { name, unit, counts, about } = GAMES[view.game];
    control.replaceChildren(...(isHost(view) ? [
      el('div', { className: 'pick', role: 'group', 'aria-label': 'Ciyaarta' }, Object.entries(GAMES).map(([game, { name: label }]) => key(label, () => line.send({ t: 'choose', game }), { 'aria-pressed': String(game === view.game) }))),
      el('p', { textContent: about }),
      el('div', { className: 'pick small', role: 'group', 'aria-label': unit }, counts.map((n) => key(`${n}`, () => line.send({ t: 'choose', game: view.game, count: n }), { 'aria-pressed': String(n === view.count) })), el('span', { textContent: unit })),
      key('Bilow', () => line.send({ t: 'start' }), { look: 'green', className: 'big' }),
    ] : [
      el('h2', { textContent: `${name}, ${view.count} ${unit}` }),
      el('p', { textContent: about }),
      el('p', { className: 'wait', textContent: `Sug inta ${person(view, view.host)?.name ?? 'hoggaamiyuhu'} bilaabayo` }),
    ]));
  };
  return { node, update };
}

function ready(view) {
  const digit = el('b', { textContent: '3' });
  const node = el('div', { className: 'count' }, el('p', { textContent: GAMES[view.game].name }), digit, el('p', { textContent: 'Diyaar noqo' }));
  const until = Date.now() + view.left;
  const timer = setInterval(() => {
    const left = Math.max(1, Math.ceil((until - Date.now()) / 1000));
    if (digit.textContent === String(left)) return;
    digit.textContent = left;
    sound.press(left);
  }, 100);
  sound.press(3);
  return { node, close: () => clearInterval(timer) };
}

/** A bar that empties, and the seconds beside it. */
function clock(view, whole) {
  const seconds = el('b');
  const bar = el('i', { style: `animation-duration:${whole}ms;animation-delay:-${Math.max(0, whole - view.left)}ms` });
  const until = Date.now() + view.left;
  const tell = () => {
    const left = Math.ceil(Math.max(0, until - Date.now()) / 1000);
    if (seconds.textContent !== String(left)) {
      seconds.textContent = left;
      node.classList.toggle('late', left <= 5);
    }
  };
  const node = el('div', { className: 'clock', role: 'timer', 'aria-live': 'off' }, el('span', {}, bar), seconds);
  tell();
  const timer = setInterval(tell, 200);
  return { node, close: () => clearInterval(timer) };
}

const LOOKS = ['yellow', 'coral', 'green', 'white'];
const progress = (view) => el('p', { className: 'progress', textContent: `${view.n + 1} / ${view.total}` });

// ---------- Questions ----------

function ask(view, line) {
  const time = clock(view, 18_000);
  const status = el('p', { className: 'status', 'aria-live': 'polite' });
  let here = view.players.length;
  const keys = view.question.options.map((text, at) => key([el('small', { textContent: at + 1 }), el('span', { textContent: text })], () => {
    line.send({ t: 'answer', choice: at });
    sound.press(at + 1);
    choose(at);
  }, { look: LOOKS[at], className: 'option' }));
  const choose = (at) => keys.forEach((button, i) => { button.disabled = true; button.classList.toggle('chosen', i === at); });
  const tell = (answered) => { status.textContent = here > 1 ? `${answered} ka mid ah ${here} way jawaabeen` : ''; };
  const type = (event) => { const at = Number(event.key) - 1; if (keys[at] && !event.repeat) keys[at].click(); };
  addEventListener('keydown', type);
  const node = el('div', { className: 'ask' }, el('div', { className: 'line' }, progress(view), time.node), el('h1', { textContent: view.question.text }), el('div', { className: `options ${keys.length === 2 ? 'both' : ''}` }, keys), status);
  return {
    node,
    hear: (message) => (message.t === 'mine' ? choose(message.choice) : tell(message.answered)),
    update: (now) => { here = now.players.filter(({ on }) => on).length; tell(now.answered); if (now.mine !== null) choose(now.mine); },
    close: () => { time.close(); removeEventListener('keydown', type); },
  };
}

function ranking(view, { most = 5 } = {}) {
  const at = view.players.findIndex(({ id }) => id === view.me);
  const rows = view.players.slice(0, most).map((player, i) => [player, i]);
  if (at >= most) rows.push([view.players[at], at]);
  return el('ol', { className: 'ranking' }, rows.map(([player, i]) => el('li', { className: `${player.id === view.me ? 'me' : ''} ${player.on ? '' : 'away'}` },
    el('b', { textContent: i + 1 }), el('span', { textContent: player.name }), player.gained ? el('small', { textContent: `+${player.gained}` }) : null, el('strong', { textContent: number(player.score) }))));
}

const onward = (view, line) => isHost(view) && key(view.n + 1 < view.total ? 'Sii wad' : 'Natiijada', () => line.send({ t: 'next' }), { look: 'yellow', className: 'big' });

function answer(view, line) {
  const me = person(view, view.me);
  const right = view.mine === view.right;
  const title = view.mine === null ? 'Waqtigii wuu dhammaaday' : right ? `Sax! +${me?.gained ?? 0}` : 'Khalad';
  (right ? sound.good : sound.bad)();
  return { node: el('div', { className: `show ${right ? 'right' : 'wrong'}` },
    progress(view),
    el('h1', { textContent: title }),
    right && view.streak >= 2 && el('p', { className: 'streak', textContent: `${view.streak} isku xigta` }),
    el('p', { className: 'asked', textContent: view.question.text }),
    el('p', { className: 'truth' }, el('small', { textContent: 'Jawaabta saxda ah' }), el('b', { textContent: view.question.options[view.right] }), view.players.length > 1 && el('small', { textContent: `${view.votes[view.right]} qof ayaa saxday` })),
    view.players.length > 1 && ranking(view),
    onward(view, line)) };
}

// ---------- Tiro Qabso ----------

function hunt(view, line) {
  const time = clock(view, 60_000);
  const low = el('b');
  const high = el('b');
  const typed = el('output', { 'aria-live': 'polite' });
  const feed = el('ul', { className: 'feed', 'aria-live': 'polite' });
  let text = '';
  let range = [view.low, view.high];
  const show = () => { typed.textContent = text || '–'; };
  const press = (sign) => {
    sound.press(sign);
    if (sign === '*') text = text.slice(0, -1);
    else if (sign === '#') {
      const value = Number(text);
      if (!text) return;
      if (value <= range[0] || value >= range[1]) toast(`Dooro tiro u dhaxaysa ${range[0] + 1} iyo ${range[1] - 1}`);
      else line.send({ t: 'guess', value });
      text = '';
    } else if (text.length < 3) text = `${Number(text + sign)}`;
    show();
  };
  const pad = [...'123456789*0#'].map((sign) => key(sign === '*' ? '⌫' : sign === '#' ? 'Dir' : sign, null, {
    look: sign === '#' ? 'green' : sign === '*' ? 'quiet' : 'white',
    'aria-label': sign === '*' ? 'Tirtir' : sign === '#' ? 'Dir' : sign,
    onpointerdown: (event) => { event.preventDefault(); press(sign); },
    onkeydown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); press(sign); } },
  }));
  const type = (event) => {
    if (/^\d$/.test(event.key)) press(event.key);
    else if (event.key === 'Backspace') press('*');
    else if (event.key === 'Enter') press('#');
  };
  addEventListener('keydown', type);
  show();
  const node = el('div', { className: 'hunt' },
    el('div', { className: 'line' }, progress(view), time.node),
    el('div', { className: 'range' }, low, el('span', { textContent: 'ilaa' }), high),
    feed,
    el('div', { className: 'screen' }, typed),
    el('div', { className: 'pad' }, pad));
  return {
    node,
    update: (now) => {
      const next = [now.low, now.high];
      if (next.join() !== range.join()) node.querySelector('.range').animate?.([{ transform: 'scale(1.08)' }, { transform: 'none' }], 180);
      range = next;
      low.textContent = range[0] + 1;
      high.textContent = range[1] - 1;
      feed.replaceChildren(...now.guesses.slice(0, 3).map(({ name, value, hint }) => el('li', {}, el('span', { textContent: name }), el('b', { textContent: value }), hint === 'up' ? 'ka weyn' : hint === 'down' ? 'ka yar' : 'waa kan!')));
    },
    close: () => { time.close(); removeEventListener('keydown', type); },
  };
}

function found(view, line) {
  const finder = person(view, view.foundBy);
  const mine = view.foundBy === view.me;
  (mine ? sound.win : finder ? sound.good : sound.bad)();
  return { node: el('div', { className: `show ${mine ? 'right' : ''}` },
    progress(view),
    el('p', { className: 'secret' }, el('small', { textContent: 'Tiradu waxay ahayd' }), el('b', { textContent: view.secret })),
    el('h1', { textContent: mine ? 'Adigaa qabsaday!' : finder ? `${finder.name} ayaa qabsaday` : 'Qofna ma qabsan' }),
    ranking(view),
    onward(view, line)) };
}

// ---------- After the game ----------

function end(view, line, app) {
  const me = person(view, view.me);
  const at = view.players.findIndex(({ id }) => id === view.me);
  (at === 0 ? sound.win : sound.good)();
  if (me?.won && app.me) {
    app.me = { ...app.me, coins: app.me.coins + me.won.coins, iq: app.me.iq + me.won.iq };
    app.refresh();
  }
  const steps = view.players.slice(0, 3);
  const control = el('div', { className: 'control' });
  let host;
  return {
    node: el('div', { className: 'end' },
      el('h1', { textContent: view.solo ? `${me?.score ?? 0} dhibcood` : at === 0 ? 'Adigaa guulaystay!' : `${steps[0].name} ayaa guulaystay` }),
      !view.solo && el('ol', { className: 'podium' }, [1, 0, 2].filter((i) => steps[i]).map((i) => el('li', { className: `place${i + 1}` }, el('span', { textContent: steps[i].name }), el('div', {}, el('b', { textContent: i + 1 }), el('small', { textContent: number(steps[i].score) }))))),
      me?.won && me.score > 0 && el('p', { className: 'won' }, me.won.coins ? `+${number(me.won.coins)} Coins` : 'Maanta Coins-ka ciyaaraha waad dhammaysatay', me.won.iq ? ` iyo +${me.won.iq} IQ` : ''),
      !view.solo && view.players.length > 3 && ranking(view, { most: 20 }),
      control,
      exit(app)),
    update: (now) => {
      if (host === now.host) return;
      host = now.host;
      control.replaceChildren(isHost(now) ? key('Mar kale', () => line.send({ t: 'again' }), { look: 'yellow', className: 'big' }) : el('p', { className: 'wait', textContent: `Sug inta ${person(now, now.host)?.name ?? 'hoggaamiyuhu'} mid kale furayo` }));
    },
  };
}
