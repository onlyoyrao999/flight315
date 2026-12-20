// flight.js — the Kestrel's flight model and sortie state.
// Throttle, drag, gravity and banked turns interact, so speed discipline matters:
// climb too steep at low throttle and she stalls; dive and the airframe complains.

import { terrainHeight, isOverRunway, makeRings, RUNWAY } from './world.js';

export const MODES = {
  mail:   { label: 'Mail Run',        fuel: 100, time: 420, wind: 0.35, blurb: 'Thread all 10 rings, then land at home field.' },
  storm:  { label: 'Storm Post',      fuel: 78,  time: 360, wind: 1.0,  blurb: 'Gusty crosswinds and a lean tank. Same course.' },
  dusk:   { label: 'Dusk Delivery',   fuel: 92,  time: 390, wind: 0.55, blurb: 'Golden light, lit runway, one careful landing.' },
};

export function newSortie(modeKey) {
  const mode = MODES[modeKey] || MODES.mail;
  return {
    modeKey, mode, phase: 'briefing', // briefing | flying | landed | crashed | ditched
    // The Kestrel: position in metres (x east, y north, z up), angles in radians.
    x: -2700, y: -3900, z: 560, heading: 0.72, pitch: 0.02, bank: 0,
    speed: 62, throttle: 0.62, verticalSpeed: 0,
    fuel: mode.fuel, damage: 0, score: 0, ringsTaken: 0, timeLeft: mode.time,
    elapsed: 0, gearDown: false, flaps: false, stalled: false, onGround: false,
    message: '', messageUntil: 0, banner: '', bannerUntil: 0,
    rings: makeRings(), windPhase: Math.random() * 10, best: Number(localStorage.getItem('kestrel-best') || 0),
    view: 'chase', palette: modeKey === 'dusk' ? 'dusk' : 'day',
    landingGrade: '', shake: 0,
  };
}

export function headingDegrees(s) {
  const deg = (s.heading * 180 / Math.PI) % 360;
  return (deg + 360) % 360;
}

export function nextRing(s) { return s.rings.find((r) => !r.taken) || null; }

function say(s, text, seconds = 3.2) { s.message = text; s.messageUntil = s.elapsed + seconds; }
function banner(s, text, seconds = 2.4) { s.banner = text; s.bannerUntil = s.elapsed + seconds; }

// One physics step. `ctl` carries pilot inputs in -1..1 plus throttle nudges.
export function stepFlight(s, ctl, dt, events) {
  if (s.phase !== 'flying') return;
  s.elapsed += dt;
  s.timeLeft = Math.max(0, s.mode.time - s.elapsed);
  s.windPhase += dt;

  // --- controls: pitch and bank ease toward the pilot's demand, slower when slow.
  const authority = Math.min(1, Math.max(0.35, s.speed / 55));
  const targetBank = ctl.roll * 1.05;
  s.bank += (targetBank - s.bank) * Math.min(1, dt * 3.4 * authority);
  s.pitch += ctl.pitch * dt * 0.62 * authority;
  s.pitch -= s.pitch * dt * 0.22;                       // gentle pitch stability
  s.pitch = Math.max(-0.72, Math.min(0.62, s.pitch));
  s.throttle = Math.max(0, Math.min(1, s.throttle + ctl.throttle * dt * 0.55));
  if (s.fuel <= 0) s.throttle = Math.max(0, s.throttle - dt * 0.8);

  // --- energy: engine thrust against drag, gravity trades speed for height.
  const flapDrag = s.flaps ? 7 : 0, gearDrag = s.gearDown ? 4 : 0;
  const thrust = s.throttle * 26 * (s.fuel > 0 ? 1 : 0);
  const drag = 0.0042 * s.speed * s.speed + flapDrag + gearDrag + Math.abs(s.bank) * 3.2;
  s.speed += (thrust - drag - Math.sin(s.pitch) * 21) * dt;
  s.speed = Math.max(0, Math.min(118, s.speed));

  // --- stall: below flying speed the nose drops and the wing shakes.
  const stallSpeed = s.flaps ? 30 : 38;
  s.stalled = s.speed < stallSpeed && !s.onGround;
  if (s.stalled) {
    s.pitch = Math.max(-0.55, s.pitch - dt * 0.55);
    s.shake = Math.min(1, s.shake + dt * 2);
    if (Math.floor(s.elapsed * 2) !== Math.floor((s.elapsed - dt) * 2)) events.push('stall');
  } else s.shake = Math.max(0, s.shake - dt * 1.6);

  // --- banked turn + a touch of rudder; wind gusts push the nose around.
  const turnRate = Math.tan(s.bank) * 9.81 / Math.max(26, s.speed);
  s.heading += (turnRate + ctl.yaw * 0.16) * dt;
  const gust = Math.sin(s.windPhase * 0.9) * Math.sin(s.windPhase * 0.37 + 1.7);
  s.heading += gust * s.mode.wind * dt * 0.028;

  // --- move through the world.
  const climb = Math.sin(s.pitch) * s.speed - (s.stalled ? 9 : 0);
  s.verticalSpeed += (climb - s.verticalSpeed) * Math.min(1, dt * 2.2);
  const groundSpeed = Math.cos(s.pitch) * s.speed;
  s.x += Math.sin(s.heading) * groundSpeed * dt + gust * s.mode.wind * dt * 5;
  s.y += Math.cos(s.heading) * groundSpeed * dt;
  s.z += s.verticalSpeed * dt;
  s.z = Math.min(s.z, 2600);

  // --- fuel burns with throttle; an empty tank turns the sortie into a glide home.
  if (s.fuel > 0) {
    s.fuel = Math.max(0, s.fuel - dt * (0.10 + s.throttle * 0.30));
    if (s.fuel <= 0) { say(s, 'Tank dry — glide her home, pilot.'); events.push('fuelout'); }
    else if (s.fuel < 15 && s.fuel + dt * 0.4 >= 15) say(s, 'Fuel low. The runway is your friend now.');
  }
  if (s.timeLeft <= 0) { say(s, 'The mail boat leaves without you — bring her in anyway.'); s.timeLeft = 0; }

  checkRings(s, events);
  checkGround(s, dt, events);
}

