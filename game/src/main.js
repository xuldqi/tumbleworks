// Boot and frame loop. This module wires the pieces together — world,
// renderer, input, audio — and owns the DOM: the HUD counters, the
// toolbar, the challenge tabs, the toast and the win banner. The loop
// steps the world on a fixed timestep and redraws every frame.

import { VIEW, PHYSICS, CHALLENGES, TOOLS } from "./config.js";
import { createWorld, setChallenge, stepWorld, detonateAll, clearWorld, driveMotors } from "./world.js";
import { render } from "./render.js";
import { createInput, setTool } from "./input.js";
import { stageShot } from "./shots.js";
import {
  unlockAudio, setMuted, playThud, playCrack, playBoom, playChime, playFanfare, playClick,
} from "./audio.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const world = createWorld();
const params = new URLSearchParams(window.location.search);
const shotName = params.get("shot");

// A probe for the smoke test and for curious players in the console:
// window.__tumbleworks reports whether the game booted cleanly and how
// the run is going.
window.__tumbleworks = { ready: false, error: null, score: 0, stars: 0, bodies: 0 };
window.addEventListener("error", (ev) => {
  window.__tumbleworks.error = String(ev.message || ev.error || "unknown error");
});

// ---- HUD elements ----
const hudScore = document.getElementById("hud-score");
const hudStars = document.getElementById("hud-stars");
const hudHeight = document.getElementById("hud-height");
const hudBroken = document.getElementById("hud-broken");
const hudParts = document.getElementById("hud-parts");
const helpStatus = document.getElementById("help-status");
const toolHint = document.getElementById("tool-hint");
const banner = document.getElementById("banner");
const toast = document.getElementById("toast");
const titleCard = document.getElementById("title-card");
let toastTimer = 0;

function showToast(text) {
  toast.textContent = text;
  toast.classList.remove("hidden");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.add("hidden"), 2400);
}

function showBanner(title, text, score) {
  banner.innerHTML = "";
  const heading = document.createElement("h2");
  heading.textContent = title;
  const body = document.createElement("p");
  body.textContent = text;
  const scoreLine = document.createElement("p");
  scoreLine.className = "banner-score";
  scoreLine.textContent = "Score: " + score;
  const button = document.createElement("button");
  button.textContent = "Keep building";
  button.addEventListener("click", () => {
    banner.classList.add("hidden");
    playClick();
  });
  banner.append(heading, body, scoreLine, button);
  banner.classList.remove("hidden");
}

function updateHud() {
  hudScore.textContent = String(world.score);
  hudStars.textContent = world.mode === "stars"
    ? world.starsCollected + " / " + world.starsTotal
    : String(world.starsCollected);
  hudHeight.textContent = (world.bestHeight / 56).toFixed(1) + " m";
  hudBroken.textContent = String(world.smashed);
  hudParts.textContent = String(world.partsPlaced);
  let status = CHALLENGES[world.mode].status;
  if (world.won) status += " — CHALLENGE COMPLETE!";
  helpStatus.textContent = status;
  const probe = window.__tumbleworks;
  probe.score = world.score;
  probe.stars = world.starsCollected;
  probe.bodies = world.bodies.length;
  probe.particles = world.engine.particles.length;
}

// ---- world events become sounds and banners ----
world.onEvent = (type, data) => {
  if (type === "impact") playThud(data.speed);
  else if (type === "break") playCrack();
  else if (type === "boom") playBoom();
  else if (type === "star") {
    playChime();
    showToast("Star down! " + data.count + " of " + world.starsTotal);
  } else if (type === "win") {
    playFanfare();
    showBanner(data.title, data.text, data.score);
  } else if (type === "erase") playClick();
  else if (type === "full") showToast("Too many parts — erase something first.");
  else if (type === "challenge") {
    banner.classList.add("hidden");
    updateHud();
  }
};

// ---- input, with the HUD callbacks it needs ----
function hintFor(toolId) {
  const def = TOOLS.find((t) => t.id === toolId);
  if (def) toolHint.textContent = def.hint;
}

const input = createInput(world, canvas, {
  onPlace: () => {},
  onToast: showToast,
  onPause: (paused) => showToast(paused ? "Paused" : "Resumed"),
  onClear: () => {
    setChallenge(world, world.mode);
    showToast("Cleared — fresh scene.");
  },
  onMute: () => {
    world.muted = !world.muted;
    setMuted(world.muted);
    showToast(world.muted ? "Muted" : "Sound on");
  },
  onTool: hintFor,
});

// ---- toolbar buttons ----
document.querySelectorAll("#toolbar .tool[data-tool]").forEach((btn) => {
  btn.addEventListener("click", () => {
    unlockAudio();
    setTool(input, btn.dataset.tool, { onTool: hintFor });
  });
});
document.getElementById("btn-detonate").addEventListener("click", () => {
  unlockAudio();
  detonateAll(world);
});
document.getElementById("btn-pause").addEventListener("click", () => {
  world.paused = !world.paused;
  showToast(world.paused ? "Paused" : "Resumed");
});
document.getElementById("btn-clear").addEventListener("click", () => {
  setChallenge(world, world.mode);
  showToast("Cleared — fresh scene.");
});

// ---- challenge tabs ----
document.querySelectorAll("#challenges .challenge-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    unlockAudio();
    document.querySelectorAll("#challenges .challenge-tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    setChallenge(world, btn.dataset.challenge);
    playClick();
  });
});

// ---- screenshot staging (?shot=...) ----
// A staged scene can belong to a different challenge than the default
// tab, so the tabs and the status line are re-synced after staging.
let stagedTitle = false;
if (shotName) {
  const staged = stageShot(shotName, world);
  stagedTitle = staged.title;
  document.title = "Tumbleworks — " + shotName;
  document.querySelectorAll("#challenges .challenge-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.challenge === world.mode);
  });
  helpStatus.textContent = CHALLENGES[world.mode].status;
}
titleCard.classList.toggle("hidden", !stagedTitle || shotName !== "start");
if (shotName === "start") {
  titleCard.classList.remove("hidden");
} else if (shotName) {
  titleCard.classList.add("hidden");
}

// ---- the frame loop ----
// Physics runs on a fixed step, drained from an accumulator, at most
// five steps per frame; rendering happens every frame regardless. A
// staged screenshot freezes the stepping entirely.
let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!world.shotFrozen) {
    acc += dt;
    let steps = 0;
    while (acc >= PHYSICS.step && steps < 5) {
      stepWorld(world, PHYSICS.step);
      acc -= PHYSICS.step;
      steps += 1;
    }
    if (steps === 5) acc = 0;
    if (input.driveDir !== 0) driveMotors(world, input.driveDir);
  }
  render(ctx, world, input.ghost);
  updateHud();
  if (!window.__tumbleworks.ready) window.__tumbleworks.ready = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
