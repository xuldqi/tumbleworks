// The world: everything the sandbox currently holds, and the rules that
// turn physics into a game — the challenge scenes, the scoring, the star
// and bridge and sky goals, bomb fuses, and the little particle effects
// that make impacts visible. Rendering and input live elsewhere; this
// module is the state they share.

import { createEngine, stepEngine, explode, removeParticle, makeLink, makeParticle, addParticle, addLink } from "./physics.js";
import { GROUND_Y, PIT, SKY_LINE_Y, PHYSICS, CHALLENGES } from "./config.js";
import {
  spawnBox, spawnBall, spawnPlank, spawnWheel, spawnRope, spawnSpring,
  spawnBalloon, spawnBomb, spawnStar, spawnWrecker, spawnCart,
} from "./parts.js";

export function createWorld() {
  const engine = createEngine();
  const world = {
    engine,
    bodies: [],
    effects: [],
    stars: [],
    cart: null,
    mode: "free",
    paused: false,
    muted: false,
    score: 0,
    starsCollected: 0,
    starsTotal: 0,
    smashed: 0,
    partsPlaced: 0,
    bestHeight: 0,
    won: false,
    time: 0,
    shake: 0,
    onEvent: null,
    gravityFlipped: false,
  };

  // Engine callbacks become score and spectacle: a snapped link is worth
  // points and puffs dust; a hard landing is forwarded as an impact event
  // for the sound effects to pick up.
  engine.onBreak = (link, x, y) => {
    world.smashed += 1;
    world.score += 10;
    burst(world, x, y, 8, "#cbb89a", "dust");
    if (world.onEvent) world.onEvent("break", { x, y });
  };
  engine.onImpact = (p, speed) => {
    if (world.onEvent) world.onEvent("impact", { x: p.x, y: p.y, speed });
  };

  buildGround(engine);
  buildPreset(world, "free");
  return world;
}

// The terrain, as five static segments: the two plateaus at ground level,
// the pit's two cliff walls, and the pit floor between them.
export function buildGround(engine) {
  const gy = GROUND_Y;
  engine.segments = [
    { x1: -20, y1: gy, x2: PIT.left, y2: gy, friction: 0.25 },
    { x1: PIT.left, y1: gy, x2: PIT.left, y2: PIT.floorY, friction: 0.1 },
    { x1: PIT.left, y1: PIT.floorY, x2: PIT.right, y2: PIT.floorY, friction: 0.25 },
    { x1: PIT.right, y1: PIT.floorY, x2: PIT.right, y2: gy, friction: 0.1 },
    { x1: PIT.right, y1: gy, x2: 1300, y2: gy, friction: 0.25 },
  ];
}

function addBody(world, body) {
  world.bodies.push(body);
  return body;
}

// Remove a body and everything it owns. The cart takes its wheels with
// it; a star leaves the target list; engine links die with their
// particles inside removeParticle.
function removeBody(world, body) {
  for (const p of [...body.particles]) removeParticle(world.engine, p);
  world.bodies = world.bodies.filter((b) => b !== body);
  if (body.kind === "cart" && body.wheels) {
    for (const wheel of body.wheels) {
      for (const p of [...wheel.particles]) removeParticle(world.engine, p);
      world.bodies = world.bodies.filter((b) => b !== wheel);
    }
  }
  if (body.kind === "star") {
    world.stars = world.stars.filter((s) => s !== body);
  }
  if (world.cart === body) world.cart = null;
}

