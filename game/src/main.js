// main.js — Saltmere's conductor: canvas setup, the game loop, camera with
// lookahead, day/night and weather, landmark discovery, interactions, mode
// transitions (title / play / map / dialogue / pause / help / ending), and
// the y-sorted world renderer that layers terrain, scatter, buildings,
// people and vehicles into one living island.

import {
  G, VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_LENGTH, PALETTE,
  clamp, lerp, dist, showBanner, showToast, mulberry32,
} from './config.js';
import { LANDMARKS } from './world-data.js';
import {
  buildRoadGrid, buildGround, buildScatter, drawGround, drawScatterItem,
  SCATTER, landValue, elevation,
} from './terrain.js';
import {
  installInput, mouse, endFrame, wasPressed, interactPressed,
  mapPressed, pausePressed, helpPressed, moveVector,
} from './input.js';
import { startAudio, updateAmbience, setMuted, sfxDiscovery, sfxTalk } from './audio.js';
import { createPlayer, updatePlayer, drawPlayer } from './player.js';
import {
  createVehicles, updateVehicle, drawVehicle, nearestVehicle,
  enterVehicle, exitVehicle, allVehicles,
} from './vehicles.js';
import { registerLandmarkSolids, drawLandmark, houseDrawItems } from './landmarks.js';
import { createNPCs, updateNPCs, drawNPC, nearestNPC, npcById, roundRect } from './npcs.js';
import {
  createQuestProps, updateQuests, drawQuestProps, talkTo, tryLightBeacon,
  nearLightTarget, npcHasQuest, objectiveText,
} from './quests.js';
import { drawFullMap } from './map-screen.js';
import {
  drawHUD, drawDialogue, drawTitleScreen, drawPauseScreen, drawHelpScreen,
  drawEndingScreen, daylightAmount, TITLE_BUTTONS, PAUSE_BUTTONS, ENDING_BUTTONS,
} from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let scale = 1, offsetX = 0, offsetY = 0;

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  offsetX = (canvas.width - VIEW_W * scale) / 2;
  offsetY = (canvas.height - VIEW_H * scale) / 2;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
installInput(canvas, (clientX, clientY) => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  return {
    x: (clientX * dpr - offsetX) / scale,
    y: (clientY * dpr - offsetY) / scale,
  };
});

