// World state: the engine, the bodies in it, challenge scenes, goals and score.
// One job: own the sandbox — what exists, what counts, and when a challenge is won.

import { createEngine, stepEngine, explode, removeParticle, makeLink, makeParticle, addParticle, addLink } from './physics.js';
import { GROUND_Y, PIT, SKY_LINE_Y, PHYSICS, CHALLENGES } from './config.js';
import {
  spawnBox, spawnBall, spawnPlank, spawnWheel, spawnRope, spawnSpring,
  spawnBalloon, spawnBomb, spawnStar, spawnWrecker, spawnCart,
} from './parts.js';

export function createWorld() {
  const engine = createEngine();
  const world = {
    engine,
    bodies: [],
    effects: [],        // dust, sparks, confetti: {x,y,vx,vy,life,maxLife,size,color,kind}
    stars: [],          // star bodies (challenge targets)
    cart: null,
    mode: 'free',
    paused: false,
    muted: false,
    score: 0,
    starsCollected: 0,
    starsTotal: 0,
    smashed: 0,         // broken links + exploded parts
    partsPlaced: 0,
    bestHeight: 0,      // px above ground, best so far
    won: false,
    time: 0,
    shake: 0,
    onEvent: null,      // (type, data) => void — sounds + HUD hooks
    gravityFlipped: false,
  };

  engine.onBreak = (link, x, y) => {
    world.smashed += 1;
    world.score += 10;
    burst(world, x, y, 8, '#cbb89a', 'dust');
    if (world.onEvent) world.onEvent('break', { x, y });
  };
  engine.onImpact = (p, speed) => {
    if (world.onEvent) world.onEvent('impact', { x: p.x, y: p.y, speed });
  };

  buildGround(engine);
  buildPreset(world, 'free');
  return world;
}

/** Static colliders: left plateau, pit walls + floor, right plateau. */
export function buildGround(engine) {
  engine.segments = [
    { x1: -20, y1: GROUND_Y, x2: PIT.left, y2: GROUND_Y, friction: 0.25 },
    { x1: PIT.left, y1: GROUND_Y, x2: PIT.left, y2: PIT.floorY, friction: 0.1 },
    { x1: PIT.left, y1: PIT.floorY, x2: PIT.right, y2: PIT.floorY, friction: 0.25 },
    { x1: PIT.right, y1: PIT.floorY, x2: PIT.right, y2: GROUND_Y, friction: 0.1 },
    { x1: PIT.right, y1: GROUND_Y, x2: 1300, y2: GROUND_Y, friction: 0.25 },
  ];
}

function addBody(world, body) {
  world.bodies.push(body);
  return body;
}

function removeBody(world, body) {
  for (const p of [...body.particles]) removeParticle(world.engine, p);
  world.bodies = world.bodies.filter((b) => b !== body);
  if (body.kind === 'cart' && body.wheels) {
    for (const w of body.wheels) {
      for (const p of [...w.particles]) removeParticle(world.engine, p);
      world.bodies = world.bodies.filter((b) => b !== w);
    }
  }
  if (body.kind === 'star') world.stars = world.stars.filter((s) => s !== body);
  if (world.cart === body) world.cart = null;
}

/** Spawn one part of the named tool at (x, y) with the given angle. */
export function spawnPart(world, tool, x, y, angle = 0) {
  const e = world.engine;
  if (e.particles.length >= PHYSICS.maxParticles) {
    if (world.onEvent) world.onEvent('full', {});
    return null;
  }
  let body = null;
  if (tool === 'box') body = spawnBox(e, x, y, 56, angle);
  else if (tool === 'ball') body = spawnBall(e, x, y, 18);
  else if (tool === 'plank') body = spawnPlank(e, x, y, 110, angle);
  else if (tool === 'wheel') body = spawnWheel(e, x, y, false);
  else if (tool === 'motor') body = spawnWheel(e, x, y, true);
  else if (tool === 'rope') body = spawnRope(e, x, y);
  else if (tool === 'spring') body = spawnSpring(e, x, y, angle);
  else if (tool === 'balloon') body = spawnBalloon(e, x, y);
  else if (tool === 'bomb') body = spawnBomb(e, x, y);
  if (!body) return null;
  addBody(world, body);
  world.partsPlaced += 1;
  world.score += 2;
  return body;
}

/** Clear every player body, keep the ground and the current challenge scene's fixed props. */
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

/** Switch challenge: rebuild the scene, reset the score. */
export function setChallenge(world, mode) {
  clearWorld(world);
  world.mode = mode;
  buildPreset(world, mode);
  if (world.onEvent) world.onEvent('challenge', { mode });
}

