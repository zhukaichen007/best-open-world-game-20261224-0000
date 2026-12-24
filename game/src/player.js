// player.js — the lantern-keeper's apprentice: weighted walking with
// acceleration and a soft stop, sprinting on a stamina bar, road speed
// bonuses, water/building collision, and the little cloaked character
// painter shared by the player and every villager.

import { G, PALETTE, clamp, lerp, angleLerp } from './config.js';
import { isWalkable, onRoad, elevation, landValue } from './terrain.js';
import { moveVector, sprintHeld } from './input.js';
import { sfxStep } from './audio.js';

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, facing: -Math.PI / 2, walkPhase: 0,
    stamina: 100, staminaMax: 100, exhausted: false,
    moving: false, sprinting: false, stepTimer: 0, idleTime: 0,
    cloak: PALETTE.cloak, scarf: PALETTE.scarf, hat: 'hood', name: 'Wick',
  };
}

// Solid circles (buildings, lighthouse base, shrine stones…) the player and
// cart slide around. landmarks.js registers them at startup.
export const SOLIDS = [];
export function addSolid(x, y, r) { SOLIDS.push({ x, y, r }); }
export function pushOutOfSolids(body, radius) {
  for (const s of SOLIDS) {
    const dx = body.x - s.x, dy = body.y - s.y;
    const d = Math.hypot(dx, dy), min = s.r + radius;
    if (d > 0.01 && d < min) {
      body.x = s.x + (dx / d) * min;
      body.y = s.y + (dy / d) * min;
    }
  }
}

const WALK_SPEED = 178, SPRINT_SPEED = 272;

export function updatePlayer(dt) {
  const p = G.player;
  const input = moveVector();
  const road = onRoad(p.x, p.y);
  const slope = elevation(p.x, p.y);
  const marshy = landValue(p.x, p.y) < 0.12 && !road;

  // Sprinting drains stamina; an empty bar locks sprint until it recovers.
  const wantSprint = sprintHeld() && (input.x !== 0 || input.y !== 0);
  p.sprinting = wantSprint && !p.exhausted && p.stamina > 1;
  if (p.sprinting) {
    p.stamina -= 26 * dt;
    if (p.stamina <= 0) { p.stamina = 0; p.exhausted = true; }
  } else {
    p.stamina = Math.min(p.staminaMax, p.stamina + (p.moving ? 11 : 20) * dt);
    if (p.exhausted && p.stamina > 30) p.exhausted = false;
  }

  let speed = p.sprinting ? SPRINT_SPEED : WALK_SPEED;
  if (road) speed *= 1.14;                    // packed earth is quick underfoot
  if (slope > 0.45) speed *= 1 - (slope - 0.45) * 0.55;  // Cinderpeak climbs slowly
  if (marshy) speed *= 0.72;                  // marsh pools suck at your boots

  // Weighted movement: accelerate toward the input, glide to a stop.
  const accel = p.moving || input.x || input.y ? 7.5 : 5.2;
  p.vx = lerp(p.vx, input.x * speed, 1 - Math.exp(-accel * dt));
  p.vy = lerp(p.vy, input.y * speed, 1 - Math.exp(-accel * dt));
  const vel = Math.hypot(p.vx, p.vy);
  p.moving = vel > 14;
  if (p.moving) {
    p.facing = angleLerp(p.facing, Math.atan2(p.vy, p.vx), 1 - Math.exp(-12 * dt));
    p.walkPhase += dt * vel * 0.055;
    p.idleTime = 0;
    G.stats.steps += vel * dt;
    p.stepTimer -= dt * (p.sprinting ? 1.5 : 1);
    if (p.stepTimer <= 0) { sfxStep(road); p.stepTimer = 0.34; }
  } else {
    p.idleTime += dt;
  }

  // Move axis by axis so the player slides along shores and walls.
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  if (isWalkable(nx, p.y)) p.x = nx; else p.vx *= 0.4;
  if (isWalkable(p.x, ny)) p.y = ny; else p.vy *= 0.4;
  pushOutOfSolids(p, 16);
}

