// hud.js — everything the pilot reads: compass tape, speed and altitude tapes,
// a lit instrument cluster, mission card, circular minimap, warnings, and the
// briefing / debrief screens that bookend each sortie.

import { headingDegrees, nextRing, bearingTo, distanceToRunway } from './flight.js';
import { islandList, RUNWAY } from './world.js';

const INK = '#eaf6ff', DIM = 'rgba(190,220,240,0.75)', AMBER = '#ffc440', RED = '#ff6b5e', GREEN = '#6ee6a0';
const PANEL = 'rgba(8,26,42,0.62)', PANEL_EDGE = 'rgba(140,200,235,0.35)';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL; ctx.strokeStyle = PANEL_EDGE; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function text(ctx, str, x, y, size, colour = INK, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}
const pad3 = (n) => String(Math.round(n)).padStart(3, '0');

function drawCompass(ctx, s, W) {
  const w = Math.min(560, W * 0.46), x = W / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 44);
  const hdg = headingDegrees(s);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 4, y + 3, w - 8, 38, 9); ctx.clip();
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const px = W / 2 + (d - (hdg % 5)) * (w / 150);
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? INK : DIM; ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(px, y + 30); ctx.lineTo(px, y + (major ? 18 : 24)); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] || String(deg / 10).padStart(2, '0');
      text(ctx, label, px, y + 16, deg % 90 === 0 ? 16 : 12, deg === 0 ? AMBER : INK, 'center', 700);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.moveTo(W / 2 - 7, y + 44); ctx.lineTo(W / 2 + 7, y + 44); ctx.lineTo(W / 2, y + 35); ctx.closePath(); ctx.fill();
  text(ctx, `HDG ${pad3(hdg)}°`, W / 2, y + 66, 15, AMBER, 'center', 700);
}

function drawTape(ctx, x, y, h, value, step, label, unit, colour) {
  panel(ctx, x, y, 86, h);
  text(ctx, label, x + 43, y + 20, 12, DIM, 'center', 700);
  ctx.save(); ctx.beginPath(); ctx.roundRect(x + 3, y + 26, 80, h - 62, 8); ctx.clip();
  const centre = y + h / 2;
  for (let v = Math.floor((value - step * 4) / step) * step; v < value + step * 4.5; v += step) {
    if (v < 0) continue;
    const py = centre - (v - value) * ((h - 90) / (step * 6));
    ctx.strokeStyle = DIM; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 8, py); ctx.lineTo(x + 22, py); ctx.stroke();
    text(ctx, String(Math.round(v)), x + 66, py + 4, 12.5, DIM, 'right');
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,196,64,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 4, centre - 17, 78, 34, 7); ctx.fill();
  text(ctx, String(Math.round(value)), x + 43, centre + 7, 21, colour, 'center', 800);
  text(ctx, unit, x + 43, y + h - 10, 11.5, DIM, 'center', 700);
}

