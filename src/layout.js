// Where everything in the timber town stands. Positions are in meters: +x east, -z north.
// The streets are drawn by hand. Halls are then set along them from a fixed seed, so the town is
// the same every time.
import { V, rng } from './math.js';
import { prism } from './world.js';

// The wall round the town, as the corners of their inner face's middle line, going west to east by the north.
export const RING = [[-118, 210], [-166, 152], [-182, 44], [-162, -72], [-106, -160], [-20, -206], [72, -198], [142, -142], [180, -42], [178, 72], [150, 162], [94, 210]];
// Where ice giants come in: glowing caves of ice that broke through the wall at the ends of the lanes.
export const CAVES = [[-104, -136], [130, -122], [-14, -184], [-160, 8], [160, 36]];

// Streets: half their width, then the points they run through.
export const STREETS = [
  [12, [[0, 196], [0, 34]]], // the main street, straight up from the south gate
  [9, [[-20, -14], [-48, -58], [-66, -100], [-104, -136]]],
  [9, [[24, -14], [60, -62], [92, -84], [130, -122]]],
  [9, [[-26, 6], [-70, 14], [-108, 0], [-160, 8]]],
  [9, [[26, 8], [72, 28], [112, 22], [160, 36]]],
  [9, [[-66, -100], [-20, -128], [34, -120], [92, -84]]],
  [9, [[-20, -128], [-14, -184]]],
  [9, [[0, 160], [-60, 150], [-112, 110], [-130, 60], [-108, 0]]],
  [9, [[0, 148], [52, 142], [100, 118], [124, 70], [112, 22]]],
  [9, [[-108, 0], [-122, -62], [-104, -136]]],
  [9, [[112, 22], [142, -40], [130, -122]]],
];
export const SQUARE = { x: 0, z: 4, half: 31 }; // open ground in the middle of town, with a tower at each corner

const toLine = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
// How far a spot is from the nearest street or the square. Below zero is on it.
export const offStreet = (x, z) => { let d = Math.max(Math.abs(x - SQUARE.x), Math.abs(z - SQUARE.z)) - SQUARE.half; for (const [w, p] of STREETS) for (let i = 1; i < p.length; i++) d = Math.min(d, toLine(x, z, p[i - 1], p[i]) - w); return d; };
// How far inside the cliffs a spot is.
export const inValley = (x, z) => { let d = 1e9; RING.forEach(([ax, az], i) => { const [bx, bz] = RING[(i + 1) % RING.length], l = Math.hypot(bx - ax, bz - az); d = Math.min(d, (-(bz - az) * (x - ax) + (bx - ax) * (z - az)) / l); }); return d; };

const foot = (c, grow = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [c.x + c.ax.x * u * (c.w / 2 + grow) + c.az.x * v * (c.d / 2 + grow), c.z + c.ax.z * u * (c.w / 2 + grow) + c.az.z * v * (c.d / 2 + grow)]);
function overlap(a, b, gap) { // do two footprints come closer than `gap`?
  if (Math.hypot(a.x - b.x, a.z - b.z) > Math.hypot(a.w, a.d) / 2 + Math.hypot(b.w, b.d) / 2 + gap) return false;
  const A = foot(a, gap), B = foot(b);
  for (const n of [a.ax, a.az, b.ax, b.az]) { const p = (q) => q.map(([x, z]) => x * n.x + z * n.z), P = p(A), Q = p(B); if (Math.max(...P) < Math.min(...Q) || Math.max(...Q) < Math.min(...P)) return false; }
  return true;
}

