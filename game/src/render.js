// The renderer: everything the player sees, drawn on one canvas. It only
// reads the world — sky and hills behind, terrain, then links under the
// bodies they join, bodies, effects, and the placement ghost on top.

import { VIEW, GROUND_Y, PIT, SKY_LINE_Y, COLOURS } from "./config.js";

let cachedSky = null;

function skyGradient(ctx) {
  if (cachedSky) return cachedSky;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, COLOURS.skyTop);
  grad.addColorStop(0.62, "#a8cfe8");
  grad.addColorStop(1, COLOURS.skyBottom);
  cachedSky = grad;
  return grad;
}

function paintCloud(ctx, x, y, scale) {
  ctx.beginPath();
  ctx.arc(x, y, 26 * scale, 0, Math.PI * 2);
  ctx.arc(x + 24 * scale, y - 8 * scale, 20 * scale, 0, Math.PI * 2);
  ctx.arc(x + 48 * scale, y, 24 * scale, 0, Math.PI * 2);
  ctx.arc(x + 24 * scale, y + 8 * scale, 20 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function paintBackdrop(ctx, time) {
  ctx.fillStyle = skyGradient(ctx);
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // The sun, with a halo from the shadow blur.
  ctx.save();
  ctx.fillStyle = "#fff3b0";
  ctx.shadowColor = "#ffe27a";
  ctx.shadowBlur = 40;
  ctx.beginPath();
  ctx.arc(1120, 96, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Four clouds drifting slowly across the sky.
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + time * 12) % 1500) - 120;
    paintCloud(ctx, cx, 70 + i * 42, 1 - i * 0.12);
  }

  // Rolling hills on the horizon.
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

function paintTerrain(ctx) {
  // Brown earth under a green skin, with the pit cut through the middle.
  ctx.fillStyle = COLOURS.dirt;
  ctx.fillRect(0, GROUND_Y, PIT.left, VIEW.height - GROUND_Y);
  ctx.fillRect(PIT.right, GROUND_Y, VIEW.width - PIT.right, VIEW.height - GROUND_Y);
  ctx.fillRect(PIT.left, PIT.floorY, PIT.right - PIT.left, VIEW.height - PIT.floorY);
  ctx.fillRect(PIT.left, GROUND_Y, 12, PIT.floorY - GROUND_Y);
  ctx.fillRect(PIT.right - 12, GROUND_Y, 12, PIT.floorY - GROUND_Y);

  // A darker band a little way down, to give the cut some depth.
  ctx.fillStyle = COLOURS.dirtDark;
  ctx.fillRect(0, GROUND_Y + 26, PIT.left, 10);
  ctx.fillRect(PIT.right, GROUND_Y + 26, VIEW.width - PIT.right, 10);
  ctx.fillRect(PIT.left, PIT.floorY + 18, PIT.right - PIT.left, 8);

  ctx.fillStyle = COLOURS.grass;
  ctx.fillRect(0, GROUND_Y, PIT.left, 12);
  ctx.fillRect(PIT.right, GROUND_Y, VIEW.width - PIT.right, 12);
  ctx.fillRect(PIT.left, PIT.floorY, PIT.right - PIT.left, 10);

  // Hazard ticks along both cliff lips.
  ctx.fillStyle = "#ffd166";
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(PIT.left - 26 + i * 8, GROUND_Y + 2, 4, 8);
    ctx.fillRect(PIT.right + 2 + i * 8, GROUND_Y + 2, 4, 8);
  }

  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "bold 13px \"Trebuchet MS\", sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("THE GAP", (PIT.left + PIT.right) / 2, PIT.floorY - 14);
}

