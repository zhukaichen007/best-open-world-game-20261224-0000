// landmarks.js — painters for every named place on Saltmere: the striped
// lighthouse, turning windmill, villages, harbor cranes, ruins, chapel,
// shrine, marsh boardwalk, summit beacon and sea-beacons. Tall structures
// are drawn from their base point so y-sorting gives correct overlap, and
// each registers a solid footprint the player walks around.

import { G, PALETTE } from './config.js';
import { LANDMARKS } from './world-data.js';
import { addSolid } from './player.js';

const lit = (id) => G.beaconsLit && G.beaconsLit.has(id);

// Houses of Brinehaven and Tidebreak, listed once so painters and solids agree.
const HOUSES = [
  // Brinehaven Village
  { x: 1580, y: 2925, w: 96, roof: PALETTE.roofRed }, { x: 1710, y: 2940, w: 88, roof: PALETTE.roofTeal },
  { x: 1570, y: 3095, w: 84, roof: PALETTE.roofSlate }, { x: 1740, y: 3065, w: 100, roof: PALETTE.roofRed },
  { x: 1640, y: 3150, w: 78, roof: PALETTE.roofTeal },
  // Tidebreak Harbor
  { x: 3860, y: 2800, w: 104, roof: PALETTE.roofSlate }, { x: 4060, y: 2820, w: 92, roof: PALETTE.roofRed },
  { x: 3840, y: 3000, w: 88, roof: PALETTE.roofTeal },
  // Windmill cottage + stable barn + chapel cottage
  { x: 2300, y: 2560, w: 84, roof: PALETTE.roofRed },
  { x: 1900, y: 2200, w: 116, roof: '#8a5a34' },
  { x: 3800, y: 900, w: 76, roof: PALETTE.roofSlate },
];

export function registerLandmarkSolids() {
  for (const h of HOUSES) addSolid(h.x, h.y - 6, h.w * 0.42);
  addSolid(640, 2920, 44);    // lighthouse base
  addSolid(2380, 2480, 46);   // windmill
  addSolid(980, 1780, 40);    // shrine
  addSolid(3880, 820, 52);    // chapel
  addSolid(2320, 640, 42);    // summit beacon
  addSolid(4450, 1500, 40);   // Beacon Isle
  addSolid(500, 1180, 34);    // Gull Rock day-mark
  addSolid(2420, 1640, 30); addSolid(2330, 1700, 26); addSolid(2520, 1700, 26); // ruin arches
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(25,42,36,0.26)';
  ctx.beginPath(); ctx.ellipse(x + rx * 0.35, y + 4, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}
function lanternPost(ctx, x, y, glow, time) {
  ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 44); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 44); ctx.lineTo(x + 12, y - 44); ctx.stroke();
  const flicker = 0.85 + Math.sin(time * 7 + x) * 0.15;
  if (glow > 0.03) {
    const grad = ctx.createRadialGradient(x + 12, y - 34, 2, x + 12, y - 34, 62);
    grad.addColorStop(0, `rgba(255,205,110,${0.55 * glow * flicker})`);
    grad.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x + 12, y - 34, 62, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#3a3a42'; ctx.fillRect(x + 6, y - 44, 12, 4); ctx.fillRect(x + 6, y - 26, 12, 4);
  ctx.fillStyle = '#ffe2a0'; ctx.fillRect(x + 8, y - 40, 8, 14);
}