// Place one part for the named tool. Refuses quietly (with a `full`
// event) once the particle budget is spent, so the simulation stays fast.
export function spawnPart(world, tool, x, y, angle = 0) {
  const e = world.engine;
  if (e.particles.length >= PHYSICS.maxParticles) {
    if (world.onEvent) world.onEvent("full", {});
    return null;
  }
  let body = null;
  switch (tool) {
    case "box": body = spawnBox(e, x, y, 56, angle); break;
    case "ball": body = spawnBall(e, x, y, 18); break;
    case "plank": body = spawnPlank(e, x, y, 110, angle); break;
    case "wheel": body = spawnWheel(e, x, y, false); break;
    case "motor": body = spawnWheel(e, x, y, true); break;
    case "rope": body = spawnRope(e, x, y); break;
    case "spring": body = spawnSpring(e, x, y, angle); break;
    case "balloon": body = spawnBalloon(e, x, y); break;
    case "bomb": body = spawnBomb(e, x, y); break;
    default: body = null;
  }
  if (!body) return null;
  addBody(world, body);
  world.partsPlaced += 1;
  world.score += 2;
  return body;
}

// Wipe the slate: every body goes, the score and counters reset. The
// ground segments stay — they belong to the terrain, not the scene.
export function clearWorld(world) {
  for (const b of [...world.bodies]) removeBody(world, b);
  world.effects = [];
  world.score = 0;
  world.starsCollected = 0;
  world.smashed = 0;
  world.partsPlaced = 0;
  world.bestHeight = 0;
  world.won = false;
  world.cart = null;
  world.stars = [];
  world.starsTotal = 0;
}

export function setChallenge(world, mode) {
  clearWorld(world);
  world.mode = mode;
  buildPreset(world, mode);
  if (world.onEvent) world.onEvent("challenge", { mode });
}

// The opening scene of each challenge. Free play starts with a little
// diorama — a pyramid, a ball stack, a balloon, a wrecking ball — so the
// sandbox is already alive before the first click.
function buildPreset(world, mode) {
  const e = world.engine;
  if (mode === "free") {
    addBody(world, spawnBox(e, 272, GROUND_Y - 28, 56, 0));
    addBody(world, spawnBox(e, 328, GROUND_Y - 28, 56, 0));
    addBody(world, spawnBox(e, 300, GROUND_Y - 84, 56, 0));
    addBody(world, spawnPlank(e, 300, GROUND_Y - 120, 130, 0));
    addBody(world, spawnBall(e, 430, GROUND_Y - 20, 18));
    addBody(world, spawnBall(e, 464, GROUND_Y - 20, 18));
    addBody(world, spawnBall(e, 447, GROUND_Y - 54, 18));
    addBody(world, spawnBalloon(e, 880, 300));
    addBody(world, spawnWheel(e, 980, GROUND_Y - 26, false));
    addBody(world, spawnWrecker(e, 620, 90, 170));
  } else if (mode === "stars") {
    buildStarTower(world, 300, 3);
    buildStarTower(world, 880, 3);
    buildStarTower(world, 1100, 3);
    addBody(world, spawnWrecker(e, 120, 80, 190));
    addBody(world, spawnBall(e, 480, GROUND_Y - 20, 18));
    addBody(world, spawnBall(e, 780, GROUND_Y - 20, 18));
    world.starsTotal = 3;
  } else if (mode === "bridge") {
    const cart = spawnCart(e, 380, GROUND_Y - 26);
    world.bodies.push(cart, ...cart.wheels);
    world.cart = cart;
    addBody(world, spawnPlank(e, 240, GROUND_Y - 60, 110, 0.3));
    addBody(world, spawnBox(e, 180, GROUND_Y - 28, 56, 0));
    addBody(world, spawnBall(e, 120, GROUND_Y - 20, 18));
  } else if (mode === "sky") {
    addBody(world, spawnBox(e, 900, GROUND_Y - 28, 56, 0));
    addBody(world, spawnBox(e, 900, GROUND_Y - 84, 56, 0));
    addBody(world, spawnPlank(e, 900, GROUND_Y - 120, 130, 0));
    addBody(world, spawnBall(e, 960, GROUND_Y - 20, 18));
    addBody(world, spawnBall(e, 840, GROUND_Y - 20, 18));
  }
}

