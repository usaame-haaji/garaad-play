import { api, connect } from './api.js';
import { h } from './draw.js';
import { people as count, say, t } from './lang.js';
import { GAMES, ROOM_GAMES } from './games.js';
import { ask, button, cover, dialog, face, icon, toast } from './parts.js';
import { enter } from './enter.js';
import { choices, settings } from './settings.js';
import { NO_ENTRY, oops } from './words.js';
import { chat, dots, end, play, ready } from './play.js';
import * as sound from './sound.js';

/** A room shows what the server says. Nothing secret is ever sent to the wrong phone. */
export function room(app, code) {
  let line;
  let view;
  let ui = {};
  let name;
  let notice = ['load'];
  let offline = false;
  let lost;
  let heard = 0;

  const send = (message) => { if (line?.send(message) === false) toast(oops({ error: 'offline' })); };
  /** Everything a stage needs. */
  const context = () => ({
    app, view, g: view.g, ui, send, paint: app.paint, me: view.me, host: view.host === view.me,
    act: (wish) => send({ t: 'act', ...wish }),
    name: (id) => [...view.players, ...view.watching].find((player) => player.id === id)?.name ?? '?',
  });

  const heardTable = (message) => {
    const next = [message.phase, message.stage, message.game, message.g.key].join();
    view = { ...message, until: Date.now() + message.left };
    notice = null;
    if (next !== name) {
      const old = name;
      name = next;
      ui = {};
      sounds(message, old);
      if (message.phase === 'end') app.refresh();
      scrollTo(0, 0);
    }
  };
  const sounds = ({ phase, stage, g, me, players }, old) => {
    if (!old) return;
    if (phase === 'end') (players[0]?.id === me ? sound.win : sound.good)();
    else if (stage === 'show' && g.right !== undefined) (g.mine === g.right ? sound.good : sound.bad)();
    else if (['vote', 'night', 'clue', 'turn'].includes(stage)) sound.press(5);
  };
  const begin = () => {
    line = connect(code, {
      onstate: (on) => {
        clearTimeout(lost);
        if (on) { offline = false; app.paint(); } else lost = setTimeout(() => { offline = true; app.paint(); }, 1500);
      },
      onmessage: (message) => {
        if (message.t === 'oops') return toast(oops({ error: message.why }));
        if (message.t === 'no') { document.querySelectorAll('dialog').forEach((box) => box.close()); notice = ['no', message.why]; view = null; } else if (message.t === 'wait') notice = ['door', message.host];
        else if (message.t === 'done') { if (view) view.g.done = message.done; } else if (message.t === 'table') heardTable(message);
        return app.paint();
      },
    });
  };
  if (app.me) begin();
  else api('GET', `room/${code}`).then(({ room: info }) => { notice = !info ? ['no', 'gone'] : info.solo ? ['no', 'solo'] : ['invited', info]; app.paint(); });

  const plain = (title, ...more) => h('div', { key: [notice, offline].join(), className: 'plain panel' }, h('h1', {}, title), more);
  const away = () => button(t('To the first page', 'Bogga hore'), () => app.go('/'), { look: 'red', className: 'big' });
  const notices = {
    load: () => plain(t('Opening the room', 'Qolka ayaa furmaya'), offline ? h('p', {}, t('It takes long. Check your internet, or try another network or browser.', 'Waqti dheer ayay qaadanaysaa. Internet-ka hubi, ama isku day shabakad ama browser kale.')) : dots()),
    no: (why) => { const [title, text] = NO_ENTRY[why] ?? NO_ENTRY.gone; return plain(say(title), h('p', {}, say(text)), away()); },
    door: (host) => plain(t('You are at the door', 'Albaabka ayaad taagan tahay'), h('p', {}, t(`Wait until ${host ?? 'the host'} lets you in.`, `Sug inta ${host ?? 'hoggaamiyuhu'} kuu oggolaanayo.`)), dots(), button(t('Leave', 'Ka bax'), () => app.go('/'))),
    invited: (info) => plain(t(`${info.host ?? 'Your friend'} invites you`, `${info.host ?? 'Saaxiibkaa'} ayaa kugu casuumay`), h('p', {}, `${say(GAMES[info.game].name)}. ${t(`${count(info.here)} inside.`, `${count(info.here)} ayaa gudaha ku jira.`)}`), enter(app, () => { notice = ['load']; begin(); app.paint(); }, ['Join', 'Ku biir'])),
  };

  // ---------- The bar of the room ----------

  const crowd = () => dialog(() => t('In this room', 'Qolka gudihiisa'), () => (view ? people(context()) : null));
  const rules = () => dialog(() => say(GAMES[view.game].name), () => view && h('ol', { className: 'how' }, GAMES[view.game].steps.map((step) => h('li', {}, say(step)))));
  const bar = (c) => {
    const playing = ['ready', 'play'].includes(view.phase);
    const alone = view.max === 1;
    return h('div', { className: 'bar' },
      h('p', {}, alone ? say(GAMES[view.game].name) : [h('span', {}, 'Code '), h('b', {}, view.code)]),
      !alone && view.phase !== 'lobby' && button(view.waiting.length ? t(`${view.waiting.length} at the door`, `${view.waiting.length} albaabka`) : count(view.players.length + view.watching.length), crowd, { look: view.waiting.length ? 'gold' : 'plain' }),
      view.phase !== 'lobby' && button('?', rules, { className: 'square', 'aria-label': t('Rules', 'Xeerarka') }),
      h('button', { type: 'button', className: 'key plain square', 'aria-label': sound.isOn() ? t('Turn the sound off', 'Codka dami') : t('Turn the sound on', 'Codka shid'), onclick: () => { sound.toggle(); app.paint(); } }, icon(sound.isOn() ? 'sound' : 'quiet')),
      c.host && playing && button(t('Stop', 'Jooji'), () => ask(['Stop the game?', 'Ciyaarta ma joojinaysaa?'], ['The points so far count.', 'Dhibcaha ilaa hadda la helay way tirsan yihiin.'], ['Stop', 'Jooji'], () => send({ t: 'stop' })), { look: 'line' }),
      c.host && !alone && !playing && button(t('Close', 'Xir'), () => ask(['Close the room?', 'Qolka ma xiraysaa?'], ['Everyone has to leave.', 'Qof walba wuu ka baxayaa.'], ['Close', 'Xir'], () => send({ t: 'close' })), { look: 'line' }),
      (!c.host || alone) && button(t('Leave', 'Ka bax'), () => app.go('/'), { look: 'line' }));
  };

  const stage = () => {
    const c = context();
    const body = { lobby, ready, end, play }[view.phase](c);
    return [bar(c), offline && h('p', { className: 'offline', role: 'alert' }, t('No internet. Calling again…', "Internet-ku wuu go'ay. Dib ayaan u xirayaa…")),
      h('div', { key: name, className: `stage is-${view.phase} of-${view.game} at-${view.stage || 'lobby'}` }, body), chat(c)];
  };
  return {
    room: true,
    name: 'room',
    title: () => t(`Room ${code}, Garaad Play`, `Qolka ${code}, Garaad Play`),
    render: () => (notice ? notices[notice[0]](...notice.slice(1)) : stage()),
    after: () => {
      const last = view?.chat.at(-1)?.n ?? 0;
      if (last === heard) return;
      heard = last;
      const list = document.querySelector('.chat ol');
      if (list) list.scrollTop = list.scrollHeight;
    },
    close: () => { clearTimeout(lost); line?.close(); },
  };
}