function drawHouse(ctx, h, glow, time) {
  const { x, y, w } = h, wallH = w * 0.62;
  shadow(ctx, x, y, w * 0.62, w * 0.16);
  ctx.fillStyle = PALETTE.wallCream;
  ctx.fillRect(x - w / 2, y - wallH, w, wallH);
  ctx.fillStyle = 'rgba(122,82,48,0.18)';
  ctx.fillRect(x + w * 0.18, y - wallH, w * 0.32, wallH);
  // Timber framing
  ctx.strokeStyle = PALETTE.timber; ctx.lineWidth = 4;
  ctx.strokeRect(x - w / 2, y - wallH, w, wallH);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - wallH * 0.45); ctx.lineTo(x + w / 2, y - wallH * 0.45);
  ctx.moveTo(x - w / 6, y - wallH); ctx.lineTo(x - w / 6, y);
  ctx.moveTo(x + w / 6, y - wallH); ctx.lineTo(x + w / 6, y);
  ctx.stroke();
  // Roof with ridge and chimney
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.62, y - wallH + 4);
  ctx.lineTo(x, y - wallH - w * 0.52);
  ctx.lineTo(x + w * 0.62, y - wallH + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(x, y - wallH - w * 0.52);
  ctx.lineTo(x + w * 0.62, y - wallH + 4);
  ctx.lineTo(x, y - wallH + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9a8a7a';
  ctx.fillRect(x + w * 0.24, y - wallH - w * 0.52, 13, 30);
  if (glow > 0.25 && Math.sin(time * 0.7 + x) > -0.2) {  // chimney smoke at dusk
    ctx.fillStyle = 'rgba(240,240,240,0.4)';
    for (let i = 0; i < 3; i++) {
      const t = (time * 0.24 + i / 3 + x * 0.01) % 1;
      ctx.beginPath();
      ctx.arc(x + w * 0.24 + 6 + t * 16, y - wallH - w * 0.52 - 6 - t * 34, 5 + t * 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Door and glowing windows
  ctx.fillStyle = PALETTE.timber;
  ctx.fillRect(x - 11, y - 36, 22, 36);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(x + 6, y - 18, 2.4, 0, Math.PI * 2); ctx.fill();
  const winGlow = glow > 0.12 ? '#ffd98a' : '#9fc4cc';
  ctx.fillStyle = winGlow;
  ctx.fillRect(x - w * 0.38, y - wallH * 0.72, 16, 18);
  ctx.fillRect(x + w * 0.38 - 16, y - wallH * 0.72, 16, 18);
  ctx.strokeStyle = PALETTE.timber; ctx.lineWidth = 2.4;
  ctx.strokeRect(x - w * 0.38, y - wallH * 0.72, 16, 18);
  ctx.strokeRect(x + w * 0.38 - 16, y - wallH * 0.72, 16, 18);
  // Flower box
  ctx.fillStyle = '#e0789a';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.arc(x - w * 0.38 + 3 + i * 4.5, y - wallH * 0.72 + 21, 2.6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawLighthouse(ctx, lm, time, glow) {
  const { x, y } = lm;
  shadow(ctx, x, y, 58, 15);
  // Keeper's cottage
  drawHouse(ctx, { x: x + 96, y: y + 26, w: 76, roof: PALETTE.roofSlate }, glow, time);
  // Striped tower, tapering, with gallery and lamp room
  const towerH = 238;
  for (let i = 0; i < 5; i++) {
    const t0 = i / 5, t1 = (i + 1) / 5;
    const w0 = 40 - t0 * 13, w1 = 40 - t1 * 13;
    ctx.fillStyle = i % 2 ? '#f2ead8' : PALETTE.roofRed;
    ctx.beginPath();
    ctx.moveTo(x - w0, y - t0 * towerH);
    ctx.lineTo(x + w0, y - t0 * towerH);
    ctx.lineTo(x + w1, y - t1 * towerH);
    ctx.lineTo(x - w1, y - t1 * towerH);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath();
  ctx.moveTo(x + 6, y); ctx.lineTo(x + 40, y); ctx.lineTo(x + 27, y - towerH); ctx.lineTo(x + 6, y - towerH);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.timber;
  ctx.fillRect(x - 10, y - 40, 20, 40);
  ctx.fillStyle = glow > 0.12 ? '#ffd98a' : '#9fc4cc';
  ctx.fillRect(x - 6, y - 128, 12, 16); ctx.fillRect(x - 6, y - 196, 12, 16);
  // Gallery rail + lamp
  ctx.fillStyle = '#3a3a42';
  ctx.fillRect(x - 34, y - towerH - 8, 68, 9);
  for (let i = -3; i <= 3; i++) ctx.fillRect(x + i * 10 - 1.5, y - towerH - 22, 3, 15);
  const isLit = lit('gullwatch');
  ctx.fillStyle = isLit ? '#ffe9b0' : '#b8ccd2';
  ctx.fillRect(x - 17, y - towerH - 44, 34, 24);
  ctx.strokeStyle = '#3a3a42'; ctx.lineWidth = 3;
  ctx.strokeRect(x - 17, y - towerH - 44, 34, 24);
  ctx.fillStyle = PALETTE.roofRed;
  ctx.beginPath();
  ctx.moveTo(x - 24, y - towerH - 44); ctx.lineTo(x, y - towerH - 70); ctx.lineTo(x + 24, y - towerH - 44);
  ctx.closePath(); ctx.fill();
  if (isLit) drawLightBeam(ctx, x, y - towerH - 32, time, glow);
}

function drawLightBeam(ctx, x, y, time, glow) {
  const strength = 0.25 + glow * 0.75;
  for (const dir of [0, Math.PI]) {
    const a = time * 0.42 + dir;
    const len = 560;
    const grad = ctx.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len * 0.42);
    grad.addColorStop(0, `rgba(255,230,160,${0.5 * strength})`);
    grad.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a - 0.085) * len, y + Math.sin(a - 0.085) * len * 0.42);
    ctx.lineTo(x + Math.cos(a + 0.085) * len, y + Math.sin(a + 0.085) * len * 0.42);
    ctx.closePath(); ctx.fill();
  }
  const halo = ctx.createRadialGradient(x, y, 2, x, y, 90);
  halo.addColorStop(0, `rgba(255,232,170,${0.75 * strength})`);
  halo.addColorStop(1, 'rgba(255,232,170,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(x, y, 90, 0, Math.PI * 2); ctx.fill();
}

function drawWindmill(ctx, lm, time, glow) {
  const { x, y } = lm;
  shadow(ctx, x, y, 66, 16);
  // Tapered stone tower with a thatched cap
  ctx.fillStyle = PALETTE.wallStone;
  ctx.beginPath();
  ctx.moveTo(x - 46, y); ctx.lineTo(x - 30, y - 168); ctx.lineTo(x + 30, y - 168); ctx.lineTo(x + 46, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  ctx.beginPath();
  ctx.moveTo(x + 8, y); ctx.lineTo(x + 30, y - 168); ctx.lineTo(x + 46, y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(110,100,84,0.5)'; ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) {
    const yy = y - i * 34, w = 46 - i * 3.4;
    ctx.beginPath(); ctx.moveTo(x - w, yy); ctx.lineTo(x + w, yy); ctx.stroke();
  }
  ctx.fillStyle = PALETTE.timber;
  ctx.fillRect(x - 12, y - 44, 24, 44);
  ctx.fillStyle = glow > 0.12 ? '#ffd98a' : '#9fc4cc';
  ctx.fillRect(x - 8, y - 104, 16, 20); ctx.fillRect(x - 8, y - 150, 16, 18);
  ctx.fillStyle = '#a97c50';
  ctx.beginPath();
  ctx.moveTo(x - 42, y - 164); ctx.quadraticCurveTo(x, y - 226, x + 42, y - 164);
  ctx.closePath(); ctx.fill();
  // Four lattice sails turning slowly in the coastal wind
  const hubY = y - 182, rot = time * 0.55;
  ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = rot + i * Math.PI / 2;
    const tipX = x + Math.cos(a) * 118, tipY = hubY + Math.sin(a) * 118;
    ctx.beginPath(); ctx.moveTo(x, hubY); ctx.lineTo(tipX, tipY); ctx.stroke();
    // Sail cloth panel offset from the spar
    const px = Math.cos(a + Math.PI / 2), py = Math.sin(a + Math.PI / 2);
    ctx.fillStyle = 'rgba(246,234,208,0.92)';
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 34, hubY + Math.sin(a) * 34);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX + px * 30, tipY + py * 30);
    ctx.lineTo(x + Math.cos(a) * 34 + px * 30, hubY + Math.sin(a) * 34 + py * 30);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(110,74,47,0.55)'; ctx.lineWidth = 2;
    for (let s = 0.25; s < 1; s += 0.25) {
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 118 * s, hubY + Math.sin(a) * 118 * s);
      ctx.lineTo(x + Math.cos(a) * 118 * s + px * 30, hubY + Math.sin(a) * 118 * s + py * 30);
      ctx.stroke();
    }
    ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 6;
  }
  ctx.fillStyle = PALETTE.roofRed;
  ctx.beginPath(); ctx.arc(x, hubY, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(x, hubY, 5, 0, Math.PI * 2); ctx.fill();
  // Sacks of grain and a hand cart by the door
  ctx.fillStyle = '#c9a45c';
  [[-66, 0], [-52, 6], [-60, -12]].forEach(([ox, oy]) => {
    ctx.beginPath(); ctx.ellipse(x + ox, y + oy, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
  });
}

function drawVillage(ctx, lm, time, glow) {
  // Well at the village heart, with a little roof and bucket
  const { x, y } = lm;
  shadow(ctx, x, y, 34, 10);
  ctx.fillStyle = PALETTE.wallStone;
  ctx.beginPath(); ctx.ellipse(x, y - 8, 26, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e6b7d';
  ctx.beginPath(); ctx.ellipse(x, y - 12, 19, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.timber; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 24, y - 6); ctx.lineTo(x - 24, y - 58); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 24, y - 6); ctx.lineTo(x + 24, y - 58); ctx.stroke();
  ctx.fillStyle = PALETTE.roofRed;
  ctx.beginPath();
  ctx.moveTo(x - 36, y - 56); ctx.lineTo(x, y - 82); ctx.lineTo(x + 36, y - 56);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - 58); ctx.lineTo(x, y - 30); ctx.stroke();
  ctx.fillStyle = '#7a5230'; ctx.fillRect(x - 7, y - 30, 14, 12);
  // Market stalls with striped awnings
  drawStall(ctx, x - 40, y + 96, '#b5523c', time);
  drawStall(ctx, x + 168, y + 84, '#2e7d7b', time);
  lanternPost(ctx, x - 70, y + 40, glow, time);
  lanternPost(ctx, x + 84, y - 30, glow, time);
  // Bunting strung between poles over the green
  ctx.strokeStyle = 'rgba(90,70,50,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 190, y - 66);
  ctx.quadraticCurveTo(x, y - 30, x + 196, y - 70);
  ctx.stroke();
  const flagCols = ['#b5523c', '#e8b64c', '#2e7d7b', '#e0789a', '#4a7d9b'];
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const bx = x - 190 + t * 386;
    const by = (1 - t) * (1 - t) * (y - 66) + 2 * (1 - t) * t * (y - 30) + t * t * (y - 70);
    ctx.fillStyle = flagCols[i % flagCols.length];
    ctx.beginPath();
    ctx.moveTo(bx - 8, by); ctx.lineTo(bx + 8, by); ctx.lineTo(bx, by + 17);
    ctx.closePath(); ctx.fill();
  }
}

function drawStall(ctx, x, y, colour, time) {
  shadow(ctx, x, y, 52, 12);
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(x - 44, y - 34, 88, 34);
  ctx.fillStyle = '#a87344'; ctx.fillRect(x - 44, y - 34, 88, 8);
  // Goods: fruit piles and jars
  const goods = ['#e07840', '#c23b2e', '#e8b64c', '#7d9b57'];
  goods.forEach((c, i) => {
    ctx.fillStyle = c;
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.arc(x - 32 + i * 21 + (j % 2) * 8, y - 40 - Math.floor(j / 2) * 8, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.strokeStyle = PALETTE.timber; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - 46, y); ctx.lineTo(x - 46, y - 78); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 46, y); ctx.lineTo(x + 46, y - 78); ctx.stroke();
  // Striped awning with a scalloped edge
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#f6ead0' : colour;
    const ax = x - 54 + i * 18;
    ctx.beginPath();
    ctx.moveTo(ax, y - 78); ctx.lineTo(ax + 18, y - 78);
    ctx.lineTo(ax + 14, y - 58); ctx.lineTo(ax + 4, y - 58);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(ax + 9, y - 58, 7, 0, Math.PI); ctx.fill();
  }
  void time;
}

function drawHarbor(ctx, lm, time, glow) {
  const { x, y } = lm;
  // Crane over the quay
  shadow(ctx, x + 130, y + 60, 60, 13);
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 110, y + 60); ctx.lineTo(x + 110, y - 150); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 110, y - 150); ctx.lineTo(x + 226, y - 118); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + 110, y - 150); ctx.lineTo(x + 60, y + 60); ctx.stroke();
  const sway = Math.sin(time * 0.8) * 8;
  ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(x + 216, y - 120); ctx.lineTo(x + 216 + sway, y - 44); ctx.stroke();
  ctx.fillStyle = '#c9a45c';
  ctx.fillRect(x + 196 + sway, y - 44, 40, 34);
  ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 3;
  ctx.strokeRect(x + 196 + sway, y - 44, 40, 34);
  // Crate stacks and barrels
  const crates = [[-120, 70], [-84, 76], [-102, 40], [60, 96], [96, 102]];
  for (const [ox, oy] of crates) {
    ctx.fillStyle = '#b08d5a'; ctx.fillRect(x + ox, y + oy - 34, 34, 34);
    ctx.strokeStyle = '#7a5c34'; ctx.lineWidth = 3;
    ctx.strokeRect(x + ox, y + oy - 34, 34, 34);
    ctx.beginPath();
    ctx.moveTo(x + ox, y + oy - 34); ctx.lineTo(x + ox + 34, y + oy);
    ctx.moveTo(x + ox + 34, y + oy - 34); ctx.lineTo(x + ox, y + oy);
    ctx.stroke();
  }
  for (const [ox, oy] of [[-150, 30], [-128, 44], [140, 110]]) {
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath(); ctx.ellipse(x + ox, y + oy - 14, 13, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x + ox, y + oy - 22, 13, 5, 0, 0, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + ox, y + oy - 6, 13, 5, 0, 0, Math.PI); ctx.stroke();
  }
  lanternPost(ctx, x - 60, y + 20, glow, time);
  lanternPost(ctx, x + 170, y + 130, glow, time);
}

