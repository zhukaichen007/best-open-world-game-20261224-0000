// map-screen.js — cartography: the full parchment map (M / Tab) that matches
// the island exactly because it is painted from the same ground canvas, plus
// the round minimap in the HUD and the compass strip. Discovered landmarks
// are named; the rest wait as "?" until the player reaches them.

import { G, PALETTE, WORLD_W, WORLD_H, VIEW_W, clamp, dist } from './config.js';
import { LANDMARKS, ROADS, RIVER } from './world-data.js';
import { getGroundCanvas, GROUND_SCALE_VALUE } from './terrain.js';
import { objectiveTarget, objectiveText, currentQuest } from './quests.js';
import { roundRect } from './npcs.js';

const KIND_ICON = {
  village: '⌂', lighthouse: '♜', windmill: '✳', stable: '♞', shrine: '✦',
  ruins: '♟', marsh: '≋', harbor: '⚓', chapel: '†', lake: '≈', peak: '▲', beacon: '♨',
};

function drawRoadsOnMap(ctx, toMap) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const pass of [{ w: 5, c: 'rgba(122,92,52,0.55)' }, { w: 3, c: '#e8d5a8' }]) {
    ctx.strokeStyle = pass.c; ctx.lineWidth = pass.w;
    for (const road of ROADS) {
      ctx.beginPath();
      road.points.forEach(([x, y], i) => {
        const p = toMap(x, y);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    }
  }
  // The river, in blue, so bridges make sense at a glance.
  ctx.strokeStyle = 'rgba(70,140,170,0.8)'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => {
    const p = toMap(x, y);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
}

function drawRouteLine(ctx, toMap, time) {
  const target = objectiveTarget();
  if (!target) return;
  const from = toMap(G.player.x, G.player.y);
  const to = toMap(target.x, target.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(181,82,60,0.95)';
  ctx.lineWidth = 3.4;
  ctx.setLineDash([11, 8]);
  ctx.lineDashOffset = -time * 42;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  // A gentle arc reads as a suggested route rather than a laser beam.
  const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2 - 26;
  ctx.quadraticCurveTo(mx, my, to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Pulsing quest diamond at the destination.
  const pulse = 1 + Math.sin(time * 4) * 0.18;
  ctx.translate(to.x, to.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = PALETTE.gold;
  ctx.strokeStyle = '#8a5c14'; ctx.lineWidth = 2.4;
  const s = 11 * pulse;
  ctx.fillRect(-s / 2, -s / 2, s, s);
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.restore();
}

function drawPlayerArrow(ctx, x, y, facing, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(facing);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#fff6da';
  ctx.strokeStyle = '#20303c'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(13, 0); ctx.lineTo(-9, -8); ctx.lineTo(-4.5, 0); ctx.lineTo(-9, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function drawFullMap(ctx, time) {
  // Dim the world behind the parchment.
  ctx.fillStyle = 'rgba(13,28,40,0.78)';
  ctx.fillRect(0, 0, VIEW_W, 720);
  const mapX = 118, mapY = 80, mapW = 1044, mapH = 538;
  const toMap = (x, y) => ({
    x: mapX + (x / WORLD_W) * mapW,
    y: mapY + (y / WORLD_H) * mapH,
  });
  // Parchment sheet with a deckled edge and corner folds.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 10;
  ctx.fillStyle = PALETTE.parchment;
  roundRect(ctx, mapX - 26, mapY - 26, mapW + 52, mapH + 52, 14);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#b0945e'; ctx.lineWidth = 3;
  roundRect(ctx, mapX - 26, mapY - 26, mapW + 52, mapH + 52, 14);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(176,148,94,0.55)'; ctx.lineWidth = 1.6;
  roundRect(ctx, mapX - 16, mapY - 16, mapW + 32, mapH + 32, 10);
  ctx.stroke();

  // The island itself: the very same ground painting the world uses.
  ctx.save();
  roundRect(ctx, mapX, mapY, mapW, mapH, 8);
  ctx.clip();
  ctx.fillStyle = '#9fc8cf';   // sea wash behind the island painting
  ctx.fillRect(mapX, mapY, mapW, mapH);
  const ground = getGroundCanvas();
  if (ground) ctx.drawImage(ground, mapX, mapY, mapW, mapH);
  ctx.fillStyle = 'rgba(246,234,208,0.16)';  // parchment glaze
  ctx.fillRect(mapX, mapY, mapW, mapH);
  drawRoadsOnMap(ctx, toMap);
  drawRouteLine(ctx, toMap, time);

  // Landmarks: named once discovered, a shy "?" before that.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const lm of LANDMARKS) {
    const p = toMap(lm.x, lm.y);
    const known = G.discovered.has(lm.id);
    const litBeacon = G.beaconsLit && G.beaconsLit.has(lm.id);
    ctx.fillStyle = known ? 'rgba(246,234,208,0.94)' : 'rgba(90,100,110,0.85)';
    ctx.strokeStyle = known ? '#7a5c34' : 'rgba(60,70,80,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, known ? 13 : 11, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = litBeacon ? '#e8641e' : known ? '#5a3d22' : '#e8ecec';
    ctx.font = known ? '15px Georgia, serif' : 'bold 14px Georgia, serif';
    ctx.fillText(known ? (KIND_ICON[lm.kind] || '•') : '?', p.x, p.y + 1);
    if (known) {
      ctx.font = '600 14.5px Georgia, serif';
      const w = ctx.measureText(lm.name).width;
      ctx.fillStyle = 'rgba(246,234,208,0.88)';
      roundRect(ctx, p.x - w / 2 - 6, p.y + 15, w + 12, 20, 6);
      ctx.fill();
      ctx.fillStyle = '#3d2c18';
      ctx.fillText(lm.name, p.x, p.y + 26);
    }
  }

  // Boats and cart, so the player can find their rides again.
  ctx.font = '13px Georgia, serif';
  for (const boat of G.boats) {
    const p = toMap(boat.x, boat.y);
    ctx.fillStyle = '#274b63';
    ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6ead0';
    ctx.fillText('⛵', p.x, p.y + 1);
  }
  for (const cart of G.carts) {
    const p = toMap(cart.x, cart.y);
    ctx.fillStyle = '#7a5230';
    ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6ead0';
    ctx.fillText('♞', p.x, p.y + 1);
  }

  const pp = toMap(G.player.x, G.player.y);
  ctx.fillStyle = 'rgba(255,205,90,0.35)';
  ctx.beginPath(); ctx.arc(pp.x, pp.y, 20 + Math.sin(time * 3) * 4, 0, Math.PI * 2); ctx.fill();
  drawPlayerArrow(ctx, pp.x, pp.y, G.player.facing, 1.25);
  ctx.restore();

  // Title cartouche, compass rose, legend and footer.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbf3dd';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText('Saltmere — the Lantern Coast', VIEW_W / 2, 40);
  drawCompassRose(ctx, mapX + mapW - 44, mapY + 52, 34);
  const quest = currentQuest();
  ctx.font = '600 17px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(quest ? `${quest.title}: ${objectiveText()}` : objectiveText(), VIEW_W / 2, mapY + mapH + 48);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = 'rgba(246,234,208,0.85)';
  ctx.fillText(
    `Landmarks discovered ${G.discovered.size}/${LANDMARKS.length}   ·   Glow-shells ${G.shellsFound}/30   ·   M / Tab / Esc — close map`,
    VIEW_W / 2, mapY + mapH + 72);
}

function drawCompassRose(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(246,234,208,0.85)';
  ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b0945e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 - Math.PI / 2;
    const long = i % 2 === 0;
    ctx.fillStyle = i === 0 ? '#b5523c' : '#7a5c34';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a + 0.16) * r * 0.32, Math.sin(a + 0.16) * r * 0.32);
    ctx.lineTo(Math.cos(a - 0.16) * r * 0.32, Math.sin(a - 0.16) * r * 0.32);
    ctx.closePath(); ctx.fill();
    if (long) {
      ctx.font = 'bold 15px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('NESW'[i / 2], Math.cos(a) * (r + 0) * 0.78, Math.sin(a) * (r + 0) * 0.78 - 0);
    }
  }
  ctx.restore();
}

// Round minimap: a live slice of the ground painting around the player.
export function drawMinimap(ctx, cx, cy, radius, time) {
  const range = 1150;   // world pixels across the minimap diameter
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#274b63';
  ctx.beginPath(); ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.clip();
  const ground = getGroundCanvas();
  if (ground) {
    const sx = (G.player.x - range / 2) * GROUND_SCALE_VALUE;
    const sy = (G.player.y - range / 2) * GROUND_SCALE_VALUE;
    const ss = range * GROUND_SCALE_VALUE;
    ctx.drawImage(ground, sx, sy, ss, ss, cx - radius, cy - radius, radius * 2, radius * 2);
  }
  const toMini = (x, y) => ({
    x: cx + ((x - G.player.x) / range) * radius * 2,
    y: cy + ((y - G.player.y) / range) * radius * 2,
  });
  // Roads nearby
  ctx.strokeStyle = 'rgba(232,213,168,0.85)'; ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.points.forEach(([x, y], i) => {
      const p = toMini(x, y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
  for (const lm of LANDMARKS) {
    if (!G.discovered.has(lm.id)) continue;
    const p = toMini(lm.x, lm.y);
    if (dist(p.x, p.y, cx, cy) > radius - 4) continue;
    ctx.fillStyle = '#f6ead0';
    ctx.strokeStyle = '#7a5c34'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  const target = objectiveTarget();
  if (target) {
    let p = toMini(target.x, target.y);
    const d = dist(p.x, p.y, cx, cy);
    if (d > radius - 12) {   // clamp the quest diamond to the rim
      p = { x: cx + ((p.x - cx) / d) * (radius - 12), y: cy + ((p.y - cy) / d) * (radius - 12) };
    }
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(Math.PI / 4);
    const s = 9 + Math.sin(time * 4) * 1.6;
    ctx.fillStyle = PALETTE.gold; ctx.strokeStyle = '#8a5c14'; ctx.lineWidth = 2;
    ctx.fillRect(-s / 2, -s / 2, s, s); ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }
  drawPlayerArrow(ctx, cx, cy, G.player.facing, 0.95);
  ctx.restore();
  ctx.strokeStyle = 'rgba(246,234,208,0.9)'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(cx, cy, radius + 3.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f6ead0';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('N', cx, cy - radius - 13);
  void clamp;
}

// Compass strip across the top centre: cardinal points slide as the player
// turns, and a gold diamond marks the quest bearing with its distance.
export function drawCompassStrip(ctx, time) {
  const w = 420, x0 = VIEW_W / 2 - w / 2, y = 16, h = 34;
  ctx.save();
  ctx.fillStyle = 'rgba(24,38,48,0.66)';
  roundRect(ctx, x0, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(246,234,208,0.35)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x0, y, w, h, 9); ctx.stroke();
  ctx.beginPath(); roundRect(ctx, x0, y, w, h, 9); ctx.clip();
  const facing = G.player.facing;
  const points = [
    ['E', 0], ['SE', Math.PI / 4], ['S', Math.PI / 2], ['SW', 3 * Math.PI / 4],
    ['W', Math.PI], ['NW', -3 * Math.PI / 4], ['N', -Math.PI / 2], ['NE', -Math.PI / 4],
  ];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [label, angle] of points) {
    let rel = angle - facing;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.25) continue;
    const x = VIEW_W / 2 + rel * 168;
    const major = label.length === 1;
    ctx.fillStyle = label === 'N' ? '#e07840' : major ? '#f6ead0' : 'rgba(246,234,208,0.62)';
    ctx.font = major ? 'bold 18px Georgia, serif' : '13px Georgia, serif';
    ctx.fillText(label, x, y + h / 2 + 1);
    ctx.fillRect(x - 1, y + h - 7, 2, 5);
  }
  const target = objectiveTarget();
  if (target) {
    const bearing = Math.atan2(target.y - G.player.y, target.x - G.player.x);
    let rel = bearing - facing;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const x = clamp(VIEW_W / 2 + rel * 168, x0 + 18, x0 + w - 18);
    ctx.save();
    ctx.translate(x, y + h / 2);
    ctx.rotate(Math.PI / 4);
    const s = 11 + Math.sin(time * 4) * 1.6;
    ctx.fillStyle = PALETTE.gold; ctx.strokeStyle = '#8a5c14'; ctx.lineWidth = 2;
    ctx.fillRect(-s / 2, -s / 2, s, s); ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.restore();
    const metres = Math.round(dist(G.player.x, G.player.y, target.x, target.y) / 10);
    ctx.fillStyle = '#ffd98a';
    ctx.font = '600 13.5px Georgia, serif';
    ctx.fillText(`${metres} m`, clamp(x, x0 + 30, x0 + w - 30), y + h + 13);
  }
  // Centre needle
  ctx.fillStyle = '#f6ead0';
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2 - 6, y + 2); ctx.lineTo(VIEW_W / 2 + 6, y + 2); ctx.lineTo(VIEW_W / 2, y + 11);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