// ---------- Before the game ----------

/** Who is here and who is at the door. The host can let in, refuse and remove. */
function people({ view, host, me, send, app }) {
  return h('div', { className: 'crowd' },
    view.waiting.length > 0 && h('section', { className: 'door' }, h('h3', {}, t(`${view.waiting.length} at the door`, `${view.waiting.length} qof ayaa albaabka taagan`)), h('ul', {}, view.waiting.map(({ id, name }) => h('li', { key: id }, face(id), h('span', {}, name),
      button(t('Let in', 'Oggolow'), () => send({ t: 'door', id, yes: true }), { look: 'gold' }), button(t('Refuse', 'Diid'), () => send({ t: 'door', id, yes: false }), { look: 'line' }))))),
    h('ul', { className: 'people' }, [...view.players, ...view.watching].map(({ id, name, on, bot }) => h('li', { key: id, className: `${id === me ? 'me' : ''} ${on ? '' : 'away'}` }, face(id, 'large'), h('span', {}, name),
      id === view.host && h('small', {}, t('Host', 'Hoggaamiye')),
      bot && h('small', {}, 'Computer'),
      host && id !== me && button(t('Remove', 'Saar'), () => (bot ? send({ t: 'kick', id }) : ask([`Remove ${name}?`, `${name} ma saaraysaa?`], ['This player cannot come back into this room.', 'Qofkani qolkan dib uma soo geli karo.'], ['Remove', 'Saar'], () => send({ t: 'kick', id }))), { look: 'line', 'aria-label': t(`Remove ${name}`, `${name} ka saar`) })))));
}

