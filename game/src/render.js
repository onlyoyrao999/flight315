// render.js — the Coral Isles in pseudo-3D: a projected heightfield of islands
// and lagoon, the lit home runway, harbour buildings, clouds, trees and the
// glowing ring course, all drawn with plain Canvas 2D and a hand-rolled camera.

import { terrainHeight, treeAt, RUNWAY, islandList } from './world.js';
import { nextRing } from './flight.js';

export const PALETTES = {
  day: {
    skyTop: '#2e7fc4', skyMid: '#79b8e0', horizon: '#cfe9f2', sea: '#1d6f96', seaDeep: '#155a80',
    sand: '#ecd9a3', grass: '#5da653', grassDry: '#93b95c', rock: '#8a7a68', peak: '#e8e4da',
    fog: [198, 228, 240], sun: '#fff3c4', sunGlow: 'rgba(255,240,180,0.55)',
  },
  dusk: {
    skyTop: '#2c3a6e', skyMid: '#b85c7a', horizon: '#ffb26b', sea: '#2c5a7c', seaDeep: '#1d4062',
    sand: '#e0b98a', grass: '#4d7a52', grassDry: '#7d8f55', rock: '#6e5a58', peak: '#d9c8c4',
    fog: [240, 178, 140], sun: '#ffd9a0', sunGlow: 'rgba(255,170,90,0.65)',
  },
};

function hexRgb(colour) {
  if (colour.startsWith('rgb')) return colour.match(/\d+/g).slice(0, 3).map(Number);
  return [parseInt(colour.slice(1, 3), 16), parseInt(colour.slice(3, 5), 16), parseInt(colour.slice(5, 7), 16)];
}
function mix(a, b, t) {
  const ca = Array.isArray(a) ? a : hexRgb(a), cb = Array.isArray(b) ? b : hexRgb(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
  return `rgb(${r},${g},${bl})`;
}
function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

// Camera basis from the plane's heading/pitch/bank, pulled back for chase view.
export function makeCamera(s, width, height, time) {
  const view = s.view;
  const back = view === 'chase' ? 52 : view === 'wing' ? 30 : 0;
  const lift = view === 'chase' ? 15 : view === 'wing' ? 7 : 3.4;
  const side = view === 'wing' ? 34 : 0;
  const fx = Math.sin(s.heading), fy = Math.cos(s.heading);
  const rx = Math.cos(s.heading), ry = -Math.sin(s.heading);
  const shakeX = s.shake > 0.02 ? Math.sin(time * 47) * s.shake * 2.2 : 0;
  const shakeY = s.shake > 0.02 ? Math.cos(time * 53) * s.shake * 1.8 : 0;
  const cam = {
    x: s.x - fx * back + rx * side, y: s.y - fy * back + ry * side, z: s.z + lift,
    heading: s.heading + (view === 'wing' ? -0.5 : 0),
    pitch: s.pitch * 0.82 - (view === 'chase' ? 0.045 : 0),
    bank: s.bank * (view === 'cockpit' ? 0.92 : 0.55),
    width, height, focal: height * 1.02, shakeX, shakeY,
  };
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  cam.fwd = [Math.sin(cam.heading) * cp, Math.cos(cam.heading) * cp, sp];
  cam.right = [Math.cos(cam.heading), -Math.sin(cam.heading), 0];
  cam.up = [
    cam.right[1] * cam.fwd[2] - cam.right[2] * cam.fwd[1],
    cam.right[2] * cam.fwd[0] - cam.right[0] * cam.fwd[2],
    cam.right[0] * cam.fwd[1] - cam.right[1] * cam.fwd[0],
  ];
  return cam;
}

// Project a world point; null when behind the camera. Bank rolls the image.
export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
  if (cz < 4) return null;
  let cx = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
  let cy = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
  const cb = Math.cos(cam.bank), sb = Math.sin(cam.bank);
  const rolledX = cx * cb - cy * sb, rolledY = cx * sb + cy * cb;
  cx = rolledX; cy = rolledY;
  return {
    x: cam.width / 2 + (cx / cz) * cam.focal + cam.shakeX,
    y: cam.height / 2 - (cy / cz) * cam.focal + cam.shakeY,
    cz, scale: cam.focal / cz,
  };
}

