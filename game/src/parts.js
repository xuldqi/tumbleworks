// Part factories: turn a click into a body of particles and links.
// One job: know how each part is built. The engine steps it, the renderer draws it.

import { makeParticle, makeLink, addParticle, addLink } from './physics.js';

let nextBodyId = 1;

function rot(x, y, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [x * c - y * s, x * s + y * c];
}

function newBody(engine, kind, particles, links, meta = {}) {
  const body = { id: nextBodyId++, kind, particles, links, ...meta };
  for (const p of particles) { p.body = body.id; addParticle(engine, p); }
  for (const l of links) { l.body = body.id; addLink(engine, l); }
  return body;
}

/** Wood box: 4 corners, 4 edges + 2 diagonals. size in px, angle in radians. */
export function spawnBox(engine, x, y, size = 56, angle = 0) {
  const h = size / 2;
  const corners = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([cx, cy]) => {
    const [rx, ry] = rot(cx, cy, angle);
    return makeParticle(x + rx, y + ry, { r: 7, invM: 0.8, kind: 'box' });
  });
  const links = [];
  const edge = (i, j) => links.push(makeLink(corners[i], corners[j], { type: 'rod', stiff: 1, breakStrain: 0.45 }));
  edge(0, 1); edge(1, 2); edge(2, 3); edge(3, 0); edge(0, 2); edge(1, 3);
  return newBody(engine, 'box', corners, links, { size, angle });
}

/** Bouncy ball: a single heavy particle. */
export function spawnBall(engine, x, y, r = 18) {
  const p = makeParticle(x, y, { r, invM: 1, kind: 'ball' });
  return newBody(engine, 'ball', [p], [], { radius: r });
}

/** Wood plank: two end particles joined by a rod. length in px. */
export function spawnPlank(engine, x, y, length = 110, angle = 0) {
  const h = length / 2;
  const [ax, ay] = rot(-h, 0, angle);
  const [bx, by] = rot(h, 0, angle);
  const a = makeParticle(x + ax, y + ay, { r: 6, invM: 0.9, kind: 'plank' });
  const b = makeParticle(x + bx, y + by, { r: 6, invM: 0.9, kind: 'plank' });
  const link = makeLink(a, b, { type: 'rod', stiff: 1, breakStrain: 0.35, solid: true });
  return newBody(engine, 'plank', [a, b], [link], { length, angle });
}

/** Wheel: centre + 6 rim particles, spokes and rim links. motor = driveable. */
export function spawnWheel(engine, x, y, motor = false) {
  const R = 26;
  const centre = makeParticle(x, y, { r: 9, invM: 0.9, kind: 'wheel' });
  const rim = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    rim.push(makeParticle(x + Math.cos(a) * R, y + Math.sin(a) * R, { r: 7, invM: 0.9, kind: 'wheel' }));
  }
  const links = [];
  for (let i = 0; i < 6; i += 1) {
    links.push(makeLink(centre, rim[i], { type: 'rod', stiff: 1, breakStrain: 0.6 }));
    links.push(makeLink(rim[i], rim[(i + 1) % 6], { type: 'rod', stiff: 1, breakStrain: 0.6 }));
  }
  return newBody(engine, motor ? 'motor' : 'wheel', [centre, ...rim], links, { radius: R, motor, angle: 0 });
}

/** Rope: hangs from a fixed anchor at (x, y), 6 segments long. */
export function spawnRope(engine, x, y, segments = 6, segLen = 18) {
  const anchor = makeParticle(x, y, { r: 4, fixed: true, invM: 0, kind: 'rope' });
  const pts = [anchor];
  for (let i = 1; i <= segments; i += 1) {
    pts.push(makeParticle(x, y + i * segLen, { r: 4, invM: 1, kind: 'rope' }));
  }
  const links = [];
  for (let i = 0; i < segments; i += 1) {
    links.push(makeLink(pts[i], pts[i + 1], { type: 'rope', stiff: 1, breakStrain: 0.5 }));
  }
  return newBody(engine, 'rope', pts, links, { segments });
}