/** Build the starting scene for a challenge. */
function buildPreset(world, mode) {
  const e = world.engine;
  if (mode === 'free') {
    // A starter pyramid tower, a ball pyramid and a balloon flyer so the scene is alive at once.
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
  } else if (mode === 'stars') {
    buildStarTower(world, 300, 3);
    buildStarTower(world, 880, 3);
    buildStarTower(world, 1100, 3);
    addBody(world, spawnWrecker(e, 120, 80, 190));
    addBody(world, spawnBall(e, 480, GROUND_Y - 20, 18));
    addBody(world, spawnBall(e, 780, GROUND_Y - 20, 18));
    world.starsTotal = 3;
  } else if (mode === 'bridge') {
    const cart = spawnCart(e, 380, GROUND_Y - 26);
    world.bodies.push(cart, ...cart.wheels);
    world.cart = cart;
    addBody(world, spawnPlank(e, 240, GROUND_Y - 60, 110, 0.3));
    addBody(world, spawnBox(e, 180, GROUND_Y - 28, 56, 0));
    addBody(world, spawnBall(e, 120, GROUND_Y - 20, 18));
  } else if (mode === 'sky') {
    addBody(world, spawnBox(e, 900, GROUND_Y - 28, 56, 0));
    addBody(world, spawnBox(e, 900, GROUND_Y - 84, 56, 0));
    addBody(world, spawnPlank(e, 900, GROUND_Y - 120, 130, 0));
    addBody(world, spawnBall(e, 960, GROUND_Y - 20, 18));
    addBody(world, spawnBall(e, 840, GROUND_Y - 20, 18));
  }
}

/** A wood tower of `floors` boxes with a golden star balanced on top.
 *  The boxes are welded together so the tower stands until something
 *  hits it hard enough to snap the welds. */
function buildStarTower(world, cx, floors) {
  const e = world.engine;
  const boxes = [];
  for (let i = 0; i < floors; i += 1) {
    boxes.push(addBody(world, spawnBox(e, cx, GROUND_Y - 28 - i * 56, 56, 0)));
  }
  for (let i = 0; i + 1 < boxes.length; i += 1) {
    const lower = boxes[i].particles;
    const upper = boxes[i + 1].particles;
    // Weld the touching corners: top-left to bottom-left, top-right to bottom-right.
    e.links.push(makeLink(lower[0], upper[3], { type: 'rod', stiff: 1, breakStrain: 0.9 }));
    e.links.push(makeLink(lower[1], upper[2], { type: 'rod', stiff: 1, breakStrain: 0.9 }));
  }
  const star = addBody(world, spawnStar(e, cx, GROUND_Y - floors * 56 - 19.5));
  world.stars.push(star);
  // Two cap particles on the top edge, 20 apart, for the star to rest in:
  // the star is too small to sit on the two top corners (56 apart), and
  // links alone do not collide, so without a rest it would fall straight
  // through. The caps are braced to each other and to both top corners so
  // the groove is rigid — a single link per cap would let it swing and
  // spill the star. The star just touches the caps (0.1 px), so it is not
  // launched out of the groove at spawn.
  const top = boxes[boxes.length - 1];
  const topY = GROUND_Y - floors * 56;
  const capL = makeParticle(cx - 10, topY, { r: 7, invM: 0.8, kind: 'box' });
  const capR = makeParticle(cx + 10, topY, { r: 7, invM: 0.8, kind: 'box' });
  for (const cap of [capL, capR]) {
    addParticle(e, cap);
    cap.body = top.id;
    top.particles.push(cap);
  }
  const capLinks = [
    makeLink(top.particles[0], capL, { type: 'rod', stiff: 1, breakStrain: 0.45 }),
    makeLink(top.particles[1], capR, { type: 'rod', stiff: 1, breakStrain: 0.45 }),
    makeLink(capL, capR, { type: 'rod', stiff: 1, breakStrain: 0.45 }),
    makeLink(top.particles[0], capR, { type: 'rod', stiff: 1, breakStrain: 0.45 }),
    makeLink(top.particles[1], capL, { type: 'rod', stiff: 1, breakStrain: 0.45 }),
  ];
  for (const l of capLinks) addLink(e, l);
  top.links.push(...capLinks);
}

/** Detonate every bomb in the world. */
export function detonateAll(world) {
  const bombs = world.bodies.filter((b) => b.kind === 'bomb');
  for (const b of bombs) detonateBomb(world, b);
}

export function detonateBomb(world, body) {
  const p = body.particles[0];
  if (!p) return;
  const { x, y } = p;
  explode(world.engine, x, y, 250, 2600);
  burst(world, x, y, 26, '#ff9f1c', 'spark');
  burst(world, x, y, 18, '#5a5a5a', 'smoke');
  burst(world, x, y, 10, '#ffd166', 'dust');
  world.shake = 14;
  world.smashed += 1;
  removeBody(world, body);
  if (world.onEvent) world.onEvent('boom', { x, y });
}

/** Small particle burst for impacts, breaks and explosions. */
export function burst(world, x, y, n, color, kind) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 220;
    world.effects.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      life: 0,
      maxLife: 0.5 + Math.random() * 0.7,
      size: 2 + Math.random() * 4,
      color,
      kind,
    });
  }
}

