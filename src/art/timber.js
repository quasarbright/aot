// A pine being chopped: the chips and the snow it drops, the fall, and the stump. What it does is in trees.js.
import { THREE, V, UP, clamp01, lerp } from '../math.js';
import { TREE } from '../config.js';
import { lying } from '../trees.js';
import { boughs as spread, pineGeometry, pineSkin } from './pine.js';
import { PineSnow } from './pinesnow.js';

const FLAT = Math.PI / 2, WOOD = [0xf0cf98, 0xd9a56b, 0xb67c4a, 0x8a5a36], NEEDLES = [0x23564a, 0x2b6553, 0x1d4a42], GONE = new THREE.Matrix4().makeScale(0, 0, 0);
const jit = (k = 1) => V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(k), any = (a) => a[Math.floor(Math.random() * a.length)], smooth = (x) => x * x * (3 - 2 * x);
export class Timber {
  constructor(scene, mesh, pines, wounds, puffs, snow) {
    Object.assign(this, { scene, mesh, pines, wounds, puffs, snow }); this.material = pineSkin(); this.white = new PineSnow(mesh, pines); this.shown = new Map(); this.home = pines.map((_, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m; });
  }
  put(i, m) { this.mesh.setMatrixAt(i, m); this.mesh.instanceMatrix.needsUpdate = true; }
  drop(t, s) { for (const o of s.parts) { this.scene.remove(o); o.traverse((q) => { if (q.geometry) q.geometry.dispose(); }); } this.put(t.i, this.home[t.i]); this.shown.delete(t); }
  clear() { for (const [t, s] of [...this.shown]) this.drop(t, s); this.white.clear(); }

