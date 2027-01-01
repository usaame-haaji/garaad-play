<p align="center">
  <a href="https://252gamers.usaamehaji10.workers.dev"><img src="docs/252-gamers.png" alt="252 Gamers on three phones: a room, a question and the number game" /></a>
</p>

<h1 align="center">252 Gamers</h1>

<p align="center">
  Somali party games for a whole group chat, from one link.<br />
  No app and no account: type the code, write a nickname, play.
</p>

<p align="center">
  <a href="https://252gamers.usaamehaji10.workers.dev"><b>Play now</b></a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="#soomaali"><b>Soomaali</b></a>
</p>

[![Tests](https://github.com/usaame-haaji/252-gamers/actions/workflows/test.yml/badge.svg)](https://github.com/usaame-haaji/252-gamers/actions/workflows/test.yml)

## From Discord to one link

These games began in [Garaad Bot](https://github.com/usaame-haaji/garaad-bot), a quiz bot for Discord. Many young Somalis have since left Discord for Snapchat groups, so the games moved to where the people are: a website that opens from any chat. 252 is the country code of Somalia, and the pictures show friends at sunrise on Liido beach in Mogadishu.

## Play with your group

1. One person opens a game and chooses the number of questions, the time, and the kind of questions.
2. A code of five digits comes out. Friends type it on the first page, or open the link.
3. The host presses **Bilow**, and everyone plays at the same moment.

The host can let people in one by one, shut the door, remove someone, stop the game early, and close the room. A solo game is closed to everyone else.

The **Top Coins** and **Top IQ** lists are open for everyone to see.

## The games

| Game | Command | How it goes |
| --- | --- | --- |
| **Su'aalo** | `?quiz 10` | Everyone answers on their own phone. The faster the right answer, the more points. Up to 100 players |
| **Tiro Qabso** | `?tiro 5` | A hidden number from 1 to 252. Each guess makes the range smaller for everyone, and whoever hits it wins the round |
| **Solo** | `?solo 10` | Questions for one |
| **Miino** | `?miino` | Twenty tiles, four mines. Take your Coins before it blows up |
| **Madax ama xarash** | `?cf 50 m` | Heads or tails |
| **Slots** | `?slots 50` | Three reels. The odds are written beside them |
| **Coins** | `?shaqo`, `?today`, `?d 100`, `?w 100`, `?top` | Work, a daily gift, a bank, and a list of the richest to rob or to give to |

There are 1,054 questions in Somali: 104 general ones, and 950 sums and number rows. A game has one sum in five, and a group does not get the same question again until it has seen all of that kind.

The commands from Discord still work, typed or as buttons.

**Coins are only a game.** They cannot be bought, and they cannot be changed for money. The game is for people of 18 and older.

## How it is built

Plain JavaScript, HTML and CSS, on Cloudflare Workers.

```mermaid
flowchart LR
  A[Phones] -->|pages| B[Static files]
  A -->|/api| C[Worker]
  A <-->|WebSocket| D[Room<br/>one for each group]
  C --> E[(Bank<br/>players and Coins)]
  D -->|questions, prizes| E
```

| Path | Job |
| --- | --- |
| `src/table.js` | A group at a table: who is there, whose points, what comes next. It knows nothing about the network |
| `src/ledger.js` | Players, Coins, and which questions they have seen |
| `src/rules.js` | Every number of the games: points, prizes, odds and waiting times |
| `src/room.js`, `src/bank.js` | The two Durable Objects around them |
| `src/worker.js` | The API |
| `data/questions.json` | The questions: text, answers, and which one is right |
| `public/` | The pages. `js/words.js` holds much of the Somali text |
| `tests/` | The rules, the Coins, and what a player may not see |

The server decides everything. A phone never receives the right answer before the time is over, and it cannot say how many Coins it has.

```bash
npm install
npm test      # needs Node.js 22 or newer
npm run dev   # http://localhost:8787
```

A new question is one line in `data/questions.json`. The number at the end is the place of the right answer, counted from 0:

```json
["Waa maxay caasimadda Gobolka Bari?", ["Qardho", "Caluula", "Boosaaso", "Bandarbeyla"], 2],
["Qorraxdu waxay ka soo baxdaa Bari?", true]
```

## What is kept about a player

A nickname, Coins, points and which questions were shown. No phone number, email or picture. The nickname and Coins are shown to other players.

## Soomaali

**252 Gamers waa ciyaaro Af-Soomaali ah oo group-ku wada ciyaaro, hal link.**

1. Fur [252 Gamers](https://252gamers.usaamehaji10.workers.dev), naanays qor.
2. **Fur ciyaar**, kadibna code-ka ama link-ga u dir group-ka Snapchat, WhatsApp ama Telegram.
3. Saaxiibbadu code-ka ayay ku qorayaan bogga hore.
4. Markay soo galaan, riix **Bilow**. Hoggaamiyaha ayaa dadka oggolaan kara, saari kara, qolkana xiri kara.

Ciyaarahani waxay ka soo guureen [Garaad Bot](https://github.com/usaame-haaji/garaad-bot), oo Discord lagu ciyaari jiray. Amarradii hore weli way shaqaynayaan: `?quiz`, `?tiro`, `?solo`, `?cf`, `?slots`, `?miino`, `?shaqo`.

Coins-ku waa ciyaar: lama iibsado, lacag dhab ahna laguma beddelo. Ciyaartu waa dadka 18 jir iyo ka weyn.

## Made by

<img src="public/images/usaame.webp" width="150" alt="Usaame Haaji" />

**Usaame Haaji (Usaame Xaaji)**, Mogadishu, Somalia

[Website](https://usaamehaaji.pages.dev/) | [LinkedIn](https://www.linkedin.com/in/usaamehaaji) | [X](https://x.com/usaamehaajidev)

## License

The code and the questions are under the [MIT License](LICENSE). The name, the logo and my photo are not. The fonts Rubik and Lilita One are under the [SIL Open Font License](public/fonts/LICENSE.txt).
