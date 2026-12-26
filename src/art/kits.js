// The two things that could drive her bursts instead of gas: a belt of carved runes, and Freyja's falcon cloak. Each has a part she
// wears and a part that's left hanging in the air. They're drawn in her own space: hips near 0, front is -Z.
import { THREE, V, clamp, clamp01, dir, lerp, rng } from '../math.js';
import { BURST } from '../config.js';
import { KIT, RUNES } from '../kit.js';
import { Skin } from './body.js';
import { poly } from './look.js';

const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c); }, color = (h) => new THREE.Color(h);
const solid = (draw) => { const s = new Skin(['a']); draw(s, { a: 1 }); const m = new THREE.Mesh(s.geometry(), poly()); m.castShadow = m.receiveShadow = true; return m; };
const ngon = (n, a, b = a, turn = 0.5) => Array.from({ length: n }, (_, i) => { const t = (i + turn) / n * Math.PI * 2; return [Math.cos(t) * a, Math.sin(t) * b]; });

// A rune as flat bars in the XY plane, `w` wide and `deep` thick, 2 tall.
function rune(strokes, w, deep) {
  const s = new Skin(['a']), W = { a: 1 }, white = color(0xffffff);
  for (const line of strokes) for (let i = 1; i < line.length; i++) {
    const a = V(...line[i - 1], 0), b = V(...line[i], 0), d = dir(b.clone().sub(a)), n = V(-d.y, d.x, 0).multiplyScalar(w / 2), end = (p, k) => { const c = p.clone().addScaledVector(d, k * w * 0.3); return { w: W, pts: [c.clone().add(n), c.clone().sub(n), c.clone().sub(n).add(V(0, 0, deep)), c.clone().add(n).add(V(0, 0, deep))] }; };
    s.loft([end(a, -1), end(b, 1)], () => white);
  }
  return s.geometry();
}

