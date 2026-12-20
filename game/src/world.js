// world.js — the Coral Isles archipelago: island heightfield, the ring course,
// the home runway, harbour buildings, lighthouse, trees and drifting clouds.
// Everything is deterministic (seeded hashes), so every pilot flies the same isles.

export const RUNWAY = { x: 0, y: 0, heading: 0, length: 980, width: 64, elevation: 22 };
export const WORLD_RADIUS = 9500;

// Island peaks: centre, radius and height of each gaussian landmass.
const ISLANDS = [
  { x: 0, y: -300, r: 2100, h: 300 },     // home island, flattened around the runway
  { x: 3400, y: 1900, r: 1550, h: 640 },  // Mount Saffron
  { x: -3500, y: 2300, r: 1450, h: 520 }, // Gull Peak
  { x: 1900, y: -3400, r: 1250, h: 360 }, // Turtle Cay
  { x: -2700, y: -2700, r: 1150, h: 300 },
  { x: 5400, y: -900, r: 1050, h: 460 },
  { x: -900, y: 5400, r: 1650, h: 580 },
  { x: 4200, y: 5200, r: 1200, h: 420 },
  { x: -5600, y: -400, r: 1000, h: 380 },
  { x: 800, y: -6200, r: 1300, h: 330 },
];

// Gentle deterministic ridging so slopes are not perfectly smooth cones.
function ridgeNoise(x, y) {
  return Math.sin(x * 0.0016 + Math.sin(y * 0.0011) * 2.1) * 26
       + Math.sin((x + y) * 0.0037) * 11
       + Math.sin(x * 0.011 - y * 0.007) * 3.5;
}

// Terrain height in metres at a world point. Sea level is 0; the seabed is negative.
export function terrainHeight(x, y) {
  let h = -46;
  for (const isle of ISLANDS) {
    const dx = x - isle.x, dy = y - isle.y;
    const d2 = (dx * dx + dy * dy) / (isle.r * isle.r);
    if (d2 < 4.5) h += isle.h * Math.exp(-d2 * 1.55);
  }
  if (h > 4) h += ridgeNoise(x, y) * Math.min(1, h / 220);
  // Flatten a generous apron around the runway so landings have somewhere to happen.
  const rx = x - RUNWAY.x, ry = y - RUNWAY.y;
  const along = Math.abs(ry), across = Math.abs(rx);
  const flat = Math.max(0, 1 - Math.max(0, along - 620) / 700) * Math.max(0, 1 - Math.max(0, across - 150) / 650);
  if (flat > 0) h = h * (1 - flat) + RUNWAY.elevation * flat;
  return h;
}

export function isOverRunway(x, y) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + 6
      && Math.abs(y - RUNWAY.y) <= RUNWAY.length / 2;
}

// The mail-run course: ten rings around the isles, then home to the runway.
// Each ring faces the previous point so a clean line threads them all.
const RING_POINTS = [
  [-1500, -2300, 430], [500, -3300, 560], [2300, -2300, 470], [3300, -300, 640],
  [2600, 1700, 820], [600, 2900, 700], [-1600, 3400, 760], [-3300, 1500, 620],
  [-2900, -700, 480], [-1300, -1500, 380],
];
export function makeRings() {
  return RING_POINTS.map(([x, y, z], i) => {
    const prev = i === 0 ? [-2600, -3600, 500] : RING_POINTS[i - 1];
    const next = i === RING_POINTS.length - 1 ? [0, -1400, 260] : RING_POINTS[i + 1];
    return {
      x, y, z, radius: 96, index: i, taken: false,
      heading: Math.atan2(next[0] - prev[0], next[1] - prev[1]),
    };
  });
}

// Harbour town beside the runway: hangars, houses with lit windows, a lighthouse.
export function makeBuildings() {
  const list = [];
  const rows = [
    { x: -230, y: -330, w: 90, d: 60, h: 26, roof: '#b5542f', wall: '#e8dcc4' },
    { x: -250, y: -120, w: 110, d: 70, h: 32, roof: '#31556e', wall: '#d9e2e6' },
    { x: -220, y: 130, w: 80, d: 55, h: 24, roof: '#b5542f', wall: '#efe3c8' },
    { x: 240, y: -260, w: 70, d: 50, h: 22, roof: '#7a4a63', wall: '#e6d7ce' },
    { x: 265, y: -40, w: 95, d: 62, h: 30, roof: '#31556e', wall: '#dde6dd' },
    { x: 230, y: 220, w: 64, d: 48, h: 20, roof: '#a86a2c', wall: '#f0e6cf' },
    { x: 330, y: 420, w: 52, d: 44, h: 44, roof: '#274b5c', wall: '#cfdde3' }, // control tower
  ];
  for (const b of rows) list.push({ ...b, z: terrainHeight(b.x, b.y) });
  list.push({ lighthouse: true, x: -1050, y: -1250, z: terrainHeight(-1050, -1250), h: 96 });
  return list;
}

// Palm-and-pine scatter: fixed by a hash so trees never swim between frames.
export function treeAt(x, y) {
  const h = terrainHeight(x, y);
  if (h < 14 || h > 330) return null;
  if (Math.abs(x) < 260 && Math.abs(y) < 760) return null; // keep the airfield clear
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  const frac = n - Math.floor(n);
  if (frac < 0.62) return null;
  return { x, y, z: h, size: 15 + frac * 22, palm: h < 90 };
}

export function makeClouds() {
  const clouds = [];
  let seed = 1234567;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 90; i++) {
    clouds.push({
      x: (rand() - 0.5) * 17000, y: (rand() - 0.5) * 17000,
      z: 1250 + rand() * 850, scale: 220 + rand() * 420, puffs: 4 + Math.floor(rand() * 4),
      drift: 4 + rand() * 7,
    });
  }
  return clouds;
}

export function islandList() { return ISLANDS; }
