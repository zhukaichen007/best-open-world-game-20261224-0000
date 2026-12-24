// quests.js — the Lantern Coast quest chain: six linked tasks that carry the
// player across the whole island on foot, by cart and by boat. A tiny step
// engine (talk / gather / light / escort) drives objectives, the compass
// marker, the map route line and the dialogue that advances each step.

import { G, showBanner, showToast, dist, mulberry32 } from './config.js';
import { SUNWHEAT, landmarkById } from './world-data.js';
import { npcById, smallTalkFor } from './npcs.js';
import { landValue } from './terrain.js';
import { sfxQuestDone, sfxBeaconLit, sfxPickup, sfxShell } from './audio.js';

// Each quest is a list of steps. `objective` is the HUD line; `target`
// resolves to a world position for the compass, edge arrow and map route.
export const QUESTS = [
  {
    id: 'parcel', title: "The Elder's Parcel", reward: 20,
    steps: [
      { type: 'talk', npc: 'maren', objective: 'Speak with Elder Maren in Brinehaven' },
      { type: 'talk', npc: 'avel', objective: 'Deliver the parcel to Miller Avel at Aveline Windmill' },
    ],
  },
  {
    id: 'sunwheat', title: 'Sunwheat for the Miller', reward: 26,
    steps: [
      { type: 'talk', npc: 'avel', objective: 'Ask Miller Avel what he needs' },
      { type: 'gather', count: 3, objective: 'Gather sunwheat sheaves in the fields' },
      { type: 'talk', npc: 'avel', objective: 'Bring the sunwheat back to Miller Avel' },
    ],
  },
  {
    id: 'gullwatch', title: 'Light Gullwatch', reward: 34,
    steps: [
      { type: 'talk', npc: 'odo', objective: 'Take the lantern oil to Keeper Odo at Gullwatch Lighthouse' },
      { type: 'light', beacon: 'gullwatch', x: 640, y: 2975, objective: 'Climb up and light the Gullwatch lamp (E at the tower door)' },
      { type: 'talk', npc: 'odo', objective: 'Tell Keeper Odo the lamp is lit' },
    ],
  },
  {
    id: 'rescue', title: 'The Fisher in the Marsh', reward: 40,
    steps: [
      { type: 'talk', npc: 'bram', objective: 'Find Bram, stranded in Mirror Marsh' },
      { type: 'escort', npc: 'bram', x: 3960, y: 2920, r: 300, objective: 'Lead Bram safely to Tidebreak Harbor' },
      { type: 'talk', npc: 'harbormaster', objective: 'Report to Harbormaster Ilya' },
    ],
  },
  {
    id: 'sea-beacon', title: 'The Dark Sea-Beacon', reward: 52,
    steps: [
      { type: 'talk', npc: 'harbormaster', objective: 'Ask Harbormaster Ilya about the dark beacon' },
      { type: 'light', beacon: 'beacon-isle', x: 4450, y: 1555, objective: 'Sail to Beacon Isle and light the sea-beacon (E)' },
      { type: 'talk', npc: 'harbormaster', objective: 'Sail back and tell Ilya the beacon burns' },
    ],
  },
  {
    id: 'summit', title: 'The Summit Beacon', reward: 80,
    steps: [
      { type: 'talk', npc: 'maren', objective: 'Return to Elder Maren in Brinehaven' },
      { type: 'light', beacon: 'cinderpeak', x: 2320, y: 695, objective: 'Climb Mount Cinderpeak and light the summit beacon (E)' },
    ],
  },
];

