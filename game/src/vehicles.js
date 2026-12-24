// vehicles.js — crossing Saltmere by water and by road: two sailboats moored
// at the docks and Old Tam's pony cart. Boats drift and turn slowly but cross
// the whole coast; the cart is quick on roads and bumpy off them. Boarding
// and stepping ashore check the terrain so you never strand yourself.

import { G, PALETTE, clamp, lerp, angleLerp, dist, showToast } from './config.js';
import { isSailable, isWalkable, onRoad, landValue } from './terrain.js';
import { moveVector, sprintHeld } from './input.js';
import { pushOutOfSolids, drawCharacter } from './player.js';
import { sfxSplash, sfxCreak, sfxRattle } from './audio.js';

export function createVehicles() {
  G.boats = [
    { kind: 'boat', name: 'Skimmer', x: 1300, y: 3310, heading: 2.4, vx: 0, vy: 0, sail: 0, wakeT: 0 },
    { kind: 'boat', name: 'Tide Runner', x: 4510, y: 3130, heading: -0.7, vx: 0, vy: 0, sail: 0, wakeT: 0 },
  ];
  G.carts = [
    { kind: 'cart', name: "Tam's Cart", x: 1780, y: 2340, heading: 0.4, vx: 0, vy: 0, wheel: 0, rattleT: 0 },
  ];
}
export const allVehicles = () => [...G.boats, ...G.carts];

export function nearestVehicle(x, y, maxDist = 95) {
  let best = null, bestD = maxDist;
  for (const v of allVehicles()) {
    const d = dist(x, y, v.x, v.y);
    if (d < bestD) { best = v; bestD = d; }
  }
  return best;
}

export function enterVehicle(vehicle) {
  G.vehicle = vehicle;
  vehicle.vx = 0; vehicle.vy = 0;
  if (vehicle.kind === 'boat') {
    sfxSplash();
    showToast(`Aboard the ${vehicle.name} — WASD to sail, Shift for full sail, E to step ashore`);
  } else {
    showToast(`${vehicle.name} — WASD to drive, roads are fastest, E to hop off`);
  }
}

// Find a safe spot beside the vehicle to step onto: shore for a boat,
// open ground for the cart. Returns false if surrounded (deep water / cliff).
export function exitVehicle() {
  const v = G.vehicle, p = G.player;
  for (let ring = 46; ring <= 130; ring += 21) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + v.heading;
      const x = v.x + Math.cos(a) * ring, y = v.y + Math.sin(a) * ring;
      if (isWalkable(x, y) && landValue(x, y) > 0.05) {
        p.x = x; p.y = y; p.vx = 0; p.vy = 0;
        p.facing = Math.atan2(y - v.y, x - v.x);
        G.vehicle = null;
        if (v.kind === 'boat') sfxSplash();
        showToast(v.kind === 'boat' ? 'Ashore. The boat waits where you left her.' : 'You hop off the cart.');
        return true;
      }
    }
  }
  showToast(v.kind === 'boat' ? 'Too deep to step ashore here — sail closer to land.' : 'No room to hop off here.');
  return false;
}

