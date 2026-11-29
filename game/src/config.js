// Tumbleworks tuning sheet. Every constant the game runs on is gathered in
// this one module: the stage size, the physics numbers, the palette, the
// toolbar line-up and the four challenge blurbs the HUD displays.

export const VIEW = { width: 1280, height: 720 };
export const GROUND_Y = 640;
export const PIT = { left: 520, right: 760, floorY: 700 };
export const SKY_LINE_Y = 180;

// gravity is px/s^2; damping keeps a Verlet particle's velocity between
// steps; substeps and iterations trade speed for sturdier structures.
export const PHYSICS = {
  gravity: 1500,
  damping: 0.998,
  substeps: 2,
  iterations: 8,
  step: 1 / 60,
  maxParticles: 900,
};

export const COLOURS = {
  wood: "#b07a45",
  woodDark: "#7a4f27",
  woodLight: "#d9a05b",
  ball: "#4cc9f0",
  ballDark: "#1d7ea6",
  metal: "#8d99ae",
  metalDark: "#2b2d42",
  motor: "#e4572e",
  rope: "#e9c46a",
  spring: "#90be6d",
  balloon: "#ef476f",
  bomb: "#1a1a1a",
  star: "#ffd166",
  starDark: "#e8a91c",
  dust: "#cbb89a",
  skyTop: "#5f9fd0",
  skyBottom: "#cfe8f5",
  hillFar: "#7fae7a",
  hillNear: "#5d9b58",
  dirt: "#8a5a33",
  dirtDark: "#6b4423",
  grass: "#69a84f",
};

// The toolbar, left to right. `key` is the shortcut that selects the tool.
export const TOOLS = [
  { id: "box", key: "1", label: "Box", hint: "Click to place a wood box. R rotates." },
  { id: "ball", key: "2", label: "Ball", hint: "Click to drop a bouncy ball." },
  { id: "plank", key: "3", label: "Plank", hint: "Click to place a plank. R rotates it." },
  { id: "wheel", key: "4", label: "Wheel", hint: "Click to place a rolling wheel." },
  { id: "motor", key: "5", label: "Motor", hint: "Motor wheel — hold ← → to drive it." },
  { id: "rope", key: "6", label: "Rope", hint: "Click to hang a rope from that point." },
  { id: "spring", key: "7", label: "Spring", hint: "Click to place a spring. It bounces." },
  { id: "balloon", key: "8", label: "Balloon", hint: "Balloon lifts what you weld to it." },
  { id: "bomb", key: "9", label: "Bomb", hint: "Bomb blows up after 3 seconds. B detonates now." },
  { id: "grab", key: "q", label: "Grab", hint: "Drag parts around. Throw them!" },
  { id: "weld", key: "w", label: "Weld", hint: "Click two parts to weld them together." },
  { id: "erase", key: "e", label: "Erase", hint: "Click a part to remove it." },
];

export const TOOL_BY_KEY = {};
for (const tool of TOOLS) TOOL_BY_KEY[tool.key] = tool.id;

// Challenge text: `status` runs in the help bar, `goal` is the short form,
// and winTitle / winText fill the results banner when the goal is met.
export const CHALLENGES = {
  free: {
    label: "Free Play",
    status: "Free Play — build anything.",
    goal: "",
  },
  stars: {
    label: "Topple the Stars",
    status: "Topple the Stars — knock all 3 golden stars off their towers.",
    goal: "Knock all 3 stars to the ground.",
    winTitle: "ALL STARS DOWN!",
    winText: "Every golden star is on the ground. The towers never stood a chance.",
  },
  bridge: {
    label: "Bridge the Gap",
    status: "Bridge the Gap — build a bridge and drive the cart across.",
    goal: "Get the cart to the flag on the far side.",
    winTitle: "CROSSING COMPLETE!",
    winText: "The cart made it over the gap. Your bridge held.",
  },
  sky: {
    label: "Reach the Sky",
    status: "Reach the Sky — build a tower up to the dotted line.",
    goal: "Build anything up to the dotted line.",
    winTitle: "TOUCHED THE SKY!",
    winText: "Your tower reached the dotted line. Impressive scaffolding.",
  },
};
