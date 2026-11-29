// Part factories. Each spawn function builds one placeable part out of
// particles and links and registers it with the engine as a body. The
// engine steps the body, world.js tracks it, render.js draws it.

import { makeParticle, makeLink, addParticle, addLink } from "./physics.js";

let bodySeq = 1;

// Rotate an offset by an angle, for placing rotated boxes and planks.
function rotated(dx, dy, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [dx * cos - dy * sin, dx * sin + dy * cos];
}

// Register a finished part: stamp every particle and link with the body
// id, hand them to the engine, and return the body record.
function registerBody(engine, kind, particles, links, meta) {
  const body = Object.assign({ id: bodySeq++, kind, particles, links }, meta || {});
  for (const p of particles) {
    p.body = body.id;
    addParticle(engine, p);
  }
  for (const l of links) {
    l.body = body.id;
    addLink(engine, l);
  }
  return body;
}

// A wooden box: four corner particles held square by four edge rods and
// two diagonal braces. The braces carry a higher break strain than a
// plank, so boxes crumple later than the beams they rest on.
export function spawnBox(engine, x, y, size = 56, angle = 0) {
  const half = size / 2;
  const corners = [];
  for (const [ox, oy] of [[-half, -half], [half, -half], [half, half], [-half, half]]) {
    const [rx, ry] = rotated(ox, oy, angle);
    corners.push(makeParticle(x + rx, y + ry, { r: 7, invM: 0.8, kind: "box" }));
  }
  const links = [];
  const brace = (i, j) => {
    links.push(makeLink(corners[i], corners[j], { type: "rod", stiff: 1, breakStrain: 0.45 }));
  };
  brace(0, 1);
  brace(1, 2);
  brace(2, 3);
  brace(3, 0);
  brace(0, 2);
  brace(1, 3);
  return registerBody(engine, "box", corners, links, { size, angle });
}

// A ball is the simplest part there is: one round, fairly heavy particle.
export function spawnBall(engine, x, y, r = 18) {
  const p = makeParticle(x, y, { r, invM: 1, kind: "ball" });
  return registerBody(engine, "ball", [p], [], { radius: r });
}

// A plank: two end particles and one solid rod between them. Solid is
// what lets other parts rest along the plank's length, not just its ends.
export function spawnPlank(engine, x, y, length = 110, angle = 0) {
  const half = length / 2;
  const [ax, ay] = rotated(-half, 0, angle);
  const [bx, by] = rotated(half, 0, angle);
  const a = makeParticle(x + ax, y + ay, { r: 6, invM: 0.9, kind: "plank" });
  const b = makeParticle(x + bx, y + by, { r: 6, invM: 0.9, kind: "plank" });
  const rod = makeLink(a, b, { type: "rod", stiff: 1, breakStrain: 0.35, solid: true });
  return registerBody(engine, "plank", [a, b], [rod], { length, angle });
}

// A wheel: a hub, six rim particles, spokes from hub to rim and a ring of
// rods around the rim. With `motor` set the wheel can be driven.
export function spawnWheel(engine, x, y, motor = false) {
  const R = 26;
  const hub = makeParticle(x, y, { r: 9, invM: 0.9, kind: "wheel" });
  const rim = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    rim.push(makeParticle(x + Math.cos(a) * R, y + Math.sin(a) * R, { r: 7, invM: 0.9, kind: "wheel" }));
  }
  const links = [];
  for (let i = 0; i < 6; i += 1) {
    links.push(makeLink(hub, rim[i], { type: "rod", stiff: 1, breakStrain: 0.6 }));
    links.push(makeLink(rim[i], rim[(i + 1) % 6], { type: "rod", stiff: 1, breakStrain: 0.6 }));
  }
  const all = [hub].concat(rim);
  return registerBody(engine, motor ? "motor" : "wheel", all, links, { radius: R, motor, angle: 0 });
}

// A rope pinned to the sky at the click point, hanging down in segments.
export function spawnRope(engine, x, y, segments = 6, segLen = 18) {
  const anchor = makeParticle(x, y, { r: 4, fixed: true, invM: 0, kind: "rope" });
  const points = [anchor];
  for (let i = 1; i <= segments; i += 1) {
    points.push(makeParticle(x, y + i * segLen, { r: 4, invM: 1, kind: "rope" }));
  }
  const links = [];
  for (let i = 0; i < segments; i += 1) {
    links.push(makeLink(points[i], points[i + 1], { type: "rope", stiff: 1, breakStrain: 0.5 }));
  }
  return registerBody(engine, "rope", points, links, { segments });
}

