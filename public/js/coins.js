import { h } from './draw.js';
import { number, say, t, waitText } from './lang.js';
import { GAMES } from './games.js';
import { button, cover, toast } from './parts.js';
import { enter } from './enter.js';
import { JOBS } from './words.js';
import * as sound from './sound.js';

/** The pocket, the bank, and how to earn. */
export function coins(app) {
  const does = async (wish, tell) => { const result = await app.act(wish); if (result) { toast(tell(result)); sound.good(); app.paint(); } };
  const move = (act) => (event) => {
    const amount = Number(event.target.closest('form').elements.amount.value.replace(/\D/g, ''));
    return does({ act, amount }, ({ moved }) => (act === 'put' ? t(`${number(moved)} Coins are in the bank`, `${number(moved)} Coins ayaa bangiga ku jira`) : t(`${number(moved)} Coins are in your pocket`, `${number(moved)} Coins ayaa jeebkaaga ku jira`)));
  };
  const wallet = () => {
    const { me } = app;
    return [
      h('dl', { className: 'facts' }, [[t('Pocket', 'Jeebka'), me.coins], [t('Bank', 'Bangiga'), me.bank], ['IQ', me.iq]].map(([name, value]) => h('div', {}, h('dt', {}, name), h('dd', {}, number(value))))),
      h('div', { className: 'split' },
        h('section', { className: 'panel' }, h('h2', {}, t('Earn', 'Kasbo')),
          button(me.workIn ? t(`Work again in ${waitText(me.workIn)}`, `Shaqo: ${waitText(me.workIn)} kadib`) : t('Go to work', 'Shaqo tag'), () => does({ act: 'work' }, ({ coins: paid, job }) => `${say(JOBS[job])}: +${paid} Coins`), { look: 'gold', disabled: me.workIn > 0 }),
          button(me.today ? t("Take today's gift", 'Hadiyadda maanta qaado') : t("You have today's gift", 'Hadiyadda waad qaadatay'), () => does({ act: 'today' }, ({ coins: gift, iq }) => t(`+${gift} Coins and +${iq} IQ`, `+${gift} Coins iyo +${iq} IQ`)), { look: 'gold', disabled: !me.today }),
          h('p', { className: 'small' }, t('Every game with your group pays too: 2 Coins for each point.', 'Ciyaar kasta oo kooxda aad la ciyaartana way bixinaysaa: 2 Coins dhibic kasta.'))),
        h('section', { className: 'panel' }, h('h2', {}, t('The bank', 'Bangiga')), h('p', {}, t('Nobody can rob Coins in the bank.', 'Coins-ka bangiga ku jira cidna ma dhici karto.')),
          h('form', { className: 'bank', onsubmit: (event) => event.preventDefault() }, h('input', { name: 'amount', inputmode: 'numeric', maxlength: 9, value: 100, 'aria-label': 'Coins' }), button(t('Put in', 'Dhig'), move('put'), { look: 'gold' }), button(t('Take out', 'La bax'), move('take'))))),
    ];
  };
  return {
    name: 'page',
    title: () => 'Coins, Garaad Play',
    render: () => [
      h('h1', {}, t('Your Coins', 'Coins-kaaga')),
      app.me ? wallet() : h('div', { className: 'panel narrow' }, h('p', {}, t('You start with 500 Coins.', '500 Coins ayaad ku bilaabaysaa.')), enter(app, () => app.paint())),
      h('section', {}, h('h2', {}, t('Risk them', 'Ku ciyaar')), h('div', { className: 'tiles small' }, Object.keys(GAMES).filter((id) => GAMES[id].alone).map((id) => h('a', { className: 'tile', href: `/g/${id}`, onclick: app.link }, cover(id), h('div', {}, h('h3', {}, say(GAMES[id].name))))))),
    ],
  };
}