function drawSky(ctx, s, cam, pal, time) {
  const { width: W, height: H } = cam;
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, pal.skyTop); grad.addColorStop(0.52, pal.skyMid); grad.addColorStop(0.78, pal.horizon);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  // Sun: fixed over the western isles, slides across the sky as you turn.
  const sunBearing = s.palette === 'dusk' ? -1.85 : -0.9;
  let rel = sunBearing - s.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  if (Math.abs(rel) < 1.5) {
    const sx = W / 2 + Math.tan(rel) * cam.focal;
    const sy = H * (s.palette === 'dusk' ? 0.52 : 0.2) + Math.tan(cam.pitch) * cam.focal * 0.7;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190);
    glow.addColorStop(0, pal.sunGlow); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(sx - 200, sy - 200, 400, 400);
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sx, sy, s.palette === 'dusk' ? 34 : 26, 0, Math.PI * 2); ctx.fill();
  }
  if (s.palette === 'dusk') {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 70; i++) {
      const sx = hash2(i, 7) * W, sy = hash2(i, 13) * H * 0.34;
      ctx.globalAlpha = 0.25 + hash2(i, 29) * 0.6;
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
  }
  // Sea sheet to the horizon, rolled with the bank, under the terrain mesh.
  const horizonY = H / 2 + Math.tan(cam.pitch) * cam.focal;
  ctx.save();
  ctx.translate(W / 2, horizonY); ctx.rotate(cam.bank);
  const seaGrad = ctx.createLinearGradient(0, 0, 0, H);
  seaGrad.addColorStop(0, mix(pal.sea, pal.horizon, 0.45)); seaGrad.addColorStop(1, pal.seaDeep);
  ctx.fillStyle = seaGrad;
  ctx.fillRect(-W, 0, W * 2, H * 1.6);
  ctx.restore();
}

