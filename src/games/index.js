/**
 * Every game for a room. A game is a plain object:
 *   min, max    how many can play
 *   settings    what the host can choose: { name: { options, start } }
 *   begin       called once, when the countdown is over
 *   act         a player does something
 *   due         the time of a stage is over
 *   gone, out   a player lost the line, or was removed
 *   talk        where a player may write now
 *   view        what one player may see. Secrets of others never go in here.
 */
import { quiz, solo, duel, teams, cup } from './quiz.js';
import { imposter } from './imposter.js';
import { werewolf, mafia } from './night.js';
import { lies } from './lies.js';
import { dare } from './dare.js';
import { hunt } from './hunt.js';
import { bluff } from './bluff.js';

export const GAMES = { imposter, werewolf, mafia, lies, quiz, duel, teams, cup, solo, hunt, bluff, dare };
