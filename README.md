# LANTERN LABYRINTH

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/aslfahim/maze-game-fahimasl/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/aslfahim/maze-game-fahimasl/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

A top-down canvas maze game built for the
[make.fun best maze game bounty](https://make.fun/c/best-maze-game-20261212-1200).
You are the lantern keeper. Five stone labyrinths stand between you and the
night air, and your lantern oil is always burning down.

## How to play

- **WASD / arrow keys** walk the corridors. **Click** a corridor to walk there.
- Your lantern lights only the stone around you — but the **EXIT** door always
  glows green, so you always know which way hope lies.
- The **map fills in as you explore**; it tracks your route, chalk, keys, and
  the exit, with a percentage in the HUD.
- **Brass gates** block the true route. Each needs a **brass key** hidden in a
  dead end you can reach before the gate. A key also adds **+10s** of oil;
  opening a gate scores **+200**.
- **Space** (or Shift-click) drops a numbered **chalk mark** so a junction you
  have already tried looks tried. Chalk is limited; bundles hide in dead ends.
- Wrong turns cost: a fresh **dead end burns -3s** of lantern oil. **Oil
  flasks** give **+12s** back.
- Every run is **timed and counted**: lantern time, steps, score, and map
  percentage stay in the HUD. Reach the EXIT for a time-and-steps bonus.
- Levels grow from 15×11 with one gate to the 31×19 Lantern Vault with three,
  then keep growing beyond it. **R** retries, **M** mutes, **Enter** advances.

All art is drawn on canvas and every sound (footsteps, chalk, brass, the gate,
the finish fanfare) is synthesized with WebAudio — no assets, no network.

## Run it

```sh
node serve.ts        # then open http://localhost:8211/
```

Or serve `game/` with any static file server and open `index.html`.
Add `?seed=N` for a different set of mazes.

## Structure

- `game/index.html` — the page and canvas
- `game/src/config.js` — tuning constants and the level ladder
- `game/src/random.js` — seeded RNG, maze carving, gates/keys placement
- `game/src/world.js` — run state and rules: timer, steps, keys, chalk
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — canvas art, lantern fog, HUD, minimap, overlays
- `game/src/audio.js` — WebAudio synthesized sound effects
- `game/src/shots.js` — deterministic staged scenes for screenshots
- `game/src/main.js` — entry point and frame loop
- `main.ts` — hand-in: copies `game/` + `screenshots/`, writes `dossier.json`
- `serve.ts` — tiny local static server
- `screenshots/` — renders of the game (`1-cover.jpg` first)

MIT licensed; see `LICENSE`.
