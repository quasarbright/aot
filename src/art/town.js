// What the town looks like: plain gray stone, pale trim and red roofs, in a few flat colors.
// It is built from the same shapes the rules use, so nothing you can see is missing from the world.
import { THREE, V, rng, dir } from '../math.js';
import { RING, GATES, WALL_HEIGHT, WALL_THICK } from '../city.js';
import { poly } from './look.js';

const hex = (...c) => c.map((h) => new THREE.Color(h));
const STONE = hex(0x9c9a98, 0xa8a5a0, 0x8f9096, 0xa19c94, 0xb0aca4, 0x969aa0), ROOFS = [hex(0xa8432f, 0xb04a33, 0x9c3d2d), hex(0x8f3a30, 0x983f33, 0x86352d), hex(0xb4513a, 0xab4a35, 0xbc5a40), hex(0x9a4032, 0xa24636, 0x903a2f)], CLOTH = hex(0xd9e2e6, 0x5b7186, 0x8fa3b0);
const [TRIM, PANE, PANE2, DOOR, BRICK, FLAT, RAMPART, RIB, GATE, GATE_BAR] = hex(0xd6d1c6, 0x3d4358, 0xf0b766, 0x5a3a30, 0x7d6a64, 0xaaa59d, 0x9b9da2, 0xb0b0b0, 0x6a3a2c, 0x3d241f);
// Each quarter of the town has its own shade of red tile, so you can tell where you are.
const roofOf = (c) => ROOFS[c.z > 95 ? 0 : c.z > 0 ? (c.x < 0 ? 1 : 2) : c.z > -95 ? (c.x < 0 ? 2 : 0) : c.x < 0 ? 0 : 3][Math.floor(c.tint * 3)];
const FLOOR = 3.2, BAY = 2.6, GROUND = 3.6;

// Collects flat faces into one mesh.
class Pile {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.idx = []; }
  face(pts, n, c, k = 1) { const b = this.pos.length / 3; for (const p of pts) { this.pos.push(p.x, p.y, p.z); this.nrm.push(n.x, n.y, n.z); const t = Math.min(1, Math.max(0, p.y / 20)) ** 0.8; this.col.push(c.r * k * (0.6 + 0.46 * t), c.g * k * (0.58 + 0.44 * t), c.b * k * (0.76 + 0.2 * t)); } for (let i = 2; i < pts.length; i++) this.idx.push(b, b + i - 1, b + i); }
  mesh() { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.pos], ['normal', this.nrm], ['color', this.col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(this.idx); const m = new THREE.Mesh(g, poly({ flat: false, rim: 0.12 })); m.castShadow = m.receiveShadow = true; return m; }
}

