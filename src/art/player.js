// The player's figure: joints for each thing you can be doing, and the look on top of them.
import { THREE, V, clamp, clamp01, lerp, dir, rng } from '../math.js';
import { reach } from '../titan.js';
import { SLASH } from '../config.js';
import { Skin, Body, mirror, around } from './body.js';
import { poly } from './look.js';

// About six heads tall, slim, in a cropped jacket, with the gear riding heavy on the hips.
const B = { pelvis: -0.09, thigh: 0.41, shin: 0.41, upperArm: 0.285, foreArm: 0.262, spine: 0.44, neck: 0.075, head: 0.24, hip: 0.08, shoulder: 0.158 };
export const PLAYER_PARTS = [['pelvis', 'pelvis', 'waist'], ['chest', 'waist', 'chest'], ['head', 'neck', 'headTop'],
  ...['L', 'R'].flatMap((s) => [['collar' + s, 'collar' + s, 'shoulder' + s], ['upperArm' + s, 'shoulder' + s, 'elbow' + s], ['foreArm' + s, 'elbow' + s, 'wrist' + s], ['thigh' + s, 'hip' + s, 'knee' + s], ['shin' + s, 'knee' + s, 'ankle' + s], ['foot' + s, 'ankle' + s, 'toe' + s]])];
const spin = (v, x, y = 0, z = 0) => v.clone().applyEuler(new THREE.Euler(x, y, z, 'YXZ'));
export const rest = () => ({ y: -0.025, pitch: 0.04, twist: 0.16, roll: 0, head: 0, look: 0, hips: 0.3, handL: V(-0.34, -0.07, 0.03), handR: V(0.35, -0.07, -0.02), footL: V(-0.13, -1, 0.1), footR: V(0.17, -1, -0.09), toe: 0, bladeL: V(-0.42, -0.36, -0.83), bladeR: V(0.5, -0.36, -0.79), flat: 0, elbowL: V(), elbowR: V() });

// Arms are solved against the chest they hang from, in its own space: hips at 0, front is -Z.
const HEAD_R = 0.13, ARM_R = 0.045;
const inHead = (v, at) => Math.max(0, HEAD_R + ARM_R - v.distanceTo(at));
const inChest = (v) => (v.y < 0.02 || v.y > 0.47 ? 0 : Math.max(0, 1 - Math.hypot(v.x / 0.185, v.z / 0.145)) * 0.145);
export const armFaults = (shoulder, elbow, wrist, skull) => { // how deep an arm sits in the head or chest, and how far it leaves what a joint can do
  let head = 0, chest = 0; for (let i = 0; i <= 8; i++) { const u = shoulder.clone().lerp(elbow, i / 8), f = elbow.clone().lerp(wrist, i / 8); head = Math.max(head, inHead(u, skull), inHead(f, skull)); if (i > 5) chest = Math.max(chest, inChest(u)); chest = Math.max(chest, inChest(f)); }
  const k = Math.sign(shoulder.x), up = dir(elbow.clone().sub(shoulder)); // an elbow only goes so far behind you, or across you
  return { head, chest, limit: Math.max(0, up.z - 0.8, -up.x * k - 0.72, up.z > 0.25 ? -up.x * k - 0.1 : 0, up.z > 0 ? up.y - 0.85 : 0) };
};
// The shoulder rises and rolls forward with the hand, then the elbow swings to the most natural free spot.
function solveArm(k, hand, hint, skull) {
  const base = V(k * B.shoulder, B.spine - 0.035, 0), to = hand.clone().sub(base), lift = clamp01((to.y + 0.12) / 0.45), across = clamp01(-k * to.x / 0.3), ahead = clamp01(-to.z / 0.45);
  const shoulder = base.clone().add(V(k * (0.012 - 0.035 * across), 0.055 * lift, -0.04 * ahead - 0.035 * across));
  const deep = inHead(hand, skull); if (deep) hand.addScaledVector(dir(hand.clone().sub(skull)), deep); for (let i = 0; i < 4 && inChest(hand); i++) hand.z -= inChest(hand) + 0.02; // hands cross in front of you, never through you
  const axis = dir(hand.clone().sub(shoulder)), want = V(0.45, -0.5, 0.8).lerp(V(0.75, -0.7, -0.2), lift).lerp(V(0.3, -0.6, -0.7), across); want.x *= k; want.lerp(hint, Math.min(1, hint.length()));
  const start = dir(want.addScaledVector(axis, -want.dot(axis))); let best = null, low = 1e9;
  for (let i = 0; i < 36; i++) {
    const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.174, arm = reach(shoulder, hand, B.upperArm, B.foreArm, start.clone().applyAxisAngle(axis, a)), f = armFaults(shoulder, arm.mid, arm.end, skull), cost = 1 - Math.cos(a) + 60 * (f.head + f.chest) + 8 * f.limit;
    if (cost < low) { low = cost; best = arm; }
  }
  return { shoulder, elbow: best.mid, wrist: best.end, hinge: dir(best.mid.clone().sub(shoulder).cross(best.end.clone().sub(best.mid))) };
}

