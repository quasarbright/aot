// Loose pieces: chips and blocks of ice that tumble and settle, and bright meltwater that sprays and splats.
import { THREE, V, clamp01, rng } from '../math.js';
import { poly } from './look.js';

// A block with its corners knocked about, shaded a little darker underneath.
function block() {
  const r = rng(9), g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position, seen = new Map(), col = [];
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].join(); if (!seen.has(k)) seen.set(k, V(...k.split(',').map((n) => +n * (0.72 + r() * 0.5)))); const v = seen.get(k); p.setXYZ(i, v.x, v.y, v.z); }
  for (let i = 0; i < p.count; i += 3) { const s = 0.86 + ((i / 6 | 0) % 3) * 0.11; for (let k = 0; k < 3; k++) col.push(s, s, s); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const SHAPE = block(), UP = V(0, 1, 0);

export class Pieces {
  // wet: drops that stretch as they fly and flatten where they land. Otherwise solid blocks.
  constructor(scene, n, wet) {
    this.n = n; this.i = 0; this.wet = wet; this.list = Array.from({ length: n }, () => ({ life: 0 })); this.mesh = new THREE.InstancedMesh(SHAPE, wet ? new THREE.MeshBasicMaterial({ vertexColors: true }) : poly({ rim: 0.5 }), n);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.mesh.frustumCulled = false; this.mesh.castShadow = !wet; this.mesh.receiveShadow = !wet; this.mesh.count = 0; scene.add(this.mesh); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.c = new THREE.Color();
  }
  add(p, v, { size = V(0.3, 0.3, 0.3), life = 2, color = 0xffffff, drop = 22, spin = 8, bounce = 0.32, carry = null }) { const r = () => Math.random() - 0.5; Object.assign(this.list[this.i = (this.i + 1) % this.n], { p: p.clone(), v: v.clone(), size: size.clone(), life, max: life, color, drop, bounce, carry: carry && carry.clone(), axis: V(r(), r(), r() + 0.01).normalize(), angle: Math.random() * 6, spin: (0.4 + Math.random()) * spin, down: false }); }
  // `slow` holds the pieces in the air; what they carry from you keeps going, so they stay around you.
  update(dt, eye, slow = 1) {
    const real = dt; dt *= slow; let live = 0;
    for (const o of this.list) {
      if (o.life <= 0) continue; o.life -= dt; if (o.life <= 0) continue;
      const rest = this.wet ? 0.03 : Math.min(o.size.x, o.size.y, o.size.z) * 0.42;
      if (!o.down) { o.v.y -= o.drop * dt; o.p.addScaledVector(o.v, dt); if (o.carry) o.p.addScaledVector(o.carry.multiplyScalar(Math.exp(-0.9 * real)), real); o.angle += o.spin * dt; if (o.p.y < rest) { o.p.y = rest; if (this.wet || Math.abs(o.v.y) < 2.2) { o.down = true; if (this.wet) o.life = Math.min(o.life, 1.1); } else { o.v.y *= -o.bounce; o.v.x *= 0.6; o.v.z *= 0.6; o.spin *= 0.5; } } }
      const end = clamp01(o.life / (this.wet ? 0.7 : 1)), s = o.size.clone().multiplyScalar(o.down ? 1 : 0.02 + 0.98 * clamp01((o.p.distanceTo(eye) - 1.5) / 4.5)); // never a block in your face
      if (this.wet && o.down) { this.q.setFromAxisAngle(UP, o.angle); this.m.compose(o.p, this.q, V(s.x * 2.6 * end, 0.04, s.x * 2.2 * end)); }
      else if (this.wet) { const l = o.v.length(); this.q.setFromUnitVectors(UP, o.v.clone().divideScalar(l || 1)); this.m.compose(o.p, this.q, V(s.x * end, s.y * (1 + l * 0.09), s.x * end)); }
      else { this.q.setFromAxisAngle(o.axis, o.angle); this.m.compose(o.p.clone().add(V(0, -(1 - end) * s.y * 0.9, 0)), this.q, s); } // sinks into the snow
      this.mesh.setMatrixAt(live, this.m); this.mesh.setColorAt(live, this.c.set(o.color)); live++;
    }
    this.mesh.count = live; this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
  clear() { for (const o of this.list) o.life = 0; }
}

const ICE = [0x2f74b0, 0x4c9bcd, 0x8fd0ea, 0xdff2fb, 0x24609c], MELT = [0x19c8f2, 0x0aa4e0, 0x7ff3ff, 0x12b5ee], any = (a) => a[Math.floor(Math.random() * a.length)], jit = () => V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);

export class Wounds {
  constructor(scene, puffs) { this.age = 9; this.pools = []; this.poolMesh = new THREE.CircleGeometry(1, 11).rotateX(-Math.PI / 2); { const a = this.poolMesh.attributes.position; for (let i = 1; i < a.count - 1; i++) { const k = 0.8 + 0.3 * Math.abs(Math.sin(i * 2.7)); a.setX(i, a.getX(i) * k); a.setZ(i, a.getZ(i) * k); } a.setX(a.count - 1, a.getX(1)); a.setZ(a.count - 1, a.getZ(1)); } this.poolSkin = new THREE.MeshLambertMaterial({ color: 0x4fb9dd, emissive: 0x0d5f86 }); this.scene = scene; this.ice = new Pieces(scene, 260, false); this.water = new Pieces(scene, 420, true); this.puffs = puffs; this.jets = []; this.few = 1; this.flash = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xf4feff })); this.flash.visible = false; scene.add(this.flash); }
  // A cut: chips and water thrown the way the blade went. `k` is how big a deal it is.
  cut(at, way, { k = 1, chips = 14, drops = 34, up = 5, speed = 13, with: push = null } = {}) {
    for (let i = 0; i < chips * this.few; i++) { const s = (0.12 + Math.random() ** 2 * 0.5) * k; this.ice.add(at.clone().addScaledVector(jit(), 0.9 * k), way.clone().multiplyScalar(speed * Math.random() ** 1.4).addScaledVector(jit(), 13 * k).add(V(0, up * Math.random() * 1.3, 0)), { size: V(s, s * (0.6 + Math.random()), s * (0.5 + Math.random() * 0.8)), life: 1.6 + Math.random() * 1.6, color: any(ICE), spin: 14, carry: push && push.clone().multiplyScalar(0.55 + Math.random() * 0.75) }); }
    for (let i = 0; i < drops * this.few; i++) { const s = (0.07 + Math.random() * 0.17) * k; this.water.add(at.clone().addScaledVector(jit(), 0.5 * k), way.clone().multiplyScalar(speed * 1.5 * Math.random() ** 1.3).addScaledVector(jit(), 9 * k).add(V(0, up * Math.random() * 1.5, 0)), { size: V(s, s, s), life: 2.2, color: any(MELT), drop: 20, carry: push && push.clone().multiplyScalar(0.55 + Math.random() * 0.75) }); }
  }
  // A quick bright sliver along the line of the cut.
  slice(at, along, len) { if (this.few < 1) return; this.flash.position.copy(at); this.flash.quaternion.setFromUnitVectors(V(1, 0, 0), along); this.flashLen = len; this.flashT = 0.13; }
  jet(where, time) { this.jets.push({ where, time, left: time, due: 0 }); }
  // The body comes apart where it lies: `bones` are its capsules.
  shatter(bones, center, { chunk = 1.25, throwOut = 3, lift = 3.5, push = null, snow = true } = {}) {
    for (const { a, b, r } of bones) { const L = a.distanceTo(b), n = Math.max(1, Math.round(L / (this.few < 1 ? 2.4 : chunk))); for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, (i + 0.5) / n), s = r * (1.25 + Math.random() * 0.6) * (0.6 + 0.4 * chunk / 1.25), out = p.clone().sub(center).setY(0).normalize(); this.ice.add(p, out.multiplyScalar(1 + Math.random() * throwOut).add(V(0, 1.5 + Math.random() * lift, 0)), { carry: push && Math.random() < 0.6 ? push.clone().multiplyScalar(0.3 + Math.random() * 0.9) : null, size: V(s, s * (0.7 + Math.random() * 0.5), s * (0.8 + Math.random() * 0.4)), life: 4.5 + Math.random() * 1.6, color: any(ICE), spin: 2.2, bounce: 0.18 }); if (snow && Math.random() < 0.8) this.snow(p, 2, r + 0.6); } }
  }
  // Shards fly out, nearly stop in the air, then rain down.
  hang() { this.age = 0; }
  puddle(at, r) { const m = new THREE.Mesh(this.poolMesh, this.poolSkin); m.receiveShadow = true; m.position.copy(at); this.scene.add(m); this.pools.push({ m, r, age: 0 }); }
  snow(at, n, r) { for (let i = 0; i < n * this.few; i++) { const a = Math.random() * 6.28, q = r; r = q * (0.35 + Math.random() * 0.65); this.puffs.add(V(at.x + Math.cos(a) * r * 0.4, Math.max(0.2, Math.min(at.y, 0.8)), at.z + Math.sin(a) * r * 0.4), V(Math.cos(a) * r * 2.4, 1 + Math.random() * 1.8, Math.sin(a) * r * 2.4), { size: 0.3, grow: 0.55 * r, life: 0.7 + Math.random() * 0.7, color: i % 2 ? 0xffffff : 0xd3e2f4, alpha: 0.85, puff: true }); r = q; } }
  breath(at, way) { this.puffs.add(at.clone().addScaledVector(jit(), 0.7), way.clone().multiplyScalar(7 + Math.random() * 5).addScaledVector(jit(), 2.5), { size: 0.18, grow: 0.95, life: 0.9, color: 0xf4faff, alpha: 0.6, puff: true, drag: 1.6 }); }
  update(dt, eye) {
    for (const j of this.jets) { j.left -= dt; j.due += dt * 90 * this.few * (0.35 + 0.65 * Math.abs(Math.sin(j.left * 11))) * clamp01(j.left / j.time + 0.15); const w = j.where(); while (w && j.due > 1) { j.due--; const s = 0.09 + Math.random() * 0.16; this.water.add(w.at.clone().addScaledVector(jit(), 0.35), w.way.clone().multiplyScalar(5 + Math.random() * 6).addScaledVector(jit(), 3.5), { size: V(s, s, s), life: 2, color: any(MELT), drop: 18 }); } }
    this.jets = this.jets.filter((j) => j.left > 0); this.age += dt; const slow = this.age > 0.14 && this.age < 0.53 ? 0.1 : 1; this.ice.update(dt, eye, slow); this.water.update(dt, eye, slow);
    for (const p of this.pools) { p.age += dt; const g = clamp01(p.age / 2.2), s = p.r * (1 - (1 - g) ** 2) * clamp01((7 - p.age) / 1.5); p.m.position.y = 0.07; p.m.scale.set(s, 1, s * 0.85); if (p.age > 7) this.scene.remove(p.m); } this.pools = this.pools.filter((p) => p.age <= 7);
    this.flashT = Math.max(0, (this.flashT || 0) - dt); const f = this.flashT / 0.13; this.flash.visible = f > 0; if (f > 0) this.flash.scale.set(this.flashLen * (1.25 - f * 0.5), 0.16 * f, 0.16 * f);
  }
  clear() { this.jets.length = 0; for (const p of this.pools) this.scene.remove(p.m); this.pools = []; this.age = 9; this.ice.clear(); this.water.clear(); this.flashT = 0; }
}
