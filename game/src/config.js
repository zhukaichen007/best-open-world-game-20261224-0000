// config.js — world constants, palette, shared game state, and small math helpers.
// Every other module imports the single mutable state object `G` from here, so
// there is exactly one source of truth for where the player is and what they carry.

export const WORLD_W = 4800;          // world size in pixels (about four screens wide)
export const WORLD_H = 3600;          // …and five screens tall at 1280×720
export const VIEW_W = 1280;           // design viewport; the canvas scales to fit
export const VIEW_H = 720;
export const DAY_LENGTH = 300;        // seconds for one full day/night cycle
export const SAVE_SEED = 20261224;    // fixed seed: the island is the same for everyone

export const PALETTE = {
  deepWater: '#155e75', shallowWater: '#2e8fa3', foam: '#dff6f2',
  sand: '#ecd9a4', wetSand: '#d9bd7f',
  grassLight: '#a5d17e', grass: '#87bd63', grassDark: '#6da352',
  forestFloor: '#5d8c4c', pine: '#2f6b46', pineDark: '#215238',
  fieldGold: '#e3c15c', fieldGreen: '#9dbb57', fieldPloughed: '#a97c50',
  marsh: '#6f9a6b', marshWater: '#4d8a7d', reeds: '#87a94e',
  rock: '#8d8d94', rockDark: '#66666e', snow: '#f4f7f7',
  road: '#cbb27f', roadEdge: '#b0945e', bridgeWood: '#9a6b42',
  roofRed: '#b5523c', roofTeal: '#2e7d7b', roofSlate: '#4a5a6a',
  wallCream: '#f2e4c4', wallStone: '#c9c2b2', timber: '#7a5230',
  ink: '#20303c', parchment: '#f6ead0', gold: '#e8b64c',
  lanternGlow: '#ffd98a', cloak: '#2e7d7b', scarf: '#e07840',
};

// ---------------------------------------------------------------------------
// Shared mutable state. `resetState()` in main.js fills this in for a new run.
// ---------------------------------------------------------------------------
export const G = {
  mode: 'title',            // title | play | map | dialogue | pause | help | ending
  time: 0,                  // seconds since the run began
  dayPhase: 0.32,           // 0..1 across the day; 0.25 sunrise, 0.75 sunset
  frozen: false,            // screenshot mode: hold the world still
  camera: { x: 1500, y: 3000, shake: 0 },
  player: null,             // filled by player.js createPlayer()
  vehicle: null,            // the boat or cart currently being ridden, if any
  boats: [], carts: [], npcs: [], shells: [], particles: [], birds: [],
  discovered: new Set(),    // landmark ids the player has reached
  journal: [],              // discovery log lines, newest last
  questIndex: 0,            // which link of the quest chain is active
  questStage: 'talk',       // talk | travel | gather | return | done
  questCount: 0,            // gathered items for the active quest
  coins: 12, shellsFound: 0, staminaBonus: 0,
  banner: null,             // { title, sub, t } centre-screen announcement
  toast: null,              // { text, t } small message above the HUD
  dialogue: null,           // { npc, lines, index, onDone }
  weather: { kind: 'clear', t: 40, rain: 0 },
  stats: { steps: 0, sailed: 0, driven: 0, discoveries: 0 },
  muted: false,
  endingT: 0,
};

// ---------------------------------------------------------------------------
// Math helpers
// ---------------------------------------------------------------------------
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
export const TAU = Math.PI * 2;

export function angleLerp(a, b, t) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}

// Deterministic seeded random so scatter (trees, shells, rocks) never changes.
export function mulberry32(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth value noise for coastlines and biome mottling.
const noiseGrid = new Map();
function lattice(ix, iy) {
  const key = ix * 73856093 ^ iy * 19349663;
  let v = noiseGrid.get(key);
  if (v === undefined) {
    let h = (key ^ SAVE_SEED) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 2246822519);
    h = Math.imul(h ^ (h >>> 13), 3266489917);
    v = ((h ^ (h >>> 16)) >>> 0) / 4294967295;
    noiseGrid.set(key, v);
  }
  return v;
}
export function valueNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = lattice(ix, iy), b = lattice(ix + 1, iy);
  const c = lattice(ix, iy + 1), d = lattice(ix + 1, iy + 1);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
}
export function fbm(x, y, octaves = 3) {
  let sum = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * freq, y * freq);
    amp *= 0.5; freq *= 2.1;
  }
  return sum; // roughly 0..1
}

// Colour mixing for terrain shading and day/night tints.
export function hexToRgb(hex) {
  if (hex.startsWith('rgb')) return hex.match(/\d+/g).map(Number); // already mixed
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mixHex(a, b, t) {
  const ca = hexToRgb(a), cb = hexToRgb(b);
  const r = Math.round(lerp(ca[0], cb[0], t));
  const g = Math.round(lerp(ca[1], cb[1], t));
  const bl = Math.round(lerp(ca[2], cb[2], t));
  return `rgb(${r},${g},${bl})`;
}

// Compass bearing label for a world-space direction (north is -y).
export function bearingLabel(angle) {
  const names = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const idx = Math.round(((angle % TAU) + TAU) % TAU / (TAU / 8)) % 8;
  return names[idx];
}

export function showBanner(title, sub) {
  G.banner = { title, sub, t: 0 };
}
export function showToast(text) {
  G.toast = { text, t: 0 };
}
