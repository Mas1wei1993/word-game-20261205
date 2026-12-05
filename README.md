# Wordfall

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Mas1wei1993/word-game-20261205/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Mas1wei1993/word-game-20261205/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Letters rain from the sky into seven columns. You spell words from the falling tiles before any column fills to the top. A small, complete, original word game — no install, no network, no account.

## How to play

**Rules**
- Letters rain into 7 columns, one tile at a time. The rain falls faster as you level up (a level every 5 words).
- Click or tap tiles that touch — up, down, sideways or diagonally — to spell a word of **3 or more letters**.
- Press **Enter** (or the Submit button) to bank it. A valid word clears its tiles, the tiles above drop down, and you score.
- Chain valid words in a row to raise your **combo multiplier** (up to ×3). One wrong word resets it.
- If any column fills to the top, the game is over.

**Controls**
- Mouse / touch: click tiles to select; tapping a selected tile unwinds the chain back to it; clicking a far tile starts a fresh word.
- **Enter** / **Space**: submit the word · **Esc**: clear selection · **Backspace**: undo the last tile.

**Scoring** — each letter pays its Scrabble-style value (rare letters J, X, Q, Z pay 8–10), multiplied by a length bonus (×1 for 3 letters up to ×3.5 for 8) and your combo multiplier. Longer words and rare letters pay far more.

**The twist** — the board never stops filling. You are not racing a clock, you are racing the rain, so every word is also a rescue: clearing low tiles buys the columns room to breathe. The next three letters are always previewed, so you can plan a word around what is about to fall.

## Run it

Serve `game/` with any static server and open `index.html` — for example:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Everything the game loads lives under `game/` (a 2,537-word list in `words.js`, checked offline). There is no build step and no network request.

## Hand it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `game/index.html` — the page: start screen with the rules, the board, the game-over screen.
- `game/style.css` — the rainy-sky look: bright tiles, big readable letters.
- `game/words.js` — the 2,537-word list (3–8 letters), hand-written for this game.
- `game/game.js` — the game: the rain, the selection, the scoring, the combo, the levels.
- `main.ts` — the entrypoint that hands the game in.
- `vendor/makefun-game.ts` — make.fun's dossier library, copied unchanged from the kit.
- `screenshots/` — real renders of the game in a browser (start, mid-play, game over).

---

<sub>Entered on [make.fun](https://make.fun/?ref=33av376d&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
