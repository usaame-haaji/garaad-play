/** What the server says in one word, in Somali. */
import { waitText, number } from './el.js';

const OOPS = {
  'name-short': 'Naanaystu waa inay ka kooban tahay ugu yaraan 2 xaraf.',
  'name-bad': 'Naanaystaas lama oggola. Mid kale dooro.',
  adult: 'Ciyaartan waxaa loogu talagalay dadka 18 jir iyo ka weyn.',
  who: 'Marka hore naanays qor.',
  busy: 'Dad badan ayaa hadda soo galaya. Daqiiqo kadib isku day.',
  poor: 'Coins kugu filan ma haysid.',
  bet: 'Dhig 10 ilaa 50,000 Coins.',
  side: 'Dooro madax ama xarash.',
  slow: 'Yara sug.',
  amount: 'Qor inta Coins ah.',
  whom: 'Qofkaas lama helin.',
  'today-done': "Hadiyadda maanta waad qaadatay. Berri soo noqo.",
  'mine-empty': 'Marka hore hal god fur.',
  'mine-none': 'Ciyaartaas way dhammaatay.',
  tile: 'Godkaas waa furan yahay.',
  outside: 'Tiradaasi way ka baxsan tahay inta hartay.',
  wait: 'Yara sug ka hor qiyaasta xigta.',
  offline: 'Internet-ka ayaa go\'an. Mar kale isku day.',
  late: 'Wareeggu wuu dhammaaday.',
};

export function oops({ error, left, name }) {
  if (error === 'work-wait') return `Waad daallan tahay. Soo noqo ${waitText(left)} kadib.`;
  if (error === 'mine-wait') return `Miinada xigta waxay furmaysaa ${waitText(left)} kadib.`;
  if (error === 'rob-wait') return `Booliisku way ku raadinayaan. Isku day ${waitText(left)} kadib.`;
  if (error === 'rob-poor') return `${name} jeebkiisa 1,000 Coins kuma jiraan.`;
  if (error === 'give-limit') return `Maanta waxaad diri kartaa ${number(left)} Coins oo kale.`;
  return OOPS[error] ?? 'Wax baa khaldamay. Mar kale isku day.';
}

export const NO_ENTRY = {
  gone: ['Code-kan qol kuma jiro', 'Qolku wuu xirmay, ama code-ka ayaa khaldan.'],
  closed: ['Qolku wuu xirmay', 'Hoggaamiyaha ayaa xiray. Coins-kii aad heshay way kuu jiraan.'],
  kicked: ['Qolka waa lagaa saaray', 'Mid kale fur, ama code kale ku biir.'],
  refused: ['Hoggaamiyuhu kuma oggolaan', 'Mid kale fur, ama code kale ku biir.'],
  shut: ['Qolku wuu xiran yahay', 'Hoggaamiyuhu dad cusub ma soo gelinayo.'],
  full: ['Qolku waa buuxaa', '100 qof ayaa ugu badan.'],
  solo: ['Qof keligiis ayaa ciyaaraya', 'Ciyaar adiga kuu gaar ah fur.'],
};

/** Who may come in. */
export const DOORS = { open: 'Qof kasta', ask: 'Aniga ayaa oggolaanaya', shut: 'Cidna' };
export const DOORS_ABOUT = {
  open: 'Qof kasta oo code-ka haysta toos ayuu u soo gelayaa. Waad saari kartaa.',
  ask: 'Qof kasta albaabka ayuu sugayaa ilaa aad oggolaato.',
  shut: 'Kuwa gudaha jira way ku noqon karaan, laakiin qof cusub ma soo geli karo.',
};
export const KINDS = { mix: 'Isku dhafan', know: 'Aqoon guud', sums: 'Xisaab' };

export const JOBS = [
  'Bajaaj ayaad wadday', 'Shaah ayaad ka iibisay Xamar Weyne', 'Website ayaad dhistay', 'Kalluun ayaad ka soo qaadday Liido',
  'Telefoon jaban ayaad hagaajisay', 'Arday ayaad xisaab u dhigtay', 'Aroos ayaad sawir ka qaadday', 'Bariis ayaad u karisay 40 qof',
];

export const GAMES = {
  quiz: { name: "Su'aalo", unit: "su'aalood", counts: [5, 10, 15, 25], command: '?quiz 10', about: 'Qof kasta telefoonkiisa ayuu ka jawaabayaa. Kii dhakhso u saxa ayaa dhibco badan hela.' },
  tiro: { name: 'Tiro Qabso', unit: 'wareeg', counts: [3, 5, 7], command: '?tiro 5', about: 'Tiro qarsoon oo u dhaxaysa 1 iyo 252. Qiyaas kasta meesha way soo yaraysaa, kii ku dhufta ayaa guulaysta.' },
};
