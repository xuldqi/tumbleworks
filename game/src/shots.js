// Screenshot scenes behind ?shot=start|play|build|end.
// One job: set the world to a real, mid-action frame and freeze it there.
// Each scene plays the real rules forward from a fresh world for a fixed
// number of steps, so the frame is what a short game really looks like.

import { PHYSICS, GROUND_Y } from './config.js';
import { setChallenge, stepWorld, detonateBomb, spawnPart } from './world.js';
import { makeLink } from './physics.js';
import { spawnBalloon, spawnPlank, spawnBall, spawnBox } from './parts.js';

const STEP = PHYSICS.step;

/** Step the world n fixed steps without rendering. */
function run(world, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) stepWorld(world, STEP);
}

/** Give a particle a velocity (verlet: shift its previous position). */
function shove(p, vx, vy) {
  p.px = p.x - vx * STEP;
  p.py = p.y - vy * STEP;
}

/**
 * Stage a scene and freeze it. Returns { title: boolean } — whether the
 * title card should show over the frame.
 */
export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'build') return stageBuild(world);
  if (name === 'end') return stageEnd(world);
  return stageStart(world);
}

function stageStart(world) {
  setChallenge(world, 'free');
  run(world, 1.2);
  world.shotFrozen = true;
  return { title: true };
}

function stagePlay(world) {
  // Topple the Stars: the wrecking ball swings into the middle tower.
  setChallenge(world, 'stars');
  const wrecker = world.bodies.find((b) => b.kind === 'wrecker');
  const ball = wrecker.particles[wrecker.particles.length - 1];
  shove(ball, 450, -60);
  // A couple of balls thrown at the left tower for good measure.
  const b1 = spawnPart(world, 'ball', 180, 300, 0);
  if (b1) shove(b1.particles[0], 400, -100);
  const b2 = spawnPart(world, 'ball', 740, 260, 0);
  if (b2) shove(b2.particles[0], 320, -50);
  run(world, 1.0);
  world.shotFrozen = true;
  return { title: false };
}

/** Move a body (all its particles, current and previous positions) by dx, dy. */
function shiftBody(body, dx, dy) {
  for (const p of body.particles) {
    p.x += dx; p.px += dx;
    p.y += dy; p.py += dy;
  }
}

function stageBuild(world) {
  // Bridge the Gap: a plank bridge spanning the gap, the cart parked on it,
  // and a balloon flyer (plank + balloon + ball) floating above the gap.
  setChallenge(world, 'bridge');
  const e = world.engine;
  // One long beam across the gap, resting on both edges.
  const beam = spawnPlank(e, 670, GROUND_Y - 6, 340, 0);
  world.bodies.push(beam);
  // Park the cart on the beam, centred so the beam does not seesaw.
  if (world.cart) {
    let cx = 0;
    let cy = 0;
    for (const p of world.cart.particles) { cx += p.x; cy += p.y; }
    cx /= world.cart.particles.length;
    cy /= world.cart.particles.length;
    const dx = 670 - cx;
    const dy = 562 - cy;
    shiftBody(world.cart, dx, dy);
    for (const w of world.cart.wheels) shiftBody(w, dx, dy);
  }
  // Balloon flyer: balloon tied to both ends of a plank, so it hangs level,
  // with a ball riding on it.
  const balloon = spawnBalloon(e, 640, 250);
  world.bodies.push(balloon);
  const plank = spawnPlank(e, 640, 320, 130, 0.05);
  world.bodies.push(plank);
  e.links.push(makeLink(balloon.particles[1], plank.particles[0], { type: 'rope', stiff: 1, breakStrain: 0.8 }));
  e.links.push(makeLink(balloon.particles[1], plank.particles[1], { type: 'rope', stiff: 1, breakStrain: 0.8 }));
  const rider = spawnBall(e, 640, 292, 16);
  world.bodies.push(rider);
  run(world, 1.0);
  world.shotFrozen = true;
  return { title: false };
}

function stageEnd(world) {
  // Topple the Stars, finished: bombs at the tower bases bring everything
  // down, the stars fall, the win banner goes up with confetti.
  setChallenge(world, 'stars');
  const e = world.engine;
  for (const cx of [300, 880, 1100]) {
    const bomb = spawnPart(world, 'bomb', cx, GROUND_Y - 30, 0);
    if (bomb) bomb.fuse = 0.25;
  }
  run(world, 3.4);
  // If a star somehow survived, drop it by hand through the real rule:
  // shake the towers once more.
  if (!world.won) {
    for (const b of [...world.bodies]) {
      if (b.kind === 'bomb') detonateBomb(world, b);
    }
    run(world, 2.0);
  }
  // Debris still settling: a few parts mid-fall over the wreckage.
  spawnPart(world, 'ball', 220, 180, 0);
  spawnPart(world, 'ball', 1020, 140, 0);
  spawnPart(world, 'box', 520, 90, 0.3);
  run(world, 0.45);
  world.shotFrozen = true;
  return { title: false };
}
