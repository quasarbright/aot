// Her right arm: a carved wooden forearm with a three-bladed axe on a short handle at the end of it. Closed, the three blades lie
// together as one axe head. Thrown, they fold open into a hook with three prongs, and the rope runs back into the arm.
// The axe is drawn like her other one: the handle runs down -Z to the head, the sharp side is -Y, and its joint with the arm is at 0.
import { THREE, V, dir, lookRotation, clamp, clamp01 } from '../math.js';
import { Skin } from './body.js';
import { poly } from './look.js';

const C = Object.fromEntries(Object.entries({ steel: 0xc3d0dc, shade: 0x66748a, iron: 0x3b4152, edge: 0xffb14a, wood: 0xb67c4a, belt: 0x6b4830, scarf: 0xff8a2a, ring: 0xff7a1f, rope: 0xd8452c, fur: 0xf3eee4 }).map(([k, v]) => [k, new THREE.Color(v)]));
export const HUB = -0.6; const HEAD = HUB, W = { a: 1 }, K = 0.86, RING = 0.02, SINK = 0.36; // where the blades sit on the handle, their size, the ring for the rope, and how deep the point goes in
export const POINT = 0.93, BLADE = [[0, -POINT], [-0.283, HEAD - 0.1], [-0.285, HEAD + 0.1], [-0.225, HEAD + 0.35]]; // its reach, and the corners that could touch something, as [y, z]
const at = (z, pts) => ({ w: W, pts: pts.map(([x, y]) => V(x, y, z)) }), ngon = (n, r, ry = r) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * ry]; });
const drum = (s, list, color) => s.loft(list.map(([z, r]) => at(z, ngon(8, r))), typeof color === 'function' ? color : () => color);
// One blade as three lines of [y, z]: where it leaves the head, where the grinding starts, and the cutting edge.
const CLAW = [[[-0.03, -0.9], [-0.03, -0.81], [-0.1, -0.76], [-0.175, -0.69], [-0.225, -0.59], [-0.245, -0.47]], [[-0.12, -0.945], [-0.2, -0.87], [-0.25, -0.775], [-0.278, -0.67], [-0.28, -0.56], [-0.258, -0.43]], [[-0.14, -1.0], [-0.24, -0.915], [-0.303, -0.8], [-0.333, -0.675], [-0.326, -0.54], [-0.262, -0.375]]];
const TEETH = [[-0.15, -0.715, 0.035, 0.05], [-0.208, -0.625, 0.045, 0.035], [-0.238, -0.52, 0.045, 0.02]];
// `i` is which of the three, -1 to 1. The outer two are a little smaller, so closed they lie behind the middle one's edge and it reads as one blade. `turn` is how far round it has swung.
function blade(s, i, turn = 0) {
  const x = i * 0.013, k = K * (i ? 0.955 : 1), c = Math.cos(turn), n = Math.sin(turn), p = (a, y, z) => V(a * c - y * k * n, a * n + y * k * c, HEAD + (z + 0.8) * k), [inner, mid, outer] = CLAW, last = inner.length - 1;
  const ring = (a, b, ta, tb, xb = x) => a.map(([y, z], m) => ({ w: W, pts: [p(x - ta(m), y, z), p(x + ta(m), y, z), p(xb + tb(m), ...b[m]), p(xb - tb(m), ...b[m])] })), thin = () => 0.0045, full = (m) => 0.009 * (1 - 0.45 * m / last);
  s.loft(ring(inner, mid, full, thin), (m, q) => C.shade.clone().multiplyScalar(q % 2 ? 0.95 : m % 2 ? 1.02 : 1.14)); s.loft(ring(mid, outer, thin, () => 0.0012, i * 0.004), () => C.edge);
  for (const [y, z, dy, dz] of TEETH) s.spike([[-0.007, -0.035], [0.007, -0.035], [0.007, 0.03], [-0.007, 0.03]].map(([a, b]) => p(x + a, y - 0.012, z + b)), p(x, y + dy, z + dz), W, C.steel);
}
function handle(s) {
  drum(s, [[0.0, 0.027], [-0.07, 0.03], [-0.1, 0.03]], C.iron); drum(s, [[-0.1, 0.023], [HEAD + 0.1, 0.023]], C.wood); for (const z of [-0.15, -0.19]) drum(s, [[z + 0.01, 0.029], [z - 0.01, 0.029]], C.scarf);
  drum(s, [[HEAD + 0.12, 0.03], [HEAD + 0.095, 0.045], [HEAD - 0.095, 0.045], [HEAD - 0.12, 0.03]], (i) => (i === 1 ? C.iron : C.shade)); for (const z of [HEAD + 0.07, HEAD - 0.07]) drum(s, [[z + 0.011, 0.051], [z - 0.011, 0.051]], C.ring);
  const z = HEAD - 0.12; drum(s, [[z, 0.027], [z - 0.04, 0.026]], C.iron); s.spike(ngon(4, 0.028).map(([x, y]) => V(x, y, z - 0.04)), V(0, 0, -POINT), W, C.steel);
  const p = (i, r, x) => { const a = i / 8 * Math.PI * 2; return V(x, Math.cos(a) * r, RING + 0.012 + Math.sin(a) * r); }; for (let i = 0; i < 8; i++) s.loft([i, i + 1].map((n) => ({ w: W, pts: [p(n, 0.022, -0.014), p(n, 0.04, -0.014), p(n, 0.04, 0.014), p(n, 0.022, 0.014)] })), () => C.ring);
}
const THIRD = Math.PI * 2 / 3, made = {}, shape = (name, draw) => (made[name] ||= (() => { const s = new Skin(['a']); draw(s); return s.geometry(); })());
const mesh = (g) => { const m = new THREE.Mesh(g, poly({ rim: 0.5 })); m.castShadow = m.receiveShadow = true; return m; };
// The whole axe as one shape, closed or open.
export const closedShape = () => shape('closed', (s) => { handle(s); for (const i of [-1, 1, 0]) blade(s, i); });
export const openShape = () => shape('open', (s) => { handle(s); for (const i of [-1, 1, 0]) blade(s, i, i * THIRD); });
export const closedAxe = () => mesh(closedShape());
// The same with blades that move. `open(u)` goes from 0 closed to 1 open.
export function foldingAxe() {
  const g = new THREE.Group(), leaves = [-1, 0, 1].map((i) => mesh(shape(`blade${i}`, (s) => blade(s, i)))); g.add(mesh(shape('handle', handle)), ...leaves);
  g.open = (u) => { const e = u * u * (3 - 2 * u); leaves.forEach((l, i) => { l.rotation.z = (i - 1) * e * THIRD; }); }; g.open(0); return g;
}
// The forearm, from just under the elbow to the iron fork the handle turns in. -Z is toward the hand and 0 is the joint. `long` is how far back the elbow is.
export const forearm = (long) => mesh(shape('arm', (s) => {
  const e = long - 0.035; drum(s, [[e + 0.02, 0.05], [e + 0.005, 0.066], [e - 0.03, 0.068], [e - 0.045, 0.055]], C.fur);
  drum(s, [[e - 0.02, 0.054], [e - 0.08, 0.059], [0.12, 0.05], [0.085, 0.044]], (i, k) => C.wood.clone().multiplyScalar(k % 2 ? 1 : 0.86)); for (const [z, r, c] of [[e - 0.065, 0.064, C.belt], [e - 0.115, 0.061, C.iron]]) drum(s, [[z + 0.013, r], [z - 0.013, r]], c);
  for (let i = 0; i < 4; i++) { const z = 0.128 - i * 0.017; drum(s, [[z + 0.0085, 0.044], [z, 0.053], [z - 0.0085, 0.044]], C.rope.clone().multiplyScalar(i % 2 ? 1 : 0.82)); } // the rope, wound round the end
  drum(s, [[0.07, 0.051], [0.045, 0.046]], C.iron); for (const k of [-1, 1]) s.loft([0.055, 0, -0.022].map((z, i) => at(z, [[k * 0.03, -0.024 + i * 0.004], [k * 0.044, -0.022 + i * 0.004], [k * 0.044, 0.022 - i * 0.004], [k * 0.03, 0.024 - i * 0.004]])), () => C.iron); s.loft([-0.05, 0.05].map((x) => ({ w: W, pts: ngon(6, 0.012).map(([y, z]) => V(x, y, z)) })), () => C.ring); // the fork and its pin
}));

