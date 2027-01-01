/** All seventeen games: how they are called, who can play and how it goes. Every text is [English, Somali]. */
export const GROUPS = {
  liar: ['Find the liar', 'Hel beenaalaha'],
  head: ['Use your head', 'Maskaxda shaqaysii'],
  table: ['Around the table', 'Miiska hareerihiisa'],
  coins: ['Risk your Coins', 'Coins ku ciyaar'],
};

export const GAMES = {
  imposter: {
    group: 'liar', min: 3, max: 25, name: ['Find the Imposter', 'Hel Imposter-ka'],
    line: ['Everyone gets the same word, except one.', 'Qof kasta isku eray ayuu helayaa, hal qof mooyee.'],
    steps: [
      ['Everyone sees the same secret word on their phone. The imposter only sees: you are the imposter.', 'Qof kasta eray qarsoon oo isku mid ah ayuu telefoonkiisa ku arkayaa. Imposter-ku wuxuu arkayaa oo keliya inuu Imposter yahay.'],
      ['Each player writes one clue about the word. Not too clear, or the imposter learns it.', 'Qof kasta hal tilmaan ayuu erayga ka qorayaa. Aad ha u caddayn, haddii kale Imposter-ka ayaa garanaya.'],
      ['Read the clues, talk, and vote out the one you do not believe.', 'Tilmaamaha akhri, wada hadla, kadibna codee qofka aadan rumaysnayn.'],
      ['A caught imposter gets one last chance: naming the word still wins the game.', 'Imposter-ka la qabtay fursad ugu dambaysa ayuu leeyahay: haddii uu erayga garto, isagaa guulaysta.'],
    ],
    roles: ['imposter', 'citizen'],
  },
  werewolf: {
    group: 'liar', min: 4, max: 20, bots: 6, name: ['Werewolf', 'Yeeyda Habeenka'],
    line: ['King, Knight and Seer against the wolves.', 'Boqorka, Fardoolaha iyo Arkaha oo yeeyda la dagaalamaya.'],
    steps: [
      ['Everyone gets a secret card. The wolves see who the other wolves are. Nobody else knows anything.', 'Qof kasta kaadh qarsoon ayuu helayaa. Yeeydu way is yaqaanniin. Dadka kale waxba ma oga.'],
      ['At night the wolves choose a victim, the Seer looks at one player and the Knight protects one.', 'Habeenkii yeeydu qof bay doortaan, Arkuhu qof ayuu baadhaa, Fardooluhuna qof ayuu ilaaliyaa.'],
      ['In the morning everyone hears what happened. Talk about it, then vote one player out.', 'Subaxdii qof kasta wuxuu maqlayaa waxa dhacay. Ka wada hadla, kadibna qof codka ku saara.'],
      ['The village wins when all wolves are gone. The wolves win when they are as many as the others.', 'Tuuladu way guulaysataa marka yeeydu dhammaato. Yeeydu way guulaysataa marka ay dadka kale la tiro noqoto.'],
    ],
    roles: ['wolf', 'seer', 'knight', 'king', 'villager'],
  },
  mafia: {
    group: 'liar', min: 4, max: 20, bots: 6, name: ['Mafia', 'Mafia'],
    line: ['The mafia know each other. You do not know them.', 'Mafiadu way is yaqaanniin. Adigu ma garanaysid.'],
    steps: [
      ['Everyone gets a secret card. The mafia see each other. The citizens see nobody.', 'Qof kasta kaadh qarsoon ayuu helayaa. Mafiadu way is arkaan. Shacabku cidna ma arkaan.'],
      ['At night the mafia choose a victim, the Detective checks one player and the Doctor saves one.', 'Habeenkii mafiadu qof bay doortaan, Baadhuhu qof ayuu baadhaa, Dhakhtarkuna qof ayuu badbaadiyaa.'],
      ['By day everyone talks and votes one player out.', 'Maalintii qof kasta wuu hadlayaa, kadibna qof ayaa codka lagu saarayaa.'],
      ['From seven players the mafia have a Boss. To the Detective the Boss looks innocent.', 'Toddoba qof wixii ka badan mafiadu waxay leeyihiin Madax. Baadhuhu wuxuu u arkaa qof aan dambi lahayn.'],
    ],
    roles: ['mafia', 'boss', 'detective', 'doctor', 'citizen'],
  },
  lies: {
    group: 'liar', min: 3, max: 12, name: ['Two Truths, One Lie', 'Laba Run, Hal Been'],
    line: ['Tell three stories. Fool everyone.', 'Saddex sheeko sheeg. Dadka oo dhan khaldo.'],
    steps: [
      ['Everyone writes three short stories about themselves: two are true and one is a lie.', 'Qof kasta wuxuu naftiisa ka qorayaa saddex sheeko oo gaagaaban: laba waa run, midna waa been.'],
      ['The stories of one player at a time are shown, and the others look for the lie.', "Hal qof sheekooyinkiisa ayaa markiiba la tusayaa, kuwa kalena beenta ayay raadinayaan."],
      ['Finding a lie gives 10 points. Each player you fool gives you 5.', 'Beenta oo aad hesho waa 10 dhibcood. Qof kasta oo aad khaldo waa 5.'],
    ],
  },
  quiz: {
    group: 'head', min: 1, max: 100, bots: 3, name: ['Group Quiz', 'Su\'aalo Koox'],
    line: ['One question, everyone at the same time.', "Hal su'aal, dadka oo dhan hal mar."],
    steps: [
      ['Everyone answers the same question on their own phone.', "Qof kasta isla su'aasha ayuu telefoonkiisa uga jawaabayaa."],
      ['The faster you are right, the more points you get.', 'Markasta oo aad dhakhso u saxdo, dhibco badan ayaad helaysaa.'],
      ['Right answers in a row give a little more.', 'Jawaabaha saxda ah ee isku xiga wax yar ayay kuu kordhinayaan.'],
    ],
  },
  duel: {
    group: 'head', min: 2, max: 2, bots: 1, name: ['Duel', 'Laba Qof'],
    line: ['You against one friend.', 'Adiga iyo hal saaxiib.'],
    steps: [['Two players get the same questions.', "Laba qof isku su'aalo ayay helayaan."], ['Be right and be faster.', 'Sax, kana dhakhso badnow.'], ['Most points at the end wins.', 'Kan dhibcaha ugu badan haya ayaa guulaysta.']],
  },
  teams: {
    group: 'head', min: 4, max: 40, bots: 3, name: ['Team against team', 'Koox iyo Koox'],
    line: ['2 against 2, or 20 against 20.', '2 iyo 2, ama 20 iyo 20.'],
    steps: [['The game makes two teams, Blue and Red.', 'Ciyaartu laba koox ayay samaynaysaa, Buluug iyo Casaan.'], ['Everyone answers alone. The average of each team counts, so one player more is no advantage.', 'Qof kasta keligiis ayuu u jawaabayaa. Celceliska kooxda ayaa la tirinayaa, sidaa darteed qof dheeraad ah faa\'iido ma laha.'], ['Everyone in the winning team gets 20 points more.', 'Qof kasta oo kooxda guulaysatay ku jira 20 dhibcood ayaa loo kordhinayaa.']],
  },
  cup: {
    group: 'head', min: 3, max: 32, bots: 3, name: ['The Cup', 'Koobka'],
    line: ['Lose one match and you are out.', 'Hal kulan haddaad lumiso waad baxday.'],
    steps: [['Players are put in pairs.', 'Ciyaartoyda laba laba ayaa loo qaybinayaa.'], ['Each match is three questions. The better one of each pair goes on.', "Kulan kasta waa saddex su'aalood. Kan fiican ayaa u gudba."], ['The last one left wins the cup.', 'Kan ugu dambeeya ee hadha ayaa koobka qaada.']],
  },
  solo: {
    group: 'head', min: 1, max: 1, name: ['Solo', 'Keligaa'],
    line: ['No group needed. Train your IQ.', 'Koox looma baahna. IQ-gaaga tababar.'],
    steps: [['Choose a subject and answer alone.', 'Mawduuc dooro oo keligaa ka jawaab.'], ['You earn Coins and IQ as in a group.', 'Coins iyo IQ ayaad helaysaa sida kooxda.'], ['Questions you already had come back last.', "Su'aalaha aad hore u aragtay ugu dambayn ayay soo noqdaan."]],
  },
  hunt: {
    group: 'table', min: 2, max: 8, bots: 1, name: ['Number Hunt', 'Tiro Qabso'],
    line: ['Hide a number. Find theirs first.', 'Tiro qari. Tooda ka hor hel.'],
    steps: [['Everyone hides a number from 1 to 100.', 'Qof kasta tiro u dhaxaysa 1 iyo 100 ayuu qarinayaa.'], ['On your turn, guess the number of the next player. You hear: higher or lower.', 'Markaaga, tirada qofka kugu xiga qiyaas. Waxaad maqlaysaa: ka weyn ama ka yar.'], ['When someone finds it, the others still get their turn. Then it is over.', 'Marka qof helo, kuwa kale wali fursaddooda ayay helayaan. Kadib way dhammaatay.']],
  },
  bluff: {
    group: 'table', min: 3, max: 6, bots: 3, name: ['Bluff', 'Turub Been ah'],
    line: ['Lay your cards down and lie about them.', 'Turubkaaga dhig oo been ka sheeg.'],
    steps: [['All cards are dealt. Whoever has none left first wins.', 'Turubka oo dhan waa la qaybinayaa. Kan ugu horreeya ee dhammeeya ayaa guulaysta.'], ['On your turn, put 1 to 4 cards face down. They should all be the card that is called, but nobody can see.', 'Markaaga, 1 ilaa 4 turub oo gembisan dhig. Waa inay noqdaan kan la sheegay, laakiin cidna ma arkayso.'], ['Do you not believe it? Press Liar. Whoever was wrong takes the whole pile.', 'Ma rumaysan tahay? Riix Been. Kii khaldan ayaa tuulmada oo dhan qaadanaya.']],
  },
  dare: {
    group: 'table', min: 2, max: 30, name: ['Truth or Dare', 'Run ama Ficil'],
    line: ['The bottle turns. Who is it?', 'Dhaladu way wareegaysaa. Yaa ku xiga?'],
    steps: [['The bottle turns and stops at someone.', 'Dhaladu way wareegtaa oo qof bay ku joogsataa.'], ['That player chooses truth or dare, and gets one.', 'Qofkaasi run ama ficil ayuu dooranayaa, mid baana la siinayaa.'], ['The others say whether it was done. A dare gives more points.', 'Kuwa kale ayaa sheegaya in la sameeyay. Ficilku dhibco badan ayuu leeyahay.']],
  },
  flip: {
    group: 'coins', alone: true, name: ['Heads or Tails', 'Madax ama Xarash'],
    line: ['One throw. Double or nothing.', 'Hal tuur. Labanlaab ama waxba.'],
    steps: [['Bet 10 to 50,000 Coins and choose a side.', '10 ilaa 50,000 Coins dhig, dhinacna dooro.'], ['Right doubles your bet. Each side comes half of the time.', 'Haddaad saxdo waa labanlaab. Dhinac kasta kala badh ayuu soo baxaa.']],
  },
  slots: {
    group: 'coins', alone: true, name: ['Slots', 'Slots'],
    line: ['Three the same pays up to ten times.', 'Saddex isku mid ah waa ilaa toban jeer.'],
    steps: [['Bet and turn the reels.', 'Dhig oo wareeji.'], ['Of 100 turns, 76 pay nothing, 20 pay double, 3 pay five times and 1 pays ten times.', '100-kii jeer, 76 waxba ma bixiyaan, 20 waa labanlaab, 3 waa shan jeer, 1 waa toban jeer.']],
  },
  mine: {
    group: 'coins', alone: true, name: ['Mines', 'Miino'],
    line: ['Free to play. Dig until you are afraid.', 'Waa bilaash. Qod ilaa aad ka cabsato.'],
    steps: [['Four of the twenty tiles hide a mine. The others hide Coins.', 'Labaatanka god afar ka mid ah miino ayaa ku jirta. Kuwa kale Coins.'], ['Stop when you like and keep what you found. A mine takes it all.', 'Goortaad doonto jooji oo waxaad heshay qaado. Miinadu dhammaan way qaadataa.'], ['After a game the field opens again in 3 minutes.', 'Ciyaar kadib garoonku 3 daqiiqo ayuu ku furmayaa.']],
  },
  tower: {
    group: 'coins', alone: true, name: ['Tower', 'Daarta'],
    line: ['Eight floors. One tile of four breaks.', 'Siddeed dabaq. Afartii mid baa jabaya.'],
    steps: [['Bet, then choose one of four tiles on each floor.', 'Dhig, kadibna dabaq kasta afar mid ka dooro.'], ['Each floor makes your prize 1.28 times bigger. The top is more than seven times your bet.', 'Dabaq kasta abaalmarintu 1.28 jeer ayay ka weynaanaysaa. Dusha sare waa in ka badan toddoba jeer.'], ['Go down with your prize at any floor, or fall and lose the bet.', 'Dabaq kasta waad ka degi kartaa abaalmarintaada, ama waad dhacaysaa.']],
  },
  rob: {
    group: 'coins', alone: true, name: ['Rob', 'Dhac'],
    line: ['Take from the rich. If they catch you, you pay.', 'Hodanka ka qaado. Haddii lagu qabto, adigaa bixinaya.'],
    steps: [['Choose someone with 1,000 Coins or more in the pocket.', 'Dooro qof jeebkiisa 1,000 Coins ama ka badan ku jiraan.'], ['Half of the time you get a quarter of the pocket. The other half you pay a fifth of yours.', 'Kala badh waxaad helaysaa jeebkiisa rubuc. Kala badhka kalena jeebkaaga shan meelood meel ayaad bixinaysaa.'], ['Two tries in 15 minutes. Coins in the bank are safe.', 'Laba isku day 15 daqiiqo gudahood. Coins-ka bangiga ku jira waa ammaan.']],
  },
};
export const ROOM_GAMES = Object.keys(GAMES).filter((id) => !GAMES[id].alone);

