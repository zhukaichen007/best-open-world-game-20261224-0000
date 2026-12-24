// hud.js — everything drawn over the world: quest tracker, stamina, coins,
// clock, interact prompts, discovery banners, dialogue boxes, and the title,
// pause, help and festival-ending screens.

import { G, PALETTE, VIEW_W, VIEW_H, clamp, dist } from './config.js';
import { currentQuest, objectiveText, objectiveTarget } from './quests.js';
import { drawMinimap, drawCompassStrip } from './map-screen.js';
import { roundRect } from './npcs.js';
import { LANDMARKS } from './world-data.js';

export function clockLabel() {
  const hours = G.dayPhase * 24;
  const h = Math.floor(hours), m = Math.floor((hours - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
export function daylightAmount() {
  return clamp(Math.sin((G.dayPhase - 0.25) * Math.PI * 2) * 1.9 + 0.18, 0, 1);
}

function panel(ctx, x, y, w, h, alpha = 0.68) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.fillStyle = `rgba(24,38,48,${alpha})`;
  roundRect(ctx, x, y, w, h, 11); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(246,234,208,0.34)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 11); ctx.stroke();
}

export function drawHUD(ctx, time, prompt) {
  drawQuestTracker(ctx);
  drawCompassStrip(ctx, time);
  drawMinimap(ctx, VIEW_W - 104, 118, 82, time);
  drawStatusCluster(ctx, time);
  if (prompt) drawPrompt(ctx, prompt);
  drawObjectiveEdgeArrow(ctx, time);
  drawBanner(ctx);
  drawToast(ctx);
  drawControlsHint(ctx);
}

function drawQuestTracker(ctx) {
  const quest = currentQuest();
  const x = 18, y = 16, w = 352;
  ctx.font = '600 16.5px Georgia, serif';
  const objective = objectiveText();
  const lines = wrapText(ctx, objective, w - 34);
  const h = 44 + lines.length * 21;
  panel(ctx, x, y, w, h);
  // Gold diamond bullet + quest title
  ctx.save();
  ctx.translate(x + 21, y + 21); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();
  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 17.5px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(quest ? quest.title : 'Free Wanderer', x + 38, y + 21);
  ctx.fillStyle = 'rgba(246,234,208,0.92)';
  ctx.font = '16px Georgia, serif';
  lines.forEach((line, i) => ctx.fillText(line, x + 20, y + 50 + i * 21));
}

function drawStatusCluster(ctx, time) {
  const x = 18, y = VIEW_H - 96, w = 286, h = 78;
  panel(ctx, x, y, w, h);
  const p = G.player;
  // Stamina bar (also the sprint meter)
  ctx.fillStyle = '#f6ead0';
  ctx.font = '600 13.5px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA', x + 16, y + 17);
  ctx.fillStyle = 'rgba(246,234,208,0.22)';
  roundRect(ctx, x + 92, y + 9, 176, 15, 7); ctx.fill();
  const frac = clamp(p.stamina / p.staminaMax, 0, 1);
  const grad = ctx.createLinearGradient(x + 92, 0, x + 268, 0);
  grad.addColorStop(0, p.exhausted ? '#c23b2e' : '#7dbe57');
  grad.addColorStop(1, p.exhausted ? '#e07840' : '#b5d95c');
  ctx.fillStyle = grad;
  if (frac > 0.01) { roundRect(ctx, x + 92, y + 9, 176 * frac, 15, 7); ctx.fill(); }
  // Coins, shells, clock, discoveries
  ctx.font = '600 16.5px Georgia, serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(x + 24, y + 47, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5c14';
  ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('¢', x + 24, y + 48);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f6ead0';
  ctx.font = '600 16.5px Georgia, serif';
  ctx.fillText(`${G.coins}`, x + 38, y + 48);
  // Glow-shell icon
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(x + 104, y + 47, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c97e4a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x + 104, y + 47, 5, 0.4, Math.PI * 1.7); ctx.stroke();
  ctx.fillStyle = '#f6ead0';
  ctx.fillText(`${G.shellsFound}/30`, x + 118, y + 48);
  // Sun/moon clock
  const day = daylightAmount();
  ctx.fillStyle = day > 0.4 ? '#ffd98a' : '#dfe8f2';
  ctx.beginPath(); ctx.arc(x + 196, y + 47, 8, 0, Math.PI * 2); ctx.fill();
  if (day <= 0.4) {
    ctx.fillStyle = 'rgba(24,38,48,0.9)';
    ctx.beginPath(); ctx.arc(x + 200, y + 44, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#f6ead0';
  ctx.fillText(clockLabel(), x + 210, y + 48);
  void time;
}

function drawPrompt(ctx, prompt) {
  ctx.font = '600 17px Georgia, serif';
  const w = ctx.measureText(prompt).width + 58;
  const x = VIEW_W / 2 - w / 2, y = VIEW_H - 118;
  panel(ctx, x, y, w, 42, 0.78);
  // Key cap
  ctx.fillStyle = '#f6ead0';
  roundRect(ctx, x + 10, y + 8, 27, 26, 6); ctx.fill();
  ctx.fillStyle = '#20303c';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('E', x + 23.5, y + 22);
  ctx.fillStyle = '#f6ead0';
  ctx.font = '600 17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(prompt, x + 47, y + 22);
}

function drawControlsHint(ctx) {
  ctx.save();
  ctx.font = '14.5px Georgia, serif';
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  const text = G.vehicle
    ? 'WASD sail/drive · Shift full speed · E step off · M map · H help'
    : 'WASD walk · Shift sprint · E interact · M map · H help · Esc pause';
  const w = ctx.measureText(text).width + 26;
  ctx.fillStyle = 'rgba(24,38,48,0.55)';
  roundRect(ctx, VIEW_W - w - 14, VIEW_H - 44, w, 30, 8); ctx.fill();
  ctx.fillStyle = 'rgba(246,234,208,0.88)';
  ctx.fillText(text, VIEW_W - 27, VIEW_H - 28);
  ctx.restore();
}

// Gold arrow pinned to the screen edge, pointing at the quest target with
// its distance, whenever the target itself is off-screen.
function drawObjectiveEdgeArrow(ctx, time) {
  const target = objectiveTarget();
  if (!target) return;
  const camX = G.camera.x - VIEW_W / 2, camY = G.camera.y - VIEW_H / 2;
  const sx = target.x - camX, sy = target.y - camY;
  const margin = 64;
  if (sx > margin && sx < VIEW_W - margin && sy > margin && sy < VIEW_H - margin) {
    // On screen: a bouncing diamond over the target instead.
    const bounce = Math.sin(time * 3.6) * 6;
    ctx.save();
    ctx.translate(sx, sy - 118 + bounce);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = PALETTE.gold; ctx.strokeStyle = '#8a5c14'; ctx.lineWidth = 2.4;
    ctx.fillRect(-10, -10, 20, 20); ctx.strokeRect(-10, -10, 20, 20);
    ctx.restore();
    return;
  }
  const angle = Math.atan2(sy - VIEW_H / 2, sx - VIEW_W / 2);
  const ex = clamp(sx, margin, VIEW_W - margin);
  const ey = clamp(sy, margin + 30, VIEW_H - margin);
  const metres = Math.round(dist(G.player.x, G.player.y, target.x, target.y) / 10);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.fillStyle = 'rgba(24,38,48,0.72)';
  ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(246,234,208,0.4)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.stroke();
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3, 0); ctx.lineTo(-8, 10);
  ctx.closePath(); ctx.fill();
  ctx.rotate(-angle);
  ctx.fillStyle = '#ffd98a';
  ctx.font = '600 13.5px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`${metres} m`, 0, 40);
  ctx.restore();
}

function drawBanner(ctx) {
  if (!G.banner) return;
  const t = G.banner.t;
  const fadeIn = clamp(t / 0.45, 0, 1);
  const fadeOut = clamp((4.6 - t) / 0.7, 0, 1);
  const alpha = Math.min(fadeIn, fadeOut);
  if (alpha <= 0) return;
  const rise = (1 - fadeIn) * 22;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 44px Georgia, serif';
  const w = Math.max(ctx.measureText(G.banner.title).width, 420) + 90;
  panel(ctx, VIEW_W / 2 - w / 2, 128 - rise, w, 104, 0.72);
  // Lantern flourishes either side of the title
  for (const dir of [-1, 1]) {
    const lx = VIEW_W / 2 + dir * (w / 2 - 38), ly = 168 - rise;
    const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, 40);
    grad.addColorStop(0, 'rgba(255,205,110,0.8)');
    grad.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(lx, ly, 40, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe2a0';
    ctx.fillRect(lx - 6, ly - 10, 12, 20);
    ctx.fillStyle = '#3a3a42';
    ctx.fillRect(lx - 8, ly - 14, 16, 4); ctx.fillRect(lx - 8, ly + 10, 16, 4);
  }
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(G.banner.title, VIEW_W / 2, 166 - rise);
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = 'rgba(246,234,208,0.94)';
  ctx.fillText(G.banner.sub || '', VIEW_W / 2, 204 - rise);
  ctx.restore();
}

function drawToast(ctx) {
  if (!G.toast) return;
  const t = G.toast.t;
  const alpha = Math.min(clamp(t / 0.3, 0, 1), clamp((3.6 - t) / 0.6, 0, 1));
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '600 17px Georgia, serif';
  const w = ctx.measureText(G.toast.text).width + 44;
  panel(ctx, VIEW_W / 2 - w / 2, VIEW_H - 168, w, 40, 0.76);
  ctx.fillStyle = '#f6ead0';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(G.toast.text, VIEW_W / 2, VIEW_H - 147);
  ctx.restore();
}

export function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line); line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

