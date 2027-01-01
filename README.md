<p align="center">
  <a href="https://garaadplay.usaamehaji10.workers.dev"><img src="docs/garaad-play.png" alt="Garaad Play on a computer and two phones: the first page, a room with its code, and a secret card" /></a>
</p>

<h1 align="center">Garaad Play</h1>

<p align="center">
  Seventeen party games for your group, in English and Somali.<br />
  No app and no account: open a room, send the code, play.
</p>

<p align="center">
  <a href="https://garaadplay.usaamehaji10.workers.dev"><b>Play now</b></a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="#soomaali"><b>Soomaali</b></a>
</p>

[![Tests](https://github.com/usaame-haaji/garaad-play/actions/workflows/test.yml/badge.svg)](https://github.com/usaame-haaji/garaad-play/actions/workflows/test.yml)

*Garaad* is Somali for a sharp mind, and for a clan elder. The games began in [Garaad Bot](https://github.com/usaame-haaji/garaad-bot) on Discord. Many young Somalis have moved to Snapchat groups since, so the games moved to a website that opens from any chat.

## The games

| | Game | Players | How it goes |
| --- | --- | --- | --- |
| **Find the liar** | Find the Imposter | 3 to 25 | Everyone gets the same word, except one. Write a clue, talk, vote |
| | Werewolf | 4 to 20 | King, Knight and Seer against the wolves |
| | Mafia | 4 to 20 | Detective and Doctor against a mafia with a Boss |
| | Two Truths, One Lie | 3 to 12 | Tell three stories and fool the others |
| **Use your head** | Group Quiz | 1 to 100 | One question, everyone at the same time |
| | Duel, Team against team, The Cup, Solo | 1 to 40 | The same questions as a match, as teams, as a knockout, or alone |
| **Around the table** | Number Hunt (Tiro Qabso) | 2 to 8 | Hide a number from 1 to 100 and find the other one first |
| | Bluff | 3 to 6 | Lay cards face down and lie about them |
| | Truth or Dare | 2 to 30 | A bottle turns and points at someone |
| **Risk your Coins** | Heads or Tails, Slots, Mines, Tower, Rob | alone | The odds are written beside each game |

There are 172 questions in both languages, and sums that are made fresh each time. A group does not get a question again until it has seen all of that subject.

Three lists are open for everyone: **Top IQ**, **Top Coins** and **Top Games**, with one table that shows all of it for each player.

**Coins are only a game.** They cannot be bought and are not worth money. The website is for people of 18 and older.

## Alone, or with the computer

Eight of the group games can be played against the computer: Number Hunt, Bluff, Group Quiz, Duel, Team against team, The Cup, Werewolf and Mafia. The computer can also fill a table where people already sit. It sees only what a player sees. By day in Werewolf it says whom it does not trust, and it listens when someone writes a name.

## A room

1. One person opens a room and gets a code of five digits.
2. Friends type the code, or open the link, and choose a nickname.
3. The host chooses the game and starts it.

The host can let people in one by one, shut the door, remove someone, stop the game early, and close the room.

## How it is built

Plain JavaScript, HTML and CSS, without a framework, on Cloudflare Workers.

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
| `src/table.js` | A group at a table: who is there, the door, the host, the clock and the chat |
| `src/games/` | The rules of each game. A game is one plain object |
| `src/bots.js` | How the computer plays |
| `src/ledger.js` | Players, Coins, and which questions they have seen |
| `src/room.js`, `src/bank.js` | The two Durable Objects around them |
| `src/worker.js` | The API, and a title for each game page |
| `data/` | Questions, secret words, truths and dares |
| `public/js/draw.js` | Describes a page and draws only what changed, in 60 lines |
| `public/js/play.js` | What each stage of each game looks like |
| `tests/` | Groups that play every game to the end, and what a player may not see |

The server decides everything. A phone is never sent another player's card, word or number, and it cannot say how many Coins it has.

```bash
npm install
npm test      # needs Node.js 22 or newer
npm run dev   # http://localhost:8787
```

A question is one line in `data/questions.js`: the subject, English, Somali, and the answers with the right one first.

```js
['world', 'What is the capital of Spain?', 'Waa maxay caasimadda Isbaanishka?', ['Madrid', 'Barcelona', 'Seville', 'Valencia']],
```

## What is kept about a player

A nickname, Coins, IQ, the number of games, and which questions were shown. No phone number, email, password or picture. **Log out** deletes all of it at once.

## Soomaali

**Garaad Play waa 17 ciyaarood oo kooxdu wada ciyaarto, Af-Soomaali iyo Ingiriisi.**

1. Fur [Garaad Play](https://garaadplay.usaamehaji10.workers.dev), oo riix **Soomaali** haddii aad doonto.
2. Qol fur, kadibna code-ka u dir kooxda Snapchat, WhatsApp ama Telegram.
3. Saaxiibbadu code-ka ayay qorayaan, naanaysna way doortaan.
4. Hoggaamiyaha ayaa ciyaarta doorta oo bilaaba. Haddii dadku yar yihiin, computer ayuu ku dari karaa. Dadka wuu oggolaan karaa, wuu saari karaa, qolkana wuu xiri karaa.

Keligaa haddaad tahay, **Computer-ka la ciyaar** riix.

Lambar telefoon, email iyo password midna lama weydiiyo. Markaad **Ka bax** riixdo, xogtaada oo dhan waa la tirtirayaa.

## Made by

**Usaame Xaaji (Usaame Haaji)**, Software Developer, Mogadishu, Somalia

## Thanks and license

The idea for the Tower, Bluff and Rob came from [NasiibBot](https://github.com/Vert-k/NasiibBot) by Vert-K (MIT License, Copyright (c) 2026 Vert-K). The rest of the games came from Garaad Bot, or are old games that everyone knows. All code and pictures here were made for Garaad Play.

The code and the questions are under the [MIT License](LICENSE). The name and the logo are not. The fonts Germania One and Barlow are under the [SIL Open Font License](public/fonts/LICENSE.txt).
