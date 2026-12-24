// terrain.js — the shape of Saltmere: coastline, elevation, biomes, the
// pre-rendered ground painting, road/bridge queries, and the deterministic
// scatter of trees, rocks and flowers that makes the island feel lived in.

import { WORLD_W, WORLD_H, PALETTE, clamp, lerp, fbm, valueNoise, mulberry32, SAVE_SEED, mixHex } from './config.js';
import { ROADS, RIVER, BRIDGES, ZONES, LANDMARKS } from './world-data.js';

// ---------------------------------------------------------------------------
// Land shape: a union of soft ellipses (main island + lobes + islets), minus
// Lake Lumen and the river channel, roughened by noise. Positive = land.
// ---------------------------------------------------------------------------
const LAND_BLOBS = [
  { x: 2300, y: 1900, rx: 1750, ry: 1520 },  // main island body
  { x: 1150, y: 1000, rx: 880, ry: 680 },    // north-west lobe (lake country)
  { x: 3700, y: 950, rx: 720, ry: 600 },    // north-east lobe (chapel)
  { x: 780, y: 2950, rx: 720, ry: 500 },     // south-west cape (lighthouse)
  { x: 3920, y: 2820, rx: 680, ry: 600 },    // south-east shore (harbor)
  { x: 4450, y: 1500, rx: 270, ry: 215 },    // Beacon Isle
  { x: 500, y: 1180, rx: 215, ry: 165 },     // Gull Rock
  { x: 2400, y: 620, rx: 900, ry: 560 },     // northern shoulder (Cinderpeak)
];
const LAKE = { x: 1060, y: 840, rx: 440, ry: 305 };


// Cached noise fields: fbm sampled on a coarse grid and bilinearly
// interpolated, so painting 4.3M ground pixels stays fast.
function noiseField(fn, cell) {
  const cache = new Map();
  const at = (gx, gy) => {
    const key = gx * 100000 + gy;
    let v = cache.get(key);
    if (v === undefined) { v = fn(gx * cell, gy * cell); cache.set(key, v); }
    return v;
  };
  return (x, y) => {
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
    const fx = x / cell - gx, fy = y / cell - gy;
    const a = at(gx, gy), b = at(gx + 1, gy), c = at(gx, gy + 1), d = at(gx + 1, gy + 1);
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
  };
}
const coastNoise = noiseField((x, y) => fbm(x / 620, y / 620, 3), 48);
const mottleNoise = noiseField((x, y) => fbm(x / 260, y / 260, 3), 36);
const detailNoise = noiseField((x, y) => valueNoise(x / 46, y / 46), 14);
const elevNoise = noiseField((x, y) => fbm(x / 480, y / 480, 3), 48);
const poolNoise = noiseField((x, y) => valueNoise(x / 150, y / 150), 28);

function ellipseValue(x, y, e) {
  const dx = (x - e.x) / e.rx, dy = (y - e.y) / e.ry;
  return 1 - (dx * dx + dy * dy);
}
function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
function distToPolyline(x, y, points) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    best = Math.min(best, distToSegment(x, y, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]));
  }
  return best;
}

export function landValue(x, y) {
  let v = -Infinity;
  for (const blob of LAND_BLOBS) v = Math.max(v, ellipseValue(x, y, blob));
  v += (coastNoise(x, y) - 0.5) * 0.34;              // ragged coastline
  const lake = ellipseValue(x, y, LAKE);
  if (lake > -0.4) v = Math.min(v, -lake * 0.9 + 0.02);       // carve Lake Lumen
  const riverD = distToPolyline(x, y, RIVER);
  if (riverD < 190) v = Math.min(v, (riverD - 78) / 260);     // carve the river
  const marshD = Math.hypot(x - ZONES.marsh.x, y - ZONES.marsh.y);
  if (marshD < 520) {                                          // marsh pools
    const pool = poolNoise(x, y);
    if (pool > 0.62) v = Math.min(v, 0.05 - (pool - 0.62) * 0.5);
  }
  return v;
}

export function elevation(x, y) {
  const peak = Math.exp(-((x - 2320) ** 2 + (y - 640) ** 2) / (2 * 340 ** 2));
  const shoulder = Math.exp(-((x - 1500) ** 2 + (y - 1150) ** 2) / (2 * 700 ** 2)) * 0.35;
  const east = Math.exp(-((x - 3800) ** 2 + (y - 900) ** 2) / (2 * 650 ** 2)) * 0.3;
  return clamp(peak + shoulder + east + (elevNoise(x, y) - 0.5) * 0.22, 0, 1.15);
}

