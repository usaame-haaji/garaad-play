import { h } from './draw.js';
import { t } from './lang.js';
import { SETTINGS, option } from './words.js';

export const OPTIONS = {
  quiz: { count: [5, 10, 15, 25], seconds: [10, 18, 30], topic: ['all', 'somalia', 'world', 'science', 'sport', 'faith', 'tech', 'sums'] },
  cup: { seconds: [10, 18, 30], topic: ['all', 'somalia', 'world', 'science', 'sport', 'faith', 'tech', 'sums'] },
  imposter: { topic: ['all', 'food', 'animals', 'places', 'things', 'people'], talk: [30, 60, 120, 180], hint: ['yes', 'no'] },
  night: { talk: [60, 120, 180, 300] },
  dare: { rounds: [5, 10, 20, 40] },
};
export const OF = { quiz: 'quiz', solo: 'quiz', duel: 'quiz', teams: 'quiz', cup: 'cup', imposter: 'imposter', werewolf: 'night', mafia: 'night', dare: 'dare' };

export const choices = (name, values, now, change) => h('div', { className: 'setting' }, h('h3', {}, t(...SETTINGS[name])), h('div', { className: 'choices', role: 'group', 'aria-label': t(...SETTINGS[name]) },
  values.map((value) => h('button', { type: 'button', 'aria-pressed': String(value === now), onclick: () => change(value) }, option(name, value)))));

/** What the host can choose for this game. */
export const settings = (game, set, change) => Object.entries(OPTIONS[OF[game]] ?? {}).map(([name, values]) => choices(name, values, set[name], (value) => change({ set: { [name]: value } })));