// ---------------------------------------------------------------------------
// Dialogue box: speaker name plate, wrapped text, advance hint.
// ---------------------------------------------------------------------------
export function drawDialogue(ctx, time) {
  const dlg = G.dialogue;
  if (!dlg) return;
  const line = dlg.lines[dlg.index];
  const x = 150, y = VIEW_H - 196, w = VIEW_W - 300, h = 158;
  panel(ctx, x, y, w, h, 0.88);
  // Speaker plate
  ctx.font = '700 18px Georgia, serif';
  const nameW = ctx.measureText(line.speaker).width + 36;
  ctx.fillStyle = line.speaker === 'Wick' ? PALETTE.roofTeal : '#8a4b6e';
  roundRect(ctx, x + 22, y - 17, nameW, 36, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(246,234,208,0.5)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x + 22, y - 17, nameW, 36, 9); ctx.stroke();
  ctx.fillStyle = '#f6ead0';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(line.speaker, x + 40, y + 2);
  const role = dlg.npc && line.speaker === dlg.npc.name ? dlg.npc.role : '';
  if (role) {
    ctx.font = 'italic 15px Georgia, serif';
    ctx.fillStyle = 'rgba(246,234,208,0.75)';
    ctx.fillText(role, x + nameW + 36, y + 2);
  }
  ctx.font = '21px Georgia, serif';
  ctx.fillStyle = '#fbf3dd';
  wrapText(ctx, line.text, w - 64).forEach((textLine, i) => {
    ctx.fillText(textLine, x + 32, y + 52 + i * 29);
  });
  const more = dlg.index < dlg.lines.length - 1;
  ctx.font = '600 15px Georgia, serif';
  ctx.fillStyle = 'rgba(255,217,138,0.95)';
  ctx.textAlign = 'right';
  const bob = Math.sin(time * 4) * 2.5;
  ctx.fillText(more ? 'E / click — continue ▾' : 'E / click — done ▾', x + w - 28, y + h - 22 + bob * 0.4);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(246,234,208,0.55)';
  ctx.fillText(`${dlg.index + 1} / ${dlg.lines.length}`, x + 28, y + h - 22);
}

