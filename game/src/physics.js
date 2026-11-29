// The physics core: a Verlet particle engine with distance links.
// Particles carry their previous position, so velocity is implicit; links
// are constraints the solver relaxes until the structure holds together.
// This module steps the world and reports breaks and hard impacts through
// callbacks — it knows nothing about drawing, scoring or challenges.

import { PHYSICS } from "./config.js";

let particleSeq = 1;
let linkSeq = 1;

// A single point mass. `invM` is inverse mass (0 = immovable), `gravScale`
// multiplies gravity for this particle alone (balloons use a negative one),
// and `spin` is spare state the renderer uses for rolling wheels.
export function makeParticle(x, y, opts = {}) {
  const p = {
    id: particleSeq++,
    x,
    y,
    px: x,
    py: y,
    invM: 1,
    r: 6,
    gravScale: 1,
    fixed: false,
    body: 0,
    kind: "dot",
    spin: 0,
    dead: false,
  };
  if (opts.invM !== undefined) p.invM = opts.invM;
  if (opts.r !== undefined) p.r = opts.r;
  if (opts.gravScale !== undefined) p.gravScale = opts.gravScale;
  if (opts.fixed !== undefined) p.fixed = opts.fixed;
  if (opts.body !== undefined) p.body = opts.body;
  if (opts.kind !== undefined) p.kind = opts.kind;
  return p;
}

// A link joins two particles at a rest length. Rods hold both ways, ropes
// only pull once taut, springs push and pull softly. A link whose strain
// passes `breakStrain` snaps; solid rods double as walkable surfaces.
export function makeLink(a, b, opts = {}) {
  const link = {
    id: linkSeq++,
    a,
    b,
    rest: Math.hypot(b.x - a.x, b.y - a.y),
    type: "rod",
    stiff: 1,
    breakStrain: Infinity,
    solid: false,
    body: 0,
    broken: false,
    strain: 0,
  };
  if (opts.rest !== undefined) link.rest = opts.rest;
  if (opts.type !== undefined) link.type = opts.type;
  if (opts.stiff !== undefined) link.stiff = opts.stiff;
  if (opts.breakStrain !== undefined) link.breakStrain = opts.breakStrain;
  if (opts.solid !== undefined) link.solid = opts.solid;
  if (opts.body !== undefined) link.body = opts.body;
  return link;
}

export function createEngine() {
  const engine = {
    particles: [],
    links: [],
    segments: [],
    gravity: PHYSICS.gravity,
    brokenCount: 0,
    onBreak: null,
    onImpact: null,
  };
  return engine;
}

export function addParticle(engine, p) {
  engine.particles.push(p);
  return p;
}

export function addLink(engine, link) {
  engine.links.push(link);
  return link;
}

export function removeParticle(engine, p) {
  p.dead = true;
  engine.particles = engine.particles.filter((other) => other !== p);
  engine.links = engine.links.filter((l) => l.a !== p && l.b !== p);
}

export function removeLink(engine, link) {
  engine.links = engine.links.filter((l) => l !== link);
}

// Verlet integration: move each free particle by its implied velocity,
// then let gravity add to the vertical component.
function integrate(engine, dt) {
  const g = engine.gravity * dt * dt;
  for (const p of engine.particles) {
    if (p.fixed || p.invM === 0) continue;
    const keep = PHYSICS.damping;
    const vx = (p.x - p.px) * keep;
    const vy = (p.y - p.py) * keep;
    p.px = p.x;
    p.py = p.y;
    p.x = p.x + vx;
    p.y = p.y + vy + g * p.gravScale;
  }
}

// One relaxation pass over the links. Broken links are reported and then
// dropped from the engine at the end of the pass.
function solveLinks(engine) {
  for (const l of engine.links) {
    if (l.broken) continue;
    const a = l.a;
    const b = l.b;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    let dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 0.0001) dist = 0.0001;
    if (l.type === "rope" && dist <= l.rest) {
      l.strain = 0;
      continue;
    }
    // Strain is relative to the rest length; the floor of 8 keeps a weld
    // between coincident points (rest 0) from dividing by zero.
    l.strain = Math.abs(dist - l.rest) / Math.max(l.rest, 8);
    if (l.strain > l.breakStrain) {
      l.broken = true;
      engine.brokenCount += 1;
      if (engine.onBreak) engine.onBreak(l, (a.x + b.x) / 2, (a.y + b.y) / 2);
      continue;
    }
    const totalInvM = a.invM + b.invM;
    if (totalInvM === 0) continue;
    const share = (l.stiff * (dist - l.rest)) / dist;
    const moveX = dx * share;
    const moveY = dy * share;
    const aShare = a.invM / totalInvM;
    const bShare = b.invM / totalInvM;
    if (!a.fixed) {
      a.x += moveX * aShare;
      a.y += moveY * aShare;
    }
    if (!b.fixed) {
      b.x -= moveX * bShare;
      b.y -= moveY * bShare;
    }
  }
  engine.links = engine.links.filter((l) => !l.broken);
}

