// The grapple: three toothed ice picks round one steel head, on a short shank with an orange ring for the rope.
import { THREE, V, dir, clamp01 } from '../math.js';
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

export class Hook {
  constructor(scene) { shape = shape || build(); this.mesh = new THREE.Mesh(shape, poly({ rim: 0.6 })); this.mesh.castShadow = true; this.mesh.visible = false; scene.add(this.mesh); this.bite = 0; this.rope = V(); }
  // `end` is where the rope has got to and `d` the way it flies. Once in, it swings over like an ice axe: one pick
  // driven into the surface, the shank hanging back toward you. Grows a little with distance so you can follow it.
  place(end, d, normal, stuck, eye, dt) {
    const m = this.mesh, size = Math.min(2.6, Math.max(1, end.distanceTo(eye) * 0.055)); this.bite = stuck ? Math.min(1, this.bite + dt / 0.07) : 0; m.visible = true;
    const up = Math.abs(d.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0), face = (z, y) => { const x = dir(y.clone().cross(z)); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z)); };
    m.quaternion.copy(face(d, up)); m.position.copy(end).addScaledVector(d, -0.2 * size); m.scale.setScalar(size);
    if (this.bite > 0 && normal) {
      const n = normal, along = d.clone().addScaledVector(n, -d.dot(n)).add(V(0, 0.35, 0).addScaledVector(n, -0.35 * n.y)); if (along.lengthSq() < 0.02) along.set(n.y, 0, n.x || 1); const f = dir(along).addScaledVector(n, -0.12).normalize(), k = clamp01(this.bite), y = dir(n.clone().negate().addScaledVector(f, n.dot(f)));
      m.quaternion.slerp(face(f, y), k); m.position.lerp(end.clone().addScaledVector(y, -(TIP[0] - 0.09) * size).addScaledVector(f, -TIP[1] * size), k);
    }
    return this.rope.set(0, 0, RING - 0.05).multiplyScalar(size).applyQuaternion(m.quaternion).add(m.position);
  }
  hide() { this.mesh.visible = false; this.bite = 0; }
}
// One folded away on its launcher.
export const stowed = () => { shape = shape || build(); const m = new THREE.Mesh(shape, poly({ rim: 0.6 })); m.castShadow = true; m.scale.setScalar(0.34); return m; };
