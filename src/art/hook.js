// The grapple: three toothed ice picks round one steel head, on a short shank with an orange ring for the rope.
import { THREE, V, UP, dir, lookRotation } from '../math.js';
import { Skin } from './body.js';
import { poly } from './look.js';

const C = Object.fromEntries(Object.entries({ steel: 0x8399b2, shade: 0x52657d, dark: 0x2c3340, ring: 0xff7a1f, point: 0xffb14a }).map(([k, v]) => [k, new THREE.Color(v)]));
// A pick seen from the side, as [out, forward] down its spine, and how deep it is there.
const SPINE = [[0.03, 0.1, 0.1], [0.17, 0.13, 0.115], [0.3, 0.06, 0.1], [0.385, -0.07, 0.075], [0.41, -0.17, 0.045]], TIP = [0.42, -0.3], RING = -0.36;
let shape = null;
function build() {
  const s = new Skin(['a']), w = { a: 1 }, hex = (z, r) => ({ w, pts: Array.from({ length: 6 }, (_, i) => V(Math.cos(i / 3 * Math.PI) * r, Math.sin(i / 3 * Math.PI) * r, z)) });
  s.loft([hex(-0.02, 0.05), hex(0.04, 0.085), hex(0.15, 0.08), hex(0.2, 0.03)], (i, k) => (k % 2 ? C.steel : C.shade)); s.loft([hex(-0.3, 0.026), hex(0.0, 0.032)], () => C.dark);
  const loop = 8, at = (i, r, x) => { const a = i / loop * Math.PI * 2; return V(x, Math.cos(a) * r, RING + Math.sin(a) * r); };
  for (let i = 0; i < loop; i++) s.loft([i, i + 1].map((n) => ({ w, pts: [at(n, 0.04, -0.024), at(n, 0.085, -0.024), at(n, 0.085, 0.024), at(n, 0.04, 0.024)] })), () => C.ring);
  for (let p = 0; p < 3; p++) {
    const a = p / 3 * Math.PI * 2, q = (x, y, z) => V(x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a), z), inn = (i) => { const [y0, z0] = SPINE[Math.max(0, i - 1)], [y1, z1] = SPINE[i + 1] || TIP, d = dir(V(0, y1 - y0, z1 - z0)); return [d.z, -d.y]; };
    const ring = SPINE.map(([y, z, h], i) => { const [iy, iz] = inn(i), t = 0.032 - i * 0.004; return { w, pts: [q(-t, y, z), q(t, y, z), q(t * 0.45, y + iy * h, z + iz * h), q(-t * 0.45, y + iy * h, z + iz * h)] }; });
    s.loft(ring, (i, k) => (k === 0 ? C.steel : k === 2 ? C.shade : i % 2 ? C.steel : C.shade)); s.spike(ring[4].pts, q(0, ...TIP), w, C.point);
    for (const i of [2, 3]) { const [y, z, h] = SPINE[i], [iy, iz] = inn(i), [ny, nz] = [iz, -iy], c = (u, v, x = 0) => q(x, y + iy * u + ny * v, z + iz * u + nz * v); s.spike([c(h * 0.8, -0.045, -0.013), c(h * 0.8, -0.045, 0.013), c(h * 0.8, 0.045, 0.013), c(h * 0.8, 0.045, -0.013)], c(h + 0.07, 0.03), w, C.steel); } // teeth
  }
  return s.geometry();
}

const NEAR = 0.5, SINK = 0.07, ROUND = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI); // its size up close, how deep the nose goes in, and the model faces the other way from everything else
// Where the ring of a stuck hook is, up close. That's what her hand goes to when she hangs there.
export const ringAt = (h) => (h.state === 'attached' && h.turn ? h.target.clone().addScaledVector(V(0, 0, -1).applyQuaternion(h.turn), (RING - SINK) * NEAR) : h.target.clone());

export class Hook {
  constructor(scene) { shape = shape || build(); this.mesh = new THREE.Mesh(shape, poly({ rim: 0.6 })); this.mesh.castShadow = true; this.mesh.visible = false; scene.add(this.mesh); this.rope = V(); }
  // `end` is where the rope has got to and `d` the way it flies. Once in, it stays exactly as it went in (`h.turn`), with its nose
  // in the surface. It's drawn bigger from far away so you can follow it, or at `h.size`. Returns where the rope goes through its ring.
  place(end, d, h, eye) {
    const m = this.mesh, size = h.size || Math.min(2.6, Math.max(NEAR, end.distanceTo(eye) * 0.055)), stuck = h.state === 'attached' && h.turn; m.visible = true; m.scale.setScalar(size);
    if (stuck) m.quaternion.copy(h.turn).multiply(ROUND); else m.quaternion.copy(lookRotation(d)).multiply(ROUND);
    m.position.copy(end).addScaledVector(V(0, 0, 1).applyQuaternion(m.quaternion), -SINK * size); return this.rope.set(0, 0, RING).multiplyScalar(size).applyQuaternion(m.quaternion).add(m.position);
  }
  hide() { this.mesh.visible = false; }
}
// One folded away on its launcher.
export const stowed = () => { shape = shape || build(); const m = new THREE.Mesh(shape, poly({ rim: 0.6 })); m.castShadow = true; m.scale.setScalar(0.34); return m; };
