// A pine being chopped: the bite in its trunk, the shiver and the snow it drops, the fall, and the stump. What it does is in trees.js.
import { THREE, V, UP, clamp01, lerp } from '../math.js';
import { TREE } from '../config.js';
import { lying, trunkRadius } from '../trees.js';
import { pineGeometry } from './pine.js';
import { poly } from './look.js';

const FLAT = Math.PI / 2, WOOD = [0xf0cf98, 0xd9a56b, 0xb67c4a, 0x8a5a36], NEEDLES = [0x23564a, 0x2b6553, 0x1d4a42], GONE = new THREE.Matrix4().makeScale(0, 0, 0);
const jit = (k = 1) => V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(k), any = (a) => a[Math.floor(Math.random() * a.length)], smooth = (x) => x * x * (3 - 2 * x);
// How wide the boughs are at this share of the tree's height.
const spread = (u) => 0.15 * clamp01((1 - u) / 0.86) * +(u > 0.13);
// The bite of an axe: a wide, short wedge with a lit lower face and a shaded upper one. Its back is open, against the trunk.
function bite() { const g = new THREE.BufferGeometry(), L = V(-1, 0, 0), R = V(1, 0, 0), T = V(0, 0.42, 0.1), B = V(0, -0.42, 0.1), C = V(0, 0.02, 0.12), pos = [], col = [], add = (a, b, c, hex) => { const k = new THREE.Color(hex); for (const p of [a, b, c]) { pos.push(p.x, p.y, p.z); col.push(k.r, k.g, k.b); } }; add(L, C, T, 0x7d4d2a); add(C, R, T, 0x8f5a33); add(L, B, C, 0xf0cf98); add(B, R, C, 0xe3b97c); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }

export class Timber {
  constructor(scene, mesh, pines, wounds, puffs, snow) {
    Object.assign(this, { scene, mesh, pines, wounds, puffs, snow }); this.material = poly({ rim: 0.25 }); this.bite = bite(); this.wood = poly({ rim: 0.1, side: THREE.DoubleSide }); this.shown = new Map(); this.home = pines.map((_, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m; });
  }
  put(i, m) { this.mesh.setMatrixAt(i, m); this.mesh.instanceMatrix.needsUpdate = true; }
  drop(t, s) { for (const o of s.parts) { this.scene.remove(o); o.traverse((q) => { if (q.geometry && q.geometry !== this.bite) q.geometry.dispose(); }); } this.put(t.i, this.home[t.i]); this.shown.delete(t); }
  clear() { for (const [t, s] of [...this.shown]) this.drop(t, s); }

