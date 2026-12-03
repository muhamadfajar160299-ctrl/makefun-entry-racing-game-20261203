// config.js — every tunable number and piece of data for Terrace GP.
// One job: hold the constants. Nothing here runs the game.

export const WORLD = { width: 3600, height: 2400 };

export const RACE = {
  laps: 3,
  aiCount: 7,
  gridRows: 4,
  gridGapX: 90,
  gridGapY: 70,
};

// Sawah Circuit: a closed loop of control points, smoothed by Catmull-Rom.
// The dip at points 7-9 is the switchback; point 12 is the hairpin.
export const TRACK_POINTS = [
  [620, 1880],
  [1450, 1930],
  [2180, 1880],
  [2780, 1720],
  [3120, 1380],
  [3180, 980],
  [2920, 620],
  [2380, 470],
  [1980, 680],
  [1660, 430],
  [1120, 480],
  [760, 780],
  [590, 1180],
  [700, 1580],
];

export const TRACK_WIDTH = 150;
export const TRACK_HALF = TRACK_WIDTH / 2;

// Nitro pads: distances along the track (fractions of lap length).
export const NITRO_PADS = [0.18, 0.52, 0.83];

// The three cars the player can pick. AI cars reuse these liveries.
export const CAR_DEFS = [
  {
    id: "kancil",
    name: "KANCIL",
    blurb: "Balanced — grips, turns, forgiving",
    color: "#f59e0b",
    dark: "#92400e",
    shape: "hatch",
    topSpeed: 540,
    accel: 320,
    grip: 6.4,
    drift: 0.9,
  },
  {
    id: "elang",
    name: "ELANG",
    blurb: "Top speed — fastest straight, loose tail",
    color: "#0ea5e9",
    dark: "#0c4a6e",
    shape: "coupe",
    topSpeed: 610,
    accel: 280,
    grip: 5.6,
    drift: 1.1,
  },
  {
    id: "badak",
    name: "BADAK",
    blurb: "Power — launches hard, loves to slide",
    color: "#e11d48",
    dark: "#881337",
    shape: "muscle",
    topSpeed: 505,
    accel: 380,
    grip: 5.0,
    drift: 1.35,
  },
];

// AI liveries (name, colour, skill 0..1). The player takes one of CAR_DEFS;
// the seven rivals are drawn from this list.
export const AI_DRIVERS = [
  { name: "SARI", color: "#14b8a6", dark: "#134e4a", skill: 0.97 },
  { name: "BIMO", color: "#a855f7", dark: "#581c87", skill: 0.93 },
  { name: "DEWI", color: "#f472b6", dark: "#831843", skill: 0.9 },
  { name: "AGUS", color: "#84cc16", dark: "#365314", skill: 0.86 },
  { name: "RINA", color: "#f8fafc", dark: "#475569", skill: 0.82 },
  { name: "JOKO", color: "#fb923c", dark: "#7c2d12", skill: 0.78 },
  { name: "PUTRI", color: "#38bdf8", dark: "#0c4a6e", skill: 0.74 },
];

export const PALETTE = {
  terraceA: "#7da23f",
  terraceB: "#a8a13c",
  terraceC: "#5d8a3a",
  terraceD: "#c2a44a",
  grassFar: "#3f6b2f",
  asphalt: "#33363d",
  asphaltEdge: "#e8e4d8",
  kerbRed: "#dc2626",
  kerbWhite: "#f8fafc",
  startWhite: "#f8fafc",
  startBlack: "#111827",
  dirt: "#8a6d3b",
  tree: "#2f5d33",
  treeLight: "#4c8a3f",
  hut: "#b45309",
  water: "#2563eb",
};

// Arcade tuning. Speeds are world units per second; angles in radians.
export const TUNE = {
  brake: 620,
  reverseTop: 170,
  steerRate: 2.9,
  steerGrip: 0.55,
  offTrackDrag: 0.45,
  grassTopFactor: 0.55,
  nitroAccel: 420,
  nitroTopFactor: 1.28,
  nitroTime: 1.4,
  driftGripFactor: 0.32,
  driftSteerBoost: 1.45,
  driftChargeRate: 0.55,
  collisionRestitution: 0.4,
  rubberBand: 26,
  aiLookahead: 420,
  aiBrakeK: 1.9,
};
