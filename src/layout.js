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
export const FLANK = 22; // how high the banked timbers beside the gates go
export const POSTS = [[1.6, 3.6], [-WALL_THICK / 2 + 1.2, 3.8]]; // the round posts at the wall's corners: how far in from the wall's middle line, and how thick. The inner ones hardly stick out, so a run along the wall goes round the bend.
export const STAKES = 2.9; // how far the sharpened trunks along the wall's outer edge reach in over the walk
// The way each side of the wall faces, into the town, and the corner before side i, `o` meters in from the wall's middle line.
export const INWARD = RING.map(([ax, az], i) => { const [bx, bz] = RING[(i + 1) % RING.length], l = Math.hypot(bx - ax, bz - az); return V(-(bz - az) / l, 0, (bx - ax) / l); });
export const joint = (i, o) => { const N = RING.length, n = INWARD[i % N], h = dir(n.clone().add(INWARD[(i + N - 1) % N])); return V(RING[i % N][0], 0, RING[i % N][1]).addScaledVector(h, o / h.dot(n)); };
export const SEAGATE = 9; // the one on this side is the harbor's water gate: two towers, a frozen grating between them

// Streets: half their width, then the points they run through.
const curve = (P) => { // a smooth line through these points, in steps of about 13 m, so a row of houses follows a bend instead of turning a sharp corner
  const at = (i) => P[Math.min(P.length - 1, Math.max(0, i))], out = [P[0]];
  for (let i = 1; i < P.length; i++) { const [a, b, c, d] = [at(i - 2), at(i - 1), at(i), at(i + 1)], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 13)); for (let k = 1; k <= n; k++) { const t = k / n, q = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); out.push(k === n ? c : [q(0), q(1)]); } }
  return out;
};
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
].map(([w, p]) => [w, p.length > 2 ? curve(p) : p]);
export const SQUARE = { x: 0, z: 4, half: 31 }; // open ground in the middle of town, with a watch fire at each corner

// The frozen harbor: a bay of bare ice on the east side, up against the wall. The shore runs from the wall's north end of it round to the south end.
export const SHORE = [[176, 80], [150, 60], [128, 54], [98, 50], [74, 58], [60, 82], [58, 110], [66, 138], [82, 158], [104, 168], [130, 168], [150, 159]];
// The burial ground: open snow on the west side with mounds, a ring of standing stones, and pines round the edge.
export const GRAVES = [[-60, -6], [-100, -9], [-113, -58], [-100, -114], [-74, -98], [-54, -52], [-38, -18]], RINGSTONES = { x: -85, z: -46, r: 17 };

// The frame of ice round a cave's mouth, from outside in. o: the middle of the mouth on the wall's face, n: the way out of it.
export const mouth = (o, n) => [[2.1, -0.8, 1], [1.42, 1.0, 0.6], [1, 1.5, 0.4], [0.97, -1.2, 0.5], [0.93, -4, 0.4], [0.84, -7.2, 0.3]].map((q) => arch(o, n, ...q));
export const arch = (o, n, r, d, rough = 0) => [[-1, 0], [-0.98, 0.34], [-0.86, 0.68], [-0.5, 0.92], [0, 1.02], [0.52, 0.93], [0.88, 0.66], [0.99, 0.32], [1, 0]].map(([u, y], k) => o.clone().addScaledVector(V(n.z, 0, -n.x), u * 8.4 * r * (1 + rough * (k % 2 ? 0.09 : -0.03))).addScaledVector(n, d).setY(y * 18.6 * r * (1 + rough * (k % 2 ? 0.08 : -0.04))));
// The rock itself: rows of points, each going up the town's side of the wall, over the top and down the far side. Both what you see and what you bump into come from these.
export function crags() {
  const rand = rng(31), pick = (a, b) => a + (b - a) * rand(), M = 11, H = WALL_HEIGHT, T = WALL_THICK / 2;
  return CRAGS.filter(([side]) => side !== SEAGATE).map(([side, u, w]) => {
    const n = INWARD[side], a = joint(side, 0), ax = dir(joint(side + 1, 0).sub(a));
    return { side, u, w, n, ax, a, rows: Array.from({ length: M + 1 }, (_, i) => { const t = i / M * 2 - 1, env = Math.max(0, 1 - Math.abs(t) ** 2.4), out = Math.cos(t * Math.PI / 2) ** 2, x = u + t * w / 2, crest = 16 + env * (H + pick(-2, 20) - 16) + (Math.abs(t) < 0.75 ? 9 : 0); return [[T + 3 * out - 0.3, -0.5], [T + 2.8 * out - 0.3 + pick(0, 0.5) * out, crest * pick(0.22, 0.3)], [T + 1.9 * out - 0.3, crest * pick(0.52, 0.62)], [T - 1 + env * 0.8, crest * pick(0.8, 0.88)], [pick(-3, 0), crest], [-T - 10 * env - 1, crest * 0.55], [-T - 26 * env - 2, -1]].map(([d, y], j) => a.clone().addScaledVector(ax, x + (j && j < 5 && i && i < M ? pick(-1.4, 1.4) : 0)).addScaledVector(n, d).setY(y)); }) };
  });
}