function lobby(c) {
  const { view, host, send, app, name } = c;
  const url = `${location.origin}/r/${view.code}`;
  const text = t(`Play Garaad Play with me! The code is ${view.code}.`, `Garaad Play ila ciyaar! Code-ku waa ${view.code}.`);
  const copy = async (what, said) => { try { await navigator.clipboard.writeText(what); toast(said); } catch { dialog(() => t('Copy this', 'Tan koobi garee'), () => h('input', { value: what, readonly: true, ref: (node) => setTimeout(() => node.select(), 50) })); } };
  const share = async () => {
    if (!navigator.share) return copy(`${text} ${url}`, t('The link is copied', 'Link-ga waa la koobiyeeyay'));
    try { await navigator.share({ title: 'Garaad Play', text, url }); } catch { /* Closed again. */ }
    return undefined;
  };
  const info = GAMES[view.game];
  const many = view.players.length;
  const why = many < view.min ? t(`${say(info.name)} needs ${view.min} players. ${view.min - many} more.`, `${say(info.name)} waxay u baahan tahay ${view.min} qof. ${view.min - many} kale.`)
    : many > view.max ? t(`${say(info.name)} is for ${view.max} players at most.`, `${say(info.name)} waa ugu badnaan ${view.max} qof.`) : null;
  const change = (wish) => send({ t: 'choose', ...wish });
  return [
    h('div', { className: 'side' },
      h('section', { className: 'invite' }, h('h1', {}, t('The code of this room', 'Code-ka qolka')),
        h('p', { className: 'ticket', 'aria-label': view.code }, [...view.code].map((digit) => h('b', {}, digit))),
        h('div', { className: 'row two' }, button(t('Send to the group', 'U dir kooxda'), share, { look: 'red' }), button(t('Copy the code', 'Code-ka koobi'), () => copy(view.code, t('The code is copied', 'Code-ka waa la koobiyeeyay'))))),
      h('section', {}, h('h2', {}, many === 1 ? t('Only you so far', 'Adiga keliya ayaa jooga') : count(many)), people(c),
        host && info.bots && many < view.max && button(t('Add a computer player', 'Computer ku dar'), () => send({ t: 'bot' })))),
    host ? h('section', { className: 'panel control' },
      h('div', { className: 'pick' }, ROOM_GAMES.filter((id) => id !== 'solo').map((id) => h('button', { type: 'button', 'aria-pressed': String(id === view.game), onclick: () => change({ game: id }) }, cover(id), h('b', {}, say(GAMES[id].name))))),
      h('p', {}, say(info.line)),
      settings(view.game, view.set, change),
      choices('door', ['open', 'ask', 'shut'], view.door, (door) => change({ door })),
      h('div', { className: 'begin' }, why && h('p', {}, why), button(t('Start the game', 'Ciyaarta bilow'), () => send({ t: 'start' }), { look: 'red', className: 'big', disabled: Boolean(why) })))
      : h('section', { className: 'panel control' }, cover(view.game, 'picture'), h('h2', {}, say(info.name)), h('ol', { className: 'how' }, info.steps.map((step) => h('li', {}, say(step)))),
        h('p', { className: 'wait' }, t(`${name(view.host)} starts the game`, `${name(view.host)} ayaa ciyaarta bilaabaya`), dots())),
  ];
}
