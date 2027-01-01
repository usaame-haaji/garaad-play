/** What is on the screen while a game is played. Each stage of each game is one function. */
import { h, keep } from './draw.js';
import { number, people as count, say, t } from './lang.js';
import { GAMES, ROLES } from './games.js';
import { button, dialog, face, rolecard } from './parts.js';
import { option } from './words.js';
import * as sound from './sound.js';

export const dots = () => h('span', { className: 'dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${t('and', 'iyo')} ${names.at(-1)}`);

/** Calls `tell` a few times a second, until the page is another one. */
function ticking(node, tell) {
  tell();
  let seen = false;
  const timer = setInterval(() => { if (node.isConnected) seen = true; else if (seen) { clearInterval(timer); return; } tell(); }, 150);
  return node;
}
const make = (tag, className, ...inside) => { const node = document.createElement(tag); node.className = className; node.append(...inside); return node; };

/** The seconds that are left, and a bar that empties. */
function clock({ view }) {
  if (!view.until || !view.whole) return null;
  return keep('clock', () => {
    const bar = make('i', '');
    bar.style.cssText = `animation-duration:${view.whole}ms;animation-delay:-${Math.max(0, view.whole - (view.until - Date.now()))}ms`;
    const seconds = make('b', '');
    const node = make('div', 'clock', make('span', '', bar), seconds);
    return ticking(node, () => {
      const left = Math.ceil(Math.max(0, view.until - Date.now()) / 1000);
      const text = left >= 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : String(left);
      if (seconds.textContent !== text) { seconds.textContent = text; node.classList.toggle('late', left <= 5); }
    });
  });
}
const head = (c, text) => h('div', { className: 'head' }, h('p', {}, text), clock(c));
const skip = ({ view, send }, text = t('Go on', 'Sii wad')) => view.skip && button(text, () => send({ t: 'next' }), { look: 'line' });

export function ready({ view }) {
  return h('div', { className: 'count' }, h('p', {}, say(GAMES[view.game].name)), keep('count', () => {
    const digit = make('b', '');
    return ticking(digit, () => { const left = String(Math.max(1, Math.ceil((view.until - Date.now()) / 1000))); if (digit.textContent !== left) { digit.textContent = left; sound.press(left); } });
  }), h('p', {}, t('Get ready', 'Diyaar noqo')));
}

/** Where the group talks. At night only the evil ones have it. */
export function chat({ view, me, send }) {
  const { channel, chat: lines, phase, stage } = view;
  if (view.max === 1 || phase === 'ready' || (!channel && !['talk', 'vote'].includes(stage))) return null;
  const secret = channel && channel !== 'all';
  return h('section', { key: 'chat', className: `chat ${secret ? 'secret' : ''}` },
    h('h2', {}, secret ? t('Only your side reads this', 'Kooxdaada keliya ayaa akhrinaysa') : t('Talk', 'Wada hadal')),
    h('ol', { 'aria-live': 'polite' }, lines.length ? lines.map((line) => h('li', { key: line.n, className: line.id === me ? 'me' : '' }, h('b', {}, line.name), h('span', {}, Array.isArray(line.text) ? say(line.text) : line.text))) : h('li', { key: 'none', className: 'none' }, t('Nobody has said anything yet.', 'Weli cidna waxba ma odhan.'))),
    channel && h('form', { onsubmit: (event) => { event.preventDefault(); const { text } = event.target.elements; if (!text.value.trim()) return; send({ t: 'say', text: text.value }); text.value = ''; } },
      h('input', { name: 'text', maxlength: 120, autocomplete: 'off', placeholder: t('Write to everyone here', 'Halkan wax ku qor'), 'aria-label': t('Your message', 'Fariintaada') }), h('button', { type: 'submit', className: 'key gold' }, t('Send', 'Dir'))));
}

// ---------- Choosing a player ----------

/** Players to choose from. First a tap, then the button, so that nobody chooses by accident. */
function choose(c, { ids, mine, verb, act, look = 'red', marks = {}, done = [], none }) {
  const { ui, paint, name } = c;
  const now = ui.pick ?? mine;
  const sent = mine && (ui.pick ?? mine) === mine;
  return [
    h('div', { className: 'faces' }, ids.map((id) => h('button', { key: id, type: 'button', 'aria-pressed': String(now === id), onclick: () => { ui.pick = id; sound.press(3); paint(); } }, face(id), h('span', {}, name(id)), marks[id] && h('small', {}, marks[id]), done.includes(id) && h('small', { className: 'tick', 'aria-label': t('ready', 'diyaar') }, '✓')))),
    h('div', { className: 'row' }, button(!now || now === 'skip' ? t('Choose a player', 'Qof dooro') : sent ? t(`You chose ${name(now)}`, `Waxaad dooratay ${name(now)}`) : verb(name(now)), () => act(now), { look, className: 'big', disabled: !now || now === 'skip' || Boolean(sent) }),
      none && button(mine === 'skip' ? t('You chose nobody', 'Cidna ma dooran') : t('Nobody', 'Cidna'), () => { ui.pick = null; act('skip'); paint(); }, { look: 'line', disabled: mine === 'skip' })),
  ];
}
const vote = (c) => choose(c, { ids: c.g.alive.filter((id) => id !== c.me), mine: c.g.mine, done: c.g.done, none: true, marks: Object.fromEntries(Object.entries(c.g.known ?? {}).map(([id, role]) => [id, say(ROLES[role].name)])), verb: (name) => t(`Vote for ${name}`, `${name} u codee`), act: (id) => c.act({ do: 'vote', id }) });

/** Who voted for whom, the most votes first. */
function votes({ name }, all = {}) {
  const by = Object.groupBy ? Object.groupBy(Object.entries(all), ([, whom]) => whom) : Object.entries(all).reduce((out, pair) => { (out[pair[1]] ??= []).push(pair); return out; }, {});
  const rows = Object.entries(by).sort(([, a], [, b]) => b.length - a.length);
  return rows.length > 0 && h('ul', { className: 'votes' }, rows.map(([whom, from]) => h('li', {}, h('b', {}, whom === 'skip' ? t('Nobody', 'Cidna') : name(whom)), h('strong', {}, from.length), h('small', {}, from.map(([id]) => name(id)).join(', ')))));
}
const waiting = ({ g, view }, of = g.alive) => h('p', { className: 'waiting' }, t(`${g.done.length} of ${of.filter((id) => view.players.some((player) => player.id === id && player.on)).length} are ready`, `${g.done.length} ka mid ah ${of.filter((id) => view.players.some((player) => player.id === id && player.on)).length} waa diyaar`));
const outside = ({ view, g, me }) => (!view.seated ? h('p', { className: 'outside' }, t('You are watching. You play in the next game.', 'Waad daawanaysaa. Ciyaarta xigta ayaad ku jirtaa.')) : g.alive && !g.alive.includes(me) ? h('p', { className: 'outside' }, t('You are out. Do not tell anyone what you know!', 'Waad baxday. Waxaad ogtahay cidna ha u sheegin!')) : null);

// ---------- The secret card ----------

/** Lies face down until it is touched, because friends sit next to each other. */
function secret(c, card) {
  const { ui, paint, act, g, me } = c;
  if (g.done.includes(me)) return [h('p', { className: 'ask' }, t('Waiting for the others', 'Dadka kale ayaa la sugayaa')), h('div', { className: 'turned' }, h('div', { className: 'cardback' })), waiting(c)];
  return [
    h('p', { className: 'ask' }, ui.open ? t('Only you can see this card', 'Adiga keliya ayaa kaadhkan arki kara') : t('Hide your phone and tap the card', 'Telefoonka qari oo kaadhka taabo')),
    h('div', { className: 'turned' }, ui.open ? card : h('button', { type: 'button', className: 'cardback', 'aria-label': t('Turn the card', 'Kaadhka rog'), onclick: () => { ui.open = true; sound.press(1); paint(); } })),
    ui.open && button(t('I know it now', 'Waan gartay'), () => act({ do: 'seen' }), { look: 'red', className: 'big' }),
    waiting(c),
  ];
}
const mycard = (c, card) => button(t('My card', 'Kaadhkayga'), () => dialog(() => t('Only for you', 'Adiga keliya'), () => card()), { look: 'line' });

// ---------- Find the Imposter ----------

const imposterCard = ({ g, name }) => h('div', {}, rolecard(g.role, { word: g.word }),
  g.role === 'imposter' && h('p', { className: 'hint' }, g.topic && t(`The word is from: ${option('topic', g.topic)}. `, `Eraygu waa: ${option('topic', g.topic)}. `), g.partners.length ? t(`Your partner: ${list(g.partners.map(name))}.`, `Waxaa kula jira: ${list(g.partners.map(name))}.`) : ''));
const clues = ({ g, name }) => h('ul', { className: 'clues' }, Object.entries(g.clues ?? {}).map(([id, text]) => h('li', { className: g.alive.includes(id) ? '' : 'gone' }, face(id), h('b', {}, name(id)), h('span', {}, text))));

const imposter = {
  title: ({ g }) => t(`Round ${g.round || 1}`, `Wareegga ${g.round || 1}`),
  card: (c) => (c.g.role ? secret(c, imposterCard(c)) : waiting(c)),
  clue: (c) => {
    const { g, me, act } = c;
    const mine = g.alive.includes(me);
    return [
      h('h1', {}, t('One clue about the word', 'Hal tilmaan oo erayga ku saabsan')),
      mine && h('p', { className: 'myword' }, g.word ? [t('Your word is ', 'Eraygaagu waa '), h('b', {}, say([g.word.en, g.word.so]))] : [t('You are the imposter. ', 'Adigu waxaad tahay Imposter-ka. '), g.topic && h('b', {}, option('topic', g.topic))]),
      mine && !g.mine && h('form', { className: 'inrow', onsubmit: (event) => { event.preventDefault(); act({ do: 'clue', text: event.target.elements.clue.value }); } }, h('input', { name: 'clue', maxlength: 40, autocomplete: 'off', placeholder: t('For example: sweet', 'Tusaale: macaan'), 'aria-label': t('Your clue', 'Tilmaantaada') }), h('button', { type: 'submit', className: 'key red' }, t('Send', 'Dir'))),
      g.mine && h('p', { className: 'quote' }, g.mine),
      waiting(c),
    ];
  },
  talk: (c) => [h('h1', {}, t('Who does not know the word?', 'Yaa erayga aan aqoon?')), clues(c), enough(c)],
  vote: (c) => [h('h1', {}, t('Who is the imposter?', 'Waa kuma Imposter-ku?')), clues(c), c.g.alive.includes(c.me) && vote(c), waiting(c)],
  result: (c) => {
    const { g: { last }, name } = c;
    return [h('h1', {}, !last.out ? t('Nobody is out', 'Cidna ma bixin') : last.liar ? t(`${name(last.out)} was an imposter!`, `${name(last.out)} wuxuu ahaa Imposter!`) : t(`${name(last.out)} knew the word`, `${name(last.out)} erayga wuu yaqaannay`)),
      h('p', {}, !last.out ? t('The votes were equal.', 'Codadku way sinnaayeen.') : last.liar ? t('Well seen.', 'Si fiican ayaad u aragteen.') : t('An innocent player is out.', 'Qof aan dambi lahayn ayaa baxay.')),
      last.out && h('div', { className: 'turned' }, rolecard(last.liar ? 'imposter' : 'citizen', { text: false })), votes(c, last.votes), skip(c)];
  },
  guess: (c) => {
    const { g, me, name, act } = c;
    return g.guesser === me ? [h('h1', {}, t('Last chance: which word was it?', 'Fursad ugu dambaysa: eraygu muxuu ahaa?')), h('div', { className: 'options' }, g.options.map((word, at) => button(say([word.en, word.so]), () => act({ at }), { look: ['sky', 'yellow', 'mint', 'lilac'][at % 4], className: 'option' })))]
      : [h('h1', {}, t(`${name(g.guesser)} is caught`, `${name(g.guesser)} waa la qabtay`)), h('p', {}, t('But naming the word now would still win the game.', 'Laakiin haddii uu erayga garto weli wuu guulaysan karaa.')), h('div', { className: 'turned' }, rolecard('imposter', { text: false })), dots()];
  },
  end: ({ g, name }) => [
    h('h1', {}, g.won === 'liars' ? (g.guess ? t('The imposter named the word and wins!', 'Imposter-ku erayga wuu gartay, wuuna guulaystay!') : t('The imposter wins!', 'Imposter-ka ayaa guulaystay!')) : t('The imposter was caught!', 'Imposter-ka waa la qabtay!')),
    h('div', { className: 'pair' }, rolecard('citizen', { word: g.word }), h('div', {}, rolecard('imposter', { text: false }), h('p', {}, list(g.liars.map(name))))),
  ],
};
/** More than half of the players want to vote now. */
const enough = (c) => c.g.alive.includes(c.me) && h('div', { className: 'row' }, button(c.g.done.includes(c.me) ? t('You are ready to vote', 'Waxaad diyaar u tahay codka') : t('Let us vote', 'Aan codaynno'), () => c.act({ do: 'enough' }), { look: 'gold', disabled: c.g.done.includes(c.me) }), skip(c, t('Vote now', 'Hadda codee')), waiting(c));

// ---------- Werewolf and Mafia ----------

const ASKS = {
  wolf: [['Who is the victim tonight?', 'Yaa caawa dhibbane ah?'], (name) => t(`Choose ${name}`, `${name} dooro`)],
  seer: [['Who do you want to look at?', 'Yaad eegaysaa?'], (name) => t(`Look at ${name}`, `${name} eeg`)],
  detective: [['Who do you want to check?', 'Yaad baadhaysaa?'], (name) => t(`Check ${name}`, `${name} baadh`)],
  knight: [['Who do you want to protect?', 'Yaad ilaalinaysaa?'], (name) => t(`Protect ${name}`, `${name} ilaali`)],
  doctor: [['Who do you want to save?', 'Yaad badbaadinaysaa?'], (name) => t(`Save ${name}`, `${name} badbaadi`)],
};
ASKS.mafia = ASKS.wolf;
ASKS.boss = ASKS.wolf;
const evilName = ({ view }) => (view.game === 'mafia' ? ['mafia', 'mafia'] : ['a wolf', 'yeey']);
const nightCard = (c) => h('div', {}, rolecard(c.g.role), c.g.evil && h('p', { className: 'hint' }, Object.keys(c.g.known).filter((id) => id !== c.me && ['wolf', 'mafia', 'boss'].includes(c.g.known[id])).length
  ? t(`On your side: ${list(Object.keys(c.g.known).filter((id) => id !== c.me && ['wolf', 'mafia', 'boss'].includes(c.g.known[id])).map(c.name))}.`, `Waxaa kula jira: ${list(Object.keys(c.g.known).filter((id) => id !== c.me && ['wolf', 'mafia', 'boss'].includes(c.g.known[id])).map(c.name))}.`) : t('You are alone.', 'Keligaa ayaad tahay.')));
/** What the Seer or the Detective has found until now. */
const looks = (c) => c.g.looks?.length > 0 && h('ul', { className: 'looks' }, c.g.looks.map(({ id, evil }) => h('li', { className: evil ? 'evil' : '' }, face(id), h('b', {}, c.name(id)), h('span', {}, evil ? t(`is ${evilName(c)[0]}`, `waa ${evilName(c)[1]}`) : c.view.game === 'mafia' ? t('looks innocent', 'dambi ma muuqdo') : t('is not a wolf', 'yeey ma aha')))));
const table = (c) => h('ul', { className: 'around' }, c.view.players.map(({ id, name, on }) => {
  const dead = !c.g.alive.includes(id);
  return h('li', { key: id, className: `${dead ? 'gone' : ''} ${on ? '' : 'away'} ${id === c.me ? 'me' : ''}` }, face(id), h('span', {}, name), c.g.known[id] && h('small', {}, say(ROLES[c.g.known[id]].name)));
}));
const fallen = (c, id) => h('div', { className: 'turned' }, rolecard(c.g.known[id], { text: false }));

const night = {
  title: ({ g, view }) => (view.stage === 'card' ? '' : ['talk', 'vote', 'result', 'dawn'].includes(view.stage) ? t(`Day ${g.day}`, `Maalinta ${g.day}`) : t(`Night ${g.day}`, `Habeenka ${g.day}`)),
  card: (c) => (c.g.role ? secret(c, nightCard(c)) : waiting(c)),
  night: (c) => {
    const { g, me, act, name } = c;
    if (!g.awake) return [h('div', { className: 'sleep', 'aria-hidden': 'true' }, h('i')), h('h1', {}, t('Everyone sleeps', 'Qof kasta wuu hurdaa')), h('p', {}, t('Some of you are awake. Keep looking at your phone, so that nobody knows who.', 'Qaarkiin way soo jeedaan. Telefoonkaaga sii eeg, si aan cidna u ogaan cidda.')), table(c)];
    const [question, verb] = ASKS[g.role];
    const looker = ['seer', 'detective'].includes(g.role);
    const ids = g.alive.filter((id) => !(g.evil && ['wolf', 'mafia', 'boss'].includes(g.known[id])) && !(looker && (id === me || g.looks?.some((look) => look.id === id))) && id !== g.kept);
    const marks = g.picks ? Object.entries(g.picks).reduce((out, [by, whom]) => ({ ...out, [whom]: [out[whom], by === me ? t('you', 'adiga') : name(by)].filter(Boolean).join(', ') }), {}) : {};
    if (looker && g.mine) { const last = g.looks.at(-1); return [h('h1', {}, last.evil ? t(`${name(last.id)} is ${evilName(c)[0]}!`, `${name(last.id)} waa ${evilName(c)[1]}!`) : c.view.game === 'mafia' ? t(`${name(last.id)} looks innocent`, `${name(last.id)} dambi kama muuqdo`) : t(`${name(last.id)} is not a wolf`, `${name(last.id)} yeey ma aha`)), h('p', {}, t('Think well about when you say it.', 'Si fiican uga fikir goorta aad sheegayso.')), looks(c)]; }
    return [h('h1', {}, say(question)), g.kept && h('p', {}, t(`Not ${name(g.kept)} again.`, `${name(g.kept)} mar kale maya.`)), choose(c, { ids, mine: g.mine, verb, marks, act: (id) => act({ do: 'pick', id }) }), looks(c), mycard(c, () => nightCard(c))];
  },
  dawn: (c) => {
    const { g: { news }, name } = c;
    return news.died ? [h('h1', {}, t(`${name(news.died)} did not wake up`, `${name(news.died)} ma soo toosin`)), fallen(c, news.died), skip(c)]
      : [h('div', { className: 'sunrise', 'aria-hidden': 'true' }, h('i')), h('h1', {}, t('Everyone woke up', 'Qof kasta wuu soo toosay')), h('p', {}, news.saved ? t('Someone was attacked, but was protected in time.', 'Qof baa la weeraray, laakiin waqtigii saxda ahaa ayaa la ilaaliyay.') : t('It was a quiet night.', 'Habeen deggan ayuu ahaa.')), skip(c)];
  },
  talk: (c) => [h('h1', {}, t('Who do you not trust?', 'Yaadan ku kalsoonayn?')), table(c), looks(c), h('div', { className: 'row' }, enough(c), c.g.role && mycard(c, () => nightCard(c)))],
  vote: (c) => [h('h1', {}, t('Who has to go?', 'Yaa baxaya?')), c.g.role === 'king' && c.g.alive.includes(c.me) && h('p', {}, t('You are the King. Your vote counts twice.', 'Adigu Boqor baad tahay. Codkaagu waa laba.')), c.g.alive.includes(c.me) ? vote(c) : table(c), waiting(c)],
  result: (c) => {
    const { g: { last, known }, name } = c;
    return [h('h1', {}, last.out ? t(`${name(last.out)} was: ${say(ROLES[known[last.out]].name)}`, `${name(last.out)} wuxuu ahaa: ${say(ROLES[known[last.out]].name)}`) : t('Nobody has to go', 'Cidna ma baxayso')), last.out ? fallen(c, last.out) : h('p', {}, t('The votes were equal.', 'Codadku way sinnaayeen.')), votes(c, last.votes), skip(c)];
  },
  end: ({ view, g, name }) => [
    h('h1', {}, g.won === 'evil' ? (view.game === 'mafia' ? t('The mafia win!', 'Mafiada ayaa guulaysatay!') : t('The wolves win!', 'Yeeyda ayaa guulaysatay!')) : view.game === 'mafia' ? t('The citizens win!', 'Shacabka ayaa guulaystay!') : t('The village wins!', 'Tuulada ayaa guulaysatay!')),
    h('ul', { className: 'reveal' }, Object.entries(g.known).map(([id, role]) => h('li', {}, rolecard(role, { text: false }), h('b', {}, name(id))))),
  ],
};

// ---------- Two Truths, One Lie ----------

const LETTERS = ['A', 'B', 'C'];
const lies = {
  title: ({ g }) => (g.n ? t(`Player ${g.n} of ${g.total}`, `Qofka ${g.n} ee ${g.total}`) : ''),
  write: (c) => {
    const { g, act, ui, paint, view } = c;
    if (g.wrote || !view.seated) return [h('h1', {}, t('Waiting for the others', 'Dadka kale ayaa la sugayaa')), waiting(c, view.players.map(({ id }) => id))];
    return [h('h1', {}, t('Two are true, one is a lie', 'Laba waa run, midna waa been')), h('p', {}, t('Write three short things about yourself. Then mark the lie.', 'Saddex wax oo gaagaaban oo adiga kugu saabsan qor. Kadib beenta calaamadi.')),
      h('form', { className: 'stories', onsubmit: (event) => { event.preventDefault(); act({ do: 'write', lines: [0, 1, 2].map((i) => event.target.elements[`line${i}`].value), lie: ui.lie }); } },
        [['I have been on a boat at night', 'Habeen ayaan doon raacay'], ['I can cook rice for 20 people', 'Bariis 20 qof ku filan ayaan karin karaa'], ['I have never seen snow', 'Weligay baraf ma arag']].map((example, i) => h('div', { className: ui.lie === i ? 'lie' : '' },
          h('input', { name: `line${i}`, maxlength: 90, autocomplete: 'off', placeholder: say(example), 'aria-label': t(`Story ${i + 1}`, `Sheekada ${i + 1}`) }),
          h('button', { type: 'button', 'aria-pressed': String(ui.lie === i), onclick: () => { ui.lie = i; paint(); } }, t('The lie', 'Beenta')))),
        h('button', { type: 'submit', className: 'key red big' }, t('Ready', 'Diyaar'))),
      waiting(c, view.players.map(({ id }) => id))];
  },
  vote: (c) => {
    const { g, me, name, act, view } = c;
    return [h('h1', {}, g.by === me ? t('They are looking for your lie', 'Beentaada ayay raadinayaan') : t(`Which one is ${name(g.by)}'s lie?`, `Tee baa beenta ${name(g.by)} ah?`)),
      h('div', { className: 'lines' }, g.lines.map((text, at) => h('button', { type: 'button', disabled: g.by === me || !view.seated, 'aria-pressed': String(g.mine === at), onclick: () => act({ do: 'vote', at }) }, h('b', {}, LETTERS[at]), h('span', {}, text)))),
      waiting(c, view.players.map(({ id }) => id).filter((id) => id !== g.by))];
  },
  show: (c) => {
    const { g, me, name } = c;
    const fooled = Object.entries(g.votes).filter(([, at]) => at !== g.lie).map(([id]) => name(id));
    return [h('h1', {}, g.mine === null || g.by === me ? t(`The lie was ${LETTERS[g.lie]}`, `Beentu waxay ahayd ${LETTERS[g.lie]}`) : g.mine === g.lie ? t('You found the lie!', 'Beentii waad heshay!') : t('You were fooled!', 'Waa lagu khalday!')),
      h('div', { className: 'lines' }, g.lines.map((text, at) => h('div', { className: at === g.lie ? 'islie' : 'true' }, h('b', {}, LETTERS[at]), h('span', {}, text), h('small', {}, at === g.lie ? t('Lie', 'Been') : t('True', 'Run'))))),
      h('p', {}, fooled.length ? t(`${name(g.by)} fooled ${list(fooled)}.`, `${name(g.by)} wuxuu khalday ${list(fooled)}.`) : t('Nobody was fooled.', 'Cidna lama khaldin.')), ranking(c, 5), skip(c)];
  },
};

// ---------- Questions ----------

const LOOKS = ['sky', 'yellow', 'mint', 'lilac'];
const TEAMS = [['Blue', 'Buluug'], ['Red', 'Casaan']];
const teams = ({ g, me }) => g.teams && h('div', { className: 'teams' }, [0, 1].map((team) => h('p', { className: `team${team} ${g.teams[me] === team ? 'mine' : ''}` }, h('span', {}, say(TEAMS[team]), g.teams[me] === team && h('small', {}, t('your team', 'kooxdaada'))), h('b', {}, g.sums[team]))));
const quiz = {
  title: ({ g, view }) => (view.stage === 'pairs' ? t(`Round ${g.at}`, `Wareegga ${g.at}`) : t(`Question ${g.n + 1} of ${g.total}`, `Su'aasha ${g.n + 1} ee ${g.total}`)),
  pairs: ({ g, me, name }) => [h('h1', {}, g.alive.includes(me) ? (g.free === me ? t('You go on without a match', 'Kulan la\'aan ayaad u gudubtay') : t('Your next match', 'Kulankaaga xiga')) : t('The next matches', 'Kulamada xiga')),
    h('ul', { className: 'matches' }, g.pairs.map((pair) => h('li', { className: pair.includes(me) ? 'me' : '' }, h('span', {}, face(pair[0]), name(pair[0])), h('b', {}, 'VS'), h('span', {}, face(pair[1]), name(pair[1])))), g.free && h('li', { className: 'free' }, t(`${name(g.free)} has no match and goes on`, `${name(g.free)} kulan ma laha, wuuna gudbayaa`)))],
  ask: (c) => {
    const { g, act, ui, paint, view } = c;
    const { text, options } = say([g.question.en, g.question.so]);
    const mine = g.mine ?? ui.sent ?? null;
    return [teams(c), h('h1', { className: 'question' }, text),
      g.plays ? h('div', { className: 'options' }, options.map((option, at) => button([h('small', {}, at + 1), h('span', {}, option)], () => { ui.sent = at; act({ choice: at }); sound.press(at + 1); paint(); }, { look: LOOKS[at], className: `option ${mine === at ? 'chosen' : ''}`, disabled: mine !== null })))
        : h('div', { className: 'options' }, options.map((option, at) => h('p', { className: `key ${LOOKS[at]} option` }, h('span', {}, option)))),
      view.max > 1 && g.of > 1 && h('p', { className: 'waiting' }, t(`${g.done} of ${g.of} have answered`, `${g.done} ka mid ah ${g.of} way jawaabeen`))];
  },
  show: (c) => {
    const { g, view, me } = c;
    const { text, options } = say([g.question.en, g.question.so]);
    const gained = view.players.find(({ id }) => id === me)?.gained;
    const right = g.mine === g.right;
    return [teams(c), h('h1', { className: right ? 'good' : g.plays ? 'bad' : '' }, !g.plays ? t('The answer', 'Jawaabta') : g.mine === null ? t('Too late', 'Waqtigii wuu dhammaaday') : right ? t(`Right! +${gained}`, `Sax! +${gained}`) : t('Wrong', 'Khalad')),
      right && g.streak >= 2 && h('p', { className: 'streak' }, t(`${g.streak} in a row`, `${g.streak} isku xigta`)),
      h('p', { className: 'asked' }, text),
      h('div', { className: 'options' }, options.map((option, at) => h('p', { className: `key option ${at === g.right ? 'mint right' : at === g.mine ? 'red' : 'dim'}` }, h('span', {}, option)))),
      view.max > 1 && view.players.length > 1 && !g.teams && ranking(c, 5), skip(c)];
  },
  end: ({ view, g, name, me }) => {
    const [first] = view.players;
    if (view.game === 'solo') return h('h1', {}, t(`${first?.score ?? 0} points`, `${first?.score ?? 0} dhibcood`));
    if (view.game === 'teams') { const [a, b] = g.sums; return h('h1', {}, a === b ? t(`A draw: ${a} to ${b}`, `Barbaro: ${a} iyo ${b}`) : t(`${TEAMS[Number(b > a)][0]} wins, ${Math.max(a, b)} to ${Math.min(a, b)}`, `${TEAMS[Number(b > a)][1]} ayaa guulaystay, ${Math.max(a, b)} iyo ${Math.min(a, b)}`)); }
    if (view.game === 'cup' && g.alive[0]) return [h('h1', {}, g.alive[0] === me ? t('The cup is yours!', 'Koobka adigaa leh!') : t(`${name(g.alive[0])} wins the cup!`, `${name(g.alive[0])} ayaa koobka qaaday!`))];
    return null;
  },
};

// ---------- Number Hunt ----------

const ROWS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'send'];
/** Keys for a number from 1 to 100. */
function pad({ ui, paint }, send, label) {
  const press = (key) => {
    sound.press(key === 'back' ? '*' : key === 'send' ? '#' : key);
    if (key === 'back') ui.text = (ui.text ?? '').slice(0, -1);
    else if (key === 'send') { if (ui.text) send(Number(ui.text)); ui.text = ''; } else { const next = Number(`${ui.text ?? ''}${key}`); if (next >= 1 && next <= 100) ui.text = String(next); }
    paint();
  };
  return h('div', { className: 'padbox', tabindex: 0, ref: (node) => node.focus({ preventScroll: true }), onkeydown: (event) => { const key = { Backspace: 'back', Enter: 'send' }[event.key] ?? event.key; if (ROWS.includes(key)) { event.preventDefault(); press(key); } } },
    h('output', {}, ui.text || '?'),
    h('div', { className: 'pad' }, ROWS.map((key) => button(key === 'back' ? '⌫' : key === 'send' ? label : key, () => press(key), { tabindex: -1, look: key === 'send' ? 'red' : 'plain', 'aria-label': key === 'back' ? t('Delete', 'Tirtir') : null }))));
}
const guesses = ({ g, name }) => h('ul', { className: 'guesses', 'aria-live': 'polite' }, g.guesses.slice(0, 6).map(({ id, whose, value, hint }) => h('li', { className: hint }, h('span', {}, t(`${name(id)} to ${name(whose)}`, `${name(id)} ilaa ${name(whose)}`)), h('b', {}, value), h('small', {}, hint === 'up' ? t('higher', 'ka weyn') : hint === 'down' ? t('lower', 'ka yar') : t('found!', 'waa kan!')))));
const range = (pair) => h('p', { className: 'range' }, h('b', {}, pair[0]), h('span', {}, t('to', 'ilaa')), h('b', {}, pair[1]));
const hunt = {
  title: ({ g }) => (g.round ? t(`Round ${g.round}`, `Wareegga ${g.round}`) : ''),
  hide: (c) => (c.g.mine || !c.view.seated ? [h('h1', {}, t('Waiting for the others', 'Dadka kale ayaa la sugayaa')), c.g.mine && h('p', { className: 'myword' }, t('Your number is ', 'Tiradaadu waa '), h('b', {}, c.g.mine)), waiting(c, c.view.players.map(({ id }) => id))]
    : [h('h1', {}, t('Hide a number', 'Tiro qari')), h('p', {}, t('From 1 to 100. Nobody else sees it.', '1 ilaa 100. Cid kale ma arkayso.')), pad(c, (value) => c.act({ value }), t('Hide', 'Qari'))]),
  turn: (c) => {
    const { g, me, name, view, act } = c;
    const whose = g.order[(g.order.indexOf(g.turn) + 1) % g.order.length];
    const mine = g.turn === me;
    return [h('h1', {}, mine ? t(`What is ${name(whose)}'s number?`, `Tirada ${name(whose)} waa immisa?`) : t(`${name(g.turn)} guesses ${name(whose)}'s number`, `${name(g.turn)} ayaa qiyaasaya tirada ${name(whose)}`)),
      g.found.length > 0 && h('p', { className: 'outside' }, t(`${list(g.found.map(name))} found it. The others get their last turn.`, `${list(g.found.map(name))} wuu helay. Kuwa kale fursad ugu dambaysa ayay haystaan.`)),
      range(g.range[whose]), mine && pad(c, (value) => act({ value }), t('Guess', 'Qiyaas')),
      view.seated && h('p', { className: 'myword' }, t('Your number is ', 'Tiradaadu waa '), h('b', {}, g.mine)), guesses(c)];
  },
  end: ({ g, name }) => [h('h1', {}, g.found?.length ? t(`${list(g.found.map(name))} found the number!`, `${list(g.found.map(name))} ayaa tirada helay!`) : t('Nobody found a number', 'Cidna tiro ma helin')),
    h('ul', { className: 'numbers' }, Object.entries(g.numbers ?? {}).map(([id, value]) => h('li', {}, face(id), h('span', {}, name(id)), h('b', {}, value))))],
};

// ---------- Bluff ----------

const SUITS = { s: '♠', h: '♥', d: '♦', c: '♣' };
const ONE = { A: ['Ace', 'Yeeke'], J: ['Jack', 'Jack'], Q: ['Queen', 'Queen'], K: ['King', 'King'] };
const rank = (r) => (ONE[r] ? say(ONE[r]) : r);
const playing = (r, s) => [h('b', {}, r), h('i', {}, SUITS[s])];
const counts = ({ g, name, me, view }) => h('ul', { className: 'around' }, (g.order ?? Object.keys(g.counts)).map((id) => h('li', { key: id, className: `${id === g.turn ? 'turn' : ''} ${id === me ? 'me' : ''} ${view.players.find((player) => player.id === id)?.on ? '' : 'away'}` }, face(id), h('span', {}, name(id)), h('small', {}, t(`${g.counts[id]} cards`, `${g.counts[id]} turub`)))));
const hand = (c, pick) => c.g.hand.length > 0 && h('div', { className: 'hand' }, c.g.hand.map(({ r, s }) => h('button', { key: r + s, type: 'button', className: `playing ${'hd'.includes(s) ? 'redsuit' : ''}`, disabled: !pick, 'aria-pressed': String(Boolean(c.ui.cards?.has(r + s))), onclick: () => pick(r + s), 'aria-label': `${rank(r)} ${SUITS[s]}` }, playing(r, s))));
const pile = ({ g }) => h('p', { className: 'pile' }, h('i', { 'aria-hidden': 'true' }), t(`${g.pile} cards on the pile`, `${g.pile} turub ayaa tuulmada ku jira`));
const bluff = {
  title: () => '',
  turn: (c) => {
    const { g, me, name, ui, paint, act } = c;
    const mine = g.turn === me;
    ui.cards ??= new Set();
    const pick = (card) => { if (ui.cards.has(card)) ui.cards.delete(card); else if (ui.cards.size < 4) ui.cards.add(card); sound.press(2); paint(); };
    return [h('h1', {}, mine ? t(`Your turn: play ${rank(g.rank)}`, `Markaaga: dhig ${rank(g.rank)}`) : t(`${name(g.turn)} has to play ${rank(g.rank)}`, `${name(g.turn)} waa inuu dhigaa ${rank(g.rank)}`)), counts(c), pile(c),
      mine && h('p', {}, t(`Choose 1 to 4 cards. They should all be ${rank(g.rank)}. Or lie.`, `1 ilaa 4 turub dooro. Waa inay dhammaan noqdaan ${rank(g.rank)}. Ama been sheeg.`)),
      hand(c, mine && pick), mine && button(ui.cards.size ? t(`Lay down ${ui.cards.size} × ${rank(g.rank)}`, `Dhig ${ui.cards.size} × ${rank(g.rank)}`) : t('Choose your cards', 'Turubkaaga dooro'), () => act({ cards: [...ui.cards] }), { look: 'red', className: 'big', disabled: !ui.cards.size })];
  },
  call: (c) => {
    const { g, me, name, act, view } = c;
    return [h('h1', {}, g.last.by === me ? t('Do they believe you?', 'Ma ku rumaysan yihiin?') : t(`${name(g.last.by)} says: ${g.last.n} × ${rank(g.last.rank)}`, `${name(g.last.by)} wuxuu leeyahay: ${g.last.n} × ${rank(g.last.rank)}`)),
      h('div', { className: 'laid' }, Array.from({ length: g.last.n }, () => h('i', { className: 'playing back' }))),
      view.seated && g.last.by !== me && h('div', { className: 'row two' }, button(t('Liar!', 'Been!'), () => act({ do: 'call' }), { look: 'red', className: 'big' }), button(g.passed ? t('You believe it', 'Waad rumaysay') : t('I believe it', 'Waan rumaysanahay'), () => act({ do: 'pass' }), { className: 'big', disabled: g.passed })), counts(c), hand(c)];
  },
  show: (c) => {
    const { g, name } = c;
    return [h('h1', { className: g.lied ? 'bad' : 'good' }, g.lied ? t(`${name(g.last.by)} lied!`, `${name(g.last.by)} been buu sheegay!`) : t(`${name(g.last.by)} told the truth`, `${name(g.last.by)} run buu sheegay`)),
      h('div', { className: 'laid' }, g.cards.map(({ r, s }) => h('i', { className: `playing ${'hd'.includes(s) ? 'redsuit' : ''}` }, playing(r, s)))),
      h('p', {}, t(`${name(g.caller)} called it. ${name(g.taker)} takes ${g.took} cards.`, `${name(g.caller)} ayaa yidhi been. ${name(g.taker)} ayaa ${g.took} turub qaadanaya.`)), skip(c)];
  },
  end: ({ g, name, view }) => { const first = view.players[0]; return h('h1', {}, g.counts?.[first?.id] === 0 ? t(`${name(first.id)} has no cards left!`, `${name(first.id)} turub uma hadhin!`) : t(`${name(first?.id)} wins!`, `${name(first?.id)} ayaa guulaystay!`)); },
};

// ---------- Truth or Dare ----------

/** The players in a circle, and a bottle that turns to one of them. */
const bottle = ({ view, g }) => {
  const ring = view.players.filter(({ on, id }) => on || id === g.who);
  const at = Math.max(0, ring.findIndex(({ id }) => id === g.who));
  const angle = (i) => (360 / ring.length) * i;
  return h('div', { className: `ring ${ring.length > 12 ? 'many' : ''}`, 'aria-hidden': 'true' }, ring.map(({ id, name }, i) => h('span', { key: id, className: id === g.who ? 'pointed' : '', style: `--at:${angle(i)}deg` }, face(id), h('small', {}, name))),
    h('b', { key: g.n, className: 'bottle', style: `--to:${1440 + angle(at)}deg` }, h('svg', { viewBox: '0 0 60 200' }, h('path', { className: 'glass', d: 'M12 190V96C12 76 21 70 21 52V20H39V52C39 70 48 76 48 96V190Q30 200 12 190Z' }), h('path', { className: 'tag', d: 'M12 116H48V160H12Z' }), h('path', { className: 'cap', d: 'M19 4H41V20H19Z' }))));
};
const dare = {
  title: ({ g }) => t(`Turn ${g.n} of ${g.total}`, `Markii ${g.n} ee ${g.total}`),
  spin: (c) => [h('h1', {}, t('The bottle is turning', 'Dhaladu way wareegaysaa')), bottle(c)],
  choose: (c) => (c.g.who === c.me ? [h('h1', {}, t('It is you! Truth or dare?', 'Waa adiga! Run mise ficil?')), h('div', { className: 'row two' }, button(t('Truth', 'Run'), () => c.act({ kind: 'truth' }), { look: 'sky', className: 'big' }), button(t('Dare', 'Ficil'), () => c.act({ kind: 'dare' }), { look: 'red', className: 'big' }))]
    : [h('h1', {}, t(`${c.name(c.g.who)} is choosing`, `${c.name(c.g.who)} ayaa dooranaya`)), dots()]),
  play: (c) => {
    const { g, me, name, act, view } = c;
    return [h('p', { className: 'ask' }, g.who === me ? t('For you', 'Adiga') : name(g.who), ': ', g.kind === 'truth' ? t('Truth', 'Run') : t('Dare', 'Ficil')), h('h1', { className: `task ${g.kind}` }, say([g.text.en, g.text.so])),
      g.who === me ? h('p', {}, t('Write it in the chat or say it out loud. The others decide whether you did it.', 'Wada hadalka ku qor ama si cod ah u dheh. Kuwa kale ayaa go\'aaminaya inaad samaysay.'))
        : view.seated && [h('p', {}, t(`Did ${name(g.who)} do it?`, `${name(g.who)} ma sameeyay?`)), h('div', { className: 'row two' }, button(t('Yes', 'Haa'), () => act({ yes: true }), { look: 'mint', className: `big ${g.mine === true ? 'chosen' : ''}` }), button(t('No', 'Maya'), () => act({ yes: false }), { className: `big ${g.mine === false ? 'chosen' : ''}` }))],
      h('p', { className: 'waiting' }, t(`${g.yes} yes, ${g.no} no`, `${g.yes} haa, ${g.no} maya`)), skip(c, t('Next turn', 'Marka xigta'))];
  },
};

// ---------- All games ----------

const GAME = { imposter, werewolf: night, mafia: night, lies, quiz, solo: quiz, duel: quiz, teams: quiz, cup: quiz, hunt, bluff, dare };

export function play(c) {
  const game = GAME[c.view.game];
  return [head(c, game.title(c)), outside(c), game[c.view.stage]?.(c)];
}

function ranking({ view, me }, most) {
  const at = view.players.findIndex(({ id }) => id === me);
  const rows = view.players.slice(0, most).map((player, i) => [player, i]);
  if (at >= most) rows.push([view.players[at], at]);
  return h('ol', { className: 'ranking' }, rows.map(([player, i]) => h('li', { key: player.id, className: `${player.id === me ? 'me' : ''} ${player.on ? '' : 'away'}` }, h('b', {}, ['cup', 'hunt'].includes(view.game) ? i + 1 : 1 + view.players.findIndex(({ score }) => score === player.score)), face(player.id), h('span', {}, player.name), view.phase === 'play' && player.gained > 0 && h('small', {}, `+${player.gained}`), h('strong', {}, number(player.score)))));
}

const confetti = () => h('div', { className: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: 40 }, (_, i) => h('i', { style: `left:${(i * 37) % 100}%;background:${['#f2c14e', '#e5484d', '#5fe0ae', '#58b4ff'][i % 4]};animation-delay:${(i * 83) % 900}ms;--turn:${(i * 97) % 720}deg` })));