export function updateVehicle(dt) {
  const v = G.vehicle;
  if (!v) return;
  const input = moveVector();
  const hasInput = input.x !== 0 || input.y !== 0;
  const p = G.player;

  if (v.kind === 'boat') {
    const fullSail = sprintHeld() && hasInput;
    const topSpeed = fullSail ? 395 : 292;
    v.sail = lerp(v.sail, hasInput ? (fullSail ? 1 : 0.62) : 0.12, 1 - Math.exp(-1.6 * dt));
    if (hasInput) {
      const want = Math.atan2(input.y, input.x);
      v.heading = angleLerp(v.heading, want, 1 - Math.exp(-1.9 * dt)); // slow, stately turns
    }
    const thrust = hasInput ? topSpeed : 0;
    v.vx = lerp(v.vx, Math.cos(v.heading) * thrust, 1 - Math.exp(-0.85 * dt)); // momentum
    v.vy = lerp(v.vy, Math.sin(v.heading) * thrust, 1 - Math.exp(-0.85 * dt));
    const nx = v.x + v.vx * dt, ny = v.y + v.vy * dt;
    if (isSailable(nx, v.y)) v.x = nx; else { v.vx *= -0.25; }
    if (isSailable(v.x, ny)) v.y = ny; else { v.vy *= -0.25; }
    const speed = Math.hypot(v.vx, v.vy);
    G.stats.sailed += speed * dt;
    v.wakeT -= dt;
    if (speed > 40 && v.wakeT <= 0) {
      v.wakeT = 0.09;
      G.particles.push({
        kind: 'wake', x: v.x - Math.cos(v.heading) * 34, y: v.y - Math.sin(v.heading) * 34,
        vx: -v.vx * 0.12, vy: -v.vy * 0.12, t: 0, life: 1.5, size: 9 + speed * 0.03,
      });
      if (Math.random() < 0.12) sfxCreak();
      if (Math.random() < 0.2) sfxSplash();
    }
  } else {
    const road = onRoad(v.x, v.y);
    const topSpeed = road ? 356 : 196;
    if (hasInput) {
      const want = Math.atan2(input.y, input.x);
      v.heading = angleLerp(v.heading, want, 1 - Math.exp(-3.4 * dt));
    }
    const thrust = hasInput ? topSpeed : 0;
    const grip = road ? 2.6 : 1.7;
    v.vx = lerp(v.vx, Math.cos(v.heading) * thrust, 1 - Math.exp(-grip * dt));
    v.vy = lerp(v.vy, Math.sin(v.heading) * thrust, 1 - Math.exp(-grip * dt));
    const nx = v.x + v.vx * dt, ny = v.y + v.vy * dt;
    if (isWalkable(nx, v.y)) v.x = nx; else v.vx *= 0.3;
    if (isWalkable(v.x, ny)) v.y = ny; else v.vy *= 0.3;
    pushOutOfSolids(v, 30);
    const speed = Math.hypot(v.vx, v.vy);
    G.stats.driven += speed * dt;
    v.wheel += speed * dt * 0.06;
    v.rattleT -= dt;
    if (speed > 60 && v.rattleT <= 0) { sfxRattle(); v.rattleT = road ? 0.34 : 0.2; }
    if (speed > 90 && !road && Math.random() < 0.4) {
      G.particles.push({ kind: 'dust', x: v.x, y: v.y + 8, vx: -v.vx * 0.15, vy: -14, t: 0, life: 0.8, size: 7 });
    }
  }
  // The rider travels with the vehicle.
  p.x = v.x; p.y = v.y; p.vx = v.vx; p.vy = v.vy;
  p.facing = v.heading;
  p.moving = Math.hypot(v.vx, v.vy) > 20;
  p.stamina = Math.min(p.staminaMax, p.stamina + 14 * dt); // resting while riding
}