function drawRuins(ctx, lm, time, glow) {
  const { x, y } = lm;
  // Three broken arches of Old Saltmere, ivy creeping over the stone
  const arches = [[-110, 30, 0.72], [0, 0, 1], [112, 34, 0.8]];
  for (const [ox, oy, s] of arches) {
    shadow(ctx, x + ox, y + oy, 52 * s, 12 * s);
    ctx.fillStyle = '#b8b0a0';
    ctx.fillRect(x + ox - 44 * s, y + oy - 96 * s, 17 * s, 96 * s);
    ctx.fillRect(x + ox + 27 * s, y + oy - 96 * s, 17 * s, 96 * s);
    ctx.beginPath();
    ctx.arc(x + ox, y + oy - 96 * s, 44 * s, Math.PI, 0);
    ctx.arc(x + ox, y + oy - 96 * s, 27 * s, 0, Math.PI, true);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(x + ox + 27 * s, y + oy - 96 * s, 17 * s, 96 * s);
    // Stone courses + ivy
    ctx.strokeStyle = 'rgba(110,100,84,0.55)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + ox - 44 * s, y + oy - i * 24 * s);
      ctx.lineTo(x + ox - 27 * s, y + oy - i * 24 * s);
      ctx.moveTo(x + ox + 27 * s, y + oy - i * 24 * s);
      ctx.lineTo(x + ox + 44 * s, y + oy - i * 24 * s);
      ctx.stroke();
    }
    ctx.fillStyle = '#4c7a3e';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      ctx.beginPath();
      ctx.arc(x + ox + Math.cos(a) * 40 * s, y + oy - 96 * s + Math.sin(a) * 40 * s, 8 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Fallen column drums and a mossy altar stone
  ctx.fillStyle = '#c9c2b2';
  [[-60, 74], [-24, 84], [70, 80]].forEach(([ox, oy]) => {
    ctx.beginPath(); ctx.ellipse(x + ox, y + oy, 19, 11, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(110,100,84,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x + ox, y + oy, 11, 6, 0.3, 0, Math.PI * 2); ctx.stroke();
  });
  void time; void glow;
}

function drawChapel(ctx, lm, time, glow) {
  const { x, y } = lm;
  shadow(ctx, x, y, 74, 16);
  ctx.fillStyle = '#f0eadc';
  ctx.fillRect(x - 58, y - 92, 116, 92);
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  ctx.fillRect(x + 20, y - 92, 38, 92);
  ctx.fillStyle = PALETTE.roofSlate;
  ctx.beginPath();
  ctx.moveTo(x - 70, y - 90); ctx.lineTo(x, y - 148); ctx.lineTo(x + 70, y - 90);
  ctx.closePath(); ctx.fill();
  // Bell tower with an arched opening; the bell sways in the north wind
  ctx.fillStyle = '#f0eadc';
  ctx.fillRect(x - 20, y - 208, 40, 74);
  ctx.fillStyle = PALETTE.roofSlate;
  ctx.beginPath();
  ctx.moveTo(x - 28, y - 206); ctx.lineTo(x, y - 252); ctx.lineTo(x + 28, y - 206);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#33424e';
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 160); ctx.lineTo(x - 12, y - 188);
  ctx.arc(x, y - 188, 12, Math.PI, 0);
  ctx.lineTo(x + 12, y - 160); ctx.closePath(); ctx.fill();
  const sway = Math.sin(time * 1.15) * 0.16;
  ctx.save(); ctx.translate(x, y - 196); ctx.rotate(sway);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(-8, 16); ctx.quadraticCurveTo(-8, 2, 0, 0);
  ctx.quadraticCurveTo(8, 2, 8, 16); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 18, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Stained-glass windows and arched door
  const winCols = ['#4a7d9b', '#b5523c', '#e8b64c'];
  [-36, 0, 36].forEach((ox, i) => {
    ctx.fillStyle = glow > 0.12 ? '#ffd98a' : winCols[i];
    ctx.beginPath();
    ctx.moveTo(x + ox - 9, y - 34); ctx.lineTo(x + ox - 9, y - 66);
    ctx.arc(x + ox, y - 66, 9, Math.PI, 0);
    ctx.lineTo(x + ox + 9, y - 34); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PALETTE.timber; ctx.lineWidth = 2.4; ctx.stroke();
  });
  ctx.fillStyle = PALETTE.timber;
  ctx.beginPath();
  ctx.moveTo(x - 13, y); ctx.lineTo(x - 13, y - 34);
  ctx.arc(x, y - 34, 13, Math.PI, 0);
  ctx.lineTo(x + 13, y); ctx.closePath(); ctx.fill();
  // Gravestones in the chapel yard
  ctx.fillStyle = '#b8b0a0';
  [[-96, 26], [-78, 40], [88, 30], [104, 46]].forEach(([ox, oy]) => {
    ctx.beginPath();
    ctx.moveTo(x + ox - 8, y + oy); ctx.lineTo(x + ox - 8, y + oy - 20);
    ctx.arc(x + ox, y + oy - 20, 8, Math.PI, 0);
    ctx.lineTo(x + ox + 8, y + oy); ctx.closePath(); ctx.fill();
  });
}

function drawShrine(ctx, lm, time, glow) {
  const { x, y } = lm;
  shadow(ctx, x, y, 56, 13);
  // Standing stones in a ring, ember offerings glowing between them
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const sx = x + Math.cos(a) * 62, sy = y + Math.sin(a) * 34;
    const h = 44 + (i % 3) * 14;
    ctx.fillStyle = i % 2 ? '#9a958a' : '#aaa498';
    ctx.beginPath();
    ctx.moveTo(sx - 11, sy); ctx.lineTo(sx - 8, sy - h);
    ctx.quadraticCurveTo(sx, sy - h - 9, sx + 8, sy - h);
    ctx.lineTo(sx + 11, sy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(76,122,62,0.7)';
    ctx.beginPath(); ctx.ellipse(sx - 4, sy - h * 0.55, 6, 10, 0.3, 0, Math.PI * 2); ctx.fill();
  }
  // Central altar with a bowl of embers
  ctx.fillStyle = '#b8b0a0';
  ctx.fillRect(x - 26, y - 26, 52, 26);
  ctx.fillStyle = '#8a8478'; ctx.fillRect(x - 30, y - 34, 60, 10);
  const flicker = 0.8 + Math.sin(time * 9) * 0.2;
  const grad = ctx.createRadialGradient(x, y - 40, 2, x, y - 40, 46);
  grad.addColorStop(0, `rgba(255,170,80,${0.75 * flicker})`);
  grad.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y - 40, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e07840';
  ctx.beginPath(); ctx.ellipse(x, y - 38, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 40);
  ctx.quadraticCurveTo(x + Math.sin(time * 8) * 3, y - 62, x + 6, y - 40);
  ctx.closePath(); ctx.fill();
  void glow;
}

function drawStable(ctx, lm, time, glow) {
  const { x, y } = lm;
  // Hay bales, a spare wheel leaning on the fence, water trough
  ctx.fillStyle = '#d9b45c';
  [[-90, 44], [-58, 58], [96, 40]].forEach(([ox, oy]) => {
    ctx.beginPath(); ctx.arc(x + ox, y + oy, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b08d42'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x + ox, y + oy, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + ox, y + oy, 4, 0, Math.PI * 2); ctx.stroke();
  });
  ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x - 120, y + 6, 20, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    ctx.beginPath(); ctx.moveTo(x - 120, y + 6);
    ctx.lineTo(x - 120 + Math.cos(a) * 19, y + 6 + Math.sin(a) * 19); ctx.stroke();
  }
  ctx.fillStyle = '#7a5230'; ctx.fillRect(x + 60, y + 66, 62, 16);
  ctx.fillStyle = '#4d8a9b'; ctx.fillRect(x + 64, y + 69, 54, 9);
  // Paddock fence
  ctx.strokeStyle = PALETTE.timber; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const fx = x - 150 + i * 52;
    ctx.beginPath(); ctx.moveTo(fx, y + 96); ctx.lineTo(fx, y + 66); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(x - 150, y + 76); ctx.lineTo(x + 110, y + 76); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 150, y + 90); ctx.lineTo(x + 110, y + 90); ctx.stroke();
  lanternPost(ctx, x + 40, y + 30, glow, time);
}

