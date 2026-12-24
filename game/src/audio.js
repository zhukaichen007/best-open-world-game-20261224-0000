// audio.js — all sound is synthesised live with WebAudio: a soft coastal pad,
// waves near the shore, wind in the pines, footsteps, boat creaks, cart
// rattle, and little chimes for shells, discoveries and finished quests.
// No audio files, no network. Starts on the first user gesture.

import { G, clamp } from './config.js';

let ctx = null, master = null, padGain = null, waveGain = null, windGain = null;
let padTimer = 0, chordIndex = 0;

// A slow, hopeful progression in C major pentatonic colours.
const CHORDS = [
  [261.6, 329.6, 392.0, 493.9],   // Cmaj7
  [220.0, 261.6, 329.6, 392.0],   // Am7
  [174.6, 220.0, 261.6, 329.6],   // Fmaj7
  [196.0, 246.9, 293.7, 392.0],   // Gadd
];

export function startAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = G.muted ? 0 : 0.8;
  master.connect(ctx.destination);
  padGain = ctx.createGain(); padGain.gain.value = 0.16; padGain.connect(master);
  waveGain = makeNoiseLoop(420, 0.0);   // low-passed noise = surf
  windGain = makeNoiseLoop(900, 0.0);   // band of noise = wind
  playChord();
}

function makeNoiseLoop(filterFreq, level) {
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {           // pinkish noise, gentler than white
    const white = Math.random() * 2 - 1;
    last = last * 0.94 + white * 0.06;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = filterFreq;
  const gain = ctx.createGain(); gain.gain.value = level;
  src.connect(filter).connect(gain).connect(master);
  src.start();
  return gain;
}

function playChord() {
  if (!ctx) return;
  const chord = CHORDS[chordIndex % CHORDS.length];
  chordIndex++;
  const now = ctx.currentTime;
  for (const freq of chord) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle'; osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 2.4);
    gain.gain.linearRampToValueAtTime(0.0001, now + 9.5);
    osc.connect(gain).connect(padGain);
    osc.start(now); osc.stop(now + 9.8);
  }
  // A sparse plucked melody note over the pad, like a distant harp.
  if (Math.random() < 0.8) {
    const scale = [523.3, 587.3, 659.3, 784.0, 880.0];
    pluck(scale[Math.floor(Math.random() * scale.length)], 0.06, 1.6);
  }
}

function pluck(freq, level, decay) {
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine'; osc.frequency.value = freq;
  const harm = ctx.createOscillator();
  harm.type = 'sine'; harm.frequency.value = freq * 2;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);
  const harmGain = ctx.createGain(); harmGain.gain.value = 0.35;
  osc.connect(gain); harm.connect(harmGain).connect(gain);
  gain.connect(master);
  osc.start(now); harm.start(now);
  osc.stop(now + decay); harm.stop(now + decay);
}

function noiseBurst(level, freq, dur, type = 'lowpass') {
  if (!ctx) return;
  const now = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type; filter.frequency.value = freq;
  const gain = ctx.createGain(); gain.gain.value = level;
  src.connect(filter).connect(gain).connect(master);
  src.start(now);
}

// Per-frame ambience: surf loudness follows closeness to water, wind follows
// elevation and weather, and the pad advances a chord every few seconds.
export function updateAmbience(dt, shoreCloseness, windAmount) {
  if (!ctx) return;
  padTimer -= dt;
  if (padTimer <= 0) { playChord(); padTimer = 8; }
  const t = ctx.currentTime;
  waveGain.gain.setTargetAtTime(clamp(shoreCloseness, 0, 1) * 0.20, t, 0.6);
  windGain.gain.setTargetAtTime(clamp(windAmount, 0, 1) * 0.10, t, 0.8);
}

export function setMuted(muted) {
  G.muted = muted;
  if (master) master.gain.value = muted ? 0 : 0.8;
}

// --- One-shot effects -------------------------------------------------------
export const sfxStep = (onRoad) => noiseBurst(onRoad ? 0.05 : 0.035, onRoad ? 700 : 420, 0.09);
export const sfxSplash = () => noiseBurst(0.10, 1100, 0.28, 'bandpass');
export const sfxCreak = () => pluck(98 + Math.random() * 40, 0.05, 0.5);
export const sfxRattle = () => noiseBurst(0.045, 1600, 0.07, 'highpass');
export const sfxShell = () => { pluck(1318.5, 0.09, 0.9); setTimeout(() => pluck(1760, 0.07, 1.1), 90); };
export const sfxPickup = () => pluck(880, 0.09, 0.7);
export const sfxTalk = () => pluck(659.3, 0.05, 0.35);
export const sfxBell = () => { pluck(1046.5, 0.12, 2.6); pluck(1568, 0.05, 2.0); };
export function sfxDiscovery() {
  [523.3, 659.3, 784.0, 1046.5].forEach((f, i) => setTimeout(() => pluck(f, 0.09, 1.4), i * 130));
}
export function sfxQuestDone() {
  [392.0, 523.3, 659.3, 784.0, 1046.5].forEach((f, i) => setTimeout(() => pluck(f, 0.10, 1.8), i * 150));
}
export function sfxBeaconLit() {
  sfxBell();
  [261.6, 392.0, 523.3, 659.3, 784.0].forEach((f, i) => setTimeout(() => pluck(f, 0.11, 2.4), i * 180));
}