function checkRings(s, events) {
  const ring = nextRing(s);
  if (!ring) return;
  const dx = s.x - ring.x, dy = s.y - ring.y, dz = s.z - ring.z;
  const dist = Math.hypot(dx, dy, dz);
  // Through the hoop: close to its centre while crossing its plane.
  const along = dx * Math.sin(ring.heading) + dy * Math.cos(ring.heading);
  const lateral = Math.hypot(dx * Math.cos(ring.heading) - dy * Math.sin(ring.heading), dz);
  if (Math.abs(along) < 46 && lateral < ring.radius * 0.92) {
    ring.taken = true;
    s.ringsTaken += 1;
    const centred = Math.round((1 - lateral / ring.radius) * 120);
    s.score += 300 + centred;
    events.push('ring');
    if (s.ringsTaken >= s.rings.length) {
      banner(s, 'ALL RINGS CLEAR — LAND AT HOME FIELD');
      say(s, 'Course complete. Gear down (G), line up on the lit runway, land gently.');
    } else {
      banner(s, `RING ${s.ringsTaken} / ${s.rings.length}  ·  +${300 + centred}`);
    }
  } else if (dist < ring.radius * 1.6 && lateral >= ring.radius * 0.92 && Math.abs(along) < 30) {
    s.damage = Math.min(100, s.damage + 6);
    s.shake = 0.8;
    say(s, 'Clipped the ring frame! Airframe groans.');
    events.push('scrape');
  }
}

function finish(s, phase, grade, bonus, events) {
  s.phase = phase;
  s.landingGrade = grade;
  s.score += bonus;
  if (s.score > s.best) { s.best = s.score; localStorage.setItem('kestrel-best', String(s.best)); }
  events.push(phase === 'landed' ? 'landed' : 'crash');
}

function checkGround(s, dt, events) {
  const ground = Math.max(terrainHeight(s.x, s.y), 0);
  const clearance = s.z - ground;
  s.onGround = clearance <= 3.2;
  if (clearance > 3.2) return;
  const sink = -s.verticalSpeed;
  const aligned = Math.abs(((headingDegrees(s) + 180) % 360) - 180) < 24
               || Math.abs(headingDegrees(s) - 180) < 24;
  const onStrip = isOverRunway(s.x, s.y);

  if (onStrip && s.gearDown && sink < 7 && s.speed < 78 && aligned) {
    // A landing: roll out, score the gentleness, stop before the far hedge.
    s.z = ground + 3.2;
    s.verticalSpeed = 0;
    s.pitch *= 0.8; s.bank *= 0.7;
    s.speed = Math.max(0, s.speed - dt * (7 + ctlBrake(s)));
    if (s.speed < 4) {
      const gentle = sink < 2.2 ? 500 : sink < 4.5 ? 340 : 200;
      const fuelBonus = Math.round(s.fuel * 4);
      const timeBonus = Math.round(s.timeLeft * 1.5);
      finish(s, 'landed', sink < 2.2 ? 'Feather landing' : sink < 4.5 ? 'Firm but fair' : 'Heavy arrival',
             gentle + fuelBonus + timeBonus, events);
    }
    return;
  }
  if (ground <= 1 && sink < 6 && s.speed < 70) {
    finish(s, 'ditched', 'Ditched in the lagoon — the mail is wet, you are fine.', 60, events);
    return;
  }
  const severity = sink * 9 + Math.max(0, s.speed - 55) * 1.6 + (s.gearDown ? 0 : 26);
  s.damage = Math.min(100, s.damage + severity);
  s.z = ground + 3.2;
  if (s.damage >= 100 || sink > 13) {
    finish(s, 'crashed', onStrip ? 'Ran out of runway and luck.' : 'Into the hillside. The isles keep the wreck.', 0, events);
  } else {
    s.speed *= 0.45; s.verticalSpeed = 6; s.pitch = 0.18; s.shake = 1;
    say(s, onStrip && !s.gearDown ? 'Belly scrape — gear down with G before landing!' : 'Hard bounce! Climb away and try again.');
    events.push('scrape');
  }
}

function ctlBrake(s) { return s.braking ? 16 : 0; }

export function distanceToRunway(s) {
  return Math.hypot(s.x - RUNWAY.x, s.y - RUNWAY.y);
}
export function bearingTo(s, tx, ty) {
  const deg = Math.atan2(tx - s.x, ty - s.y) * 180 / Math.PI;
  return (deg + 360) % 360;
}