// The sky challenge's target line, dashed gold across the upper stage.
function paintSkyLine(ctx, world) {
  if (world.mode !== "sky") return;
  ctx.save();
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(60, SKY_LINE_Y);
  ctx.lineTo(VIEW.width - 60, SKY_LINE_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 15px \"Trebuchet MS\", sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("SKY LINE — build up to here", 72, SKY_LINE_Y - 10);
  ctx.restore();
}

// The bridge challenge's finish flag, planted past the far cliff.
function paintFlag(ctx, world) {
  if (world.mode !== "bridge") return;
  const fx = PIT.right + 90;
  ctx.save();
  ctx.strokeStyle = "#5a4632";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fx, GROUND_Y);
  ctx.lineTo(fx, GROUND_Y - 84);
  ctx.stroke();
  ctx.fillStyle = "#90be6d";
  ctx.beginPath();
  ctx.moveTo(fx, GROUND_Y - 84);
  ctx.lineTo(fx + 46, GROUND_Y - 70);
  ctx.lineTo(fx, GROUND_Y - 56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#3d6b2a";
  ctx.font = "bold 13px \"Trebuchet MS\", sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("FINISH", fx + 22, GROUND_Y + 22);
  ctx.restore();
}

// Links blush as they strain: calm under 12% stretch, amber as it builds,
// and hot orange-red once a snap is close.
function strainTint(base, strain) {
  if (strain < 0.12) return base;
  const t = Math.min(1, (strain - 0.12) / 0.3);
  return t > 0.55 ? "#e4572e" : "#e8a33d";
}

function paintLink(ctx, link) {
  const a = link.a;
  const b = link.b;
  if (a.dead || b.dead) return;

  if (link.type === "rope") {
    ctx.strokeStyle = COLOURS.rope;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    return;
  }

  if (link.type === "spring") {
    // A zigzag coil between the endpoints.
    ctx.strokeStyle = strainTint(COLOURS.spring, link.strain);
    ctx.lineWidth = 4;
    ctx.beginPath();
    const coils = 7;
    for (let i = 0; i <= coils; i += 1) {
      const t = i / coils;
      const x = a.x + (b.x - a.x) * t;
      let y = a.y + (b.y - a.y) * t;
      if (i !== 0 && i !== coils && i % 2 === 1) y += 7;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    return;
  }

  // A rod is a wooden beam: a thick tinted stroke with a darker seam.
  ctx.strokeStyle = strainTint(COLOURS.wood, link.strain);
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = "rgba(122,79,39,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function paintStar(ctx, x, y, r, wobble) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(wobble) * 0.08);
  ctx.fillStyle = COLOURS.star;
  ctx.strokeStyle = COLOURS.starDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function paintBody(ctx, body, time) {
  const ps = body.particles;
  if (ps.length === 0) return;
  const kind = body.kind;

  if (kind === "box" || kind === "cart") {
    const p0 = ps[0];
    const p1 = ps[1];
    const p2 = ps[2];
    const p3 = ps[3];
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
    // Two grain lines crossing the face.
    ctx.strokeStyle = "rgba(122,79,39,0.6)";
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

  if (kind === "ball") {
    const p = ps[0];
    const grad = ctx.createRadialGradient(p.x - 6, p.y - 7, 2, p.x, p.y, p.r + 2);
    grad.addColorStop(0, "#bfefff");
    grad.addColorStop(0.5, COLOURS.ball);
    grad.addColorStop(1, COLOURS.ballDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (kind === "wheel" || kind === "motor") {
    const hub = ps[0];
    const R = body.radius ?? 26;
    ctx.fillStyle = kind === "motor" ? COLOURS.motor : "#2b2d42";
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLOURS.metal;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Three spokes, turned by the wheel's travel angle.
    const base = body.angle ?? 0;
    ctx.strokeStyle = "#d7dee8";
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const a = base + (i / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(hub.x - Math.cos(a) * (R - 4), hub.y - Math.sin(a) * (R - 4));
      ctx.lineTo(hub.x + Math.cos(a) * (R - 4), hub.y + Math.sin(a) * (R - 4));
      ctx.stroke();
    }
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, 6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (kind === "balloon") {
    const envelope = ps[0];
    const hook = ps[1];
    ctx.strokeStyle = "#5a4632";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(envelope.x, envelope.y + 18);
    ctx.lineTo(hook.x, hook.y);
    ctx.stroke();
    const grad = ctx.createRadialGradient(envelope.x - 7, envelope.y - 9, 3, envelope.x, envelope.y, 24);
    grad.addColorStop(0, "#ff8fa3");
    grad.addColorStop(1, COLOURS.balloon);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(envelope.x, envelope.y, 20, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8d2f47";
    ctx.beginPath();
    ctx.moveTo(envelope.x - 5, envelope.y + 22);
    ctx.lineTo(envelope.x + 5, envelope.y + 22);
    ctx.lineTo(envelope.x, envelope.y + 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#5a4632";
    ctx.beginPath();
    ctx.arc(hook.x, hook.y, 5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (kind === "bomb") {
    const p = ps[0];
    const blinkOn = Math.sin(time * 14) > 0;
    ctx.fillStyle = COLOURS.bomb;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = blinkOn ? "#ff5d3a" : "#e4572e";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = blinkOn ? "#ffd166" : "#ff9f1c";
    ctx.beginPath();
    ctx.arc(p.x + 8, p.y - p.r - 2, blinkOn ? 5 : 3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (kind === "star") {
    paintStar(ctx, ps[0].x, ps[0].y, 17, time * 2);
    return;
  }

  if (kind === "rope" || kind === "wrecker") {
    // The rope itself is drawn with the links; only the wrecker's ball
    // needs a body of its own — a dark iron sphere with a gold rim.
    if (kind === "wrecker") {
      const ball = ps[ps.length - 1];
      const grad = ctx.createRadialGradient(ball.x - 7, ball.y - 8, 2, ball.x, ball.y, ball.r + 2);
      grad.addColorStop(0, "#6b7280");
      grad.addColorStop(1, "#1f2430");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    return;
  }

  // Anything else (planks, springs) shows as capped endpoints; the link
  // between them carries the drawing.
  for (const p of ps) {
    ctx.fillStyle = COLOURS.woodDark;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintEffects(ctx, world) {
  for (const fx of world.effects) {
    const remaining = 1 - fx.life / fx.maxLife;
    ctx.globalAlpha = Math.max(0, remaining);
    ctx.fillStyle = fx.color;
    if (fx.kind === "confetti") {
      ctx.save();
      ctx.translate(fx.x, fx.y);
      ctx.rotate(fx.life * 6);
      ctx.fillRect(-fx.size / 2, -fx.size / 4, fx.size, fx.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.size * remaining + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// The ghost: a dashed, half-transparent preview of the part the selected
// tool would place at the cursor.
export function drawGhost(ctx, ghost) {
  if (!ghost) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = "#fff";
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  const kind = ghost.kind;
  if (kind === "box") {
    ctx.save();
    ctx.translate(ghost.x, ghost.y);
    ctx.rotate(ghost.angle);
    ctx.fillRect(-28, -28, 56, 56);
    ctx.strokeRect(-28, -28, 56, 56);
    ctx.restore();
  } else if (kind === "ball") {
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === "plank" || kind === "spring") {
    ctx.save();
    ctx.translate(ghost.x, ghost.y);
    ctx.rotate(ghost.angle);
    ctx.fillRect(-55, -6, 110, 12);
    ctx.strokeRect(-55, -6, 110, 12);
    ctx.restore();
  } else if (kind === "wheel" || kind === "motor") {
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === "balloon") {
    ctx.beginPath();
    ctx.ellipse(ghost.x, ghost.y, 20, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === "bomb") {
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === "rope") {
    ctx.beginPath();
    ctx.moveTo(ghost.x, ghost.y);
    ctx.lineTo(ghost.x, ghost.y + 108);
    ctx.stroke();
  }
  ctx.restore();
}

// One frame. A screen shake, when there is one, offsets the whole scene
// at once; the paused veil is drawn unshaken, on top of everything.
export function render(ctx, world, ghost) {
  ctx.save();
  if (world.shake > 0.5) {
    const jx = (Math.random() - 0.5) * world.shake;
    const jy = (Math.random() - 0.5) * world.shake;
    ctx.translate(jx, jy);
  }
  paintBackdrop(ctx, world.time);
  paintTerrain(ctx);
  paintSkyLine(ctx, world);
  paintFlag(ctx, world);
  for (const link of world.engine.links) paintLink(ctx, link);
  for (const body of world.bodies) paintBody(ctx, body, world.time);
  paintEffects(ctx, world);
  drawGhost(ctx, ghost);
  ctx.restore();

  if (world.paused) {
    ctx.fillStyle = "rgba(20,28,38,0.45)";
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 34px \"Trebuchet MS\", sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED — press Space to resume", VIEW.width / 2, VIEW.height / 2);
  }
}