export function joints(p) {
  const j = {}; j.pelvis = V(0, B.pelvis + p.y, 0);
  const torso = (v) => spin(v, -p.pitch, p.twist, p.roll).add(j.pelvis);
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-p.pitch, p.twist, p.roll, 'YXZ'));
  j.waist = spin(V(0, 0.15, 0), -p.pitch * 0.6, p.twist * 0.5, p.roll * 0.5).add(j.pelvis); j.chest = torso(V(0, B.spine, 0)); j.neck = torso(V(0, B.spine + 0.05, -0.01));
  j.headTop = spin(V(0, B.neck + B.head, -0.02), -p.pitch * 0.35 - p.head, p.look).add(j.neck);
  const inner = (v) => v.clone().sub(j.pelvis).applyQuaternion(turn.clone().invert()); j.skull = inner(j.neck.clone().lerp(j.headTop, 0.53));
  for (const [s, k] of [['L', -1], ['R', 1]]) {
    const h = p['hand' + s];
    const a = solveArm(k, inner(V(h.x * 0.88, h.y - 0.08, h.z * 0.9)), p['elbow' + s], j.skull);
    j['collar' + s] = torso(V(k * 0.045, B.spine - 0.04, -0.01)); for (const n of ['shoulder', 'elbow', 'wrist']) j[n + s] = torso(a[n]); j['hinge' + s] = a.hinge.applyQuaternion(turn);
    j['hip' + s] = spin(V(k * B.hip, -0.04, 0), 0, p.twist * p.hips).add(j.pelvis);
    const leg = reach(j['hip' + s], p['foot' + s].clone().add(V(0, 0.08, 0)), B.thigh, B.shin, spin(V(k * 0.12, 0, -1), 0, p.twist * p.hips)); j['knee' + s] = leg.mid; j['ankle' + s] = leg.end;
    j['toe' + s] = leg.end.clone().add(spin(V(k * 0.05, -0.05 - p.toe * 0.13, -0.17 + p.toe * 0.1), 0, p.twist * p.hips * 0.6));
  }
  return j;
}

const C = Object.fromEntries(Object.entries({ jacket: 0x875229, jacketDark: 0x5f3823, shirt: 0xe4dcc6, skin: 0xe3a882, hair: 0x231d28, pants: 0xece6da, cloth: 0x4e2a2b, sash: 0x8f8d50, strap: 0x6a3a28, boot: 0x47241f, bootTop: 0x5a2f26, box: 0xaaa58f, boxDark: 0x85806f, steel: 0xb4bfc6, steelDark: 0x7d8890, iron: 0x43434d, tank: 0xd9e6ec, blade: 0xe4ebf0, eye: 0x231a22, crest: 0xdfe3e2, crestEdge: 0x6f7f88 }).map(([k, v]) => [k, new THREE.Color(v)]));