// One star tower: a stack of boxes welded corner to corner, with a star
// resting in a cradle on top. The cradle is two extra particles braced to
// the top box — the star is narrower than the box, and links do not
// collide, so without the cradle it would drop straight through the
// tower. The star spawns just touching the cradle, never overlapping it,
// so it is not popped out at the start.
function buildStarTower(world, cx, floors) {
  const e = world.engine;
  const boxes = [];
  for (let i = 0; i < floors; i += 1) {
    boxes.push(addBody(world, spawnBox(e, cx, GROUND_Y - 28 - i * 56, 56, 0)));
  }
  for (let i = 0; i + 1 < boxes.length; i += 1) {
    const below = boxes[i].particles;
    const above = boxes[i + 1].particles;
    e.links.push(makeLink(below[0], above[3], { type: "rod", stiff: 1, breakStrain: 0.9 }));
    e.links.push(makeLink(below[1], above[2], { type: "rod", stiff: 1, breakStrain: 0.9 }));
  }
  const star = addBody(world, spawnStar(e, cx, GROUND_Y - floors * 56 - 19.5));
  world.stars.push(star);

  const topBox = boxes[boxes.length - 1];
  const topY = GROUND_Y - floors * 56;
  const capL = makeParticle(cx - 10, topY, { r: 7, invM: 0.8, kind: "box" });
  const capR = makeParticle(cx + 10, topY, { r: 7, invM: 0.8, kind: "box" });
  for (const cap of [capL, capR]) {
    addParticle(e, cap);
    cap.body = topBox.id;
    topBox.particles.push(cap);
  }
  const cradle = [
    makeLink(topBox.particles[0], capL, { type: "rod", stiff: 1, breakStrain: 0.45 }),
    makeLink(topBox.particles[1], capR, { type: "rod", stiff: 1, breakStrain: 0.45 }),
    makeLink(capL, capR, { type: "rod", stiff: 1, breakStrain: 0.45 }),
    makeLink(topBox.particles[0], capR, { type: "rod", stiff: 1, breakStrain: 0.45 }),
    makeLink(topBox.particles[1], capL, { type: "rod", stiff: 1, breakStrain: 0.45 }),
  ];
  for (const link of cradle) addLink(e, link);
  topBox.links.push(...cradle);
}

// Detonate every live bomb at once (the B key and the Detonate button).
export function detonateAll(world) {
  const bombs = world.bodies.filter((b) => b.kind === "bomb");
  for (const b of bombs) detonateBomb(world, b);
}

export function detonateBomb(world, body) {
  const p = body.particles[0];
  if (!p) return;
  const x = p.x;
  const y = p.y;
  explode(world.engine, x, y, 250, 2600);
  burst(world, x, y, 26, "#ff9f1c", "spark");
  burst(world, x, y, 18, "#5a5a5a", "smoke");
  burst(world, x, y, 10, "#ffd166", "dust");
  world.shake = 14;
  world.smashed += 1;
  removeBody(world, body);
  if (world.onEvent) world.onEvent("boom", { x, y });
}

// A spray of short-lived decorative particles.
export function burst(world, x, y, n, color, kind) {
  for (let i = 0; i < n; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 220;
    world.effects.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0,
      maxLife: 0.5 + Math.random() * 0.7,
      size: 2 + Math.random() * 4,
      color,
      kind,
    });
  }
}

function confetti(world) {
  const palette = ["#ffd166", "#ef476f", "#4cc9f0", "#90be6d", "#e4572e"];
  for (let i = 0; i < 90; i += 1) {
    world.effects.push({
      x: 200 + Math.random() * 880,
      y: -20 - Math.random() * 120,
      vx: (Math.random() - 0.5) * 120,
      vy: 60 + Math.random() * 160,
      life: 0,
      maxLife: 2.5 + Math.random(),
      size: 4 + Math.random() * 4,
      color: palette[i % palette.length],
      kind: "confetti",
    });
  }
}

