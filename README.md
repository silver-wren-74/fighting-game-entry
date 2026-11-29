# Ember Clash

[![Competition](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/silver-wren-74/fighting-game-entry/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/silver-wren-74/fighting-game-entry/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

An original two-player fighting game on one screen, drawn entirely with canvas:
no library, no assets, no network. Two fighters with opposite styles meet in a
torch-lit ember arena — best of three rounds, 99 seconds on the clock.

## The fighters

- **KIRA, the Ember Fox** — fast and light. Quick jabs, a snapping roundhouse,
  and a long-range **fireball** special that crosses the whole arena.
- **BRAM, the Stone Ox** — slow and heavy. A crushing overhead, a rising
  uppercut, and a **charging shoulder tackle** special with real range.

## Controls

| Action | Player 1 (Kira) | Player 2 (Bram) |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Punch | F | , |
| Kick | G | . |
| Special | H | / |

Menus, character select and rematch work with the mouse. First to win two
rounds takes the match; a KO triggers slow motion and a winner screen.

## Run it

Open `game/index.html` through any static file server (for example
`npx serve game`) in a desktop browser. Everything the page loads lives under
`game/` — it plays fully offline.

## Hand-in program

`node main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library
(`vendor/makefun-game.ts`, unchanged). Outside the grader,
`MAKEFUN_OUTPUT_DIR` stands in for `/output`.
