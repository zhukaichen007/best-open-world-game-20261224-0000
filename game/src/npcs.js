// npcs.js — the people of Saltmere: villagers who stroll around their homes,
// face you when you come close, show a name plate and a "!" when they have
// quest business, and one stranded fisher who follows you home.

import { G, PALETTE, dist, angleLerp, mulberry32 } from './config.js';
import { NPCS, SMALL_TALK } from './world-data.js';
import { isWalkable } from './terrain.js';
import { drawCharacter } from './player.js';

export function createNPCs() {
  const rng = mulberry32(4242);
  G.npcs = NPCS.map((def) => ({
    ...def,
    homeX: def.x, homeY: def.y,
    facing: rng() * Math.PI * 2,
    walkPhase: rng() * 10, moving: false,
    targetX: def.x, targetY: def.y, waitT: rng() * 4,
    following: false, rescued: false,
    scarf: def.id === 'maren' ? '#e8b64c' : def.id === 'wren' ? '#e8b64c' : null,
  }));
}
export const npcById = (id) => G.npcs.find((n) => n.id === id);

export function updateNPCs(dt) {
  const p = G.player;
  for (const npc of G.npcs) {
    const dPlayer = dist(npc.x, npc.y, p.x, p.y);
    if (npc.following) {
      // Bram trails a few steps behind, hurrying when left behind.
      const gap = 64;
      if (dPlayer > gap) {
        const speed = dPlayer > 320 ? 330 : 205;
        const a = Math.atan2(p.y - npc.y, p.x - npc.x);
        const nx = npc.x + Math.cos(a) * speed * dt;
        const ny = npc.y + Math.sin(a) * speed * dt;
        if (isWalkable(nx, npc.y)) npc.x = nx;
        if (isWalkable(npc.x, ny)) npc.y = ny;
        npc.facing = angleLerp(npc.facing, a, 1 - Math.exp(-8 * dt));
        npc.walkPhase += dt * speed * 0.055;
        npc.moving = true;
      } else {
        npc.moving = false;
        npc.facing = angleLerp(npc.facing, Math.atan2(p.y - npc.y, p.x - npc.x), 1 - Math.exp(-6 * dt));
      }
      continue;
    }
    if (dPlayer < 130 && G.mode === 'play') {
      // Turn to greet the player and stand still for a chat.
      npc.moving = false;
      npc.facing = angleLerp(npc.facing, Math.atan2(p.y - npc.y, p.x - npc.x), 1 - Math.exp(-6 * dt));
      continue;
    }
    if (!npc.wander) { npc.moving = false; continue; }
    npc.waitT -= dt;
    const dTarget = dist(npc.x, npc.y, npc.targetX, npc.targetY);
    if (dTarget < 12) {
      npc.moving = false;
      if (npc.waitT <= 0) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * npc.wander;
        npc.targetX = npc.homeX + Math.cos(a) * r;
        npc.targetY = npc.homeY + Math.sin(a) * r;
        npc.waitT = 2 + Math.random() * 5;
      }
    } else {
      const speed = 52;
      const a = Math.atan2(npc.targetY - npc.y, npc.targetX - npc.x);
      const nx = npc.x + Math.cos(a) * speed * dt;
      const ny = npc.y + Math.sin(a) * speed * dt;
      if (isWalkable(nx, ny)) { npc.x = nx; npc.y = ny; } else npc.waitT = 0;
      npc.facing = angleLerp(npc.facing, a, 1 - Math.exp(-6 * dt));
      npc.walkPhase += dt * speed * 0.055;
      npc.moving = true;
    }
  }
}

export function nearestNPC(x, y, maxDist = 92) {
  let best = null, bestD = maxDist;
  for (const npc of G.npcs) {
    const d = dist(x, y, npc.x, npc.y);
    if (d < bestD) { best = npc; bestD = d; }
  }
  return best;
}

export function drawNPC(ctx, npc, time, glow, hasQuest) {
  drawCharacter(ctx, npc.x, npc.y, npc, npc.facing, npc.walkPhase, npc.moving, glow * 0.6, false);
  const p = G.player;
  const near = dist(npc.x, npc.y, p.x, p.y) < 260;
  if (near || hasQuest) {
    // Name plate with role, readable at a glance.
    ctx.save();
    ctx.font = '600 15px Georgia, serif';
    const label = npc.name;
    const w = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(24,38,48,0.72)';
    roundRect(ctx, npc.x - w / 2, npc.y - 96, w, 24, 7);
    ctx.fill();
    ctx.fillStyle = '#f6ead0';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, npc.x, npc.y - 83);
    ctx.restore();
  }
  if (hasQuest) {
    const bounce = Math.sin(time * 4.2) * 4;
    ctx.save();
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = '#8a5c14'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(npc.x, npc.y - 122 + bounce, 13, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a3d08';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', npc.x, npc.y - 121 + bounce);
    ctx.restore();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function smallTalkFor(npc) {
  const lines = SMALL_TALK[npc.id] || ['Fine day for the coast road.'];
  return lines[Math.floor(Math.random() * lines.length)];
}