// Half outlines around the body, by height above the hips: [side, front to back], front middle first.
const HIPS = [
  [-0.12, [[0, -0.05], [0.05, -0.045], [0.065, 0.01], [0.045, 0.06], [0, 0.05]]],
  [-0.04, [[0, -0.082], [0.08, -0.072], [0.125, 0.005], [0.085, 0.098], [0, 0.085]]],
  [0.05, [[0, -0.08], [0.07, -0.072], [0.11, 0.005], [0.072, 0.08], [0, 0.066]]],
  [0.13, [[0, -0.078], [0.066, -0.07], [0.1, 0.005], [0.068, 0.07], [0, 0.056]]],
];
// A cropped jacket: square across the shoulders, straight down, a turned hem above the belt.
const JACKET = [
  [0.1, [[0, -0.102], [0.076, -0.096], [0.124, 0.008], [0.082, 0.1], [0, 0.088]]],
  [0.135, [[0, -0.1], [0.076, -0.094], [0.12, 0.006], [0.08, 0.094], [0, 0.08]]],
  [0.28, [[0, -0.116], [0.086, -0.108], [0.144, 0.0], [0.1, 0.106], [0, 0.09]]],
  [0.385, [[0, -0.104], [0.09, -0.094], [0.158, 0.0], [0.11, 0.104], [0, 0.096]]],
  [0.445, [[0, -0.07], [0.075, -0.064], [0.135, 0.006], [0.088, 0.088], [0, 0.088]]],
  [0.49, [[0, -0.046], [0.042, -0.042], [0.068, 0.01], [0.046, 0.062], [0, 0.066]]],
];
const HEAD = [ // by height above the neck, before SKULL scales it up
  [-0.05, [[0, -0.036], [0.034, -0.016], [0.041, 0.018], [0.025, 0.042], [0, 0.044]]],
  [0.05, [[0, -0.036], [0.034, -0.016], [0.039, 0.018], [0.025, 0.042], [0, 0.044]]],
  [0.052, [[0, -0.098], [0.026, -0.09], [0.054, 0.0], [0.034, 0.05], [0, 0.055]]],
  [0.095, [[0, -0.106], [0.044, -0.088], [0.074, 0.0], [0.05, 0.075], [0, 0.086]]],
  [0.165, [[0, -0.104], [0.054, -0.088], [0.08, 0.0], [0.056, 0.082], [0, 0.098]]],
  [0.24, [[0, -0.072], [0.038, -0.062], [0.056, 0.0], [0.04, 0.062], [0, 0.074]]],
], SKULL = 1.16;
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
  skin.loft(HIPS.map(([y, h]) => mirror(h, y, { pelvis: 1 }, 1, j.pelvis)), (i) => vary(i < 2 ? C.cloth : C.sash));
  skin.loft([mirror(HIPS[2][1], 0.012, { pelvis: 1 }, 1.12, j.pelvis), mirror(HIPS[2][1], 0.05, { pelvis: 1 }, 1.12, j.pelvis)], () => C.strap); // belt
  // The jacket hangs open over the shirt.
  skin.loft(JACKET.map(([y, h]) => mirror(h, y, spine(y), 1, j.pelvis)), (i, k) => ((k === 0 || k === 7) && i < 4 ? vary(C.shirt, k ? 0.94 : 1) : i === 0 ? vary(C.jacketDark) : vary(C.jacket, i > 2 ? 1.08 : 1)));
  for (const k of [-1, 1]) {
    skin.spike([P(0.052 * k, 0.2, -0.1), P(0.05 * k, 0.45, -0.062), P(0.112 * k, 0.4, -0.078), P(0.1 * k, 0.28, -0.092)], P(0.076 * k, 0.36, -0.13), { chest: 1 }, C.jacketDark); // lapels
    for (const [y0, z0, y1, z1] of [[0.12, -0.114, 0.28, -0.122], [0.28, -0.122, 0.42, -0.1]]) skin.patch([P(0.02 * k, y0, z0), P(0.036 * k, y0, z0), P(0.036 * k, y1, z1), P(0.02 * k, y1, z1)], { chest: 1 }, C.strap, P(0, 0.25, 0)); // harness
  }
  skin.loft([0.445, 0.505].map((y, i) => mirror(JACKET[4 + i][1].map(([x, z]) => [x * (i ? 1.12 : 0.76), z * (i ? 1.12 : 0.84)]), y + i * 0.02, { chest: 1 }, 1, j.pelvis)), () => vary(C.jacketDark), { capEnd: false }); // collar
  { // The crest on the back: a pale shield quartered in two tones, with two crossed swords.
    const back = (x, y, out = 0) => { const t = [[0.1, 0.088, 0.1], [0.135, 0.08, 0.094], [0.28, 0.09, 0.106], [0.385, 0.096, 0.104], [0.445, 0.088, 0.088]]; let i = 1; while (i < 4 && t[i][0] < y) i++; const u = (y - t[i - 1][0]) / (t[i][0] - t[i - 1][0]), at = (n) => lerp(t[i - 1][n], t[i][n], u); return P(x, y, lerp(at(1), at(2), Math.abs(x) / 0.09) + 0.006 + out); };
    const inn = P(0, 0.3, 0), w = { chest: 1 }, shield = (k, y0, out) => [[0, 0.41], [0.07, 0.422], [0.074, 0.32], [0.048, 0.255], [0, 0.208], [-0.048, 0.255], [-0.074, 0.32], [-0.07, 0.422]].map(([x, y]) => back(x * k, y0 + (y - y0) * k, out)), rim = shield(1.1, 0.32, 0), face = shield(0.94, 0.32, 0.004), mid = back(0, 0.325, 0.006);
    rim.forEach((a, i) => skin.patch([back(0, 0.325, 0.001), a, rim[(i + 1) % 8]], w, C.crestEdge, inn)); face.forEach((a, i) => skin.patch([mid, a, face[(i + 1) % 8]], w, C.crest.clone().multiplyScalar([1, 0.86, 0.94, 0.8, 0.88, 1, 0.84, 0.95][i]), inn));
    for (const k of [-1, 1]) { const o = 0.011 + (k > 0 ? 0.002 : 0), bar = (x0, y0, x1, y1, t, c) => { const d = dir(V(x1 - x0, y1 - y0)), n = [-d.y * t, d.x * t]; skin.patch([back(k * (x0 + n[0]), y0 + n[1], o), back(k * (x1 + n[0]), y1 + n[1], o), back(k * (x1 - n[0]), y1 - n[1], o), back(k * (x0 - n[0]), y0 - n[1], o)], w, c, inn); }; bar(-0.03, 0.272, 0.048, 0.402, 0.0065, C.steelDark); bar(-0.052, 0.235, -0.03, 0.272, 0.007, C.cloth); bar(-0.045, 0.282, -0.015, 0.262, 0.006, C.cloth); }
  }

  const N = j.neck, h = (x, y, z) => N.clone().add(V(x, y, z).multiplyScalar(SKULL)), W = { head: 1 }, deep = h(0, 0.14, 0.03);
  skin.loft(HEAD.map(([y, half]) => mirror(half, y * SKULL, y < 0 ? { chest: 0.6, head: 0.4 } : W, SKULL, N)), (i) => vary(C.skin, i < 2 ? 0.8 : i === 2 ? 0.94 : 1));
  skin.spike([h(-0.01, 0.155, -0.104), h(0.01, 0.155, -0.104), h(0.02, 0.105, -0.102), h(-0.02, 0.105, -0.102)], h(0, 0.108, -0.134), W, C.skin); // nose
  for (const k of [-1, 1]) { const e = (x, y, z) => h(x * k, y, z);
    skin.patch([e(0.022, 0.146, -0.1065), e(0.052, 0.151, -0.0945), e(0.054, 0.134, -0.0935), e(0.027, 0.13, -0.106)], W, C.eye, deep);
    skin.spike([e(0.012, 0.165, -0.106), e(0.062, 0.178, -0.088), e(0.066, 0.168, -0.086), e(0.013, 0.154, -0.107)], e(0.036, 0.168, -0.112), W, C.hair);
    skin.spike([e(0.076, 0.155, -0.012), e(0.076, 0.145, 0.022), e(0.07, 0.095, 0.002)], e(0.098, 0.14, 0.02), W, C.skin); }
  skin.patch([h(-0.024, 0.077, -0.107), h(0.024, 0.077, -0.107), h(0.016, 0.07, -0.107), h(-0.016, 0.07, -0.107)], W, C.jacketDark, deep);
  // Hair: a few big wedges, all swept back the same way.
  const lock = (c, len, w, t, aim, tone) => skin.lock(h(...c), len * 0.8 * SKULL, w * 1.2 * SKULL, t * SKULL, aim, W, () => vary(C.hair, tone));
  skin.loft([[0.07, 0.82, 0.03], [0.14, 1.06, 0.022], [0.2, 1.1, 0.01], [0.25, 0.92, 0.01], [0.276, 0.46, 0.014]].map(([y, r, dz]) => ({ w: W, pts: ngon(8, 0.083 * r, 0.1 * r, 0, 0, 0.5).map(([x, z]) => h(x, z < -0.03 ? Math.max(y, 0.195) : z < 0.045 ? Math.max(y, 0.15) : y, z + dz)) })), () => vary(C.hair, 1.1));
  // Short and messy: tufts laid like roof tiles from the nape up, kicking out at the ends.
  for (const [a, y, len, w, down, tone] of [[-0.95, 0.135, 0.075, 0.045, -0.7, 0.95], [0.95, 0.135, 0.08, 0.045, -0.75, 1.05], [-0.32, 0.105, 0.07, 0.045, -1.3, 1.1], [0.32, 0.105, 0.075, 0.045, -1.2, 0.95], [-1.25, 0.2, 0.085, 0.05, -1.5, 1.25], [-0.55, 0.2, 0.1, 0.055, -1.5, 1.1], [0.1, 0.195, 0.1, 0.06, -1.7, 1.4], [0.7, 0.205, 0.105, 0.055, -1.3, 1.2], [1.35, 0.2, 0.08, 0.05, -1.4, 1.0]]) lock([Math.sin(a) * 0.06, y, Math.cos(a) * 0.06 + 0.01], len, w, 0.03, V(Math.sin(a), down, Math.cos(a)), tone);
  for (const [x, z, len, w, side, up, tone] of [[0.01, 0.01, 0.075, 0.042, 0.5, 0.6, 1.55], [-0.02, 0.03, 0.06, 0.036, -0.35, 0.6, 1.4], [0.045, 0.04, 0.085, 0.046, 0.6, -0.1, 1.3], [-0.05, 0.05, 0.09, 0.046, -0.5, -0.1, 1.15]]) lock([x, 0.245, z], len, w, 0.032, V(side, up, 0.6), tone);
  for (const [x, len, side, tone] of [[-0.045, 0.085, -0.35, 1.3], [-0.01, 0.075, 0.25, 1.15], [0.03, 0.09, 0.1, 1.4], [0.056, 0.08, 0.5, 1.2]]) lock([x, 0.24, -0.075], len, 0.028, 0.02, V(side, -1, -0.38), tone); // bangs
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? -1 : 1, J = (q) => j[q + s], limb = (a, b, t, pts, w) => around(a.clone().lerp(b, t), b.clone().sub(a).normalize(), k, pts, w), Q = 'collar' + s, U = 'upperArm' + s, F = 'foreArm' + s, T = 'thigh' + s, S = 'shin' + s, X = 'foot' + s, sh = J('shoulder'), el = J('elbow'), wr = J('wrist'), hip = J('hip'), kn = J('knee'), an = J('ankle');
    // Slim sleeves to the wrist, with a small copy of the crest on the shoulder.
    skin.loft([limb(sh, el, -0.34, hex(0.04, 0.05), { chest: 0.7, [Q]: 0.3 }), limb(sh, el, -0.12, hex(0.066, 0.074), { [Q]: 1 }), limb(sh, el, 0.1, hex(0.064, 0.068), { [Q]: 0.35, [U]: 0.65 }), limb(sh, el, 0.4, hex(0.054, 0.057), { [U]: 1 }), limb(sh, el, 0.97, hex(0.043, 0.045), { [U]: 0.5, [F]: 0.5 }), limb(el, wr, 0.35, hex(0.046, 0.047), { [F]: 1 }), limb(el, wr, 0.8, hex(0.038, 0.039), { [F]: 1 }), limb(el, wr, 0.81, hex(0.044, 0.045), { [F]: 1 }), limb(el, wr, 0.98, hex(0.043, 0.044), { [F]: 1 })], (i) => vary(i > 6 ? C.jacketDark : C.jacket, i < 3 ? 1.08 : 1));
    { const q = (t, b, o) => limb(sh, el, t, [[o, b]], { [U]: 1 }).pts[0], inn = sh.clone().lerp(el, 0.4); skin.patch([q(0.16, 0.03, 0.064), q(0.16, -0.03, 0.064), q(0.42, -0.028, 0.06), q(0.56, 0, 0.06), q(0.42, 0.028, 0.06)], { [U]: 1 }, C.crest, inn); skin.patch([q(0.2, 0.004, 0.067), q(0.2, -0.004, 0.067), q(0.5, -0.004, 0.063), q(0.5, 0.004, 0.063)], { [U]: 1 }, C.crestEdge, inn); }
    // A closed fist. The handle runs through it crosswise, so the blade leaves the front of the hand.
    const d = dir(wr.clone().sub(el)), fist = (t, a, b) => around(wr.clone().addScaledVector(d, t), d, k, [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, y]) => [x * a, y * b]), { [F]: 1 }); skin.loft([fist(-0.035, 0.024, 0.027), fist(0.006, 0.032, 0.044), fist(0.076, 0.034, 0.048), fist(0.092, 0.025, 0.038)], () => vary(C.skin));
    const thumb = (t, x, f0) => around(wr.clone().addScaledVector(d, t).add(V(0, 0, -f0)).addScaledVector(dir(d.clone().cross(V(0, 0, -1))), x), d, k, [[0.017, 0.017], [0.017, -0.017], [-0.017, -0.017], [-0.017, 0.017]], { [F]: 1 }); skin.loft([thumb(0.0, 0.034, 0.045), thumb(0.055, 0.034, 0.056)], () => vary(C.skin, 0.92));
    // Dark cloth over the hips, white trousers with leather straps, boots to just below the knee.
    skin.loft([limb(hip, kn, -0.08, hex(0.066, 0.078), { pelvis: 0.6, [T]: 0.4 }), limb(hip, kn, 0.12, hex(0.083, 0.092), { [T]: 1 }), limb(hip, kn, 0.3, hex(0.08, 0.088), { [T]: 1 }), limb(hip, kn, 0.34, hex(0.071, 0.078), { [T]: 1 }), limb(hip, kn, 0.98, hex(0.052, 0.057), { [T]: 0.5, [S]: 0.5 }), limb(kn, an, 0.16, hex(0.047, 0.05), { [S]: 1 })], (i) => vary(i < 3 ? C.cloth : C.pants));
    for (const [t, q] of [[0.48, 0.071], [0.72, 0.064]]) skin.loft([limb(hip, kn, t, hex(q, q + 0.007), { [T]: 1 }), limb(hip, kn, t + 0.07, hex(q - 0.002, q + 0.005), { [T]: 1 })], () => C.strap);
    { const q = (t, o) => [0.012, -0.012].map((b) => limb(hip, kn, t, [[o, b]], { [T]: 1 }).pts[0]), a = q(0.28, 0.083), b = q(0.78, 0.066); skin.patch([a[0], a[1], b[1], b[0]], { [T]: 1 }, C.strap, hip.clone().lerp(kn, 0.5)); }
    skin.loft([limb(kn, an, 0.1, hex(0.064, 0.069), { [S]: 1 }), limb(kn, an, 0.2, hex(0.061, 0.066), { [S]: 1 }), limb(kn, an, 0.21, hex(0.055, 0.058), { [S]: 1 }), limb(kn, an, 0.45, hex(0.056, 0.06, -0.01), { [S]: 1 }), limb(kn, an, 1.02, hex(0.039, 0.046), { [S]: 0.5, [X]: 0.5 })], (i) => vary(i < 1 ? C.bootTop : C.boot));
    const foot = (z, w, top) => [[-w, -0.08], [-w * 0.7, top - 0.08], [w * 0.7, top - 0.08], [w, -0.08]].map(([x, y]) => an.clone().add(V(x * k, y, z))); skin.loft([[0.07, 0.034, 0.07], [0.025, 0.044, 0.12], [-0.06, 0.044, 0.1], [-0.14, 0.05, 0.055], [-0.215, 0.018, 0.026]].map((r) => ({ pts: foot(...r), w: { [X]: 1 } })), () => vary(C.boot, 0.92));
  }
  return { geometry: skin.geometry(), bind: j };
}