export const currentQuest = () => QUESTS[G.questIndex] || null;
export const currentStep = () => {
  const q = currentQuest();
  return q ? q.steps[G.questStep] : null;
};
export function objectiveText() {
  const q = currentQuest(), step = currentStep();
  if (!q) return 'The Lantern Coast is lit. Wander free, keeper.';
  if (step.type === 'gather') return `${step.objective}  (${G.questCount}/${step.count})`;
  return step.objective;
}
export function objectiveTarget() {
  const step = currentStep();
  if (!step) return null;
  if (step.type === 'talk') {
    const npc = npcById(step.npc);
    return npc ? { x: npc.x, y: npc.y, label: npc.name } : null;
  }
  if (step.type === 'gather') {
    const left = G.sheaves.filter((s) => !s.taken);
    if (!left.length) return null;
    left.sort((a, b) => dist(G.player.x, G.player.y, a.x, a.y) - dist(G.player.x, G.player.y, b.x, b.y));
    return { x: left[0].x, y: left[0].y, label: 'Sunwheat' };
  }
  return { x: step.x, y: step.y, label: currentQuest().title };
}
export function npcHasQuest(npc) {
  const step = currentStep();
  return !!step && step.type === 'talk' && step.npc === npc.id;
}

// Dialogue scripts keyed by quest id + step index. Wick is the player.
const SCRIPTS = {
  'parcel:0': [
    ['Elder Maren', 'Wick! There you are. The festival of lanterns is three days off, and half the coast has gone dark.'],
    ['Wick', 'Dark how, Elder?'],
    ['Elder Maren', 'Gullwatch lamp is out, the sea-beacon is cold, and nobody has lit Cinderpeak in years. You are our new lantern-keeper — time to earn the cloak.'],
    ['Elder Maren', 'First, take this parcel of sailcloth to Miller Avel at the windmill, east along the Sunwheat Road. He owes us lamp oil.'],
    ['Wick', 'Parcel to the windmill. Then oil, then light. I can do that.'],
  ],
  'parcel:1': [
    ['Miller Avel', 'Sailcloth from Maren! She remembered. Mind the sails, they have opinions.'],
    ['Wick', 'She said you owe the village lamp oil.'],
    ['Miller Avel', 'And so I do — once the sunwheat is in. My hands are full of millstones today, keeper.'],
  ],
  'sunwheat:0': [
    ['Miller Avel', 'Gather me three sheaves of sunwheat from the fields around the mill. Golden heads, taller than you.'],
    ['Miller Avel', 'Follow the marker if you lose the rows. The cart at Tam\'s Rest helps if your feet complain.'],
    ['Wick', 'Three sheaves. Then the oil.'],
  ],
  'sunwheat:2': [
    ['Miller Avel', 'Fine sheaves! Here — a full flask of lamp oil, and coins for your trouble.'],
    ['Miller Avel', 'Take it west to Keeper Odo at Gullwatch Lighthouse. His lamp has been dark a week and the boats are nervous.'],
    ['Wick', 'West to the lighthouse. On my way.'],
  ],
  'gullwatch:0': [
    ['Keeper Odo', 'Oil! Blessed be the miller. My knees retired from those stairs years ago, Wick.'],
    ['Keeper Odo', 'Up you go — light the great lamp at the tower door and let her turn. I will watch from here and weep professionally.'],
  ],
  'gullwatch:2': [
    ['Keeper Odo', 'Look at her sweep the water. Ninety years, and she still makes my heart thump.'],
    ['Keeper Odo', 'One worry left: Bram the fisher never came home. His cousin saw his boat drift toward Mirror Marsh, east past the ruins.'],
    ['Wick', 'Then I will go and fetch him out of the pools.'],
  ],
  'rescue:0': [
    ['Bram', 'Wick?! Oh, thank the tide. My boat sank, my nets sank, and the marsh has been feeding me frogs.'],
    ['Wick', 'Can you walk? Tidebreak Harbor is south of here, down the Harbor Road.'],
    ['Bram', 'Walk? I will dance. Lead on, keeper — I will stay right behind you.'],
  ],
  'rescue:2': [
    ['Harbormaster Ilya', 'Bram! Alive and only mostly mud. Wick, the harbor owes you.'],
    ['Bram', 'Tell them the frogs send their regards, Ilya.'],
  ],
  'sea-beacon:0': [
    ['Harbormaster Ilya', 'One more darkness, keeper. The sea-beacon on Beacon Isle, east across the water, has gone cold.'],
    ['Harbormaster Ilya', 'Take a boat from the dock — mine or Brinehaven\'s, either floats. Sail east, land on the islet, light the basket.'],
    ['Wick', 'Sail east, light the beacon, sail home. Simple, said the person on dry land.'],
  ],
  'sea-beacon:2': [
    ['Harbormaster Ilya', 'There it is, burning over the channel. Every ship tonight owes you a safe harbor.'],
    ['Harbormaster Ilya', 'Elder Maren sent word: she wants you home in Brinehaven. Something about a summit.'],
  ],
  'summit:0': [
    ['Elder Maren', 'Gullwatch lit, Bram home, the sea-beacon burning. Wick, you have lit the whole coast — but one.'],
    ['Elder Maren', 'Mount Cinderpeak. Light the summit beacon and every village on Saltmere will see the festival begin.'],
    ['Wick', 'Ruins Causeway north, then the switchbacks. I will be back before the bunting is up.'],
    ['Elder Maren', 'Go, keeper. And Wick — we are proud of you.'],
  ],
};