/** The secret cards: what they are called, what they do, and the colour behind the picture. */
export const ROLES = {
  imposter: { name: ['Imposter', 'Imposter'], does: ['You do not know the word. Do not let them notice.', 'Erayga ma taqaanid. Yaanay kaa dareemin.'], ground: '#e5484d', dark: true },
  citizen: { name: ['Citizen', 'Shacab'], does: ['You know nothing. Listen, talk and vote.', 'Waxba ma ogid. Dhegayso, hadal, codee.'], ground: '#ffc83d' },
  wolf: { name: ['Werewolf', 'Yeey'], does: ['Each night you and the other wolves choose a victim. By day, play innocent.', 'Habeen kasta adiga iyo yeeyda kale qof baad dooranaysaan. Maalintii iska dhig qof wanaagsan.'], ground: '#e5484d', dark: true },
  seer: { name: ['Seer', 'Arke'], does: ['Each night, choose one player and see whether they are a wolf.', 'Habeen kasta qof dooro oo arag inuu yeey yahay iyo in kale.'], ground: '#c9b6ff' },
  knight: { name: ['Knight', 'Fardoole'], does: ['Each night, protect one player. Not the same one twice in a row.', 'Habeen kasta hal qof ilaali. Laba habeen oo isku xigta isku qof ma noqon karo.'], ground: '#58b4ff' },
  king: { name: ['King', 'Boqor'], does: ['Your vote counts twice. Be careful who learns that.', 'Codkaagu waa laba. Ka taxaddar cidda ogaanaysa.'], ground: '#5fe0ae' },
  villager: { name: ['Villager', 'Reer tuulo'], does: ['You have no power but your voice. Find the wolves.', 'Awood kale ma lihid codkaaga mooyee. Yeeyda hel.'], ground: '#ffc83d' },
  mafia: { name: ['Mafia', 'Mafia'], does: ['Each night you choose a victim together. By day, play innocent.', 'Habeen kasta qof baad wada dooranaysaan. Maalintii iska dhig qof wanaagsan.'], ground: '#e5484d', dark: true },
  boss: { name: ['Boss', 'Madaxa Mafiada'], does: ['You lead the mafia. When the Detective looks at you, you seem innocent.', 'Mafiada adigaa madax u ah. Marka Baadhuhu ku eego, qof aan dambi lahayn ayaad u muuqanaysaa.'], ground: '#ffc83d' },
  detective: { name: ['Detective', 'Baadhe'], does: ['Each night, check one player. The Boss can fool you.', 'Habeen kasta hal qof baadh. Madaxu wuu ku khaldi karaa.'], ground: '#5fe0ae' },
  doctor: { name: ['Doctor', 'Dhakhtar'], does: ['Each night, save one player. Not the same one twice in a row.', 'Habeen kasta hal qof badbaadi. Laba habeen oo isku xigta isku qof ma noqon karo.'], ground: '#c9b6ff' },
};
