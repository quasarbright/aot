// Where everything in the timber town stands. Positions are in meters: +x east, -z north.
// The streets are drawn by hand. Longhouses are then set along them from a fixed seed, so the town is
// the same every time.
import { V, rng, dir } from './math.js';
import { prism } from './world.js';

// The wall round the town, as the corners of their inner face's middle line, going west to east by the north.
export const RING = [[-118, 210], [-166, 152], [-182, 44], [-162, -72], [-106, -160], [-20, -206], [72, -198], [142, -142], [180, -42], [178, 72], [150, 162], [94, 210]];
// Where ice giants come in: glowing caves of ice that broke through the wall at the ends of the lanes.
export const CAVES = [[-104, -136], [130, -122], [2, -184], [-160, 8], [160, 36]];
export const CAVE = { half: 7.4, high: 19, deep: 7.5 }; // the hole each one leaves in the wall

// Where rock and ice break through the wall: which side of the ring, how far along it, and how wide.
export const CRAGS = [[1, 60, 60], [4, 48, 52], [5, 66, 40], [7, 68, 54], [9, 48, 56]];
export const WALL_HEIGHT = 50, WALL_THICK = 10;
export const STAKES = 2.9; // how far the sharpened trunks along the wall's outer edge reach in over the walk
// The way each side of the wall faces, into the town, and the corner before side i, `o` meters in from the wall's middle line.
export const INWARD = RING.map(([ax, az], i) => { const [bx, bz] = RING[(i + 1) % RING.length], l = Math.hypot(bx - ax, bz - az); return V(-(bz - az) / l, 0, (bx - ax) / l); });
export const joint = (i, o) => { const N = RING.length, n = INWARD[i % N], h = dir(n.clone().add(INWARD[(i + N - 1) % N])); return V(RING[i % N][0], 0, RING[i % N][1]).addScaledVector(h, o / h.dot(n)); };
export const SEAGATE = 9; // the one on this side is the harbor's water gate: two towers, a frozen grating between them

// Streets: half their width, then the points they run through.
export const STREETS = [
  [12, [[0, 196], [0, 34]]], // the main street, straight up from the south gate
  [9, [[-20, -14], [-48, -58], [-66, -100], [-104, -136]]],
  [9, [[24, -14], [60, -62], [92, -84], [130, -122]]],
  [9, [[-26, 6], [-70, 14], [-108, 0], [-160, 8]]],
  [9, [[26, 8], [72, 28], [112, 22], [160, 36]]],
  [9, [[-66, -100], [-20, -128], [34, -120], [92, -84]]],
  [9, [[-20, -128], [2, -184]]],
  [9, [[0, 160], [-60, 150], [-112, 110], [-130, 60], [-108, 0]]],
  [9, [[0, 148], [52, 142], [100, 118], [124, 70], [112, 22]]],
  [9, [[-108, 0], [-122, -62], [-104, -136]]],
  [9, [[112, 22], [142, -40], [130, -122]]],
];
export const SQUARE = { x: 0, z: 4, half: 31 }; // open ground in the middle of town, with a watch fire at each corner

// The frozen harbor: a bay of bare ice on the east side, up against the wall. The shore runs from the wall's north end of it round to the south end.
export const SHORE = [[176, 80], [150, 60], [128, 54], [98, 50], [74, 58], [60, 82], [58, 110], [66, 138], [82, 158], [104, 168], [130, 168], [150, 159]];
// The burial ground: open snow on the west side with mounds, a ring of standing stones, and pines round the edge.
export const GRAVES = [[-60, -6], [-100, -9], [-113, -58], [-100, -114], [-74, -98], [-54, -52], [-38, -18]], RINGSTONES = { x: -85, z: -46, r: 17 };