// ---------------------------------------------------------------------------
// Title, pause, help and ending screens. Buttons are exported so main.js can
// hit-test mouse clicks against exactly what was drawn.
// ---------------------------------------------------------------------------
export const TITLE_BUTTONS = [
  { id: 'start', label: 'Begin the Journey', x: VIEW_W / 2 - 170, y: 468, w: 340, h: 58 },
  { id: 'help', label: 'How to Play', x: VIEW_W / 2 - 170, y: 540, w: 340, h: 50 },
];
export const PAUSE_BUTTONS = [
  { id: 'resume', label: 'Resume', x: VIEW_W / 2 - 150, y: 300, w: 300, h: 52 },
  { id: 'help', label: 'How to Play', x: VIEW_W / 2 - 150, y: 364, w: 300, h: 52 },
  { id: 'restart', label: 'Restart Journey', x: VIEW_W / 2 - 150, y: 428, w: 300, h: 52 },
];
export const ENDING_BUTTONS = [
  { id: 'wander', label: 'Keep Wandering', x: VIEW_W / 2 - 320, y: 556, w: 300, h: 54 },
  { id: 'restart', label: 'New Journey', x: VIEW_W / 2 + 20, y: 556, w: 300, h: 54 },
];

function drawButton(ctx, button, mouse, primary) {
  const hover = mouse.x >= button.x && mouse.x <= button.x + button.w &&
    mouse.y >= button.y && mouse.y <= button.y + button.h;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
  const grad = ctx.createLinearGradient(button.x, button.y, button.x, button.y + button.h);
  if (primary) {
    grad.addColorStop(0, hover ? '#f0c25e' : '#e0aa42');
    grad.addColorStop(1, hover ? '#d99a32' : '#c4862a');
  } else {
    grad.addColorStop(0, hover ? 'rgba(52,76,94,0.95)' : 'rgba(36,56,72,0.92)');
    grad.addColorStop(1, hover ? 'rgba(36,56,72,0.95)' : 'rgba(24,40,54,0.92)');
  }
  ctx.fillStyle = grad;
  roundRect(ctx, button.x, button.y, button.w, button.h, 13); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = primary ? '#8a5c14' : 'rgba(246,234,208,0.45)';
  ctx.lineWidth = 2.2;
  roundRect(ctx, button.x, button.y, button.w, button.h, 13); ctx.stroke();
  ctx.fillStyle = primary ? '#4a3008' : '#f6ead0';
  ctx.font = '700 21px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
  return hover;
}