// A long straight blade, scored in segments, with a slanted tip and a boxy guard.
function sword() {
  return solid((s, w) => {
    const cut = (z, wd, t, y = 0) => ({ w, pts: [V(0, y + wd, z), V(t, y, z), V(0, y - wd, z), V(-t, y, z)] });
    s.loft([cut(-0.1, 0.027, 0.01), cut(-0.88, 0.027, 0.008), cut(-0.98, 0.003, 0.002, -0.022)], (i, k) => C.blade.clone().multiplyScalar(k === 0 || k === 3 ? 1.06 : 0.84));
    for (let i = 1; i < 6; i++) for (const k of [-1, 1]) { const z = -0.1 - i * 0.135; s.patch([V(k * 0.0112, 0, z), V(k * 0.0112, 0, z - 0.006), V(k * 0.0012, 0.026, z - 0.022), V(k * 0.0012, 0.026, z - 0.016)], w, C.steelDark, V(0, 0, z)); s.patch([V(k * 0.0112, 0, z), V(k * 0.0112, 0, z - 0.006), V(k * 0.0012, -0.026, z + 0.01), V(k * 0.0012, -0.026, z + 0.016)], w, C.steelDark, V(0, 0, z)); }
    const block = (z0, z1, x, y0, y1, c) => s.loft([z0, z1].map((z) => ringAt(z, [[-x, y0], [x, y0], [x, y1], [-x, y1]], w)), () => c); block(-0.12, -0.07, 0.02, -0.045, 0.04, C.iron); block(-0.07, 0.09, 0.016, -0.02, 0.02, C.cloth); block(0.09, 0.105, 0.019, -0.026, 0.026, C.iron);
  });
}
// The box of spare blades with a gas canister strapped on top, one for each hip.
function caseAndBottle() {
  return solid((s, w) => {
    const box = (z, x, y0, y1) => ringAt(z, [[-x, y0], [x, y0], [x, y1], [-x, y1]], w), tube = (z, r, cy = 0.095) => ringAt(z, ngon(8, r, r, 0, cy, 0.5), w);
    s.loft([box(-0.12, 0.05, -0.1, 0.045), box(-0.1, 0.06, -0.115, 0.05), box(0.4, 0.06, -0.115, 0.05), box(0.42, 0.05, -0.1, 0.042)], (i, k) => (i !== 1 ? C.boxDark : k === 0 ? C.boxDark : C.box));
    for (let i = 0; i < 4; i++) { const x = -0.033 + i * 0.022; s.patch([V(x - 0.005, -0.085, 0.4215), V(x + 0.005, -0.085, 0.4215), V(x + 0.005, 0.03, 0.4215), V(x - 0.005, 0.03, 0.4215)], w, C.iron, V(0, 0, 0)); } // slots for the blades
    s.loft([tube(-0.13, 0.03), tube(-0.1, 0.05), tube(0.38, 0.05), tube(0.41, 0.03)], (i, k) => C.tank.clone().multiplyScalar(k % 2 ? 1 : 0.93)); s.loft([tube(0.4, 0.016), tube(0.45, 0.02)], () => C.iron);
    for (const z of [-0.02, 0.25]) s.loft([z, z + 0.055].map((q) => ringAt(q, [[-0.067, -0.122], [0.067, -0.122], [0.067, 0.09], [0.04, 0.148], [-0.04, 0.148], [-0.067, 0.09]], w)), () => C.iron);
  });
}
// A smooth path through evenly spaced points, from 0 to 1.
const path = (...keys) => { const c = new THREE.CatmullRomCurve3(keys.map((k) => V(...k))); return (e) => c.getPoint(clamp01(e)); };
// The cut, measured from the hips, as wound up on the right: a flat swing with both arms, like a forehand and a
// two-hander's backhand at once. The right arm reels far back and the left reaches across the chest (0). Both
// blades trail the hands, meet out in front (0.5), and finish wrapped round the left side (1).
const CUT = {
  handR: path([0.4, 0.45, 0.55], [0.62, 0.34, -0.26], [0.33, 0.28, -0.64], [-0.08, 0.29, -0.72], [-0.36, 0.34, -0.58]),
  handL: path([0.3, 0.37, -0.2], [0.1, 0.32, -0.5], [-0.28, 0.29, -0.6], [-0.62, 0.31, -0.36], [-0.7, 0.35, 0.04]),
  bladeR: path([0.24, 0.3, 0.92], [0.96, 0.04, 0.26], [0.4, 0, -0.92], [-0.7, -0.02, -0.7], [-0.93, 0.05, 0.3]),
  bladeL: path([0.8, 0.34, 0.5], [0.95, 0.06, -0.3], [0.1, 0, -1], [-0.8, -0.02, -0.6], [-0.66, 0.08, 0.74]),
};
function cut(q, e, y, pitch, lean) {
  const chest = clamp01(e * 1.25), hand = (v) => V(v.x / 0.88, v.y + B.pelvis + y + 0.08, v.z / 0.9); // the body leads and the arms follow
  q.y = y; q.pitch = pitch; q.twist = lerp(-1.32, 0.9, chest); q.hips = 0.35; q.look = lerp(0.12, -0.05, e); q.roll = lerp(lean, -lean, chest);
  for (const s of ['L', 'R']) { q['hand' + s].copy(hand(CUT['hand' + s](e))); q['blade' + s].copy(CUT['blade' + s](e)); q['elbow' + s].set(0, 0, 0); }
  q.flat = 1;
}
const copy = (q) => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, v.clone ? v.clone() : v]));
// The same pose from the other side.
function flip(q) {
  for (const n of ['twist', 'roll', 'look']) q[n] = -q[n];
  for (const n of ['hand', 'blade', 'foot', 'elbow']) { const l = q[n + 'L'].clone(), r = q[n + 'R']; q[n + 'L'].set(-r.x, r.y, r.z); q[n + 'R'].set(-l.x, l.y, l.z); }
  return q;
}

