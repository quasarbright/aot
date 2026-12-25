// The player's figure: joints for each thing you can be doing, and the look on top of them.
import { THREE, V, clamp, clamp01, lerp, dir, rng } from '../math.js';
import { reach } from '../titan.js';
import { SLASH } from '../config.js';
import { Skin, Body, mirror, around } from './body.js';
import { toon, outlined, ink } from './toon.js';

const B = { thigh: 0.42, shin: 0.42, upperArm: 0.29, foreArm: 0.27, spine: 0.5, neck: 0.12, head: 0.2, hip: 0.1, shoulder: 0.19 };
export const PLAYER_PARTS = [['pelvis', 'pelvis', 'waist'], ['chest', 'waist', 'chest'], ['head', 'neck', 'headTop'],
  ...['L', 'R'].flatMap((s) => [['upperArm' + s, 'shoulder' + s, 'elbow' + s], ['foreArm' + s, 'elbow' + s, 'wrist' + s], ['thigh' + s, 'hip' + s, 'knee' + s], ['shin' + s, 'knee' + s, 'ankle' + s], ['foot' + s, 'ankle' + s, 'toe' + s]])];
const spin = (v, x, y = 0, z = 0) => v.clone().applyEuler(new THREE.Euler(x, y, z, 'YXZ'));
const rest = () => ({ y: 0, pitch: 0.05, twist: 0, roll: 0, head: 0, handL: V(-0.3, -0.18, -0.02), handR: V(0.3, -0.18, -0.02), footL: V(-0.12, -1, 0), footR: V(0.12, -1, 0), toe: 0, blade: 0, bladeL: V(-0.25, -0.35, 0.9), bladeR: V(0.25, -0.35, 0.9) });

function joints(p) {
  const j = {}; j.pelvis = V(0, -0.14 + p.y, 0);
  const torso = (v) => spin(v, -p.pitch, p.twist, p.roll).add(j.pelvis);
  j.waist = torso(V(0, 0.18, 0)); j.chest = torso(V(0, B.spine, 0)); j.neck = torso(V(0, B.spine + 0.05, 0));
  j.headTop = spin(V(0, B.neck + B.head, -0.02), -p.pitch * 0.35 - p.head, p.twist * 0.3).add(j.neck);
  for (const [s, k] of [['L', -1], ['R', 1]]) {
    j['shoulder' + s] = torso(V(k * B.shoulder, B.spine - 0.04, 0));
    const arm = reach(j['shoulder' + s], p['hand' + s], B.upperArm, B.foreArm, V(k * 0.6, -0.6, 0.7)); j['elbow' + s] = arm.mid; j['wrist' + s] = arm.end;
    j['hip' + s] = spin(V(k * B.hip, -0.04, 0), 0, p.twist * 0.3).add(j.pelvis);
    const leg = reach(j['hip' + s], p['foot' + s].clone().add(V(0, 0.08, 0)), B.thigh, B.shin, V(k * 0.15, 0, -1)); j['knee' + s] = leg.mid; j['ankle' + s] = leg.end;
    j['toe' + s] = leg.end.clone().add(V(k * 0.03, -0.05 - p.toe * 0.12, -0.17 + p.toe * 0.1));
  }
  return j;
}