// Push every motor wheel (loose motors and the cart's pair) sideways.
// dir is -1, 0 or +1; the rim particles get a smaller push so the wheel
// reads as rolling, and the drawn angle advances with it.
export function driveMotors(world, dir) {
  if (dir === 0) return;
  for (const b of world.bodies) {
    if (b.kind !== "motor" && b.kind !== "cart") continue;
    const wheels = b.kind === "cart" ? b.wheels : [b];
    for (const wheel of wheels) {
      const hub = wheel.particles[0];
      if (!hub) continue;
      const push = 26 * dir;
      hub.px -= push * 0.016;
      wheel.angle = (wheel.angle ?? 0) + dir * 0.09;
      for (const rim of wheel.particles.slice(1)) {
        rim.px -= push * 0.008;
      }
    }
  }
}

// Advance the game one fixed step: physics first, then the rules that
// read the settled state — fuses, star collection, records, effects, and
// finally the win check.
export function stepWorld(world, dt) {
  world.time += dt;
  if (world.paused) return;
  stepEngine(world.engine, dt);

  for (const b of [...world.bodies]) {
    if (b.kind !== "bomb") continue;
    b.fuse -= dt;
    if (b.fuse <= 0) detonateBomb(world, b);
  }

  // A star counts when it reaches the ground, or when it has fallen well
  // below where it started (into the pit, say).
  for (const s of [...world.stars]) {
    if (s.collected) continue;
    const p = s.particles[0];
    if (!p) continue;
    const onGround = p.y + p.r >= GROUND_Y - 3;
    const fellFar = p.y > s.homeY + 170;
    if (!onGround && !fellFar) continue;
    s.collected = true;
    world.starsCollected += 1;
    world.score += 500;
    burst(world, p.x, p.y, 24, "#ffd166", "spark");
    if (world.onEvent) world.onEvent("star", { x: p.x, y: p.y, count: world.starsCollected });
    removeBody(world, s);
  }

  // Tallest point reached by anything the player can move.
  let highest = GROUND_Y;
  for (const b of world.bodies) {
    if (b.kind === "star") continue;
    for (const p of b.particles) {
      if (p.fixed) continue;
      if (p.y < highest) highest = p.y;
    }
  }
  const heightNow = Math.max(0, GROUND_Y - highest);
  if (heightNow > world.bestHeight) world.bestHeight = heightNow;

  for (const fx of world.effects) {
    fx.life += dt;
    fx.x += fx.vx * dt;
    fx.y += fx.vy * dt;
    fx.vy += (fx.kind === "confetti" ? 60 : 320) * dt;
    fx.vx *= 0.99;
  }
  world.effects = world.effects.filter((fx) => fx.life < fx.maxLife);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 40);

  checkWin(world);
}

function checkWin(world) {
  if (world.won) return;
  let won = false;
  if (world.mode === "stars" && world.starsTotal > 0 && world.starsCollected >= world.starsTotal) won = true;
  if (world.mode === "bridge" && world.cart) {
    const lead = world.cart.particles[0];
    if (lead && lead.x > PIT.right + 60) won = true;
  }
  if (world.mode === "sky" && world.bestHeight >= GROUND_Y - SKY_LINE_Y) won = true;
  if (!won) return;
  world.won = true;
  world.score += 1000;
  confetti(world);
  const challenge = CHALLENGES[world.mode];
  if (world.onEvent) {
    world.onEvent("win", { title: challenge.winTitle, text: challenge.winText, score: world.score });
  }
}

// The erase tool: remove whichever body has a particle closest to the
// click, provided it lands within 40 px.
export function eraseAt(world, x, y) {
  let target = null;
  let targetDist = 40;
  for (const b of world.bodies) {
    for (const p of b.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < targetDist) {
        targetDist = d;
        target = b;
      }
    }
  }
  if (!target) return false;
  burst(world, x, y, 10, "#ef476f", "dust");
  removeBody(world, target);
  if (world.onEvent) world.onEvent("erase", {});
  return true;
}

// The closest loose particle to a point — grab and weld both start here.
export function nearestParticle(world, x, y, maxD = 48) {
  let best = null;
  let bestDist = maxD;
  for (const b of world.bodies) {
    for (const p of b.particles) {
      if (p.fixed) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
  }
  return best;
}
