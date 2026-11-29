// Staged scenes for the screenshots, chosen with ?shot=start|play|build|end.
// A scene is not a painting: it loads a real challenge scene, plays the
// actual simulation forward for a fixed stretch, and freezes the world
// mid-action — so each screenshot shows the game exactly as it plays.

import { PHYSICS, GROUND_Y } from "./config.js";
import { setChallenge, stepWorld, detonateBomb, spawnPart } from "./world.js";
import { makeLink } from "./physics.js";
import { spawnBalloon, spawnPlank, spawnBall, spawnBox } from "./parts.js";

const STEP = PHYSICS.step;

// Run the world forward `seconds` of game time without drawing.
function run(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepWorld(world, STEP);
}

// Hand a particle a velocity. In Verlet terms that means dragging its
// previous position backwards along the desired motion.
function shove(p, vx, vy) {
  p.px = p.x - vx * STEP;
  p.py = p.y - vy * STEP;
}

// Entry point: stage the named scene and freeze it. The result tells
// main.js whether the title card belongs over the frame.
export function stageShot(name, world) {
  if (name === "play") return stagePlay(world);
  if (name === "build") return stageBuild(world);
  if (name === "end") return stageEnd(world);
  return stageStart(world);
}

// start: the free-play diorama, settled for a moment. Title card shows.
function stageStart(world) {
  setChallenge(world, "free");
  run(world, 1.2);
  world.shotFrozen = true;
  return { title: true };
}

// play: the wrecking ball is already swinging at the middle star tower,
// with two loose balls thrown in from the sides for chaos.
function stagePlay(world) {
  setChallenge(world, "stars");
  const wrecker = world.bodies.find((b) => b.kind === "wrecker");
  const ball = wrecker.particles[wrecker.particles.length - 1];
  shove(ball, 450, -60);
  const first = spawnPart(world, "ball", 180, 300, 0);
  if (first) shove(first.particles[0], 400, -100);
  const second = spawnPart(world, "ball", 740, 260, 0);
  if (second) shove(second.particles[0], 320, -50);
  run(world, 1.0);
  world.shotFrozen = true;
  return { title: false };
}

// Teleport a whole body (positions and previous positions together, so
// no velocity sneaks in).
function shiftBody(body, dx, dy) {
  for (const p of body.particles) {
    p.x += dx;
    p.px += dx;
    p.y += dy;
    p.py += dy;
  }
}

// build: a finished bridge over the gap with the cart parked on it, and
// a balloon flyer — a plank slung under a balloon, a ball riding on top —
// drifting above the crossing.
function stageBuild(world) {
  setChallenge(world, "bridge");
  const e = world.engine;

  const beam = spawnPlank(e, 670, GROUND_Y - 6, 340, 0);
  world.bodies.push(beam);

  // Centre the cart on the beam so the beam stays level under it.
  if (world.cart) {
    let cx = 0;
    let cy = 0;
    for (const p of world.cart.particles) {
      cx += p.x;
      cy += p.y;
    }
    cx /= world.cart.particles.length;
    cy /= world.cart.particles.length;
    const dx = 670 - cx;
    const dy = 562 - cy;
    shiftBody(world.cart, dx, dy);
    for (const wheel of world.cart.wheels) shiftBody(wheel, dx, dy);
  }

  const balloon = spawnBalloon(e, 640, 250);
  world.bodies.push(balloon);
  const plank = spawnPlank(e, 640, 320, 130, 0.05);
  world.bodies.push(plank);
  e.links.push(makeLink(balloon.particles[1], plank.particles[0], { type: "rope", stiff: 1, breakStrain: 0.8 }));
  e.links.push(makeLink(balloon.particles[1], plank.particles[1], { type: "rope", stiff: 1, breakStrain: 0.8 }));
  const rider = spawnBall(e, 640, 292, 16);
  world.bodies.push(rider);

  run(world, 1.0);
  world.shotFrozen = true;
  return { title: false };
}

// end: the stars challenge, won. Bombs at the tower feet bring all three
// towers down inside the first seconds; the frame freezes on the win
// banner, confetti, and a last few parts still raining onto the wreckage.
function stageEnd(world) {
  setChallenge(world, "stars");
  for (const cx of [300, 880, 1100]) {
    const bomb = spawnPart(world, "bomb", cx, GROUND_Y - 30, 0);
    if (bomb) bomb.fuse = 0.25;
  }
  run(world, 3.4);
  // Insurance: if a star is somehow still up, set off anything left and
  // give the towers another two seconds to fall.
  if (!world.won) {
    for (const b of [...world.bodies]) {
      if (b.kind === "bomb") detonateBomb(world, b);
    }
    run(world, 2.0);
  }
  spawnPart(world, "ball", 220, 180, 0);
  spawnPart(world, "ball", 1020, 140, 0);
  spawnPart(world, "box", 520, 90, 0.3);
  run(world, 0.45);
  world.shotFrozen = true;
  return { title: false };
}
