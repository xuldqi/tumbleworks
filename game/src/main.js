// Tumbleworks boot and game loop: wire the world, renderer, input, audio and HUD.
// One job: own the frame — step, draw, and keep the DOM in sync with the world.

import { VIEW, PHYSICS, CHALLENGES, TOOLS } from './config.js';
import { createWorld, setChallenge, stepWorld, detonateAll, clearWorld, driveMotors } from './world.js';
import { render } from './render.js';
import { createInput, setTool } from './input.js';
import { stageShot } from './shots.js';
import {
  unlockAudio, setMuted, playThud, playCrack, playBoom, playChime, playFanfare, playClick,
} from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const world = createWorld();
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

// Debug hook for the smoke test: window.__tumbleworks = { ready, error, score, ... }.
window.__tumbleworks = { ready: false, error: null, score: 0, stars: 0, bodies: 0 };
window.addEventListener('error', (ev) => {
  window.__tumbleworks.error = String(ev.message || ev.error || 'unknown error');
});

// ---- HUD ----
const hudScore = document.getElementById('hud-score');
const hudStars = document.getElementById('hud-stars');
const hudHeight = document.getElementById('hud-height');
const hudBroken = document.getElementById('hud-broken');
const hudParts = document.getElementById('hud-parts');
const helpStatus = document.getElementById('help-status');
const toolHint = document.getElementById('tool-hint');
const banner = document.getElementById('banner');
const toast = document.getElementById('toast');
const titleCard = document.getElementById('title-card');
let toastTimer = 0;

function showToast(text) {
  toast.textContent = text;
  toast.classList.remove('hidden');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.add('hidden'), 2400);
}

function showBanner(title, text, score) {
  banner.innerHTML = '';
  const h = document.createElement('h2');
  h.textContent = title;
  const p = document.createElement('p');
  p.textContent = text;
  const s = document.createElement('p');
  s.className = 'banner-score';
  s.textContent = `Score: ${score}`;
  const btn = document.createElement('button');
  btn.textContent = 'Keep building';
  btn.addEventListener('click', () => {
    banner.classList.add('hidden');
    playClick();
  });
  banner.append(h, p, s, btn);
  banner.classList.remove('hidden');
}

function updateHud() {
  hudScore.textContent = String(world.score);
  hudStars.textContent = world.mode === 'stars' ? `${world.starsCollected} / ${world.starsTotal}` : `${world.starsCollected}`;
  hudHeight.textContent = `${(world.bestHeight / 56).toFixed(1)} m`;
  hudBroken.textContent = String(world.smashed);
  hudParts.textContent = String(world.partsPlaced);
  helpStatus.textContent = CHALLENGES[world.mode].status + (world.won ? ' — CHALLENGE COMPLETE!' : '');
  const hook = window.__tumbleworks;
  hook.score = world.score;
  hook.stars = world.starsCollected;
  hook.bodies = world.bodies.length;
  hook.particles = world.engine.particles.length;
}

// ---- world events -> sound + HUD ----
world.onEvent = (type, data) => {
  if (type === 'impact') playThud(data.speed);
  else if (type === 'break') playCrack();
  else if (type === 'boom') playBoom();
  else if (type === 'star') { playChime(); showToast(`Star down! ${data.count} of ${world.starsTotal}`); }
  else if (type === 'win') { playFanfare(); showBanner(data.title, data.text, data.score); }
  else if (type === 'erase') playClick();
  else if (type === 'full') showToast('Too many parts — erase something first.');
  else if (type === 'challenge') { banner.classList.add('hidden'); updateHud(); }
};

// ---- input ----
const input = createInput(world, canvas, {
  onPlace: () => {},
  onToast: showToast,
  onPause: (paused) => showToast(paused ? 'Paused' : 'Resumed'),
  onClear: () => {
    setChallenge(world, world.mode);
    showToast('Cleared — fresh scene.');
  },
  onMute: () => {
    world.muted = !world.muted;
    setMuted(world.muted);
    showToast(world.muted ? 'Muted' : 'Sound on');
  },
  onTool: (tool) => {
    const def = TOOLS.find((t) => t.id === tool);
    if (def) toolHint.textContent = def.hint;
  },
});

// ---- toolbar buttons ----
document.querySelectorAll('#toolbar .tool[data-tool]').forEach((btn) => {
  btn.addEventListener('click', () => {
    unlockAudio();
    setTool(input, btn.dataset.tool, { onTool: (t) => {
      const def = TOOLS.find((x) => x.id === t);
      if (def) toolHint.textContent = def.hint;
    } });
  });
});
document.getElementById('btn-detonate').addEventListener('click', () => { unlockAudio(); detonateAll(world); });
document.getElementById('btn-pause').addEventListener('click', () => {
  world.paused = !world.paused;
  showToast(world.paused ? 'Paused' : 'Resumed');
});
document.getElementById('btn-clear').addEventListener('click', () => {
  setChallenge(world, world.mode);
  showToast('Cleared — fresh scene.');
});

// ---- challenge tabs ----
document.querySelectorAll('#challenges .challenge-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    unlockAudio();
    document.querySelectorAll('#challenges .challenge-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    setChallenge(world, btn.dataset.challenge);
    playClick();
  });
});

// ---- screenshot staging ----
let stagedTitle = false;
if (shotName) {
  const staged = stageShot(shotName, world);
  stagedTitle = staged.title;
  document.title = `Tumbleworks — ${shotName}`;
  // The staged scene may belong to another challenge: sync the tabs and hint.
  document.querySelectorAll('#challenges .challenge-tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.challenge === world.mode);
  });
  helpStatus.textContent = CHALLENGES[world.mode].status;
}
titleCard.classList.toggle('hidden', !stagedTitle || shotName !== 'start');
if (shotName === 'start') {
  // The title card only belongs on the start shot.
  titleCard.classList.remove('hidden');
} else if (shotName) {
  titleCard.classList.add('hidden');
}

// ---- main loop: fixed steps, render every frame ----
let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!world.shotFrozen) {
    acc += dt;
    let n = 0;
    while (acc >= PHYSICS.step && n < 5) {
      stepWorld(world, PHYSICS.step);
      acc -= PHYSICS.step;
      n += 1;
    }
    if (n === 5) acc = 0;
    if (input.driveDir !== 0) driveMotors(world, input.driveDir);
  }
  render(ctx, world, input.ghost);
  updateHud();
  if (!window.__tumbleworks.ready) window.__tumbleworks.ready = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