/** Spring: two particles joined by a soft, bouncy link. */
export function spawnSpring(engine, x, y, angle = 0) {
  const h = 38;
  const [ax, ay] = rot(-h, 0, angle);
  const [bx, by] = rot(h, 0, angle);
  const a = makeParticle(x + ax, y + ay, { r: 7, invM: 1, kind: 'spring' });
  const b = makeParticle(x + bx, y + by, { r: 7, invM: 1, kind: 'spring' });
  const link = makeLink(a, b, { type: 'spring', stiff: 0.12, breakStrain: 1.2 });
  return newBody(engine, 'spring', [a, b], [link], { angle });
}

/** Balloon: a lifting particle tied by a short rope to a hook particle below it. */
export function spawnBalloon(engine, x, y) {
  const lift = makeParticle(x, y, { r: 20, invM: 0.5, gravScale: -2.5, kind: 'balloon' });
  const hook = makeParticle(x, y + 52, { r: 5, invM: 1, kind: 'hook' });
  const link = makeLink(lift, hook, { type: 'rope', stiff: 1, breakStrain: 0.8 });
  return newBody(engine, 'balloon', [lift, hook], [link], {});
}

/** Bomb: one particle with a 3-second fuse. */
export function spawnBomb(engine, x, y) {
  const p = makeParticle(x, y, { r: 16, invM: 0.9, kind: 'bomb' });
  return newBody(engine, 'bomb', [p], [], { fuse: 3 });
}

/** Golden star target: sits on a tower until knocked down. */
export function spawnStar(engine, x, y) {
  const p = makeParticle(x, y, { r: 15, invM: 1, kind: 'star' });
  return newBody(engine, 'star', [p], [], { homeX: x, homeY: y, collected: false });
}

/** Wrecking ball: fixed crane anchor + rope + heavy ball. */
export function spawnWrecker(engine, x, y, length = 150) {
  const anchor = makeParticle(x, y, { r: 4, fixed: true, invM: 0, kind: 'rope' });
  const mid = makeParticle(x, y + length / 2, { r: 4, invM: 1, kind: 'rope' });
  const ball = makeParticle(x, y + length, { r: 24, invM: 0.55, kind: 'ball' });
  const links = [
    makeLink(anchor, mid, { type: 'rope', stiff: 1, breakStrain: 0.5 }),
    makeLink(mid, ball, { type: 'rope', stiff: 1, breakStrain: 0.5 }),
  ];
  return newBody(engine, 'wrecker', [anchor, mid, ball], links, {});
}

/** Cart: a box body with two motor wheels welded on — the bridge challenge vehicle. */
export function spawnCart(engine, x, y) {
  const box = spawnBox(engine, x, y - 34, 52, 0);
  const w1 = spawnWheel(engine, x - 22, y, true);
  const w2 = spawnWheel(engine, x + 22, y, true);
  const links = [];
  const c1 = box.particles[2];
  const c2 = box.particles[3];
  links.push(makeLink(c1, w1.particles[0], { type: 'rod', stiff: 1, breakStrain: 0.5 }));
  links.push(makeLink(c2, w2.particles[0], { type: 'rod', stiff: 1, breakStrain: 0.5 }));
  // Near-vertical links from the top corners: without them the body can
  // rotate on the two diagonal welds and sits crooked on the wheels.
  links.push(makeLink(box.particles[0], w1.particles[0], { type: 'rod', stiff: 1, breakStrain: 0.5 }));
  links.push(makeLink(box.particles[1], w2.particles[0], { type: 'rod', stiff: 1, breakStrain: 0.5 }));
  for (const l of links) { l.body = box.id; addLink(engine, l); }
  box.links.push(...links);
  box.kind = 'cart';
  box.wheels = [w1, w2];
  return box;
}