const C = Object.fromEntries(Object.entries({ jacket: 0xa3612c, jacketDark: 0x874c22, shirt: 0xe9dfc6, skin: 0xe2ae88, hair: 0x2a1f1e, pants: 0xf0ebdf, strap: 0x5a3424, boot: 0x6b3a22, bootDark: 0x502a1a, sash: 0x2f6f73, eye: 0x20302e, white: 0xf8f4ea }).map(([k, v]) => [k, new THREE.Color(v)]));
// Half outlines around the body, by height above the hips.
const TORSO = [
  [-0.13, [[0, -0.05], [0.05, -0.055], [0.085, -0.02], [0.085, 0.03], [0.05, 0.075], [0, 0.05]]],
  [-0.05, [[0, -0.095], [0.075, -0.09], [0.145, -0.03], [0.145, 0.04], [0.085, 0.115], [0, 0.085]]],
  [0.03, [[0, -0.1], [0.07, -0.097], [0.128, -0.035], [0.126, 0.04], [0.07, 0.095], [0, 0.07]]],
  [0.12, [[0, -0.095], [0.06, -0.092], [0.112, -0.035], [0.112, 0.04], [0.06, 0.078], [0, 0.058]]],
  [0.22, [[0, -0.108], [0.08, -0.108], [0.14, -0.04], [0.145, 0.045], [0.078, 0.095], [0, 0.068]]],
  [0.33, [[0, -0.12], [0.09, -0.125], [0.165, -0.05], [0.168, 0.05], [0.095, 0.112], [0, 0.082]]],
  [0.43, [[0, -0.09], [0.085, -0.092], [0.155, -0.035], [0.155, 0.05], [0.09, 0.095], [0, 0.082]]],
  [0.485, [[0, -0.05], [0.045, -0.048], [0.075, -0.01], [0.075, 0.04], [0.05, 0.068], [0, 0.072]]],
];
const JACKET = [
  [0.085, [[0.035, -0.118], [0.085, -0.108], [0.142, -0.04], [0.142, 0.05], [0.08, 0.108], [0, 0.092]]],
  [0.2, [[0.045, -0.124], [0.09, -0.122], [0.153, -0.045], [0.157, 0.052], [0.085, 0.112], [0, 0.088]]],
  [0.33, [[0.05, -0.136], [0.1, -0.138], [0.178, -0.055], [0.181, 0.058], [0.102, 0.126], [0, 0.098]]],
  [0.435, [[0.045, -0.1], [0.092, -0.102], [0.166, -0.04], [0.166, 0.056], [0.096, 0.108], [0, 0.096]]],
  [0.5, [[0.045, -0.06], [0.055, -0.056], [0.085, -0.012], [0.085, 0.045], [0.058, 0.078], [0, 0.084]]],
];
const HEAD = [ // by height above the neck
  [-0.05, [[0, -0.034], [0.03, -0.03], [0.046, 0], [0.046, 0.03], [0.03, 0.05], [0, 0.054]]],
  [0.055, [[0, -0.05], [0.028, -0.045], [0.05, -0.005], [0.05, 0.03], [0.03, 0.055], [0, 0.06]]],
  [0.062, [[0, -0.108], [0.026, -0.102], [0.06, -0.038], [0.064, 0.012], [0.04, 0.052], [0, 0.062]]],
  [0.1, [[0, -0.112], [0.04, -0.1], [0.08, -0.045], [0.08, 0.015], [0.055, 0.072], [0, 0.086]]],
  [0.15, [[0, -0.112], [0.048, -0.1], [0.088, -0.045], [0.088, 0.02], [0.065, 0.088], [0, 0.104]]],
  [0.2, [[0, -0.115], [0.05, -0.105], [0.09, -0.045], [0.09, 0.02], [0.068, 0.09], [0, 0.108]]],
  [0.255, [[0, -0.09], [0.04, -0.082], [0.07, -0.035], [0.07, 0.02], [0.052, 0.072], [0, 0.086]]],
  [0.285, [[0, -0.04], [0.02, -0.036], [0.03, -0.012], [0.03, 0.01], [0.02, 0.032], [0, 0.04]]],
];
const OVAL = [[0, 1], [0.72, 0.72], [1, 0], [0.72, -0.72], [0, -1], [-0.72, -0.72], [-1, 0], [-0.72, 0.72]];
const oval = (s, f, df = 0, back = f) => OVAL.map(([a, b]) => [a * s, b * (b > 0 ? f : back) + df]);

