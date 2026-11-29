// Pointer and keyboard handling. Clicks place parts, the grab tool
// drags them on a spring, the weld tool joins two parts with a rod, and
// the keys select tools, rotate the ghost, drive motors, flip gravity
// and set the bombs off. Everything funnels into world.js actions.

import { TOOL_BY_KEY } from "./config.js";
import { spawnPart, eraseAt, nearestParticle, detonateAll } from "./world.js";
import { makeParticle, makeLink, removeLink } from "./physics.js";
import { unlockAudio, playClick } from "./audio.js";

const PLACE_TOOLS = new Set(["box", "ball", "plank", "wheel", "motor", "rope", "spring", "balloon", "bomb"]);
const SNAP = 8;

export function createInput(world, canvas, hooks) {
  const input = {
    tool: "box",
    angle: 0,
    mouse: { x: 640, y: 300, down: false, inside: false },
    driveDir: 0,
    ghost: null,
    grabbed: null,
    grabLink: null,
    mouseParticle: null,
    weldFirst: null,
  };

  // Canvas pixels to world coordinates (the stage is a fixed 1280x720).
  function toWorld(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * 1280,
      y: ((ev.clientY - rect.top) / rect.height) * 720,
    };
  }

  function snap(v, free) {
    return free ? v : Math.round(v / SNAP) * SNAP;
  }

  function refreshGhost() {
    if (!input.mouse.inside || !PLACE_TOOLS.has(input.tool)) {
      input.ghost = null;
      return;
    }
    input.ghost = {
      kind: input.tool,
      x: snap(input.mouse.x, false),
      y: snap(input.mouse.y, false),
      angle: input.angle,
    };
  }

  function placeAt(x, y, free) {
    const body = spawnPart(world, input.tool, snap(x, free), snap(y, free), input.angle);
    if (body && hooks.onPlace) hooks.onPlace(input.tool);
    return body;
  }

  canvas.addEventListener("pointerdown", (ev) => {
    unlockAudio();
    canvas.setPointerCapture(ev.pointerId);
    const pos = toWorld(ev);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
    input.mouse.down = true;
    const free = ev.altKey;

    if (PLACE_TOOLS.has(input.tool)) {
      placeAt(pos.x, pos.y, free);
    } else if (input.tool === "erase") {
      eraseAt(world, pos.x, pos.y);
    } else if (input.tool === "grab") {
      const p = nearestParticle(world, pos.x, pos.y, 60);
      if (p) {
        // Drag on a soft spring tied to a pinned mouse particle: strong
        // enough to throw with, gentle enough not to tear parts apart.
        input.grabbed = p;
        input.mouseParticle = makeParticle(pos.x, pos.y, { r: 2, fixed: true, invM: 0, kind: "dot" });
        world.engine.particles.push(input.mouseParticle);
        input.grabLink = makeLink(input.mouseParticle, p, { type: "spring", stiff: 0.25, breakStrain: Infinity });
        world.engine.links.push(input.grabLink);
      }
    } else if (input.tool === "weld") {
      const p = nearestParticle(world, pos.x, pos.y, 60);
      if (p && !input.weldFirst) {
        input.weldFirst = p;
        if (hooks.onToast) hooks.onToast("Weld: now click a second part.");
      } else if (p && p !== input.weldFirst) {
        const link = makeLink(input.weldFirst, p, { type: "rod", stiff: 1, breakStrain: 0.45 });
        world.engine.links.push(link);
        if (hooks.onToast) hooks.onToast("Welded!");
        playClick();
        input.weldFirst = null;
      }
    }
    refreshGhost();
  });

  canvas.addEventListener("pointermove", (ev) => {
    const pos = toWorld(ev);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
    input.mouse.inside = true;
    if (input.mouseParticle) {
      input.mouseParticle.x = pos.x;
      input.mouseParticle.y = pos.y;
      input.mouseParticle.px = pos.x;
      input.mouseParticle.py = pos.y;
    }
    refreshGhost();
  });

  function releasePointer() {
    input.mouse.down = false;
    if (input.grabLink) {
      removeLink(world.engine, input.grabLink);
      input.grabLink = null;
    }
    if (input.mouseParticle) {
      world.engine.particles = world.engine.particles.filter((p) => p !== input.mouseParticle);
      input.mouseParticle = null;
    }
    input.grabbed = null;
  }
  canvas.addEventListener("pointerup", releasePointer);
  canvas.addEventListener("pointercancel", releasePointer);
  canvas.addEventListener("pointerleave", () => {
    input.mouse.inside = false;
    input.ghost = null;
  });
  canvas.addEventListener("contextmenu", (ev) => ev.preventDefault());

  window.addEventListener("keydown", (ev) => {
    if (ev.repeat) return;
    const key = ev.key.toLowerCase();
    if (TOOL_BY_KEY[key]) {
      setTool(input, TOOL_BY_KEY[key], hooks);
      return;
    }
    switch (key) {
      case " ":
        ev.preventDefault();
        world.paused = !world.paused;
        if (hooks.onPause) hooks.onPause(world.paused);
        break;
      case "r":
        input.angle += Math.PI / 12;
        refreshGhost();
        break;
      case "c":
        if (hooks.onClear) hooks.onClear();
        break;
      case "b":
        detonateAll(world);
        break;
      case "g":
        world.gravityFlipped = !world.gravityFlipped;
        world.engine.gravity = world.gravityFlipped ? -1500 : 1500;
        if (hooks.onToast) hooks.onToast(world.gravityFlipped ? "Gravity flipped!" : "Gravity restored.");
        break;
      case "m":
        if (hooks.onMute) hooks.onMute();
        break;
      case "arrowleft":
        input.driveDir = -1;
        ev.preventDefault();
        break;
      case "arrowright":
        input.driveDir = 1;
        ev.preventDefault();
        break;
      default:
        break;
    }
  });

  window.addEventListener("keyup", (ev) => {
    const key = ev.key.toLowerCase();
    if (key === "arrowleft" && input.driveDir === -1) input.driveDir = 0;
    if (key === "arrowright" && input.driveDir === 1) input.driveDir = 0;
  });

  return input;
}

// Select a tool: update the state, clear any half-finished weld, light
// up the matching toolbar button, and let the HUD swap its hint text.
export function setTool(input, tool, hooks) {
  input.tool = tool;
  input.weldFirst = null;
  const buttons = document.querySelectorAll("#toolbar .tool[data-tool]");
  buttons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tool === tool);
  });
  if (hooks && hooks.onTool) hooks.onTool(tool);
  playClick();
}
