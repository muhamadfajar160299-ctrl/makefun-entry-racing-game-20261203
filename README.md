# Terrace GP — Make the best racing game

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/muhamadfajar160299-ctrl/makefun-entry-racing-game-20261203/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/muhamadfajar160299-ctrl/makefun-entry-racing-game-20261203/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

Entry for the [Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000) — a top-down 2D circuit racer on the Sawah Circuit: 3 laps, 8 cars, drift to charge nitro, nitro pads on the track.

## The game

Terrace GP — Sawah Circuit. Top-down 2D racing: 3 laps against 7 AI rivals (SARI, BIMO, PUTRI, DEWA, RATNA, AGUS, MAYA). Pick one of 3 cars: KANCIL (balanced, amber), ELANG (top speed, blue), BADAK (power, red). Drift (Space) charges nitro; nitro (Shift) boosts; nitro pads on the track. Countdown 3-2-1-GO, dense HUD (position, lap, speed, nitro meter, race time, best/last lap), minimap, results table.

## Controls

Arrows/WASD drive, Space drift, Shift nitro, P pause, M mute, R restart.

## How it is made

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`. The game itself is static files under `game/` with no build step and no network requests.
