[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/JayZoo01/ember-lantern-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/JayZoo01/ember-lantern-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# Ember Lantern

A night-garden arcade game. You are a little paper lantern spirit drifting
through a dark garden. Gather falling fireflies to build a combo, dodge the
shadow moths that sweep in wave after wave, and banish them with a burst of
light when they crowd too close. Near misses pay extra — risk is rewarded.

## How to play

- **Move** — WASD / arrow keys, or hold the mouse button and the lantern
  glides toward your cursor.
- **Light pulse** — Space or click. A ring of light banishes every moth
  inside it (short cooldown).
- **Fireflies** — collect them for points; chained pickups raise the combo
  multiplier up to ×8.
- **Shadow moths** — touching one costs a life. Drifters wander, weavers
  patrol in sine waves, swoopers dive at you, and dashers strike in fast
  bursts from wave 5 on.
- **Power-ups** — glowing blossoms grant a shield (one free hit),
  double light (2× points) or slow time.
- **P** pause · **M** mute · **R** instant restart.

Three lanterns (lives) per game. Clear a wave for a bonus and face the next,
faster one. The game ends when the light goes out — your final score is
shown on the game-over screen, and the best score is kept on your machine.

## Running it

Serve `game/` with any static server and open `index.html` in a desktop
browser — the game makes no network requests and needs no build step:

```
node serve.ts
```

then open http://localhost:8080

## Screenshot modes

For taking screenshots, the game accepts `?shot=title`, `?shot=play`
(a fixed mid-game scene on wave 3) or `?shot=gameover` (a sample final
score). With no parameter it starts on the normal title screen.

## Files

- `game/index.html` — the page, a 1280×720 canvas and nothing else
- `game/src/config.js` — tuning, palette, wave table, seeded random
- `game/src/audio.js` — synthesized WebAudio sound effects and music loop
- `game/src/input.js` — keyboard and mouse state
- `game/src/entities.js` — lantern, moths, fireflies, power-ups, particles
- `game/src/waves.js` — wave definitions and the spawn director
- `game/src/render.js` — all canvas drawing: garden, sprites, HUD, screens
- `game/src/game.js` — state machine, scoring, combos, lives, main loop
- `game/src/main.js` — entry point: canvas sizing and loop start
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
