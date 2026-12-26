// The snow on the pines. What shakes a tree (an axe, a giant's blow, another tree) knocks all of it off, from the top down.
// Whatever only brushes past presses its own shape into the snow it went through. New snow settles once you've been gone a while.
import { THREE, V, UP, clamp01 } from '../math.js';
import { MARKS, boughs } from './pine.js';

const DROPS = 0.35, SHAKES = 0.9, SETTLE = 90, AWAY = 45, GAP = 0.45; // seconds to lose it, seconds it trembles, seconds and meters before new snow, meters between marks
export class PineSnow {
  constructor(mesh, pines) { Object.assign(this, { mesh, pines, time: 0, off: new Map(), marked: new Map(), last: new Map(), next: 0 }); this.home = pines.map((_, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m; }); }
  set(i, bare, marked) { const a = this.mesh.geometry.attributes.aSnow; a.setXY(i, bare, marked); a.needsUpdate = true; }
  bare(i) { return this.off.has(i); }
  // Knocked off. Says whether there was any left to fall. `dir` is which way the tree is struck, if it's still standing.
  knock(i, dir = null) { const o = this.off.get(i), had = !o; if (o) { if (dir && this.time - o.shook > SHAKES) Object.assign(o, { shook: this.time, dir }); } else this.off.set(i, { at: this.time, shook: this.time, dir }); return had; }
  // How far down the tree the snow is gone, 0 to 1.
  gone(i) { const o = this.off.get(i); return o ? clamp01((this.time - o.at) / DROPS) : 0; }
  // A body r wide going by at p. True when it pressed a new mark into the snow.
  brush(who, p, r) {
    const was = this.last.get(who); if (was && was.distanceTo(p) < Math.max(GAP, r * 0.5)) return false; this.last.set(who, p.clone()); let hit = null;
    for (let i = 0; i < this.pines.length; i++) { const c = this.pines[i], x = c.x - p.x, z = c.z - p.z, h = c.h; if (Math.abs(x) > 8 || Math.abs(z) > 8 || p.y > h + r || this.off.has(i)) continue; const wide = boughs(p.y / h) * h, d = Math.hypot(x, z); if (d < wide + r * 0.8 && d > wide - r - 1.6) { this.marked.set(i, this.time); this.set(i, 0, 1); hit = c; } }
    if (hit) { MARKS.value[this.next].set(p.x, p.y, p.z, r); this.next = (this.next + 1) % MARKS.value.length; } return hit;
  }
  // `standing(i)`: only those are drawn from here, the others belong to timber.js.
  update(dt, at, standing) {
    this.time += dt;
    for (const [i, o] of this.off) { const c = this.pines[i], since = this.time - o.shook; if (this.time - o.at < DROPS + 0.2) this.set(i, this.gone(i), 0);
      if (o.dir && standing(i)) { const k = since < SHAKES ? 0.05 * Math.sin(since * 24) * (1 - since / SHAKES) ** 2 : 0; if (k || o.moved) { const q = new THREE.Quaternion().setFromAxisAngle(V(o.dir.z, 0, -o.dir.x).normalize(), k), m = new THREE.Matrix4().makeTranslation(c.x, 0, c.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-c.x, 0, -c.z)).multiply(this.home[i]); this.mesh.setMatrixAt(i, k ? m : this.home[i]); this.mesh.instanceMatrix.needsUpdate = true; } o.moved = !!k; }
      if (this.time - o.at > SETTLE && Math.hypot(c.x - at.x, c.z - at.z) > AWAY && standing(i)) { this.off.delete(i); this.set(i, 0, 0); } }
    for (const [i, t] of this.marked) { const c = this.pines[i]; if (this.time - t > SETTLE && Math.hypot(c.x - at.x, c.z - at.z) > AWAY) { this.marked.delete(i); this.set(i, this.gone(i), 0); } }
  }
  clear() { for (const i of new Set([...this.off.keys(), ...this.marked.keys()])) { this.set(i, 0, 0); this.mesh.setMatrixAt(i, this.home[i]); this.mesh.instanceMatrix.needsUpdate = true; } this.off.clear(); this.marked.clear(); this.last.clear(); MARKS.value.forEach((m) => m.set(0, -99, 0, 0)); }
}