// ---------------------------------------------------------------------------
// Run setup
// ---------------------------------------------------------------------------
function resetRun() {
  G.mode = 'title';
  G.time = 0;
  G.dayPhase = 0.34;                 // a bright Saltmere morning
  G.player = createPlayer(1520, 3060);
  G.vehicle = null;
  G.discovered = new Set(['brinehaven']);
  G.journal = ['Brinehaven Village — home.'];
  G.beaconsLit = new Set();
  G.questIndex = 0;
  G.questStep = 0;
  G.questCount = 0;
  G.questChainDone = false;
  G.coins = 12;
  G.shellsFound = 0;
  G.banner = null; G.toast = null; G.dialogue = null;
  G.particles = [];
  G.weather = { kind: 'clear', t: 55, rain: 0 };
  G.stats = { steps: 0, sailed: 0, driven: 0, discoveries: 1 };
  G.endingT = 0;
  createVehicles();
  createNPCs();
  createQuestProps();
  G.camera.x = G.player.x; G.camera.y = G.player.y;
  seedBirds();
  announce('Saltmere. Press Enter or click Begin the Journey.');
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function startJourney() {
  startAudio();
  G.mode = 'play';
  showBanner('Saltmere', 'Light every beacon before the festival of lanterns');
  setTimeout(() => showToast(objectiveText()), 2400);
  announce('Journey begun. ' + objectiveText());
}

// ---------------------------------------------------------------------------
// Ambient life: birds, drifting cloud shadows, fireflies, rain, particles
// ---------------------------------------------------------------------------
function seedBirds() {
  const rng = mulberry32(2026);
  G.birds = Array.from({ length: 16 }, () => ({
    x: rng() * WORLD_W, y: rng() * WORLD_H,
    heading: rng() * Math.PI * 2, speed: 42 + rng() * 36, phase: rng() * 9,
  }));
}
function updateBirds(dt) {
  for (const bird of G.birds) {
    bird.x += Math.cos(bird.heading) * bird.speed * dt;
    bird.y += Math.sin(bird.heading) * bird.speed * dt;
    bird.heading += Math.sin(G.time * 0.24 + bird.phase) * 0.12 * dt;
    if (bird.x < -80) bird.x = WORLD_W + 80;
    if (bird.x > WORLD_W + 80) bird.x = -80;
    if (bird.y < -80) bird.y = WORLD_H + 80;
    if (bird.y > WORLD_H + 80) bird.y = -80;
  }
}
function drawBirds(ctx2, camX, camY) {
  ctx2.save();
  ctx2.strokeStyle = 'rgba(32,48,60,0.75)';
  ctx2.lineWidth = 2.4; ctx2.lineCap = 'round';
  for (const bird of G.birds) {
    const x = bird.x - camX, y = bird.y - camY;
    if (x < -40 || y < -40 || x > VIEW_W + 40 || y > VIEW_H + 40) continue;
    const flap = Math.sin(G.time * 9 + bird.phase) * 6;
    ctx2.beginPath();
    ctx2.moveTo(x - 11, y - flap);
    ctx2.quadraticCurveTo(x - 4, y + 3, x, y);
    ctx2.quadraticCurveTo(x + 4, y + 3, x + 11, y - flap);
    ctx2.stroke();
  }
  ctx2.restore();
}

const CLOUDS = Array.from({ length: 9 }, (_, i) => ({
  x: (i * 613) % WORLD_W, y: (i * 389) % WORLD_H, r: 300 + (i % 4) * 130, speed: 11 + i * 1.7,
}));
function drawCloudShadows(ctx2, camX, camY, dt) {
  ctx2.save();
  for (const cloud of CLOUDS) {
    cloud.x += cloud.speed * dt;
    if (cloud.x - cloud.r > WORLD_W) cloud.x = -cloud.r;
    const x = cloud.x - camX, y = cloud.y - camY;
    if (x < -cloud.r || y < -cloud.r || x > VIEW_W + cloud.r || y > VIEW_H + cloud.r) continue;
    const grad = ctx2.createRadialGradient(x, y, cloud.r * 0.2, x, y, cloud.r);
    grad.addColorStop(0, 'rgba(30,50,60,0.08)');
    grad.addColorStop(1, 'rgba(30,50,60,0)');
    ctx2.fillStyle = grad;
    ctx2.beginPath();
    ctx2.ellipse(x, y, cloud.r, cloud.r * 0.55, 0, 0, Math.PI * 2);
    ctx2.fill();
  }
  ctx2.restore();
}

function updateWeather(dt) {
  const w = G.weather;
  w.t -= dt;
  if (w.t <= 0) {
    const roll = Math.random();
    w.kind = roll < 0.58 ? 'clear' : roll < 0.84 ? 'cloudy' : 'rain';
    w.t = 45 + Math.random() * 55;
    if (w.kind === 'rain') showToast('A shower rolls in off the sea…');
  }
  const target = w.kind === 'rain' ? 1 : 0;
  w.rain = lerp(w.rain, target, 1 - Math.exp(-0.5 * dt));
  if (w.rain > 0.05 && Math.random() < w.rain * 0.9) {
    G.particles.push({
      kind: 'rain',
      x: G.camera.x + (Math.random() - 0.5) * VIEW_W * 1.15,
      y: G.camera.y - VIEW_H / 2 - 30,
      vx: -130, vy: 760, t: 0, life: 1.05, size: 1,
    });
  }
}

function spawnAmbientParticles(dt, glow) {
  // Fireflies gather in the forest and marsh at dusk.
  if (glow > 0.45 && Math.random() < dt * 7) {
    const spots = [{ x: 1000, y: 1750 }, { x: 3620, y: 1920 }, { x: 1520, y: 3020 }];
    const spot = spots[Math.floor(Math.random() * spots.length)];
    const x = spot.x + (Math.random() - 0.5) * 700;
    const y = spot.y + (Math.random() - 0.5) * 500;
    if (dist(x, y, G.player.x, G.player.y) < 900) {
      G.particles.push({
        kind: 'firefly', x, y,
        vx: (Math.random() - 0.5) * 26, vy: (Math.random() - 0.5) * 18,
        t: 0, life: 3.4, size: 2.6, phase: Math.random() * 9,
      });
    }
  }
  // Drifting petals and leaves on the breeze by day.
  if (glow < 0.5 && Math.random() < dt * 2.4) {
    G.particles.push({
      kind: 'petal',
      x: G.camera.x + (Math.random() - 0.5) * VIEW_W,
      y: G.camera.y + (Math.random() - 0.5) * VIEW_H,
      vx: 34 + Math.random() * 30, vy: 12 + Math.random() * 16,
      t: 0, life: 4.2, size: 3.4, phase: Math.random() * 9,
    });
  }
}

function updateParticles(dt) {
  for (const p of G.particles) {
    p.t += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'firefly') {
      p.x += Math.sin(G.time * 2.2 + p.phase) * 22 * dt;
      p.y += Math.cos(G.time * 1.8 + p.phase) * 16 * dt;
    }
    if (p.kind === 'petal') p.x += Math.sin(G.time * 2.6 + p.phase) * 26 * dt;
  }
  G.particles = G.particles.filter((p) => p.t < p.life);
}