  update(game, alpha, dt) {
    this.white.update(dt, game.player.pos, (i) => game.trees.standing(i)); this.passing(game);
    const cut = game.trees.cut; for (const [t, s] of [...this.shown]) if (!cut.includes(t)) this.drop(t, s);
    for (const t of cut) {
      let s = this.shown.get(t); if (!s) this.shown.set(t, s = { parts: [], turn: t.c.tint * 6, due: 0 });
      const { c } = t, th = lerp(t.was, t.th, alpha);
      if (!s.top) this.split(t, s);
      const bare = this.white.gone(t.i), a = s.snow; if (a.array[0] !== bare) { for (let i = 0; i < a.count; i++) a.setXY(i, bare, a.array[1]); a.needsUpdate = true; }
      s.top.visible = t.state !== 'gone'; if (t.state === 'gone') continue;
      const { foot, along } = lying(t.sliding ? { ...t, way: t.wasWay.clone().lerp(t.way, alpha).normalize() } : t, th), sunk = t.state === 'sinking' ? smooth(clamp01((t.t - (1 - alpha) * 0.02) / TREE.sinks)) * 0.17 * c.h : 0, down = t.stop < FLAT ? 0 : smooth(clamp01((th - 1.05) / (FLAT - 1.05)));
      s.top.position.copy(foot).setY(foot.y - sunk); s.top.scale.y = 1 - 0.5 * down; s.tilt.quaternion.setFromUnitVectors(UP, along); // the boughs under it fold as it lands
      if (t.state === 'falling' && !t.landed) for (s.due += dt * 60 * (th / FLAT) * this.wounds.few; s.due > 1; s.due--) { const u = 0.2 + Math.random() * 0.75, at = foot.clone().addScaledVector(along, u * c.h - t.cut).add(jit(spread(u) * c.h * 1.6)); this.puffs.add(at, t.way.clone().multiplyScalar(2 * u).add(jit(2)), { size: 0.1, grow: 0.3, life: 0.7, color: Math.random() < 0.6 ? 0xffffff : 0xd3e2f4, alpha: 0.5, puff: true, drag: 1 }); }
      if (t.sliding) for (s.due += dt * 26 * this.wounds.few; s.due > 1; s.due--) { const at = game.trees.touch(t).add(jit(2.4)), v = t.way.clone().cross(UP).multiplyScalar(-Math.sign(t.turn) * (1 + Math.random() * 3)); if (Math.random() < 0.5) this.lump(at, v.setY(0.5)); else this.puffs.add(at, v.setY(0.6), { size: 0.12, grow: 0.35, life: 0.7, color: 0xffffff, alpha: 0.5, puff: true, drag: 1.5 }); } // it scrapes the snow off with it
      if (t.state !== 'gone' && t.landed && t.stop >= FLAT) this.snow.stamp(foot, foot.clone().addScaledVector(along, c.h * 0.8), 0.1 * c.h, 0.8);
    }
  }
  // From one standing tree to a stump and everything above it.
  split(t, s) {
    const { c } = t, at = t.cut / c.h, turn = new THREE.Quaternion().setFromAxisAngle(UP, s.turn), local = t.way.clone().applyQuaternion(turn.clone().invert()), lean = [-local.x * 0.45, -local.z * 0.45]; // cut through a little higher on her side
    this.put(t.i, GONE);
    const make = (stump) => { const m = new THREE.Mesh(pineGeometry({ at, lean, stump, broken: !!t.by }), this.material); m.castShadow = m.receiveShadow = true; m.scale.setScalar(c.h); m.quaternion.copy(turn); return m; };
    const stump = make(true), top = make(false); stump.position.set(c.x, 0, c.z); top.position.y = -t.cut; s.tilt = new THREE.Group(); s.tilt.add(top); s.top = new THREE.Group(); s.top.add(s.tilt); this.scene.add(stump, s.top); s.parts.push(stump, s.top);
    s.snow = new THREE.BufferAttribute(new Float32Array(top.geometry.attributes.position.count * 2), 2); top.geometry.setAttribute('aSnow', s.snow); stump.geometry.setAttribute('aSnow', s.snow.clone());
  }
  chips(at, way, n, speed, size = 0.16) { for (let i = 0; i < n * this.wounds.few; i++) { const k = size * (0.5 + Math.random()); this.wounds.chip(at.clone().add(jit(0.4)), way.clone().multiplyScalar(speed * (0.3 + Math.random())).add(jit(6)).add(V(0, 2 + Math.random() * 3, 0)), k, { color: any(WOOD), life: 1.2 + Math.random() }); } }
  // A chunk of snow, the same as what breaks off a ledge.
  lump(at, vel, size = 1) { const k = (0.18 + Math.random() * 0.3) * size; this.wounds.shards.add(at, vel, { size: V(k, k * 0.8, k), life: 1.4 + Math.random(), color: Math.random() < 0.65 ? 0xffffff : 0xdfe9f7, drop: 20, spin: 4, bounce: 0 }); }
  // Snow shaken off the boughs, in soft lumps that fall.
  shed(c, n, from = 0.18, to = 0.9) { for (let i = 0; i < n * this.wounds.few; i++) { const u = from + Math.random() * (to - from), a = Math.random() * 6.28, q = spread(u) * c.h * (0.5 + 0.5 * Math.random()); this.puffs.add(V(c.x + Math.cos(a) * q, u * c.h, c.z + Math.sin(a) * q), V(Math.cos(a), -1, Math.sin(a)), { size: 0.08 + Math.random() * 0.1, grow: 0.2, life: 0.9 + Math.random() * 0.8, color: Math.random() < 0.6 ? 0xffffff : 0xd3e2f4, alpha: 0.6, drop: 7, drag: 0.7, puff: true }); } }
  hit(e) { const c = e.tree.c, out = e.point.clone().sub(V(c.x, e.point.y, c.z)).normalize(); this.chips(e.point, out.multiplyScalar(0.7).add(e.dir.clone().multiplyScalar(0.6)), e.big ? 34 : 20, 7); this.snowfall(e.tree.i, c); }
  shakes(e) { this.snowfall(e.i, e.c, e.dir); }
  // All its snow comes down in chunks and powder, if it still had any.
  snowfall(i, c, dir = null) {
    if (!this.white.knock(i, dir)) return this.shed(c, 8);
    this.shed(c, 40); for (let n = 0; n < 130 * this.wounds.few; n++) { const u = 0.2 + Math.random() * 0.75, a = Math.random() * 6.28, q = spread(u) * c.h * (0.6 + 0.4 * Math.random()); this.lump(V(c.x + Math.cos(a) * q, u * c.h, c.z + Math.sin(a) * q), V(Math.cos(a) * 2, -1 - Math.random() * 3, Math.sin(a) * 2).add(jit(1.5)), 1.3 + Math.random() * c.h * 0.06); }
    for (let n = 0; n < 90 * this.wounds.few; n++) { const u = 0.15 + Math.random() * 0.6, a = Math.random() * 6.28, q = spread(u) * c.h * 1.1; this.puffs.add(V(c.x + Math.cos(a) * q, u * c.h, c.z + Math.sin(a) * q), V(Math.cos(a) * 1.5, -3, Math.sin(a) * 1.5), { size: 0.12 + Math.random() * 0.2, grow: 0.35, life: 0.8 + Math.random() * 0.8, color: 0xffffff, alpha: 0.6, puff: true, drop: 3, drag: 1.2 }); } // powder hanging in the air after it
  }
  // She, or a giant walking by, only leaves a mark in the snow it goes through, and knocks a little of it loose.
  passing(game) {
    const p = game.player; if (!p.dead) this.brushed(this.white.brush(p, p.pos, 1.8), p.pos, p.vel, 5);
    for (const g of game.giants) if (!g.dead && g.pos.distanceTo(p.pos) < 90) g.capsules().forEach((c, k) => { if (c.a.y > 2) this.brushed(this.white.brush(g.id + ':' + k, c.b, c.r + 0.7), c.b, V(), 6); });
  }
  brushed(c, at, vel, n) { if (!c) return; const to = V(c.x - at.x, 0, c.z - at.z).normalize().multiplyScalar(0.4); for (let i = 0; i < n * this.wounds.few; i++) { const p = at.clone().add(to).add(jit(1)); if (i % 2) this.lump(p, vel.clone().multiplyScalar(0.15).add(jit(2))); else this.puffs.add(p, vel.clone().multiplyScalar(0.2).add(jit(2)), { size: 0.08, grow: 0.25, life: 0.7, color: 0xffffff, alpha: 0.5, puff: true, drop: 5, drag: 1 }); } if (this.onBrush && vel.lengthSq()) this.onBrush(); }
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
