// Mouse and keyboard input: tools, placement, grab, weld, erase, driving.
// One job: translate pointer/keyboard events into world actions.

import { TOOL_BY_KEY } from './config.js';
import { spawnPart, eraseAt, nearestParticle, detonateAll } from './world.js';
import { makeParticle, makeLink, removeLink } from './physics.js';
import { unlockAudio, playClick } from './audio.js';

const PLACE_TOOLS = new Set(['box', 'ball', 'plank', 'wheel', 'motor', 'rope', 'spring', 'balloon', 'bomb']);
const SNAP = 8;

export function createInput(world, canvas, hooks) {
  const input = {
    tool: 'box',
    angle: 0,
    mouse: { x: 640, y: 300, down: false, inside: false },
    driveDir: 0,
    ghost: null,
    grabbed: null,
    grabLink: null,
    mouseParticle: null,
    weldFirst: null,
  };

  function toWorld(ev) {
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * 1280;
    const y = ((ev.clientY - rect.top) / rect.height) * 720;
    return { x, y };
  }

  function snap(v, free) {
    return free ? v : Math.round(v / SNAP) * SNAP;
  }

  function updateGhost() {
    const { x, y } = input.mouse;
    if (!input.mouse.inside || !PLACE_TOOLS.has(input.tool)) { input.ghost = null; return; }
    input.ghost = { kind: input.tool, x: snap(x, false), y: snap(y, false), angle: input.angle };
  }

  function placeAt(x, y, free) {
    const body = spawnPart(world, input.tool, snap(x, free), snap(y, free), input.angle);
    if (body && hooks.onPlace) hooks.onPlace(input.tool);
    return body;
  }

  canvas.addEventListener('pointerdown', (ev) => {
    unlockAudio();
    canvas.setPointerCapture(ev.pointerId);
    const { x, y } = toWorld(ev);
    input.mouse.x = x;
    input.mouse.y = y;
    input.mouse.down = true;
    const free = ev.altKey;
    if (PLACE_TOOLS.has(input.tool)) {
      placeAt(x, y, free);
    } else if (input.tool === 'erase') {
      eraseAt(world, x, y);
    } else if (input.tool === 'grab') {
      const p = nearestParticle(world, x, y, 60);
      if (p) {
        input.grabbed = p;
        input.mouseParticle = makeParticle(x, y, { r: 2, fixed: true, invM: 0, kind: 'dot' });
        world.engine.particles.push(input.mouseParticle);
        input.grabLink = makeLink(input.mouseParticle, p, { type: 'spring', stiff: 0.25, breakStrain: Infinity });
        world.engine.links.push(input.grabLink);
      }
    } else if (input.tool === 'weld') {
      const p = nearestParticle(world, x, y, 60);
      if (p) {
        if (!input.weldFirst) {
          input.weldFirst = p;
          if (hooks.onToast) hooks.onToast('Weld: now click a second part.');
        } else if (p !== input.weldFirst) {
          const link = makeLink(input.weldFirst, p, { type: 'rod', stiff: 1, breakStrain: 0.45 });
          world.engine.links.push(link);
          if (hooks.onToast) hooks.onToast('Welded!');
          playClick();
          input.weldFirst = null;
        }
      }
    }
    updateGhost();
  });

  canvas.addEventListener('pointermove', (ev) => {
    const { x, y } = toWorld(ev);
    input.mouse.x = x;
    input.mouse.y = y;
    input.mouse.inside = true;
    if (input.mouseParticle) {
      input.mouseParticle.x = x;
      input.mouseParticle.y = y;
      input.mouseParticle.px = x;
      input.mouseParticle.py = y;
    }
    updateGhost();
  });

  function endPointer() {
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
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', () => {
    input.mouse.inside = false;
    input.ghost = null;
  });

  // Prevent the context menu from interrupting play.
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const key = ev.key.toLowerCase();
    if (TOOL_BY_KEY[key]) {
      setTool(input, TOOL_BY_KEY[key], hooks);
      return;
    }
    if (key === ' ') {
      ev.preventDefault();
      world.paused = !world.paused;
      if (hooks.onPause) hooks.onPause(world.paused);
    } else if (key === 'r') {
      input.angle += Math.PI / 12;
      updateGhost();
    } else if (key === 'c') {
      if (hooks.onClear) hooks.onClear();
    } else if (key === 'b') {
      detonateAll(world);
    } else if (key === 'g') {
      world.gravityFlipped = !world.gravityFlipped;
      world.engine.gravity = world.gravityFlipped ? -1500 : 1500;
      if (hooks.onToast) hooks.onToast(world.gravityFlipped ? 'Gravity flipped!' : 'Gravity restored.');
    } else if (key === 'm') {
      if (hooks.onMute) hooks.onMute();
    } else if (key === 'arrowleft') {
      input.driveDir = -1;
      ev.preventDefault();
    } else if (key === 'arrowright') {
      input.driveDir = 1;
      ev.preventDefault();
    }
  });

  window.addEventListener('keyup', (ev) => {
    const key = ev.key.toLowerCase();
    if ((key === 'arrowleft' && input.driveDir === -1) || (key === 'arrowright' && input.driveDir === 1)) {
      input.driveDir = 0;
    }
  });

  return input;
}

/** Switch the active tool and refresh the toolbar buttons. */
export function setTool(input, tool, hooks) {
  input.tool = tool;
  input.weldFirst = null;
  document.querySelectorAll('#toolbar .tool[data-tool]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  });
  if (hooks && hooks.onTool) hooks.onTool(tool);
  playClick();
}
