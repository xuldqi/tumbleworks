// Verlet physics engine: particles, links (rods, ropes, springs) and collisions.
// One job: step the simulation. It knows nothing about parts, goals or drawing.

import { PHYSICS } from './config.js';

let nextParticleId = 1;
let nextLinkId = 1;

/** A point mass. invM 0 means pinned in place. gravScale scales gravity (balloons are negative). */
export function makeParticle(x, y, opts = {}) {
  return {
    id: nextParticleId++,
    x, y, px: x, py: y,
    invM: opts.invM ?? 1,
    r: opts.r ?? 6,
    gravScale: opts.gravScale ?? 1,
    fixed: opts.fixed ?? false,
    body: opts.body ?? 0,
    kind: opts.kind ?? 'dot',
    spin: 0,          // visual rotation (wheels)
    dead: false,
  };
}

/**
 * A constraint between two particles.
 * rod: rigid both ways. rope: only pulls when stretched. spring: soft, bouncy.
 * breakStrain: fractional stretch that snaps the link (Infinity = unbreakable).
 */
export function makeLink(a, b, opts = {}) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    id: nextLinkId++,
    a, b,
    rest: opts.rest ?? Math.hypot(dx, dy),
    type: opts.type ?? 'rod',
    stiff: opts.stiff ?? 1,
    breakStrain: opts.breakStrain ?? Infinity,
    solid: opts.solid ?? false, // solid rod links act as a surface other bodies can rest on (planks)
    body: opts.body ?? 0,
    broken: false,
    strain: 0,
  };
}

export function createEngine() {
  return {
    particles: [],
    links: [],
    segments: [],      // static colliders: {x1,y1,x2,y2, friction}
    gravity: PHYSICS.gravity,
    brokenCount: 0,
    onBreak: null,     // (link, x, y) => void
    onImpact: null,    // (particle, speed) => void, throttled by caller
  };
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
  engine.particles = engine.particles.filter((q) => q !== p);
  engine.links = engine.links.filter((l) => l.a !== p && l.b !== p);
}

export function removeLink(engine, link) {
  engine.links = engine.links.filter((l) => l !== link);
}

function integrate(engine, dt) {
  const g = engine.gravity * dt * dt;
  for (const p of engine.particles) {
    if (p.fixed || p.invM === 0) continue;
    const vx = (p.x - p.px) * PHYSICS.damping;
    const vy = (p.y - p.py) * PHYSICS.damping;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + g * p.gravScale;
  }
}

function solveLinks(engine) {
  for (const l of engine.links) {
    if (l.broken) continue;
    const a = l.a;
    const b = l.b;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    if (l.type === 'rope' && dist <= l.rest) { l.strain = 0; continue; }
    const diff = (dist - l.rest) / dist;
    // Strain is measured against the rest length, with a floor so a weld
    // between two coincident points (rest 0) does not divide by zero.
    l.strain = Math.abs(dist - l.rest) / Math.max(l.rest, 8);
    if (l.strain > l.breakStrain) {
      l.broken = true;
      engine.brokenCount += 1;
      if (engine.onBreak) engine.onBreak(l, (a.x + b.x) / 2, (a.y + b.y) / 2);
      continue;
    }
    const w = a.invM + b.invM;
    if (w === 0) continue;
    const k = l.stiff * diff;
    const ox = dx * k;
    const oy = dy * k;
    const wa = a.invM / w;
    const wb = b.invM / w;
    if (!a.fixed) { a.x += ox * wa; a.y += oy * wa; }
    if (!b.fixed) { b.x -= ox * wb; b.y -= oy * wb; }
  }
  engine.links = engine.links.filter((l) => !l.broken);
}

function collideSegment(engine, p, s, extra = 0) {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = s.x1 + dx * t;
  const cy = s.y1 + dy * t;
  const ox = p.x - cx;
  const oy = p.y - cy;
  const d = Math.hypot(ox, oy);
  const reach = p.r + extra;
  if (d >= reach) return;
  // Push side: a segment has two sides, and the particle must leave by the
  // side it came from — its previous position says which. (Pushing away
  // from the line by the current position would shove a particle that just
  // dipped under the surface further down, through the ground.)
  let nx = p.px - cx;
  let ny = p.py - cy;
  let nlen = Math.hypot(nx, ny);
  if (nlen < 0.001) {
    // Previous position sat on the line: use the segment's left normal.
    const sl = Math.sqrt(len2);
    nx = dy / sl;
    ny = -dx / sl;
  } else {
    nx /= nlen;
    ny /= nlen;
  }
  const push = reach - d;
  p.x += nx * push;
  p.y += ny * push;
  // Friction: damp the tangential velocity along the segment.
  const vx = p.x - p.px;
  const vy = p.y - p.py;
  const along = vx * -ny + vy * nx; // tangential component (tangent = (-ny, nx))
  const fr = s.friction ?? 0.2;
  p.px += -ny * along * fr;
  p.py += nx * along * fr;
  if (engine.onImpact) {
    const speed = Math.hypot(vx, vy) / (PHYSICS.step / PHYSICS.substeps);
    if (speed > 260) engine.onImpact(p, speed);
  }
}

