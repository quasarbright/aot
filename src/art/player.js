// The player's figure: joints for each thing you can be doing, and the look on top of them.
import { THREE, V, clamp, clamp01, lerp, dir, rng } from '../math.js';
import { reach } from '../titan.js';
import { SLASH } from '../config.js';
import { Skin, Body, mirror, around } from './body.js';
import { poly } from './look.js';

// Long legs, broad shoulders and a small head: about seven and a half heads tall.
const B = { thigh: 0.47, shin: 0.47, upperArm: 0.31, foreArm: 0.29, spine: 0.44, neck: 0.09, head: 0.2, hip: 0.085, shoulder: 0.205 };
export const PLAYER_PARTS = [['pelvis', 'pelvis', 'waist'], ['chest', 'waist', 'chest'], ['head', 'neck', 'headTop'],
  ...['L', 'R'].flatMap((s) => [['upperArm' + s, 'shoulder' + s, 'elbow' + s], ['foreArm' + s, 'elbow' + s, 'wrist' + s], ['thigh' + s, 'hip' + s, 'knee' + s], ['shin' + s, 'knee' + s, 'ankle' + s], ['foot' + s, 'ankle' + s, 'toe' + s]])];
const spin = (v, x, y = 0, z = 0) => v.clone().applyEuler(new THREE.Euler(x, y, z, 'YXZ'));
const rest = () => ({ y: -0.025, pitch: 0.04, twist: 0.16, roll: 0, head: 0, look: 0, hips: 0.3, handL: V(-0.34, -0.07, 0.03), handR: V(0.35, -0.07, -0.02), footL: V(-0.13, -1, 0.1), footR: V(0.17, -1, -0.09), toe: 0, bladeL: V(-0.42, -0.36, -0.83), bladeR: V(0.5, -0.36, -0.79), edge: V(0, 1, 0) });

function joints(p) {
  const j = {}; j.pelvis = V(0, p.y, 0);
  const torso = (v) => spin(v, -p.pitch, p.twist, p.roll).add(j.pelvis);
  j.waist = spin(V(0, 0.15, 0), -p.pitch * 0.6, p.twist * 0.5, p.roll * 0.5).add(j.pelvis); j.chest = torso(V(0, B.spine, 0)); j.neck = torso(V(0, B.spine + 0.05, -0.01));
  j.headTop = spin(V(0, B.neck + B.head, -0.02), -p.pitch * 0.35 - p.head, p.look).add(j.neck);
  for (const [s, k] of [['L', -1], ['R', 1]]) {
    j['shoulder' + s] = torso(V(k * B.shoulder, B.spine - 0.035, 0));
    const arm = reach(j['shoulder' + s], p['hand' + s], B.upperArm, B.foreArm, spin(V(k * 0.45, -0.5, 0.8), 0, p.twist)); j['elbow' + s] = arm.mid; j['wrist' + s] = arm.end;
    j['hip' + s] = spin(V(k * B.hip, -0.04, 0), 0, p.twist * p.hips).add(j.pelvis);
    const leg = reach(j['hip' + s], p['foot' + s].clone().add(V(0, 0.08, 0)), B.thigh, B.shin, spin(V(k * 0.12, 0, -1), 0, p.twist * p.hips)); j['knee' + s] = leg.mid; j['ankle' + s] = leg.end;
    j['toe' + s] = leg.end.clone().add(spin(V(k * 0.05, -0.05 - p.toe * 0.13, -0.17 + p.toe * 0.1), 0, p.twist * p.hips * 0.6));
  }
  return j;
}

const C = Object.fromEntries(Object.entries({ jacket: 0x8e4527, jacketDark: 0x5c2a2a, shirt: 0xe7d3b4, skin: 0xe0a07c, hair: 0x33222f, pants: 0xcdbfae, strap: 0x4a2430, boot: 0x74463c, bootTop: 0x935a42, scarf: 0x45c2b0, scarfDark: 0x2a8f92, steel: 0xb9c6d2, steelDark: 0x7f8fa6, iron: 0x3d3a50, brass: 0xe0a64a, blade: 0xe9f0f5, eye: 0x2b1a28, crest: 0xeadfc9 }).map(([k, v]) => [k, new THREE.Color(v)]));