function drawParticles(ctx2, camX, camY) {
  ctx2.save();
  for (const p of G.particles) {
    const x = p.x - camX, y = p.y - camY;
    if (x < -60 || y < -60 || x > VIEW_W + 60 || y > VIEW_H + 60) continue;
    const fade = 1 - p.t / p.life;
    if (p.kind === 'wake') {
      ctx2.strokeStyle = `rgba(223,246,242,${0.5 * fade})`;
      ctx2.lineWidth = 2.6;
      ctx2.beginPath();
      ctx2.ellipse(x, y, p.size * (1 + p.t * 1.6), p.size * 0.42 * (1 + p.t * 1.6), 0, 0, Math.PI * 2);
      ctx2.stroke();
    } else if (p.kind === 'dust') {
      ctx2.fillStyle = `rgba(203,178,127,${0.4 * fade})`;
      ctx2.beginPath(); ctx2.arc(x, y, p.size * (1 + p.t), 0, Math.PI * 2); ctx2.fill();
    } else if (p.kind === 'sparkle') {
      ctx2.fillStyle = `rgba(255,217,138,${0.95 * fade})`;
      ctx2.save(); ctx2.translate(x, y); ctx2.rotate(G.time * 5);
      ctx2.fillRect(-p.size, -1.6, p.size * 2, 3.2);
      ctx2.fillRect(-1.6, -p.size, 3.2, p.size * 2);
      ctx2.restore();
    } else if (p.kind === 'firefly') {
      const pulse = 0.45 + Math.sin(G.time * 3.4 + p.phase) * 0.4;
      const grad = ctx2.createRadialGradient(x, y, 0.5, x, y, 15);
      grad.addColorStop(0, `rgba(255,240,160,${pulse * fade})`);
      grad.addColorStop(1, 'rgba(255,240,160,0)');
      ctx2.fillStyle = grad;
      ctx2.beginPath(); ctx2.arc(x, y, 15, 0, Math.PI * 2); ctx2.fill();
      ctx2.fillStyle = `rgba(255,248,200,${fade})`;
      ctx2.beginPath(); ctx2.arc(x, y, 2.2, 0, Math.PI * 2); ctx2.fill();
    } else if (p.kind === 'petal') {
      ctx2.fillStyle = `rgba(246,220,230,${0.85 * fade})`;
      ctx2.save(); ctx2.translate(x, y); ctx2.rotate(G.time * 2.4 + p.phase);
      ctx2.beginPath(); ctx2.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2); ctx2.fill();
      ctx2.restore();
    } else if (p.kind === 'rain') {
      ctx2.strokeStyle = `rgba(190,220,235,${0.55 * fade})`;
      ctx2.lineWidth = 1.7; ctx2.lineCap = 'round';
      ctx2.beginPath(); ctx2.moveTo(x, y); ctx2.lineTo(x + 7, y + 26); ctx2.stroke();
    }
  }
  ctx2.restore();
}