// Push one particle out of a line segment (a static collider, or a solid
// plank seen edge-on). The particle leaves by the side it arrived from —
// judged by its previous position — so a particle that slips a hair under
// a surface is pushed back up, never shoved through the floor.
function collideSegment(engine, p, seg, pad = 0) {
  const ex = seg.x2 - seg.x1;
  const ey = seg.y2 - seg.y1;
  const lenSq = ex * ex + ey * ey || 1;
  let t = ((p.x - seg.x1) * ex + (p.y - seg.y1) * ey) / lenSq;
  if (t < 0) t = 0;
  if (t > 1) t = 1;
  const nearX = seg.x1 + ex * t;
  const nearY = seg.y1 + ey * t;
  const offX = p.x - nearX;
  const offY = p.y - nearY;
  const dist = Math.hypot(offX, offY);
  const reach = p.r + pad;
  if (dist >= reach) return;

  let nx = p.px - nearX;
  let ny = p.py - nearY;
  const nLen = Math.hypot(nx, ny);
  if (nLen < 0.001) {
    const segLen = Math.sqrt(lenSq);
    nx = ey / segLen;
    ny = -ex / segLen;
  } else {
    nx = nx / nLen;
    ny = ny / nLen;
  }
  const push = reach - dist;
  p.x += nx * push;
  p.y += ny * push;

  // Friction bleeds off the velocity component along the segment.
  const vx = p.x - p.px;
  const vy = p.y - p.py;
  const along = vx * -ny + vy * nx;
  const friction = seg.friction ?? 0.2;
  p.px += -ny * along * friction;
  p.py += nx * along * friction;

  if (engine.onImpact) {
    const speed = Math.hypot(vx, vy) / (PHYSICS.step / PHYSICS.substeps);
    if (speed > 260) engine.onImpact(p, speed);
  }
}

// All collision work for one substep: particles against static segments,
// against solid planks, against the world bounds, and against each other.
function collide(engine) {
  const ps = engine.particles;

  // Welded pairs (joined by a link of rest length under 2) sit on top of
  // each other on purpose; the pair solver must never push them apart.
  const welded = new Set();
  for (const l of engine.links) {
    if (l.rest >= 2) continue;
    const lo = Math.min(l.a.id, l.b.id);
    const hi = Math.max(l.a.id, l.b.id);
    welded.add(lo + ":" + hi);
  }

  for (const p of ps) {
    if (p.fixed) continue;
    for (const seg of engine.segments) collideSegment(engine, p, seg);
    // A solid plank is a floor you can stand on, not just two points:
    // test every free particle against every solid rod of another body.
    for (const l of engine.links) {
      if (l.type !== "rod" || !l.solid || l.broken) continue;
      if (l.a === p || l.b === p) continue;
      if (p.body === l.body) continue;
      collideSegment(engine, p, { x1: l.a.x, y1: l.a.y, x2: l.b.x, y2: l.b.y, friction: 0.2 }, 4);
    }
    if (p.x < p.r) p.x = p.r;
    if (p.x > 1280 - p.r) p.x = 1280 - p.r;
    if (p.y < p.r) p.y = p.r;
  }

  for (let i = 0; i < ps.length; i += 1) {
    const a = ps[i];
    for (let j = i + 1; j < ps.length; j += 1) {
      const b = ps[j];
      if (a.fixed && b.fixed) continue;
      const lo = Math.min(a.id, b.id);
      const hi = Math.max(a.id, b.id);
      if (welded.has(lo + ":" + hi)) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.r + b.r;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const totalInvM = a.invM + b.invM;
      if (totalInvM === 0) continue;
      const overlap = (minDist - dist) / dist;
      const aShare = a.invM / totalInvM;
      const bShare = b.invM / totalInvM;
      if (!a.fixed) {
        a.x -= dx * overlap * aShare;
        a.y -= dy * overlap * aShare;
      }
      if (!b.fixed) {
        b.x += dx * overlap * bShare;
        b.y += dy * overlap * bShare;
      }
      // Tangential friction between the pair, so piles settle instead of
      // jittering forever.
      const nx = dx / dist;
      const ny = dy / dist;
      const relVx = (b.x - b.px) - (a.x - a.px);
      const relVy = (b.y - b.py) - (a.y - a.py);
      const normalPart = relVx * nx + relVy * ny;
      const tangX = relVx - normalPart * nx;
      const tangY = relVy - normalPart * ny;
      const grip = 0.3;
      if (!a.fixed) {
        a.px -= tangX * grip * aShare;
        a.py -= tangY * grip * aShare;
      }
      if (!b.fixed) {
        b.px += tangX * grip * bShare;
        b.py += tangY * grip * bShare;
      }
    }
  }
}

// Step the whole engine by dt: split into substeps, and inside each one
// integrate, relax the links several times, then resolve collisions.
export function stepEngine(engine, dt) {
  const h = dt / PHYSICS.substeps;
  for (let s = 0; s < PHYSICS.substeps; s += 1) {
    integrate(engine, h);
    for (let pass = 0; pass < PHYSICS.iterations; pass += 1) solveLinks(engine);
    collide(engine);
  }
}

// A radial explosion: particles inside the radius are kicked away from the
// centre (weaker with distance), links near the centre snap. Returns how
// many particles were caught in the blast.
export function explode(engine, x, y, radius, power) {
  let hits = 0;
  for (const p of engine.particles) {
    if (p.fixed || p.invM === 0) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0 || dist > radius) continue;
    const kick = power * (1 - dist / radius);
    p.px -= (dx / dist) * kick * 0.016;
    p.py -= (dy / dist) * kick * 0.016;
    hits += 1;
  }
  for (const l of engine.links) {
    const midX = (l.a.x + l.b.x) / 2;
    const midY = (l.a.y + l.b.y) / 2;
    if (Math.hypot(midX - x, midY - y) < radius * 0.7) {
      l.broken = true;
      engine.brokenCount += 1;
      if (engine.onBreak) engine.onBreak(l, midX, midY);
    }
  }
  engine.links = engine.links.filter((l) => !l.broken);
  return hits;
}