function confetti(world) {
  const colors = ['#ffd166', '#ef476f', '#4cc9f0', '#90be6d', '#e4572e'];
  for (let i = 0; i < 90; i += 1) {
    world.effects.push({
      x: 200 + Math.random() * 880,
      y: -20 - Math.random() * 120,
      vx: (Math.random() - 0.5) * 120,
      vy: 60 + Math.random() * 160,
      life: 0,
      maxLife: 2.5 + Math.random(),
      size: 4 + Math.random() * 4,
      color: colors[i % colors.length],
      kind: 'confetti',
    });
  }
}

/** Drive all motor wheels: dir -1 left, +1 right. */
export function driveMotors(world, dir) {
  if (dir === 0) return;
  for (const b of world.bodies) {
    if (b.kind !== 'motor' && b.kind !== 'cart') continue;
    const wheels = b.kind === 'cart' ? b.wheels : [b];
    for (const w of wheels) {
      const c = w.particles[0];
      if (!c) continue;
      const force = 26 * dir;
      c.px -= force * 0.016;
      // Spin the rim for the rolling look.
      w.angle = (w.angle ?? 0) + dir * 0.09;
      for (const rim of w.particles.slice(1)) {
        rim.px -= force * 0.008;
      }
    }
  }
}

/** One fixed step: physics, fuses, goals, effects. The order is the game
 *  feel: bombs tick after the physics so a blast moves this step's debris,
 *  and win checks run last, on the settled state. */
export function stepWorld(world, dt) {
  world.time += dt;
  if (world.paused) return;
  stepEngine(world.engine, dt);

  // Bomb fuses.
  for (const b of [...world.bodies]) {
    if (b.kind !== 'bomb') continue;
    b.fuse -= dt;
    if (b.fuse <= 0) detonateBomb(world, b);
  }

  // Stars: collected when they reach the ground or fall far from home.
  for (const s of [...world.stars]) {
    if (s.collected) continue;
    const p = s.particles[0];
    if (!p) continue;
    const onGround = p.y + p.r >= GROUND_Y - 3;
    const fellFar = p.y > s.homeY + 170;
    if (onGround || fellFar) {
      s.collected = true;
      world.starsCollected += 1;
      world.score += 500;
      burst(world, p.x, p.y, 24, '#ffd166', 'spark');
      if (world.onEvent) world.onEvent('star', { x: p.x, y: p.y, count: world.starsCollected });
      removeBody(world, s);
    }
  }

  // Best height of any player-built body particle (fixed anchors don't count).
  let top = GROUND_Y;
  for (const b of world.bodies) {
    if (b.kind === 'star') continue;
    for (const p of b.particles) {
      if (p.fixed) continue;
      if (p.y < top) top = p.y;
    }
  }
  const height = Math.max(0, GROUND_Y - top);
  if (height > world.bestHeight) world.bestHeight = height;

  // Effects.
  for (const fx of world.effects) {
    fx.life += dt;
    fx.x += fx.vx * dt;
    fx.y += fx.vy * dt;
    fx.vy += (fx.kind === 'confetti' ? 60 : 320) * dt;
    fx.vx *= 0.99;
  }
  world.effects = world.effects.filter((fx) => fx.life < fx.maxLife);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 40);

  checkWin(world);
}

function checkWin(world) {
  if (world.won) return;
  const challenge = CHALLENGES[world.mode];
  let won = false;
  if (world.mode === 'stars' && world.starsTotal > 0 && world.starsCollected >= world.starsTotal) won = true;
  if (world.mode === 'bridge' && world.cart) {
    const c = world.cart.particles[0];
    if (c && c.x > PIT.right + 60) won = true;
  }
  if (world.mode === 'sky' && world.bestHeight >= GROUND_Y - SKY_LINE_Y) won = true;
  if (!won) return;
  world.won = true;
  world.score += 1000;
  confetti(world);
  if (world.onEvent) world.onEvent('win', { title: challenge.winTitle, text: challenge.winText, score: world.score });
}

/** Erase the body whose particle is nearest (x, y) within 40 px. */
export function eraseAt(world, x, y) {
  let best = null;
  let bestD = 40;
  for (const b of world.bodies) {
    for (const p of b.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = b; }
    }
  }
  if (best) {
    burst(world, x, y, 10, '#ef476f', 'dust');
    removeBody(world, best);
    if (world.onEvent) world.onEvent('erase', {});
    return true;
  }
  return false;
}

/** Nearest particle to (x, y) within maxD, for grab and weld. */
export function nearestParticle(world, x, y, maxD = 48) {
  let best = null;
  let bestD = maxD;
  for (const b of world.bodies) {
    for (const p of b.particles) {
      if (p.fixed) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
  }
  return best;
}