export const isWater = (x, y) => landValue(x, y) < 0.015;
export const isDeepWater = (x, y) => landValue(x, y) < -0.16;

// Bridges make river crossings walkable (and drivable) on foot and by cart.
export function onBridge(x, y) {
  for (const b of BRIDGES) {
    const dx = x - b.x, dy = y - b.y;
    const along = dx * Math.cos(b.angle) + dy * Math.sin(b.angle);
    const across = -dx * Math.sin(b.angle) + dy * Math.cos(b.angle);
    if (Math.abs(along) < b.len / 2 && Math.abs(across) < 34) return b;
  }
  return null;
}
export function isWalkable(x, y) {
  if (x < 30 || y < 30 || x > WORLD_W - 30 || y > WORLD_H - 30) return false;
  if (onBridge(x, y)) return true;
  return landValue(x, y) > 0.03;
}
export function isSailable(x, y) {
  if (x < 40 || y < 40 || x > WORLD_W - 40 || y > WORLD_H - 40) return false;
  return landValue(x, y) < 0.10;   // boats may nose into the shallows to land
}

// ---------------------------------------------------------------------------
// Road distance grid: precomputed so movement can ask "am I on a road?"
// in O(1). Cell size 40px across the whole island.
// ---------------------------------------------------------------------------
const ROAD_CELL = 40;
const roadGrid = new Float32Array(Math.ceil(WORLD_W / ROAD_CELL) * Math.ceil(WORLD_H / ROAD_CELL));
export function buildRoadGrid() {
  const cols = Math.ceil(WORLD_W / ROAD_CELL);
  for (let gy = 0; gy < Math.ceil(WORLD_H / ROAD_CELL); gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const x = gx * ROAD_CELL + ROAD_CELL / 2, y = gy * ROAD_CELL + ROAD_CELL / 2;
      let best = Infinity;
      for (const road of ROADS) best = Math.min(best, distToPolyline(x, y, road.points));
      roadGrid[gy * cols + gx] = best;
    }
  }
}
export function roadDistance(x, y) {
  const cols = Math.ceil(WORLD_W / ROAD_CELL);
  const gx = clamp(Math.floor(x / ROAD_CELL), 0, cols - 1);
  const gy = clamp(Math.floor(y / ROAD_CELL), 0, Math.ceil(WORLD_H / ROAD_CELL) - 1);
  return roadGrid[gy * cols + gx];
}
export const onRoad = (x, y) => roadDistance(x, y) < 46;

// ---------------------------------------------------------------------------
// Biome colour for one ground pixel. Used by the pre-render and the map.
// ---------------------------------------------------------------------------
function zoneWeight(x, y, zone) {
  const d = Math.hypot(x - zone.x, y - zone.y);
  return clamp(1 - d / zone.r, 0, 1);
}
export function groundColor(x, y) {
  const v = landValue(x, y);
  const n = mottleNoise(x, y);
  const detail = detailNoise(x, y);
  if (v < -0.30) return mixHex(PALETTE.deepWater, '#0d4a63', clamp(n, 0, 1));
  if (v < -0.05) return mixHex(PALETTE.shallowWater, PALETTE.deepWater, clamp((-v - 0.05) / 0.25, 0, 1));
  if (v < 0.015) return mixHex(PALETTE.foam, PALETTE.shallowWater, 0.35 + detail * 0.3); // surf line
  if (v < 0.075) return mixHex(PALETTE.sand, PALETTE.wetSand, detail * 0.7);              // beach
  const elev = elevation(x, y);
  let col = mixHex(PALETTE.grassDark, PALETTE.grassLight, clamp(n * 1.15, 0, 1));
  col = mixHex(col, PALETTE.grass, detail * 0.35);
  const marshW = zoneWeight(x, y, ZONES.marsh);
  if (marshW > 0) col = mixHex(col, v < 0.12 ? PALETTE.marshWater : PALETTE.marsh, marshW * 0.85);
  const fieldW = zoneWeight(x, y, ZONES.fields);
  if (fieldW > 0.25) {  // patchwork fields: each plot its own crop colour
    const plot = valueNoise(x / 170, y / 135);
    const crop = plot < 0.36 ? PALETTE.fieldGold : plot < 0.7 ? PALETTE.fieldGreen : PALETTE.fieldPloughed;
    col = mixHex(col, crop, clamp((fieldW - 0.25) * 1.35, 0, 0.66));
  }
  const forestW = Math.max(zoneWeight(x, y, ZONES.forestWest), zoneWeight(x, y, ZONES.forestNorthEast));
  if (forestW > 0) col = mixHex(col, PALETTE.forestFloor, forestW * 0.55);
  if (elev > 0.42) col = mixHex(col, PALETTE.rock, clamp((elev - 0.42) * 2.2, 0, 0.95));
  if (elev > 0.96) col = mixHex(col, PALETTE.snow, clamp((elev - 0.96) * 9, 0, 1));
  return col;
}

