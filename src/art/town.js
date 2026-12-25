// What the town looks like: log halls under deep snow, lumber cranes, pines, and a ring of rock and ice.
// It is built from the same shapes the rules use, so nothing you can see is missing from the world.
import { THREE, V, rng, dir } from '../math.js';
import { WALL_HEIGHT, WALL_THICK } from '../city.js';
import { RING, STREETS, SQUARE, CAVES } from '../layout.js';
import { poly } from './look.js';
import { pineTrees } from './pine.js';

// The holiday lights. Set this to false, or add ?festive=0 to the address, to take them down.
const LIGHTS_UP = true;
export const FESTIVE = LIGHTS_UP && !(typeof location !== 'undefined' && /[?&]festive=0/.test(location.search));

const C = (h) => new THREE.Color(h), hex = (...c) => c.map(C);
const IRON = new THREE.Color(0x3b4152), ROPE2 = new THREE.Color(0xc9b48a), PALE = hex(0x7d7480, 0x6d687a, 0x8c8084, 0x625f72, 0x857a80);
const LOG = hex(0x8a5a40, 0x7a4c39, 0x9a6a48, 0x6e4638, 0xa37350, 0x84503c), TILE = hex(0x2f6d68, 0x39577f, 0x8c3f45, 0x2f6d68, 0x4b4a78), DOORS = hex(0xc23b34, 0x2f7f86, 0xd98a2e, 0x3f6fae), BULB = hex(0xff5a4a, 0xffc94a, 0x5fd0ff, 0x7be08a);
const [SNOW, BANK, TRIM, STONE, PANE, LIT, DARK, ROCK, ROCK2, ICE, CAVE, GLOW, ROPE, PATH, RUT] = hex(0xf6f9fe, 0xe9eff9, 0xd9a86c, 0x7d8496, 0x33405e, 0xffc76a, 0x40302e, 0x7384a3, 0x64748f, 0x9fd3ea, 0x173a5c, 0x58d4f7, 0x3a2f2c, 0xc3cee2, 0xaebbd4);

// Collects flat faces into one mesh. Faces low down are a little darker and bluer.
class Pile {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.idx = []; }
  face(pts, n, c, k = 1, raw = false) { const b = this.pos.length / 3; for (const p of pts) { this.pos.push(p.x, p.y, p.z); this.nrm.push(n.x, n.y, n.z); const t = raw ? 1 : Math.min(1, Math.max(0, p.y / 16)) ** 0.8; this.col.push(c.r * k * (0.68 + 0.36 * t), c.g * k * (0.68 + 0.34 * t), c.b * k * (0.82 + 0.18 * t)); } for (let i = 2; i < pts.length; i++) this.idx.push(b, b + i - 1, b + i); }
  auto(pts, c, k = 1, raw = false) { this.face(pts, dir(pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0]))), c, k, raw); }
  mesh(shadow = true) { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.pos], ['normal', this.nrm], ['color', this.col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(this.idx); const m = new THREE.Mesh(g, poly({ flat: false, rim: 0.12 })); m.castShadow = shadow; m.receiveShadow = true; return m; }
}

LIT.multiplyScalar(3); // brighter than white, so it shines by itself (see look.js)