// Half outlines around the body, by height above the hips: [side, front to back], front middle first.
const HIPS = [
  [-0.12, [[0, -0.05], [0.05, -0.045], [0.07, 0.01], [0.045, 0.06], [0, 0.05]]],
  [-0.04, [[0, -0.085], [0.085, -0.075], [0.132, 0.005], [0.09, 0.1], [0, 0.085]]],
  [0.06, [[0, -0.085], [0.075, -0.075], [0.112, 0.005], [0.075, 0.08], [0, 0.065]]],
  [0.13, [[0, -0.08], [0.07, -0.072], [0.104, 0.005], [0.07, 0.07], [0, 0.055]]],
];
// The jacket is one wedge: narrow and flared at the hem, wide and square at the shoulders.
const JACKET = [
  [0.075, [[0, -0.112], [0.085, -0.105], [0.145, 0.01], [0.09, 0.115], [0, 0.1]]],
  [0.135, [[0, -0.092], [0.075, -0.088], [0.116, 0.005], [0.075, 0.084], [0, 0.066]]],
  [0.29, [[0, -0.128], [0.095, -0.122], [0.176, 0.0], [0.115, 0.112], [0, 0.086]]],
  [0.385, [[0, -0.116], [0.115, -0.108], [0.205, 0.0], [0.135, 0.112], [0, 0.102]]],
  [0.455, [[0, -0.075], [0.095, -0.07], [0.18, 0.006], [0.105, 0.098], [0, 0.096]]],
  [0.515, [[0, -0.05], [0.045, -0.046], [0.075, 0.01], [0.05, 0.07], [0, 0.074]]],
];
const HEAD = [ // by height above the neck
  [-0.05, [[0, -0.045], [0.042, -0.02], [0.05, 0.02], [0.03, 0.05], [0, 0.052]]],
  [0.05, [[0, -0.045], [0.04, -0.02], [0.046, 0.02], [0.03, 0.048], [0, 0.05]]],
  [0.052, [[0, -0.1], [0.03, -0.092], [0.056, 0.0], [0.034, 0.05], [0, 0.055]]],
  [0.095, [[0, -0.106], [0.046, -0.088], [0.074, 0.0], [0.05, 0.075], [0, 0.086]]],
  [0.165, [[0, -0.104], [0.054, -0.088], [0.08, 0.0], [0.056, 0.082], [0, 0.098]]],
  [0.24, [[0, -0.072], [0.038, -0.062], [0.056, 0.0], [0.04, 0.062], [0, 0.074]]],
];
const HEX = [[0.5, 0.87], [1, 0], [0.5, -0.87], [-0.5, -0.87], [-1, 0], [-0.5, 0.87]];
const hex = (s, f, df = 0) => HEX.map(([a, b]) => [a * s, b * f * 1.1 + df]);

// A hard prop with no bones, drawn with the same flat faces as the body.
function solid(draw) { const s = new Skin(['a']); draw(s, { a: 1 }); const m = new THREE.Mesh(s.geometry(), poly()); m.castShadow = m.receiveShadow = true; return m; }
const ringAt = (z, pts, w) => ({ w, pts: pts.map(([x, y]) => V(x, y, z)) });
const ngon = (n, r, ry = r, cx = 0, cy = 0, turn = 0) => Array.from({ length: n }, (_, i) => { const a = (i + turn) / n * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * ry]; });