const FLIP = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI); // open, one blade points up and two down
// Where the ring of a stuck hook is, up close. That's what her arm goes to when she hangs there.
export const ringAt = (h) => (h.state === 'attached' && h.turn ? h.target.clone().addScaledVector(V(0, 0, 1).applyQuaternion(h.turn), POINT - SINK + RING) : h.target.clone());
// The axe on its way out, stuck, or on its way back.
export class Hook {
  constructor(scene) { this.mesh = foldingAxe(); this.mesh.visible = false; scene.add(this.mesh); this.rope = V(); this.u = 0; }
  // `end` is where its point has got to and `d` the way it flies, `from` is the end of her arm. Once in, it stays exactly as it went in (`h.turn`).
  // It's drawn bigger from far away so you can follow it, or at `h.size`, and only `h.sink` deep if that's set. Returns where the rope goes through its ring.
  place(from, end, d, h, eye, stuck) {
    const m = this.mesh, size = h.size || clamp(end.distanceTo(eye) * 0.075, 1, 2.3); m.visible = true; m.scale.setScalar(size); m.open(clamp01(this.u));
    m.quaternion.copy(stuck && h.turn ? h.turn : lookRotation(d)).multiply(FLIP); const back = V(0, 0, 1).applyQuaternion(m.quaternion);
    m.position.copy(end).addScaledVector(back, (POINT - (stuck ? h.sink ?? SINK : 0)) * size); this.rope.copy(m.position).addScaledVector(back, RING * size);
    const short = 0.02 - this.rope.clone().sub(from).dot(d); if (!stuck && short > 0) { m.position.addScaledVector(d, short); this.rope.addScaledVector(d, short); } // it starts from the end of her arm, not from inside it
    return this.rope;
  }
  hide() { this.mesh.visible = false; }
}

