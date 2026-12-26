// One low poly pine: a trunk and four tiers of boughs, each with snow lying on it. It is one unit tall,
// so any number of them can be drawn at once at any size.
import { THREE, V, rng } from '../math.js';
import { poly } from './look.js';

const TRUNK = new THREE.Color(0x5a4038), GREEN = [0x23564a, 0x2b6553, 0x1d4a42].map((c) => new THREE.Color(c)), SNOW = new THREE.Color(0xf1f6fd);
const PALE = new THREE.Color(0xf0cf98), HEART = new THREE.Color(0xc48b52);
// The trunk with a wedge out of it. Seen from above, the wedge starts at a line across the trunk and opens toward `notch`.
function notched({ at, notch }, tri) {
  const wide = (y) => 0.022 - 0.03 * y, r = wide(at), start = r * 0.1, depth = (p) => p.x * notch.x + p.z * notch.z - start, put = (p, y) => V(p.x * wide(y) / r, y, p.z * wide(y) / r), open = (p) => Math.max(0, depth(p)) * 0.62;
  const pts = [], around = Array.from({ length: 5 }, (_, i) => { const a = i / 5 * Math.PI * 2; return V(Math.cos(a) * r, 0, -Math.sin(a) * r); });
  around.forEach((p, i) => { const q = around[(i + 1) % 5], a = depth(p), b = depth(q); pts.push({ p, i }); if (a * b < 0) pts.push({ p: p.clone().lerp(q, a / (a - b)), i }); });
  const quad = (a, b, c, d, k, s) => { tri(a, b, c, k, s); tri(a, c, d, k, s); };
  pts.forEach(({ p, i }, n) => { const q = pts[(n + 1) % pts.length].p, s = 0.9 + 0.1 * (i % 2); quad(put(p, 0), put(q, 0), put(q, at - open(q)), put(p, at - open(p)), TRUNK, s); quad(put(p, at + open(p)), put(q, at + open(q)), put(q, 0.2), put(p, 0.2), TRUNK, s); });
  const face = pts.map((o) => o.p).filter((p) => depth(p) > -1e-9), mid = face.reduce((a, p) => a.add(p), V()).divideScalar(face.length);
  face.forEach((p, n) => { const q = face[(n + 1) % face.length]; tri(put(p, at - open(p)), put(q, at - open(q)), put(mid, at - open(mid)), PALE); tri(put(q, at + open(q)), put(p, at + open(p)), put(mid, at + open(mid)), HEART, 0.8); }); // lit wood below, shaded above
}
// `cut` parts it: { at, lean, stump } gives the stump or everything above it, with bare wood where the axe went through. `at` is how high, and
// `lean` tips the cut, as [x, z] slopes. { at, notch } leaves it standing with a wedge taken out of the trunk on that side.
export function pineGeometry(cut = null) {
  const pos = [], col = [], r = rng(5), tri = (a, b, c, k, s = 1) => { for (const p of [a, b, c]) { pos.push(p.x, p.y, p.z); col.push(k.r * s, k.g * s, k.b * s); } };
  const ring = (n, rad, y, turn, wave = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn, q = rad * (1 + (i % 2 ? -wave : wave)); return V(Math.cos(a) * q, y - (i % 2 ? 0 : wave * 0.05), -Math.sin(a) * q); });
  const A = ring(5, 0.022, 0, 0), B = ring(5, 0.016, 0.2, 0), M = cut && !cut.notch && A.map((a, i) => { const p = a.clone().lerp(B[i], cut.at / 0.2); p.y += p.x * cut.lean[0] + p.z * cut.lean[1]; return p; }), low = cut && !cut.stump ? M : A, high = cut && cut.stump ? M : B;
  if (cut && cut.notch) notched(cut, tri); else for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; tri(low[i], low[j], high[j], TRUNK, 0.9 + 0.1 * (i % 2)); tri(low[i], high[j], high[i], TRUNK, 0.9 + 0.1 * (i % 2)); }
  if (M) { const mid = V(0, cut.at, 0); for (let i = 0; i < 5; i++) { const j = (i + 1) % 5, [p, q] = cut.stump ? [M[i], M[j]] : [M[j], M[i]], u = p.clone().lerp(mid, 0.45), v = q.clone().lerp(mid, 0.45); tri(p, q, v, PALE, 1); tri(p, v, u, PALE, 1); tri(u, v, mid, HEART, 1); } } // pale wood round a darker heart
  if (!cut || !cut.stump)
  for (const [y0, y1, rad] of [[0.12, 0.46, 0.138], [0.31, 0.64, 0.112], [0.5, 0.81, 0.083], [0.68, 1, 0.054]]) {
    const turn = r() * 3, low = ring(10, rad, y0, turn, 0.16), tip = V((r() - 0.5) * 0.01, y1, (r() - 0.5) * 0.01), base = V(0, y0 + 0.035, 0);
    for (let i = 0; i < 10; i++) {
      const a = low[i], b = low[(i + 1) % 10], g = GREEN[i % 3], m = 0.42 + r() * 0.2, p = a.clone().lerp(tip, m), q = b.clone().lerp(tip, m * (0.85 + r() * 0.3));
      tri(b, a, base, g, 0.55); tri(a, b, q, g); tri(a, q, p, g, 1.08); tri(p, q, tip, SNOW, 0.95 + 0.07 * (i % 2)); // the boughs, then the snow on them
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
// spots: { x, y, z, h, turn }
export function pineTrees(spots, shadow = true) {
  const m = new THREE.InstancedMesh(pineGeometry(), poly({ rim: 0.25, through: 'tree' }), spots.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  spots.forEach((s, i) => { q.setFromAxisAngle(V(0, 1, 0), s.turn || 0); const w = s.h * (s.wide || 1); m.setMatrixAt(i, M.compose(V(s.x, s.y || 0, s.z), q, V(w, s.h, w))); });
  m.name = 'pines'; m.castShadow = m.receiveShadow = shadow; m.frustumCulled = false; return m;
}