// ---------------------------------------------------------------------------
// Pre-rendered ground: the whole island painted once at half scale, then the
// camera blits the visible slice each frame. Roads and bridges paint on top.
// ---------------------------------------------------------------------------
const GROUND_SCALE = 0.5;
let groundCanvas = null;
export function buildGround() {
  const w = Math.floor(WORLD_W * GROUND_SCALE), h = Math.floor(WORLD_H * GROUND_SCALE);
  groundCanvas = document.createElement('canvas');
  groundCanvas.width = w; groundCanvas.height = h;
  const ctx = groundCanvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const data = img.data;
  const rgbCache = new Map();
  const toRgb = (css) => {
    let rgb = rgbCache.get(css);
    if (!rgb) {
      const m = css.match(/\d+/g).map(Number);
      rgb = m; rgbCache.set(css, rgb);
    }
    return rgb;
  };
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const [r, g, b] = toRgb(groundColor(px / GROUND_SCALE, py / GROUND_SCALE));
      const i = (py * w + px) * 4;
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  paintRoads(ctx);
  paintBridges(ctx);
  paintDocks(ctx);
  return groundCanvas;
}

function paintRoads(ctx) {
  ctx.save();
  ctx.scale(GROUND_SCALE, GROUND_SCALE);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const pass of [{ w: 54, c: PALETTE.roadEdge }, { w: 41, c: PALETTE.road }]) {
    ctx.strokeStyle = pass.c; ctx.lineWidth = pass.w;
    for (const road of ROADS) {
      ctx.beginPath();
      road.points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    }
  }
  // Wheel ruts and stepping stones along every road.
  ctx.fillStyle = 'rgba(122,92,52,0.35)';
  const rng = mulberry32(SAVE_SEED + 7);
  for (const road of ROADS) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const [ax, ay] = road.points[i], [bx, by] = road.points[i + 1];
      const steps = Math.floor(Math.hypot(bx - ax, by - ay) / 46);
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const x = lerp(ax, bx, t) + (rng() - 0.5) * 30;
        const y = lerp(ay, by, t) + (rng() - 0.5) * 30;
        ctx.beginPath(); ctx.ellipse(x, y, 7 + rng() * 8, 4 + rng() * 5, rng() * 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();
}

function paintBridges(ctx) {
  ctx.save();
  ctx.scale(GROUND_SCALE, GROUND_SCALE);
  for (const b of BRIDGES) {
    ctx.save();
    ctx.translate(b.x, b.y); ctx.rotate(b.angle);
    ctx.fillStyle = 'rgba(40,30,18,0.35)';
    ctx.fillRect(-b.len / 2 + 6, -26 + 10, b.len, 52);            // shadow on water
    ctx.fillStyle = PALETTE.bridgeWood;
    ctx.fillRect(-b.len / 2, -30, b.len, 60);
    ctx.fillStyle = '#b07f4e';
    for (let x = -b.len / 2 + 4; x < b.len / 2 - 8; x += 22) ctx.fillRect(x, -30, 16, 60);
    ctx.fillStyle = PALETTE.timber;
    ctx.fillRect(-b.len / 2, -38, b.len, 8);
    ctx.fillRect(-b.len / 2, 30, b.len, 8);
    for (let x = -b.len / 2 + 8; x < b.len / 2; x += 44) {
      ctx.fillRect(x, -44, 7, 16); ctx.fillRect(x, 28, 7, 16);
    }
    ctx.restore();
  }
  ctx.restore();
}

