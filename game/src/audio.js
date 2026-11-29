// Synthesised sound effects with WebAudio — no audio files, no network.
// One job: turn game events into short sounds. Silent until the first user gesture.

let ctx = null;
let master = null;
let muted = false;
let lastThud = 0;

function ensure() {
  if (ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch {
    return false;
  }
  return true;
}

export function unlockAudio() {
  if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.35;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, cutoff) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
}

/** A dull thud for impacts, scaled by speed. Throttled to one per 90 ms. */
export function playThud(speed) {
  const now = performance.now();
  if (now - lastThud < 90) return;
  lastThud = now;
  const v = Math.min(1, speed / 900);
  tone(90 + v * 60, 0.12, 'sine', 0.25 + v * 0.4, 45);
  noise(0.08, 0.12 * v, 500);
}

/** A woody crack when a link snaps. */
export function playCrack() {
  noise(0.09, 0.3, 2400);
  tone(320, 0.07, 'square', 0.1, 140);
}

/** Explosion: deep boom + noise. */
export function playBoom() {
  tone(70, 0.5, 'sine', 0.7, 28);
  noise(0.45, 0.5, 900);
}

/** Star chime: two bright notes. */
export function playChime() {
  tone(880, 0.18, 'sine', 0.3);
  setTimeout(() => tone(1318, 0.3, 'sine', 0.3), 90);
}

/** Win fanfare: a rising arpeggio. */
export function playFanfare() {
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => tone(f, 0.28, 'triangle', 0.32), i * 110);
  });
}

/** UI click. */
export function playClick() {
  tone(660, 0.05, 'square', 0.12, 520);
}