// The frame of ice round a cave's mouth, from outside in. o: the middle of the mouth on the wall's face, n: the way out of it.
export const mouth = (o, n) => [[1.52, -0.6, 1], [1.4, 1.1, 1], [1, 1.5, 0.4], [0.97, -1.2, 0.5], [0.93, -4, 0.4], [0.84, -7.2, 0.3]].map((q) => arch(o, n, ...q));
export const arch = (o, n, r, d, rough = 0) => [[-1, 0], [-0.98, 0.34], [-0.86, 0.68], [-0.5, 0.92], [0, 1.02], [0.52, 0.93], [0.88, 0.66], [0.99, 0.32], [1, 0]].map(([u, y], k) => o.clone().addScaledVector(V(n.z, 0, -n.x), u * 8.4 * r * (1 + rough * (k % 2 ? 0.09 : -0.03))).addScaledVector(n, d).setY(y * 18.6 * r * (1 + rough * (k % 2 ? 0.08 : -0.04))));
// The rock itself: rows of points, each going up the town's side of the wall, over the top and down the far side. Both what you see and what you bump into come from these.
export function crags() {
  const rand = rng(31), pick = (a, b) => a + (b - a) * rand(), M = 11, H = WALL_HEIGHT, T = WALL_THICK / 2;
  return CRAGS.filter(([side]) => side !== SEAGATE).map(([side, u, w]) => {
    const n = INWARD[side], a = joint(side, 0), ax = dir(joint(side + 1, 0).sub(a));
    return { side, u, w, n, ax, a, rows: Array.from({ length: M + 1 }, (_, i) => { const t = i / M * 2 - 1, env = Math.max(0, 1 - Math.abs(t) ** 2.4), x = u + t * w / 2, crest = 16 + env * (H + pick(-2, 20) - 16) + (Math.abs(t) < 0.75 ? 9 : 0); return [[T + 2.2 * env + 0.4, -0.5], [T + 1.9 * env + pick(0, 1) * env, crest * pick(0.22, 0.3)], [T + 1.2 * env + 0.2, crest * pick(0.52, 0.62)], [T - 1 + env * 0.8, crest * pick(0.8, 0.88)], [pick(-3, 0), crest], [-T - 10 * env - 1, crest * 0.55], [-T - 26 * env - 2, -1]].map(([d, y], j) => a.clone().addScaledVector(ax, x + (j && j < 5 && i && i < M ? pick(-1.4, 1.4) : 0)).addScaledVector(n, d).setY(y)); }) };
  });
}

const toLine = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
// How far a spot is from the nearest street or the square. Below zero is on it.
export const offStreet = (x, z) => { let d = Math.max(Math.abs(x - SQUARE.x), Math.abs(z - SQUARE.z)) - SQUARE.half; for (const [w, p] of STREETS) for (let i = 1; i < p.length; i++) d = Math.min(d, toLine(x, z, p[i - 1], p[i]) - w); return d; };
// How far inside the wall a spot is.
export const inValley = (x, z) => { let d = 1e9; RING.forEach(([ax, az], i) => { const [bx, bz] = RING[(i + 1) % RING.length], l = Math.hypot(bx - ax, bz - az); d = Math.min(d, (-(bz - az) * (x - ax) + (bx - ax) * (z - az)) / l); }); return d; };

// How far outside an open place a spot is, for one whose corners go round like the ones above. Below zero is inside.
const outside = (x, z, P) => { let d = 1e9, odd = false; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; d = Math.min(d, toLine(x, z, a, b)); if ((a[1] > z) !== (b[1] > z) && x < a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) odd = !odd; }); return odd ? -d : d; };
// The wood in the southwest: tall pines on both sides of the lane, with a carved post in a clearing and hardly a house.
export const WOOD = [[-172, 70], [-112, 62], [-78, 92], [-44, 128], [-52, 210], [-118, 210], [-166, 152]], CLEARING = { x: -122, z: 146, r: 13 };
export const offWood = (x, z) => outside(x, z, WOOD);
export const offIce = (x, z) => outside(x, z, SHORE), offGraves = (x, z) => outside(x, z, GRAVES);