function paintDocks(ctx) {
  ctx.save();
  ctx.scale(GROUND_SCALE, GROUND_SCALE);
  const docks = [[1330, 3220, 0.5], [4430, 3090, -0.4], [4320, 1580, 2.6]];
  for (const [x, y, a] of docks) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = PALETTE.bridgeWood;
    ctx.fillRect(-14, -90, 28, 180);
    ctx.fillStyle = '#b07f4e';
    for (let yy = -86; yy < 84; yy += 20) ctx.fillRect(-14, yy, 28, 13);
    ctx.fillStyle = PALETTE.timber;
    [[-18, -80], [12, -80], [-18, 70], [12, 70]].forEach(([px, py]) => {
      ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }
  ctx.restore();
}

export const getGroundCanvas = () => groundCanvas;
export const GROUND_SCALE_VALUE = GROUND_SCALE;

export function drawGround(ctx, camX, camY, viewW, viewH) {
  const sx = camX * GROUND_SCALE, sy = camY * GROUND_SCALE;
  ctx.drawImage(groundCanvas, sx, sy, viewW * GROUND_SCALE, viewH * GROUND_SCALE, 0, 0, viewW, viewH);
}

// ---------------------------------------------------------------------------
// Scatter: trees, pines, rocks, bushes, flowers, reeds, wheat tufts. Placed
// once with the fixed seed, kept off roads and out of villages, drawn sorted
// by y together with actors so the player walks behind tree canopies.
// ---------------------------------------------------------------------------
export const SCATTER = [];
export function buildScatter() {
  const rng = mulberry32(SAVE_SEED + 99);
  const nearLandmark = (x, y, pad) => LANDMARKS.some((l) => Math.hypot(x - l.x, y - l.y) < pad);
  let placed = 0, guard = 0;
  while (placed < 1900 && guard++ < 30000) {
    const x = 80 + rng() * (WORLD_W - 160), y = 80 + rng() * (WORLD_H - 160);
    const v = landValue(x, y);
    if (v < 0.09) continue;
    if (roadDistance(x, y) < 58) continue;
    if (nearLandmark(x, y, 150)) continue;
    const elev = elevation(x, y);
    const forestW = Math.max(zoneWeight(x, y, ZONES.forestWest), zoneWeight(x, y, ZONES.forestNorthEast));
    const marshW = zoneWeight(x, y, ZONES.marsh);
    const roll = rng();
    let kind = null;
    if (elev > 0.5) kind = roll < 0.8 ? 'rock' : 'pine';
    else if (marshW > 0.35) kind = roll < 0.55 ? 'reeds' : roll < 0.8 ? 'bush' : 'rock';
    else if (forestW > 0.3) kind = roll < 0.72 ? (rng() < 0.4 ? 'emberpine' : 'pine') : roll < 0.88 ? 'bush' : 'flowers';
    else if (zoneWeight(x, y, ZONES.fields) > 0.45) kind = roll < 0.55 ? 'wheat' : roll < 0.78 ? 'flowers' : roll < 0.92 ? 'bush' : 'oak';
    else kind = roll < 0.34 ? 'oak' : roll < 0.55 ? 'bush' : roll < 0.78 ? 'flowers' : roll < 0.92 ? 'rock' : 'pine';
    if (!kind) continue;
    SCATTER.push({ x, y, kind, s: 0.62 + rng() * 0.42, seed: rng() * 1000 });
    placed++;
  }
  SCATTER.sort((a, b) => a.y - b.y);
}

export function drawScatterItem(ctx, item, time, wind) {
  const { x, y, kind, s, seed } = item;
  ctx.save();
  ctx.translate(x, y);
  const sway = Math.sin(time * 1.3 + seed) * 2.2 * wind;
  if (kind === 'pine' || kind === 'emberpine') {
    const ember = kind === 'emberpine';
    ctx.fillStyle = 'rgba(30,50,30,0.28)';
    ctx.beginPath(); ctx.ellipse(10 * s, 4, 30 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.timber;
    ctx.fillRect(-4 * s, -26 * s, 8 * s, 28 * s);
    const layers = [[34, -18], [27, -46], [19, -72]];
    layers.forEach(([w, top], i) => {
      ctx.fillStyle = ember ? (i === 2 ? '#c46a2d' : '#a8542a') : (i === 2 ? PALETTE.pine : PALETTE.pineDark);
      ctx.beginPath();
      ctx.moveTo(-w * s + sway * (i + 1) * 0.4, top * s + 26 * s);
      ctx.lineTo(sway * (i + 1) * 0.6, (top - 34) * s + 26 * s);
      ctx.lineTo(w * s + sway * (i + 1) * 0.4, top * s + 26 * s);
      ctx.closePath(); ctx.fill();
    });
  } else if (kind === 'oak') {
    ctx.fillStyle = 'rgba(30,50,30,0.28)';
    ctx.beginPath(); ctx.ellipse(12 * s, 5, 34 * s, 11 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.timber; ctx.lineWidth = 9 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sway * 0.3, -34 * s); ctx.stroke();
    const blobs = [[0, -58, 34], [-26, -42, 24], [26, -44, 25], [0, -80, 24]];
    blobs.forEach(([bx, by, br], i) => {
      ctx.fillStyle = i % 2 ? '#5d9a47' : '#6cab52';
      ctx.beginPath(); ctx.arc(bx * s + sway, by * s, br * s, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,240,180,0.35)';
    ctx.beginPath(); ctx.arc(-10 * s + sway, -72 * s, 13 * s, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'bush') {
    ctx.fillStyle = 'rgba(30,50,30,0.22)';
    ctx.beginPath(); ctx.ellipse(6, 3, 20 * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill();
    [[-11, -8, 13], [10, -9, 14], [0, -17, 15]].forEach(([bx, by, br], i) => {
      ctx.fillStyle = i === 2 ? '#639c4c' : '#52853e';
      ctx.beginPath(); ctx.arc(bx * s + sway * 0.4, by * s, br * s, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#e0789a';
    for (let i = 0; i < 5; i++) {
      const a = seed + i * 1.7;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 14 * s, -14 * s + Math.sin(a) * 7 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'rock') {
    ctx.fillStyle = 'rgba(40,40,50,0.25)';
    ctx.beginPath(); ctx.ellipse(8 * s, 4, 24 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(-22 * s, 2); ctx.lineTo(-13 * s, -18 * s); ctx.lineTo(4 * s, -26 * s);
    ctx.lineTo(20 * s, -12 * s); ctx.lineTo(23 * s, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(4 * s, -26 * s); ctx.lineTo(20 * s, -12 * s); ctx.lineTo(23 * s, 2); ctx.lineTo(2 * s, 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(-13 * s, -18 * s); ctx.lineTo(4 * s, -26 * s); ctx.lineTo(0, -10 * s); ctx.closePath(); ctx.fill();
  } else if (kind === 'flowers') {
    const cols = ['#f2f0e4', '#e8b64c', '#e0789a', '#9a7dd4'];
    for (let i = 0; i < 9; i++) {
      const a = seed + i * 2.4, r = (6 + (i % 4) * 6) * s;
      const fx = Math.cos(a) * r, fy = Math.sin(a) * r * 0.55;
      ctx.strokeStyle = '#4c7a3e'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + sway * 0.3, fy - 8 * s); ctx.stroke();
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath(); ctx.arc(fx + sway * 0.3, fy - 9 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'reeds') {
    ctx.strokeStyle = PALETTE.reeds; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const ox = (i - 3) * 6 * s, h = (30 + (i % 3) * 9) * s;
      ctx.beginPath(); ctx.moveTo(ox, 2);
      ctx.quadraticCurveTo(ox + sway, -h * 0.6, ox + sway * 1.8, -h); ctx.stroke();
      ctx.fillStyle = '#7a5230';
      ctx.beginPath(); ctx.ellipse(ox + sway * 1.8, -h - 4 * s, 3 * s, 7 * s, sway * 0.05, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'wheat') {
    ctx.strokeStyle = '#d9a83c'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const ox = (i - 3.5) * 7 * s, h = (26 + (i % 3) * 7) * s;
      ctx.beginPath(); ctx.moveTo(ox, 2);
      ctx.quadraticCurveTo(ox + sway * 0.7, -h * 0.6, ox + sway * 1.5, -h); ctx.stroke();
      ctx.fillStyle = PALETTE.fieldGold;
      ctx.beginPath(); ctx.ellipse(ox + sway * 1.5, -h - 5 * s, 3.4 * s, 8 * s, sway * 0.06, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
