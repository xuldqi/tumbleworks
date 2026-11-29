// Renderer: draws the world on the canvas — sky, ground, bodies, links, effects.
// One job: make the physics readable. No simulation here, only drawing.

import { VIEW, GROUND_Y, PIT, SKY_LINE_Y, COLOURS } from './config.js';

let skyGradient = null;

function buildSky(ctx) {
  skyGradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  skyGradient.addColorStop(0, COLOURS.skyTop);
  skyGradient.addColorStop(0.62, '#a8cfe8');
  skyGradient.addColorStop(1, COLOURS.skyBottom);
}

function drawSky(ctx, time) {
  if (!skyGradient) buildSky(ctx);
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Sun with soft glow.
  ctx.save();
  ctx.fillStyle = '#fff3b0';
  ctx.shadowColor = '#ffe27a';
  ctx.shadowBlur = 40;
  ctx.beginPath();
  ctx.arc(1120, 96, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + time * 12) % 1500) - 120;
    const cy = 70 + i * 42;
    cloud(ctx, cx, cy, 1 - i * 0.12);
  }
  // Distant hills.
  ctx.fillStyle = COLOURS.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, GROUND_Y - 150, 470, GROUND_Y);
  ctx.quadraticCurveTo(760, GROUND_Y - 120, 1010, GROUND_Y);
  ctx.quadraticCurveTo(1180, GROUND_Y - 90, 1280, GROUND_Y);
  ctx.lineTo(1280, GROUND_Y);
  ctx.closePath();
  ctx.fill();
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 26 * s, 0, Math.PI * 2);
  ctx.arc(x + 24 * s, y - 8 * s, 20 * s, 0, Math.PI * 2);
  ctx.arc(x + 48 * s, y, 24 * s, 0, Math.PI * 2);
  ctx.arc(x + 24 * s, y + 8 * s, 20 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, world) {
  // Dirt body with a grassy top, and the pit the bridge challenge must span.
  ctx.fillStyle = COLOURS.dirt;
  ctx.fillRect(0, GROUND_Y, PIT.left, VIEW.height - GROUND_Y);
  ctx.fillRect(PIT.right, GROUND_Y, VIEW.width - PIT.right, VIEW.height - GROUND_Y);
  ctx.fillRect(PIT.left, PIT.floorY, PIT.right - PIT.left, VIEW.height - PIT.floorY);
  // Cliff faces inside the pit.
  ctx.fillRect(PIT.left, GROUND_Y, 12, PIT.floorY - GROUND_Y);
  ctx.fillRect(PIT.right - 12, GROUND_Y, 12, PIT.floorY - GROUND_Y);
  // Dirt shading.
  ctx.fillStyle = COLOURS.dirtDark;
  ctx.fillRect(0, GROUND_Y + 26, PIT.left, 10);
  ctx.fillRect(PIT.right, GROUND_Y + 26, VIEW.width - PIT.right, 10);
  ctx.fillRect(PIT.left, PIT.floorY + 18, PIT.right - PIT.left, 8);
  // Grass caps.
  ctx.fillStyle = COLOURS.grass;
  ctx.fillRect(0, GROUND_Y, PIT.left, 12);
  ctx.fillRect(PIT.right, GROUND_Y, VIEW.width - PIT.right, 12);
  ctx.fillRect(PIT.left, PIT.floorY, PIT.right - PIT.left, 10);
  // Pit warning stripes on the cliff edges.
  ctx.save();
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(PIT.left - 26 + i * 8, GROUND_Y + 2, 4, 8);
    ctx.fillRect(PIT.right + 2 + i * 8, GROUND_Y + 2, 4, 8);
  }
  ctx.restore();
  // Pit depth label.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE GAP', (PIT.left + PIT.right) / 2, PIT.floorY - 14);
}