let shared = null;
function build() {
  const j = joints({ ...rest(), y: 0, pitch: 0, twist: 0, handL: V(-0.7, -0.05, 0), handR: V(0.7, -0.05, 0), footL: V(-0.15, -1, 0), footR: V(0.15, -1, 0) }), skin = new Skin(PLAYER_PARTS.map((p) => p[0])), rand = rng(9);
  const vary = (c, k = 1) => c.clone().multiplyScalar(k * (0.94 + rand() * 0.12)), spine = (y) => (y < 0.09 ? { pelvis: 1 } : y < 0.2 ? { pelvis: 0.45, chest: 0.55 } : { chest: 1 }), P = (x, y, z) => j.pelvis.clone().add(V(x, y, z));
  skin.loft(HIPS.map(([y, h]) => mirror(h, y, { pelvis: 1 }, 1, j.pelvis)), (i) => vary(i < 2 ? C.pants : C.shirt));
  skin.loft([mirror(HIPS[2][1], 0.02, { pelvis: 1 }, 1.13, j.pelvis), mirror(HIPS[2][1], 0.066, { pelvis: 1 }, 1.13, j.pelvis)], () => C.strap);
  // Jacket faces: dark lining at the hem, a pale shirt showing at the front.
  skin.loft(JACKET.map(([y, h]) => mirror(h, y, spine(y), 1, j.pelvis)), (i, k) => (i === 0 ? vary(C.jacketDark) : (k === 0 || k === 7) && i < 4 ? vary(C.shirt, k ? 0.94 : 1) : vary(C.jacket, i > 2 ? 1.12 : 1)));
  for (const k of [-1, 1]) skin.spike([P(0.06 * k, 0.2, -0.108), P(0.06 * k, 0.46, -0.07), P(0.14 * k, 0.41, -0.085), P(0.12 * k, 0.28, -0.1)], P(0.09 * k, 0.36, -0.152), { chest: 1 }, C.jacketDark);
  // Crest: a two-tone kite, big enough to read from the chase camera.
  { const z = 0.128, a = P(0, 0.41, z - 0.012), b = P(0.07, 0.345, z - 0.006), c = P(0, 0.17, z - 0.03), d = P(-0.07, 0.345, z - 0.006), m = P(0, 0.33, z); for (const [q, r, t] of [[a, b, 1], [b, c, 0.94], [c, d, 0.8], [d, a, 0.88]]) skin.patch([m, q, r], { chest: 1 }, C.crest.clone().multiplyScalar(t), P(0, 0.3, 0)); skin.patch([P(0, 0.375, z + 0.002), P(0.02, 0.335, z + 0.004), P(0, 0.235, z - 0.008), P(-0.02, 0.335, z + 0.004)], { chest: 1 }, C.scarfDark, P(0, 0.3, 0)); }

  const N = j.neck, h = (x, y, z) => N.clone().add(V(x, y, z)), W = { head: 1 }, deep = h(0, 0.14, 0.03);
  skin.loft(HEAD.map(([y, half]) => mirror(half, y, y < 0 ? { chest: 0.6, head: 0.4 } : W, 1, N)), (i) => vary(C.skin, i < 2 ? 0.8 : i === 2 ? 0.94 : 1));
  skin.spike([h(-0.01, 0.155, -0.104), h(0.01, 0.155, -0.104), h(0.02, 0.105, -0.102), h(-0.02, 0.105, -0.102)], h(0, 0.108, -0.134), W, C.skin); // nose
  for (const k of [-1, 1]) { const e = (x, y, z) => h(x * k, y, z);
    skin.patch([e(0.022, 0.146, -0.1065), e(0.052, 0.151, -0.0945), e(0.054, 0.134, -0.0935), e(0.027, 0.13, -0.106)], W, C.eye, deep);
    skin.spike([e(0.012, 0.165, -0.106), e(0.062, 0.178, -0.088), e(0.066, 0.168, -0.086), e(0.013, 0.154, -0.107)], e(0.036, 0.168, -0.112), W, C.hair);
    skin.spike([e(0.076, 0.155, -0.012), e(0.076, 0.145, 0.022), e(0.07, 0.095, 0.002)], e(0.098, 0.14, 0.02), W, C.skin); }
  skin.patch([h(-0.024, 0.077, -0.107), h(0.024, 0.077, -0.107), h(0.016, 0.07, -0.107), h(-0.016, 0.07, -0.107)], W, C.jacketDark, deep);
  // Hair: a few big wedges, all swept back the same way.
  const lock = (c, len, w, t, aim, tone) => skin.lock(h(...c), len, w, t, aim, W, () => vary(C.hair, tone));
  skin.loft([[0.07, 0.82, 0.03], [0.14, 1.06, 0.022], [0.2, 1.1, 0.01], [0.25, 0.92, 0.01], [0.276, 0.46, 0.014]].map(([y, r, dz]) => ({ w: W, pts: ngon(8, 0.083 * r, 0.1 * r, 0, 0, 0.5).map(([x, z]) => h(x, z < -0.03 ? Math.max(y, 0.195) : z < 0.045 ? Math.max(y, 0.15) : y, z + dz)) })), () => vary(C.hair, 1.1));
  // Laid like roof tiles from the nape up, so each layer covers the roots of the one below.
  for (const [a, y, len, w, down, tone] of [[-0.95, 0.12, 0.12, 0.05, -0.75, 0.9], [0.95, 0.12, 0.12, 0.05, -0.75, 1], [-0.35, 0.09, 0.11, 0.05, -1.3, 1.05], [0.35, 0.09, 0.12, 0.05, -1.25, 0.9], [-0.75, 0.185, 0.16, 0.055, -0.55, 1.25], [0.7, 0.185, 0.17, 0.055, -0.5, 1.15], [0, 0.17, 0.17, 0.062, -0.75, 1.35]]) lock([Math.sin(a) * 0.055, y, Math.cos(a) * 0.055 + 0.01], len, w, 0.034, V(Math.sin(a), down, Math.cos(a)), tone);
  for (const [x, len, w, side, up, tone] of [[-0.048, 0.2, 0.046, -0.28, 0.02, 1.3], [0.05, 0.19, 0.046, 0.3, 0.05, 1.2], [0.004, 0.23, 0.05, 0.05, 0.14, 1.55]]) lock([x, 0.25, -0.055], len, w, 0.036, V(side, up, 1), tone);
  lock([-0.022, 0.25, -0.07], 0.115, 0.036, 0.022, V(-0.75, -0.5, -0.45), 1.4); lock([0.04, 0.245, -0.065], 0.09, 0.032, 0.022, V(0.75, -0.6, -0.2), 1.2);
  // Scarf: two lumpy folds round the neck. Its tails are separate, because they blow about.
  const fold = (y, r, t, tilt) => { const n = 8, row = (ry, rr) => ({ w: { chest: 1 }, pts: Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * 6.283; return h(Math.sin(a) * rr, y + ry - Math.cos(a) * tilt + ((i * 7) % 3) * 0.004, -Math.cos(a) * rr * 1.05 + 0.006); }) }); skin.loft([row(-t, r * 0.8), row(-t * 0.35, r * 1.08), row(t * 0.5, r), row(t, r * 0.66)], (i, k) => vary(i === 0 ? C.scarfDark : C.scarf, k % 3 ? 1 : 1.1)); };
  fold(0.012, 0.118, 0.04, -0.012); fold(0.056, 0.09, 0.028, 0.006);

  for (const s of ['L', 'R']) {
    const k = s === 'L' ? -1 : 1, J = (q) => j[q + s], limb = (a, b, t, pts, w) => around(a.clone().lerp(b, t), b.clone().sub(a).normalize(), k, pts, w), U = 'upperArm' + s, F = 'foreArm' + s, T = 'thigh' + s, S = 'shin' + s, X = 'foot' + s, sh = J('shoulder'), el = J('elbow'), wr = J('wrist'), hip = J('hip'), kn = J('knee'), an = J('ankle');
    // Sleeve: a big square shoulder down to a narrow elbow, then a wide leather cuff.
    skin.loft([limb(sh, el, -0.3, hex(0.045, 0.055), { chest: 0.8, [U]: 0.2 }), limb(sh, el, 0.0, hex(0.083, 0.088), { chest: 0.35, [U]: 0.65 }), limb(sh, el, 0.36, hex(0.066, 0.07), { [U]: 1 }), limb(sh, el, 0.97, hex(0.046, 0.048), { [U]: 0.5, [F]: 0.5 }), limb(el, wr, 0.3, hex(0.06, 0.056), { [F]: 1 })], (i) => vary(C.jacket, i < 2 ? 1.1 : 0.96));
    skin.loft([limb(el, wr, 0.24, hex(0.068, 0.066), { [F]: 1 }), limb(el, wr, 0.42, hex(0.059, 0.057), { [F]: 1 }), limb(el, wr, 0.92, hex(0.04, 0.042), { [F]: 1 })], (i) => vary(i ? C.boot : C.bootTop, 1.15));
    // A closed fist. The handle runs through it crosswise, so the blade leaves the front of the hand.
    const d = dir(wr.clone().sub(el)), fist = (t, a, b) => around(wr.clone().addScaledVector(d, t), d, k, [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, y]) => [x * a, y * b]), { [F]: 1 }); skin.loft([fist(-0.035, 0.026, 0.03), fist(0.008, 0.036, 0.05), fist(0.082, 0.038, 0.054), fist(0.1, 0.028, 0.042)], () => vary(C.skin));
    const thumb = (t, x, f0) => around(wr.clone().addScaledVector(d, t).add(V(0, 0, -f0)).addScaledVector(dir(d.clone().cross(V(0, 0, -1))), x), d, k, [[0.017, 0.017], [0.017, -0.017], [-0.017, -0.017], [-0.017, 0.017]], { [F]: 1 }); skin.loft([thumb(0.0, 0.034, 0.045), thumb(0.055, 0.034, 0.056)], () => vary(C.skin, 0.92));
    // Legs: long tapers with a tall boot that flares above the knee.
    skin.loft([limb(hip, kn, -0.06, hex(0.07, 0.078), { pelvis: 0.6, [T]: 0.4 }), limb(hip, kn, 0.14, hex(0.088, 0.096), { [T]: 1 }), limb(hip, kn, 0.55, hex(0.068, 0.074), { [T]: 1 }), limb(hip, kn, 0.98, hex(0.024, 0.026), { [T]: 1 })], () => vary(C.pants));
    skin.loft([limb(hip, kn, 0.4, hex(0.085, 0.092), { [T]: 1 }), limb(hip, kn, 0.47, hex(0.082, 0.089), { [T]: 1 })], () => C.strap);
    skin.loft([limb(hip, kn, 0.84, hex(0.074, 0.082, 0.004), { [T]: 1 }), limb(kn, an, 0.02, hex(0.066, 0.072), { [T]: 0.5, [S]: 0.5 }), limb(kn, an, 0.16, hex(0.056, 0.06, -0.004), { [S]: 1 }), limb(kn, an, 0.42, hex(0.058, 0.064, -0.012), { [S]: 1 }), limb(kn, an, 1.02, hex(0.036, 0.044), { [S]: 0.5, [X]: 0.5 })], (i) => vary(i < 1 ? C.bootTop : C.boot, i < 1 ? 1.15 : 1));
    const foot = (z, w, top) => [[-w, -0.08], [-w * 0.7, top - 0.08], [w * 0.7, top - 0.08], [w, -0.08]].map(([x, y]) => an.clone().add(V(x * k, y, z))); skin.loft([[0.07, 0.034, 0.07], [0.025, 0.044, 0.12], [-0.06, 0.044, 0.1], [-0.14, 0.05, 0.055], [-0.215, 0.018, 0.026]].map((r) => ({ pts: foot(...r), w: { [X]: 1 } })), () => vary(C.boot, 0.92));
  }
  return { geometry: skin.geometry(), bind: j };
}