function drawMarsh(ctx, lm, time, glow) {
  const { x, y } = lm;
  // A rickety boardwalk on stilts over the pools, with a warning sign
  ctx.save(); ctx.translate(x - 120, y + 70); ctx.rotate(-0.32);
  ctx.fillStyle = 'rgba(40,60,50,0.3)';
  ctx.fillRect(-6, 12, 260, 40);
  ctx.fillStyle = '#9a6b42'; ctx.fillRect(0, 0, 252, 36);
  ctx.fillStyle = '#b07f4e';
  for (let i = 0; i < 12; i++) ctx.fillRect(4 + i * 21, 0, 15, 36);
  ctx.fillStyle = PALETTE.timber;
  for (let i = 0; i < 6; i++) { ctx.fillRect(10 + i * 46, 32, 7, 20); }
  ctx.restore();
  // Sunken rowboat, half-swallowed by the marsh
  ctx.save(); ctx.translate(x + 92, y + 44); ctx.rotate(0.5);
  ctx.fillStyle = '#6e4a2f';
  ctx.beginPath();
  ctx.moveTo(-44, 0); ctx.quadraticCurveTo(0, -18, 48, 0);
  ctx.quadraticCurveTo(0, 14, -44, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4d8a7d';
  ctx.beginPath(); ctx.ellipse(2, 0, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Signpost: skull-and-crossbones would be too much; a painted warning
  ctx.strokeStyle = PALETTE.timber; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 60, y - 20); ctx.lineTo(x - 60, y - 78); ctx.stroke();
  ctx.fillStyle = '#c9a45c'; ctx.fillRect(x - 96, y - 104, 74, 30);
  ctx.fillStyle = '#5a3d22';
  ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('MIND THE', x - 59, y - 90);
  ctx.fillText('POOLS!', x - 59, y - 76);
  void glow;
}

function drawLake(ctx, lm, time, glow) {
  const { x, y } = lm;
  // Waterfall spilling from the northern rocks into Lake Lumen
  const fx = x - 40, fy = y - 268;
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(fx - 120, fy + 60); ctx.lineTo(fx - 60, fy - 70);
  ctx.lineTo(fx + 70, fy - 84); ctx.lineTo(fx + 130, fy + 60);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.moveTo(fx + 10, fy - 80); ctx.lineTo(fx + 70, fy - 84);
  ctx.lineTo(fx + 130, fy + 60); ctx.lineTo(fx + 30, fy + 60);
  ctx.closePath(); ctx.fill();
  const fallGrad = ctx.createLinearGradient(fx, fy - 60, fx, fy + 96);
  fallGrad.addColorStop(0, 'rgba(220,246,250,0.95)');
  fallGrad.addColorStop(1, 'rgba(160,220,230,0.75)');
  ctx.fillStyle = fallGrad;
  ctx.beginPath();
  ctx.moveTo(fx - 26, fy - 58); ctx.lineTo(fx + 26, fy - 58);
  ctx.lineTo(fx + 38, fy + 92); ctx.lineTo(fx - 38, fy + 92);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    const off = ((time * 130 + i * 37) % 150);
    ctx.beginPath();
    ctx.moveTo(fx + i * 11, fy - 50 + off);
    ctx.lineTo(fx + i * 12, fy - 24 + off);
    ctx.stroke();
  }
  // Mist and foam rings where the falls land
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 5; i++) {
    const t = (time * 0.5 + i / 5) % 1;
    ctx.beginPath();
    ctx.ellipse(fx, fy + 96, 26 + t * 58, 8 + t * 15, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.5 * (1 - t); ctx.fill(); ctx.globalAlpha = 1;
  }
  // A little jetty with a moored rowing boat (scenery)
  ctx.fillStyle = PALETTE.bridgeWood;
  ctx.fillRect(x + 330, y + 120, 96, 20);
  ctx.fillStyle = '#b07f4e';
  for (let i = 0; i < 5; i++) ctx.fillRect(x + 334 + i * 19, y + 120, 13, 20);
  void glow;
}