// The few tiny sparks as the blades slide over each other: short bright streaks that fly off her arm and are gone in a fifth of a second.
export class Sparks {
  constructor(scene, n = 24) { this.list = Array.from({ length: n }, () => ({ t: 9, life: 1, p: V(), v: V() })); this.i = 0; this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ fog: false }), n); this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh); }
  burst(at, carry, n) { for (let i = 0; i < n; i++) { const s = this.list[this.i = (this.i + 1) % this.list.length], out = V(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).normalize(); s.t = 0; s.life = 0.1 + Math.random() * 0.14; s.p.copy(at).addScaledVector(out, 0.05); s.v.copy(out).multiplyScalar(2 + Math.random() * 2.5).add(carry); s.carry = carry.clone(); } }
  update(dt) {
    let n = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), hot = new THREE.Color(0xfff3c4), cool = new THREE.Color(0xff8a2a), c = new THREE.Color();
    for (const s of this.list) { if ((s.t += dt) >= s.life) continue; const u = s.t / s.life, way = s.v.clone(); s.v.y -= 9 * dt; s.p.addScaledVector(s.v, dt); if (s.carry) way.sub(s.carry); q.setFromUnitVectors(V(0, 0, 1), dir(way)); const w = 0.011 * (1 - 0.6 * u); m.compose(s.p, q, V(w, w, 0.06 * (1 - 0.5 * u))); this.mesh.setMatrixAt(n, m); this.mesh.setColorAt(n++, c.copy(hot).lerp(cool, u)); }
    this.mesh.count = n; if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
  }
  clear() { for (const s of this.list) s.t = 9; }
}
