// main.js — Kestrel over Coral Isles: boot, the frame loop, sortie flow
// (briefing → flying → debrief), camera/palette toggles and screenshot poses.

import { newSortie, stepFlight, MODES } from './flight.js';
import { makeClouds, makeBuildings } from './world.js';
import { makeCamera, drawWorld } from './render.js';
import { drawAircraft } from './aircraft.js';
import { drawHud, drawBriefing, drawDebrief, drawPaused } from './hud.js';
import { makeInput } from './input.js';
import { startAudio, updateEngine, playEvent, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const buildings = makeBuildings();
const modeKeys = Object.keys(MODES);

let state = newSortie('mail');
state.clouds = makeClouds();
let paused = false;
let demoAngle = 2.35;
let lastStatus = '';

function resize() {
  const dpr = Math.min(1.6, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function resetSortie(modeKey, phase) {
  const view = state.view;
  state = newSortie(modeKey);
  state.clouds = makeClouds();
  state.view = view;
  state.phase = phase;
  paused = false;
}

const input = makeInput(canvas, {
  onGear() {
    if (state.phase !== 'flying') return;
    state.gearDown = !state.gearDown;
    state.message = state.gearDown ? 'Gear down and locked.' : 'Gear up — she slips through the air cleaner.';
    state.messageUntil = state.elapsed + 2.4;
    playEvent('gear');
  },
  onFlaps() {
    if (state.phase !== 'flying') return;
    state.flaps = !state.flaps;
    state.message = state.flaps ? 'Flaps down — slower, steadier approach.' : 'Flaps up.';
    state.messageUntil = state.elapsed + 2.4;
    playEvent('click');
  },
  onCamera() {
    const order = ['chase', 'cockpit', 'wing'];
    state.view = order[(order.indexOf(state.view) + 1) % order.length];
    playEvent('click');
  },
  onPalette() {
    state.palette = state.palette === 'day' ? 'dusk' : 'day';
    playEvent('click');
  },
  onMute() { const muted = toggleMute(); state.message = muted ? 'Sound off.' : 'Sound on.'; state.messageUntil = state.elapsed + 2; },
  onPause() { if (state.phase === 'flying') paused = !paused; },
  onRestart() { startAudio(); resetSortie(state.modeKey, 'flying'); playEvent('click'); },
  onConfirm() {
    startAudio();
    if (state.phase === 'briefing') { resetSortie(state.modeKey, 'flying'); playEvent('click'); }
    else if (state.phase !== 'flying') resetSortie(state.modeKey, 'briefing');
  },
  onMode(n) {
    if (state.phase === 'briefing') { resetSortie(modeKeys[n - 1], 'briefing'); playEvent('click'); }
  },
  onPointer() {
    startAudio();
    if (state.phase === 'briefing') resetSortie(state.modeKey, 'flying');
    else if (state.phase !== 'flying') resetSortie(state.modeKey, 'briefing');
  },
  onWheel(dir) { state.throttle = Math.max(0, Math.min(1, state.throttle + dir * 0.07)); },
});

// Screenshot poses (?shot=cover|cockpit|bank|dusk): the real game, parked at a
// photogenic moment of a sortie so captures show genuine gameplay and HUD.
function applyShotPose(name) {
  resetSortie(name === 'dusk' ? 'dusk' : 'mail', 'flying');
  const s = state;
  if (name === 'cover') {
    Object.assign(s, { x: -1820, y: -2740, z: 462, heading: 0.63, pitch: 0.03, bank: -0.16,
      speed: 67, throttle: 0.68, fuel: 88, score: 0, elapsed: 26, timeLeft: 394 });
    s.message = 'First ring ahead — thread it clean for bonus points.';
    s.messageUntil = 999;
  } else if (name === 'cockpit') {
    Object.assign(s, { x: 42, y: -1320, z: 224, heading: 0.015, pitch: -0.055, bank: 0.03,
      speed: 47, throttle: 0.34, fuel: 36, score: 4210, elapsed: 312, timeLeft: 108,
      gearDown: true, flaps: true, view: 'cockpit' });
    s.rings.forEach((r) => { r.taken = true; });
    s.ringsTaken = 10;
    s.message = 'On final. Gear down, flaps set — ease her onto the numbers.';
    s.messageUntil = 999;
  } else if (name === 'bank') {
    Object.assign(s, { x: 1980, y: 420, z: 806, heading: 0.47, pitch: 0.05, bank: 0.52,
      speed: 74, throttle: 0.78, fuel: 61, score: 1980, elapsed: 168, timeLeft: 252 });
    s.rings.slice(0, 4).forEach((r) => { r.taken = true; });
    s.ringsTaken = 4;
    s.banner = 'RING 4 / 10  ·  +418';
    s.bannerUntil = 999;
  } else if (name === 'dusk') {
    Object.assign(s, { x: -1980, y: -2180, z: 452, heading: 0.80, pitch: 0.01, bank: -0.28,
      speed: 63, throttle: 0.6, fuel: 44, score: 3890, elapsed: 286, timeLeft: 104, palette: 'dusk' });
    s.rings.slice(0, 9).forEach((r) => { r.taken = true; });
    s.ringsTaken = 9;
    s.message = 'Last ring in the golden light, then home to the lit strip.';
    s.messageUntil = 999;
  }
  return name !== '';
}

const shotName = new URLSearchParams(location.search).get('shot') || '';
const shotMode = ['cover', 'cockpit', 'bank', 'dusk'].includes(shotName) && applyShotPose(shotName);

function announce() {
  const line = state.phase === 'flying'
    ? `Flying. Rings ${state.ringsTaken} of ${state.rings.length}. Fuel ${Math.round(state.fuel)} percent.`
    : state.phase === 'briefing' ? 'Briefing. Press Enter to take off.'
    : `Sortie over. Score ${state.score}.`;
  if (line !== lastStatus) { status.textContent = line; lastStatus = line; }
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  const time = shotMode ? 12.34 : now / 1000;
  const W = canvas.width, H = canvas.height;
  const s = state;

  if (!shotMode && !paused) {
    if (s.phase === 'briefing') {
      // Demo orbit over the home island behind the briefing card.
      demoAngle += dt * 0.021;
      s.x = Math.sin(demoAngle) * 2750;
      s.y = Math.cos(demoAngle) * 2750 - 200;
      s.z = 660 + Math.sin(demoAngle * 3) * 60;
      s.heading = demoAngle + Math.PI / 2 + Math.PI;
      s.bank = 0.3; s.pitch = 0.01; s.speed = 64; s.throttle = 0.62;
      s.elapsed += dt;
    } else if (s.phase === 'flying') {
      const ctl = input.sample(W, H);
      s.braking = ctl.braking;
      const events = [];
      stepFlight(s, ctl, dt, events);
      for (const e of events) playEvent(e);
    } else {
      s.elapsed += dt;
      s.speed = Math.max(0, s.speed - dt * 14);
    }
  }
  updateEngine(s.throttle, s.speed, s.phase === 'flying' && !paused && !shotMode);

  const cam = makeCamera(s, W, H, time);
  drawWorld(ctx, s, cam, time, buildings);
  drawAircraft(ctx, s, W, H, time);
  if (s.phase !== 'briefing') drawHud(ctx, s, W, H, time);
  if (s.phase === 'briefing') {
    drawBriefing(ctx, s, W, H, modeKeys.map((key) => ({ key, ...MODES[key] })));
  } else if (s.phase !== 'flying') {
    drawDebrief(ctx, s, W, H);
  }
  if (paused) drawPaused(ctx, W, H);
  announce();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