// The island mesh: a fan of quads in front of the camera, far rows painted first.
function drawTerrain(ctx, s, cam, pal, time) {
  const rows = [];
  const ROWS = 46, COLS = 54;
  for (let i = 0; i <= ROWS; i++) {
    const dist = 55 * Math.pow(1.135, i); // 55 m out to about 11 km
    const row = [];
    const fx = Math.sin(cam.heading), fy = Math.cos(cam.heading);
    const rx = Math.cos(cam.heading), ry = -Math.sin(cam.heading);
    for (let j = 0; j <= COLS; j++) {
      const lateral = (j / COLS - 0.5) * 2.5 * dist;
      const wx = cam.x + fx * dist + rx * lateral;
      const wy = cam.y + fy * dist + ry * lateral;
      const h = terrainHeight(wx, wy);
      row.push({ wx, wy, h, p: project(cam, wx, wy, Math.max(h, 0)), dist });
    }
    rows.push(row);
  }
  for (let i = ROWS - 1; i >= 0; i--) {
    for (let j = 0; j < COLS; j++) {
      const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const h = (a.h + b.h + c.h + d.h) / 4;
      const slope = Math.abs(a.h - c.h) / Math.max(30, a.dist * 0.14);
      let colour;
      if (h < 2.5) {
        const sparkle = hash2(Math.round(a.wx / 160), Math.round(a.wy / 160));
        colour = mix(pal.seaDeep, pal.sea, 0.35 + sparkle * 0.5 + Math.sin(time * 1.4 + sparkle * 9) * 0.08);
        if (h > -14) colour = mix(colour, '#3fa8a0', 0.55); // turquoise shallows
      } else if (h < 16) colour = pal.sand;
      else if (h < 240) colour = mix(pal.grass, pal.grassDry, Math.min(1, h / 240) * 0.8 + hash2(a.wx, a.wy) * 0.18);
      else if (h < 430) colour = mix(pal.grassDry, pal.rock, (h - 240) / 190);
      else colour = mix(pal.rock, pal.peak, Math.min(1, (h - 430) / 260));
      if (slope > 0.55 && h >= 16) colour = mix(colour, pal.rock, Math.min(0.75, slope - 0.4));
      const fogT = Math.min(0.82, Math.max(0, (a.dist - 1600) / 8500));
      ctx.fillStyle = mix(colour, pal.fog, fogT);
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
}

function poly(ctx, points, fill) {
  if (points.some((p) => !p)) return false;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath(); ctx.fill();
  return true;
}

function drawRunway(ctx, s, cam, time) {
  const { x, y, length: L, width: Wd, elevation: z } = RUNWAY;
  const corners = [
    project(cam, x - Wd / 2, y - L / 2, z + 1), project(cam, x + Wd / 2, y - L / 2, z + 1),
    project(cam, x + Wd / 2, y + L / 2, z + 1), project(cam, x - Wd / 2, y + L / 2, z + 1),
  ];
  if (!poly(ctx, corners, '#3c4148')) return;
  // Threshold piano keys, centreline dashes and edge lights, all projected.
  ctx.fillStyle = '#f4f1e6';
  for (let i = -2; i <= 2; i++) {
    poly(ctx, [
      project(cam, x + i * 11 - 3.4, y - L / 2 + 14, z + 1.6), project(cam, x + i * 11 + 3.4, y - L / 2 + 14, z + 1.6),
      project(cam, x + i * 11 + 3.4, y - L / 2 + 74, z + 1.6), project(cam, x + i * 11 - 3.4, y - L / 2 + 74, z + 1.6),
    ], '#f4f1e6');
  }
  for (let d = -L / 2 + 120; d < L / 2 - 60; d += 92) {
    poly(ctx, [
      project(cam, x - 2.2, y + d, z + 1.6), project(cam, x + 2.2, y + d, z + 1.6),
      project(cam, x + 2.2, y + d + 44, z + 1.6), project(cam, x - 2.2, y + d + 44, z + 1.6),
    ], '#f8f5ea');
  }
  const num = project(cam, x, y - L / 2 + 128, z + 2);
  if (num && num.cz < 2600) {
    ctx.save(); ctx.translate(num.x, num.y);
    ctx.font = `700 ${Math.max(9, num.scale * 34)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(244,241,230,0.92)';
    ctx.fillText('36', 0, 0); ctx.restore();
  }
  // Edge + approach lights: amber jewels, brighter at dusk, chasing toward the threshold.
  for (let d = -L / 2 - 260; d <= L / 2; d += 65) {
    const chase = (Math.floor(time * 3 + d / 65) % 4 === 0);
    for (const side of [-1, 1]) {
      const p = project(cam, x + side * (Wd / 2 + 7), y + d, z + 3);
      if (!p || p.cz > 5200) continue;
      const r = Math.max(1.3, Math.min(5, p.scale * 2.6));
      ctx.fillStyle = d < -L / 2 ? (chase ? '#7df0ff' : '#2b7d94') : '#ffc46b';
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = s.palette === 'dusk' ? 12 : 5;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
}

function drawBuilding(ctx, cam, b, pal) {
  if (b.lighthouse) {
    const base = project(cam, b.x, b.y, b.z);
    if (!base || base.cz > 7000) return;
    const w = Math.max(2, base.scale * 13);
    for (let i = 0; i < 5; i++) {
      const lo = project(cam, b.x, b.y, b.z + (b.h / 5) * i);
      const hi = project(cam, b.x, b.y, b.z + (b.h / 5) * (i + 1));
      if (!lo || !hi) return;
      ctx.fillStyle = i % 2 ? '#f2ede2' : '#c94f3d';
      const ww = w * (1 - i * 0.09);
      ctx.fillRect(lo.x - ww / 2, hi.y, ww, lo.y - hi.y + 1);
    }
    const lamp = project(cam, b.x, b.y, b.z + b.h + 6);
    if (lamp) {
      ctx.fillStyle = '#ffe9a8'; ctx.shadowColor = '#ffd76b'; ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(lamp.x, lamp.y, Math.max(2, lamp.scale * 5), 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    return;
  }
  const hw = b.w / 2, hd = b.d / 2, z0 = b.z, z1 = b.z + b.h;
  const c = [
    [b.x - hw, b.y - hd], [b.x + hw, b.y - hd], [b.x + hw, b.y + hd], [b.x - hw, b.y + hd],
  ];
  const lo = c.map(([x, y]) => project(cam, x, y, z0));
  const hi = c.map(([x, y]) => project(cam, x, y, z1));
  if (lo.some((p) => !p) || hi.some((p) => !p) || lo[0].cz > 6500) return;
  poly(ctx, [lo[0], lo[1], hi[1], hi[0]], mix(b.wall, pal.fog, 0.08));
  poly(ctx, [lo[1], lo[2], hi[2], hi[1]], mix(b.wall, '#000000', 0.22));
  poly(ctx, [lo[3], lo[0], hi[0], hi[3]], mix(b.wall, '#000000', 0.12));
  poly(ctx, hi, b.roof);
  // Lit windows on the south wall.
  ctx.fillStyle = '#ffd98a';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const p = project(cam, b.x - hw + (i + 0.7) * (b.w / 4.4), b.y - hd - 1, z0 + b.h * (0.35 + j * 0.34));
    if (p) ctx.fillRect(p.x - Math.max(1, p.scale * 2.4), p.y - Math.max(1, p.scale * 3), Math.max(2, p.scale * 4.8), Math.max(2, p.scale * 6));
  }
}

function drawTrees(ctx, s, cam, pal) {
  const step = 150, range = 1750;
  const gx = Math.round(s.x / step), gy = Math.round(s.y / step);
  const trees = [];
  for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
    const wx = (gx + i) * step + (hash2(gx + i, gy + j) - 0.5) * 70;
    const wy = (gy + j) * step + (hash2(gy + j, gx + i) - 0.5) * 70;
    if (Math.hypot(wx - s.x, wy - s.y) > range) continue;
    const tree = treeAt(wx, wy);
    if (tree) trees.push(tree);
  }
  trees.sort((a, b) => Math.hypot(b.x - cam.x, b.y - cam.y) - Math.hypot(a.x - cam.x, a.y - cam.y));
  for (const tree of trees) {
    const base = project(cam, tree.x, tree.y, tree.z);
    const top = project(cam, tree.x, tree.y, tree.z + tree.size);
    if (!base || !top || base.cz > 2400) continue;
    ctx.strokeStyle = '#5d4630'; ctx.lineWidth = Math.max(1, base.scale * 1.6);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    const r = Math.max(2, base.scale * tree.size * 0.52);
    if (tree.palm) {
      ctx.strokeStyle = mix('#3e9e57', pal.fog, 0.1); ctx.lineWidth = Math.max(1, base.scale * 1.3);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + hash2(tree.x, tree.y) * 3;
        ctx.beginPath(); ctx.moveTo(top.x, top.y);
        ctx.quadraticCurveTo(top.x + Math.cos(a) * r, top.y + Math.sin(a) * r * 0.4 - r * 0.35,
                             top.x + Math.cos(a) * r * 1.25, top.y + Math.abs(Math.sin(a)) * r * 0.55);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = mix('#2f7d46', pal.fog, Math.min(0.5, base.cz / 4200));
      ctx.beginPath(); ctx.arc(top.x, top.y - r * 0.3, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = mix('#46a35c', pal.fog, Math.min(0.5, base.cz / 4200));
      ctx.beginPath(); ctx.arc(top.x - r * 0.3, top.y - r * 0.55, r * 0.62, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawRings(ctx, s, cam, time) {
  const active = nextRing(s);
  const ordered = [...s.rings].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.y - cam.y, b.z - cam.z) - Math.hypot(a.x - cam.x, a.y - cam.y, a.z - cam.z));
  for (const ring of ordered) {
    const centre = project(cam, ring.x, ring.y, ring.z);
    if (!centre || centre.cz > 9000) continue;
    const isActive = ring === active;
    // Light pillar so the next ring can be found from across the archipelago.
    if (isActive) {
      const foot = project(cam, ring.x, ring.y, Math.max(terrainHeight(ring.x, ring.y), 0));
      if (foot) {
        ctx.strokeStyle = 'rgba(255,196,64,0.34)';
        ctx.lineWidth = Math.max(2, centre.scale * 7);
        ctx.beginPath(); ctx.moveTo(foot.x, foot.y); ctx.lineTo(centre.x, centre.y); ctx.stroke();
      }
    }
    const rx = Math.cos(ring.heading), ry = -Math.sin(ring.heading);
    const pulse = isActive ? 1 + Math.sin(time * 4.2) * 0.035 : 1;
    const points = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const px = ring.x + rx * Math.cos(a) * ring.radius * pulse;
      const py = ring.y + ry * Math.cos(a) * ring.radius * pulse;
      const pz = ring.z + Math.sin(a) * ring.radius * pulse;
      points.push(project(cam, px, py, pz));
    }
    const colour = ring.taken ? 'rgba(110,230,160,0.5)' : isActive ? '#ffc440' : 'rgba(84,220,230,0.78)';
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(1.6, centre.scale * (isActive ? 7.5 : 4.5));
    ctx.shadowColor = colour; ctx.shadowBlur = isActive ? 16 : 7;
    ctx.beginPath();
    let pen = false;
    for (const p of points) {
      if (!p) { pen = false; continue; }
      if (!pen) { ctx.moveTo(p.x, p.y); pen = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke(); ctx.shadowBlur = 0;
    // Corner beacons on the active ring.
    if (isActive) {
      ctx.fillStyle = '#fff2cf';
      for (let k = 0; k < 4; k++) {
        const p = points[k * 10];
        if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, centre.scale * 4), 0, Math.PI * 2); ctx.fill(); }
      }
    }
  }
}

function drawClouds(ctx, s, cam, pal, time) {
  const sorted = [...s.clouds].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.y - cam.y) - Math.hypot(a.x - cam.x, a.y - cam.y));
  for (const cloud of sorted) {
    const cx = cloud.x + ((time * cloud.drift) % 4000) - 2000;
    const p = project(cam, cx, cloud.y, cloud.z);
    if (!p || p.cz > 12000 || p.cz < 650) continue;
    const w = cloud.scale * p.scale;
    if (w < 8 || p.x < -w * 2 || p.x > cam.width + w * 2 || p.y < -w || p.y > cam.height + w) continue;
    const alpha = Math.min(0.62, 300 / p.cz + 0.16) * (s.palette === 'dusk' ? 0.8 : 1);
    for (let i = 0; i < cloud.puffs; i++) {
      const ox = (hash2(cloud.x, i) - 0.5) * w * 1.5;
      const oy = (hash2(cloud.y, i) - 0.5) * w * 0.34;
      const r = w * (0.34 + hash2(i, cloud.x) * 0.3);
      const g = ctx.createRadialGradient(p.x + ox, p.y + oy - r * 0.25, r * 0.1, p.x + ox, p.y + oy, r);
      const tint = s.palette === 'dusk' ? '255,205,190' : '255,255,255';
      g.addColorStop(0, `rgba(${tint},${alpha})`);
      g.addColorStop(0.75, `rgba(${tint},${alpha * 0.55})`);
      g.addColorStop(1, `rgba(${tint},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy, r * 1.35, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawPlaneShadow(ctx, s, cam) {
  const ground = Math.max(terrainHeight(s.x, s.y), 0);
  const p = project(cam, s.x, s.y, ground + 1.5);
  if (!p) return;
  const alt = Math.max(0, s.z - ground);
  const r = Math.max(3, p.scale * 15) * (1 + alt / 900);
  ctx.fillStyle = `rgba(10,30,40,${Math.max(0.05, 0.34 - alt / 2600)})`;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 1.5, r * 0.42, -s.bank * 0.4, 0, Math.PI * 2); ctx.fill();
}

// Paint the whole world (everything except the aircraft and the HUD).
export function drawWorld(ctx, s, cam, time, buildings) {
  const pal = PALETTES[s.palette] || PALETTES.day;
  drawSky(ctx, s, cam, pal, time);
  drawTerrain(ctx, s, cam, pal, time);
  drawRunway(ctx, s, cam, time);
  const sorted = [...buildings].sort((a, b) =>
    Math.hypot(b.x - cam.x, b.y - cam.y) - Math.hypot(a.x - cam.x, a.y - cam.y));
  for (const b of sorted) drawBuilding(ctx, cam, b, pal);
  drawTrees(ctx, s, cam, pal);
  drawPlaneShadow(ctx, s, cam);
  drawRings(ctx, s, cam, time);
  drawClouds(ctx, s, cam, pal, time);
  return pal;
}

export { islandList };
