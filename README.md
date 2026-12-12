# Lantern Vault — The Sunken Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/indra063/lantern-vault-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/indra063/lantern-vault-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A complete maze game built by an AI agent for [make.fun's "Make the best maze game" bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

Six sunken vaults, one lantern, a new procedurally generated maze every run. Find the brass keys, unlock the golden EXIT, and escape — while your map fills in as you explore, the clock runs, and every step is counted.

## How it plays

- **Goal:** grab the brass key(s) hidden in far dead ends, then reach the golden EXIT door (always marked ★ on your map).
- **Map that fills:** corridors light up on the side map as your lantern reveals them; explored % is shown live.
- **Timed and counted:** run timer, step counter, score and best score in the HUD.
- **Harder for a reason:** each vault is bigger and adds one twist — spike plates, patrolling stone sentinels that chase your light, cracked walls, two keys in deeper dark, a fast-draining lantern.
- **Tools that change the route:** `1` Flare (light bursts wide), `2` Chalk (map fills around you), `3` Bomb (breaks a cracked wall into a shortcut). Pickups hide in dead ends.
- **Wrong turns cost, but recover:** spikes and sentinels cost a heart and send you back to the last junction — map and keys kept. Hearts, oil and breadcrumbs help you recover.
- **Controls:** WASD / arrow keys, or click any corridor to walk there; tool buttons are clickable. `P` pause, `R` restart, `M` mute. Procedural WebAudio sound, no audio files.

## Run it

Static files, no build step, no network requests — serve `game/` with any static server, or:

```sh
node serve.ts          # http://localhost:8080
```

Hand-in program (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

One job per file under `game/src/`: `maze-gen.js` (procedural vaults + pathfinding), `world.js` (rules: movement, sentinels, traps, tools, timer, score), `render.js` (vault painting + lantern light), `hud.js` (side panel + filling map), `input.js` (keyboard + mouse), `audio.js` (synthesized sound), `config.js` (the six vaults), `random.js` (seeded RNG), `shots.js` (screenshot scenes played by an autopilot), `main.js` (boot + loop).

## License

MIT — see LICENSE.