// A long blade with a beveled face, so its two halves catch the light differently.
function sword() {
  return solid((s, w) => {
    const cut = (z, wd, t, y = 0) => ({ w, pts: [V(0, y + wd, z), V(t, y, z), V(0, y - wd, z), V(-t, y, z)] });
    s.loft([cut(-0.1, 0.034, 0.012), cut(-0.86, 0.033, 0.009), cut(-1.0, 0.004, 0.002, -0.027)], (i, k) => C.blade.clone().multiplyScalar(k === 0 || k === 3 ? 1.08 : 0.8));
    s.loft([ringAt(-0.115, ngon(4, 0.05, 0.075, 0, 0, 0), w), ringAt(-0.075, ngon(4, 0.036, 0.055, 0, 0, 0), w)], () => C.brass);
    s.loft([ringAt(-0.08, ngon(5, 0.02, 0.026), w), ringAt(0.085, ngon(5, 0.022, 0.028), w)], () => C.iron); s.loft([ringAt(0.08, ngon(5, 0.032, 0.036), w), ringAt(0.11, ngon(5, 0.024, 0.028), w)], () => C.steelDark);
  });
}
// The case of spare blades and the gas bottle that ride on each hip.
function caseAndBottle(k) {
  return solid((s, w) => {
    const box = (z, x, y0, y1, c = 0.016) => ringAt(z, [[-x + c, y1], [x - c, y1], [x, y1 - c], [x, y0 + c], [x - c, y0], [-x + c, y0], [-x, y0 + c], [-x, y1 - c]], w);
    s.loft([box(-0.13, 0.03, -0.06, 0.03), box(-0.09, 0.045, -0.095, 0.045), box(0.5, 0.036, -0.075, 0.03), box(0.56, 0.026, -0.06, 0.018)], (i, m) => (m === 0 || m === 7 || m === 1 ? C.steel : m === 4 ? C.iron : C.steelDark).clone().multiplyScalar(i === 1 ? 1 : 0.85));
    for (const z of [0.0, 0.33]) s.loft([box(z, 0.054, -0.105, 0.056), box(z + 0.05, 0.053, -0.103, 0.054)], () => C.iron);
    const tube = (z, r) => ringAt(z, ngon(7, r, r, 0, 0.092), w); s.loft([tube(-0.12, 0.016), tube(-0.06, 0.044), tube(0.36, 0.044), tube(0.43, 0.022)], (i, m) => C.crest.clone().multiplyScalar(0.92 + (m % 2) * 0.1)); s.loft([tube(0.41, 0.03), tube(0.47, 0.036)], () => C.brass);
  });
}