// ---------------------------------------------------------------------------
// Character painter: a small cloaked figure seen from a three-quarter top
// view. `look` carries cloak/scarf/hat colours; `phase` animates the walk.
// ---------------------------------------------------------------------------
export function drawCharacter(ctx, x, y, look, facing, phase, moving, glow, isPlayer) {
  const bob = moving ? Math.abs(Math.sin(phase)) * 3.2 : Math.sin(phase * 0.4) * 0.8;
  const flip = Math.cos(facing) < -0.15 ? -1 : 1;
  const backView = Math.sin(facing) < -0.45;
  ctx.save();
  ctx.translate(x, y);
  // Soft shadow anchors the figure to the ground.
  ctx.fillStyle = 'rgba(25,40,35,0.32)';
  ctx.beginPath(); ctx.ellipse(3, 2, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.scale(flip, 1);
  ctx.translate(0, -bob);
  // Boots swinging under the cloak hem.
  const swing = moving ? Math.sin(phase) * 7 : 0;
  ctx.fillStyle = '#4a3520';
  ctx.beginPath(); ctx.ellipse(-5 + swing, -1, 5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(5 - swing, -1, 5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak body, wider at the hem, with a darker shaded side.
  ctx.fillStyle = look.cloak;
  ctx.beginPath();
  ctx.moveTo(-13, -2);
  ctx.quadraticCurveTo(-15, -26, -8, -38);
  ctx.quadraticCurveTo(0, -44, 8, -38);
  ctx.quadraticCurveTo(15, -26, 13, -2);
  ctx.quadraticCurveTo(0, 3, -13, -2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.moveTo(2, -42);
  ctx.quadraticCurveTo(15, -26, 13, -2);
  ctx.quadraticCurveTo(6, 2, 2, 0);
  ctx.closePath(); ctx.fill();
  // Belt and satchel.
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(-10, -20, 20, 4);
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(6, -19, 9, 10);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(-2, -20, 4, 4);
  // Arms: the far arm swings, the near arm carries the lantern (player) or
  // rests at the side (villagers).
  const armSwing = moving ? Math.sin(phase) * 5 : 0;
  ctx.strokeStyle = look.cloak; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-9, -34); ctx.lineTo(-14, -18 + armSwing * 0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(9, -34); ctx.lineTo(15, -20 - armSwing * 0.4); ctx.stroke();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(-14, -17 + armSwing * 0.6, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(15, -19 - armSwing * 0.4, 3.6, 0, Math.PI * 2); ctx.fill();
  if (isPlayer) drawHandLantern(ctx, 18, -14 - armSwing * 0.4, glow);
  // Head, hair and face (hidden from behind).
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(0, -48, 10.5, 0, Math.PI * 2); ctx.fill();
  if (!backView) {
    ctx.fillStyle = '#20303c';
    ctx.beginPath(); ctx.arc(-3.6, -48, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(3.6, -48, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(160,90,60,0.8)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, -44.5, 3, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.fillStyle = 'rgba(232,130,110,0.45)';
    ctx.beginPath(); ctx.arc(-6.5, -45, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6.5, -45, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  drawHat(ctx, look, backView);
  // Scarf tails flutter behind the neck.
  if (look.scarf) {
    ctx.fillStyle = look.scarf;
    ctx.beginPath(); ctx.ellipse(0, -39, 9, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    const flutter = Math.sin(phase * 1.7) * 2.4;
    ctx.beginPath();
    ctx.moveTo(-7, -38);
    ctx.quadraticCurveTo(-16, -30 + flutter, -13, -18 + flutter);
    ctx.quadraticCurveTo(-8, -24, -5, -34);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawHat(ctx, look, backView) {
  const hair = look.hair || '#5a3d22';
  if (look.hat === 'hood') {
    ctx.fillStyle = look.cloak;
    // Hood shell behind and above the face, side flaps framing the cheeks.
    ctx.beginPath(); ctx.arc(0, -50, 13, Math.PI * 0.82, Math.PI * 2.18); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-13, -52); ctx.quadraticCurveTo(-15, -36, -9.5, -35);
    ctx.quadraticCurveTo(-11, -46, -9, -54); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(13, -52); ctx.quadraticCurveTo(15, -36, 9.5, -35);
    ctx.quadraticCurveTo(11, -46, 9, -54); ctx.closePath(); ctx.fill();
    if (backView) {
      ctx.beginPath(); ctx.arc(0, -49, 11.5, 0, Math.PI * 2); ctx.fill();
    } else { // fringe of hair under the hood
      ctx.fillStyle = hair;
      ctx.beginPath(); ctx.arc(0, -55, 8.5, Math.PI, Math.PI * 2); ctx.fill();
    }
  } else if (look.hat === 'wide') {
    ctx.fillStyle = '#c9a45c';
    ctx.beginPath(); ctx.ellipse(0, -54, 17, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b08d42';
    ctx.beginPath(); ctx.arc(0, -55, 9.5, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-9.5, -56, 19, 3);
  } else if (look.hat === 'cap') {
    ctx.fillStyle = look.cloak;
    ctx.beginPath(); ctx.arc(0, -52, 10.5, Math.PI, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(8, -52, 8, 3, 0.15, 0, Math.PI * 2); ctx.fill();
    if (!backView) {
      ctx.fillStyle = hair;
      ctx.fillRect(-10, -52, 3.5, 8); ctx.fillRect(6.5, -52, 3.5, 8);
    }
  } else if (look.hat === 'bun') {
    ctx.fillStyle = '#d8d2c4';
    ctx.beginPath(); ctx.arc(0, -52, 10.5, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -63, 5.5, 0, Math.PI * 2); ctx.fill();
  } else if (look.hat === 'scarf') {
    ctx.fillStyle = look.scarf || '#e0789a';
    ctx.beginPath(); ctx.arc(0, -51, 11.5, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(9, -52); ctx.quadraticCurveTo(16, -40, 13, -30);
    ctx.quadraticCurveTo(9, -38, 7, -46); ctx.closePath(); ctx.fill();
  }
}

function drawHandLantern(ctx, x, y, glow) {
  if (glow > 0.03) {
    const grad = ctx.createRadialGradient(x, y, 2, x, y, 74);
    grad.addColorStop(0, `rgba(255,205,110,${0.5 * glow})`);
    grad.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, 74, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#3a3a42'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 3, y - 12); ctx.lineTo(x, y - 6); ctx.stroke();
  ctx.fillStyle = '#3a3a42';
  ctx.fillRect(x - 6, y - 7, 12, 3);
  ctx.fillRect(x - 6, y + 8, 12, 3);
  ctx.fillStyle = glow > 0.2 ? '#ffe2a0' : '#f6d488';
  ctx.fillRect(x - 4.5, y - 4, 9, 12);
  ctx.fillStyle = '#fff6da';
  ctx.beginPath(); ctx.arc(x, y + 2, 2.6, 0, Math.PI * 2); ctx.fill();
}

export function drawPlayer(ctx, glow) {
  const p = G.player;
  drawCharacter(ctx, p.x, p.y, p, p.facing, p.walkPhase, p.moving, glow, true);
}