function collide(engine) {
  const ps = engine.particles;
  // Pairs joined by a near-zero-rest link (welded corners) never collide:
  // their particles sit on top of each other by design, and the push-apart
  // would fight the weld and snap it on the first step.
  const welded = new Set();
  for (const l of engine.links) {
    if (l.rest < 2) {
      const a = Math.min(l.a.id, l.b.id);
      const b = Math.max(l.a.id, l.b.id);
      welded.add(`${a}:${b}`);
    }
  }
  // Static segments (ground, platforms, pit walls).
  for (const p of ps) {
    if (p.fixed) continue;
    for (const s of engine.segments) collideSegment(engine, p, s);
    // Solid rod links (planks): a plank is a surface other bodies rest on,
    // not just two points — without this, wheels and boxes fall through the
    // middle of any plank bridge.
    for (const l of engine.links) {
      if (l.type !== 'rod' || !l.solid || l.broken) continue;
      if (l.a === p || l.b === p) continue; // its own endpoints
      if (p.body === l.body) continue;      // same body
      collideSegment(engine, p, { x1: l.a.x, y1: l.a.y, x2: l.b.x, y2: l.b.y, friction: 0.2 }, 4);
    }
    // World walls and ceiling.
    if (p.x - p.r < 0) p.x = p.r;
    if (p.x + p.r > 1280) p.x = 1280 - p.r;
    if (p.y - p.r < 0) p.y = p.r;
  }
  // Particle vs particle (circles).
  for (let i = 0; i < ps.length; i += 1) {
    const a = ps[i];
    for (let j = i + 1; j < ps.length; j += 1) {
      const b = ps[j];
      if (a.fixed && b.fixed) continue;
      const keyA = Math.min(a.id, b.id);
      const keyB = Math.max(a.id, b.id);
      if (welded.has(`${keyA}:${keyB}`)) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / d;
      const w = a.invM + b.invM;
      if (w === 0) continue;
      const wa = a.invM / w;
      const wb = b.invM / w;
      const nx = dx / d;
      const ny = dy / d;
      if (!a.fixed) { a.x -= dx * push * wa; a.y -= dy * push * wa; }
      if (!b.fixed) { b.x += dx * push * wb; b.y += dy * push * wb; }
      // Friction: damp the relative tangential velocity so stacks hold still.
      const rvx = (b.x - b.px) - (a.x - a.px);
      const rvy = (b.y - b.py) - (a.y - a.py);
      const vn = rvx * nx + rvy * ny;
      const tvx = rvx - vn * nx;
      const tvy = rvy - vn * ny;
      const f = 0.3;
      if (!a.fixed) { a.px -= tvx * f * wa; a.py -= tvy * f * wa; }
      if (!b.fixed) { b.px += tvx * f * wb; b.py += tvy * f * wb; }
    }
  }
}

/**
 * Advance the simulation by dt seconds (fixed step, substeps inside).
 * Order per substep matters: integrate, relax the links, then collide —
 * collisions last so nothing ends the step inside the ground.
 */
export function stepEngine(engine, dt) {
  const sub = PHYSICS.substeps;
  const h = dt / sub;
  for (let s = 0; s < sub; s += 1) {
    integrate(engine, h);
    for (let i = 0; i < PHYSICS.iterations; i += 1) solveLinks(engine);
    collide(engine);
  }
}

/** Radial blast: push particles away, snap nearby links. Returns hit count. */
export function explode(engine, x, y, radius, power) {
  let hits = 0;
  for (const p of engine.particles) {
    if (p.fixed || p.invM === 0) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius || d === 0) continue;
    const fall = 1 - d / radius;
    const kick = power * fall;
    p.px -= (dx / d) * kick * 0.016;
    p.py -= (dy / d) * kick * 0.016;
    hits += 1;
  }
  for (const l of engine.links) {
    const mx = (l.a.x + l.b.x) / 2;
    const my = (l.a.y + l.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius * 0.7) {
      l.broken = true;
      engine.brokenCount += 1;
      if (engine.onBreak) engine.onBreak(l, mx, my);
    }
  }
  engine.links = engine.links.filter((l) => !l.broken);
  return hits;
}