function drawReticle(ctx, s, W, H) {
  const cx = W / 2, cy = H / 2;
  ctx.strokeStyle = 'rgba(160,240,200,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 44, cy); ctx.lineTo(cx - 24, cy);
  ctx.moveTo(cx + 24, cy); ctx.lineTo(cx + 44, cy);
  ctx.moveTo(cx, cy - 34); ctx.lineTo(cx, cy - 24);
  ctx.stroke();
  // Flight-path marker drifts with pitch/bank: where she is actually going.
  const fx = cx + Math.sin(s.bank) * 60, fy = cy - s.pitch * 130 + s.verticalSpeed * -1.1;
  ctx.strokeStyle = AMBER;
  ctx.beginPath(); ctx.arc(fx, fy, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(fx - 20, fy); ctx.lineTo(fx - 10, fy); ctx.moveTo(fx + 10, fy); ctx.lineTo(fx + 20, fy); ctx.stroke();
}

function drawObjectiveArrow(ctx, s, W, H, time) {
  const ring = nextRing(s);
  const tx = ring ? ring.x : RUNWAY.x, ty = ring ? ring.y : RUNWAY.y - 700;
  const rel = ((bearingTo(s, tx, ty) - headingDegrees(s) + 540) % 360) - 180;
  if (Math.abs(rel) < 14) return;
  const cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.30;
  const a = rel * Math.PI / 180 - Math.PI / 2;
  const ax = cx + Math.cos(a) * r, ay = cy + Math.sin(a) * r * 0.78;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(a + Math.PI / 2);
  ctx.fillStyle = ring ? AMBER : GREEN;
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
  const bob = Math.sin(time * 4) * 3;
  ctx.beginPath();
  ctx.moveTo(0, -16 + bob); ctx.lineTo(12, 10 + bob); ctx.lineTo(0, 3 + bob); ctx.lineTo(-12, 10 + bob);
  ctx.closePath(); ctx.fill(); ctx.restore();
}

function gauge(ctx, cx, cy, r, frac, label, value, colour) {
  ctx.fillStyle = '#101c28'; ctx.strokeStyle = 'rgba(160,210,240,0.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i > 8 ? RED : DIM; ctx.lineWidth = i % 5 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82); ctx.stroke();
  ctx.fillStyle = '#dfeaf2'; ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fill();
  text(ctx, label, cx, cy + r * 0.58, 10.5, DIM, 'center', 700);
  text(ctx, value, cx, cy + r + 17, 13, INK, 'center', 700);
}

function drawInstruments(ctx, s, W, H) {
  const w = 468, h = 118, x = W / 2 - w / 2, y = H - h - 14;
  panel(ctx, x, y, w, h, 16);
  const cy = y + 52, r = 36;
  gauge(ctx, x + 62, cy, r, s.speed / 120, 'AIRSPEED', `${Math.round(s.speed * 1.94)} kt`, GREEN);
  // Artificial horizon in the middle: sky/ground ball that rolls with the bank.
  const hx = x + 168, hy = cy;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(s.bank);
  const pitchPx = s.pitch * 52;
  ctx.fillStyle = '#3f8fc9'; ctx.fillRect(-r, -r + pitchPx, r * 2, r * 2);
  ctx.fillStyle = '#8a6a48'; ctx.fillRect(-r, pitchPx, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.4;
  for (const off of [-22, -11, 11, 22]) {
    ctx.beginPath(); ctx.moveTo(-13, pitchPx + off); ctx.lineTo(13, pitchPx + off); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,210,240,0.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 24, hy); ctx.lineTo(hx - 9, hy); ctx.lineTo(hx, hy + 6); ctx.lineTo(hx + 9, hy); ctx.lineTo(hx + 24, hy);
  ctx.stroke();
  text(ctx, 'ATTITUDE', hx, hy + r * 0.62, 10.5, DIM, 'center', 700);
  text(ctx, `${Math.round(s.z * 3.28)} ft`, hx, hy + r + 17, 13, INK, 'center', 700);
  gauge(ctx, x + 274, cy, r, (s.z % 1000) / 1000, 'ALTIMETER', `${Math.round(s.z)} m`, AMBER);
  gauge(ctx, x + 380, cy, r, s.fuel / 100, 'FUEL', `${Math.round(s.fuel)}%`, s.fuel < 15 ? RED : '#ffb26b');
  // Throttle lever strip on the right edge of the cluster.
  const tx = x + w - 26;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(tx, y + 16, 12, h - 44, 6); ctx.fill();
  ctx.fillStyle = AMBER;
  const th = (h - 44) * s.throttle;
  ctx.beginPath(); ctx.roundRect(tx, y + 16 + (h - 44) - th, 12, th, 6); ctx.fill();
  text(ctx, 'THR', tx + 6, y + h - 8, 10, DIM, 'center', 700);
}

function drawMissionCard(ctx, s, W) {
  const x = 16, y = 14, w = 252, h = 148;
  panel(ctx, x, y, w, h);
  text(ctx, 'KESTREL MAIL', x + 16, y + 28, 15, AMBER, 'left', 800);
  text(ctx, s.mode.label, x + 16, y + 50, 19, INK, 'left', 700);
  const ring = nextRing(s);
  const goal = ring ? `Ring ${s.ringsTaken + 1} of ${s.rings.length}` : 'Land at home field';
  const dist = ring ? Math.hypot(s.x - ring.x, s.y - ring.y) : distanceToRunway(s);
  text(ctx, `▸ ${goal}`, x + 16, y + 78, 15.5, GREEN, 'left', 700);
  text(ctx, `${(dist / 1000).toFixed(1)} km · brg ${pad3(bearingTo(s, ring ? ring.x : 0, ring ? ring.y : -700))}°`,
       x + 16, y + 100, 13.5, DIM);
  // Ring pips.
  for (let i = 0; i < s.rings.length; i++) {
    ctx.fillStyle = s.rings[i].taken ? GREEN : (i === s.ringsTaken ? AMBER : 'rgba(255,255,255,0.25)');
    ctx.beginPath(); ctx.arc(x + 22 + i * 21, y + 122, 6.5, 0, Math.PI * 2); ctx.fill();
  }
  const mins = Math.floor(s.timeLeft / 60), secs = Math.floor(s.timeLeft % 60);
  text(ctx, `SCORE ${s.score}`, x + w - 14, y + 28, 15, INK, 'right', 800);
  text(ctx, `${mins}:${String(secs).padStart(2, '0')}`, x + w - 14, y + 50, 15, s.timeLeft < 60 ? RED : DIM, 'right', 700);
  if (s.damage > 0) text(ctx, `DAMAGE ${Math.round(s.damage)}%`, x + w - 14, y + 100, 12.5, RED, 'right', 700);
}

function drawMinimap(ctx, s, W) {
  const r = 86, cx = W - r - 18, cy = r + 18;
  ctx.fillStyle = 'rgba(10,44,66,0.72)'; ctx.strokeStyle = PANEL_EDGE; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.clip();
  const scale = r / 8200;
  for (const isle of islandList()) {
    ctx.fillStyle = 'rgba(110,190,110,0.85)';
    ctx.beginPath();
    ctx.ellipse(cx + isle.x * scale, cy - isle.y * scale, isle.r * scale * 0.72, isle.r * scale * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Runway strip, rings, then the Kestrel arrow on top.
  ctx.fillStyle = '#f4f1e6';
  ctx.fillRect(cx - 2, cy - RUNWAY.length / 2 * scale, 4, RUNWAY.length * scale);
  for (const ring of s.rings) {
    ctx.strokeStyle = ring.taken ? GREEN : ring === nextRing(s) ? AMBER : 'rgba(120,230,240,0.8)';
    ctx.lineWidth = ring === nextRing(s) ? 2.6 : 1.6;
    ctx.beginPath(); ctx.arc(cx + ring.x * scale, cy - ring.y * scale, 5, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.save();
  ctx.translate(cx + s.x * scale, cy - s.y * scale);
  ctx.rotate(s.heading);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#e2603f'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N', cx, cy - r + 16, 13, AMBER, 'center', 800);
  text(ctx, 'CORAL ISLES', cx, cy + r + 18, 11, DIM, 'center', 700);
}

function drawWarnings(ctx, s, W, H, time) {
  const warnings = [];
  if (s.stalled) warnings.push(['STALL — nose down, add power', RED]);
  if (s.fuel <= 0) warnings.push(['ENGINE OUT — glide home', RED]);
  else if (s.fuel < 15) warnings.push(['LOW FUEL', AMBER]);
  if (!nextRing(s) && !s.gearDown && s.z < 420) warnings.push(['GEAR UP — press G', AMBER]);
  if (s.speed > 104) warnings.push(['OVERSPEED — ease the dive', AMBER]);
  warnings.forEach(([msg, colour], i) => {
    if (Math.sin(time * 6) < -0.55 && colour === RED) return;
    const w = ctx.measureText(msg).width + 190;
    panel(ctx, W / 2 - w / 2, H * 0.64 + i * 40, w, 34, 9);
    text(ctx, msg, W / 2, H * 0.64 + i * 40 + 23, 16, colour, 'center', 800);
  });
  if (s.banner && s.elapsed < s.bannerUntil) {
    text(ctx, s.banner, W / 2, H * 0.30, 30, AMBER, 'center', 800);
  }
  if (s.message && s.elapsed < s.messageUntil) {
    const w = Math.min(W * 0.8, ctx.measureText(s.message).width + 260);
    panel(ctx, W / 2 - w / 2, H - 178, w, 36, 10);
    text(ctx, s.message, W / 2, H - 155, 16.5, INK, 'center', 600);
  }
  const flags = [];
  if (s.gearDown) flags.push('GEAR ▼');
  if (s.flaps) flags.push('FLAPS');
  flags.push(s.view.toUpperCase());
  text(ctx, flags.join('   '), W - 18, H - 18, 13, DIM, 'right', 700);
}

export function drawHud(ctx, s, W, H, time) {
  drawCompass(ctx, s, W);
  drawMissionCard(ctx, s, W);
  drawMinimap(ctx, s, W);
  const tapeH = Math.min(300, H * 0.42), tapeY = H / 2 - tapeH / 2;
  drawTape(ctx, 16, tapeY, tapeH, s.speed * 1.94, 20, 'SPEED', 'knots', GREEN);
  drawTape(ctx, W - 102, tapeY, tapeH, s.z * 3.28, 200, 'ALTITUDE', 'feet', AMBER);
  drawReticle(ctx, s, W, H);
  drawObjectiveArrow(ctx, s, W, H, time);
  drawInstruments(ctx, s, W, H);
  drawWarnings(ctx, s, W, H, time);
}

export function drawBriefing(ctx, s, W, H, modes) {
  ctx.fillStyle = 'rgba(6,22,38,0.45)'; ctx.fillRect(0, 0, W, H);
  const w = Math.min(680, W * 0.92), h = 470, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 20);
  text(ctx, 'KESTREL OVER CORAL ISLES', W / 2, y + 62, 34, '#fff7e8', 'center', 800);
  text(ctx, 'Fly the mail run: thread ten glowing rings over the archipelago,', W / 2, y + 96, 16.5, INK, 'center');
  text(ctx, 'mind your fuel and the hills, then land on the lit home runway.', W / 2, y + 120, 16.5, INK, 'center');
  modes.forEach((mode, i) => {
    const my = y + 148 + i * 62;
    const active = s.modeKey === mode.key;
    ctx.fillStyle = active ? 'rgba(255,196,64,0.20)' : 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = active ? AMBER : PANEL_EDGE; ctx.lineWidth = active ? 2 : 1;
    ctx.beginPath(); ctx.roundRect(x + 36, my, w - 72, 52, 12); ctx.fill(); ctx.stroke();
    text(ctx, `${i + 1}  ${mode.label}`, x + 58, my + 33, 19, active ? AMBER : INK, 'left', 800);
    text(ctx, mode.blurb, x + w - 58, my + 33, 13.5, DIM, 'right');
  });
  text(ctx, '← → bank · ↑ ↓ pitch · W/S throttle · mouse steers while held', W / 2, y + 368, 15, INK, 'center');
  text(ctx, 'G gear · F flaps · B brake · C camera · T day/dusk · P pause · M mute', W / 2, y + 392, 15, DIM, 'center');
  const pulse = 0.75 + Math.sin(performance.now() / 380) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'Press ENTER or click to take off', W / 2, y + 436, 20, GREEN, 'center', 800);
  ctx.globalAlpha = 1;
  if (s.best > 0) text(ctx, `Best score ${s.best}`, W / 2, y + h + 30, 14, DIM, 'center', 700);
}

export function drawDebrief(ctx, s, W, H) {
  ctx.fillStyle = 'rgba(6,22,38,0.52)'; ctx.fillRect(0, 0, W, H);
  const w = Math.min(600, W * 0.92), h = 380, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 20);
  const titles = { landed: 'MAIL DELIVERED', ditched: 'DOWN IN THE LAGOON', crashed: 'THE ISLES KEEP HER' };
  text(ctx, titles[s.phase] || 'SORTIE OVER', W / 2, y + 66, 34, s.phase === 'landed' ? GREEN : AMBER, 'center', 800);
  text(ctx, s.landingGrade, W / 2, y + 102, 17, INK, 'center');
  const rows = [
    ['Rings threaded', `${s.ringsTaken} / ${s.rings.length}`],
    ['Fuel remaining', `${Math.round(s.fuel)}%`],
    ['Airframe damage', `${Math.round(s.damage)}%`],
    ['Time aloft', `${Math.floor(s.elapsed / 60)}:${String(Math.floor(s.elapsed % 60)).padStart(2, '0')}`],
    ['Score', String(s.score)],
    ['Best score', String(s.best)],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 148 + i * 34;
    text(ctx, label, x + 70, ry, 16.5, DIM);
    text(ctx, value, x + w - 70, ry, 16.5, INK, 'right', 700);
  });
  text(ctx, 'Press R or ENTER to fly again', W / 2, y + h - 26, 18, GREEN, 'center', 800);
}

export function drawPaused(ctx, W, H) {
  ctx.fillStyle = 'rgba(6,22,38,0.45)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H / 2 - 8, 40, INK, 'center', 800);
  text(ctx, 'P to resume · R to restart the sortie', W / 2, H / 2 + 30, 16, DIM, 'center');
}