function advanceStep() {
  const quest = currentQuest();
  G.questStep++;
  G.questCount = 0;
  if (G.questStep >= quest.steps.length) {
    // Quest complete: pay out, announce, move to the next link of the chain.
    G.coins += quest.reward;
    G.questIndex++;
    G.questStep = 0;
    sfxQuestDone();
    if (G.questIndex >= QUESTS.length) {
      G.questChainDone = true;
    } else {
      showBanner('Quest complete', `${quest.title}  ·  +${quest.reward} coins`);
      const next = currentQuest();
      setTimeout(() => showToast(`New quest: ${next.title}`), 2600);
    }
  } else {
    const step = currentStep();
    if (step.type === 'escort') {
      const npc = npcById(step.npc);
      if (npc) npc.following = true;
    }
    showToast(objectiveText());
  }
}

// Talking to an NPC: quest dialogue if they are the current step, else a
// friendly line of small talk. Returns a dialogue object for the HUD.
export function talkTo(npc) {
  const quest = currentQuest(), step = currentStep();
  if (quest && step && step.type === 'talk' && step.npc === npc.id) {
    const script = SCRIPTS[`${quest.id}:${G.questStep}`] || [[npc.name, '...']];
    return {
      npc, lines: script.map(([speaker, text]) => ({ speaker, text })), index: 0,
      onDone: () => advanceStep(),
    };
  }
  return {
    npc,
    lines: [
      { speaker: npc.name, text: smallTalkFor(npc) },
      ...(quest ? [{ speaker: 'Wick', text: `(Quest: ${objectiveText()})` }] : []),
    ],
    index: 0, onDone: null,
  };
}

// Lighting a beacon/lamp when the player presses E at the right place.
export function tryLightBeacon() {
  const step = currentStep();
  if (!step || step.type !== 'light') return false;
  if (dist(G.player.x, G.player.y, step.x, step.y) > 120) return false;
  G.beaconsLit.add(step.beacon);
  sfxBeaconLit();
  const names = {
    gullwatch: 'Gullwatch Lighthouse is lit!',
    'beacon-isle': 'The sea-beacon burns again!',
    cinderpeak: 'The summit beacon blazes over Saltmere!',
  };
  showBanner(names[step.beacon] || 'Beacon lit!', objectiveText());
  advanceStep();
  return true;
}
export function nearLightTarget() {
  const step = currentStep();
  return !!step && step.type === 'light' &&
    dist(G.player.x, G.player.y, step.x, step.y) <= 120;
}

