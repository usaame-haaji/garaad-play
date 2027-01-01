import { h } from './draw.js';
import { number, t } from './lang.js';
import { ask, button, dialog, face, toast } from './parts.js';
import * as sound from './sound.js';

/** Asks for a nickname. Nothing else is asked: no phone number, no email, no password. */
export function enter(app, then, label = ['Play', 'Gal']) {
  return h('form', { key: 'enter', className: 'enter', onsubmit: async (event) => {
    event.preventDefault();
    const { name, adult } = event.target.elements;
    if (!adult.checked) { toast(t('Please confirm that you are 18 or older.', 'Marka hore xaqiiji inaad 18 jirsatay.')); adult.focus(); return; }
    if (await app.enter(name.value)) then();
  } },
  h('label', {}, t('Your nickname', 'Naanaystaada'), h('input', { name: 'name', maxlength: 14, autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', required: true, placeholder: t('For example Xamse', 'Tusaale: Xamse') })),
  h('label', { className: 'check' }, h('input', { type: 'checkbox', name: 'adult' }), h('span', {}, t('I am 18 or older', 'Waxaan jiraa 18 sano ama ka badan'))),
  h('button', { type: 'submit', className: 'key red big' }, t(...label)),
  h('p', { className: 'small' }, t('No phone number, no email and no password.', 'Lambar telefoon, email iyo password midna lama rabo.')));
}

export const signIn = (app, then = () => {}) => dialog(() => t('Choose a nickname', 'Naanays dooro'), (close) => enter(app, () => { close(); then(); }));

/** Who I am: the numbers, another name, the sound, and logging out. */
export function account(app) {
  dialog(() => t('Your player', 'Ciyaaryahankaaga'), (close) => app.me && [
    h('div', { className: 'who' }, face(app.me.id, 'large'), h('strong', {}, app.me.name)),
    h('dl', { className: 'facts' }, [['IQ', app.me.iq], ['Coins', app.me.coins + app.me.bank], [t('Games', 'Ciyaaro'), app.me.games]].map(([name, value]) => h('div', {}, h('dt', {}, name), h('dd', {}, number(value))))),
    h('form', { className: 'inrow', onsubmit: async (event) => { event.preventDefault(); if (await app.enter(event.target.elements.name.value)) toast(t('Your name is changed', 'Magacaaga waa la beddelay')); } },
      h('input', { name: 'name', maxlength: 14, autocomplete: 'off', value: app.me.name, 'aria-label': t('Your nickname', 'Naanaystaada') }), h('button', { type: 'submit', className: 'key plain' }, t('Change name', 'Magaca beddel'))),
    button(sound.isOn() ? t('Turn the sound off', 'Codka dami') : t('Turn the sound on', 'Codka shid'), () => { sound.toggle(); app.paint(); }),
    button(t('Log out', 'Ka bax'), () => ask(['Log out?', 'Ma ka baxaysaa?'], ['Everything about this player is deleted: the name, the Coins, the IQ and the games. Next time you start as a new player.', 'Wax kasta oo ciyaaryahankan ku saabsan waa la tirtirayaa: magaca, Coins-ka, IQ-ga iyo ciyaaraha. Marka xigta qof cusub ayaad ku bilaabaysaa.'], ['Log out and delete', 'Ka bax oo tirtir'], async () => { if (await app.logOut()) close(); }), { look: 'line' }),
  ]);
}

/** The five digits of a room. A whole link may be pasted too. */
export const askCode = (app) => dialog(() => t('Enter a code', 'Code geli'), (close) => h('form', { className: 'codeform', onsubmit: (event) => {
  event.preventDefault();
  const { code } = event.target.elements;
  if (!/^\d{5}$/.test(code.value)) { toast(t('A code has 5 digits.', 'Code-ku waa 5 god.')); code.focus(); return; }
  close();
  app.go(`/r/${code.value}`);
} },
h('p', {}, t('The host of the room has it.', 'Hoggaamiyaha qolka ayaa haya.')),
h('input', {
  name: 'code', inputmode: 'numeric', autocomplete: 'off', maxlength: 5, placeholder: '00000', 'aria-label': t('The code, 5 digits', 'Code-ka, 5 god'),
  oninput: (event) => { event.target.value = event.target.value.replace(/\D/g, '').slice(0, 5); },
  onpaste: (event) => { const found = /(\d{5})\D*$/.exec(event.clipboardData?.getData('text') ?? ''); if (found) { event.preventDefault(); [, event.target.value] = found; } },
}),
h('button', { type: 'submit', className: 'key red big' }, t('Join the room', 'Ku biir qolka'))));
