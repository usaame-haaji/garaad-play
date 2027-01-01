/** What the server says in one word, and the names of what can be chosen. */
import { number, t, waitText } from './lang.js';

const OOPS = {
  'name-short': ['A nickname needs at least 2 letters.', 'Naanaystu waa inay ka kooban tahay ugu yaraan 2 xaraf.'],
  'name-bad': ['That nickname is not allowed. Choose another one.', 'Naanaystaas lama oggola. Mid kale dooro.'],
  'name-taken': ['Someone already has this nickname. Choose another one.', 'Naanaystan qof kale ayaa haysta. Mid kale dooro.'],
  adult: ['This game is for people of 18 and older.', 'Ciyaartan waxaa loogu talagalay dadka 18 jir iyo ka weyn.'],
  who: ['Choose a nickname first.', 'Marka hore naanays qor.'],
  busy: ['Many people are coming in. Try again in a minute.', 'Dad badan ayaa hadda soo galaya. Daqiiqo kadib isku day.'],
  poor: ['You do not have enough Coins.', 'Coins kugu filan ma haysid.'],
  bet: ['Bet 10 to 50,000 Coins.', 'Dhig 10 ilaa 50,000 Coins.'],
  slow: ['Wait a moment.', 'Yara sug.'],
  amount: ['Write how many Coins.', 'Qor inta Coins ah.'],
  whom: ['This player is not here any more.', 'Qofkaas lama helin.'],
  'today-done': ['You have today\'s gift already. Come back tomorrow.', 'Hadiyadda maanta waad qaadatay. Berri soo noqo.'],
  'mine-empty': ['Open a tile first.', 'Marka hore hal god fur.'],
  'mine-none': ['That game is over.', 'Ciyaartaas way dhammaatay.'],
  'tower-none': ['That game is over.', 'Ciyaartaas way dhammaatay.'],
  'tower-first': ['Climb one floor first.', 'Marka hore hal dabaq fuul.'],
  tile: ['That tile is open already.', 'Godkaas waa furan yahay.'],
  outside: ['Choose a number from 1 to 100.', 'Dooro tiro u dhaxaysa 1 iyo 100.'],
  offline: ['No internet. Try again.', 'Internet-ka ayaa go\'an. Mar kale isku day.'],
  few: ['Too few players for this game.', 'Dadku way ku yar yihiin ciyaartan.'],
  many: ['Too many players for this game.', 'Dadku way ku badan yihiin ciyaartan.'],
  'the-word': ['You may not write the word itself.', 'Erayga laftiisa ma qori kartid.'],
  'same-guard': ['You protected this player last night. Choose someone else.', 'Qofkan xalay ayaad ilaalisay. Mid kale dooro.'],
  three: ['Write all three stories and mark the lie.', 'Saddexda sheeko qor oo beenta calaamadi.'],
};
export function oops({ error, left, name }) {
  if (error === 'work-wait') return t(`You are tired. Work again in ${waitText(left)}.`, `Waad daallan tahay. Soo noqo ${waitText(left)} kadib.`);
  if (error === 'mine-wait') return t(`The next field opens in ${waitText(left)}.`, `Garoonka xiga wuxuu furmayaa ${waitText(left)} kadib.`);
  if (error === 'rob-wait') return t(`The police are looking for you. Try again in ${waitText(left)}.`, `Booliisku way ku raadinayaan. Isku day ${waitText(left)} kadib.`);
  if (error === 'rob-poor') return t(`${name} has less than 1,000 Coins in the pocket.`, `${name} jeebkiisa 1,000 Coins kuma jiraan.`);
  if (error === 'give-limit') return t(`Today you can still give ${number(left)} Coins.`, `Maanta waxaad bixin kartaa ${number(left)} Coins oo kale.`);
  return t(...(OOPS[error] ?? ['Something went wrong. Try again.', 'Wax baa khaldamay. Mar kale isku day.']));
}

export const NO_ENTRY = {
  gone: [['There is no room with this code', 'Code-kan qol kuma jiro'], ['The room is closed, or the code is wrong.', 'Qolku wuu xirmay, ama code-ka ayaa khaldan.']],
  closed: [['The room is closed', 'Qolku wuu xirmay'], ['The host closed it. The Coins you earned are yours.', 'Hoggaamiyaha ayaa xiray. Coins-kii aad heshay way kuu jiraan.']],
  kicked: [['You were removed from the room', 'Qolka waa lagaa saaray'], ['Open your own room, or join another one.', 'Mid kale fur, ama code kale ku biir.']],
  refused: [['The host did not let you in', 'Hoggaamiyuhu kuma oggolaan'], ['Open your own room, or join another one.', 'Mid kale fur, ama code kale ku biir.']],
  shut: [['The door is shut', 'Albaabku wuu xiran yahay'], ['The host lets no new players in.', 'Hoggaamiyuhu dad cusub ma soo gelinayo.']],
  full: [['The room is full', 'Qolku waa buuxaa'], ['There is room for 100 players.', '100 qof ayaa ugu badan.']],
  solo: [['Someone is playing alone here', 'Qof keligiis ayaa halkan ku ciyaaraya'], ['Start your own game.', 'Ciyaar adiga kuu gaar ah fur.']],
};

export const SETTINGS = {
  count: ['Questions', "Su'aalaha"], seconds: ['Seconds to answer', 'Ilbiriqsi jawaabta'], topic: ['Subject', 'Mawduuca'],
  talk: ['Time to talk', 'Waqtiga wada hadalka'], hint: ['The imposter sees the subject', 'Imposter-ku mawduuca wuu arkaa'], rounds: ['Rounds', 'Wareegyada'],
  door: ['Who may come in', 'Yaa soo geli kara'],
};
const OPTIONS = {
  all: ['Everything', 'Dhammaan'], somalia: ['Somalia', 'Soomaaliya'], world: ['World', 'Dunida'], science: ['Science', 'Sayniska'], sport: ['Sport', 'Ciyaaraha'], faith: ['Islam', 'Diinta'], tech: ['Technology', 'Tiknoolajiyada'], sums: ['Sums', 'Xisaab'],
  food: ['Food', 'Cunto'], animals: ['Animals', 'Xayawaan'], places: ['Places', 'Meelo'], things: ['Things', 'Alaabo'], people: ['People and jobs', 'Dad iyo shaqooyin'],
  yes: ['Yes', 'Haa'], no: ['No', 'Maya'], open: ['Everyone with the code', 'Qof kasta oo code-ka haysta'], ask: ['I decide each time', 'Aniga ayaa go\'aaminaya'], shut: ['Nobody new', 'Cid cusub maya'],
};
export const option = (name, value) => (name === 'talk' ? t(`${value < 60 ? `${value} s` : `${value / 60} min`}`, value < 60 ? `${value} ilb.` : `${value / 60} daq.`) : OPTIONS[value] ? t(...OPTIONS[value]) : String(value));

export const JOBS = [
  ['You drove a bajaaj', 'Bajaaj ayaad wadday'], ['You sold tea in Xamar Weyne', 'Shaah ayaad ka iibisay Xamar Weyne'], ['You built a website', 'Website ayaad dhistay'], ['You caught fish at Liido', 'Kalluun ayaad ka soo qabatay Liido'],
  ['You repaired a broken phone', 'Telefoon jaban ayaad hagaajisay'], ['You taught a student maths', 'Arday ayaad xisaab u dhigtay'], ['You took photos at a wedding', 'Aroos ayaad sawir ka qaadday'], ['You cooked rice for 40 people', 'Bariis ayaad u karisay 40 qof'],
];