  update(game, alpha, dt) {
    const cut = game.trees.cut; for (const [t, s] of [...this.shown]) if (!cut.includes(t)) this.drop(t, s);
    for (const t of cut) {
      let s = this.shown.get(t); if (!s) this.shown.set(t, s = { parts: [], bites: [], hidden: false, turn: t.c.tint * 6, due: 0 });
      const { c } = t, r = trunkRadius(c.h), stands = t.state === 'standing', now = game.time - (1 - alpha) * 0.02, since = now - t.shaken, th = lerp(t.was, t.th, alpha);
      // It shivers after a blow, away from the axe and back.
      const sway = stands && since < 0.9 ? 0.022 * Math.sin(since * 26) * (1 - since / 0.9) ** 2 : 0, lean = new THREE.Quaternion().setFromAxisAngle(UP.clone().cross(t.way).normalize(), sway);
      if (stands && (sway || s.sway)) { s.sway = sway; this.put(t.i, new THREE.Matrix4().makeTranslation(c.x, 0, c.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(lean)).multiply(new THREE.Matrix4().makeTranslation(-c.x, 0, -c.z)).multiply(this.home[t.i])); }
      if (stands) while (s.bites.length < t.notches.length) { const n = t.notches[s.bites.length], m = new THREE.Mesh(this.bite, this.wood); m.position.set(c.x, t.cut, c.z).addScaledVector(n, r * 0.84); m.quaternion.setFromUnitVectors(V(0, 0, 1), n); m.scale.set(r * 0.72, r * 0.8, r * 0.8); this.scene.add(m); s.parts.push(m); s.bites.push(m); }
      if (!stands && !s.hidden) this.split(t, s);
      if (!s.top) continue;
      s.top.visible = t.state !== 'gone'; if (t.state === 'gone') continue;
      const { foot, along } = lying(t, th), sunk = t.state === 'sinking' ? smooth(clamp01((t.t - (1 - alpha) * 0.02) / TREE.sinks)) * 0.17 * c.h : 0, down = t.stop < FLAT ? 0 : smooth(clamp01((th - 1.05) / (FLAT - 1.05)));
      s.top.position.copy(foot).setY(foot.y - sunk); s.top.scale.y = 1 - 0.42 * down; s.tilt.quaternion.setFromUnitVectors(UP, along); // the boughs under it fold as it lands
      if (t.state === 'falling' && !t.landed) for (s.due += dt * 60 * (th / FLAT) * this.wounds.few; s.due > 1; s.due--) { const u = 0.2 + Math.random() * 0.75, at = foot.clone().addScaledVector(along, u * c.h - t.cut).add(jit(spread(u) * c.h * 1.6)); this.puffs.add(at, t.way.clone().multiplyScalar(2 * u).add(jit(2)), { size: 0.1, grow: 0.3, life: 0.7, color: Math.random() < 0.6 ? 0xffffff : 0xd3e2f4, alpha: 0.5, puff: true, drag: 1 }); }
      if (t.state !== 'gone' && t.landed && t.stop >= FLAT) this.snow.stamp(foot, foot.clone().addScaledVector(along, c.h * 0.8), 0.1 * c.h, 0.8);
    }
  }
  // From one standing tree to a stump and everything above it.
  split(t, s) {
    const { c } = t, at = t.cut / c.h, turn = new THREE.Quaternion().setFromAxisAngle(UP, s.turn), local = t.way.clone().applyQuaternion(turn.clone().invert()), lean = [-local.x * 0.45, -local.z * 0.45]; // cut through a little higher on her side
    for (const b of s.bites) this.scene.remove(b); s.parts = []; s.hidden = true; this.put(t.i, GONE);
    const make = (stump) => { const m = new THREE.Mesh(pineGeometry({ at, lean, stump }), this.material); m.castShadow = m.receiveShadow = true; m.scale.setScalar(c.h); m.quaternion.copy(turn); return m; };
    const stump = make(true), top = make(false); stump.position.set(c.x, 0, c.z); top.position.y = -t.cut; s.tilt = new THREE.Group(); s.tilt.add(top); s.top = new THREE.Group(); s.top.add(s.tilt); this.scene.add(stump, s.top); s.parts.push(stump, s.top);
  }
  chips(at, way, n, speed, size = 0.16) { for (let i = 0; i < n * this.wounds.few; i++) { const k = size * (0.5 + Math.random()); this.wounds.chip(at.clone().add(jit(0.4)), way.clone().multiplyScalar(speed * (0.3 + Math.random())).add(jit(6)).add(V(0, 2 + Math.random() * 3, 0)), k, { color: any(WOOD), life: 1.2 + Math.random() }); } }
  // A chunk of snow, the same as what breaks off a ledge.
  lump(at, vel) { const k = 0.18 + Math.random() * 0.3; this.wounds.shards.add(at, vel, { size: V(k, k * 0.8, k), life: 1.4 + Math.random(), color: Math.random() < 0.65 ? 0xffffff : 0xdfe9f7, drop: 20, spin: 4, bounce: 0 }); }
  // Snow shaken off the boughs, in soft lumps that fall.
  shed(c, n, from = 0.18, to = 0.9) { for (let i = 0; i < n * this.wounds.few; i++) { const u = from + Math.random() * (to - from), a = Math.random() * 6.28, q = spread(u) * c.h * (0.5 + 0.5 * Math.random()); this.puffs.add(V(c.x + Math.cos(a) * q, u * c.h, c.z + Math.sin(a) * q), V(Math.cos(a), -1, Math.sin(a)), { size: 0.08 + Math.random() * 0.1, grow: 0.2, life: 0.9 + Math.random() * 0.8, color: Math.random() < 0.6 ? 0xffffff : 0xd3e2f4, alpha: 0.6, drop: 7, drag: 0.7, puff: true }); } }
  hit(e) { const c = e.tree.c, out = e.point.clone().sub(V(c.x, e.point.y, c.z)).normalize(); this.chips(e.point, out.multiplyScalar(0.7).add(e.dir.clone().multiplyScalar(0.6)), e.big ? 34 : 20, 7); this.shed(c, e.big ? 60 : 36); }
  goes(e) { this.chips(e.point, e.dir, 14, 4, 0.22); }
  lands(e) {
    const line = (u) => e.from.clone().lerp(e.to, u), c = e.tree.c, side = V(-e.dir.z, 0, e.dir.x), w = this.wounds;
    for (let i = 0; i < 90 * w.few; i++) { const u = Math.random(), k = Math.random() < 0.5 ? -1 : 1, wide = spread(0.14 + u * 0.8) * c.h; this.puffs.add(line(u).addScaledVector(side, k * wide * Math.random()).add(V(0, 0.3, 0)), side.clone().multiplyScalar(k * (3 + Math.random() * 7)).add(V(0, 1.5 + Math.random() * 4, 0)).add(jit(2)), { size: 0.12, grow: 0.3 + Math.random() * 0.4, life: 0.6 + Math.random() * 0.6, color: i % 3 ? 0xffffff : 0xd3e2f4, alpha: 0.5, puff: true, drag: 2.2 }); if (i % 2) this.lump(line(u).addScaledVector(side, k * wide * Math.random()).add(V(0, 0.5, 0)), side.clone().multiplyScalar(k * (2 + Math.random() * 6)).add(V(0, 2 + Math.random() * 5, 0)).add(jit(2))); }
    for (let i = 0; i < 26 * w.few; i++) w.chip(line(Math.random()).add(V(0, 0.6, 0)), jit(12).add(V(0, 6, 0)), 0.16 + Math.random() * 0.2, { color: any(NEEDLES), life: 1.4 + Math.random() });
    if (e.flat) w.ring(line(0.85).setY(0.3), 7, 0.5);
  }
  breaks(e) {
    const line = (u) => e.from.clone().lerp(e.to, u), w = this.wounds, h = e.tree.c.h;
    for (let i = 0; i < 9; i++) w.ice.add(line((i + 0.5) / 9 * 0.85), jit(9).add(V(0, 4, 0)), { size: V(0.03 * h * 0.8, 0.09 * h, 0.03 * h * 0.8), life: 2.6 + Math.random(), color: any(WOOD.slice(1)), spin: 5 });
    for (let i = 0; i < 70 * w.few; i++) w.chip(line(Math.random()).add(jit(2.5)), jit(15).add(V(0, 5, 0)), 0.2 + Math.random() * 0.4, { color: i % 3 ? any(NEEDLES) : any(WOOD), life: 1.5 + Math.random() });
    for (let i = 0; i < 60 * w.few; i++) this.puffs.add(line(Math.random()).add(jit(3)), jit(10), { size: 0.12, grow: 0.45, life: 0.5 + Math.random() * 0.5, color: i % 2 ? 0xffffff : 0xd3e2f4, alpha: 0.5, puff: true, drag: 2.5 }); for (let i = 0; i < 50 * w.few; i++) this.lump(line(Math.random()).add(jit(3)), jit(11).add(V(0, 3, 0)));
  }
}
