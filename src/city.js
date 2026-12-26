// The town as solid shapes: longhouses, watch fires, ships, pines and the great wall, plus the streets giants walk.
// Where things stand is in layout.js. What they look like is up to art/town.js.
import { V, dir } from './math.js';
import { World, prism, hull } from './world.js';
import { RING, CAVES, CAVE, CRAGS, SEAGATE, WALL_HEIGHT, WALL_THICK, POSTS, FLANK, STAKES, INWARD, joint, crags, mouth, layTown, streetNodes } from './layout.js';

export { WALL_HEIGHT, WALL_THICK };

export function buildCity(town = layTown()) {
  const { houses, extras, pines } = town;
  // The wall, one straight side at a time. A side with a cave in it is split up to leave a hole for giants to come out of.
  const wall = [], spawns = [];
  RING.forEach(([ax, az], i) => {
    const [bx, bz] = RING[(i + 1) % RING.length], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, T = WALL_THICK / 2;
    const part = (from, to, o = {}, out = 0, d = WALL_THICK) => { const u = (from + to) / 2; wall.push(prism({ kind: 'wall', x: ax + dx * u + dz * out, z: az + dz * u - dx * out, yaw: Math.atan2(-dz, dx), w: to - from, d, y1: WALL_HEIGHT, tint: 0.5, ...o })); };
    let last = -3; for (const [x, z] of CAVES) {
      const u = (x - ax) * dx + (z - az) * dz, off = (z - az) * dx - (x - ax) * dz; if (u < 0 || u > l || Math.abs(off) > 24 || u < 12) continue;
      const { half, high, deep } = CAVE; part(last, u - half); part(u - half, u + half, { y0: high }); part(u - half, u + half, { y1: high }, deep / 2, WALL_THICK - deep); last = u + half;
      const o = V(ax + dx * u - dz * T, 0, az + dz * u + dx * T), rings = mouth(o, INWARD[i]), frame = rings.slice(0, 3), throat = [rings[2], rings[5]]; for (let k = 1; k < 9; k++) wall.push(hull(frame.flatMap((f, j) => [f[k - 1], f[k], ...[f[k - 1], f[k]].map((p) => p.clone().addScaledVector(INWARD[i], -[0.6, 2.3, 2.7][j]))]), { kind: 'wall' })); // solid back to the wall, so nobody gets stuck behind it. The frame of ice that bulges out all round it
      for (let k = 1; k < 9; k++) wall.push(hull(throat.flatMap((f) => [f[k - 1], f[k]].flatMap((v) => [v, V(v.x + (v.x - o.x) * 0.25, v.y * 1.25, v.z + (v.z - o.z) * 0.25)])), { kind: 'wall' })); // and its sides and roof, narrowing toward the back as they're drawn
      spawns.push(Object.assign(V(ax + dx * u - dz * (T - 3), 0, az + dz * u + dx * (T - 3)), { yaw: Math.atan2(dz, -dx) })); // just inside, facing out
    }
    part(last, l + 3);
    for (const [side, u] of CRAGS) if (side === i && i === SEAGATE) { for (const k of [-1, 1]) part(u + k * 15.6 - 4.6, u + k * 15.6 + 4.6, { kind: 'crag', y1: WALL_HEIGHT + 9 }, -0.5, WALL_THICK + 1); part(u - 11, u + 11, { kind: 'crag', y1: WALL_HEIGHT + 1.6 }, -0.6, WALL_THICK + 1.2); }
  });
  // Rock that broke through, slice by slice, and the thick round posts at the corners. Nothing you can see up there is hollow.
  for (const { rows } of crags()) for (let i = 1; i < rows.length; i++) wall.push(hull([...rows[i - 1], ...rows[i]], { kind: 'crag' }));
  RING.forEach((_, i) => { for (const [k, [o, r]] of POSTS.entries()) { const tip = k * 6; const c = joint(i, o), at = (k, y) => V(c.x + Math.cos(k / 9 * 6.283) * r, y, c.z - Math.sin(k / 9 * 6.283) * r), rim = Array.from({ length: 9 }, (_, k) => k); wall.push(hull([...rim.flatMap((k) => [at(k, 0), at(k, WALL_HEIGHT - (tip ? 0.5 : 0))]), ...(tip ? [c.clone().setY(WALL_HEIGHT + tip)] : [])], { kind: 'wall' })); } });

  // The gate in the south wall stands out a little: the leaves, the two great posts and the beam over them.
  const gate = [{ x: 0, z: 204.2, w: 20, d: 1.8, y1: 32 }, { x: -11.9, z: 203.2, w: 3.4, d: 3.6, y1: 39.8 }, { x: 11.9, z: 203.2, w: 3.4, d: 3.6, y1: 39.8 }, { x: 0, z: 203.3, w: 28, d: 3.6, y0: 33, y1: 36 }].map((c) => prism({ kind: 'gate', yaw: 0, tint: 0.5, ...c }));
  for (const e of [-1, 1]) gate.push(hull([[15, 33.9], [0, 45.8]].flatMap(([x, y]) => [204, 200].flatMap((z) => [V(e * x, y + 0.65, z), V(e * x, y - 0.9, z)])), { kind: 'gate' })); // the hood over it, up to the top of its boards
  for (const e of [-1, 1]) gate.push(hull([[13.4, 201.4], [13.4, 205.4], [28, 205.4]].flatMap(([x, z]) => [V(e * x, 0, z), V(e * x, FLANK, z)]), { kind: 'gate' })); // banked timber on each side, so a run along the wall slips out round the gate
  { const [side, u] = CRAGS.find(([i]) => i === SEAGATE), T = WALL_THICK / 2, a = joint(side, 0), n = INWARD[side], ax = dir(joint(side + 1, 0).sub(a)); for (const e of [-1, 1]) gate.push(hull([[20.2, T + 1], [20.2, T - 0.4], [27, T - 0.4]].flatMap(([x, d]) => [0, FLANK].map((y) => a.clone().addScaledVector(ax, u + e * x).addScaledVector(n, d).setY(y))), { kind: 'crag' })); } // and the same at the water gate
  // The roofs of the great hall's tower reach out past its walls, so they're higher over the walls than the plain solid is. And the posts along the jetties.
  const more = [], corners = (c, y) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => V(c.x + c.ax.x * u * c.w / 2 + c.az.x * v * c.d / 2, y, c.z + c.ax.z * u * c.w / 2 + c.az.z * v * c.d / 2));
  for (const c of extras) {
    if (c.kind === 'stave') more.push(hull([...corners(c, c.y1), ...corners(c, c.y1 + 0.22 + c.roof * 1.3 / (c.w / 2 + 1.3)), V(c.x, c.y1 + c.roof + 0.22, c.z)], { kind: 'stave' }));
    if (c.kind === 'jetty') for (const s of [-1, 1]) for (let u = -c.w / 2 + 1; u <= c.w / 2; u += 5) { const v = s * (c.d / 2 + 0.1); more.push(prism({ kind: 'jetty', x: c.x + c.ax.x * u + c.az.x * v, z: c.z + c.ax.z * u + c.az.z * v, yaw: c.yaw, w: 0.7, d: 0.7, y1: c.y1 + 1.85 })); }
  }

  // The world ends just past the wall's edge and well above it.
  const edges = RING.map(([ax, az], i) => { const [bx, bz] = RING[(i + 1) % RING.length], l = Math.hypot(bx - ax, bz - az); return { ax, az, nx: -(bz - az) / l, nz: (bx - ax) / l }; });
  const limit = -WALL_THICK / 2 + STAKES; // along the stakes on the wall's outer edge
  const bounds = (pos, vel) => {
    for (const { ax, az, nx, nz } of edges) {
      const d = nx * (pos.x - ax) + nz * (pos.z - az) - limit;
      if (d < 0) { pos.x -= nx * d; pos.z -= nz * d; const v = vel.x * nx + vel.z * nz; if (v < 0) { vel.x -= nx * v; vel.z -= nz * v; } }
    }
    if (pos.y > 84) { pos.y = 84; vel.y = Math.min(0, vel.y); }
  };
  const world = new World([...houses, ...extras, ...pines, ...wall, ...gate, ...more], bounds);
  world.eaves = [...houses, ...extras].filter((c) => c.kind === 'hall' || c.kind === 'store').map((c) => { const over = 0.9, u = c.w / 2 + 0.75, v = c.d / 2, y = c.y1 - c.roof / v * over, at = (x, y, z) => V(c.x + c.ax.x * x + c.az.x * z, y, c.z + c.ax.z * x + c.az.z * z); return hull([-u, u].flatMap((x) => [at(x, y, v + over), at(x, y, -v - over), at(x, c.y1 + c.roof, 0)]), { kind: 'eaves', w: c.w, d: c.d }); }); // each roof with its overhang, for the camera
  return { world, houses, extras, pines, wall, gate, nodes: streetNodes(), playerSpawn: V(0, WALL_HEIGHT + 1.03, 209), giantSpawns: spawns };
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
