# Neon Harvest — Salvage Run

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/4Quaranz/best-arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/4Quaranz/best-arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A complete, original arcade game that plays offline in a desktop browser from its own files — no network request, keyboard and mouse. Built for make.fun's **best-arcade-game-20261201-2000** bounty ($100, top 50 share the prize).

You pilot Pip, a little salvage skiff, through a neon drift full of shard drones. Blast them, collect the cores they drop, fill the overdrive meter, and survive wave after wave — the swarm gets faster, tougher, and stranger as you climb.

## Play it

Serve `game/` with any static server and open it in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

## How to play

- **Move:** WASD / arrow keys · **Aim:** mouse · **Fire:** click or hold Space
- **Overdrive:** press Shift (or E) when the meter is full (8 cores) — 5 seconds of double damage, double fire rate, double score, and invulnerability
- **Pickups:** cores (+25 pts, +1 overdrive charge, magnetised toward you) and rare power-ups — Shield (absorbs one hit), Rapid (double fire rate, 8s), Spread (3-way shot, 8s)
- **Enemies:** Motes drift down, Shards weave toward you, Splitters break into two Motes, Hexes shoot aimed orbs (wave 4+), Dashers telegraph then charge (wave 6+)
- **Combo:** kills within 3 seconds of each other raise the multiplier up to x5; taking a hit resets it
- **Waves:** clear every hostile to bank a wave bonus and face the next, denser wave. 3 lives — lose them all and the run ends
- **Pause:** P · **Mute:** M · **Restart after game over:** R or click

## How it works

A small original 2D canvas game written for this entry, split by job across files — `config.js` (tuning), `random.js` (seeded RNG), `input.js` (keyboard + mouse), `audio.js` (synthesized WebAudio, no audio files), `world.js` (state, starfield, wave spawning), `entities.js` (player, enemy behaviours, collisions, scoring), `render.js` (world, ships, HUD, title / pause / game-over screens), `main.js` (fixed-timestep loop, state machine, self-test), `shots.js` (deterministic staged scenes). The screenshots are real renders of the game's own code in a headless browser: wave 5 mid-battle (cover), wave 1 first contact, wave 8 with overdrive burning, and the game-over screen with its final score. Run `?selftest=1` in the browser for the built-in 10-check play-test.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/` — the playable game as static files (`index.html` + `style.css` + `src/*.js`).
- `screenshots/` — 4 real renders of the game's own code in a browser (cover first).
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `shots.json` — which `?shot=` scene each screenshot was taken from.

## License

MIT — see [LICENSE](LICENSE).
