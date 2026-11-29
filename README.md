# Tumbleworks — Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

A complete, original 2D physics sandbox game for the make.fun bounty
**“Make the best physics sandbox game”** (`best-physics-sandbox-game-20261129-0300`).
It runs offline in desktop Chrome from static files — no network requests, no
vendored engine, just a hand-written Verlet physics core on canvas.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## How it plays

Build with the toolbar, then watch gravity do its work:

- **Parts** — wood boxes, balls, planks, wheels, motor wheels, ropes, springs,
  balloons and bombs. Place with the mouse (8 px snap, hold Alt for free
  placement), rotate with R.
- **Tools** — Grab and throw parts, Weld two parts together to build vehicles
  and structures, Erase to remove.
- **Physics** — Verlet particles and rod / rope / spring links: structures
  bend, strain (links glow red before they snap) and collapse; wheels roll;
  balloons lift; bombs blast.
- **Challenges** — Free Play, Topple the Stars (knock 3 golden stars off their
  towers), Bridge the Gap (build a bridge and drive the cart across), Reach
  the Sky (tower up to the dotted line). Score, stars, height and a smash
  counter are always on screen; winning a challenge shows a results banner.
- **Extras** — motor wheels drive with ← →, G flips gravity, Space pauses,
  B detonates all bombs, M mutes the synthesised WebAudio sounds.

## Layout

- `game/index.html` — page, toolbar, HUD, help bar
- `game/style.css` — all styling
- `game/src/config.js` — constants, tools, challenges
- `game/src/physics.js` — Verlet engine: particles, links, collisions, blasts
- `game/src/parts.js` — part factories (box, ball, plank, wheel, rope, …)
- `game/src/world.js` — world state, challenge scenes, goals, score
- `game/src/render.js` — canvas drawing: sky, ground, bodies, effects
- `game/src/input.js` — mouse + keyboard, tools, grab / weld / erase
- `game/src/audio.js` — synthesised sound effects (WebAudio, no files)
- `game/src/shots.js` — staged screenshot scenes (`?shot=start|play|build|end`)
- `game/src/main.js` — boot and fixed-step game loop

## Hand in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes
`dossier.json` with the vendored `vendor/makefun-game.ts` library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots live in `screenshots/` (first by name is the cover) and were taken
from the game's own staged scenes — see `shots.json` for the `?shot=` URLs.

## License

MIT — see `LICENSE`.
