// What the town looks like: gray stone houses, red tile roofs, cobbles, and the ring wall.
import { THREE, V, rng, dir } from '../math.js';
import { RING, WALL_HEIGHT, WALL_THICK } from '../city.js';
import { toon } from './toon.js';

const FLOOR = 3.3, BAY = 2.5, GROUND = 3.7;
function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const bricks = (g, w, h, rows, cols, base, spread, rand, gap = '#5c605e') => {
  g.fillStyle = gap; g.fillRect(0, 0, w, h); const bh = h / rows, bw = w / cols;
  for (let r = 0; r < rows; r++) for (let c = -1; c < cols + 1; c++) { const k = base + (rand() - 0.5) * spread; g.fillStyle = `rgb(${k},${k + 3},${k})`; const x = c * bw + (r % 2) * bw / 2; g.fillRect(x + 1, r * bh + 1, bw - 2, bh - 2); }
};
const window_ = (g, x, y, w, h) => {
  g.fillStyle = '#c3c6c0'; g.fillRect(x - 11, y - 14, w + 22, h + 26); g.strokeStyle = '#2b2d2d'; g.lineWidth = 3; g.strokeRect(x - 11, y - 14, w + 22, h + 26);
  const f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, '#20282c'); f.addColorStop(1, '#46545a'); g.fillStyle = f; g.fillRect(x, y, w, h);
  g.fillStyle = '#d6d7d0'; g.fillRect(x + w / 2 - 3, y, 6, h); g.fillRect(x, y + h * 0.36, w, 5); g.strokeRect(x, y, w, h);
  g.fillStyle = '#d9dad3'; g.fillRect(x - 17, y + h + 8, w + 34, 10); g.strokeRect(x - 17, y + h + 8, w + 34, 10);
};
export function townTextures() {
  const r = rng(4);
  return {
    upper: canvas(256, 256, (g, w, h) => { bricks(g, w, h, 16, 6, 134, 22, r, '#6d716f'); window_(g, 82, 62, 92, 128); }),
    ground: canvas(512, 256, (g, w, h) => {
      bricks(g, w, h, 8, 6, 118, 20, r, '#565a58'); window_(g, 78, 70, 96, 110);
      g.fillStyle = '#c3c6c0'; g.fillRect(322, 52, 124, 204); g.strokeStyle = '#2b2d2d'; g.lineWidth = 3; g.strokeRect(322, 52, 124, 204); g.fillStyle = '#5a3b26'; g.fillRect(338, 68, 92, 188); g.strokeRect(338, 68, 92, 188); g.fillStyle = '#442b1b'; for (let i = 1; i < 4; i++) g.fillRect(338 + i * 23, 68, 3, 188);
    }),
    plain: canvas(256, 256, (g, w, h) => bricks(g, w, h, 12, 5, 136, 20, r, '#717573')),
    roof: canvas(256, 256, (g, w, h) => {
      g.fillStyle = '#4d1a12'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 8; y++) for (let x = -1; x < 9; x++) { const k = r(); g.fillStyle = `rgb(${142 + k * 42},${46 + k * 20},${30 + k * 14})`; const px = x * 32 + (y % 2) * 16; g.fillRect(px + 1.5, y * 32, 29, 23); g.beginPath(); g.ellipse(px + 16, y * 32 + 22, 14.5, 7, 0, 0, 7); g.fill(); }
    }),
    cobble: canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#6f6a60'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 20; y++) for (let x = -1; x < 15; x++) { const k = 128 + r() * 34; g.fillStyle = `rgb(${k + 6},${k},${k - 11})`; g.beginPath(); g.roundRect(x * 36.57 + (y % 2) * 18 + 2, y * 25.6 + 2, 32, 21, 7); g.fill(); }
    }),
    wall: canvas(512, 1024, (g, w, h) => {
      const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#a9b0aa'); f.addColorStop(1, '#7f8781'); g.fillStyle = f; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(60,68,62,${r() * 0.1})`; const x = r() * w; g.fillRect(x, r() * h * 0.4, 3 + r() * 16, h); }
      g.fillStyle = '#5d645f'; for (let y = 0; y < 5; y++) g.fillRect(0, y * h / 5, w, 4);
      g.fillStyle = '#b8beb7'; g.fillRect(0, 0, 54, h); g.fillStyle = '#4d534f'; g.fillRect(54, 0, 7, h); g.fillRect(0, 0, 4, h);
    }),
    top: canvas(256, 256, (g, w, h) => { g.fillStyle = '#40140e'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) { const k = r(); g.fillStyle = `rgb(${120 + k * 30},${44 + k * 14},${32 + k * 10})`; g.fillRect(x * 128 + (y % 2) * 64 + 3, y * 64 + 3, 122, 58); } }),
  };
}

