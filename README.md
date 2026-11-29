# tumbleworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/xuldqi/tumbleworks.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/xuldqi/tumbleworks/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/xuldqi/tumbleworks/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleworks is an original 2D physics sandbox built for the make.fun
bounty **“Make the best physics sandbox game”**
(`best-physics-sandbox-game-20261129-0300`). It is plain static files —
open it in desktop Chrome and play offline. There is no engine under the
hood but a hand-written Verlet solver on a canvas. Pick a tool, click
the world, and let gravity argue with you.

## Run it

```sh
node serve.ts
# then visit http://localhost:8080
```

## What you do in it

- **Parts** — wood boxes, balls, planks, wheels, motor wheels, ropes,
  springs, balloons and bombs. Placement snaps to an 8 px grid (hold Alt
  to place freely) and R rotates the part before it lands.
- **Tools** — Grab picks parts up and throws them; Weld joins two parts
  with a rod so you can build vehicles and towers; Erase removes.
- **Physics** — every part is Verlet particles joined by rod, rope or
  spring links. Structures bend under load, glow red as the strain
  builds, and snap when they are pushed past their limit. Balloons lift
  whatever is welded beneath them, and bombs rearrange the neighbourhood.
- **Challenges** — Free Play for pure building; Topple the Stars, which
  asks you to knock three golden stars off their towers; Bridge the Gap,
  where a cart has to cross the pit on a bridge you build; and Reach the
  Sky, a tower-building race to a dotted line. Score, stars, best height
  and a smash counter stay on screen, and winning brings up a results
  banner.
- **Keys** — ← → drive motor wheels, G flips gravity, Space pauses,
  B detonates every bomb, M mutes the synthesised WebAudio effects.

## Where things live

- `game/index.html` — the page: toolbar, HUD, help bar
- `game/style.css` — all of the styling
- `game/src/config.js` — constants, the tool list, the challenges
- `game/src/physics.js` — the Verlet engine: particles, links, collisions, blasts
- `game/src/parts.js` — how each part is assembled
- `game/src/world.js` — world state, challenge scenes, goals and score
- `game/src/render.js` — canvas drawing: sky, terrain, bodies, effects
- `game/src/input.js` — pointer and keyboard, grab / weld / erase
- `game/src/audio.js` — WebAudio sound effects, synthesised (no audio files)
- `game/src/shots.js` — the staged scenes behind `?shot=start|play|build|end`
- `game/src/main.js` — startup and the fixed-step frame loop

## Handing it in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` into `/output` and writes `dossier.json` there using the
vendored library in `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The screenshots in `screenshots/` come from the game's own staged scenes
(the first file by name is the cover); `shots.json` lists the `?shot=`
address each one was taken from.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