// A spring: two end particles on one soft link. Low stiffness and a
// generous break strain make it bounce long before it snaps.
export function spawnSpring(engine, x, y, angle = 0) {
  const half = 38;
  const [ax, ay] = rotated(-half, 0, angle);
  const [bx, by] = rotated(half, 0, angle);
  const a = makeParticle(x + ax, y + ay, { r: 7, invM: 1, kind: "spring" });
  const b = makeParticle(x + bx, y + by, { r: 7, invM: 1, kind: "spring" });
  const link = makeLink(a, b, { type: "spring", stiff: 0.12, breakStrain: 1.2 });
  return registerBody(engine, "spring", [a, b], [link], { angle });
}

// A balloon: a light particle with negative gravity, roped to a hook
// particle hanging below it. Weld the hook to something and it lifts.
export function spawnBalloon(engine, x, y) {
  const envelope = makeParticle(x, y, { r: 20, invM: 0.5, gravScale: -2.5, kind: "balloon" });
  const hook = makeParticle(x, y + 52, { r: 5, invM: 1, kind: "hook" });
  const tether = makeLink(envelope, hook, { type: "rope", stiff: 1, breakStrain: 0.8 });
  return registerBody(engine, "balloon", [envelope, hook], [tether], {});
}

// A bomb: one particle and a fuse counted down by world.js.
export function spawnBomb(engine, x, y) {
  const p = makeParticle(x, y, { r: 16, invM: 0.9, kind: "bomb" });
  return registerBody(engine, "bomb", [p], [], { fuse: 3 });
}

// A golden star: the target of the stars challenge. `homeX/homeY` remember
// where it started so the world can tell when it has fallen far enough.
export function spawnStar(engine, x, y) {
  const p = makeParticle(x, y, { r: 15, invM: 1, kind: "star" });
  return registerBody(engine, "star", [p], [], { homeX: x, homeY: y, collected: false });
}

// A wrecking ball: a fixed crane anchor, a two-link rope, and a heavy
// ball at the end of it. Swing it into things.
export function spawnWrecker(engine, x, y, length = 150) {
  const anchor = makeParticle(x, y, { r: 4, fixed: true, invM: 0, kind: "rope" });
  const middle = makeParticle(x, y + length / 2, { r: 4, invM: 1, kind: "rope" });
  const ball = makeParticle(x, y + length, { r: 24, invM: 0.55, kind: "ball" });
  const links = [
    makeLink(anchor, middle, { type: "rope", stiff: 1, breakStrain: 0.5 }),
    makeLink(middle, ball, { type: "rope", stiff: 1, breakStrain: 0.5 }),
  ];
  return registerBody(engine, "wrecker", [anchor, middle, ball], links, {});
}

// The bridge challenge's cart: a crate riding on two motor wheels. Four
// rods tie the crate's corners to the wheel hubs — the near-vertical pair
// stops the crate seesawing on the diagonal pair alone.
export function spawnCart(engine, x, y) {
  const crate = spawnBox(engine, x, y - 34, 52, 0);
  const wheelL = spawnWheel(engine, x - 22, y, true);
  const wheelR = spawnWheel(engine, x + 22, y, true);
  const ties = [];
  ties.push(makeLink(crate.particles[2], wheelL.particles[0], { type: "rod", stiff: 1, breakStrain: 0.5 }));
  ties.push(makeLink(crate.particles[3], wheelR.particles[0], { type: "rod", stiff: 1, breakStrain: 0.5 }));
  ties.push(makeLink(crate.particles[0], wheelL.particles[0], { type: "rod", stiff: 1, breakStrain: 0.5 }));
  ties.push(makeLink(crate.particles[1], wheelR.particles[0], { type: "rod", stiff: 1, breakStrain: 0.5 }));
  for (const tie of ties) {
    tie.body = crate.id;
    addLink(engine, tie);
  }
  crate.links.push(...ties);
  crate.kind = "cart";
  crate.wheels = [wheelL, wheelR];
  return crate;
}