// ---------------------------------------------------------------------------
// Discovery: reaching a landmark names it on the map and in the journal.
// ---------------------------------------------------------------------------
function checkDiscovery() {
  for (const lm of LANDMARKS) {
    if (G.discovered.has(lm.id)) continue;
    if (dist(G.player.x, G.player.y, lm.x, lm.y) < lm.r) {
      G.discovered.add(lm.id);
      G.stats.discoveries++;
      G.journal.push(`${lm.name} — ${lm.blurb}`);
      showBanner(lm.name, lm.blurb);
      sfxDiscovery();
      announce(`Discovered ${lm.name}. ${lm.blurb}`);
      for (let i = 0; i < 14; i++) {
        G.particles.push({
          kind: 'sparkle',
          x: G.player.x + (Math.random() - 0.5) * 150,
          y: G.player.y - 30 - Math.random() * 90,
          vx: 0, vy: -30 - Math.random() * 30, t: 0, life: 1.2, size: 4 + Math.random() * 3,
        });
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Interactions and mode transitions
// ---------------------------------------------------------------------------
function currentPrompt() {
  if (G.mode !== 'play') return null;
  if (G.vehicle) return `Step off the ${G.vehicle.name}`;
  if (nearLightTarget()) return 'Light the beacon';
  const npc = nearestNPC(G.player.x, G.player.y);
  if (npc) return `Talk to ${npc.name}`;
  const vehicle = nearestVehicle(G.player.x, G.player.y);
  if (vehicle) return vehicle.kind === 'boat' ? `Board the ${vehicle.name}` : `Drive ${vehicle.name}`;
  return null;
}

function handleInteract() {
  if (G.vehicle) { exitVehicle(); return; }
  if (tryLightBeacon()) return;
  const npc = nearestNPC(G.player.x, G.player.y);
  if (npc) {
    startAudio();
    sfxTalk();
    G.dialogue = talkTo(npc);
    G.mode = 'dialogue';
    return;
  }
  const vehicle = nearestVehicle(G.player.x, G.player.y);
  if (vehicle) enterVehicle(vehicle);
}

function advanceDialogue() {
  const dlg = G.dialogue;
  if (!dlg) return;
  sfxTalk();
  dlg.index++;
  if (dlg.index >= dlg.lines.length) {
    const onDone = dlg.onDone;
    G.dialogue = null;
    G.mode = 'play';
    if (onDone) onDone();
    announce(objectiveText());
  }
}

function buttonClicked(buttons) {
  if (!mouse.clicked) return null;
  for (const b of buttons) {
    if (mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h) return b.id;
  }
  return null;
}

let helpReturnMode = 'play';
function updateModes() {
  if (wasPressed('KeyN')) {
    setMuted(!G.muted);
    showToast(G.muted ? 'Ambience muted' : 'Ambience on');
  }
  if (G.mode === 'title') {
    const clicked = buttonClicked(TITLE_BUTTONS);
    if (clicked === 'start' || wasPressed('Enter') || wasPressed('Space')) startJourney();
    else if (clicked === 'help' || helpPressed()) { helpReturnMode = 'title'; G.mode = 'help'; }
  } else if (G.mode === 'play') {
    if (mapPressed()) G.mode = 'map';
    else if (pausePressed()) G.mode = 'pause';
    else if (helpPressed()) { helpReturnMode = 'play'; G.mode = 'help'; }
    else if (interactPressed()) handleInteract();
  } else if (G.mode === 'dialogue') {
    if (interactPressed()) advanceDialogue();
  } else if (G.mode === 'map') {
    if (mapPressed() || pausePressed()) G.mode = 'play';
  } else if (G.mode === 'pause') {
    const clicked = buttonClicked(PAUSE_BUTTONS);
    if (clicked === 'resume' || pausePressed()) G.mode = 'play';
    else if (clicked === 'help') { helpReturnMode = 'pause'; G.mode = 'help'; }
    else if (clicked === 'restart') { resetRun(); startJourney(); }
  } else if (G.mode === 'help') {
    if (helpPressed() || pausePressed() || mouse.clicked) G.mode = helpReturnMode;
  } else if (G.mode === 'ending') {
    const clicked = buttonClicked(ENDING_BUTTONS);
    if (clicked === 'wander' || wasPressed('Enter')) {
      G.mode = 'play';
      showToast('The coast is yours, keeper. Wander free.');
    } else if (clicked === 'restart' || wasPressed('KeyR')) {
      resetRun(); startJourney();
    }
  }
}

// ---------------------------------------------------------------------------
// Camera: follows with velocity + mouse lookahead so landmarks pull forward.
// ---------------------------------------------------------------------------
function updateCamera(dt) {
  let targetX, targetY;
  if (G.mode === 'title') {
    // A slow pan across Brinehaven toward the lighthouse for the title.
    const t = (Math.sin(G.time * 0.07) + 1) / 2;
    targetX = lerp(980, 1560, t);
    targetY = lerp(2960, 3020, t);
  } else if (G.mode === 'ending') {
    targetX = G.player.x; targetY = G.player.y - 40;
  } else {
    const p = G.player;
    const lookX = clamp(p.vx * 0.42, -150, 150) + (mouse.x - VIEW_W / 2) * 0.10;
    const lookY = clamp(p.vy * 0.42, -105, 105) + (mouse.y - VIEW_H / 2) * 0.10;
    targetX = p.x + lookX;
    targetY = p.y + lookY;
  }
  const ease = 1 - Math.exp(-3.4 * dt);
  G.camera.x = lerp(G.camera.x, targetX, G.mode === 'title' ? 1 : ease);
  G.camera.y = lerp(G.camera.y, targetY, G.mode === 'title' ? 1 : ease);
  G.camera.x = clamp(G.camera.x, VIEW_W / 2 - 120, WORLD_W - VIEW_W / 2 + 120);
  G.camera.y = clamp(G.camera.y, VIEW_H / 2 - 90, WORLD_H - VIEW_H / 2 + 90);
}

// ---------------------------------------------------------------------------
// World rendering with y-sorted depth
// ---------------------------------------------------------------------------
function drawWorld(dt) {
  const glow = 1 - daylightAmount();
  const camX = G.camera.x - VIEW_W / 2, camY = G.camera.y - VIEW_H / 2;
  ctx.fillStyle = PALETTE.deepWater;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawGround(ctx, camX, camY, VIEW_W, VIEW_H);
  drawCloudShadows(ctx, camX, camY, G.frozen ? 0 : dt);

  ctx.save();
  ctx.translate(-camX, -camY);
  drawQuestProps(ctx, G.time);

  const drawables = [];
  for (const item of SCATTER) {
    if (item.x < camX - 90 || item.x > camX + VIEW_W + 90 ||
        item.y < camY - 140 || item.y > camY + VIEW_H + 90) continue;
    drawables.push({ y: item.y, draw: () => drawScatterItem(ctx, item, G.time, 0.7 + G.weather.rain) });
  }
  for (const lm of LANDMARKS) {
    if (lm.x < camX - 520 || lm.x > camX + VIEW_W + 520 ||
        lm.y < camY - 560 || lm.y > camY + VIEW_H + 300) continue;
    drawables.push({ y: lm.y, draw: () => drawLandmark(ctx, lm, G.time, glow) });
  }
  for (const house of houseDrawItems()) {
    drawables.push({ y: house.y, draw: () => house.draw(ctx, G.time, glow) });
  }
  for (const vehicle of allVehicles()) {
    drawables.push({ y: vehicle.y + 6, draw: () => drawVehicle(ctx, vehicle, G.time, glow) });
  }
  for (const npc of G.npcs) {
    drawables.push({ y: npc.y, draw: () => drawNPC(ctx, npc, G.time, glow, npcHasQuest(npc)) });
  }
  if (!G.vehicle) {
    drawables.push({ y: G.player.y, draw: () => drawPlayer(ctx, glow) });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  drawLandmarkNamePlates(camX, camY);
  ctx.restore();

  drawParticles(ctx, camX, camY);
  drawBirds(ctx, camX, camY);
  drawDayNightTint(glow);
  drawVignette();
}

function drawLandmarkNamePlates(camX, camY) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const lm of LANDMARKS) {
    const d = dist(G.player.x, G.player.y, lm.x, lm.y);
    if (d > 680 || d < 60) continue;
    if (lm.x < camX - 60 || lm.x > camX + VIEW_W + 60 ||
        lm.y < camY - 60 || lm.y > camY + VIEW_H + 60) continue;
    const known = G.discovered.has(lm.id);
    const label = known ? lm.name : '✦  ?  ✦';
    ctx.font = '600 16px Georgia, serif';
    const w = ctx.measureText(label).width + 28;
    const alpha = clamp(1 - (d - 420) / 260, 0, 1) * 0.92;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(24,38,48,0.66)';
    roundRect(ctx, lm.x - w / 2, lm.y - 196, w, 30, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.55)'; ctx.lineWidth = 1.6;
    roundRect(ctx, lm.x - w / 2, lm.y - 196, w, 30, 9);
    ctx.stroke();
    ctx.fillStyle = '#fbf3dd';
    ctx.fillText(label, lm.x, lm.y - 180);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawDayNightTint(glow) {
  if (glow <= 0.02 && G.weather.rain < 0.05) return;
  // Dusk is amber, deep night is indigo; rain greys everything a little.
  const phase = G.dayPhase;
  const duskiness = clamp(1 - Math.abs(phase - 0.75) / 0.09, 0, 1) +
    clamp(1 - Math.abs(phase - 0.25) / 0.09, 0, 1);
  ctx.save();
  if (duskiness > 0.02) {
    ctx.fillStyle = `rgba(232,120,64,${0.16 * clamp(duskiness, 0, 1)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  ctx.fillStyle = `rgba(16,24,64,${glow * 0.40})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (G.weather.rain > 0.03) {
    ctx.fillStyle = `rgba(70,90,105,${G.weather.rain * 0.16})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // Stars come out at night.
  if (glow > 0.55) {
    const rng = mulberry32(99);
    ctx.fillStyle = '#f4f7ff';
    for (let i = 0; i < 130; i++) {
      const x = rng() * VIEW_W, y = rng() * VIEW_H * 0.72;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(G.time * 1.4 + i * 1.7));
      ctx.globalAlpha = (glow - 0.55) * 1.9 * twinkle;
      ctx.beginPath(); ctx.arc(x, y, rng() * 1.5 + 0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawVignette() {
  const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.52, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.98);
  grad.addColorStop(0, 'rgba(10,24,36,0)');
  grad.addColorStop(1, 'rgba(10,24,36,0.30)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min((now - lastTimestamp) / 1000, 0.05);
  lastTimestamp = now;
  if (G.frozen) dt = 0;

  updateModes();
  if (dt > 0) {
    const playing = G.mode === 'play';
    const ambient = playing || G.mode === 'title' || G.mode === 'dialogue' || G.mode === 'ending';
    if (ambient) {
      G.time += dt;
      G.dayPhase = (G.dayPhase + dt / DAY_LENGTH) % 1;
      updateBirds(dt);
      updateWeather(dt);
      spawnAmbientParticles(dt, 1 - daylightAmount());
      updateParticles(dt);
      updateNPCs(dt);
    }
    if (playing) {
      if (G.vehicle) updateVehicle(dt);
      else updatePlayer(dt);
      updateQuests(dt);
      checkDiscovery();
      if (G.questChainDone && G.mode === 'play') {
        G.questChainDone = false;
        G.mode = 'ending';
        G.dayPhase = 0.79;   // festival dusk
        announce('The coast is lit. The festival of lanterns begins.');
      }
    }
    if (G.banner) { G.banner.t += dt; if (G.banner.t > 4.8) G.banner = null; }
    if (G.toast) { G.toast.t += dt; if (G.toast.t > 3.8) G.toast = null; }
    updateCamera(dt);
    const shore = clamp(1 - Math.abs(landValue(G.player.x, G.player.y)) * 3.2, 0, 1);
    const wind = clamp(elevation(G.player.x, G.player.y) * 0.8 + G.weather.rain * 0.7, 0, 1);
    updateAmbience(dt, shore, wind);
  }

  // Render
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d2233';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  drawWorld(dt);
  if (G.mode === 'title') drawTitleScreen(ctx, G.time, mouse);
  else if (G.mode === 'help') drawHelpScreen(ctx);
  else if (G.mode === 'pause') { drawHUD(ctx, G.time, null); drawPauseScreen(ctx, mouse); }
  else if (G.mode === 'map') drawFullMap(ctx, G.time);
  else if (G.mode === 'ending') drawEndingScreen(ctx, G.time, mouse);
  else {
    drawHUD(ctx, G.time, currentPrompt());
    if (G.mode === 'dialogue') drawDialogue(ctx, G.time);
  }
  endFrame();
}

// ---------------------------------------------------------------------------
// Deterministic screenshot staging (?shot=cover|map|boat|quest&freeze=1):
// places the player, quest and clock so each capture shows a real moment of
// the game exactly as a player would meet it.
// ---------------------------------------------------------------------------
function stageScreenshot(name) {
  G.frozen = true;
  G.time = 14.6;
  if (name === 'cover') {
    G.mode = 'play';
    G.dayPhase = 0.63;                       // golden afternoon
    G.questIndex = 0; G.questStep = 1;       // delivering the parcel
    G.discovered = new Set(['brinehaven', 'windmill', 'cartwright']);
    G.player.x = 1960; G.player.y = 2720;    // on the Sunwheat Road
    G.player.facing = -0.35;
    G.player.moving = true; G.player.walkPhase = 2.2;
    G.player.vx = 120; G.player.vy = -84;
    G.camera.x = 2100; G.camera.y = 2500;    // windmill ahead, fields around
    const cart = G.carts[0];
    cart.x = 1900; cart.y = 2760; cart.heading = -0.7;
    G.coins = 32; G.shellsFound = 4;
  } else if (name === 'map') {
    G.mode = 'map';
    G.dayPhase = 0.42;
    G.questIndex = 4; G.questStep = 1;       // sail to Beacon Isle
    G.discovered = new Set(['brinehaven', 'gullwatch', 'windmill', 'cartwright',
      'emberpine', 'ruins', 'marsh', 'harbor', 'lake']);
    G.beaconsLit = new Set(['gullwatch']);
    G.player.x = 3960; G.player.y = 2920;
    G.player.facing = -0.6;
    G.camera.x = G.player.x; G.camera.y = G.player.y;
    G.shellsFound = 11; G.coins = 148;
  } else if (name === 'boat') {
    G.mode = 'play';
    G.dayPhase = 0.70;                       // late gold light on the water
    G.questIndex = 4; G.questStep = 1;
    G.discovered = new Set(['brinehaven', 'gullwatch', 'windmill', 'harbor', 'marsh', 'ruins']);
    G.beaconsLit = new Set(['gullwatch']);
    const boat = G.boats[1];
    boat.x = 4330; boat.y = 1780; boat.heading = -1.21; boat.sail = 1;
    boat.vx = 230; boat.vy = -300;
    G.vehicle = boat;
    G.player.x = boat.x; G.player.y = boat.y; G.player.facing = boat.heading;
    G.camera.x = 4390; G.camera.y = 1620;    // Beacon Isle ahead, coast astern
    for (let i = 1; i <= 16; i++) {
      G.particles.push({
        kind: 'wake',
        x: boat.x - Math.cos(boat.heading) * (36 + i * 21),
        y: boat.y - Math.sin(boat.heading) * (36 + i * 21),
        vx: 0, vy: 0, t: i * 0.085, life: 1.6, size: 11 + i * 0.5,
      });
    }
    G.shellsFound = 11; G.coins = 148;
  } else if (name === 'quest') {
    G.mode = 'dialogue';
    G.dayPhase = 0.38;
    G.questIndex = 0; G.questStep = 0;
    G.player.x = 1548; G.player.y = 3018;
    G.player.facing = -1.35;
    const maren = npcById('maren');
    maren.x = 1562; maren.y = 2952; maren.facing = 1.45;
    G.camera.x = 1530; G.camera.y = 2990;
    G.dialogue = talkTo(maren);
    G.dialogue.index = 2;                    // the heart of the briefing
    G.shellsFound = 2;
  } else if (name === 'title') {
    G.mode = 'title';
    G.dayPhase = 0.66;
    G.camera.x = 1280; G.camera.y = 2990;
  }
}

// Boot: paint the island once, then run.
buildRoadGrid();
buildGround();
buildScatter();
registerLandmarkSolids();
resetRun();
const params = new URLSearchParams(window.location.search);
if (params.get('shot')) stageScreenshot(params.get('shot'));
requestAnimationFrame(frame);

// A small handle for automated play-testing in a headless browser.
window.__saltmere = {
  G, startJourney, resetRun, moveVector,
  snapshot() {
    return {
      mode: G.mode,
      player: { x: Math.round(G.player.x), y: Math.round(G.player.y), stamina: Math.round(G.player.stamina) },
      vehicle: G.vehicle ? G.vehicle.kind : null,
      quest: { index: G.questIndex, step: G.questStep, objective: objectiveText() },
      discovered: [...G.discovered],
      beaconsLit: [...(G.beaconsLit || [])],
      coins: G.coins, shells: G.shellsFound,
      dialogue: G.dialogue ? G.dialogue.lines[G.dialogue.index].text : null,
    };
  },
};
