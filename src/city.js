// The town as solid shapes: halls, towers, cranes, pines and the great wall, plus the streets giants walk.
// Where things stand is in layout.js. What they look like is up to art/town.js.
import { V } from './math.js';
import { World, prism } from './world.js';
import { RING, CAVES, layTown, streetNodes } from './layout.js';

export const WALL_HEIGHT = 50, WALL_THICK = 10;

export function buildCity() {
  const { houses, extras, pines } = layTown();
  const wall = RING.map(([ax, az], i) => {
    const [bx, bz] = RING[(i + 1) % RING.length], l = Math.hypot(bx - ax, bz - az);
    return prism({ kind: 'wall', x: (ax + bx) / 2, z: (az + bz) / 2, yaw: Math.atan2(-(bz - az), bx - ax), w: l + 6, d: WALL_THICK, y1: WALL_HEIGHT, tint: 0.5 });
  });

  // The gate in the south wall stands out a little: the leaves, the two great posts and the beam over them.
  const gate = [{ x: 0, z: 204.2, w: 20, d: 1.8, y1: 32 }, { x: -11.9, z: 203.2, w: 3.4, d: 3.6, y1: 39.8 }, { x: 11.9, z: 203.2, w: 3.4, d: 3.6, y1: 39.8 }, { x: 0, z: 203.3, w: 28, d: 3.6, y0: 33, y1: 36 }].map((c) => prism({ kind: 'gate', yaw: 0, tint: 0.5, ...c }));

  // The world ends just past the wall's edge and well above it.
  const edges = RING.map(([ax, az], i) => { const [bx, bz] = RING[(i + 1) % RING.length], l = Math.hypot(bx - ax, bz - az); return { ax, az, nx: -(bz - az) / l, nz: (bx - ax) / l }; });
  const limit = -WALL_THICK / 2 + 0.6;
  const bounds = (pos, vel) => {
    for (const { ax, az, nx, nz } of edges) {
      const d = nx * (pos.x - ax) + nz * (pos.z - az) - limit;
      if (d < 0) { pos.x -= nx * d; pos.z -= nz * d; const v = vel.x * nx + vel.z * nz; if (v < 0) { vel.x -= nx * v; vel.z -= nz * v; } }
    }
    if (pos.y > 84) { pos.y = 84; vel.y = Math.min(0, vel.y); }
  };
  const world = new World([...houses, ...extras, ...pines, ...wall, ...gate], bounds);
  return { world, houses, extras, pines, wall, gate, nodes: streetNodes(), playerSpawn: V(0, WALL_HEIGHT + 1.03, 209), titanSpawns: CAVES.map(([x, z]) => V(x, 0, z)) };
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
