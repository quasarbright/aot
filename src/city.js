// The town as solid shapes: houses, towers and the ring wall, plus the streets titans walk.
// Where things stand is in layout.js. What they look like is up to art/town.js.
import { V, rng } from './math.js';
import { World, prism } from './world.js';
import { KINDS, BUILDINGS, TURRETS, BELFRIES, CHIMNEYS, WAYPOINTS } from './layout.js';

export const WALL_HEIGHT = 50, WALL_THICK = 10;
const HALF = 170, BEND = -41.4, SOUTH = 210, ARC = 20; // straight sides, then a half circle to the north
export const RING = [[-HALF, SOUTH], ...Array.from({ length: ARC + 1 }, (_, i) => [-HALF * Math.cos(i / ARC * Math.PI), BEND - HALF * Math.sin(i / ARC * Math.PI)]), [HALF, SOUTH]];
export const GATES = { north: { z: BEND - HALF * Math.cos(Math.PI / ARC / 2) + WALL_THICK / 2, s: 1, w: 11, h: 43 }, south: { z: SOUTH - WALL_THICK / 2, s: -1, w: 11, h: 33 } };
const rad = (a) => a * Math.PI / 180;

export function buildCity() {
  const rand = rng(7), houses = [], extras = [];
  for (const kind in BUILDINGS) for (const [x, z, a] of BUILDINGS[kind]) {
    const tower = kind === 'T' || kind === 'U';
    houses.push(prism({ kind: tower ? 'tower' : 'house', type: kind, x, z, yaw: rad(a), ...KINDS[kind], taper: tower, tint: rand() }));
  }
  for (const [x, z, a, y0] of TURRETS) extras.push(prism({ kind: 'turret', x, z, yaw: rad(a), w: 4, d: 4, y0: y0 - 4, y1: y0 + 5.2, roof: 2.1, taper: true, tint: rand() }));
  for (const [x, z, a, y1] of BELFRIES) extras.push(prism({ kind: 'turret', x, z, yaw: rad(a), w: 4, d: 4, y0: y1 - 11, y1, roof: 3.3, taper: true, tint: rand() }));
  for (const [x, z, y0, y1] of CHIMNEYS) {
    const h = houses.reduce((b, c) => (Math.hypot(c.x - x, c.z - z) < Math.hypot(b.x - x, b.z - z) ? c : b));
    extras.push(prism({ kind: 'chimney', x, z, yaw: h.yaw, w: 1, d: 1, y0: Math.max(0, y0 - 1), y1, tint: rand() }));
  }
  // Attic windows poking out of the roof slopes.
  for (const h of houses) if (h.roof && h.kind === 'house') for (const v of [1, -1]) {
    const n = rand() < 0.75 ? Math.floor(h.w / 6) : 0;
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * (h.w - 2), out = h.d * 0.3 * v, x = h.x + h.ax.x * u + h.az.x * out, z = h.z + h.ax.z * u + h.az.z * out;
      if (extras.some((c) => Math.hypot(c.x - x, c.z - z) < c.w / 2 + 2)) continue;
      const y = h.y1 + h.roof * 0.2;
      extras.push(prism({ kind: 'dormer', x, z, yaw: h.yaw + Math.PI / 2, w: h.d * 0.24, d: 1.7, y0: y, y1: y + 1.1, roof: 0.7, tint: h.tint }));
    }
  }
  const wall = RING.map(([ax, az], i) => {
    const [bx, bz] = RING[(i + 1) % RING.length], l = Math.hypot(bx - ax, bz - az);
    return prism({ kind: 'wall', x: (ax + bx) / 2, z: (az + bz) / 2, yaw: Math.atan2(-(bz - az), bx - ax), w: l + 1.5, d: WALL_THICK, y1: WALL_HEIGHT, tint: 0.5 });
  });

  // The world ends just past the wall and well above it.
  const edges = RING.map(([ax, az], i) => { const [bx, bz] = RING[(i + 1) % RING.length], l = Math.hypot(bx - ax, bz - az); return { ax, az, nx: -(bz - az) / l, nz: (bx - ax) / l }; });
  const limit = -WALL_THICK / 2 + 0.6;
  const bounds = (pos, vel) => {
    for (const { ax, az, nx, nz } of edges) {
      const d = nx * (pos.x - ax) + nz * (pos.z - az) - limit;
      if (d < 0) { pos.x -= nx * d; pos.z -= nz * d; const v = vel.x * nx + vel.z * nz; if (v < 0) { vel.x -= nx * v; vel.z -= nz * v; } }
    }
    if (pos.y > 84) { pos.y = 84; vel.y = Math.min(0, vel.y); }
  };
  const world = new World([...houses, ...extras, ...wall], bounds);
  return { world, houses, extras, wall, nodes: buildNodes(world), playerSpawn: V(0, WALL_HEIGHT + 1.03, SOUTH - 1), titanSpawns: [V(0, 0, -194), V(-105, 0, -145), V(122, 0, -118)] };
}

// The waypoints, joined wherever a titan can walk straight between them, with extra stops on the way.
function buildNodes(world) {
  const nodes = WAYPOINTS.map(([x, z]) => ({ x, z, pos: V(x, 0, z), links: [] })), main = nodes.slice();
  const join = (a, b) => { a.links.push(b); b.links.push(a); };
  const pairs = [];
  main.forEach((a, i) => main.slice(i + 1).forEach((b) => { const d = a.pos.distanceTo(b.pos); if (d < 75 && clear(world, a.pos, b.pos, 2.6)) pairs.push([d, a, b]); }));
  pairs.sort((p, q) => p[0] - q[0]);
  const near = new Map(main.map((n) => [n, []]));
  for (const [d, a, b] of pairs) { // skip a long link that only repeats two shorter ones
    if (near.get(a).some((c) => near.get(b).includes(c) && a.pos.distanceTo(c.pos) + c.pos.distanceTo(b.pos) < d * 1.15)) continue;
    near.get(a).push(b); near.get(b).push(a);
    const n = Math.max(1, Math.round(d / 15)); let last = a;
    for (let i = 1; i < n; i++) { const p = a.pos.clone().lerp(b.pos, i / n), m = { x: p.x, z: p.z, pos: p, links: [] }; nodes.push(m); join(last, m); last = m; }
    join(last, b);
  }
  return nodes.filter((n) => n.links.length);
}
// Can something this wide walk straight from a to b?
export function clear(world, a, b, radius) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / 3)), p = V();
  for (let i = 0; i <= n; i++) {
    p.set(a.x + (b.x - a.x) * i / n, 6, a.z + (b.z - a.z) * i / n);
    let hit = false; world.collideSphere(p, radius, (nrm) => { if (Math.abs(nrm.y) < 0.9) hit = true; });
    if (hit) return false;
  }
  return true;
}