// A strip of cloth that trails behind whatever it's pinned to.
class Tail {
  constructor(scene, { length = 0.7, width = 0.075, n = 6, phase = 0 }) {
    this.n = n; this.step = length / (n - 1); this.width = width; this.phase = phase; this.p = Array.from({ length: n }, () => V()); this.v = this.p.map(() => V()); this.time = 0; this.fresh = true;
    this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array((n - 1) * 36); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); const col = new Float32Array((n - 1) * 36);
    for (let i = 0; i < (n - 1) * 12; i++) { const c = (Math.floor(i / 6) % 2 ? C.scarfDark : C.scarf).clone().multiplyScalar(1 + (Math.floor(i / 12) % 2) * 0.08); col.set([c.r, c.g, c.b], i * 3); } this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.mesh = new THREE.Mesh(this.geo, poly({ side: THREE.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.castShadow = true; scene.add(this.mesh);
  }
  update(dt, root, back, side, wind, core) {
    const h = Math.min(dt, 0.04); this.time += h; if (this.fresh || this.p[0].distanceTo(root) > 6) { this.p.forEach((p, i) => { p.copy(root).addScaledVector(back, i * this.step); this.v[i].set(0, 0, 0); }); this.fresh = false; }
    // The air drags the cloth along the opposite way to your motion, with a flutter that grows with speed.
    const air = wind.length(), flow = wind.clone().multiplyScalar(-1), old = this.p.map((p) => p.clone()); this.p[0].copy(root);
    for (let i = 1; i < this.n; i++) {
      const t = i / (this.n - 1), wave = Math.sin(this.time * (5 + Math.min(air, 40) * 0.45) - i * 1.25 + this.phase) * (0.35 + Math.min(air, 25) * 0.1) * t, aim = dir(V(0, -3.2, 0).addScaledVector(back, 0.9).addScaledVector(flow, 0.55).addScaledVector(side, wave).add(V(0, wave * 0.5, 0)));
      const want = this.p[i - 1].clone().addScaledVector(aim, this.step); old[i].add(V().subVectors(this.p[0], this.last || this.p[0])); this.p[i].copy(old[i]).lerp(want, 1 - Math.exp(-(17 - i * 1.6) * h));
      const a = this.p[i].clone().sub(core), r = Math.hypot(a.x, a.z); if (r < 0.17 && Math.abs(a.y) < 0.3) { const o = dir(back.clone().setY(0)); this.p[i].addScaledVector(o, 0.17 - r); }
      this.p[i].sub(this.p[i - 1]).setLength(this.step).add(this.p[i - 1]);
    }
    this.last = root.clone(); let o = 0; const P = this.pos, put = (v) => { P[o++] = v.x; P[o++] = v.y; P[o++] = v.z; };
    const edge = this.p.map((p, i) => { const d = dir((this.p[i + 1] || p).clone().sub(this.p[i - 1] || p)), s = dir(side.clone().addScaledVector(d, -side.dot(d))), up = dir(s.clone().cross(d)), w = this.width * (0.62 + 0.5 * i / (this.n - 1)); return { l: p.clone().addScaledVector(s, -w), m: p.clone().addScaledVector(up, w * 0.34), r: p.clone().addScaledVector(s, w) }; });
    const e = edge[this.n - 1]; e.m.lerp(edge[this.n - 2].m, 0.45); // a notched end
    for (let i = 1; i < this.n; i++) { const a = edge[i - 1], b = edge[i]; for (const [x, y] of [['l', 'm'], ['m', 'r']]) { put(a[x]); put(a[y]); put(b[y]); put(a[x]); put(b[y]); put(b[x]); } }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// A smooth path through evenly spaced points, from 0 to 1.
const path = (...keys) => { const c = new THREE.CatmullRomCurve3(keys.map((k) => V(...k))); return (e) => c.getPoint(clamp01(e)); };
// The cut: from swords drawn up and over the left shoulder, blades hanging parallel behind it (0), over the
// top and down through the target, to a crouched follow-through past the right hip (1).
const CUT = {
  handL: path([-0.3, 0.83, 0.15], [-0.26, 0.86, -0.22], [-0.02, 0.46, -0.52], [0.18, 0.08, -0.42], [0.2, -0.06, -0.2]),
  handR: path([-0.13, 0.87, 0.05], [-0.08, 0.88, -0.3], [0.14, 0.5, -0.56], [0.36, 0.1, -0.36], [0.42, -0.06, -0.04]),
  bladeL: path([-0.64, -0.6, 0.48], [-0.75, 0.6, 0.25], [-0.25, 0.6, -0.8], [0.5, -0.25, -0.85], [0.86, -0.42, 0.18]),
  bladeR: path([-0.6, -0.66, 0.46], [-0.7, 0.66, 0.2], [-0.12, 0.56, -0.85], [0.66, -0.3, -0.7], [0.84, -0.42, 0.42]),
};
function cut(q, e) {
  q.twist = lerp(0.95, -0.9, e); q.hips = 0.35; q.look = lerp(0.22, -0.25, e); q.roll = lerp(-0.16, 0.1, e); for (const n in CUT) q[n].copy(CUT[n](e));
  const at = Math.min(e, 0.9); q.edge.copy(dir(CUT.bladeR(at).sub(CUT.bladeR(at + 0.1)))); // the edge leads
}

export class PlayerArt {
  constructor(scene) {
    shared = shared || build(); this.scene = scene; this.pose = rest(); this.phase = 0; this.windup = 0; this.ready = false; this.swing = -1;
    this.body = new Body(shared.geometry, poly({ rim: 0.5 }), PLAYER_PARTS, shared.bind); this.group = this.body.group; scene.add(this.group);
    const c = shared.bind; this.blades = [sword(), sword()]; this.group.add(...this.blades);
    this.boxes = [-1, 1].map((k) => { const g = new THREE.Group(); g.add(caseAndBottle(k)); g.rotation.order = 'YXZ'; g.rotation.y = k * 0.2; return this.body.attach('pelvis', g, c.pelvis.clone().add(V(k * 0.185, 0.0, 0.03))); });
    // The cable drum at the back of the belt.
    const drum = solid((s, w) => { const r = (x, q) => ({ w, pts: ngon(8, q).map(([y, z]) => V(x, y, z)) }); s.loft([r(-0.07, 0.034), r(-0.05, 0.056), r(0.05, 0.056), r(0.07, 0.034)], (i, k) => (i === 1 ? C.iron : C.steel)); s.loft([r(-0.012, 0.066), r(0.012, 0.066)], () => C.brass); });
    this.body.attach('pelvis', drum, c.pelvis.clone().add(V(0, 0.045, 0.125)));
    this.tails = [new Tail(scene, { length: 0.72, width: 0.046, phase: 0 }), new Tail(scene, { length: 0.5, width: 0.042, phase: 2.1, n: 5 })];
    this.tips = [V(), V()]; this.hands = [V(), V()];
  }

  update(p, alpha, dt) {
    const pos = p.prevPos.clone().lerp(p.pos, alpha), rot = p.prevRot.clone().slerp(p.rot, alpha);
    this.group.position.copy(pos); this.group.quaternion.copy(rot);
    const q = rest(), t = p.time, run = clamp01(p.runSpeed / 10); let rate = 14, fast = 14, feet = 10;
    const cycle = (k, amp, lift) => { const a = this.phase + (k > 0 ? Math.PI : 0); return V(k * 0.09, -1 + Math.max(0, Math.cos(a)) * lift, -Math.sin(a) * amp); };
    const arms = (hand, blade) => { q.handL.set(-hand[0], hand[1], hand[2]); q.handR.set(...hand); q.bladeL.set(-blade[0], blade[1], blade[2]); q.bladeR.set(...blade); };
    if (p.grabbed) {
      q.twist = 0; q.footL.set(-0.1, -0.9, 0.12 * Math.sin(t * 14)); q.footR.set(0.1, -0.9, -0.12 * Math.sin(t * 14)); arms([0.46, 0.34, -0.02], [0.45, 0.35, -0.8]); q.head = 0.3 * Math.sin(t * 9);
    } else if (p.wall === 1) {
      feet = 40; this.phase += dt * 16; q.twist = 0; q.footL = cycle(-1, 0.42, 0.42); q.footR = cycle(1, 0.42, 0.42); q.pitch = 0.35; arms([0.36, 0.0, -0.06], [0.4, 0.2, -0.9]); q.handL.z += 0.15 * Math.sin(this.phase); q.handR.z -= 0.15 * Math.sin(this.phase);
    } else if (p.perched || p.wall > 1) {
      q.twist = 0; q.footL.set(-0.16, -0.66, -0.32); q.footR.set(0.14, -0.86, -0.34); q.pitch = 0.12; arms([0.38, -0.04, -0.1], [0.55, -0.4, -0.7]);
    } else if (p.grounded) {
      feet = 40;
      if (p.sliding) { q.y = -0.42; q.pitch = 0.42; q.footL.set(-0.26, -1, -0.42); q.footR.set(0.2, -1, 0.42); arms([0.42, -0.2, 0.1], [0.6, 0.05, -0.8]); q.handR.set(0.42, -0.72, 0.04); q.bladeR.set(0.95, 0.12, -0.3); } else if (p.landing) {
        const k = p.landing.kind === 'soft' ? 0.32 : 0.54; q.y = -k; q.pitch = 0.55; q.footL.set(-0.2, -1, -0.2); q.footR.set(0.2, -1, 0.24); arms([0.42, -0.3, 0.04], [0.6, 0.0, -0.8]); if (k > 0.4) { q.handL.set(-0.3, -0.84, -0.32); q.bladeL.set(-0.95, 0.12, -0.3); }
      } else {
        this.phase += dt * lerp(0, 15.5, run); const w = Math.sin(this.phase);
        if (run > 0.02) { // leaning into it, blades trailing low
          const idle = rest(); q.footL.copy(idle.footL).lerp(cycle(-1, 0.5, 0.44), run * 3); q.footR.copy(idle.footR).lerp(cycle(1, 0.5, 0.44), run * 3); q.y = -0.03 + Math.abs(w) * 0.06 * run - 0.05 * run; q.pitch = 0.05 + 0.4 * run; q.twist = lerp(0.16, w * 0.24, run * 3); q.head = -0.12 * run;
          q.handL.lerp(V(-0.35, 0.0, 0.02 + 0.17 * w), run); q.handR.lerp(V(0.35, 0.0, 0.02 - 0.17 * w), run); q.bladeL.lerp(V(-0.42, -0.3 - 0.15 * w, -0.85), run); q.bladeR.lerp(V(0.42, -0.3 + 0.15 * w, -0.85), run);
        } else { q.y += Math.sin(t * 2) * 0.006; q.handL.y += Math.sin(t * 2) * 0.008; q.handR.y += Math.sin(t * 2) * 0.008; }
        if (p.jump && !p.jump.fired) { q.y = -0.34; q.pitch = 0.45; }
      }
    } else {
      // In the air: one knee up, the other leg trailing, arms loose at your sides.
      const up = clamp(p.vel.y / 20, -1, 1), s = clamp01(p.speed / 30);
      q.twist = 0; q.pitch = lerp(0.2, 0.75, s); q.head = -0.35 * s; q.footL.set(-0.13, -0.86 + 0.1 * up, 0.34 + 0.34 * s); q.footR.set(0.14, -0.62 + 0.08 * up, -0.06 + 0.3 * s); q.toe = 0.9;
      arms([0.37, -0.02, 0.06], [0.46, -0.42, -0.78]); q.handL.add(V(-0.03, 0.05, -0.06)); // elbows bent, fists by the gear, blades out in front
      if (p.hooked) { q.pitch = lerp(0.3, 0.6, s); arms([0.35, -0.04, 0.0], [0.42, -0.36, -0.83]); q.roll = 0.06; }
      if (p.gas) { q.footL.z += 0.1; q.footR.z += 0.1; }
      if (p.burst) { q.pitch += 0.15; arms([0.34, -0.04, 0.12], [0.34, -0.5, -0.8]); }
    }
    // On the ground a slash can't cut, but the swords still move.
    const held = p.heldSlash && !p.primed && !p.attacking && !p.grabbed; if (this.ready && !held && !p.primed && !p.attacking && !p.grabbed) this.swing = 0; this.ready = held; if (this.swing >= 0 && ((this.swing += dt) > SLASH.releaseTime || p.primed || p.attacking || held)) this.swing = -1;
    const cutting = p.attacking || this.swing >= 0; this.cutting = cutting && (p.attacking ? p.slash : this.swing) < 0.17;
    if (p.primed || cutting || held) { // drawn back over the left shoulder, clear of the crosshair
      const legs = [q.footL.clone(), q.footR.clone()], bob = q.y, e = cutting ? 1 - (1 - clamp01(((p.attacking ? p.slash : this.swing) + dt * alpha * 0.5) / 0.15)) ** 2.4 : 0; cut(q, e); this.windup += dt;
      q.pitch = lerp(0.14, 0.72, e); q.head = lerp(0.12, -0.25, e); q.y = 0; q.toe = 0.9;
      q.footL.set(-0.13, lerp(-0.72, -0.8, e), lerp(0.74, 0.42, e)); q.footR.set(0.15, lerp(-0.56, -0.7, e), lerp(-0.12, 0.3, e)); // one knee driven up, the other leg stretched out behind
      if (p.grounded) { // a deep lunge when you're still, or your running legs under the same coil
        q.toe = 0; q.pitch = lerp(0.14, 0.5, e); q.y = bob - 0.05; q.footL.copy(legs[0]); q.footR.copy(legs[1]);
        if (run <= 0.02) { q.y = lerp(-0.14, -0.26, e); q.footL.set(-0.24, -1, lerp(0.36, 0.3, e)); q.footR.set(0.22, -1, lerp(-0.34, -0.38, e)); }
      }
      if (cutting) { fast = 90; rate = 60; feet = 16; } else { fast = 20; rate = 16; q.twist += 0.05 * (1 - Math.exp(-this.windup * 2)); }
    } else this.windup = 0;
    if (p.evade) { q.pitch = 0.4; q.twist = p.evade.t * 6.28; }
    const o = this.pose, k = (r) => 1 - Math.exp(-r * dt);
    for (const n of ['y', 'pitch', 'twist', 'roll', 'head', 'look', 'hips', 'toe']) o[n] = lerp(o[n], q[n], k(rate));
    if (p.evade) o.twist = q.twist;
    for (const n of ['footL', 'footR']) o[n].lerp(q[n], k(feet));
    for (const n of ['handL', 'handR', 'bladeL', 'bladeR', 'edge']) o[n].lerp(q[n], k(fast));
    const j = joints(o); this.body.pose(j, { pelvis: o.twist * o.hips, chest: o.twist, head: o.look });
    this.blades.forEach((g, i) => {
      const s = i ? 'R' : 'L', w = j['wrist' + s], d = dir(o['blade' + s]); g.position.copy(w).addScaledVector(dir(w.clone().sub(j['elbow' + s])), 0.05);
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), d, o.edge.clone().add(V(0.001, 0.002, 0.003)))); this.tips[i].copy(g.position).addScaledVector(d, 0.98).applyQuaternion(rot).add(pos); this.hands[i].copy(g.position).addScaledVector(d, 0.35).applyQuaternion(rot).add(pos);
    });
    this.world = (v) => v.clone().applyQuaternion(rot).add(pos);
    this.reelPoint = [-1, 1].map((s) => this.world(j.pelvis.clone().add(V(s * 0.16, 0.05, 0.08)))); this.gasPoint = this.world(j.pelvis.clone().add(V(0, 0.0, 0.42)));
    const tilt = p.grounded ? 0.72 : 0.3 + 0.3 * clamp01(p.speed / 30); for (const b of this.boxes) b.rotation.x = lerp(b.rotation.x, tilt, k(8));
    // Scarf tails leave from the back of the neck and stream behind.
    const turn = (v) => spin(v, -o.pitch * 0.5, o.twist).applyQuaternion(rot), back = turn(V(0, 0, 1)), side = turn(V(1, 0, 0)), neck = this.world(j.neck), core = this.world(j.pelvis.clone().add(V(0, 0.22, 0)));
    this.tails.forEach((c, i) => c.update(dt, neck.clone().addScaledVector(back, 0.095).addScaledVector(side, i ? -0.03 : -0.075), dir(back.clone().addScaledVector(side, i ? -0.3 : -0.6)), side, p.vel, core));
  }
  setVisible(v) { this.group.visible = v; for (const t of this.tails) t.mesh.visible = v; }
}
