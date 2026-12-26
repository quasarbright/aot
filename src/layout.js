// Where everything in the timber town stands. Positions are in meters: +x east, -z north.
// The streets are drawn by hand. The houses along them are set out by tools/lay-town.mjs.
import { V, rng, dir } from './math.js';
import { prism } from './world.js';
import { PLAN } from './town-plan.js';

// The wall round the town, as the corners of their inner face's middle line, going west to east by the north.
export const RING = [[-146, 189], [-166, 152], [-182, 44], [-162, -72], [-106, -160], [-20, -206], [72, -198], [142, -142], [180, -42], [178, 72], [150, 162], [123, 193], [85, 210], [-110, 210]]; // no bend sharper than 34 degrees, so a run goes round it
// Where ice giants turn up, at the foot of the wall at the ends of the lanes, always while you can't see it.
export const ENTRIES = [[-104, -136], [130, -122], [2, -184], [-160, 8], [160, 36]];

// Where rock and ice break through the wall: which side of the ring, how far along it, and how wide.
export const CRAGS = [[1, 60, 60], [4, 48, 52], [5, 66, 40], [7, 68, 54], [9, 48, 56]];
export const WALL_HEIGHT = 50, WALL_THICK = 10;
export const POST = [-WALL_THICK / 2 + 1.2, 3.8]; // the round post at each of the wall's outer corners: how far in from the wall's middle line, and how thick
export const STAKES = 2.9; // how far the sharpened trunks along the wall's outer edge reach in over the walk
// The way each side of the wall faces, into the town, and the corner before side i, `o` meters in from the wall's middle line.
export const INWARD = RING.map(([ax, az], i) => { const [bx, bz] = RING[(i + 1) % RING.length], l = Math.hypot(bx - ax, bz - az); return V(-(bz - az) / l, 0, (bx - ax) / l); });
export const joint = (i, o) => { const N = RING.length, n = INWARD[i % N], h = dir(n.clone().add(INWARD[(i + N - 1) % N])); return V(RING[i % N][0], 0, RING[i % N][1]).addScaledVector(h, o / h.dot(n)); };
// The wall's face toward the town is flat along each side and bends round every corner in a wide curve, so you can run a whole lap of it. Nothing solid stands out of it, and what's drawn on it stays within RELIEF.
export const BEND = 36, RELIEF = 0.32; // how wide the curve is, and how far carvings, beams and ice come out of the face, in meters
export const bends = RING.map((_, i) => {
  const n0 = INWARD[(i + RING.length - 1) % RING.length], n1 = INWARD[i], turn = Math.acos(n0.dot(n1)), c = joint(i, WALL_THICK / 2), long = BEND * Math.tan(turn / 2), mid = c.clone().addScaledVector(dir(n0.clone().add(n1)), BEND / Math.cos(turn / 2)), m = Math.ceil(turn / 0.07);
  return { long, mid, points: Array.from({ length: m + 1 }, (_, k) => mid.clone().addScaledVector(dir(n0.clone().multiplyScalar(Math.sin(turn * (1 - k / m))).addScaledVector(n1, Math.sin(turn * k / m))), -BEND)) }; // long: how much of each side it takes up
});
// How far into the town from the wall's face a spot is, and which way the face looks there.
export function face(x, z) {
  let d = Infinity, side = 0; INWARD.forEach((n, i) => { const e = (x - RING[i][0]) * n.x + (z - RING[i][1]) * n.z - WALL_THICK / 2; if (e < d) { d = e; side = i; } });
  for (const i of [side, (side + 1) % RING.length]) { const { mid, points } = bends[i], o = V(mid.x - x, 0, mid.z - z), l = o.length(), a = V(mid.x - points[0].x, 0, mid.z - points[0].z), b = V(mid.x - points.at(-1).x, 0, mid.z - points.at(-1).z); if (l > BEND * 0.5 && a.x * o.z - a.z * o.x > 0 && o.x * b.z - o.z * b.x > 0) return { d: BEND - l, n: o.multiplyScalar(1 / l) }; }
  return { d, n: INWARD[side] };
}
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