export function buildTown(city) {
  const rand = rng(11), group = new THREE.Group(), p = new Pile(), fine = new Pile(), lines = [];
  const line = (...pts) => { for (let i = 1; i < pts.length; i++) lines.push(pts[i - 1].x, pts[i - 1].y, pts[i - 1].z, pts[i].x, pts[i].y, pts[i].z); };
  const frame = (c) => (u, y, v) => V(c.x + c.ax.x * u + c.az.x * v, y, c.z + c.ax.z * u + c.az.z * v);
  const sides = (c, grow = 0) => { const f = frame(c), w = c.w / 2 + grow, d = c.d / 2 + grow, q = [f(-w, 0, d), f(w, 0, d), f(w, 0, -d), f(-w, 0, -d)], n = [c.az, c.ax, c.az.clone().negate(), c.ax.clone().negate()]; return q.map((a, i) => ({ a, b: q[(i + 1) % 4], n: n[i], w: (i % 2 ? c.d : c.w) + grow * 2 })); };
  const at = (s, t, y, out = 0) => s.a.clone().lerp(s.b, t).addScaledVector(s.n, out).setY(y);
  const rect = (s, u0, u1, y0, y1, out, c, k = 1, pile = p) => pile.face([at(s, u0 / s.w, y0, out), at(s, u1 / s.w, y0, out), at(s, u1 / s.w, y1, out), at(s, u0 / s.w, y1, out)], s.n, c, k);
  const block = (c, grow, y0, y1, col, k = 1, under = false) => { const s = sides(c, grow); s.forEach((q) => rect(q, 0, q.w, y0, y1, 0, col, k)); p.face(s.map((q) => q.a.clone().setY(y1)), V(0, 1, 0), col, k); if (under) p.face(s.map((q) => q.a.clone().setY(y0)).reverse(), V(0, -1, 0), col, k * 0.8); };
  const ring = (c, grow, y) => { const s = sides(c, grow); line(...s.map((q) => q.a.clone().setY(y)), s[0].a.clone().setY(y)); };
  const window_ = (s, u, y, w, h) => {
    rect(s, u - w / 2 - 0.16, u + w / 2 + 0.16, y - 0.24, y + h + 0.2, 0.06, TRIM, 1, fine); rect(s, u - w / 2, u + w / 2, y, y + h, 0.1, rand() < 0.94 ? PANE : PANE2, 1, fine);
    rect(s, u - 0.045, u + 0.045, y, y + h, 0.13, TRIM, 0.9, fine); rect(s, u - w / 2, u + w / 2, y + h * 0.6, y + h * 0.6 + 0.09, 0.13, TRIM, 0.9, fine);
  };
  // A scatter of blocks a shade off the rest, enough to read as stone without drawing every brick.
  const blocks = (q, y0, y1, stone) => {
    for (let n = Math.round(q.w * (y1 - y0) / 11); n > 0; n--) { const w = 0.7 + rand() * 0.7, u = 0.9 + rand() * (q.w - 1.8 - w), y = y0 + Math.floor(rand() * (y1 - y0 - 0.5) / 0.5) * 0.5; if (q.w > 3.5) rect(q, u, u + w, y, y + 0.44, 0.035, stone, rand() < 0.5 ? 0.8 : 1.18, fine); }
  };

  const roof = (c, over, color, gable) => {
    const f = frame(c), hw = c.w / 2, hd = c.d / 2, y = c.y1, top = y + c.roof;
    if (!c.roof) { p.face(sides(c).map((q) => q.a.clone().setY(y)), V(0, 1, 0), FLAT); for (const [u, v, w, d] of [[0, hd - 0.2, c.w, 0.4], [0, -hd + 0.2, c.w, 0.4], [hw - 0.2, 0, 0.4, c.d], [-hw + 0.2, 0, 0.4, c.d]]) { const o = f(u, 0, v); block({ ...c, x: o.x, z: o.z, w, d }, 0, y, y + 0.5, TRIM); } ring(c, 0, y + 0.5); return; }
    if (c.taper) { const s = sides(c, over), tip = f(0, top, 0); s.forEach((q, i) => { const a = q.a.clone().setY(y), b = q.b.clone().setY(y); p.face([a, b, tip], dir(b.clone().sub(a).cross(tip.clone().sub(a))), color, i % 2 ? 0.94 : 1.04); line(a, tip); line(a, b); }); return; }
    const drop = c.roof / hd * over, rows = Math.max(2, Math.round(hd / 1.3));
    for (const s of [1, -1]) {
      const e = hw + 0.2, a = f(-s * e, y - drop, s * (hd + over)), b = f(s * e, y - drop, s * (hd + over)), d = f(s * e, top, 0), g = f(-s * e, top, 0), n = dir(b.clone().sub(a).cross(g.clone().sub(a)));
      // Rows of tiles, each a touch lighter or darker than the last.
      for (let i = 0; i < rows; i++) { const t0 = i / rows, t1 = (i + 1) / rows; p.face([a.clone().lerp(g, t0), b.clone().lerp(d, t0), b.clone().lerp(d, t1), a.clone().lerp(g, t1)], n, color, i % 2 ? 0.93 : 1.05); }
      p.face([a, g, d, b], n.clone().negate(), color, 0.45); line(a, b, d, g);
      p.face([f(s * hw, y, s * hd), f(s * hw, y, -s * hd), f(s * hw, top - 0.04, 0)], c.ax.clone().multiplyScalar(s), gable);
      if (c.kind === 'house') { const q = { a: f(s * hw, 0, s * hd), b: f(s * hw, 0, -s * hd), n: c.ax.clone().multiplyScalar(s), w: c.d }; window_(q, c.d / 2, y + 0.5, 0.8, 1.1); }
    }
  };

  for (const c of city.houses) {
    const stone = STONE[Math.floor(c.tint * STONE.length)], tiles = roofOf(c), tower = c.kind === 'tower';
    const s = sides(c), floors = Math.max(1, Math.round((c.y1 - GROUND - 0.4) / FLOOR)), fh = (c.y1 - GROUND - 0.4) / floors;
    for (const q of s) {
      rect(q, 0, q.w, 0, c.y1, 0, stone); blocks(q, 0.3, c.y1 - 0.6, stone); line(q.a, q.a.clone().setY(c.y1));
      if (tower) { for (let y = 6; y < c.y1 - 6; y += 6.5) window_(q, q.w / 2, y, 0.7, 1.7); rect(q, 0.85, q.w - 0.85, c.y1 - 4.6, c.y1 - 1.1, 0.14, PANE, 1, fine); continue; }
      const n = Math.max(1, Math.round((q.w - 1.2) / BAY)), bay = (q.w - 1.2) / n, door = Math.floor(rand() * n);
      for (let i = 0; i < n; i++) {
        const u = 0.6 + bay * (i + 0.5);
        if (i === door && n > 2) { rect(q, u - 0.85, u + 0.85, 0, 2.95, 0.06, TRIM, 1, fine); rect(q, u - 0.65, u + 0.65, 0, 2.7, 0.1, DOOR, 1, fine); } else window_(q, u, 1.15, 0.95, 1.45);
        for (let k = 0; k < floors; k++) window_(q, u, GROUND + fh * k + 0.85, 0.95, 1.55);
      }
      // Pale stone strips between pairs of windows.
      for (let i = 2; i < n; i += 2) { const u = 0.6 + bay * i; rect(q, u - 0.17, u + 0.17, 0, c.y1, 0.13, TRIM, 0.96); }
    }
    const f = frame(c), corner = tower ? 0.5 : 0.75;
    for (const u of [-1, 1]) for (const v of [-1, 1]) { const o = f(u * (c.w / 2 - corner / 2 + 0.1), 0, v * (c.d / 2 - corner / 2 + 0.1)); const post = { ...c, x: o.x, z: o.z, w: corner, d: corner }; block(post, 0, 0, c.y1, TRIM, 0.98); }
    if (tower) { for (let y = 5; y < c.y1 - 6; y += 6.5) { block(c, 0.2, y, y + 0.4, TRIM, 1, true); ring(c, 0.2, y); } block(c, 0.35, c.y1 - 5.2, c.y1 - 4.7, TRIM, 1, true); } else { block(c, 0.12, GROUND - 0.15, GROUND + 0.15, TRIM, 1, true); ring(c, 0.12, GROUND + 0.15); }
    block(c, 0.2, c.y1 - 0.4, c.y1, TRIM, 1, true); ring(c, 0.2, c.y1 - 0.4); roof(c, tower ? 0.4 : 0.45, tiles, stone); 
  }
  for (const c of city.extras) {
    if (c.kind === 'chimney') { block(c, 0, c.y0, c.y1 - 0.25, BRICK); block(c, 0.14, c.y1 - 0.25, c.y1, TRIM, 1, true); continue; }
    const s = sides(c), stone = STONE[Math.floor(c.tint * STONE.length)];
    s.forEach((q, i) => { rect(q, 0, q.w, c.y0, c.y1, 0, stone, 1.05); line(q.a.clone().setY(c.y0), q.a.clone().setY(c.y1)); if (c.kind === 'turret') rect(q, 1.1, q.w - 1.1, c.y1 - 3, c.y1 - 0.7, 0.08, PANE, 1, fine); else if (i % 2) window_(q, q.w / 2, c.y0 + 0.25, 0.75, 0.75); });
    if (c.kind === 'turret') { block(c, 0.18, c.y1 - 0.4, c.y1, TRIM, 1, true); ring(c, 0.18, c.y1 - 0.4); }
    roof(c, 0.25, roofOf(c), stone);
  }

  // The ring wall: tall ribbed panels, a red walk on top and a pale ledge along both edges.
  const walk = [], uvs = [], H = WALL_HEIGHT, T = WALL_THICK / 2, N = RING.length;
  const normal = (i) => { const [a, b] = RING[(i + N) % N], [c, d] = RING[(i + 1) % N], l = Math.hypot(c - a, d - b); return V(-(d - b) / l, 0, (c - a) / l); };
  const joint = (i, o) => { const n = normal(i), h = dir(n.clone().add(normal(i - 1))); return V(RING[i % N][0], 0, RING[i % N][1]).addScaledVector(h, o / h.dot(n)); };
  for (let i = 0; i < N; i++) {
    const n = normal(i), face = (o, flip) => { const a = joint(i, o), b = joint(i + 1, o), q = flip ? { a: b, b: a, n: n.clone().negate() } : { a, b, n }; q.w = a.distanceTo(b); return q; };
    const inner = face(T), outer = face(-T, true);
    rect(outer, 0, outer.w, 0, H, 0, RAMPART);
    const ribs = Math.max(1, Math.round(inner.w / 13)), step = inner.w / ribs;
    for (let r = 0; r < ribs; r++) { rect(inner, r * step, (r + 1) * step, 0, H, 0, RAMPART, r % 2 ? 0.96 : 1.02); line(at(inner, r / ribs, 0, 0.02), at(inner, r / ribs, H, 0.02)); }
    for (let n = Math.round(inner.w * H / 90); n > 0; n--) { const w = 2.5 + rand() * 3, u = 0.8 + rand() * (inner.w - 1.6 - w), y = 5 + Math.floor(rand() * 21) * 2; if (inner.w > 8) rect(inner, u, u + w, y, y + 1.9, 0.05, RAMPART, rand() < 0.5 ? 0.92 : 1.08, fine); } // big stones
    for (let r = 0; r <= ribs; r++) { const u = Math.min(inner.w - 0.5, Math.max(0.5, r * step)); rect(inner, u - 0.5, u + 0.5, 0, H, 0.12, RIB); }
    rect(inner, 0, inner.w, 0, 4, 0.25, RIB, 0.92); p.face([at(inner, 0, 4, 0), at(inner, 0, 4, 0.25), at(inner, 1, 4, 0.25), at(inner, 1, 4, 0)], V(0, 1, 0), RIB);
    const strip = (o0, o1, c) => p.face([joint(i, o0), joint(i + 1, o0), joint(i + 1, o1), joint(i, o1)].map((v) => v.setY(H + 0.02)), V(0, 1, 0), c);
    strip(T, T - 1.1, TRIM); strip(-T + 1.1, -T, TRIM);
    const [a, b, c, d] = [joint(i, T - 1.1), joint(i + 1, T - 1.1), joint(i + 1, -T + 1.1), joint(i, -T + 1.1)].map((v) => v.setY(H + 0.02)), len = inner.w / 5.2, w = (2 * T - 2.2) / 5.2;
    for (const [v, u, k] of [[a, 0, 0], [b, len, 0], [c, len, w], [a, 0, 0], [c, len, w], [d, 0, w]]) { walk.push(v.x, v.y, v.z); uvs.push(u, k); }
    for (const o of [T, T - 1.1, -T + 1.1, -T]) line(joint(i, o).setY(H + 0.03), joint(i + 1, o).setY(H + 0.03));
  }
  // Shut gates at both ends of the town.
  for (const g of [GATES.north, GATES.south]) {
    const q = { a: V(-g.w * g.s, 0, g.z), b: V(g.w * g.s, 0, g.z), n: V(0, 0, g.s), w: g.w * 2 }, m = g.w;
    rect(q, -2, 2 * m + 2, 0, g.h + 2, 0.3, RIB, 1.05); rect(q, 0, 2 * m, 0, g.h, 0.4, GATE);
    for (let y = 1.5; y < g.h; y += 5) rect(q, 0, 2 * m, y, y + 0.8, 0.5, GATE_BAR); rect(q, m - 0.2, m + 0.2, 0, g.h, 0.55, GATE_BAR);
    // A long pale banner with the crest hangs over each gate.
    const top = g.h - 3, u0 = m - 4.2, u1 = m + 4.2, pt = (u, y, o = 0.75) => at(q, u / q.w, y, o); p.face([pt(u0, top - 15), pt(m, top - 18.5), pt(u1, top - 15), pt(u1, top), pt(u0, top)], q.n, CLOTH[0], 1.05);
    const shield = [[0, -12.6], [2.5, -9.6], [2.9, -4], [0, -3.4], [-2.9, -4], [-2.5, -9.6]]; p.face(shield.map(([x, y]) => pt(m + x, top + y, 0.8)), q.n, CLOTH[1]); p.face(shield.map(([x, y]) => pt(m + x * 0.84, top - 7.8 + (y + 7.8) * 0.86, 0.84)), q.n, CLOTH[0], 1.12);
    for (const k of [-1, 1]) { const bar = (x0, y0, x1, y1, w, c) => { const l = Math.hypot(x1 - x0, y1 - y0), a = -(y1 - y0) / l * w, b = (x1 - x0) / l * w, pts = [[x0 + a, y0 + b], [x0 - a, y0 - b], [x1 - a, y1 - b], [x1 + a, y1 + b]].map(([x, y]) => pt(m + k * x, top + y, 0.88)); if (k < 0) pts.reverse(); p.face(pts, q.n, c); }; bar(-1.6, -10.4, 1.7, -4.9, 0.2, CLOTH[2]); bar(-1.75, -8.6, -0.35, -9.6, 0.2, CLOTH[1]); }
    line(at(q, 0, 0, 0.45), at(q, 0, g.h, 0.45), at(q, 1, g.h, 0.45), at(q, 1, 0, 0.45));
  }
  const body = p.mesh(), detail = fine.mesh(); detail.castShadow = false; group.add(body, detail);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(walk, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); wg.computeVertexNormals();
  const top = new THREE.Mesh(wg, new THREE.MeshLambertMaterial({ map: paving(rng(2), 128, 4, 2, '#5b3440', [[142, 78, 72], [150, 85, 76], [134, 72, 70]]), side: THREE.DoubleSide })); top.receiveShadow = true; group.add(top);
  const shape = new THREE.Shape(RING.map(([x, z]) => new THREE.Vector2(x, -z))), gg = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), stones = paving(rng(3), 512, 6, 4, '#a88f86', [[186, 162, 146], [192, 168, 151], [180, 155, 142]]);
  stones.repeat.set(0.085, 0.085); const ground = new THREE.Mesh(gg, new THREE.MeshLambertMaterial({ map: stones })); ground.receiveShadow = true; group.add(ground);
  // Open country past the wall.
  const land = new THREE.Mesh(new THREE.CircleGeometry(1000, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9a9a5c })); land.position.y = -4; group.add(land);
  const hills = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshLambertMaterial({ color: 0x7d8a6a, flatShading: true })), many = new THREE.InstancedMesh(hills.geometry, hills.material, 60), m4 = new THREE.Matrix4();
  for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283 + rand() * 0.1, d = 520 + rand() * 300, w = 70 + rand() * 90; m4.compose(V(Math.cos(a) * d, 0, Math.sin(a) * d), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), rand() * 6), V(w, 24 + rand() * 60, w)); many.setMatrixAt(i, m4); } many.frustumCulled = false; group.add(many);
  
  return group;
}

// Flat paving stones in staggered rows, in a handful of close colors.
function paving(rand, size, rows, cols, gap, colors) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), h = size / rows, w = size / cols, m = size / 170; g.fillStyle = gap; g.fillRect(0, 0, size, size);
  for (let y = 0; y < rows; y++) { const first = []; for (let x = 0; x <= cols; x++) { const k = x === cols ? first[0] : colors[Math.floor(rand() * colors.length)]; if (!x) first.push(k); g.fillStyle = `rgb(${k})`; g.fillRect(x * w - (y % 2) * w / 2 + m, y * h + m, w - 2 * m, h - 2 * m); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