export class PlayerArt {
  constructor(scene) {
    shared = shared || build(); this.scene = scene; this.pose = rest(); this.phase = 0; this.windup = 0; this.ready = false; this.swing = -1; this.turn = 1;
    this.body = new Body(shared.geometry, poly({ rim: 0.5 }), PLAYER_PARTS, shared.bind); this.group = this.body.group; scene.add(this.group);
    const c = shared.bind; this.blades = [sword(), sword()]; this.group.add(...this.blades);
    this.boxes = [-1, 1].map((k) => { const g = new THREE.Group(); g.add(caseAndBottle()); g.rotation.order = 'YXZ'; g.rotation.y = k * 0.16; return this.body.attach('pelvis', g, c.pelvis.clone().add(V(k * 0.195, -0.02, 0.02))); });
    // The cable drum at the small of the back, with its winch beside it and a rod to each box.
    const drum = solid((s, w) => {
      const disc = (x, y, z, r) => ({ w, pts: ngon(8, r, r, x, y, 0.5).map(([a, b]) => V(a, b, z)) });
      s.loft([disc(0.035, 0, -0.02, 0.066), disc(0.035, 0, 0.035, 0.066), disc(0.035, 0, 0.05, 0.05)], (i, k) => (i ? C.steel : C.steelDark)); s.loft([disc(0.035, 0, 0.045, 0.02), disc(0.035, 0, 0.062, 0.016)], () => C.iron);
      s.loft([disc(-0.07, -0.004, -0.02, 0.04), disc(-0.07, -0.004, 0.03, 0.036)], (i, k) => C.steelDark);
      for (const k of [-1, 1]) s.loft([0.05, 0.19].map((x) => ({ w, pts: ngon(4, 0.011).map(([a, b]) => V(k * x, a - 0.012, b)) })), () => C.iron);
    });
    this.body.attach('pelvis', drum, c.pelvis.clone().add(V(0, 0.05, 0.105)));
    this.tips = [V(), V()]; this.hands = [V(), V()];
  }