/** The best of all. Two with the same points share the first place. */
function winners({ view: { players }, me }) {
  const best = players.filter(({ score }) => score > 0 && score === players[0].score);
  if (!best.length) return t('The game is over', 'Ciyaartu way dhammaatay');
  if (best.length > 3) return t(`${best.length} players share the first place`, `${best.length} qof ayaa kaalinta koowaad wadaaga`);
  if (best.length > 1) return t(`${list(best.map(({ name }) => name))} win!`, `${list(best.map(({ name }) => name))} ayaa guulaystay!`);
  return best[0].id === me ? t('You win!', 'Adigaa guulaystay!') : t(`${best[0].name} wins!`, `${best[0].name} ayaa guulaystay!`);
}

/** Who won, every secret, the points, and what it paid. */
export function end(c) {
  const { view, g, me, name, host, send, app } = c;
  const mine = view.players.find(({ id }) => id === me);
  const first = view.players[0];
  const alone = view.max === 1;
  const won = !alone && !view.stopped && mine && mine.score > 0 && mine.score === first.score;
  const title = view.stopped ? null : GAME[view.game].end?.(c);
  return [
    won && confetti(),
    view.stopped && h('p', {}, t('The host stopped the game.', 'Hoggaamiyaha ayaa ciyaarta joojiyay.')),
    title ?? h('h1', {}, winners(c)),
    mine?.won && mine.score > 0 && h('p', { className: 'won' }, mine.won.coins ? `+${number(mine.won.coins)} Coins` : t('You have all Coins for today', 'Coins-ka maanta waad dhammaysatay'), mine.won.iq ? t(` and +${mine.won.iq} IQ`, ` iyo +${mine.won.iq} IQ`) : ''),
    !alone && ranking(c, 30),
    h('div', { className: 'row' }, host ? button(alone ? t('Once more', 'Mar kale') : t('Play again', 'Mar kale ciyaar'), () => send({ t: 'again' }), { look: 'red', className: 'big' }) : h('p', { className: 'wait' }, t(`${name(view.host)} opens the next game`, `${name(view.host)} ayaa ciyaarta xigta furaya`), dots()),
      button(t('Leave', 'Ka bax'), () => app.go('/'), { look: 'line', className: 'big' })),
  ];
}