const toLine = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
// How far a spot is from the nearest street or the square. Below zero is on it.
const REACHES = STREETS.map(([w, p]) => { const X = p.map((q) => q[0]), Z = p.map((q) => q[1]), g = w + 40; return [Math.min(...X) - g, Math.max(...X) + g, Math.min(...Z) - g, Math.max(...Z) + g]; });
export const offStreet = (x, z) => { let d = Math.max(Math.abs(x - SQUARE.x), Math.abs(z - SQUARE.z)) - SQUARE.half; for (const [k, [w, p]] of STREETS.entries()) if (x > REACHES[k][0] && x < REACHES[k][1] && z > REACHES[k][2] && z < REACHES[k][3]) for (let i = 1; i < p.length; i++) d = Math.min(d, toLine(x, z, p[i - 1], p[i]) - w); return d; };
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

export const FRONT = 1.3; // how far the houses' fronts stand back from the street's edge. Every row along a street shares this line, so a wall run carries on from house to house.
export const AHEAD = 12.5; // how far past the end of a wall the way is kept open
export const LANE = 7; // the back lanes and the alleys between blocks: room to run, jump and swing through
export const RAMPART = 9; // open ground between the outermost houses and the great wall
export function layTown(seed = 3) {
  const rand = rng(seed), pick = (a, b) => a + (b - a) * rand(), houses = [], extras = [], pines = [];
  const free = (c, gap = 1, graves = false, wall = RAMPART) => {
    const e = foot(c), pts = [...e, ...e.flatMap((p, i) => [0.25, 0.5, 0.75].map((k) => [p[0] + (e[(i + 1) % 4][0] - p[0]) * k, p[1] + (e[(i + 1) % 4][1] - p[1]) * k])), [c.x, c.z]];
    return pts.every(([x, z]) => inValley(x, z) > WALL_THICK / 2 + wall && offStreet(x, z) > FRONT - 0.25 && offIce(x, z) > 1.5 && (graves || offGraves(x, z) > 0.5)) && ![...houses, ...extras].some((o) => overlap(c, o, gap)) && !pines.some((o) => overlap(c, o, 0.5));
  };
  const add = (o, list = houses) => { const c = prism({ tint: rand(), ...o }); list.push(c); return c; };

  pines.push(prism({ kind: 'pine', x: -15, z: -54, w: 8.6, d: 8.6, y0: 3, y1: 4.6, roof: 27, taper: true, tint: 0, h: 32 }));
  // The great hall at the head of the main street: a longhouse with a tower of stacked roofs in its middle. A log watchtower with
  // a fire on top stands at each corner of the square, and tall runestones along its edge.
  [[34, 0, 9.5, 9.5], [10.6, 9.5, 21, 8], [7, 21, 29, 6.5], [4, 29, 35.5, 12.5]].forEach(([w, y0, y1, roof], i) => add({ kind: 'stave', tier: i, x: 1, z: -38, w, d: i ? w : 15, y0, y1, roof, taper: i > 0 }, i ? extras : houses));
  for (const [x, z] of [[-35.5, 39.5], [35.5, 39.5], [-41, -20], [45, -18]]) add({ kind: 'beacon', x, z, w: 6.4, d: 6.4, y1: 30 });
  for (const [x, z, yaw] of [[-12.5, -23, 0.25], [13.5, -23.5, -0.2], [-22, 29, -0.5], [22, 29.5, 0.55]]) add({ kind: 'stone', x, z, yaw, w: 3.4, d: 1.3, y1: 7.6 }, extras);
  // A tall storehouse with a long flat side to the main street, and the boat shed facing it.
  const stores = [add({ kind: 'store', x: -20.8, z: 94, yaw: Math.PI / 2, w: 36, d: 15, y1: 23, roof: 8 }), add({ kind: 'store', x: 21.3, z: 116, yaw: Math.PI / 2, w: 26, d: 16, y1: 15, roof: 9 })];
  // Two carved gateways stand over the main street, high enough for a giant to walk under. Their posts stand in line with the houses.
  for (const z of [70, 135]) { for (const k of [-1, 1]) add({ kind: 'pillar', x: k * 14.5, z, yaw: k * Math.PI / 2, w: 2.4, d: 2.4, y1: 35 }, extras); add({ kind: 'lintel', x: 0, z, w: 35, d: 1.8, y0: 30.6, y1: 32.6 }, extras); }
  // The harbor: longships locked in the ice with their sails furled, jetties, a tall beacon at the shore and two bergs.
  for (const [x, z, yaw] of [[84, 82, 0.45], [150, 96, 1.25], [137, 134, -0.5], [104, 146, 0.95]]) {
    const c = add({ kind: 'ship', iced: true, x, z, yaw, w: 26, d: 6, y1: 4.4 }, extras); add({ kind: 'mast', x, z, yaw, w: 1.3, d: 1.3, y1: 36 }, extras); add({ kind: 'yard', x, z, yaw: c.yaw + Math.PI / 2, w: 24, d: 1.5, y0: 28.8, y1: 30.6 }, extras);
  }
  for (const [x, z, yaw, w] of [[72, 107, 0, 28], [150, 70, Math.PI / 2, 20], [84, 149, 0.9, 20]]) add({ kind: 'jetty', x, z, yaw, w, d: 4.6, y0: 0.8, y1: 1.5 }, extras);
  add({ kind: 'beacon', x: 60, z: 76, yaw: 0.3, w: 6.4, d: 6.4, y1: 36 }); add({ kind: 'berg', x: 126, z: 118, yaw: 0.5, w: 9, d: 8, y1: 4, roof: 11, taper: true }, extras); add({ kind: 'berg', x: 121, z: 156, yaw: 1.1, w: 9, d: 8, y1: 3, roof: 9, taper: true }, extras);
  // The burial ground: mounds you can run up, and a ring of standing stones round a fire.
  for (const [x, z, yaw, w, h] of [[-90, -92, 0.3, 24, 7.5], [-56, -39, 0.75, 19, 6.5], [-88, -18, -0.15, 19, 5.5]]) add({ kind: 'mound', x, z, yaw, w, d: w * 0.86, y1: 0.4, roof: h, taper: true }, extras);
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.3, h = [15, 11, 13, 10, 16, 12, 10, 14, 11][i]; add({ kind: 'menhir', x: RINGSTONES.x + Math.cos(a) * RINGSTONES.r, z: RINGSTONES.z + Math.sin(a) * RINGSTONES.r, yaw: Math.PI / 2 - a, w: 3.6, d: 2, y1: h }, extras); }

  // Every wall is a way to run. Nothing may stand facing her within `AHEAD` meters of where one ends: the way on has to be open, or a wall she's already in line with, or one turned so little that the run flows along it.
  const ways4 = [], sides = (c) => [[c.ax, c.az, c.w, c.d], [c.az, c.ax, c.d, c.w]].flatMap(([u, v, l, d]) => [1, -1].flatMap((k) => [1, -1].map((e) => ({ x: c.x + u.x * e * l / 2 + v.x * k * (d / 2 + 0.7), z: c.z + u.z * e * l / 2 + v.z * k * (d / 2 + 0.7), dx: u.x * e, dz: u.z * e }))));
  const faces = (w, c) => { // does this run end at a side of `c` that faces it?
    const px = w.x - c.x, pz = w.z - c.z, a = px * c.ax.x + pz * c.ax.z, b = px * c.az.x + pz * c.az.z, da = w.dx * c.ax.x + w.dz * c.ax.z, db = w.dx * c.az.x + w.dz * c.az.z; let t0 = 0, t1 = AHEAD, flat = 0;
    for (const [p, d, h] of [[a, da, c.w / 2 + 0.3], [b, db, c.d / 2 + 0.3]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p) > h) return false; continue; } const n = (-Math.sign(d) * h - p) / d, f = (Math.sign(d) * h - p) / d; if (n > t0) { t0 = n; flat = Math.abs(d); } t1 = Math.min(t1, f); if (t0 > t1) return false; }
    return flat === 0 ? true : flat > 0.45;
  };
  const solids = () => [...houses, ...extras].filter((c) => !c.y0 && !(c.kind === 'stave' && c.tier)), flows = (c, own = true) => !ways4.some((w) => faces(w, c)) && !(own && sides(c).some((w) => solids().some((o) => faces(w, o))));
  const wall = (c) => { ways4.push(...sides(c)); };
  // Where a row can stand: a straight front along `line` from `s` meters down it, `l` long, on one side. It touches the houses' line and never crosses it.
  const ways = STREETS.map(([half, p]) => { const far = [0]; for (let i = 1; i < p.length; i++) far.push(far[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const at = (s) => { let i = 1; while (i < p.length - 1 && far[i] < s) i++; const t = (s - far[i - 1]) / (far[i] - far[i - 1]); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; }; return { half, at, long: far.at(-1) }; });
  const front = ({ half, at }, side, s, l) => {
    const a = at(s), b = at(s + l), n = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / n, uz = (b[1] - a[1]) / n, nx = -uz * side, nz = ux * side; let out = 0; for (let k = 0; k <= 8; k++) { const q = at(s + l * k / 8); out = Math.max(out, (q[0] - a[0]) * nx + (q[1] - a[1]) * nz); }
    return { x: a[0] + nx * (half + FRONT + out), z: a[1] + nz * (half + FRONT + out), ux, uz, nx, nz, l: n };
  };
  // One row of a block: houses side by side with their fronts in one line and their backs in another, `back` meters behind the block's front. Roofs, heights and widths are where they differ.
  const row = (f, back, deep, list) => {
    const wide = deep <= 14.5, made = []; let u = 0;
    while (u < f.l - 1) {
      let w = wide && rand() < 0.55 ? pick(17, 24) : pick(10, 14.5), eave = w > 15; const rest = f.l - u; if (rest - w - 1.2 < 10) { if (rest <= (wide ? 24 : 16)) w = rest; else w = (rest - 1.2) / 2; eave = w > 15; }
      const m = u + w / 2, o = back + deep / 2, tall = rand() < 0.3, along = Math.atan2(-f.uz, f.ux);
      made.push({ kind: 'hall', x: f.x + f.ux * m + f.nx * o, z: f.z + f.uz * m + f.nz * o, yaw: eave ? along : along + Math.PI / 2, w: eave ? w : deep, d: eave ? deep : w, y1: tall ? pick(14, 18) : pick(8.5, 12), roof: Math.min(eave ? deep : w, 15) * pick(0.62, 0.8), tint: rand() }); u += w + 1.2;
    }
    const all = made.map((c) => prism(c)); if (!all.length || !all.every((c) => free(c, list))) return false; const whole = prism({ kind: 'row', x: f.x + f.ux * f.l / 2 + f.nx * (back + deep / 2), z: f.z + f.uz * f.l / 2 + f.nz * (back + deep / 2), yaw: Math.atan2(-f.uz, f.ux), w: f.l, d: deep, y1: 9 }); if (!flows(whole)) return false; houses.push(...all); wall(whole); return true;
  };
  const depth = () => (rand() < 0.5 ? pick(12.5, 14.5) : pick(16, 20)); let last = []; // the rows of the block next door, so back lanes run straight on
  const rows = (f, back, most, was = []) => { for (let n = 0; n < most; n++) { let deep = 0, ok = false; for (const d of [last[n + 1], depth(), 18, 13, 10.5].filter(Boolean)) if (row(f, back, deep = d, LANE - 1)) { ok = true; break; } if (!ok) break; was.push(deep); back += deep + LANE; } last = was; };

  // Longships hauled up for the winter, their masts and yards reaching over the streets, then more watch fires and carved pillars.
  // Each stands in line with the houses, at the free spot nearest to where it is wanted.
  const beside = (x, z, l, d, make) => {
    let best = null, low = 1e9; for (const w of ways) for (const side of [1, -1]) for (let s = 1; s < w.long - l - 1; s += 2) { const f = front(w, side, s, l), cx = f.x + f.ux * f.l / 2 + f.nx * d / 2, cz = f.z + f.uz * f.l / 2 + f.nz * d / 2, far = Math.hypot(cx - x, cz - z); if (far >= low || far > 34) continue; const c = prism(make(cx, cz, Math.atan2(-f.uz, f.ux))); if (free(c, 1.2) && flows(c, l > 20)) { low = far; best = c; } }
    return best;
  };
  for (const [x, z] of [[-62, 32], [78, 10], [62, -92]]) {
    const c = beside(x, z, 26, 6, (x, z, yaw) => ({ kind: 'ship', x, z, yaw, w: 26, d: 6, y1: 4.4, tint: rand() })); if (!c) continue; extras.push(c); wall(c);
    add({ kind: 'mast', x: c.x, z: c.z, yaw: c.yaw, w: 1.3, d: 1.3, y1: 36 }, extras); add({ kind: 'yard', x: c.x, z: c.z, yaw: c.yaw + Math.PI / 2, w: 24, d: 1.5, y0: 28.8, y1: 30.6 }, extras);
  }
  for (const [x, z] of [[-84, -82], [148, 0], [-128, 84]]) { const c = beside(x, z, 5.6, 5.6, (x, z, yaw) => ({ kind: 'beacon', x, z, yaw, w: 5.6, d: 5.6, y1: 32, tint: rand() })); if (c) houses.push(c); }
  add({ kind: 'pillar', x: CLEARING.x, z: CLEARING.z, yaw: 0.6, w: 3, d: 3, y1: 25 }, extras);

  // Blocks of houses along both sides of every street: a front row, then more behind it across a back lane, all ending at the same alleys.
  for (const c of [...stores, houses[0]]) wall(c);
  for (const c of stores) rows({ x: Math.sign(c.x) * 13.3, z: c.z - c.w / 2, ux: 0, uz: 1, nx: Math.sign(c.x), nz: 0, l: c.w }, c.d + LANE, 1); let cabins = 0;
  for (const w of ways) for (const side of [1, -1]) for (let s = 2; s < w.long - 12;) {
    let done = 0; for (const l of [pick(38, 48), 34, 26, 20, 13]) {
      if (s + l > w.long) continue; const f = front(w, side, s, l), mid = [f.x + f.ux * f.l / 2 + f.nx * 8, f.z + f.uz * f.l / 2 + f.nz * 8], woods = offWood(...mid); if (woods < 6 && (l > 13 || cabins >= 2 || woods > -8)) continue;
      let deep = 0; if (![last[0], depth(), 18, 13].some((d) => d && row(f, 0, deep = d, 1))) continue; if (woods < 6) cabins++;
      rows(f, deep + LANE, 2, [deep]); done = l; break;
    }
    if (!done) last = []; s += done ? done + (rand() < 0.6 ? LANE : 1.2) : 1.5;
  }
  // Carved pillars in the alleys, in line with the fronts.
  for (const [x, z] of [[-20, -128], [92, -84], [112, 22], [-108, 0], [100, 118], [-66, -100], [-60, 150], [-48, -58], [60, -62]]) { const c = beside(x, z, 2.2, 2.2, (x, z, yaw) => ({ kind: 'pillar', x, z, yaw, w: 2.2, d: 2.2, y1: 27, tint: rand() })); if (c) extras.push(c); }

  // Most halls have a little roofed smoke hole on the ridge.
  for (const h of [...houses]) if ((h.kind === 'hall' || h.kind === 'store') && rand() < 0.7) { const u = h.w * pick(-0.25, 0.25), top = h.y1 + h.roof; add({ kind: 'vent', x: h.x + h.ax.x * u, z: h.z + h.ax.z * u, yaw: h.yaw, w: 2.8, d: 2, y0: top - 1.4, y1: top + 1, roof: 1 }, extras); }
  // Pines fill the gaps: tall ones to hook, right up to the street in places.
  const pine = (x, z, h, graves) => { const c = prism({ kind: 'pine', x, z, yaw: rand() * 1.5, w: h * 0.27, d: h * 0.27, y0: h * 0.12, y1: h * 0.16, roof: h * 0.84, taper: true, tint: rand(), h }); if (inValley(x, z) > 9 && !ways4.some((w) => faces(w, c)) && free(c, 1.5, graves, 4)) pines.push(c); };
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