export function drawTitleScreen(ctx, time, mouse) {
  // A soft vignette over the living island backdrop (drawn by main.js).
  const grad = ctx.createRadialGradient(VIEW_W / 2, 330, 180, VIEW_W / 2, 360, 820);
  grad.addColorStop(0, 'rgba(13,32,48,0.10)');
  grad.addColorStop(1, 'rgba(13,32,48,0.62)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // Lantern emblem above the title
  const ly = 128 + Math.sin(time * 1.6) * 5;
  const halo = ctx.createRadialGradient(VIEW_W / 2, ly, 4, VIEW_W / 2, ly, 96);
  halo.addColorStop(0, 'rgba(255,205,110,0.85)');
  halo.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(VIEW_W / 2, ly, 96, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe2a0'; ctx.fillRect(VIEW_W / 2 - 17, ly - 24, 34, 48);
  ctx.fillStyle = '#3a3a42';
  ctx.fillRect(VIEW_W / 2 - 22, ly - 32, 44, 9);
  ctx.fillRect(VIEW_W / 2 - 22, ly + 24, 44, 9);
  ctx.strokeStyle = '#3a3a42'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(VIEW_W / 2, ly - 42, 13, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#fff6da';
  ctx.beginPath(); ctx.arc(VIEW_W / 2, ly, 9, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.shadowColor = 'rgba(10,24,36,0.8)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#fbf3dd';
  ctx.font = '700 92px Georgia, serif';
  ctx.fillText('SALTMERE', VIEW_W / 2, 248);
  ctx.font = 'italic 700 34px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('— the Lantern Coast —', VIEW_W / 2, 312);
  ctx.restore();
  ctx.font = '19.5px Georgia, serif';
  ctx.fillStyle = 'rgba(251,243,221,0.95)';
  ctx.fillText('An open-world island to cross on foot, by pony cart and by sail.', VIEW_W / 2, 362);
  ctx.fillText('Light every beacon before the festival of lanterns.', VIEW_W / 2, 390);
  drawButton(ctx, TITLE_BUTTONS[0], mouse, true);
  drawButton(ctx, TITLE_BUTTONS[1], mouse, false);
  ctx.font = '15.5px Georgia, serif';
  ctx.fillStyle = 'rgba(246,234,208,0.85)';
  ctx.fillText('WASD walk · Shift sprint · E interact · M map · Enter to begin', VIEW_W / 2, 632);
}

export function drawPauseScreen(ctx, mouse) {
  ctx.fillStyle = 'rgba(13,28,40,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbf3dd';
  ctx.font = '700 52px Georgia, serif';
  ctx.fillText('Paused', VIEW_W / 2, 168);
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = 'rgba(246,234,208,0.85)';
  ctx.fillText('The lanterns wait for you, keeper.', VIEW_W / 2, 212);
  // Journal of discoveries so far
  if (G.journal.length) {
    ctx.font = '600 16px Georgia, serif';
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(`Journal — ${G.discovered.size}/${LANDMARKS.length} landmarks discovered`, VIEW_W / 2, 252);
    ctx.font = '15.5px Georgia, serif';
    ctx.fillStyle = 'rgba(246,234,208,0.8)';
    ctx.fillText(G.journal[G.journal.length - 1], VIEW_W / 2, 276);
  }
  PAUSE_BUTTONS.forEach((b, i) => drawButton(ctx, b, mouse, i === 0));
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = 'rgba(246,234,208,0.75)';
  ctx.fillText('Esc / P — resume', VIEW_W / 2, 516);
}

export function drawHelpScreen(ctx) {
  ctx.fillStyle = 'rgba(13,28,40,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = VIEW_W / 2 - 430, y = 56, w = 860, h = 608;
  panel(ctx, x, y, w, h, 0.94);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 38px Georgia, serif';
  ctx.fillText('How to Play', VIEW_W / 2, y + 46);
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillStyle = 'rgba(246,234,208,0.85)';
  ctx.fillText('You are Wick, apprentice lantern-keeper of Saltmere. Follow the gold diamond.', VIEW_W / 2, y + 82);
  const rows = [
    ['W A S D / Arrows', 'Walk, sail or drive — the world is yours to cross'],
    ['Shift (hold)', 'Sprint on foot (stamina) · full sail in a boat'],
    ['E / Space / Click', 'Talk, board a boat or cart, light a beacon, advance dialogue'],
    ['M / Tab', 'Open the island map — roads, landmarks and your route'],
    ['Mouse', 'Look around (camera leans toward your cursor) and click buttons'],
    ['H', 'This help screen'],
    ['Esc / P', 'Pause · close map or help'],
    ['N', 'Mute / unmute the coastal ambience'],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([key, desc], i) => {
    const ry = y + 132 + i * 40;
    ctx.fillStyle = '#f6ead0';
    roundRect(ctx, x + 52, ry - 15, 196, 30, 7); ctx.fill();
    ctx.fillStyle = '#20303c';
    ctx.font = 'bold 15.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(key, x + 150, ry + 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(251,243,221,0.95)';
    ctx.font = '17.5px Georgia, serif';
    ctx.fillText(desc, x + 272, ry + 1);
  });
  const tips = [
    'Roads are faster than fields; the cart is fastest of all on them.',
    'Boats land anywhere the water pales — step ashore with E near a beach.',
    'Golden glow-shells hide along the beaches. Every ten grows your stamina.',
    'Undiscovered landmarks show as “?” on the map. Reach them to name them.',
  ];
  ctx.font = 'italic 16.5px Georgia, serif';
  ctx.fillStyle = 'rgba(255,217,138,0.92)';
  tips.forEach((tip, i) => ctx.fillText(`✦  ${tip}`, x + 64, y + 472 + i * 30));
  ctx.textAlign = 'center';
  ctx.font = '600 16px Georgia, serif';
  ctx.fillStyle = 'rgba(246,234,208,0.8)';
  ctx.fillText('H / Esc — back', VIEW_W / 2, y + h - 26);
}

export function drawEndingScreen(ctx, time, mouse) {
  const grad = ctx.createRadialGradient(VIEW_W / 2, 320, 160, VIEW_W / 2, 360, 860);
  grad.addColorStop(0, 'rgba(20,26,54,0.18)');
  grad.addColorStop(1, 'rgba(10,16,40,0.68)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Festival lanterns drifting up across the screen
  for (let i = 0; i < 26; i++) {
    const seed = i * 137.5;
    const lx = ((seed * 7.3) % VIEW_W + Math.sin(time * 0.7 + i) * 22 + VIEW_W) % VIEW_W;
    const ly = VIEW_H + 40 - ((time * 26 + seed * 3.1) % (VIEW_H + 120));
    const s = 7 + (i % 4) * 2.4;
    const halo = ctx.createRadialGradient(lx, ly, 1, lx, ly, s * 4.4);
    halo.addColorStop(0, 'rgba(255,205,110,0.75)');
    halo.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(lx, ly, s * 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe2a0';
    ctx.beginPath(); ctx.ellipse(lx, ly, s * 0.72, s, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = 'rgba(10,16,40,0.9)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#fbf3dd';
  ctx.font = '700 64px Georgia, serif';
  ctx.fillText('The Coast Is Lit', VIEW_W / 2, 150);
  ctx.font = 'italic 700 27px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('— the festival of lanterns begins —', VIEW_W / 2, 204);
  ctx.restore();
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = 'rgba(251,243,221,0.96)';
  ctx.fillText('From Gullwatch to Beacon Isle to the summit of Cinderpeak,', VIEW_W / 2, 254);
  ctx.fillText('every light on Saltmere burns because you carried the flame.', VIEW_W / 2, 282);
  // Journey statistics
  const stats = [
    ['Landmarks discovered', `${G.discovered.size} / ${LANDMARKS.length}`],
    ['Glow-shells gathered', `${G.shellsFound} / 30`],
    ['Coins earned & kept', `${G.coins}`],
    ['Distance walked', `${(G.stats.steps / 1000).toFixed(1)} km`],
    ['Distance sailed', `${(G.stats.sailed / 1000).toFixed(1)} km`],
    ['Distance by cart', `${(G.stats.driven / 1000).toFixed(1)} km`],
  ];
  const bx = VIEW_W / 2 - 270, by = 318, bw = 540, bh = stats.length * 34 + 26;
  panel(ctx, bx, by, bw, bh, 0.78);
  stats.forEach(([label, value], i) => {
    const ry = by + 32 + i * 34;
    ctx.textAlign = 'left';
    ctx.font = '17.5px Georgia, serif';
    ctx.fillStyle = 'rgba(246,234,208,0.9)';
    ctx.fillText(label, bx + 42, ry);
    ctx.textAlign = 'right';
    ctx.font = '700 18.5px Georgia, serif';
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(value, bx + bw - 42, ry);
  });
  ENDING_BUTTONS.forEach((b, i) => drawButton(ctx, b, mouse, i === 0));
}