let shared = null;
function build() {
  const j = joints({ ...rest(), pitch: 0, handL: V(-0.62, 0.02, 0), handR: V(0.62, 0.02, 0), footL: V(-0.15, -1, 0), footR: V(0.15, -1, 0) }), skin = new Skin(PLAYER_PARTS.map((p) => p[0])), rand = rng(9);
  const vary = (c) => c.clone().multiplyScalar(0.95 + rand() * 0.1), spine = (y) => (y < 0.08 ? { pelvis: 1 } : y < 0.21 ? { pelvis: 0.45, chest: 0.55 } : { chest: 1 });
  skin.loft(TORSO.map(([y, h]) => mirror(h, y, spine(y), 1, j.pelvis)), (i) => vary(i < 2 ? C.pants : i < 3 ? C.strap : C.shirt));
  // A cropped jacket, open at the front, with a turned-up collar.
  for (const k of [-1, 1]) {
    const row = ([y, h], grow) => h.map(([x, z]) => j.pelvis.clone().add(V(x * k * (1 + grow), y, z * (1 + grow)))), inner = JACKET.map((r) => row(r, 0)), core = (i) => j.pelvis.clone().add(V(0, JACKET[i][0], 0));
    for (let i = 1; i < JACKET.length; i++) { const w0 = spine(JACKET[i - 1][0]), w1 = spine(JACKET[i][0]); for (let m = 1; m < 6; m++) { const [a, b, c, d] = [inner[i - 1][m - 1], inner[i - 1][m], inner[i][m], inner[i][m - 1]], t = vary(i === 1 ? C.jacketDark : C.jacket), q = core(i); skin.tri(a, b, c, w0, w0, w1, t, q); skin.tri(a, c, d, w0, w1, w1, t, q); } }
    const hem = row([JACKET[0][0] - 0.005, JACKET[0][1]], -0.12), c0 = spine(0.085); for (let m = 1; m < 6; m++) { skin.tri(inner[0][m - 1], inner[0][m], hem[m], c0, c0, c0, C.jacketDark, core(3)); skin.tri(inner[0][m - 1], hem[m], hem[m - 1], c0, c0, c0, C.jacketDark, core(3)); }
    const top = inner[4], up = row([0.555, JACKET[4][1]], 0.16); for (let m = 1; m < 6; m++) { const q = j.neck; skin.tri(top[m - 1], top[m], up[m], { chest: 1 }, { chest: 1 }, { chest: 1 }, vary(C.jacketDark), q); skin.tri(top[m - 1], up[m], up[m - 1], { chest: 1 }, { chest: 1 }, { chest: 1 }, vary(C.jacketDark), q); }
    const L = (x, y, z) => j.pelvis.clone().add(V(x * k, y, z)); skin.spike([L(0.04, 0.5, -0.064), L(0.052, 0.3, -0.138), L(0.1, 0.4, -0.115), L(0.085, 0.48, -0.075)], L(0.082, 0.39, -0.15), { chest: 1 }, C.jacketDark); // lapel
  }
  // Belt, sash knot and chest straps.
  const band = (y, half, r, w, c) => skin.loft([mirror(half, y, w, r, j.pelvis), mirror(half, y + 0.036, w, r, j.pelvis)], () => c); band(0.02, TORSO[2][1], 1.1, { pelvis: 1 }, C.strap); band(0.056, TORSO[2][1], 1.06, { pelvis: 1 }, C.sash);

  const N = j.neck, h = (x, y, z) => N.clone().add(V(x, y, z)), W = { head: 1 }, deep = h(0, 0.15, 0.03);
  skin.loft(HEAD.map(([y, half]) => mirror(half, y, y < 0 ? { chest: 0.6, head: 0.4 } : W, 1, N)), () => vary(C.skin));
  skin.spike([h(-0.01, 0.155, -0.11), h(0.01, 0.155, -0.11), h(0.018, 0.11, -0.108), h(-0.018, 0.11, -0.108)], h(0, 0.114, -0.138), W, C.skin);
  skin.patch([h(-0.022, 0.083, -0.112), h(0.022, 0.083, -0.112), h(0.016, 0.077, -0.113), h(-0.016, 0.077, -0.113)], W, C.strap, deep);
  for (const k of [-1, 1]) { const e = (x, y, z) => h(x * k, y, z);
    skin.patch([e(0.017, 0.166, -0.115), e(0.055, 0.17, -0.106), e(0.063, 0.147, -0.092), e(0.045, 0.133, -0.104), e(0.021, 0.137, -0.113)], W, C.white, deep); skin.patch([e(0.029, 0.167, -0.1165), e(0.049, 0.167, -0.1115), e(0.047, 0.135, -0.108), e(0.031, 0.135, -0.113)], W, C.eye, deep);
    skin.spike([e(0.012, 0.176, -0.116), e(0.062, 0.186, -0.1), e(0.066, 0.176, -0.095), e(0.014, 0.168, -0.117)], e(0.04, 0.178, -0.125), W, C.hair); skin.spike([e(0.084, 0.16, -0.01), e(0.084, 0.15, 0.022), e(0.08, 0.1, 0.005)], e(0.106, 0.145, 0.018), W, C.skin); }
  // Hair: a rough cap with big swept-back tufts.
  const n = 10, ring = (y, r, dz = 0) => ({ w: W, pts: Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, c = Math.cos(a); return h(Math.sin(a) * 0.1 * r, typeof y === 'function' ? y(c) : y, -c * (c > 0 ? 0.122 : 0.12) * r + dz); }) }), low = (c) => (c > 0.5 ? 0.225 : c > -0.2 ? 0.15 : 0.085), hue = [C.hair, C.hair.clone().multiplyScalar(1.45), C.hair.clone().multiplyScalar(1.2)], pick = () => hue[Math.floor(rand() * 3)];
  skin.loft([ring(low, 1), ring((c) => Math.max(low(c) + 0.05, 0.21), 1.04), ring(0.285, 0.78), ring(0.312, 0.3)], pick);
  const tuft = (a, y, r, len, w, up, back) => { const s = Math.sin(a), c = Math.cos(a), o = h(s * 0.1 * r, y, -c * 0.118 * r), t = V(c, 0, s); skin.spike([o.clone().addScaledVector(t, w), o.clone().add(V(0, w * 0.9, 0)), o.clone().addScaledVector(t, -w), o.clone().add(V(0, -w * 0.7, 0))], o.clone().add(V(s * len, up, -c * len + back)), W, pick()); };
  for (let i = 0; i < 9; i++) tuft(i / 9 * 6.283 + 0.2, 0.225 + (i % 2) * 0.025, 0.95, 0.055 + rand() * 0.03, 0.036, 0.035 + rand() * 0.03, 0.03); for (let i = 0; i < 5; i++) tuft(-0.75 + i * 0.37, 0.232, 1, 0.022, 0.026, -0.055 - rand() * 0.015, -0.006); for (let i = 0; i < 5; i++) tuft(2.3 + i * 0.42, 0.12, 1, 0.03, 0.032, -0.045, 0.012); for (let i = 0; i < 4; i++) tuft(i * 1.57 + 0.6, 0.285, 0.5, 0.05, 0.035, 0.05, 0.035);

  for (const s of ['L', 'R']) {
    const k = s === 'L' ? -1 : 1, J = (q) => j[q + s], limb = (a, b, t, pts, w) => around(a.clone().lerp(b, t), b.clone().sub(a).normalize(), k, pts, w), U = 'upperArm' + s, F = 'foreArm' + s, T = 'thigh' + s, S = 'shin' + s, X = 'foot' + s, sh = J('shoulder'), el = J('elbow'), wr = J('wrist'), hip = J('hip'), kn = J('knee'), an = J('ankle');
    skin.loft([limb(sh, el, -0.2, oval(0.045, 0.055), { chest: 0.7, [U]: 0.3 }), limb(sh, el, -0.03, oval(0.074, 0.076), { chest: 0.35, [U]: 0.65 }), limb(sh, el, 0.25, oval(0.066, 0.07), { [U]: 1 }), limb(sh, el, 0.65, oval(0.054, 0.06), { [U]: 1 }), limb(sh, el, 0.97, oval(0.053, 0.053), { [U]: 0.5, [F]: 0.5 }), limb(el, wr, 0.3, oval(0.056, 0.055), { [F]: 1 }), limb(el, wr, 0.78, oval(0.043, 0.045), { [F]: 1 }), limb(el, wr, 0.8, oval(0.052, 0.054), { [F]: 1 }), limb(el, wr, 0.97, oval(0.051, 0.053), { [F]: 1 })], (i) => vary(i > 5 ? C.jacketDark : C.jacket));
    const d = wr.clone().sub(el).normalize(), fist = (t, a, b) => around(wr.clone().addScaledVector(d, t), d, k, oval(a, b), { [F]: 1 }); skin.loft([fist(-0.012, 0.027, 0.032), fist(0.02, 0.034, 0.042), fist(0.066, 0.035, 0.044), fist(0.09, 0.022, 0.032)], () => vary(C.skin));
    skin.loft([limb(hip, kn, -0.05, oval(0.07, 0.075, 0, 0.09), { pelvis: 0.6, [T]: 0.4 }), limb(hip, kn, 0.14, oval(0.087, 0.09, 0, 0.098), { [T]: 1 }), limb(hip, kn, 0.45, oval(0.077, 0.088, 0.004, 0.078), { [T]: 1 }), limb(hip, kn, 0.85, oval(0.056, 0.062), { [T]: 1 }), limb(hip, kn, 0.99, oval(0.055, 0.066, 0, 0.05), { [T]: 0.5, [S]: 0.5 }), limb(kn, an, 0.12, oval(0.055, 0.056), { [S]: 1 })], () => vary(C.pants));
    for (const t of [0.3, 0.55]) skin.loft([limb(hip, kn, t, oval(0.094 - t * 0.03, 0.103 - t * 0.03, 0, 0.1 - t * 0.03), { [T]: 1 }), limb(hip, kn, t + 0.055, oval(0.092 - t * 0.03, 0.101 - t * 0.03, 0, 0.098 - t * 0.03), { [T]: 1 })], () => C.strap);
    skin.loft([limb(kn, an, 0.06, oval(0.068, 0.076), { [S]: 1 }), limb(kn, an, 0.17, oval(0.07, 0.074), { [S]: 1 }), limb(kn, an, 0.18, oval(0.06, 0.062, 0, 0.07), { [S]: 1 }), limb(kn, an, 0.4, oval(0.06, 0.056, 0, 0.076), { [S]: 1 }), limb(kn, an, 0.8, oval(0.044, 0.046, 0, 0.05), { [S]: 1 }), limb(kn, an, 1, oval(0.046, 0.05, 0, 0.052), { [S]: 0.5, [X]: 0.5 })], (i) => vary(i < 2 ? C.bootDark : C.boot));
    const foot = (z, w, top) => [[-w, -0.08], [-w * 0.8, top * 0.6 - 0.08], [0, top - 0.08], [w * 0.8, top * 0.6 - 0.08], [w, -0.08]].map(([x, y]) => an.clone().add(V(x * k, y, z))); skin.loft([[0.068, 0.032, 0.08], [0.02, 0.043, 0.12], [-0.06, 0.044, 0.1], [-0.13, 0.05, 0.062], [-0.185, 0.036, 0.04]].map((r) => ({ pts: foot(...r), w: { [X]: 1 } })), () => vary(C.boot));
  }
  return { geometry: skin.geometry(), bind: j };
}