export function buildTown(city) {
  const rand = rng(11), pick = (a, b) => a + (b - a) * rand(), group = new THREE.Group(), p = new Pile(), fine = new Pile(), bulbs = [];
  const frame = (c) => (u, y, v) => V(c.x + c.ax.x * u + c.az.x * v, y, c.z + c.ax.z * u + c.az.z * v);
  const sides = (c, grow = 0) => { const f = frame(c), w = c.w / 2 + grow, d = c.d / 2 + grow, q = [f(-w, 0, d), f(w, 0, d), f(w, 0, -d), f(-w, 0, -d)], n = [c.az, c.ax, c.az.clone().negate(), c.ax.clone().negate()]; return q.map((a, i) => ({ a, b: q[(i + 1) % 4], n: n[i], w: (i % 2 ? c.d : c.w) + grow * 2 })); };
  const at = (s, t, y, out = 0) => s.a.clone().lerp(s.b, t).addScaledVector(s.n, out).setY(y);
  const rect = (s, u0, u1, y0, y1, out, c, k = 1, pile = p) => pile.face([at(s, u0 / s.w, y0, out), at(s, u1 / s.w, y0, out), at(s, u1 / s.w, y1, out), at(s, u0 / s.w, y1, out)], s.n, c, k);
  const block = (c, grow, y0, y1, col, k = 1, under = false, top = col, pile = p) => { const s = sides(c, grow); s.forEach((q, i) => rect(q, 0, q.w, y0, y1, 0, col, k * (i % 2 ? 0.96 : 1), pile)); pile.face(s.map((q) => q.a.clone().setY(y1)), V(0, 1, 0), top, k); if (under) pile.face(s.map((q) => q.a.clone().setY(y0)).reverse(), V(0, -1, 0), col, k * 0.8); };
  const bit = (c, o, w, d, y0, y1, col, k = 1, under = true, top = col, pile = p) => block({ ...c, x: o.x, z: o.z, w, d }, 0, y0, y1, col, k, under, top, pile);
  const beam = (a, b, r, col, pile = p) => { const d = dir(b.clone().sub(a)), u = dir(d.clone().cross(Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0))).multiplyScalar(r), v = dir(d.clone().cross(u)).multiplyScalar(r), q = [u.clone().add(v), u.clone().sub(v), u.clone().add(v).negate(), v.clone().sub(u)]; q.forEach((o, i) => { const m = q[(i + 1) % 4]; pile.auto([a.clone().add(m), a.clone().add(o), b.clone().add(o), b.clone().add(m)], col, i % 2 ? 0.94 : 1.03); }); };
  const pane = (s, u, y, w, h) => { const on = rand() < 0.5; rect(s, u - w / 2 - 0.2, u + w / 2 + 0.2, y - 0.2, y + h + 0.2, 0.1, TRIM, 0.95, fine); rect(s, u - w / 2, u + w / 2, y, y + h, 0.14, on ? LIT : PANE, on ? 1.5 : 1, fine); rect(s, u - w / 2 - 0.3, u + w / 2 + 0.3, y - 0.42, y - 0.18, 0.26, SNOW, 1.05, fine); };
  const icicles = (a, b, n) => { for (let i = 0; i < n; i++) { const o = a.clone().lerp(b, (i + rand() * 0.8) / n), h = pick(0.4, 1.5), r = 0.09 + h * 0.06, q = [0, 2.1, 4.2].map((t) => V(o.x + Math.cos(t) * r, o.y, o.z + Math.sin(t) * r)), tip = o.clone().setY(o.y - h); for (let k = 0; k < 3; k++) fine.auto([q[k], q[(k + 1) % 3], tip], ICE, 1.1); } };
  const string = (a, b, sag, n) => { if (!FESTIVE) return; let last = a; for (let i = 1; i <= n; i++) { const t = i / n, o = a.clone().lerp(b, t); o.y -= sag * 4 * t * (1 - t); beam(last, o, 0.025, ROPE, fine); if (i < n) bulbs.push(o.clone().setY(o.y - 0.16)); last = o; } };

  // A gable roof: painted shingles at the eaves, then a thick bank of snow with a ragged lower edge.
  const gable = (c, tile, over = 0.9) => {
    const f = frame(c), hw = c.w / 2 + 0.75, hd = c.d / 2, y = c.y1, top = y + c.roof, drop = c.roof / hd * over;
    for (const s of [1, -1]) {
      const a = f(-s * hw, y - drop, s * (hd + over)), b = f(s * hw, y - drop, s * (hd + over)), d = f(s * hw, top, 0), g = f(-s * hw, top, 0), n = dir(b.clone().sub(a).cross(g.clone().sub(a)));
      for (let i = 0; i < 4; i++) p.face([a.clone().lerp(g, i / 8), b.clone().lerp(d, i / 8), b.clone().lerp(d, (i + 1) / 8), a.clone().lerp(g, (i + 1) / 8)], n, tile, i % 2 ? 0.88 : 1.08);
      p.face([a, g, d, b], n.clone().negate(), DARK, 1.2);
      const m = Math.max(3, Math.round(c.w / 3.4)), lift = n.clone().multiplyScalar(0.42), cut = Array.from({ length: m + 1 }, (_, i) => pick(0.05, i % 2 ? 0.2 : 0.4));
      for (let i = 0; i < m; i++) { const lo = (j) => a.clone().lerp(b, j / m).lerp(g.clone().lerp(d, j / m), cut[j]), hi = (j) => g.clone().lerp(d, j / m), L = lo(i), R = lo(i + 1); p.face([L.clone().add(lift), R.clone().add(lift), hi(i + 1).add(lift), hi(i).add(lift)], n, SNOW, i % 2 ? 1 : 1.04, true); p.auto([L, R, R.clone().add(lift), L.clone().add(lift)], BANK, 0.86, true); }
      for (const e of [-1, 1]) { // the snow's thickness at the gable, and carved boards that cross above the ridge
        const E = e * s > 0 ? 1 : 0, L = E ? b.clone().lerp(d, cut[m]) : a.clone().lerp(g, cut[0]), T = E ? d : g, q = [L, L.clone().add(lift), T.clone().add(lift), T.clone()]; p.face(E ? [q[0], q[3], q[2], q[1]] : q, c.ax.clone().multiplyScalar(e), BANK, 0.93, true);
        beam(f(e * (hw + 0.06), y - drop - 0.05, s * (hd + over)), f(e * (hw + 0.06), top + 1.5, -s * 1.5 * hd / c.roof), 0.2, TRIM);
      }
      icicles(f(-hw, y - drop, s * (hd + over)), f(hw, y - drop, s * (hd + over)), Math.round(c.w * 0.55));
    }
    beam(f(-hw, top + 0.42, 0), f(hw, top + 0.42, 0), 0.24, SNOW);
  };
  const cap = (c, y, h, over, tile) => { const s = sides(c, over), tip = V(c.x, y + h, c.z); s.forEach((q, i) => { const a = q.a.clone().setY(y), b = q.b.clone().setY(y), m = 0.26 + 0.1 * (i % 2), A = a.clone().lerp(tip, m), B = b.clone().lerp(tip, m + 0.06), n = dir(b.clone().sub(a).cross(tip.clone().sub(a))), o = n.clone().multiplyScalar(0.2); p.face([a, b, B, A], n, tile, 1 + 0.06 * (i % 2)); p.face([A.add(o), B.add(o), tip.clone().add(o)], n, SNOW, 1 + 0.03 * (i % 2), true); }); p.face(s.map((q) => q.a.clone().setY(y)).reverse(), V(0, -1, 0), DARK); };
  const logs = (c, y0, y1, col, h = 0.95) => { const n = Math.max(1, Math.round((y1 - y0) / h)); for (const q of sides(c)) for (let i = 0; i < n; i++) rect(q, 0, q.w, y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n, 0, col, i % 2 ? 0.88 : 1.06); };

  const hall = (c) => {
    const col = LOG[Math.floor(c.tint * LOG.length)], tile = TILE[Math.floor(c.tint * 97 % TILE.length)], f = frame(c), s = sides(c), store = c.kind === 'store', upper = c.y1 > 12.5;
    block(c, 0.18, 0, 1.3, STONE, 0.95, false, SNOW); logs(c, 1.3, c.y1, col);
    for (const u of [-1, 1]) for (const v of [-1, 1]) { const o = f(u * (c.w / 2 - 0.1), 0, v * (c.d / 2 - 0.1)); bit(c, o, 0.85, 0.85, 0, c.y1 - 0.1, TRIM, 0.82); }
    if (upper) block(c, 0.22, 6.6, 7.1, TRIM, 0.88, true); block(c, 0.22, c.y1 - 0.55, c.y1 - 0.05, TRIM, 0.85, true);
    s.forEach((q, i) => {
      const end = i % 2 === 1, n = Math.max(2, Math.round(q.w / (store ? 7 : 4.6)));
      for (let y = 2.5, k = 0; y < c.y1 - 2.4; y += store ? 6.5 : 4.3, k++) for (let j = 0; j < n; j++) { if (end && k === 0 && Math.abs((j + 0.5) / n - 0.5) < 0.2) continue; if (rand() < 0.82) pane(q, q.w * (j + 0.5) / n, y, store ? 0.9 : 1.15, store ? 1.2 : 1.6); }
      if (!end) return;
      // The gable end: upright boards, a round-topped loft window, and the door under its own little roof.
      const e = i === 1 ? 1 : -1, hd = c.d / 2, top = c.y1 + c.roof - 0.05, m = 7; for (let k = 0; k < m; k++) { const v0 = -1 + 2 * k / m, v1 = -1 + 2 * (k + 1) / m, h = (v) => c.y1 + (1 - Math.abs(v)) * (top - c.y1), pts = [f(e * c.w / 2, c.y1, -e * v0 * hd), f(e * c.w / 2, c.y1, -e * v1 * hd), f(e * c.w / 2, h(v1), -e * v1 * hd)]; if (v0 < 0 && v1 > 0) pts.push(f(e * c.w / 2, top, 0)); pts.push(f(e * c.w / 2, h(v0), -e * v0 * hd)); p.face(pts, q.n, col, k % 2 ? 1.12 : 1.24); }
      pane(q, q.w / 2, c.y1 + c.roof * 0.2, 1.7, c.roof * 0.26); 
      const mid = q.w / 2, door = DOORS[Math.floor(rand() * 4)]; rect(q, mid - 1.25, mid + 1.25, 0, 3.5, 0.2, TRIM, 0.9, fine); rect(q, mid - 0.95, mid + 0.95, 0.1, 3.2, 0.26, door, 1, fine);
      const A = at(q, 0.5, 5.2, 0.1), w = q.b.clone().sub(q.a).normalize(); for (const k of [-1, 1]) { const lo = at(q, 0.5, 3.9, 0.1).addScaledVector(w, k * 2), o = q.n.clone().multiplyScalar(1.5), pts = [lo, lo.clone().add(o), A.clone().add(o), A.clone()]; p.auto(k > 0 ? pts.slice().reverse() : pts, SNOW, 1, true); p.auto(k > 0 ? pts : pts.slice().reverse(), DARK, 1); beam(at(q, 0.5, 0, 1.4).addScaledVector(w, k * 1.75), at(q, 0.5, 4.1, 1.4).addScaledVector(w, k * 1.75), 0.14, TRIM); }
      if (FESTIVE) for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, o = at(q, 0.5, 2.3 + Math.sin(a) * 0.42, 0.34).addScaledVector(w, Math.cos(a) * 0.42); bit(c, o, 0.26, 0.26, o.y - 0.13, o.y + 0.13, C(0x2b6553), 1, true, C(0x2b6553), fine); }
      if (FESTIVE && Math.hypot(c.x, c.z - 60) < 130) for (const k of [-1, 1]) string(at(q, 0.5, top - 0.6, 1).addScaledVector(q.b.clone().sub(q.a).normalize(), 0), at(q, 0.5 + k * 0.5, c.y1 - 0.3, 1), 0.35, 8);
    });
    gable(c, tile);
  };

  const tower = (c) => { // a log watchtower, open at the top
    const col = LOG[Math.floor(c.tint * 6)], f = frame(c), bell = c.kind === 'bell', y = c.y1 - (bell ? 9 : 5.5), k = bell ? 0.8 : 0.5;
    block(c, 0.3, 0, 2.2, STONE, 1, false, SNOW); logs(c, 2.2, y, bell ? C(0x8c4a3f) : col, 1.2);
    for (const q of sides(c)) { for (let h = 6; h < y - 4; h += 7) pane(q, q.w / 2, h, bell ? 1.5 : 1, 2.2); if (bell) rect(q, 0, q.w, y, c.y1, -1.4, DARK, 0.9); else rect(q, 0, q.w, y, c.y1, -1, DARK, 1); if (bell) rect(q, q.w / 2 - 1.25, q.w / 2 + 1.25, y - 5, y - 2.5, 0.12, LIT, 1.35, fine); }
    for (const u of [-1, 1]) for (const v of [-1, 1]) bit(c, f(u * (c.w / 2 - k * 0.6), 0, v * (c.d / 2 - k * 0.6)), k * 1.6, k * 1.6, 0, c.y1, TRIM, 0.9);
    block(c, 0.45, y - 0.5, y, TRIM, 0.9, true, SNOW); block(c, 0.2, y, y + 1.1, TRIM, 0.75, false, SNOW); block(c, 0.4, c.y1 - 0.5, c.y1, TRIM, 0.95, true);
    if (bell) { const o = V(c.x, 0, c.z); bit(c, o, 3, 3, y + 2, y + 4.4, C(0xe0a63a), 1.1); bit(c, o, 2.1, 2.1, y + 4.4, y + 5.8, C(0xe0a63a), 1.25); }
    cap(c, c.y1, c.roof, bell ? 1 : 0.8, bell ? C(0x2f6d68) : TILE[2]); beam(V(c.x, c.y1 + c.roof - 0.4, c.z), V(c.x, c.y1 + c.roof + 2.6, c.z), 0.12, C(0xe0a63a));
    for (const q of sides(c, 0.9)) icicles(at(q, 0, c.y1), at(q, 1, c.y1), bell ? 7 : 5);
  };

  for (const c of city.houses) (c.kind === 'hall' || c.kind === 'store' ? hall : tower)(c);
  const masts = [];
  for (const c of city.extras) {
    const f = frame(c);
    if (c.kind === 'chimney') { block(c, 0, c.y0, c.y1 - 0.4, STONE, 1.05); block(c, 0.2, c.y1 - 0.4, c.y1, SNOW, 1, true); }
    else if (c.kind === 'mast') { masts.push(c); for (const u of [-1, 1]) for (const v of [-1, 1]) beam(f(u * 1.15, 0, v * 1.15), f(u * 1.15, c.y1, v * 1.15), 0.18, TRIM); for (let y = 0.4, i = 0; y < c.y1 - 3; y += 3.4, i++) for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) { const [q, r] = i % 2 ? [a, b] : [b, a]; beam(f(q[0] * 1.15, y, q[1] * 1.15), f(r[0] * 1.15, y + 3.4, r[1] * 1.15), 0.1, LOG[2]); } bit(c, V(c.x, 0, c.z), 3.4, 3.4, 0, 1.2, STONE, 1, false, SNOW); cap({ ...c, w: 2.6, d: 2.6 }, c.y1 - 0.4, 2.8, 0.5, TILE[2]); }
    else if (c.kind === 'jib') { block(c, -0.2, c.y0, c.y1, TRIM, 1, true, SNOW); const m = masts[masts.length - 1], top = V(m.x, m.y1 + 1.8, m.z); beam(top, f(c.w / 2 - 1, c.y1, 0), 0.07, ROPE); beam(top, f(-c.w / 2 + 0.5, c.y1, 0), 0.07, ROPE); bit(c, f(-c.w / 2 + 1.2, 0, 0), 2, 1.9, c.y0 - 1.7, c.y0 + 0.2, STONE); }
    else if (c.kind === 'load') { for (const [u, y] of [[-0.5, 0], [0.5, 0], [0, 0.9]]) beam(f(u, c.y0 + 0.45 + y, -c.d / 2), f(u, c.y0 + 0.45 + y, c.d / 2), 0.46, LOG[y ? 4 : 0]); for (const v of [-2, 2]) beam(f(0, c.y1, v), f(0, c.y1 + 7.9, 0), 0.05, ROPE); beam(f(0, c.y1 + 7.8, 0), f(0, c.y1 + 9.2, 0), 0.16, DARK); }
  }
  group.add(pineTrees(city.pines.map((c) => ({ x: c.x, z: c.z, h: c.h, turn: c.tint * 6 }))));

  // Strings of lights across the main street, and the tree by the bell tower.
  if (FESTIVE) {
    for (const z of [172, 152, 131, 78, 56]) string(V(-12.4, 11.6, z), V(12.4, 11.6, z + 2), 2.2, 16);
    const t = city.pines.find((c) => c.festive); if (t) { for (let i = 0; i < 130; i++) { const k = i / 130, a = i * 0.52, y = t.h * (0.16 + k * 0.76), r = t.h * 0.135 * (1 - k) + 0.35; bulbs.push(V(t.x + Math.cos(a) * r, y, t.z + Math.sin(a) * r)); } const y = t.h + 0.5; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, q = (r, b) => V(t.x + Math.cos(b) * r, y + Math.sin(b) * r, t.z); for (const s of [1, -1]) fine.face([q(1.9, a + 1.57), q(0.75, a + 1.57 + s * 0.628), V(t.x, y, t.z + 0.5)], V(0, 0, 1), LIT, 1.7); for (const s of [1, -1]) fine.face([q(0.75, a + 1.57 + s * 0.628), q(1.9, a + 1.57), V(t.x, y, t.z - 0.5)], V(0, 0, -1), LIT, 1.7); } }
    const m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.23, 0), new THREE.MeshBasicMaterial(), bulbs.length), M = new THREE.Matrix4(); bulbs.forEach((b, i) => { m.setMatrixAt(i, M.makeTranslation(b.x, b.y, b.z)); m.setColorAt(i, BULB[i % 4]); }); m.frustumCulled = false; group.add(m);
  }

  // The wall: a ring of whole tree trunks, banded with iron and lashed with rope, uneven along the top. The gate
  // and the trunks beside it go in a pile of their own, piece by piece, so that stretch can burst apart one day.
  const H = WALL_HEIGHT, T = WALL_THICK / 2, N = RING.length, inward = RING.map(([ax, az], i) => { const [bx, bz] = RING[(i + 1) % N], l = Math.hypot(bx - ax, bz - az); return V(-(bz - az) / l, 0, (bx - ax) / l); });
  const joint = (i, o) => { const n = inward[i % N], h = dir(n.clone().add(inward[(i + N - 1) % N])); return V(RING[i % N][0], 0, RING[i % N][1]).addScaledVector(h, o / h.dot(n)); };
  const breach = new Pile(), pieces = []; let pile = p;
  const piece = (near, draw) => { if (!near) { pile = p; return draw(); } pile = breach; const from = breach.idx.length; draw(); pieces.push([from, breach.idx.length]); pile = p; };
  // A trunk seen from the way n points: five flat sides, thinner at the top, with an axed and snowy end.
  const trunk = (foot, n, ax, r, y0, y1, col) => {
    const R = (k, y, shrink = 1) => { const a = (k / 5 - 0.5) * Math.PI, q = r * shrink * (1.04 - 0.1 * y / H); return foot.clone().addScaledVector(ax, Math.sin(a) * q).addScaledVector(n, (Math.cos(a) - 1) * r * 0.8).setY(y); };
    const knot = pick(8, 40), slant = pick(-0.5, 0.5), frosty = rand() < 0.14, end = (k) => y1 + (k / 5 - 0.5) * slant * 2;
    for (let k = 0; k < 5; k++) { const c = frosty ? ICE : col, tone = 0.86 + (k % 2) * 0.12 + (knot % 1) * 0.08; let y = y0; for (const t of [y0 + (y1 - y0) * 0.34, y0 + (y1 - y0) * 0.68, null]) { const a = t === null ? end(k) : t, b = t === null ? end(k + 1) : t; pile.face([R(k, y), R(k + 1, y), R(k + 1, b), R(k, a)], dir(R(k, y).add(R(k + 1, y)).multiplyScalar(0.5).sub(foot.clone().addScaledVector(n, -r).setY(y))), c, tone * (t === null ? 1.06 : 1)); y = t; } }
    const tip = foot.clone().addScaledVector(n, -r).setY(y1 + r * 0.55); for (let k = 0; k < 5; k++) pile.auto([R(k, end(k), 1.05), R(k + 1, end(k + 1), 1.05), tip], SNOW, k % 2 ? 1 : 0.96, true);
    if (rand() < 0.35) { const k = 1 + Math.floor(rand() * 3), a = R(k, knot), b = R(k + 1, knot), o = a.clone().lerp(b, 0.5).addScaledVector(n, 0.9).setY(knot + 0.5); beam(a.clone().lerp(b, 0.5), o, 0.32, TRIM, pile); } // a sawn-off branch
  };
  for (let i = 0; i < N; i++) {
    const n = inward[i], out = n.clone().negate(), a = joint(i, T), b = joint(i + 1, T), l = a.distanceTo(b), ax = dir(b.clone().sub(a)), south = Math.abs(n.z + 1) < 0.01; let u = 0;
    while (u < l - 0.1) {
      const w = l - u < 7 ? l - u : pick(3.4, 5.4), mid = a.clone().addScaledVector(ax, u + w / 2), near = south && Math.abs(mid.x) < 34, over = south && Math.abs(mid.x) < 11.5; u += w;
      piece(near, () => trunk(mid, n, ax, w / 2 * 1.06, over ? 33 : 0, H - pick(-0.9, 1.6), PALE[Math.floor(rand() * PALE.length)]));
      piece(near, () => trunk(mid.clone().addScaledVector(n, -T * 2), out, ax, w / 2 * 1.06, over ? 33 : 0, H - pick(0, 1.6), PALE[Math.floor(rand() * PALE.length)]));
      piece(near, () => { const c = [[-w / 2, -1.6], [w / 2, -1.6], [w / 2, -T * 2 + 1.6], [-w / 2, -T * 2 + 1.6]].map(([x, z]) => mid.clone().addScaledVector(ax, x).addScaledVector(n, z).setY(H)); pile.face(c[0].clone().sub(c[1]).cross(c[2].clone().sub(c[1])).y < 0 ? c : c.reverse(), V(0, 1, 0), SNOW, pick(0.95, 1), true); }); // the walk along the top
    }
    for (const [y, wide, c] of [[13, 0.75, IRON], [29, 0.5, TRIM], [45.4, 0.75, IRON]]) for (let q = 0; q < l; q += 8) { const e = Math.min(l, q + 8), A = a.clone().addScaledVector(ax, q).addScaledVector(n, 0.25).setY(y), B = a.clone().addScaledVector(ax, e).addScaledVector(n, 0.25).setY(y), x = (A.x + B.x) / 2, near = south && Math.abs(x) < 34; if ((south && Math.abs(x) < 15 && y < 33) || (y < 20 && CAVES.some(([cx, cz]) => Math.hypot(cx - x, cz - (A.z + B.z) / 2) < 17))) continue; piece(near, () => { beam(A, B, wide / 2, c, pile); beam(A.clone().setY(y + wide * 0.62), B.clone().setY(y + wide * 0.62), wide * 0.3, SNOW, pile); if (c === IRON) for (let k = 1; k < 4; k++) { const o = A.clone().lerp(B, k / 4).addScaledVector(n, 0.42); beam(o.clone().setY(y - 0.16), o.clone().setY(y + 0.16), 0.17, ROCK, pile); } else { const o = A.clone().lerp(B, 0.5).addScaledVector(n, 0.05); for (const d of [-0.5, 0, 0.5]) beam(o.clone().addScaledVector(ax, d).setY(y - 1), o.clone().addScaledVector(ax, d).setY(y + 1), 0.34, ROPE2, pile); } }); }
    { // a watch platform hung on the inside, just under the top, with its own lantern
      const m = a.clone().lerp(b, south ? 0.16 : 0.5), P = (x, y, z) => m.clone().addScaledVector(ax, x).addScaledVector(n, z).setY(y); beam(P(-5, H - 6, 0.6), P(5, H - 6, 0.6), 0.45, TRIM); for (const x of [-4, 0, 4]) { beam(P(x, H - 6.2, 0), P(x, H - 6.2, 2.6), 0.28, TRIM); beam(P(x, H - 9.4, 0), P(x, H - 6.3, 2.4), 0.24, LOG[2]); beam(P(x, H - 6, 2.4), P(x, H - 2.4, 2.4), 0.2, TRIM); } for (let k = 0; k < 4; k++) beam(P(-5, H - 5.8, 0.4 + k * 0.62), P(5, H - 5.8, 0.4 + k * 0.62), 0.3, LOG[k % 3]); beam(P(-4.8, H - 4, 2.4), P(4.8, H - 4, 2.4), 0.16, TRIM); beam(P(-5.4, H - 2.2, 2.6), P(5.4, H - 2.2, 2.6), 0.35, SNOW); beam(P(0, H - 3.4, 2.75), P(0, H - 2.7, 2.75), 0.34, LIT);
    }
  }
  { // The gate: two leaves of squared logs on a huge frame, crossed with braces and iron, under a snowy hood.
    const z = 210 - T, G = (x, y, d) => V(x, y, z - d), log = (a, b, r, c) => piece(true, () => beam(a, b, r, c, pile)), leaf = (x) => 29.5 + 2.5 * (1 - Math.abs(x) / 10);
    for (let k = 0; k < 14; k++) { const x = -9.4 + k * 1.446, y = leaf(x) - (k % 2) * 0.5; log(G(x, 0, 0.7), G(x, y, 0.7), 0.71, k % 3 === 1 ? LOG[4] : LOG[k % 2]); }
    for (const e of [-1, 1]) {
      for (const y of [3.4, 14.6, 25.6]) { log(G(e * 0.35, y, 1.75), G(e * 10, y, 1.75), 0.55, TRIM); log(G(e * 0.5, y + 0.62, 1.75), G(e * 9.9, y + 0.62, 1.75), 0.2, SNOW); for (const x of [2, 5, 8]) log(G(e * x, y - 0.22, 2.35), G(e * x, y + 0.22, 2.35), 0.24, IRON); }
      log(G(e * 0.8, 4.2, 1.6), G(e * 9.4, 13.8, 1.6), 0.42, LOG[2]); log(G(e * 9.4, 15.6, 1.6), G(e * 0.8, 24.8, 1.6), 0.42, LOG[2]);
      log(G(e * 11.9, 0, 1.8), G(e * 11.9, 39, 1.8), 1.7, LOG[3]); log(G(e * 11.9, 39, 1.8), G(e * 11.9, 39.8, 1.8), 1.95, SNOW); for (const y of [6, 18, 30]) log(G(e * 11.9, y - 0.5, 1.8), G(e * 11.9, y + 0.5, 1.8), 1.86, IRON);
      for (const [x, y] of [[11.9, 34.2], [11.9, 13]]) { log(G(e * x, y + 4.4, 2.2), G(e * x, y + 4.4, 5), 0.3, IRON); log(G(e * x, y + 0.2, 5), G(e * x, y + 3, 5), 1.2, LIT); log(G(e * x, y + 3, 5), G(e * x, y + 3.6, 5), 1.5, IRON); log(G(e * x, y - 0.3, 5), G(e * x, y + 0.2, 5), 1.4, IRON); log(G(e * x, y + 3.5, 5), G(e * x, y + 4.5, 5), 0.2, IRON); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) log(G(e * x + u * 1.2, y, 5 + v * 1.2), G(e * x + u * 1.2, y + 3.2, 5 + v * 1.2), 0.15, IRON); } // big lanterns
      log(G(e * 14.6, 33.6, 3.4), G(-e * 2.4, 47.5, 3.4), 0.75, TRIM); // gable boards that cross at the top
      piece(true, () => { const q = [G(e * 15, 33.9, 1), G(e * 15, 33.9, 5), G(0, 45.8, 5), G(0, 45.8, 1)]; pile.auto(e > 0 ? q : q.reverse(), SNOW, 1, true); const o = q.map((v) => v.clone().add(V(0, -0.9, 0))).reverse(); pile.auto(o, DARK, 1); pile.auto([q[1], q[2], o[1], o[2]].map((v, k, l) => l[[0, 1, 2, 3][k]]), BANK, 0.95, true); });
    }
    log(G(-13.6, 34.2, 2), G(13.6, 34.2, 2), 1.25, LOG[1]); log(G(-6, 38.4, 2), G(6, 38.4, 2), 0.7, TRIM); log(G(0, 34, 2), G(0, 45, 2), 0.7, TRIM); log(G(-8.2, 9.2, 2.7), G(8.2, 9.2, 2.7), 0.75, LOG[0]); for (const x of [-6, 6]) { log(G(x, 8.1, 2.3), G(x, 10.3, 2.3), 0.5, IRON); }
    for (let k = 0; k < 13; k++) { const x = -12 + k * 2, len = pick(1, 3.4); piece(true, () => { for (let m = 0; m < 3; m++) { const A = m * 2.094, B = A + 2.094; pile.auto([G(x + Math.cos(A) * 0.3, 33, 3.1 + Math.sin(A) * 0.3), G(x + Math.cos(B) * 0.3, 33, 3.1 + Math.sin(B) * 0.3), G(x, 33 - len, 3.1)].reverse(), ICE, 1.1, true); } }); }
    piece(true, () => pile.face([G(-10.4, 0, -0.1), G(10.4, 0, -0.1), G(10.4, 34, -0.1), G(-10.4, 34, -0.1)].reverse(), V(0, 0, -1), DARK, 0.5));
  }
  const mouth = (o, n, w, h, frameCol, fill, glow) => { const ax = V(n.z, 0, -n.x), q = (u, y, d) => o.clone().addScaledVector(ax, u).addScaledVector(n, d).setY(y), arch = (r, d) => [[-1, 0], [-0.94, 0.5], [-0.62, 0.85], [0, 1], [0.6, 0.88], [0.95, 0.52], [1, 0]].map(([u, y]) => q(u * w * r, y * h * r, d)), A = arch(1.22, 0.1), B = arch(1, 0.7); p.face(arch(1, 0.35).reverse(), n, fill, 1, true); for (let i = 0; i < 6; i++) p.auto([A[i], A[i + 1], B[i + 1], B[i]].reverse(), frameCol, i % 2 ? 1 : 1.12); if (glow) for (let k = 0; k < 3; k++) p.face(arch(0.78 - k * 0.2, 0.42 + k * 0.05).reverse(), n, GLOW, [0.45, 0.75, 1.15][k], true); };
  for (const [x, z] of CAVES) { let best = null; RING.forEach(([ax, az], i) => { const n = inward[i], d = (x - ax) * n.x + (z - az) * n.z; if (!best || d < best.d) best = { d, n }; }); const n = best.n, o = V(x, 0, z).addScaledVector(n, -best.d + T); mouth(o, n, 8.5, 20, ICE, CAVE, true); }
  // Snow on the ground, trodden darker along the streets, with banks shoveled to the sides.
  const flat = (pts, y, c, k = 1) => p.face(pts.map(([x, z]) => V(x, y, z)), V(0, 1, 0), c, k, true), field = new THREE.Shape(RING.map(([x, z]) => new THREE.Vector2(x, -z)));
  const ground = new THREE.Mesh(new THREE.ShapeGeometry(field).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xe4ebf7 })); ground.receiveShadow = true; group.add(ground);
  const road = new Pile(), lay = (x0, z0, x1, z1, w, y, c, k, wob) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 7)), dx = (x1 - x0) / l, dz = (z1 - z0) / l, e = Array.from({ length: n + 1 }, (_, i) => [w + (rand() - 0.5) * wob, w + (rand() - 0.5) * wob]); for (let i = 0; i < n; i++) { const P = (j, s) => V(x0 + dx * l * j / n - dz * s * e[j][s > 0 ? 0 : 1], y, z0 + dz * l * j / n + dx * s * e[j][s > 0 ? 0 : 1]); road.face([P(i, 1), P(i + 1, 1), P(i + 1, -1), P(i, -1)], V(0, 1, 0), c, k * (i % 2 ? 1 : 1.012), true); } };
  const disc = (x, z, r, y, c, n = 14) => road.face(Array.from({ length: n }, (_, i) => { const a = -i / n * 6.283, q = r * (0.94 + 0.08 * Math.sin(i * 2.3)); return V(x + Math.cos(a) * q, y, z + Math.sin(a) * q); }), V(0, 1, 0), c, 1, true);
  STREETS.forEach(([w, line], s) => { const y = 0.03 + s * 0.004; for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]]; lay(...a, ...b, w * 0.78, y, PATH, 1, 2.4); disc(...b, w * 0.8, y + 0.002, PATH); for (const o of [-1, 1]) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * o * 1.5, nz = (b[0] - a[0]) / l * o * 1.5; lay(a[0] + nx, a[1] + nz, b[0] + nx, b[1] + nz, 0.42, y + 0.05, RUT, 1, 0.3); } } });
  disc(SQUARE.x, SQUARE.z, 29, 0.1, PATH, 18); disc(SQUARE.x, SQUARE.z, 12, 0.13, RUT, 14); disc(SQUARE.x, SQUARE.z, 10.6, 0.16, PATH, 14);
  const lane = road.mesh(false); group.add(lane);
  for (const c of [...city.houses, ...city.pines]) for (const q of c.kind === 'pine' ? [null] : sides(c, 0.1)) { // drifts against every wall and trunk
    const n = q ? Math.round(q.w / 5) : 1; for (let i = 0; i < n; i++) { if (q && rand() < 0.35) continue; const o = q ? at(q, (i + rand()) / n, 0, 0.2) : V(c.x, 0, c.z), r = q ? pick(1.2, 2.6) : pick(1.6, 2.6), h = pick(0.4, 1.1), m = 6, turn = rand() * 6, tip = o.clone().setY(h); for (let k = 0; k < m; k++) { const P = (j) => V(o.x + Math.cos(turn - j / m * 6.283) * r, 0, o.z + Math.sin(turn - j / m * 6.283) * r); p.auto([P(k), P(k + 1), tip], BANK, 1, true); } }
  }
  group.add(p.mesh(), fine.mesh(false)); const front = breach.mesh(); front.userData.pieces = pieces; front.name = 'gate'; group.add(front); // pieces: where each beam's triangles start and end

  // Past the wall: a snowfield, pine woods and peaks.
  const land = new THREE.Shape(Array.from({ length: 40 }, (_, i) => new THREE.Vector2(Math.cos(i / 40 * 6.283) * 1000, Math.sin(i / 40 * 6.283) * 1000))); land.holes.push(new THREE.Path(RING.map((_, i) => { const v = joint(i, -T); return new THREE.Vector2(v.x, -v.z); })));
  const far = new THREE.Mesh(new THREE.ShapeGeometry(land).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xe9eff9 })); far.position.y = -0.05; group.add(far);
  const woods = []; for (let i = 0; i < 420; i++) { const a = rand() * 6.283, d = 235 + rand() ** 1.6 * 260; woods.push({ x: Math.cos(a) * d, y: -0.4, z: Math.sin(a) * d, h: pick(24, 46), turn: rand() * 6 }); } group.add(pineTrees(woods, false));
  const peaks = new Pile(); for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + rand() * 0.1, d = pick(520, 760), x = Math.cos(a) * d, z = Math.sin(a) * d, r = pick(80, 150), h = pick(70, 190) + H * 0.6, m = 7, turn = rand() * 6, tip = V(x + pick(-15, 15), h + 20, z + pick(-15, 15)), P = Array.from({ length: m }, (_, k) => V(x + Math.cos(turn - k / m * 6.283) * r * pick(0.8, 1.1), -4, z + Math.sin(turn - k / m * 6.283) * r * pick(0.8, 1.1))); for (let k = 0; k < m; k++) { const A = P[k], B = P[(k + 1) % m], s = pick(0.35, 0.6), t = pick(0.35, 0.6), A1 = A.clone().lerp(tip, s), B1 = B.clone().lerp(tip, t); peaks.auto([A, B, B1, A1], C(0x8fa3c8), k % 2 ? 1 : 1.08, true); peaks.auto([A1, B1, tip], SNOW, k % 2 ? 0.96 : 1.02, true); } }
  const ridge = peaks.mesh(false); ridge.receiveShadow = false; ridge.frustumCulled = false; group.add(ridge);
  return group;
}