function drawPeak(ctx, lm, time, glow) {
  const { x, y } = lm;
  // Cairn of stones and the great summit beacon: a stone bowl on a plinth
  shadow(ctx, x, y, 54, 13);
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(x - 44, y); ctx.lineTo(x - 30, y - 34); ctx.lineTo(x + 30, y - 34); ctx.lineTo(x + 44, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#66666e';
  ctx.beginPath();
  ctx.moveTo(x + 6, y); ctx.lineTo(x + 30, y - 34); ctx.lineTo(x + 44, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a4a52';
  ctx.beginPath(); ctx.ellipse(x, y - 40, 34, 13, 0, 0, Math.PI); ctx.fill();
  ctx.fillRect(x - 34, y - 52, 68, 13);
  ctx.fillStyle = '#33333c';
  ctx.beginPath(); ctx.ellipse(x, y - 52, 34, 10, 0, 0, Math.PI * 2); ctx.fill();
  // Logs waiting in the bowl
  ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 20, y - 52); ctx.lineTo(x + 14, y - 64); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 20, y - 52); ctx.lineTo(x - 12, y - 66); ctx.stroke();
  if (lit('cinderpeak')) drawBeaconFlame(ctx, x, y - 56, time, 1.5);
  // Prayer flags strung from the plinth
  const flagCols = ['#4a7d9b', '#f2ead8', '#b5523c', '#7d9b57', '#e8b64c'];
  for (const dir of [-1, 1]) {
    ctx.strokeStyle = 'rgba(70,60,50,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 84);
    ctx.quadraticCurveTo(x + dir * 80, y - 52, x + dir * 150, y - 6);
    ctx.stroke();
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x + dir * 150, y - 6); ctx.lineTo(x + dir * 150, y - 44); ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const t = 0.12 + i * 0.13;
      const bx = x + dir * 150 * t;
      const by = (1 - t) * (1 - t) * (y - 84) + 2 * (1 - t) * t * (y - 52) + t * t * (y - 6);
      ctx.fillStyle = flagCols[i % flagCols.length];
      const wave = Math.sin(time * 6 + i * 1.4) * 3;
      ctx.beginPath();
      ctx.moveTo(bx - 7, by); ctx.lineTo(bx + 7, by);
      ctx.lineTo(bx + 5, by + 14 + wave); ctx.lineTo(bx - 5, by + 14 - wave);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.lineTo(x, y - 88); ctx.stroke();
  void glow;
}