const foot = (c, grow = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [c.x + c.ax.x * u * (c.w / 2 + grow) + c.az.x * v * (c.d / 2 + grow), c.z + c.ax.z * u * (c.w / 2 + grow) + c.az.z * v * (c.d / 2 + grow)]);
function overlap(a, b, gap) { // do two footprints come closer than `gap`?
  if (Math.hypot(a.x - b.x, a.z - b.z) > Math.hypot(a.w, a.d) / 2 + Math.hypot(b.w, b.d) / 2 + gap) return false;
  const A = foot(a, gap), B = foot(b);
  for (const n of [a.ax, a.az, b.ax, b.az]) { const p = (q) => q.map(([x, z]) => x * n.x + z * n.z), P = p(A), Q = p(B); if (Math.max(...P) < Math.min(...Q) || Math.max(...Q) < Math.min(...P)) return false; }
  return true;
}

export function layTown() {
  const rand = rng(219), pick = (a, b) => a + (b - a) * rand(), houses = [], extras = [], pines = [];
  const free = (c, gap = 1.4, graves = false) => {
    const e = foot(c), pts = [...e, ...e.map((p, i) => [(p[0] + e[(i + 1) % 4][0]) / 2, (p[1] + e[(i + 1) % 4][1]) / 2]), [c.x, c.z]];
    return pts.every(([x, z]) => offStreet(x, z) > 0.6 && inValley(x, z) > 7 && offIce(x, z) > 1.5 && (graves || offGraves(x, z) > 0.5)) && ![...houses, ...extras].some((o) => overlap(c, o, gap)) && !pines.some((o) => overlap(c, o, 0.5));
  };
  const add = (o, list = houses) => { const c = prism({ tint: rand(), ...o }); list.push(c); return c; };

  pines.push(prism({ kind: 'pine', x: -15, z: -52.5, w: 8.6, d: 8.6, y0: 3, y1: 4.6, roof: 27, taper: true, tint: 0, h: 32 }));
  // The great hall at the head of the main street: a longhouse with a tower of stacked roofs in its middle. A log watchtower with
  // a fire on top stands at each corner of the square, and tall runestones along its edge.
  [[34, 0, 9.5, 9.5], [10.6, 9.5, 21, 8], [7, 21, 29, 6.5], [4, 29, 35.5, 12.5]].forEach(([w, y0, y1, roof], i) => add({ kind: 'stave', tier: i, x: 1, z: -38, w, d: i ? w : 15, y0, y1, roof, taper: i > 0 }, i ? extras : houses));
  add({ kind: 'hall', x: 1, z: -61, yaw: Math.PI / 2, w: 28, d: 17, y1: 12, roof: 12 });
  for (const [x, z] of [[-35.5, 39.5], [35.5, 39.5], [-41, -20], [45, -18]]) add({ kind: 'beacon', x, z, w: 6.4, d: 6.4, y1: 30 });
  for (const [x, z, yaw] of [[-12.5, -23, 0.25], [13.5, -23.5, -0.2], [-22, 29, -0.5], [22, 29.5, 0.55]]) add({ kind: 'stone', x, z, yaw, w: 3.4, d: 1.3, y1: 7.6 }, extras);
  // A tall storehouse with a long flat side to the main street, and the boat shed facing it.
  add({ kind: 'store', x: -20.8, z: 94, yaw: Math.PI / 2, w: 36, d: 15, y1: 23, roof: 8 });
  add({ kind: 'store', x: 21.5, z: 116, yaw: Math.PI / 2, w: 26, d: 16, y1: 15, roof: 9 });
  // Two carved gateways stand over the main street, high enough for a giant to walk under.
  for (const z of [70, 135]) { for (const k of [-1, 1]) add({ kind: 'pillar', x: k * 14.4, z, yaw: k * Math.PI / 2, w: 2.4, d: 2.4, y1: 35 }, extras); add({ kind: 'lintel', x: 0, z, w: 35, d: 1.8, y0: 30.6, y1: 32.6 }, extras); }
  // The harbor: longships locked in the ice with their sails furled, jetties, a tall beacon at the shore and two bergs.
  for (const [x, z, yaw] of [[84, 82, 0.45], [150, 96, 1.25], [137, 134, -0.5], [104, 146, 0.95]]) {
    const c = add({ kind: 'ship', iced: true, x, z, yaw, w: 26, d: 6, y1: 4.4 }, extras); add({ kind: 'mast', x, z, yaw, w: 1.3, d: 1.3, y1: 36 }, extras); add({ kind: 'yard', x, z, yaw: c.yaw + Math.PI / 2, w: 24, d: 1.5, y0: 28.8, y1: 30.6 }, extras);
  }
  for (const [x, z, yaw, w] of [[72, 107, 0, 28], [150, 70, Math.PI / 2, 20], [84, 149, 0.9, 20]]) add({ kind: 'jetty', x, z, yaw, w, d: 4.6, y0: 0.8, y1: 1.5 }, extras);
  add({ kind: 'beacon', x: 60, z: 76, yaw: 0.3, w: 6.4, d: 6.4, y1: 36 }); add({ kind: 'berg', x: 145, z: 153, yaw: 0.5, w: 9, d: 8, y1: 4, roof: 11, taper: true }, extras); add({ kind: 'berg', x: 121, z: 156, yaw: 1.1, w: 9, d: 8, y1: 3, roof: 9, taper: true }, extras);
  // The burial ground: mounds you can run up, and a ring of standing stones round a fire.
  for (const [x, z, yaw, w, h] of [[-90, -92, 0.3, 24, 7.5], [-56, -39, 0.75, 19, 6.5], [-88, -18, -0.15, 19, 5.5]]) add({ kind: 'mound', x, z, yaw, w, d: w * 0.86, y1: 0.4, roof: h, taper: true }, extras);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.3, h = [15, 11, 13, 10, 16, 12, 10, 14, 11][i]; add({ kind: 'menhir', x: RINGSTONES.x + Math.cos(a) * RINGSTONES.r, z: RINGSTONES.z + Math.sin(a) * RINGSTONES.r, yaw: Math.PI / 2 - a, w: 3.6, d: 2, y1: h }, extras); }
  // Longships hauled up for the winter, their masts and yards reaching over the streets, then more watch fires
  // and carved pillars. Each takes the free spot beside a street nearest to where it is wanted.
  const beside = (x, z, make) => {
    let best = null, low = 1e9; for (const [, p] of STREETS) for (let i = 1; i < p.length; i++) { const d = toLine(x, z, p[i - 1], p[i]); if (d < low) { low = d; best = Math.atan2(-(p[i][1] - p[i - 1][1]), p[i][0] - p[i - 1][0]); } }
    const spots = []; for (let u = -26; u <= 26; u += 2) for (let v = -26; v <= 26; v += 2) spots.push([x + u, z + v, u * u + v * v]);
    for (const [a, b] of spots.sort((p, q) => p[2] - q[2])) { const c = prism(make(a, b, best)); if (offStreet(a, b) < c.d / 2 + 3 && free(c, 1.2)) return c; }
    return null;
  };
  for (const [x, z] of [[-62, 32], [78, 10], [62, -92]]) {
    const c = beside(x, z, (x, z, yaw) => ({ kind: 'ship', x, z, yaw, w: 26, d: 6, y1: 4.4, tint: rand() })); if (!c) continue; extras.push(c);
    add({ kind: 'mast', x: c.x, z: c.z, yaw: c.yaw, w: 1.3, d: 1.3, y1: 36 }, extras); add({ kind: 'yard', x: c.x, z: c.z, yaw: c.yaw + Math.PI / 2, w: 24, d: 1.5, y0: 28.8, y1: 30.6 }, extras);
  }
  for (const [x, z] of [[-84, -82], [148, 0], [-128, 84]]) { const c = beside(x, z, (x, z, yaw) => ({ kind: 'beacon', x, z, yaw, w: 5.6, d: 5.6, y1: 32, tint: rand() })); if (c) houses.push(c); }
  for (const [x, z] of [[-20, -128], [92, -84], [112, 22], [-108, 0], [100, 118], [-66, -100], [-60, 150], [-48, -58], [60, -62]]) { const c = beside(x, z, (x, z, yaw) => ({ kind: 'pillar', x, z, yaw, w: 2.2, d: 2.2, y1: 27, tint: rand() })); if (c) extras.push(c); }

  add({ kind: 'pillar', x: CLEARING.x, z: CLEARING.z, yaw: 0.6, w: 3, d: 3, y1: 25 }, extras); let cabins = 0;
  // Halls along both sides of every street, most with their gable to it.
  for (const [half, line] of STREETS) for (const side of [1, -1]) for (const row of [0, 1]) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, nx = -dz * side, nz = dx * side;
    for (let t = row ? 9 : 5; t < l - 2; t += 2.5) for (const k of [1, 0.78, 0.6]) {
      const tall = rand() < 0.3, long = pick(18, 25) * k, wide = pick(11.5, 15) * Math.max(0.8, k), turn = rand() < 0.2 && k === 1, w = long, d = wide, deep = turn ? d : w;
      const out = half + pick(1.2, 2.6) + deep / 2 + row * pick(23, 28), yaw = Math.atan2(-nz, nx) + (turn ? Math.PI / 2 : 0) + pick(-0.05, 0.05);
      const c = { kind: 'hall', x: ax + dx * t + nx * out, z: az + dz * t + nz * out, yaw, w, d, y1: tall ? pick(14, 18) : pick(8.5, 12), roof: d * pick(0.62, 0.8) };
      if (offWood(c.x, c.z) < 4 && !(offWood(c.x, c.z) < -8 && cabins < 3 && k === 0.6 && cabins++ < 3)) continue; // the wood keeps a cabin or two
      if (free(prism(c))) { add(c); break; }
    }
  }
  // Most halls have a little roofed smoke hole on the ridge.
  for (const h of [...houses]) if ((h.kind === 'hall' || h.kind === 'store') && rand() < 0.7) { const u = h.w * pick(-0.25, 0.25), top = h.y1 + h.roof; add({ kind: 'vent', x: h.x + h.ax.x * u, z: h.z + h.ax.z * u, yaw: h.yaw, w: 2.8, d: 2, y0: top - 1.4, y1: top + 1, roof: 1 }, extras); }
  // Pines fill the gaps: tall ones to hook, right up to the street in places.
  const pine = (x, z, h, graves) => { const c = prism({ kind: 'pine', x, z, yaw: rand() * 1.5, w: h * 0.27, d: h * 0.27, y0: h * 0.12, y1: h * 0.16, roof: h * 0.84, taper: true, tint: rand(), h }); if (free(c, 0.4, graves)) pines.push(c); };
  for (let i = 0, n = 0; i < 900 && n < 17; i++) { const x = pick(-116, -36), z = pick(-116, -4), d = offGraves(x, z), was = pines.length; if (d < -1 && d > -9 && Math.hypot(x - RINGSTONES.x, z - RINGSTONES.z) > RINGSTONES.r + 7) { pine(x, z, pick(22, 32), true); n += pines.length - was; } }
  for (let i = 0, top = pines.length + 52; i < 3000 && pines.length < top; i++) { const x = pick(-172, -44), z = pick(62, 208); if (offWood(x, z) < -1 && Math.hypot(x - CLEARING.x, z - CLEARING.z) > CLEARING.r && !pines.some((o) => Math.hypot(o.x - x, o.z - z) < 8.5)) pine(x, z, pick(21, 35)); }
  for (let i = 0; i < 5000 && pines.length < 158; i++) pine(pick(-178, 178), pick(-200, 205), i < 1500 ? pick(20, 31) : pick(13, 20));
  // Tall carved pillars inside the square, so you can hook your way in from any street.
  for (const [x, z] of [[-17, 24], [17, 24], [-29, -6], [30, -5]]) add({ kind: 'pillar', x, z, w: 2.4, d: 2.4, y1: 30 }, extras);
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
