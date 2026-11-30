# Emberfall Vale — a survival game

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/haidildariell/survival-game-v1/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/haidildariell/survival-game-v1/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

An original survival game built for the [make.fun bounty](https://make.fun/bounty/best-survival-game-20261130-2200): **Make the best survival game**.

You are Wren, warden of the Emberfall Vale. Chop ember trees for wood, crack
rocks for stone, pick glowing emberberries to eat — and raise a campfire before
dark, because when night falls the shade wolves come hunting, and only fire
keeps them back. Raise spike fences, build a shelter to heal, and survive three
nights to secure the vale.

## Play

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome. No network requests — every script, sound and image is local or
synthesized in code.

- **WASD / arrows** — move
- **Click** — gather the nearest tree, rock or berry bush; swing the axe at a wolf
- **E** — eat an emberberry (+hunger, +a little health)
- **1** — build a campfire (3 wood + 2 stone): wolves fear its light
- **2** — build a spike fence (4 wood): slows the pack
- **3** — build a shelter (6 wood + 4 stone): rest beside it to heal
- **M** — mute · **R** — restart after falling

## How it is built

- `game/src/config.js` — every tuning number in one place
- `game/src/world.js` — seeded world generation, nodes, structures, day/night clock
- `game/src/player.js` — Wren: movement, health/hunger, inventory, gathering, eating
- `game/src/enemies.js` — shade wolves: night hunts, bites, fear of fire
- `game/src/crafting.js` — campfire, spike fence, shelter
- `game/src/render.js` — terrain, creatures, day/night lighting, HUD, minimap
- `game/src/audio.js` — all sounds synthesized live with WebAudio
- `game/src/main.js` — the loop, input, camera, wolf clock, win/lose
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with `buildDossier`