export function drawBeaconFlame(ctx, x, y, time, scale = 1) {
  const flicker = 0.85 + Math.sin(time * 11) * 0.15;
  const grad = ctx.createRadialGradient(x, y - 18 * scale, 4, x, y - 18 * scale, 130 * scale);
  grad.addColorStop(0, `rgba(255,190,90,${0.65 * flicker})`);
  grad.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y - 18 * scale, 130 * scale, 0, Math.PI * 2); ctx.fill();
  const layers = [['#e8641e', 30, 62], ['#f59a2e', 21, 48], ['#ffd98a', 12, 34]];
  for (const [colour, w, h] of layers) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(x - w * scale, y);
    ctx.quadraticCurveTo(x - w * 0.7 * scale, y - h * 0.55 * scale,
      x + Math.sin(time * 9 + w) * 5 * scale, y - h * scale * flicker);
    ctx.quadraticCurveTo(x + w * 0.7 * scale, y - h * 0.55 * scale, x + w * scale, y);
    ctx.quadraticCurveTo(x, y + 7 * scale, x - w * scale, y);
    ctx.closePath(); ctx.fill();
  }
}

function drawBeacon(ctx, lm, time, glow) {
  const { x, y } = lm;
  shadow(ctx, x, y, 48, 12);
  // Stone day-mark tower with an iron fire basket on top
  ctx.fillStyle = '#a8a294';
  ctx.beginPath();
  ctx.moveTo(x - 34, y); ctx.lineTo(x - 22, y - 118); ctx.lineTo(x + 22, y - 118); ctx.lineTo(x + 34, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.moveTo(x + 6, y); ctx.lineTo(x + 22, y - 118); ctx.lineTo(x + 34, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.roofRed;
  ctx.fillRect(x - 27, y - 84, 54, 15);
  ctx.fillRect(x - 30, y - 42, 60, 15);
  ctx.fillStyle = '#3a3a42';
  ctx.fillRect(x - 26, y - 128, 52, 10);
  for (let i = -2; i <= 2; i++) ctx.fillRect(x + i * 11 - 2, y - 146, 4, 20);
  ctx.fillRect(x - 26, y - 148, 52, 5);
  if (lit(lm.id)) drawBeaconFlame(ctx, x, y - 132, time, 1.05);
  else {
    ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 15, y - 130); ctx.lineTo(x + 12, y - 140); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 15, y - 130); ctx.lineTo(x - 10, y - 141); ctx.stroke();
  }
  void glow;
}

const PAINTERS = {
  village: drawVillage, lighthouse: drawLighthouse, windmill: drawWindmill,
  stable: drawStable, shrine: drawShrine, ruins: drawRuins, marsh: drawMarsh,
  harbor: drawHarbor, chapel: drawChapel, lake: drawLake, peak: drawPeak,
  beacon: drawBeacon,
};

export function drawLandmark(ctx, lm, time, glow) {
  const painter = PAINTERS[lm.kind];
  if (painter) painter(ctx, lm, time, glow);
}

// Houses are drawn as their own y-sorted items so characters pass behind roofs.
export function houseDrawItems() {
  return HOUSES.map((h) => ({
    y: h.y, draw: (ctx, time, glow) => drawHouse(ctx, h, glow, time),
  }));
}
export { LANDMARKS };