function drawSkyLine(ctx, world) {
  if (world.mode !== 'sky') return;
  ctx.save();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(60, SKY_LINE_Y);
  ctx.lineTo(VIEW.width - 60, SKY_LINE_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SKY LINE — build up to here', 72, SKY_LINE_Y - 10);
  ctx.restore();
}

function drawFlag(ctx, world) {
  if (world.mode !== 'bridge') return;
  const fx = PIT.right + 90;
  ctx.save();
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fx, GROUND_Y);
  ctx.lineTo(fx, GROUND_Y - 84);
  ctx.stroke();
  ctx.fillStyle = '#90be6d';
  ctx.beginPath();
  ctx.moveTo(fx, GROUND_Y - 84);
  ctx.lineTo(fx + 46, GROUND_Y - 70);
  ctx.lineTo(fx, GROUND_Y - 56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3d6b2a';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FINISH', fx + 22, GROUND_Y + 22);
  ctx.restore();
}

/** Strain tint: a link turns from its base colour toward red as it is stressed. */
function stressColour(base, strain) {
  if (strain < 0.12) return base;
  const t = Math.min(1, (strain - 0.12) / 0.3);
  return t > 0.55 ? '#e4572e' : '#e8a33d';
}

function drawLink(ctx, link) {
  const a = link.a;
  const b = link.b;
  if (a.dead || b.dead) return;
  if (link.type === 'rope') {
    ctx.strokeStyle = COLOURS.rope;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    return;
  }
  if (link.type === 'spring') {
    ctx.strokeStyle = stressColour(COLOURS.spring, link.strain);
    ctx.lineWidth = 4;
    ctx.beginPath();
    const segs = 7;
    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t + (i % 2 === 0 ? 0 : 7) * (i === 0 || i === segs ? 0 : 1);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    return;
  }
  // Rod: a wood beam with a darker edge.
  ctx.strokeStyle = stressColour(COLOURS.wood, link.strain);
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122,79,39,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function drawStar(ctx, x, y, r, pulse) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(pulse) * 0.08);
  ctx.fillStyle = COLOURS.star;
  ctx.strokeStyle = COLOURS.starDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBody(ctx, body, time) {
  const ps = body.particles;
  if (ps.length === 0) return;
  if (body.kind === 'box' || body.kind === 'cart') {
    const [p0, p1, p2, p3] = ps;
    ctx.fillStyle = COLOURS.wood;
    ctx.strokeStyle = COLOURS.woodDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Wood grain.
    ctx.strokeStyle = 'rgba(122,79,39,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo((p0.x + p3.x) / 2, (p0.y + p3.y) / 2);
    ctx.lineTo((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo((p0.x + p1.x) / 2, (p0.y + p1.y) / 2);
    ctx.lineTo((p3.x + p2.x) / 2, (p3.y + p2.y) / 2);
    ctx.stroke();
    return;
  }
  if (body.kind === 'ball') {
    const p = ps[0];
    const grad = ctx.createRadialGradient(p.x - 6, p.y - 7, 2, p.x, p.y, p.r + 2);
    grad.addColorStop(0, '#bfefff');
    grad.addColorStop(0.5, COLOURS.ball);
    grad.addColorStop(1, COLOURS.ballDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (body.kind === 'wheel' || body.kind === 'motor') {
    const c = ps[0];
    const R = body.radius ?? 26;
    ctx.fillStyle = body.kind === 'motor' ? COLOURS.motor : '#2b2d42';
    ctx.beginPath();
    ctx.arc(c.x, c.y, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLOURS.metal;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Spokes, rotating with travel.
    const ang = body.angle ?? 0;
    ctx.strokeStyle = '#d7dee8';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const a = ang + (i / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(c.x - Math.cos(a) * (R - 4), c.y - Math.sin(a) * (R - 4));
      ctx.lineTo(c.x + Math.cos(a) * (R - 4), c.y + Math.sin(a) * (R - 4));
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (body.kind === 'balloon') {
    const lift = ps[0];
    const hook = ps[1];
    // String.
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lift.x, lift.y + 18);
    ctx.lineTo(hook.x, hook.y);
    ctx.stroke();
    // Envelope.
    const grad = ctx.createRadialGradient(lift.x - 7, lift.y - 9, 3, lift.x, lift.y, 24);
    grad.addColorStop(0, '#ff8fa3');
    grad.addColorStop(1, COLOURS.balloon);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(lift.x, lift.y, 20, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d2f47';
    ctx.beginPath();
    ctx.moveTo(lift.x - 5, lift.y + 22);
    ctx.lineTo(lift.x + 5, lift.y + 22);
    ctx.lineTo(lift.x, lift.y + 28);
    ctx.closePath();
    ctx.fill();
    // Hook dot.
    ctx.fillStyle = '#5a4632';
    ctx.beginPath();
    ctx.arc(hook.x, hook.y, 5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (body.kind === 'bomb') {
    const p = ps[0];
    const blink = Math.sin(time * 14) > 0;
    ctx.fillStyle = COLOURS.bomb;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = blink ? '#ff5d3a' : '#e4572e';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Fuse spark.
    ctx.fillStyle = blink ? '#ffd166' : '#ff9f1c';
    ctx.beginPath();
    ctx.arc(p.x + 8, p.y - p.r - 2, blink ? 5 : 3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (body.kind === 'star') {
    const p = ps[0];
    drawStar(ctx, p.x, p.y, 17, time * 2);
    return;
  }
  if (body.kind === 'rope' || body.kind === 'wrecker') {
    // Ropes are drawn by their links; draw the end weight for the wrecker.
    if (body.kind === 'wrecker') {
      const ball = ps[ps.length - 1];
      const grad = ctx.createRadialGradient(ball.x - 7, ball.y - 8, 2, ball.x, ball.y, ball.r + 2);
      grad.addColorStop(0, '#6b7280');
      grad.addColorStop(1, '#1f2430');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    return;
  }
  // Plank / spring endpoints: small caps.
  for (const p of ps) {
    ctx.fillStyle = COLOURS.woodDark;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEffects(ctx, world) {
  for (const fx of world.effects) {
    const t = 1 - fx.life / fx.maxLife;
    ctx.globalAlpha = Math.max(0, t);
    ctx.fillStyle = fx.color;
    if (fx.kind === 'confetti') {
      ctx.save();
      ctx.translate(fx.x, fx.y);
      ctx.rotate(fx.life * 6);
      ctx.fillRect(-fx.size / 2, -fx.size / 4, fx.size, fx.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.size * t + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** Draw the placement ghost: where the next part will land. */
export function drawGhost(ctx, ghost) {
  if (!ghost) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  if (ghost.kind === 'box') {
    ctx.save();
    ctx.translate(ghost.x, ghost.y);
    ctx.rotate(ghost.angle);
    ctx.fillRect(-28, -28, 56, 56);
    ctx.strokeRect(-28, -28, 56, 56);
    ctx.restore();
  } else if (ghost.kind === 'ball') {
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (ghost.kind === 'plank' || ghost.kind === 'spring') {
    ctx.save();
    ctx.translate(ghost.x, ghost.y);
    ctx.rotate(ghost.angle);
    ctx.fillRect(-55, -6, 110, 12);
    ctx.strokeRect(-55, -6, 110, 12);
    ctx.restore();
  } else if (ghost.kind === 'wheel' || ghost.kind === 'motor') {
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (ghost.kind === 'balloon') {
    ctx.beginPath();
    ctx.ellipse(ghost.x, ghost.y, 20, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (ghost.kind === 'bomb') {
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (ghost.kind === 'rope') {
    ctx.beginPath();
    ctx.moveTo(ghost.x, ghost.y);
    ctx.lineTo(ghost.x, ghost.y + 108);
    ctx.stroke();
  }
  ctx.restore();
}

/** Full frame: background, world, ghost, effects. The shake offset is
 *  applied to the whole scene so impacts read as one jolt, not layers. */
export function render(ctx, world, ghost) {
  ctx.save();
  if (world.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawSky(ctx, world.time);
  drawGround(ctx, world);
  drawSkyLine(ctx, world);
  drawFlag(ctx, world);
  // Links first (beams under the bodies they join).
  for (const link of world.engine.links) drawLink(ctx, link);
  for (const body of world.bodies) drawBody(ctx, body, world.time);
  drawEffects(ctx, world);
  drawGhost(ctx, ghost);
  ctx.restore();
  // Paused veil.
  if (world.paused) {
    ctx.fillStyle = 'rgba(20,28,38,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press Space to resume', VIEW.width / 2, VIEW.height / 2);
  }
}