export class PlayerArt {
  constructor(scene) {
    shared = shared || build(); this.scene = scene; this.pose = rest(); this.phase = 0; this.cutSide = 1;
    this.body = new Body(shared.geometry, toon({ vertexColors: true, flat: true }), PLAYER_PARTS, shared.bind); this.group = this.body.group; scene.add(this.group);
    outlined(this.body.mesh, 0.007);
    const steel = toon({ color: 0xdfe6ea, emissive: 0x5a6a74, emissiveIntensity: 0.35 }), metal = toon({ color: 0xa9b0ad, flat: true }), pale = toon({ color: 0xe4e8e6 }), dark = toon({ color: 0x3d3b3a }), line = ink(0.008);
    const make = (geo, mat, out = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; if (out) m.add(new THREE.Mesh(geo, line)); return m; };
    // Straight blades with a slanted tip and scored segments.
    const shape = new THREE.Shape(); shape.moveTo(0, -0.026); shape.lineTo(0.86, -0.026); shape.lineTo(0.93, 0.026); shape.lineTo(0, 0.026); shape.closePath();
    const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-0.004, 0, -0.09);
    this.blades = ['L', 'R'].map(() => {
      const g = new THREE.Group(); g.add(make(blade, steel), make(new THREE.BoxGeometry(0.03, 0.045, 0.2), dark), make(new THREE.BoxGeometry(0.035, 0.1, 0.03).translate(0, -0.02, -0.1), metal));
      for (let i = 1; i < 6; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.0095, 0.052, 0.004), dark); m.position.z = -0.09 - i * 0.145; m.rotation.x = 0.5; g.add(m); }
      this.group.add(g); return g;
    });
    // Blade boxes at the hips with a gas cylinder on each, and the cable winch at the back of the belt.
    const c = shared.bind;
    this.boxes = [-1, 1].map((k) => {
      const g = new THREE.Group(); g.add(make(new THREE.BoxGeometry(0.095, 0.17, 0.62).translate(0, -0.03, 0.2), metal), make(new THREE.CylinderGeometry(0.052, 0.052, 0.6, 14).rotateX(Math.PI / 2).translate(0, 0.105, 0.2), pale));
      for (const z of [0.02, 0.36]) g.add(make(new THREE.BoxGeometry(0.112, 0.26, 0.05).translate(0, 0.02, z), dark, false));
      return this.body.attach('pelvis', g, c.pelvis.clone().add(V(k * 0.235, -0.02, 0.02)));
    });
    this.body.attach('pelvis', make(new THREE.CylinderGeometry(0.062, 0.062, 0.13, 16).rotateZ(Math.PI / 2), pale), c.pelvis.clone().add(V(0, 0.09, 0.18)));
    for (const k of [-1, 1]) this.body.attach('pelvis', make(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14).rotateX(Math.PI / 2), metal), c.pelvis.clone().add(V(k * 0.12, 0.09, 0.16)));
    // A plain crest on the back: a pale shield with two crossed swords.
    const crest = new THREE.Shape(); crest.moveTo(-0.072, 0.075); crest.lineTo(0.072, 0.075); crest.lineTo(0.072, -0.02); crest.quadraticCurveTo(0.06, -0.07, 0, -0.1); crest.quadraticCurveTo(-0.06, -0.07, -0.072, -0.02);
    const badge = new THREE.Group(); badge.add(new THREE.Mesh(new THREE.ShapeGeometry(crest), toon({ color: 0xd5dadb })));
    for (const k of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.15, 0.003), dark); m.rotation.z = k * 0.65; m.position.z = 0.003; badge.add(m); }
    this.body.attach('chest', badge, c.chest.clone().add(V(0, -0.15, 0.108))); badge.rotation.x = -0.04;
    this.tips = [V(), V()]; this.hands = [V(), V()];
  }

  update(p, alpha, dt) {
    const pos = p.prevPos.clone().lerp(p.pos, alpha), rot = p.prevRot.clone().slerp(p.rot, alpha);
    this.group.position.copy(pos); this.group.quaternion.copy(rot);
    const q = rest(), t = p.time, run = clamp01(p.runSpeed / 10), hooked = p.hooked; let rate = 14, fast = 14;
    const cycle = (k, amp, lift) => { const a = this.phase + (k > 0 ? Math.PI : 0); return V(k * 0.1, -1 + Math.max(0, Math.cos(a)) * lift, -Math.sin(a) * amp); };
    if (p.grabbed) { q.footL.set(-0.1, -0.9, 0.12 * Math.sin(t * 14)); q.footR.set(0.1, -0.9, -0.12 * Math.sin(t * 14)); q.handL.set(-0.5, 0.35, 0.05); q.handR.set(0.5, 0.35, 0.05); q.head = 0.3 * Math.sin(t * 9); } else if (p.wall === 1) {
      this.phase += dt * 16; q.footL = cycle(-1, 0.4, 0.4); q.footR = cycle(1, 0.4, 0.4); q.pitch = 0.35; q.handL.set(-0.35, 0.05, 0.25 * Math.sin(this.phase)); q.handR.set(0.35, 0.05, -0.25 * Math.sin(this.phase));
    } else if (p.perched || p.wall > 1) { q.footL.set(-0.14, -0.62, -0.32); q.footR.set(0.14, -0.72, -0.34); q.pitch = 0.1; q.handL.set(-0.3, 0.1, -0.25); q.handR.set(0.3, 0.1, -0.25); } else if (p.grounded) {
      if (p.sliding) { q.y = -0.28; q.pitch = 0.35; q.footL.set(-0.2, -1, -0.42); q.footR.set(0.18, -1, 0.35); q.handL.set(-0.5, -0.1, 0.15); q.handR.set(0.35, -0.7, 0.1); } else if (p.landing) { const k = p.landing.kind === 'soft' ? 0.25 : 0.42; q.y = -k; q.pitch = 0.5; q.footL.set(-0.18, -1, -0.15); q.footR.set(0.18, -1, 0.18); q.handR.set(0.2, -0.75, -0.3); } else {
        this.phase += dt * lerp(0, 15.5, run); q.footL = cycle(-1, 0.42 * run, 0.38 * run); q.footR = cycle(1, 0.42 * run, 0.38 * run); q.y = run ? Math.abs(Math.sin(this.phase)) * 0.05 * run - 0.04 * run : Math.sin(t * 2) * 0.006;
        q.pitch = 0.05 + 0.24 * run; q.twist = Math.sin(this.phase) * 0.18 * run; q.handL.lerp(V(-0.32, -0.02, 0.1 + 0.25 * Math.sin(this.phase)), run); q.handR.lerp(V(0.32, -0.02, 0.1 - 0.25 * Math.sin(this.phase)), run);
        if (p.jump && !p.jump.fired) { q.y = -0.22; q.pitch = 0.4; }
      }
    } else {
      const up = clamp(p.vel.y / 20, -1, 1), s = clamp01(p.speed / 30);
      q.pitch = lerp(0.25, 0.75, s); q.footL.set(-0.13, -0.86 + 0.12 * up, 0.28 + 0.25 * s); q.footR.set(0.12, -0.62, 0.05 + 0.2 * s); q.toe = 0.8;
      q.handL.set(-0.46, 0.12, 0.12); q.handR.set(0.46, 0.12, 0.12); if (hooked) { q.pitch = 0.45; q.handL.set(-0.36, 0.02, -0.1); q.handR.set(0.36, 0.02, -0.1); }
      if (p.gas) { q.footL.z += 0.12; q.footR.z += 0.12; }
      if (p.burst) { q.pitch += 0.15; q.handL.set(-0.4, -0.1, 0.4); q.handR.set(0.4, -0.1, 0.4); }
    }
    if (p.primed) { // both swords drawn back over the shoulders, chest open: easy to read from behind
      q.twist = 0; q.pitch = -0.02; q.handL.set(-0.36, 0.62, 0.16); q.handR.set(0.36, 0.62, 0.16); q.bladeL.set(-0.75, 0.62, 0.45); q.bladeR.set(0.75, 0.62, 0.45); q.head = 0; fast = 26;
    }
    if (p.attacking) {
      const k = clamp01(p.slash / 0.16), e = 1 - (1 - k) ** 3, f = p.slash > SLASH.releaseTime * 0.75 ? 0.6 : 1; fast = 60; rate = 30;
      const a = lerp(1.9, -2.2, e); q.pitch = lerp(0, 0.85, e); q.y = -0.05;
      q.handL.set(-0.36 + e * 0.5, lerp(0.6, -0.12, e), -0.42 * Math.sin(e * Math.PI) - 0.12 * f); q.handR.set(0.36 - e * 0.5, lerp(0.6, -0.12, e), -0.42 * Math.sin(e * Math.PI) - 0.12 * f);
      q.bladeL.set(-Math.sin(a) * 0.9, Math.cos(a) * 0.3 + 0.35 * (1 - e) - 0.3 * e, -Math.cos(a * 0.8)); q.bladeR.set(Math.sin(a) * 0.9, q.bladeL.y, -Math.cos(a * 0.8));
    }
    if (p.evade) { q.pitch = 0.4; q.twist = p.evade.t * 6.28; }
    const o = this.pose, k = (r) => 1 - Math.exp(-r * dt);
    for (const n of ['y', 'pitch', 'twist', 'roll', 'head', 'toe']) o[n] = lerp(o[n], q[n], k(rate));
    if (p.evade) o.twist = q.twist;
    for (const n of ['footL', 'footR']) o[n].lerp(q[n], k(p.grounded || p.wall === 1 ? 40 : 10)); for (const n of ['handL', 'handR', 'bladeL', 'bladeR']) o[n].lerp(q[n], k(fast));
    const j = joints(o); this.body.pose(j, { pelvis: o.twist * 0.4, chest: o.twist, head: o.twist * 0.3 });
    this.blades.forEach((g, i) => {
      const s = i ? 'R' : 'L', w = j['wrist' + s], d = dir(o['blade' + s]); g.position.copy(w).addScaledVector(dir(w.clone().sub(j['elbow' + s])), 0.05);
      g.quaternion.setFromUnitVectors(V(0, 0, -1), d); this.tips[i].copy(g.position).addScaledVector(d, 1.05).applyQuaternion(rot).add(pos); this.hands[i].copy(g.position).addScaledVector(d, 0.35).applyQuaternion(rot).add(pos);
    });
    this.world = (v) => v.clone().applyQuaternion(rot).add(pos);
    this.reelPoint = [-1, 1].map((s) => this.world(j.pelvis.clone().add(V(s * 0.21, 0.08, 0.02)))); this.gasPoint = this.world(j.pelvis.clone().add(V(0, 0.09, 0.3)));
    const tilt = p.grounded ? -0.75 : -0.35 - 0.3 * clamp01(p.speed / 30); for (const b of this.boxes) b.rotation.x = lerp(b.rotation.x, -tilt, k(8));
  }
  setVisible(v) { this.group.visible = v; }
}