  update(p, alpha, dt) {
    const pos = p.prevPos.clone().lerp(p.pos, alpha), rot = p.prevRot.clone().slerp(p.rot, alpha);
    this.group.position.copy(pos); this.group.quaternion.copy(rot);
    const q = rest(), t = p.time, run = clamp01(p.runSpeed / 10); let rate = 14, fast = 14, feet = 10;
    const cycle = (k, amp, lift) => { const a = this.phase + (k > 0 ? Math.PI : 0); return V(k * 0.09, -1 + Math.max(0, Math.cos(a)) * lift, -Math.sin(a) * amp); };
    const arms = (hand, blade) => { q.handL.set(-hand[0], hand[1], hand[2]); q.handR.set(...hand); q.bladeL.set(-blade[0], blade[1], blade[2]); q.bladeR.set(...blade); };
    if (p.grabbed) {
      q.twist = 0; q.footL.set(-0.1, -0.9, 0.12 * Math.sin(t * 14)); q.footR.set(0.1, -0.9, -0.12 * Math.sin(t * 14)); arms([0.46, 0.4, -0.06], [0.42, 0.88, -0.2]); q.head = 0.3 * Math.sin(t * 9);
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
          const idle = rest(); q.footL.copy(idle.footL).lerp(cycle(-1, 0.5, 0.44), Math.min(1, run * 3)); q.footR.copy(idle.footR).lerp(cycle(1, 0.5, 0.44), Math.min(1, run * 3)); q.y = -0.03 + Math.abs(w) * 0.06 * run - 0.05 * run; q.pitch = 0.05 + 0.4 * run; q.twist = lerp(0.16, w * 0.24, run * 3); q.head = -0.12 * run;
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
    const held = p.heldSlash && !p.primed && !p.attacking && !p.grabbed; if (this.ready && !held && !p.primed && !p.attacking && !p.grabbed) this.swing = -dt; this.ready = held; if (this.swing > -1 && ((this.swing += dt) > SLASH.releaseTime || p.primed || p.attacking || held)) this.swing = -1;
    const cutting = p.attacking || this.swing >= 0, since = p.attacking ? p.slash : this.swing; this.cutting = cutting && since < 0.17;
    if (p.primed || cutting || held) {
      const legs = [q.footL.clone(), q.footR.clone()], bob = q.y, still = p.grounded && run <= 0.02, side = p.slashSide < 0 ? -1 : 1, before = this.turn;
      // Winds up on the target's side. If the side changes while holding, the arms sweep round the front, along the first half of a cut and back up the mirrored one.
      if (!this.windup) this.turn = side; else if (!cutting) this.turn += clamp(side - this.turn, -dt * 8, dt * 8); this.windup += dt;
      const u = (1 - this.turn) / 2, across = 0.5 - 0.5 * Math.cos(u * Math.PI), round = Math.min(across, 1 - across), swung = cutting ? 1 - (1 - clamp01((since + dt * alpha * 0.5) / 0.15)) ** 2.2 : 0, e = cutting ? lerp(round, 1, swung) : round;
      cut(q, e, p.grounded ? (still ? lerp(-0.12, -0.2, e) : bob - 0.05) : 0, p.grounded ? lerp(0.34, 0.42, e) : lerp(0.36, 0.5, e), 0.12);
      q.head = lerp(0.16, -0.1, e); q.toe = p.grounded ? 0 : 0.9;
      if (still) { q.footL.set(-0.26, -1, lerp(-0.2, -0.36, e)); q.footR.set(0.26, -1, lerp(0.3, 0.26, e)); } // steps into it
      else { q.footL.set(-0.14, lerp(-0.62, -0.78, e), lerp(-0.34, 0.05, e)); q.footR.set(0.16, lerp(-0.78, -0.66, e), lerp(0.42, 0.2, e)); }
      if (cutting) { // the hands are done early, then the weight keeps going: hips catch up, chest sinks past them, legs swing round last
        const after = clamp01((since - 0.1) / 0.16), carry = after * after * (3 - 2 * after); q.hips = lerp(0.35, 0.62, carry); q.twist += 0.12 * carry; q.pitch += 0.08 * carry; for (const n of ['bladeL', 'bladeR']) q[n].applyAxisAngle(V(0, 1, 0), 0.3 * carry); if (!p.grounded) { q.footL.z += 0.25 * carry; q.footR.z -= 0.3 * carry; }
      } else { const breath = Math.sin(this.windup * 7.5) * clamp01(this.windup * 2 - 0.4); q.twist -= 0.06 * breath; q.pitch -= 0.03 * breath; q.handL.y += 0.014 * breath; q.handR.y += 0.02 * breath; if (!p.grounded) { q.footL.add(V(0, 0.03, 0.05).multiplyScalar(breath)); q.footR.add(V(0, -0.02, -0.06).multiplyScalar(breath)); } } // held tight, never frozen
      const far = cutting ? +(u > 0.5) : clamp01((across - 0.35) / 0.3); if (far) { const other = flip(copy(q)); for (const n in q) { if (q[n].lerp) q[n].lerp(other[n], far); else q[n] = lerp(q[n], other[n], far); } }
      if (p.grounded && !still) { q.footL.copy(legs[0]); q.footR.copy(legs[1]); }
      if (cutting) { fast = 90; rate = 60; feet = 16; } else { fast = this.turn === before ? 20 : 45; rate = this.turn === before ? 16 : 30; }
    } else this.windup = 0;
    if (p.evade) { q.pitch = 0.4; q.twist = p.evade.t * 6.28; q.hips = 1; for (const n of ['handL', 'handR', 'bladeL', 'bladeR', 'footL', 'footR']) q[n].applyAxisAngle(V(0, 1, 0), q.twist); }
    if (cutting) this.settle = 0.4; else if (this.settle > 0 && !p.primed && !held && !p.grabbed) { this.settle -= dt; const s = 1 - this.settle / 0.4; rate = Math.min(rate, lerp(4, rate, s)); fast = Math.min(fast, lerp(4, fast, s)); feet = Math.min(feet, lerp(6, feet, s)); } // eases back out of the follow-through
    const o = this.pose, k = (r) => 1 - Math.exp(-r * dt);
    for (const n of ['y', 'pitch', 'twist', 'roll', 'head', 'look', 'hips', 'toe', 'flat']) o[n] = lerp(o[n], q[n], k(rate));
    if (p.evade) { o.twist = q.twist; for (const n of ['handL', 'handR', 'bladeL', 'bladeR', 'footL', 'footR']) o[n].copy(q[n]); }
    for (const n of ['footL', 'footR']) o[n].lerp(q[n], k(feet));
    for (const n of ['handL', 'handR', 'bladeL', 'bladeR', 'elbowL', 'elbowR']) o[n].lerp(q[n], k(fast));
    const j = this.joints = joints(o); this.body.pose(j, { pelvis: o.twist * o.hips, chest: o.twist, head: o.look });
    this.blades.forEach((g, i) => {
      const s = i ? 'R' : 'L', w = j['wrist' + s], d = dir(o['blade' + s]); g.position.copy(w).addScaledVector(dir(w.clone().sub(j['elbow' + s])), 0.05);
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), d, V(0, 1, 0).lerp(V(0, 1, 0).cross(d).normalize(), o.flat).add(V(0.001, 0.002, 0.003)))); this.tips[i].copy(g.position).addScaledVector(d, 0.98).applyQuaternion(rot).add(pos); this.hands[i].copy(g.position).addScaledVector(d, 0.35).applyQuaternion(rot).add(pos);
    });
    this.world = (v) => v.clone().applyQuaternion(rot).add(pos);
    this.reelPoint = [-1, 1].map((s) => this.world(j.pelvis.clone().add(V(s * 0.16, 0.05, 0.08)))); this.gasPoint = this.world(j.pelvis.clone().add(V(0, 0.0, 0.42)));
    const tilt = p.grounded ? 0.72 : p.primed ? 0.62 : 0.3 + 0.3 * clamp01(p.speed / 30); for (const b of this.boxes) b.rotation.x = lerp(b.rotation.x, tilt, k(8));
  }
  setVisible(v) { this.group.visible = v; }
}