// ---------------------------------------------------------------------------
// Painters
// ---------------------------------------------------------------------------
export function drawBoat(ctx, boat, time, glow, occupied) {
  ctx.save();
  ctx.translate(boat.x, boat.y);
  const bob = Math.sin(time * 1.7 + boat.x * 0.01) * 2.2;
  ctx.fillStyle = 'rgba(10,50,66,0.35)';
  ctx.beginPath(); ctx.ellipse(4, 10 + bob * 0.3, 46, 15, boat.heading, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(boat.heading);
  ctx.translate(0, bob * 0.4);
  // Hull: a crescent of warm timber with a painted stripe.
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath();
  ctx.moveTo(-42, 0);
  ctx.quadraticCurveTo(-30, -19, 8, -18);
  ctx.quadraticCurveTo(38, -15, 48, 0);
  ctx.quadraticCurveTo(38, 15, 8, 18);
  ctx.quadraticCurveTo(-30, 19, -42, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a87344';
  ctx.beginPath();
  ctx.moveTo(-36, 0);
  ctx.quadraticCurveTo(-24, -13, 8, -12.5);
  ctx.quadraticCurveTo(32, -10, 40, 0);
  ctx.quadraticCurveTo(32, 10, 8, 12.5);
  ctx.quadraticCurveTo(-24, 13, -36, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.roofTeal; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-40, -4); ctx.quadraticCurveTo(0, -19, 46, -2); ctx.stroke();
  // Benches, crates and a coiled rope.
  ctx.fillStyle = '#7a4e2c';
  ctx.fillRect(-26, -12, 8, 24); ctx.fillRect(14, -12, 8, 24);
  ctx.fillStyle = '#c9a45c'; ctx.fillRect(-14, 2, 13, 12);
  ctx.strokeStyle = '#d9c9a0'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(28, 6, 6, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(28, 6, 3, 0, Math.PI * 2); ctx.stroke();
  // Mast and sail: belly grows with sail amount, pennant streams astern.
  ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(2, -64); ctx.stroke();
  const belly = 6 + boat.sail * 26;
  ctx.fillStyle = '#f6ead0';
  ctx.beginPath();
  ctx.moveTo(4, -62);
  ctx.quadraticCurveTo(4 + belly, -34, 4, -8);
  ctx.quadraticCurveTo(-16, -30, 4, -62);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(181,82,60,0.85)';
  ctx.beginPath();
  ctx.moveTo(4, -62);
  ctx.quadraticCurveTo(4 + belly * 0.8, -44, 4, -30);
  ctx.quadraticCurveTo(-8, -44, 4, -62);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.scarf;
  const flap = Math.sin(time * 9) * 3;
  ctx.beginPath();
  ctx.moveTo(2, -64); ctx.lineTo(-20, -60 + flap); ctx.lineTo(2, -55);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  if (occupied) {
    drawCharacter(ctx, boat.x - Math.cos(boat.heading) * 16, boat.y - Math.sin(boat.heading) * 16 + 6,
      G.player, boat.heading, 0, false, glow, true);
  }
}

export function drawCart(ctx, cart, time, glow, occupied) {
  ctx.save();
  ctx.translate(cart.x, cart.y);
  ctx.fillStyle = 'rgba(30,45,30,0.3)';
  ctx.beginPath(); ctx.ellipse(6, 12, 58, 16, cart.heading, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(cart.heading);
  const bounce = Math.hypot(cart.vx, cart.vy) > 30 ? Math.sin(time * 13) * 1.6 : 0;
  ctx.translate(0, bounce);
  // Pony: round body, mane, tail, trotting legs.
  const trot = Math.sin(cart.wheel * 2.2) * 6;
  ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  [[34, -8, trot], [34, 8, -trot], [58, -8, -trot], [58, 8, trot]].forEach(([lx, ly, sw]) => {
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + sw, ly + 16); ctx.stroke();
  });
  ctx.fillStyle = '#96683f';
  ctx.beginPath(); ctx.ellipse(46, 0, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(72, -3, 13, 9, 0.5, 0, Math.PI * 2); ctx.fill();   // head
  ctx.fillStyle = '#5a3d22';
  ctx.beginPath(); ctx.ellipse(60, -11, 15, 6, 0.45, 0, Math.PI * 2); ctx.fill(); // mane
  ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(24, 0);
  ctx.quadraticCurveTo(12, 4 + Math.sin(time * 5) * 3, 10, 15); ctx.stroke();   // tail
  ctx.fillStyle = '#20303c';
  ctx.beginPath(); ctx.arc(76, -6, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.roofTeal;                                               // saddle blanket
  ctx.fillRect(36, -13, 20, 26);
  // Shafts and the cart bed with crates and a lantern pole.
  ctx.strokeStyle = PALETTE.timber; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(28, -11); ctx.lineTo(-6, -15); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(28, 11); ctx.lineTo(-6, 15); ctx.stroke();
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(-46, -24, 44, 48);
  ctx.fillStyle = '#a87344';
  for (let i = 0; i < 4; i++) ctx.fillRect(-46, -24 + i * 12, 44, 8);
  ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 3;
  ctx.strokeRect(-46, -24, 44, 48);
  ctx.fillStyle = '#c9a45c'; ctx.fillRect(-40, -18, 16, 16);
  ctx.fillStyle = '#b5523c'; ctx.fillRect(-40, 2, 16, 16);
  ctx.fillStyle = '#7d9b57';
  ctx.beginPath(); ctx.arc(-14, 0, 11, 0, Math.PI * 2); ctx.fill();              // hay bale
  ctx.strokeStyle = '#5d7a3e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-14, 0, 6, 0, Math.PI * 2); ctx.stroke();
  // Big spoked wheels.
  for (const side of [-27, 27]) {
    ctx.save(); ctx.translate(-24, side);
    ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 6; i++) {
      const a = cart.wheel + i * Math.PI / 3;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.stroke();
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  if (occupied) {
    drawCharacter(ctx, cart.x - Math.cos(cart.heading) * 4, cart.y - Math.sin(cart.heading) * 4 - 4,
      G.player, cart.heading, 0, false, glow, true);
  }
}

export function drawVehicle(ctx, vehicle, time, glow) {
  const occupied = G.vehicle === vehicle;
  if (vehicle.kind === 'boat') drawBoat(ctx, vehicle, time, glow, occupied);
  else drawCart(ctx, vehicle, time, glow, occupied);
}
