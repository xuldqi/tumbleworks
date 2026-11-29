// Sound effects, synthesised live with WebAudio. There are no audio
// files: every effect is an oscillator blip or a burst of filtered noise,
// shaped per event. Browsers keep audio locked until the first gesture,
// so nothing sounds until unlockAudio has run from a pointer or key event.

let audioCtx = null;
let masterGain = null;
let muted = false;
let lastThudAt = 0;

function ensureContext() {
  if (audioCtx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.35;
    masterGain.connect(audioCtx.destination);
    return true;
  } catch (err) {
    return false;
  }
}

export function unlockAudio() {
  if (ensureContext() && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
}

export function setMuted(m) {
  muted = m;
  if (masterGain) masterGain.gain.value = m ? 0 : 0.35;
}

// One pitched blip with an exponential decay; `slideTo` bends the pitch
// down (or up) across the note, which is what makes thuds sound heavy.
function tone(freq, dur, type, vol, slideTo) {
  if (muted || !ensureContext()) return;
  const t0 = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  }
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// One burst of noise through a low-pass filter — the raw material of
// cracks, booms and the gritty edge of a thud.
function noise(dur, vol, cutoff) {
  if (muted || !ensureContext()) return;
  const t0 = audioCtx.currentTime;
  const len = Math.floor(audioCtx.sampleRate * dur);
  const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  src.start(t0);
}

// An impact thud, louder and deeper the faster the hit. Impacts arrive
// in flurries when a tower falls, so they are throttled to one per 90 ms.
export function playThud(speed) {
  const now = performance.now();
  if (now - lastThudAt < 90) return;
  lastThudAt = now;
  const v = Math.min(1, speed / 900);
  tone(90 + v * 60, 0.12, "sine", 0.25 + v * 0.4, 45);
  noise(0.08, 0.12 * v, 500);
}

// A link snapping: a short woody crack.
export function playCrack() {
  noise(0.09, 0.3, 2400);
  tone(320, 0.07, "square", 0.1, 140);
}

// An explosion: a deep falling sine under a long noise wash.
export function playBoom() {
  tone(70, 0.5, "sine", 0.7, 28);
  noise(0.45, 0.5, 900);
}

// A star landing: two bright notes, the second a fifth above the first.
export function playChime() {
  tone(880, 0.18, "sine", 0.3);
  setTimeout(() => tone(1318, 0.3, "sine", 0.3), 90);
}

// The win fanfare: a rising major arpeggio.
export function playFanfare() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((freq, i) => {
    setTimeout(() => tone(freq, 0.28, "triangle", 0.32), i * 110);
  });
}

// A small UI click for buttons and tool changes.
export function playClick() {
  tone(660, 0.05, "square", 0.12, 520);
}