// The rock itself: rows of points, each going up the town's side of the wall, over the top and down the far side. Both what you see and what you bump into come from these.
export function crags() {
  const rand = rng(31), pick = (a, b) => a + (b - a) * rand(), M = 11, H = WALL_HEIGHT, T = WALL_THICK / 2;
  return CRAGS.filter(([side]) => side !== SEAGATE).map(([side, u, w]) => {
    const n = INWARD[side], a = joint(side, 0), ax = dir(joint(side + 1, 0).sub(a));
    return { side, u, w, n, ax, a, rows: Array.from({ length: M + 1 }, (_, i) => { const t = i / M * 2 - 1, env = Math.max(0, 1 - Math.abs(t) ** 2.4), out = Math.cos(t * Math.PI / 2) ** 2, x = u + t * w / 2, crest = 16 + env * (H + pick(-2, 20) - 16) + (Math.abs(t) < 0.75 ? 9 : 0); return [[T + 1.5 * out - 0.3, -0.5], [T + 1.4 * out - 0.3 + pick(0, 0.3) * out, crest * pick(0.22, 0.3)], [T + 1 * out - 0.3, crest * pick(0.52, 0.62)], [T - 1 + env * 0.8, crest * pick(0.8, 0.88)], [pick(-3, 0), crest], [-T - 10 * env - 1, crest * 0.55], [-T - 26 * env - 2, -1]].map(([d, y], j) => a.clone().addScaledVector(ax, x + (j && j < 5 && i && i < M ? pick(-1.4, 1.4) : 0)).addScaledVector(n, d).setY(y)); }) };
  });
}

export const toLine = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
// How far a spot is from the nearest street or the square. Below zero is on it.
const PARTS = STREETS.flatMap(([w, p]) => p.slice(1).map((b, i) => { const a = p[i]; return { w, a, b, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) }; }));
export const offStreet = (x, z) => { let d = Math.max(Math.abs(x - SQUARE.x), Math.abs(z - SQUARE.z)) - SQUARE.half; for (const s of PARTS) if (Math.max(s.x0 - x, x - s.x1, s.z0 - z, z - s.z1) - s.w < d) d = Math.min(d, toLine(x, z, s.a, s.b) - s.w); return d; };
// How far inside the wall a spot is.
export const inValley = (x, z) => { let d = 1e9; RING.forEach(([ax, az], i) => { const [bx, bz] = RING[(i + 1) % RING.length], l = Math.hypot(bx - ax, bz - az); d = Math.min(d, (-(bz - az) * (x - ax) + (bx - ax) * (z - az)) / l); }); return d; };

// How far outside an open place a spot is, for one whose corners go round like the ones above. Below zero is inside.
const outside = (x, z, P) => { let d = 1e9, odd = false; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; d = Math.min(d, toLine(x, z, a, b)); if ((a[1] > z) !== (b[1] > z) && x < a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) odd = !odd; }); return odd ? -d : d; };
// The wood in the southwest: tall pines on both sides of the lane, with a carved post in a clearing and hardly a house.
export const WOOD = [[-172, 70], [-112, 62], [-78, 92], [-44, 128], [-52, 210], [-118, 210], [-166, 152]], CLEARING = { x: -122, z: 146, r: 13 };
export const offWood = (x, z) => outside(x, z, WOOD);
export const offIce = (x, z) => outside(x, z, SHORE), offGraves = (x, z) => outside(x, z, GRAVES);

// Every house, tower, ship, stone and tree, worked out by tools/lay-town.mjs and kept in town-plan.js, because finding room for them all takes too long to do each time the game loads.
export function layTown() { const all = (list) => list.map((o) => prism(o)); return { houses: all(PLAN.houses), extras: all(PLAN.extras), pines: all(PLAN.pines) }; }

// Stops along the streets for giants to walk between, every fifteen meters or so.
export function streetNodes() {
  const nodes = [], find = (x, z, r = 6) => nodes.find((n) => Math.hypot(n.x - x, n.z - z) < r), node = (x, z) => { let n = find(x, z); if (!n) nodes.push(n = { x, z, pos: V(x, 0, z), links: [] }); return n; };
  const join = (a, b) => { if (a !== b && !a.links.includes(b)) { a.links.push(b); b.links.push(a); } };
  const walk = (pts) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 15)); let last = node(...a); for (let k = 1; k <= n; k++) { const m = node(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); join(last, m); last = m; } } };
  for (const [, line] of STREETS) walk(line);
  const { x, z } = SQUARE; for (const p of [[0, 34], [-20, -14], [24, -14], [-26, 6], [26, 8]]) walk([p, [x, z]]); // across the square
  return nodes;
}