// Per-frame quest checks: sheaf gathering, escort arrival, shell pickups.
export function updateQuests(dt) {
  const step = currentStep();
  const p = G.player;
  if (step && step.type === 'gather') {
    for (const sheaf of G.sheaves) {
      if (!sheaf.taken && dist(p.x, p.y, sheaf.x, sheaf.y) < 52) {
        sheaf.taken = true;
        G.questCount++;
        sfxPickup();
        showToast(`Sunwheat sheaf gathered (${G.questCount}/${step.count})`);
        if (G.questCount >= step.count) advanceStep();
      }
    }
  }
  if (step && step.type === 'escort') {
    const npc = npcById(step.npc);
    if (npc && dist(npc.x, npc.y, step.x, step.y) < step.r &&
        dist(p.x, p.y, step.x, step.y) < step.r + 120) {
      npc.following = false;
      npc.rescued = true;
      npc.homeX = 4020; npc.homeY = 2960; npc.wander = 90;
      advanceStep();
    }
  }
  // Glow-shells: thirty of them washed up around the coast.
  for (const shell of G.shells) {
    if (!shell.taken && dist(p.x, p.y, shell.x, shell.y) < 44) {
      shell.taken = true;
      G.shellsFound++;
      sfxShell();
      G.particles.push({ kind: 'sparkle', x: shell.x, y: shell.y - 10, vx: 0, vy: -46, t: 0, life: 0.9, size: 5 });
      if (G.shellsFound % 10 === 0) {
        p.staminaMax += 20; p.stamina = p.staminaMax;
        showBanner('Glow-shells gathered!', `${G.shellsFound} shells — your stamina grows (+20)`);
      } else {
        showToast(`Glow-shell found (${G.shellsFound}/30)`);
      }
    }
  }
  void dt;
}

export function createQuestProps() {
  G.sheaves = SUNWHEAT.map((s) => ({ ...s, taken: false }));
  // Glow-shells scattered along beaches and landmark shores, seeded.
  const rng = mulberry32(777);
  G.shells = [];
  let guard = 0;
  while (G.shells.length < 30 && guard++ < 20000) {
    const x = 120 + rng() * 4560, y = 120 + rng() * 3360;
    const v = landValue(x, y);
    if (v < 0.03 || v > 0.22) continue;              // beach band only
    if (G.shells.some((s) => dist(s.x, s.y, x, y) < 260)) continue;
    G.shells.push({ x, y, taken: false, phase: rng() * 6.28 });
  }
}

export function drawQuestProps(ctx, time) {
  const step = currentStep();
  if (step && step.type === 'gather') {
    for (const sheaf of G.sheaves) {
      if (sheaf.taken) continue;
      const bob = Math.sin(time * 3 + sheaf.x) * 3;
      ctx.save(); ctx.translate(sheaf.x, sheaf.y);
      ctx.fillStyle = 'rgba(255,205,90,0.30)';
      ctx.beginPath(); ctx.arc(0, -18 + bob, 30, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d9a83c'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(i * 4, 0);
        ctx.quadraticCurveTo(i * 7, -24, i * 9, -44 + bob); ctx.stroke();
        ctx.fillStyle = '#e8c15c';
        ctx.beginPath(); ctx.ellipse(i * 9, -50 + bob, 4.4, 10, i * 0.16, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#b5523c'; ctx.fillRect(-11, -14, 22, 7);
      ctx.restore();
    }
  }
  for (const shell of G.shells) {
    if (shell.taken) continue;
    const pulse = 0.72 + Math.sin(time * 2.6 + shell.phase) * 0.28;
    ctx.save(); ctx.translate(shell.x, shell.y);
    const grad = ctx.createRadialGradient(0, -6, 1, 0, -6, 30);
    grad.addColorStop(0, `rgba(255,214,140,${0.55 * pulse})`);
    grad.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, -6, 30, 0, Math.PI * 2); ctx.fill();
    // Spiral shell
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath(); ctx.arc(0, -6, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c97e4a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, -6, 6.4, 0.4, Math.PI * 1.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(1, -6, 3, 0.4, Math.PI * 1.8); ctx.stroke();
    ctx.fillStyle = '#fff2d8';
    ctx.beginPath(); ctx.arc(-3, -10, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Golden ring on the ground at a light-the-beacon objective.
  if (step && step.type === 'light') {
    const pulse = 1 + Math.sin(time * 3.4) * 0.12;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,205,90,0.9)'; ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]); ctx.lineDashOffset = -time * 36;
    ctx.beginPath(); ctx.ellipse(step.x, step.y, 58 * pulse, 26 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  void landmarkById;
}