// Collects flat faces into one mesh per material.
class Pile {
  constructor() { this.pos = []; this.nrm = []; this.uv = []; this.col = []; this.idx = []; }
  face(pts, n, uvs, c) { const b = this.pos.length / 3; pts.forEach((p, i) => { this.pos.push(p.x, p.y, p.z); this.nrm.push(n.x, n.y, n.z); this.uv.push(...uvs[i]); this.col.push(c, c, c); }); for (let i = 2; i < pts.length; i++) this.idx.push(b, b + i - 1, b + i); }
  mesh(mat) { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.pos, 3], ['normal', this.nrm, 3], ['uv', this.uv, 2], ['color', this.col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.idx); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
}

export function buildTown(city) {
  const tex = townTextures(), group = new THREE.Group();
  const mat = (map, more = {}) => toon({ map, vertexColors: true, ...more });
  const pile = { upper: new Pile(), ground: new Pile(), plain: new Pile(), roof: new Pile(), trim: new Pile(), wall: new Pile(), top: new Pile(), dark: new Pile() };
  const lines = [], line = (a, b) => lines.push(a.x, a.y, a.z, b.x, b.y, b.z);
  const frame = (c) => (u, y, v) => V(c.x + c.ax.x * u + c.az.x * v, y, c.z + c.ax.z * u + c.az.z * v);
  // One upright wall of width w, from corner a to b, seen from outside.
  const panel = (p, a, b, y0, y1, n, ru, rv, c) => p.face([V(a.x, y0, a.z), V(b.x, y0, b.z), V(b.x, y1, b.z), V(a.x, y1, a.z)], n, [[0, 0], [ru, 0], [ru, rv], [0, rv]], c);
  const box = (p, c, u, v, w, d, y0, y1, k = 1, bottom = false) => { // a box in a house's own directions
    const f = frame(c), hw = w / 2, hd = d / 2, q = [f(u - hw, 0, v + hd), f(u + hw, 0, v + hd), f(u + hw, 0, v - hd), f(u - hw, 0, v - hd)], ns = [c.az, c.ax, c.az.clone().negate(), c.ax.clone().negate()];
    for (let i = 0; i < 4; i++) panel(p, q[i], q[(i + 1) % 4], y0, y1, ns[i], (i % 2 ? d : w) / 4, (y1 - y0) / 4, k);
    p.face(q.map((a) => V(a.x, y1, a.z)), V(0, 1, 0), [[0, 0], [w / 4, 0], [w / 4, d / 4], [0, d / 4]], k);
    if (bottom) p.face([...q].reverse().map((a) => V(a.x, y0, a.z)), V(0, -1, 0), [[0, 0], [1, 0], [1, 1], [0, 1]], k);
  };
  const roof = (c, over = 0.45, tile = pile.roof, gable = pile.plain) => {
    const f = frame(c), hw = c.w / 2, hd = c.d / 2, y = c.y1, top = y + c.roof, k = 0.86 + c.tint * 0.2, drop = c.roof / hd * over, len = Math.hypot(hd + over, c.roof + drop);
    if (c.taper) {
      const tip = f(0, top, 0), q = [f(-hw, y, hd), f(hw, y, hd), f(hw, y, -hd), f(-hw, y, -hd)];
      for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; tile.face([a, b, tip], dir(b.clone().sub(a).cross(tip.clone().sub(a))), [[0, 0], [c.w / 2.4, 0], [c.w / 4.8, Math.hypot(hd, c.roof) / 2.4]], k); line(a, tip); line(a, b); }
      return;
    }
    for (const s of [1, -1]) {
      const a = f(-s * (hw + 0.25), y - drop, s * (hd + over)), b = f(s * (hw + 0.25), y - drop, s * (hd + over)), d = f(s * (hw + 0.25), top, 0), e = f(-s * (hw + 0.25), top, 0);
      const n = dir(b.clone().sub(a).cross(e.clone().sub(a))); tile.face([a, b, d, e], n, [[0, 0], [c.w / 2.4, 0], [c.w / 2.4, len / 2.4], [0, len / 2.4]], k); tile.face([a, e, d, b], n.clone().negate(), [[0, 0], [0, 1], [1, 1], [1, 0]], k * 0.5);
      line(a, b); line(b, d); line(d, e);
      const g = [f(s * hw, y, s * hd), f(s * hw, y, -s * hd), f(s * hw, top - 0.05, 0)]; gable.face(g, c.ax.clone().multiplyScalar(s), [[0, 0], [c.d / 4, 0], [c.d / 8, c.roof / 4]], 0.95);
    }
  };
  const walls = (c, groundFloor) => {
    const f = frame(c), hw = c.w / 2, hd = c.d / 2, q = [f(-hw, 0, hd), f(hw, 0, hd), f(hw, 0, -hd), f(-hw, 0, -hd)], ns = [c.az, c.ax, c.az.clone().negate(), c.ax.clone().negate()], k = 0.84 + c.tint * 0.24;
    for (let i = 0; i < 4; i++) {
      const w = i % 2 ? c.d : c.w, bays = Math.max(1, Math.round((w - 0.8) / BAY)), a = q[i], b = q[(i + 1) % 4], y = groundFloor ? GROUND : 0;
      if (groundFloor) panel(pile.ground, a, b, 0, y, ns[i], Math.max(1, Math.round(bays / 2)), 1, k);
      panel(pile.upper, a, b, y, c.y1, ns[i], bays, Math.max(1, Math.round((c.y1 - y) / FLOOR)), k);
      line(a, V(a.x, c.y1, a.z));
      // Pale stone strips between every couple of windows.
      const step = bays > 4 ? 2 : bays, t = b.clone().sub(a).normalize();
      for (let s = step; s < bays; s += step) { const m = a.clone().addScaledVector(t, w * s / bays), e = t.clone().multiplyScalar(0.16), o = ns[i].clone().multiplyScalar(0.09), l = m.clone().sub(e).add(o), r = m.clone().add(e).add(o); panel(pile.trim, l, r, 0, c.y1, ns[i], 1, 1, 0.97); line(l, V(l.x, c.y1, l.z)); line(r, V(r.x, c.y1, r.z)); }
    }
    for (const u of [-1, 1]) for (const v of [-1, 1]) box(pile.trim, c, u * (hw - 0.2), v * (hd - 0.2), 0.62, 0.62, 0, c.y1, 1);
  };
  for (const c of city.houses) {
    walls(c, c.kind === 'house');
    const band = (y, h, o) => { box(pile.trim, c, 0, 0, c.w + o * 2, c.d + o * 2, y, y + h, 1, true); const f = frame(c), q = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => f(a * (c.w / 2 + o), y, b * (c.d / 2 + o))); q.forEach((p, i) => { line(p, q[(i + 1) % 4]); line(p.clone().setY(y + h), q[(i + 1) % 4].clone().setY(y + h)); }); };
    if (c.kind === 'tower') { for (let y = 8; y < c.y1 - 3; y += 8) band(y, 0.4, 0.16); band(c.y1 - 0.5, 0.5, 0.3); roof(c); } else { band(GROUND - 0.15, 0.3, 0.1); band(c.y1 - 0.4, 0.4, 0.14); roof(c); }
  }
  for (const c of city.chimneys) {
    if (c.kind === 'chimney') { box(pile.plain, c, 0, 0, c.w, c.d, c.y0, c.y1, 0.9); box(pile.trim, c, 0, 0, c.w + 0.2, c.d + 0.2, c.y1 - 0.25, c.y1, 1); } else { // attic windows
      const f = frame(c), hw = c.w / 2, hd = c.d / 2, q = [f(-hw, 0, hd), f(hw, 0, hd), f(hw, 0, -hd), f(-hw, 0, -hd)], ns = [c.az, c.ax, c.az.clone().negate(), c.ax.clone().negate()];
      for (let i = 0; i < 4; i++) panel(i % 2 ? pile.upper : pile.plain, q[i], q[(i + 1) % 4], c.y0, c.y1, ns[i], 1, 1, 1);
      roof(c, 0.2);
    }
  }
  // The ring wall: tall ribbed faces, a red paved walk on top and a pale ledge on both sides.
  RING.forEach(([ax, az], i) => {
    const [bx, bz] = RING[(i + 1) % RING.length], [px, pz] = RING[(i + RING.length - 1) % RING.length], [nx, nz] = RING[(i + 2) % RING.length];
    const nrm = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0); return V(-(z1 - z0) / l, 0, (x1 - x0) / l); };
    const n = nrm(ax, az, bx, bz), n0 = nrm(px, pz, ax, az), n1 = nrm(bx, bz, nx, nz), len = Math.hypot(bx - ax, bz - az);
    const corner = (x, z, m, o) => { const h = dir(n.clone().add(m)); return V(x, 0, z).addScaledVector(h, o / h.dot(n)); };
    const T = WALL_THICK / 2, H = WALL_HEIGHT;
    const inA = corner(ax, az, n0, T), inB = corner(bx, bz, n1, T), outA = corner(ax, az, n0, -T), outB = corner(bx, bz, n1, -T), reps = Math.round(len / 13);
    panel(pile.wall, inA, inB, 0, H, n, reps, 1, 1); panel(pile.wall, outB, outA, 0, H, n.clone().negate(), reps, 1, 1);
    const strip = (p, a, b, c, d, u, v, k) => { const lift = (q) => V(q.x, H, q.z); p.face([a, b, c, d].map(lift), V(0, 1, 0), [[0, 0], [u, 0], [u, v], [0, v]], k); };
    const at = (o) => [corner(ax, az, n0, o), corner(bx, bz, n1, o)];
    const [a1, b1] = at(T), [a2, b2] = at(T - 1), [a3, b3] = at(-T + 1), [a4, b4] = at(-T);
    strip(pile.trim, a1, b1, b2, a2, 1, 1, 1.1); strip(pile.top, a2, b2, b3, a3, len / 5, (WALL_THICK - 2) / 5, 1); strip(pile.trim, a3, b3, b4, a4, 1, 1, 1.1);
    for (const [a, b] of [[a1, b1], [a2, b2], [a3, b3], [a4, b4]]) line(a.clone().setY(H + 0.01), b.clone().setY(H + 0.01)); line(inA, inA.clone().setY(H));
  });
  // Shut gates at the north and south ends of the avenue.
  for (const [z, s] of [[208 - WALL_THICK / 2 - 0.05, -1], [-198 + WALL_THICK / 2 + 0.05, 1]]) {
    const n = V(0, 0, s), P = (x, y, o) => V(x * s, y, z + s * o);
    const slab = (p, x0, x1, y0, y1, o, k) => p.face([P(x0, y0, o), P(x1, y0, o), P(x1, y1, o), P(x0, y1, o)], n, [[0, 0], [1, 0], [1, 1], [0, 1]], k);
    slab(pile.trim, -9, 9, 0, 24, 0.1, 0.9); slab(pile.dark, -7, 7, 0, 22, 0.15, 1); for (let i = 0; i < 6; i++) slab(pile.trim, -7, 7, 2 + i * 3.6, 2.4 + i * 3.6, 0.2, 0.42); slab(pile.trim, -0.15, 0.15, 0, 22, 0.22, 0.3);
    line(P(-9, 0, 0.12), P(-9, 24, 0.12)); line(P(9, 0, 0.12), P(9, 24, 0.12)); line(P(-9, 24, 0.12), P(9, 24, 0.12));
  }
  const add = (k, m) => group.add(pile[k].mesh(m));
  add('upper', mat(tex.upper)); add('ground', mat(tex.ground)); add('plain', mat(tex.plain)); add('roof', mat(tex.roof)); add('trim', toon({ color: 0xc6cac4, vertexColors: true })); add('wall', mat(tex.wall)); add('top', mat(tex.top)); add('dark', toon({ color: 0x4e1b14, vertexColors: true }));
  tex.cobble.repeat.set(1, 1); const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), toon({ map: tex.cobble })); tex.cobble.repeat.set(1400 / 7, 1400 / 7); ground.receiveShadow = true; group.add(ground);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x1a1817, transparent: true, opacity: 0.75 })));
  return group;
}