// --- the rune belt ------------------------------------------------------------------------------
const STONE = 0x4d5a70, BRONZE = 0xd99a45, LEATHER = 0x5d3c28, DARK = color(0x25324a), LIT = color(0x5fe6ff), HOT = color(0xffffff);
const AROUND = [-0.98, 0, 0.98]; // where the stones sit, turned about the hips from the middle of the back
class RuneBelt {
  constructor(art, at) {
    const belt = solid((s, w) => {
      const ring = (y, k) => ({ w, pts: ngon(12, 0.13 * k, 0.112 * k).map(([x, z]) => V(x, y, z)) });
      s.loft([ring(-0.004, 1.36), ring(0.1, 1.24)], () => color(LEATHER)); s.loft([ring(-0.012, 1.4), ring(0.008, 1.39)], () => color(BRONZE)); s.loft([ring(0.092, 1.29), ring(0.11, 1.26)], () => color(BRONZE));
      s.loft([-0.176, -0.156].map((z) => ({ w, pts: ngon(8, 0.046, 0.054).map(([x, y]) => V(x, y + 0.05, z)) })), () => color(BRONZE)); // the buckle
    });
    art.body.attach('pelvis', belt, at);
    this.stones = AROUND.map((turn, i) => {
      const g = new THREE.Group(), disc = solid((s, w) => { const ring = (z, r) => ({ w, pts: ngon(8, r).map(([x, y]) => V(x, y, z)) }); s.loft([ring(-0.012, 0.082), ring(0.018, 0.084), ring(0.026, 0.074)], () => color(BRONZE)); s.loft([ring(0.02, 0.07), ring(0.04, 0.064)], () => color(STONE)); });
      const mark = new THREE.Mesh(rune(RUNES[i], 0.3, 0.2), new THREE.MeshBasicMaterial({ color: DARK })); mark.scale.set(0.043, 0.043, 0.03); mark.position.z = 0.038;
      const halo = new THREE.Mesh(glow(), new THREE.MeshBasicMaterial({ color: 0x35cfff, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halo.position.z = 0.05;
      g.add(disc, mark, halo); g.position.set(Math.sin(turn) * 0.176, 0.048, Math.cos(turn) * 0.148); g.rotation.set(-0.1, turn, 0, 'YXZ'); belt.add(g); return { mark, halo, on: 1, flash: 0 };
    });
  }
  update({ p, dt }) {
    const left = (p.tank ?? BURST.tank) / BURST.cost; if (p.burst && p.burst !== this.of) { const s = this.stones[Math.min(2, Math.round(left))]; if (s) s.flash = 1; } this.of = p.burst; this.t = (this.t || 0) + dt;
    this.stones.forEach((s, i) => {
      s.flash = Math.max(0, s.flash - dt / 0.4); const full = clamp01(left - i + 0.01), to = full >= 0.995 ? 1 : 0.42 * full; s.on = lerp(s.on, to, 1 - Math.exp(-(to > s.on ? 14 : 9) * dt)); // it warms up dimly, and lights when it's ready
      const k = Math.max(s.on, s.flash ** 0.5), c = s.mark.material.color.copy(DARK).lerp(LIT, k); if (s.flash) c.lerp(HOT, s.flash);
      s.halo.material.opacity = 0.3 * s.on * (0.9 + 0.1 * Math.sin(this.t * 2.6 + i)) + 0.95 * s.flash; s.halo.scale.setScalar(0.13 + 0.3 * Math.sqrt(s.flash)); s.halo.visible = s.halo.material.opacity > 0.01;
    });
  }
}
let disc = null; // a soft round light: bright in the middle, nothing at the rim
function glow() { if (disc) return disc; const g = new THREE.RingGeometry(0, 1, 20, 8), at = g.attributes.position, c = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) c.fill((1 - Math.min(1, Math.hypot(at.getX(i), at.getY(i)))) ** 2.4, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return disc = g; }

// --- the falcon cloak ---------------------------------------------------------------------------
// Ribs run down from her shoulders. Each row follows the one above it a moment later, so a burst goes through the cloak like a whip:
// it opens wide, then snaps the way the air is thrown. It hangs and streams like cloth and never beats like a wing.
const COLS = 9, ROWS = 9, LONG = 0.84, LINK = LONG / (ROWS - 1);
// Half as wide and as deep as she is in her coat, by height above the hips, with a little room.
const GIRTH = [[-0.4, 0.2, 0.17], [-0.15, 0.225, 0.192], [-0.02, 0.19, 0.165], [0.12, 0.165, 0.145], [0.28, 0.17, 0.142], [0.385, 0.18, 0.135], [0.45, 0.155, 0.125], [0.56, 0.14, 0.13]];
const girth = (y) => { let i = 1; while (i < GIRTH.length - 1 && y > GIRTH[i][0]) i++; const [a, b] = [GIRTH[i - 1], GIRTH[i]], u = clamp01((y - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; };
const TAWNY = [0xa9683a, 0x8f5530, 0xb87a45], CREAM = 0xf2dfba, UMBER = 0x4a2d22, LINING = [0xe9d3aa, 0xd3b485];
class Cloak {
  constructor(art, at) {
    this.at = at; this.t = 0; this.flow = Array.from({ length: ROWS }, () => V(0, -1, 0.1)); this.wide = Array(ROWS).fill(0); this.nodes = null;
    this.build(); art.group.add(this.mesh);
    art.body.attach('chest', solid((s, w) => { // the clasp: a strap across the collarbones with a round gold brooch, and a ruff of short feathers over the top edge
      const bar = (x, y, z, h) => ({ w, pts: [V(x, y - h, z), V(x, y + h, z), V(x, y + h, z - 0.016), V(x, y - h, z - 0.016)] }); s.loft([bar(-0.15, 0.425, 0.0, 0.016), bar(-0.105, 0.4, -0.108, 0.017), bar(0, 0.385, -0.122, 0.017), bar(0.105, 0.4, -0.108, 0.017), bar(0.15, 0.425, 0.0, 0.016)], () => color(LEATHER));
      s.loft([-0.13, -0.152].map((z, i) => ({ w, pts: ngon(8, 0.034 - i * 0.006).map(([x, y]) => V(x, y + 0.385, z)) })), () => color(0xffc24d));
      const r = rng(4); for (let i = 0; i < 9; i++) { const u = i / 4 - 1, a = u * 1.45; s.lock(V(Math.sin(a) * 0.125, 0.462 - 0.012 * Math.abs(u), 0.012 + Math.cos(a) * 0.092), 0.085, 0.036, 0.012, V(Math.sin(a) * 0.75, -1, Math.cos(a) * 0.75), w, () => color([CREAM, TAWNY[2]][i % 2]).multiplyScalar(0.94 + r() * 0.1)); }
    }), at);
  }
  build() {
    const tris = [], cols = [], put = (a, b, c, h, k = 1) => { tris.push(a, b, c); const q = color(h).multiplyScalar(k); for (let i = 0; i < 3; i++) cols.push(q.r, q.g, q.b); };
    for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) { const h = LINING[r % 2], q = (a, b) => [a, b, -0.004]; put(q(c, r), q(c + 1, r), q(c + 1, r + 1), h); put(q(c, r), q(c + 1, r + 1), q(c, r + 1), h); }
    const rand = rng(12); for (let r = ROWS - 2; r >= 0; r--) { const odd = r % 2, n = odd ? COLS - 1 : COLS; for (let i = 0; i < n; i++) { // each feather: [column, row, lift] at its corners, a lit half and a shaded half
      const c = i + odd / 2, last = r >= ROWS - 3, long = (last ? 1.7 : 1.95) + rand() * 0.25, w = 0.66, k = 0.94 + rand() * 0.12, tone = TAWNY[(i * 2 + r) % 3], q = (dc, f, lift) => [clamp(c + dc, -0.3, COLS - 0.7), r + f * long, lift], root = q(0, 0, 0.004), tip = q(0, 1, 0.022);
      for (const e of [-1, 1]) { const shade = k * (e < 0 ? 1.06 : 0.88), a = q(e * w * 0.7, 0.3, 0.007), b = q(e * w, 0.62, 0.013), d = q(e * w * 0.72, 0.86, 0.018), m = (f, l) => q(0, f, l + 0.007), A = m(0.3, 0.008), B = m(0.62, 0.014), D = m(0.86, 0.019);
        put(root, a, A, tone, shade); put(A, a, b, tone, shade); put(A, b, B, tone, shade); put(B, b, d, last ? CREAM : UMBER, shade); put(B, d, D, last ? CREAM : UMBER, shade); put(D, d, tip, last ? UMBER : CREAM, shade); } } }
    this.spots = tris; const g = this.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.length * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(tris.length * 3).fill(0.577), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    this.mesh = new THREE.Mesh(g, poly({ side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  // Everything the cloak has to go round, as she stands this frame.
  gather(art, p) {
    const j = art.joints, bones = art.body.bones, back = dir(V(0, 0, 1).transformDirection(bones.chest.matrix)), limb = [], pole = [];
    for (const s of ['L', 'R']) { limb.push([j['hip' + s], j['knee' + s], 0.112], [j['knee' + s], j['ankle' + s], 0.1]); pole.push([j['shoulder' + s], j['elbow' + s], 0.095], [j['elbow' + s], j['grip' + s], 0.09]); }
    art.blades.forEach((b, i) => { if (art.ropes[i].out) return; const out = V(0, 0, -1).applyQuaternion(b.quaternion), edge = V(0, -1, 0).applyQuaternion(b.quaternion), a = b.position.clone().addScaledVector(out, -0.1), e = b.position.clone().addScaledVector(out, 1); pole.push([a, e, 0.045]); const h = b.position.clone().addScaledVector(out, 0.79); pole.push([h, h.clone().addScaledVector(edge, 0.2), 0.1]); });
    return { back, limb, pole, skull: j.skullAt, chest: bones.chest.matrix, chestIn: bones.chest.matrix.clone().invert(), hips: bones.pelvis.matrix, hipsIn: bones.pelvis.matrix.clone().invert(), floor: p.grounded ? -0.92 : -9 };
  }
  // Where on the chest or the hips a point is, measured from the hips of the figure as it was built.
  local(v, inv, bone) { return v.clone().applyMatrix4(inv).add(this.bind[bone]); }
  clear(v, w) {
    for (let n = 0; n < 2; n++) {
      for (const [bone, m, inv, lo, hi] of [['pelvis', w.hips, w.hipsIn, -0.42, 0.13], ['chest', w.chest, w.chestIn, 0.09, 0.56]]) { // her coat: straight out from the middle, so what's behind stays behind
        const q = this.local(v, inv, bone); if (q.y < lo || q.y > hi) continue; const [a, b] = girth(q.y), end = Math.min(1, (q.y - lo) / 0.06, (hi - q.y) / 0.06), k = Math.hypot(q.x / a, q.z / b); if (k >= 1) continue; const f = lerp(1, 1 / Math.max(k, 0.05), end); q.x *= f; q.z *= f; v.copy(q.sub(this.bind[bone]).applyMatrix4(m));
      }
      for (const [a, b, r] of [...w.limb, ...w.pole]) { const d = b.clone().sub(a), t = clamp01(v.clone().sub(a).dot(d) / d.lengthSq()), at = a.clone().addScaledVector(d, t), off = v.clone().sub(at), l = off.length(); if (l >= r) continue; const leg = w.limb.some((x) => x[0] === a); if (leg) { const f = off.dot(w.back); if (f < 0.35 * r) off.addScaledVector(w.back, 0.35 * r - f); } v.copy(at).addScaledVector(dir(off), r); }
      const h = v.clone().sub(w.skull), l = h.length(); if (l < 0.2) v.copy(w.skull).addScaledVector(dir(h.addScaledVector(w.back, 0.02)), 0.2);
      if (v.y < w.floor) v.y = w.floor;
    }
    return v;
  }
  update({ art, p, rot, dt }) {
    this.bind ??= Object.fromEntries([['pelvis', 'pelvis'], ['chest', 'waist']].map(([b, a]) => [b, art.body.bind[a].clone().sub(art.body.bind.pelvis)]));
    this.t += dt; const w = this.gather(art, p), inv = rot.clone().invert(), up = dir(V(0, 1, 0).transformDirection(w.chest)), side = dir(V(1, 0, 0).transformDirection(w.chest)), speed = clamp01(p.vel.length() / 30); this.wave = (this.wave || 0) + dt * (4 + 13 * speed); const k = (r) => 1 - Math.exp(-r * dt);
    if (p.burst && p.burst !== this.of) this.snap = { d: p.burst.d.clone(), t: 0 }; this.of = p.burst; const s = this.snap; if (s && (s.t += dt) > 1) this.snap = null;
    // Which way the air and its own weight pull it. A burst first throws it open off her back, then whips it the way the air goes.
    const pull = V(0, -9, 0).addScaledVector(p.vel, p.grabbed ? 0 : -0.75).applyQuaternion(inv).addScaledVector(w.back, 2.2); let open = 0; if (s) { const lift = smooth(s.t / 0.05) * (1 - smooth((s.t - 0.09) / 0.1)), whip = smooth((s.t - 0.05) / 0.06) * (1 - smooth((s.t - 0.2) / 0.3)); open = smooth(s.t / 0.06) * (1 - smooth((s.t - 0.14) / 0.3)); pull.addScaledVector(w.back, 70 * lift).addScaledVector(s.d.clone().applyQuaternion(inv), -60 * whip); }
    let d = dir(pull); const rise = d.dot(up); if (rise > 0.25) d = dir(d.addScaledVector(up, 0.25 - rise)); const need = 0.05 + 0.9 * Math.max(0, d.dot(up) + 0.15), off = d.dot(w.back); if (off < need) d = dir(d.addScaledVector(w.back, need - off)); // off her back, and never up over her head
    this.flow.forEach((f, i) => { f.copy(dir(f.lerp(i ? this.flow[i - 1] : d, k(i ? 62 : 34)))); this.wide[i] = lerp(this.wide[i], i ? this.wide[i - 1] : 0.5 * open + 0.06 * speed, k(i ? 62 : 34)); });
    const fresh = !this.nodes; this.nodes ??= Array.from({ length: COLS }, () => Array.from({ length: ROWS }, () => V()));
    for (let c = 0; c < COLS; c++) {
      const u = c / (COLS - 1) * 2 - 1; let at = V(Math.sin(u * 1.25) * 0.172, 0.445 - 0.02 * u * u, 0.002 + Math.cos(u * 1.25) * 0.128).sub(this.bind.chest).applyMatrix4(w.chest); this.nodes[c][0].copy(at);
      for (let r = 1; r < ROWS; r++) {
        const v = r / (ROWS - 1), a = this.wave - r * 0.75 + u * 1.7, b = this.wave * 0.63 - r * 1.15 - u * 2.6, soft = Math.min(1, 0.45 + v * 1.4), flow = dir(this.flow[r].clone().lerp(up.clone().negate().addScaledVector(w.back, 0.12), 1 - soft)), way = dir(flow.addScaledVector(side, u * (0.15 + 0.7 * this.wide[r])).addScaledVector(w.back, (Math.sin(a) * (0.05 + 0.34 * speed) + Math.sin(b) * (0.03 + 0.2 * speed)) * v + Math.cos(u * 7.5 + 0.6) * (0.05 + 0.13 * speed) * Math.sin(v * 2.6) - 0.16 * u * u * this.wide[r]).addScaledVector(side, Math.sin(a * 0.63) * v * (0.015 + 0.05 * speed)));
        let to = this.clear(at.clone().addScaledVector(way, LINK), w); to = at.clone().addScaledVector(dir(to.sub(at)), LINK); const n = this.nodes[c][r]; if (fresh) n.copy(to); else n.lerp(to, k(48)); at = to;
      }
      for (let r = 1; r < ROWS; r++) this.clear(this.nodes[c][r], w);
    }
    this.draw(w.back);
  }
  draw(back) {
    const N = this.nodes, P = this.geometry.attributes.position, on = (c, r) => { const i = Math.min(COLS - 2, Math.max(0, Math.floor(c))), k = Math.min(ROWS - 2, Math.max(0, Math.floor(r))), u = c - i, v = r - k; return N[i][k].clone().multiplyScalar((1 - u) * (1 - v)).addScaledVector(N[i + 1][k], u * (1 - v)).addScaledVector(N[i][k + 1], (1 - u) * v).addScaledVector(N[i + 1][k + 1], u * v); };
    const normal = N.map((col, c) => col.map((_, r) => dir(N[Math.min(COLS - 1, c + 1)][r].clone().sub(N[Math.max(0, c - 1)][r]).cross(N[c][Math.min(ROWS - 1, r + 1)].clone().sub(N[c][Math.max(0, r - 1)]))).negate())), memo = new Map();
    this.spots.forEach((s, i) => { const key = s[0] * 1e4 + s[1] * 10 + s[2] * 7; let v = memo.get(key); if (!v) { v = on(s[0], s[1]).addScaledVector(normal[Math.round(clamp(s[0], 0, COLS - 1))][Math.round(clamp(s[1], 0, ROWS - 1))], s[2]); memo.set(key, v); } P.setXYZ(i, v.x, v.y, v.z); }); P.needsUpdate = true;
  }
}
export const kitArt = (art, at) => ({ runes: RuneBelt, cloak: Cloak }[KIT.name] ? new ({ runes: RuneBelt, cloak: Cloak }[KIT.name])(art, at) : null);

// --- what a burst leaves in the air --------------------------------------------------------------
const FROST = [0x8fd0ea, 0xdff2fb, 0x5cc8ee], across = (d) => { const x = dir(Math.abs(d.y) > 0.9 ? V(1, 0, 0) : d.clone().cross(V(0, 1, 0))); return [x, x.clone().cross(d)]; };
export class Kicks {
  constructor(scene, puffs, wounds) {
    this.puffs = puffs; this.wounds = wounds; this.left = 0; this.marks = [];
    if (KIT.name === 'runes') this.marks = RUNES.map((r) => { const g = new THREE.Group(), m = (w, deep, c) => new THREE.Mesh(rune(r, w, deep), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })), edge = m(0.34, 0.02, 0x149fd6), core = m(0.17, 0.05, 0xf0fdff); core.renderOrder = 1; g.add(edge, core); g.visible = false; scene.add(g); return { g, parts: [edge, core], t: 9, r }; });
    if (KIT.name === 'cloak') { // loose feathers
      const s = new Skin(['a']), w = { a: 1 }, q = (x, y, z = 0) => V(x, y, z), under = V(0, 0, -9); for (const e of [-1, 1]) { const c = (h) => color(h).multiplyScalar(e < 0 ? 1.05 : 0.86); s.tri(q(0, 0.5), q(e * 0.16, 0.2), q(0, 0.1, 0.03), w, w, w, c(0xb87a45), under); s.tri(q(e * 0.16, 0.2), q(e * 0.14, -0.2), q(0, 0.1, 0.03), w, w, w, c(0xa9683a), under); s.tri(q(0, 0.1, 0.03), q(e * 0.14, -0.2), q(0, -0.5), w, w, w, c(CREAM), under); }
      this.n = 24; this.i = 0; this.loose = Array.from({ length: this.n }, () => ({ life: 0 })); this.mesh = new THREE.InstancedMesh(s.geometry(), poly({ side: THREE.DoubleSide }), this.n); this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh);
    }
  }
  burst(p, d, calm) {
    const [x, y] = across(d), few = calm ? 0.5 : 1, ring = (n, each) => { for (let i = 0; i < n * few; i++) { const a = (i + Math.random() * 0.8) / (n * few) * Math.PI * 2, out = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); each(out, i); } };
    if (KIT.name === 'runes') {
      const left = Math.min(2, Math.round(p.tank / BURST.cost)), m = this.marks[left]; if (m) { m.t = 0; m.d = d.clone(); m.g.position.copy(p.pos).addScaledVector(d, -0.9); const top = Math.abs(d.y) > 0.9 ? V(0, 0, -1).applyQuaternion(p.rot).setY(0).normalize() : V(0, 1, 0); m.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(top.clone().cross(d.clone().negate()).normalize(), top, d.clone().negate())); }
      ring(20, (out, i) => this.wounds.chip(p.pos.clone().addScaledVector(d, -0.7).addScaledVector(out, 0.9), out.clone().multiplyScalar(9 + Math.random() * 7).addScaledVector(d, -4 - Math.random() * 6), 0.07 + Math.random() * 0.12, { color: FROST[i % 3], life: 0.5 + Math.random() * 0.4 })); // splinters of frost, thrown wide
      ring(26, (out) => this.puffs.add(p.pos.clone().addScaledVector(d, -0.8).addScaledVector(out, 0.8), out.multiplyScalar(8 + Math.random() * 6).addScaledVector(d, -3 - Math.random() * 5), { size: 0.06, grow: 0.14 + Math.random() * 0.22, life: 0.25 + Math.random() * 0.25, color: Math.random() < 0.5 ? 0xffffff : 0xbfeaff, alpha: 0.85, puff: true, drag: 6 }));
    } else {
      ring(18, (out) => this.puffs.add(p.pos.clone().addScaledVector(d, -1.1).addScaledVector(out, 0.55), d.clone().multiplyScalar(-10 - Math.random() * 9).addScaledVector(out, 5 + Math.random() * 4), { size: 0.07, grow: 0.2 + Math.random() * 0.26, life: 0.3 + Math.random() * 0.25, color: Math.random() < 0.6 ? 0xffffff : 0xdfe9f6, alpha: 0.75, puff: true, drag: 5 })); // one soft clap of air, thrown the other way
      ring(7, (out) => { this.loose[this.i = (this.i + 1) % this.n] = { life: 1.5 + Math.random() * 0.5, age: 0, p: p.pos.clone().addScaledVector(d, -0.8).addScaledVector(out, 0.5), v: d.clone().multiplyScalar(-4 - Math.random() * 6).addScaledVector(out, 3 + Math.random() * 3), a: Math.random() * 6, turn: Math.random() * 6, size: 0.2 + Math.random() * 0.12 }; });
    }
  }
  update(p, dead, dt, eye) {
    for (const m of this.marks) { // the rune hangs where she was, then breaks up into frost
      m.t += dt; const u = m.t / 0.5; m.g.visible = u < 1; if (u >= 1) continue; const at = m.g.position, to = p.pos.clone().sub(eye), along = clamp01(at.clone().sub(eye).dot(to) / to.lengthSq()), off = eye.clone().addScaledVector(to, along).distanceTo(at), hides = along < 0.98 ? 1 - clamp01((off - 0.3) / 0.7) : 0, near = clamp01((at.distanceTo(eye) - 2) / 1.2) * (1 - 0.8 * hides * smooth((m.t - 0.06) / 0.08)), front = V(0, 0, 1).applyQuaternion(m.g.quaternion).dot(eye.clone().sub(at)) < 0 ? -1 : 1; /* faint where it would hide her, and never mirrored */ m.g.scale.setScalar(0.45 * (0.55 + 0.45 * (1 - (1 - clamp01(m.t / 0.08)) ** 3)) * (1 + 0.25 * u)); m.g.scale.x *= front; m.parts.forEach((q, i) => { q.material.opacity = near * (i ? 1 - smooth((u - 0.25) / 0.4) : 1 - smooth((u - 0.45) / 0.55)); });
      if (u > 0.3 && Math.random() < dt * 90) { const line = m.r[Math.floor(Math.random() * m.r.length)], i = 1 + Math.floor(Math.random() * (line.length - 1)), f = Math.random(); this.wounds.chip(m.g.localToWorld(V(lerp(line[i - 1][0], line[i][0], f), lerp(line[i - 1][1], line[i][1], f), 0)), V(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).multiplyScalar(4), 0.05 + Math.random() * 0.07, { color: 0x8fe6ff, life: 0.5 }); }
    }
    if (p.burst && !dead) for (this.left += dt * 70; this.left > 1; this.left--) { // a short trail while the shove lasts, already behind her
      const d = p.burst.d, [x, y] = across(d), a = Math.random() * 6.28, out = x.multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)), at = p.pos.clone().addScaledVector(p.vel, -dt * Math.random()).addScaledVector(d, -1.1).addScaledVector(out, 0.35); if (KIT.name === 'runes' && Math.random() < 0.5) this.wounds.chip(at, d.clone().multiplyScalar(-5).addScaledVector(out, 3), 0.04 + Math.random() * 0.05, { color: FROST[Math.floor(Math.random() * 3)], life: 0.4 }); else this.puffs.add(at, d.clone().multiplyScalar(-6).addScaledVector(out, 2), { size: 0.04, grow: 0.1 + Math.random() * 0.12, life: 0.2, color: KIT.name === 'runes' ? 0xcdf1ff : 0xffffff, alpha: 0.8, puff: true, drag: 4 });
    }
    if (this.mesh) { let n = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(); for (const f of this.loose) { if (f.life <= 0) continue; f.life -= dt; f.age += dt; f.v.multiplyScalar(Math.exp(-2.6 * dt)); f.v.y -= 2.2 * dt; f.p.addScaledVector(f.v, dt); const rock = Math.sin(f.age * 6 + f.a); f.p.x += rock * 0.8 * dt; q.setFromEuler(new THREE.Euler(1.2 + rock * 0.7, f.turn + f.age * 1.5, rock * 0.8)); const k = f.size * clamp01(f.life / 0.3) * clamp01((f.p.distanceTo(eye) - 1.2) / 3) * 1.5; this.mesh.setMatrixAt(n++, m.compose(f.p, q, V(k, k, k))); } this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; }
  }
  clear() { for (const m of this.marks) { m.t = 9; m.g.visible = false; } if (this.loose) for (const f of this.loose) f.life = 0; }
}