export function layTown() {
  const rand = rng(24), pick = (a, b) => a + (b - a) * rand(), houses = [], extras = [], pines = [];
  const free = (c, gap = 1.4) => {
    const e = foot(c), pts = [...e, ...e.map((p, i) => [(p[0] + e[(i + 1) % 4][0]) / 2, (p[1] + e[(i + 1) % 4][1]) / 2]), [c.x, c.z]];
    return pts.every(([x, z]) => offStreet(x, z) > 0.6 && inValley(x, z) > 7) && ![...houses, ...extras].some((o) => overlap(c, o, gap)) && !pines.some((o) => overlap(c, o, 0.5));
  };
  const add = (o, list = houses) => { const c = prism({ tint: rand(), ...o }); list.push(c); return c; };

  pines.push(prism({ kind: 'pine', x: -15.5, z: -38, w: 8.6, d: 8.6, y0: 3, y1: 4.6, roof: 27, taper: true, tint: 0, h: 32, festive: true }));
  // Landmarks round the square, the bell tower at the head of the main street.
  add({ kind: 'bell', x: 1, z: -38, w: 9, d: 9, y1: 35, roof: 13, taper: true });
  add({ kind: 'hall', x: 1, z: -58, yaw: Math.PI / 2, w: 28, d: 17, y1: 12, roof: 12 });
  for (const [x, z] of [[-35.5, 39.5], [35.5, 39.5], [-41, -20], [45, -18]]) add({ kind: 'tower', x, z, w: 6.4, d: 6.4, y1: 28, roof: 7.5, taper: true });
  // A tall log store with a long flat side to the main street, and the sawmill facing it.
  add({ kind: 'store', x: -20.8, z: 94, yaw: Math.PI / 2, w: 36, d: 15, y1: 23, roof: 8 });
  add({ kind: 'store', x: 21.5, z: 116, yaw: Math.PI / 2, w: 26, d: 16, y1: 15, roof: 9 });
  // Lumber cranes swing their long arms over the streets.
  for (const [x, z, a, h, reach] of [[17, 70, 2.9, 37, 24], [-17.5, 143, -0.25, 34, 22], [-62, 34, 0.9, 35, 24], [80, 7, 2.2, 36, 24], [-84, -82, -0.5, 34, 22], [62, -92, 1.1, 35, 24], [104, 142, 2.4, 34, 22], [148, 0, 2.7, 34, 22]]) {
    const c = Math.cos(a), s = -Math.sin(a), at = (u) => ({ x: x + c * u, z: z + s * u });
    add({ kind: 'mast', x, z, yaw: a, w: 2.6, d: 2.6, y1: h }, extras);
    add({ kind: 'jib', ...at(reach / 2 - 3.5), yaw: a, w: reach + 7, d: 1.5, y0: h - 3.4, y1: h - 2 }, extras);
    add({ kind: 'load', ...at(reach - 1.5), yaw: a, w: 1.9, d: 7, y0: h - 13, y1: h - 11.2 }, extras);
  }

  // Halls along both sides of every street, most with their gable to it.
  for (const [half, line] of STREETS) for (const side of [1, -1]) for (const row of [0, 1]) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, nx = -dz * side, nz = dx * side;
    for (let t = row ? 9 : 5; t < l - 2; t += 2.5) for (const k of [1, 0.78, 0.6]) {
      const tall = rand() < 0.3, long = pick(18, 25) * k, wide = pick(11.5, 15) * Math.max(0.8, k), turn = rand() < 0.2 && k === 1, w = long, d = wide, deep = turn ? d : w;
      const out = half + pick(1.2, 2.6) + deep / 2 + row * pick(23, 28), yaw = Math.atan2(-nz, nx) + (turn ? Math.PI / 2 : 0) + pick(-0.05, 0.05);
      const c = { kind: 'hall', x: ax + dx * t + nx * out, z: az + dz * t + nz * out, yaw, w, d, y1: tall ? pick(14, 18) : pick(8.5, 12), roof: d * pick(0.62, 0.8) };
      if (free(prism(c))) { add(c); break; }
    }
  }
  // Chimneys on about half the roofs.
  for (const h of [...houses]) if ((h.kind === 'hall' || h.kind === 'store') && rand() < 0.6) { const u = h.w * pick(-0.28, 0.28), v = h.d * 0.16 * (rand() < 0.5 ? 1 : -1); add({ kind: 'chimney', x: h.x + h.ax.x * u + h.az.x * v, z: h.z + h.ax.z * u + h.az.z * v, yaw: h.yaw, w: 1.6, d: 1.6, y0: h.y1, y1: h.y1 + h.roof + 1.8 }, extras); }
  // Pines fill the gaps: tall ones to hook, right up to the street in places.
  const pine = (x, z, h) => { const c = prism({ kind: 'pine', x, z, yaw: rand() * 1.5, w: h * 0.27, d: h * 0.27, y0: h * 0.12, y1: h * 0.16, roof: h * 0.84, taper: true, tint: rand(), h }); if (free(c, 0.4)) pines.push(c); };
  for (let i = 0; i < 5000 && pines.length < 120; i++) pine(pick(-178, 178), pick(-200, 205), i < 1500 ? pick(20, 31) : pick(13, 20));
  return { houses, extras, pines };
}

// Stops along the streets for giants to walk between, every fifteen meters or so.
export function streetNodes() {
  const nodes = [], find = (x, z, r = 6) => nodes.find((n) => Math.hypot(n.x - x, n.z - z) < r), node = (x, z) => { let n = find(x, z); if (!n) nodes.push(n = { x, z, pos: V(x, 0, z), links: [] }); return n; };
  const join = (a, b) => { if (a !== b && !a.links.includes(b)) { a.links.push(b); b.links.push(a); } };
  const walk = (pts) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 15)); let last = node(...a); for (let k = 1; k <= n; k++) { const m = node(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); join(last, m); last = m; } } };
  for (const [, line] of STREETS) walk(line);
  const { x, z } = SQUARE; for (const p of [[0, 34], [-20, -14], [24, -14], [-26, 6], [26, 8]]) walk([p, [x, z]]); // across the square
  return nodes;
}
