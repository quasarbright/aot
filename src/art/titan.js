// What a titan looks like: a person built wrong. Heads too big, limbs too long, and a face that never
// changes. The rules only know the joints, so this file can change freely.
import { THREE, V, clamp01, lerp, rng } from '../math.js';
import { PARTS, restPose, solvePose } from '../titan.js';
import { Skin, Body, mirror, around } from './body.js';
import { poly } from './look.js';

const bindPose = () => ({ ...restPose(), pitch: 0, handL: V(-4.9, 8.3, 0), handR: V(4.9, 8.3, 0), footL: V(-1.3, 0, 0), footR: V(1.3, 0, 0), curl: 0 });
// Half outlines go [front middle, front side, side, back side, back middle] as [x, z], by height above the
// hips for bodies and above the neck for heads.
const NECK = [[4.72, [[0, -0.42], [0.3, -0.4], [0.5, 0.05], [0.34, 0.52], [0, 0.6]]], [5.3, [[0, -0.42], [0.3, -0.4], [0.48, 0.05], [0.32, 0.5], [0, 0.56]]]];
export const LOOKS = [
  { // The starved one: all ribs and reach, with a grin that goes too far round.
    name: 'Starved', skin: 0xdcb196, raw: 0xa65a55, hair: 0x2c2230, limb: 0.8, joint: 1.32, hand: 1.3, head: 1.42, grin: 1.16, curl: 0.62, eye: 0.17, iris: 0.42, style: 'lank', ribs: true,
    torso: [[-1.0, [[0, -0.3], [0.4, -0.34], [0.6, 0], [0.35, 0.45], [0, 0.35]]], [-0.3, [[0, -0.6], [0.7, -0.56], [1.22, 0.05], [0.75, 0.85], [0, 0.58]]], [0.55, [[0, -0.7], [0.46, -0.62], [0.84, 0], [0.5, 0.58], [0, 0.42]]], [1.35, [[0, -0.34], [0.38, -0.36], [0.62, 0.05], [0.42, 0.54], [0, 0.44]]], [2.0, [[0, -0.5], [0.72, -0.92], [1.18, 0], [0.7, 0.84], [0, 0.62]]], [3.0, [[0, -0.98], [0.8, -1.08], [1.42, 0], [0.92, 1.08], [0, 0.82]]], [3.8, [[0, -0.72], [0.85, -0.7], [1.6, 0.05], [0.95, 1.08], [0, 0.95]]], [4.28, [[0, -0.4], [0.5, -0.42], [0.92, 0.12], [0.62, 0.84], [0, 0.82]]]],
    face: [[-0.14, [[0, -0.5], [0.24, -0.44], [0.4, 0], [0.26, 0.42], [0, 0.46]]], [0, [[0, -1.0], [0.2, -0.94], [0.42, -0.1], [0.32, 0.44], [0, 0.5]]], [0.34, [[0, -1.02], [0.36, -0.9], [0.62, -0.1], [0.46, 0.56], [0, 0.66]]], [0.66, [[0, -0.98], [0.44, -0.9], [0.7, -0.1], [0.52, 0.68], [0, 0.82]]], [0.95, [[0, -0.92], [0.34, -0.76], [0.64, -0.1], [0.55, 0.74], [0, 0.9]]], [1.2, [[0, -1.06], [0.46, -0.94], [0.7, -0.08], [0.56, 0.74], [0, 0.92]]], [1.6, [[0, -0.86], [0.4, -0.74], [0.6, -0.05], [0.48, 0.62], [0, 0.78]]], [1.88, [[0, -0.4], [0.2, -0.34], [0.3, 0], [0.22, 0.34], [0, 0.42]]]],
  },
  { // The heavy one: a drum of a belly, small features lost in a wide soft face.
    name: 'Heavy', skin: 0xe9bfa2, raw: 0xb86a5e, hair: 0xa8682f, limb: 1.34, joint: 0.92, hand: 1.12, head: 1.45, grin: 0.8, curl: 0.85, eye: 0.13, iris: 0.62, style: 'fringe',
    torso: [[-1.0, [[0, -0.5], [0.5, -0.5], [0.8, 0], [0.5, 0.6], [0, 0.45]]], [-0.35, [[0, -1.7], [1.05, -1.4], [1.8, 0.05], [1.1, 1.15], [0, 0.85]]], [0.6, [[0, -2.5], [1.3, -2.0], [2.12, 0], [1.2, 1.0], [0, 0.72]]], [1.5, [[0, -2.2], [1.2, -1.8], [1.94, 0], [1.12, 0.96], [0, 0.72]]], [2.3, [[0, -1.12], [0.95, -1.18], [1.52, 0], [0.98, 0.96], [0, 0.72]]], [3.05, [[0, -1.02], [0.85, -1.3], [1.6, 0], [1.02, 1.08], [0, 0.84]]], [3.8, [[0, -0.74], [0.9, -0.76], [1.64, 0.05], [1.0, 1.04], [0, 0.94]]], [4.28, [[0, -0.46], [0.56, -0.46], [1.02, 0.12], [0.68, 0.84], [0, 0.82]]]],
    face: [[-0.2, [[0, -0.66], [0.34, -0.58], [0.52, 0], [0.32, 0.44], [0, 0.48]]], [0, [[0, -0.98], [0.4, -0.88], [0.72, -0.1], [0.44, 0.48], [0, 0.54]]], [0.34, [[0, -1.02], [0.5, -0.9], [0.92, -0.12], [0.6, 0.58], [0, 0.68]]], [0.66, [[0, -1.0], [0.52, -0.92], [0.9, -0.1], [0.62, 0.68], [0, 0.82]]], [0.92, [[0, -0.94], [0.38, -0.8], [0.78, -0.08], [0.6, 0.74], [0, 0.88]]], [1.14, [[0, -1.0], [0.46, -0.88], [0.76, -0.05], [0.58, 0.74], [0, 0.9]]], [1.5, [[0, -0.8], [0.4, -0.7], [0.62, 0], [0.48, 0.62], [0, 0.76]]], [1.74, [[0, -0.36], [0.2, -0.3], [0.3, 0], [0.22, 0.34], [0, 0.4]]]],
  },
  { // The brute: shoulders, brow and jaw, with raw muscle showing where the skin stops.
    name: 'Brute', skin: 0xc47e62, raw: 0x8a3038, hair: 0x4a2028, limb: 1.22, joint: 1.02, hand: 1.32, head: 1.26, grin: 0.98, curl: 0.1, eye: 0.12, iris: 0.5, style: 'mane', bare: true,
    torso: [[-1.0, [[0, -0.36], [0.44, -0.4], [0.66, 0], [0.4, 0.5], [0, 0.38]]], [-0.3, [[0, -0.7], [0.72, -0.66], [1.3, 0.05], [0.82, 0.95], [0, 0.64]]], [0.6, [[0, -0.72], [0.62, -0.74], [1.12, 0], [0.64, 0.72], [0, 0.5]]], [1.4, [[0, -0.74], [0.66, -0.78], [1.14, 0], [0.68, 0.72], [0, 0.5]]], [2.2, [[0, -0.86], [0.8, -0.98], [1.48, 0], [0.88, 0.94], [0, 0.66]]], [2.95, [[0, -1.0], [0.92, -1.34], [1.78, 0], [1.1, 1.2], [0, 0.88]]], [3.72, [[0, -0.86], [0.98, -0.98], [1.86, 0.05], [1.12, 1.18], [0, 1.0]]], [4.28, [[0, -0.46], [0.6, -0.5], [1.12, 0.12], [0.72, 0.88], [0, 0.84]]]],
    face: [[-0.14, [[0, -0.6], [0.34, -0.52], [0.52, 0], [0.32, 0.44], [0, 0.48]]], [0, [[0, -1.08], [0.46, -0.98], [0.66, -0.12], [0.42, 0.46], [0, 0.52]]], [0.36, [[0, -1.08], [0.52, -0.96], [0.8, -0.12], [0.54, 0.56], [0, 0.66]]], [0.66, [[0, -1.0], [0.46, -0.9], [0.74, -0.1], [0.56, 0.68], [0, 0.82]]], [0.88, [[0, -0.88], [0.34, -0.72], [0.68, -0.08], [0.56, 0.74], [0, 0.88]]], [1.08, [[0, -1.18], [0.5, -1.04], [0.76, -0.06], [0.58, 0.74], [0, 0.9]]], [1.42, [[0, -0.84], [0.42, -0.74], [0.62, 0], [0.48, 0.62], [0, 0.76]]], [1.66, [[0, -0.38], [0.2, -0.32], [0.3, 0], [0.22, 0.34], [0, 0.4]]]],
  },
];
const HEX = [[0.5, 0.87], [1, 0], [0.5, -0.87], [-0.5, -0.87], [-1, 0], [-0.5, 0.87]];
const oval = (s, f, ds = 0, df = 0, back = f) => HEX.map(([a, b]) => [a * s + ds, b * 1.1 * (b > 0 ? f : back) + df]);
const MOUTH = 0.34; // height of the mouth on the face

const cache = [];
function build(look) {
  const j = solvePose(bindPose()), skin = new Skin(PARTS.map((q) => q[0])), rand = rng(look.hair), base = new THREE.Color(look.skin), raw = new THREE.Color(look.raw), hair = new THREE.Color(look.hair), BIG = look.head;
  // Skin runs from pale on the body to raw and red at the joints, hands and feet.
  const ruddy = (k, l = 1) => base.clone().lerp(raw, k * 0.62).multiplyScalar(l * (0.95 + rand() * 0.1)), tone = (l) => ruddy(0, l);
  const even = (f) => { const memo = {}; return (i, k) => { const m = Math.min(k, 7 - k), key = i + ':' + m; return memo[key] || (memo[key] = f(i, m)); }; }; // both halves match
  const P = (x, y, z) => j.pelvis.clone().add(V(x, y, z)), chest = { chest: 1 };

  const spine = (y) => (y < 0.4 ? { pelvis: 1 } : y < 1.6 ? { pelvis: 0.5, chest: 0.5 } : y < 4.5 ? chest : y < 5 ? { chest: 0.4, neck: 0.6 } : { neck: 0.6, head: 0.4 });
  skin.loft([...look.torso, ...NECK].map(([y, half]) => mirror(half, y, spine(y), 1, j.pelvis)), even((i, m) => (look.bare && i > 4 && m === 2 ? raw.clone().multiplyScalar(0.95 + rand() * 0.15) : ruddy(i > 7 ? 0.3 : i === 6 ? 0.12 : 0, m === 3 ? 1.05 : 1))));
  const back = (y) => { const t = look.torso; let i = 1; while (i < t.length - 1 && t[i][0] < y) i++; const [y0, a] = t[i - 1], [y1, b] = t[i], u = clamp01((y - y0) / (y1 - y0)); return a.map((q, n) => q.map((v, m) => lerp(v, b[n][m], u))); };
  for (let y = 0.9; y < 3.9; y += 0.62) { const z = back(y)[4][1]; skin.spike([P(-0.16, y, z - 0.03), P(0, y + 0.24, z), P(0.16, y, z - 0.03), P(0, y - 0.24, z)], P(0, y - 0.02, z + 0.17), spine(y), ruddy(0.3)); } // knuckles of the spine
  for (const k of [-1, 1]) {
    const at = (x, y, z) => P(x * k, y, z), s = back(3.1)[3][1];
    skin.spike([at(0.28, 3.62, s - 0.02), at(1.12, 3.5, s - 0.16), at(0.92, 2.45, s - 0.12), at(0.4, 2.6, s - 0.04)], at(0.74, 3.05, s + 0.26), chest, ruddy(0.12, 1.04)); // shoulder blades
    if (look.limb < 1) skin.spike([at(0.1, 4.12, -0.58), at(0.14, 3.94, -0.72), at(1.35, 3.92, -0.36), at(1.3, 4.1, -0.22)], at(0.6, 4.02, -0.86), chest, tone(1.06)); // collarbones
    if (look.ribs) for (let i = 0; i < 4; i++) { const y = 2.95 - i * 0.36, f = back(y); skin.spike([at(0.16, y - 0.06, f[0][1] + 0.1), at(0.2, y + 0.09, f[0][1] + 0.06), at(f[2][0] * 0.94, y + 0.3, -0.2), at(f[2][0] * 0.94, y + 0.12, -0.2)], at(f[1][0], y + 0.12, f[1][1] - 0.13), chest, tone(1.04)); }
    else { const f = back(3); skin.spike([at(0.08, 3.55, f[0][1] + 0.16), at(1.3, 3.5, f[1][1] + 0.5), at(1.2, 2.6, f[1][1] + 0.5), at(0.12, 2.5, f[0][1] + 0.16)], at(0.74, look.bare ? 2.86 : 2.7, f[1][1] - 0.16), chest, tone(1.03)); }
  }

  // Head. The eye row is set back under the brow, so the face is mostly shadow and stare.
  const N = j.neck, h = (x, y, z) => N.clone().add(V(x, y, z).multiplyScalar(BIG)), W = { head: 1 }, deep = h(0, 0.8, 0.2), dark = new THREE.Color(0x34141f), white = new THREE.Color(0xf7ead2);
  skin.loft(look.face.map(([y, half]) => mirror(half, y * BIG, y < 0 ? { neck: 0.5, head: 0.5 } : W, BIG, N)), even((i, m) => (m === 0 && (i === 3 || i === 4) ? ruddy(0.75, 0.72) : i === 2 && m === 1 ? ruddy(0.55) : ruddy(i < 2 ? 0.2 : 0.06))));
  const rows = look.face, eyeY = (rows[3][0] + rows[5][0]) / 2 - 0.01, eyeZ = rows[4][1][0][1], browY = rows[5][0], browZ = rows[5][1][0][1];
  skin.spike([h(-0.1, eyeY + 0.08, eyeZ - 0.02), h(0.1, eyeY + 0.08, eyeZ - 0.02), h(0.23, 0.56, -0.94), h(-0.23, 0.56, -0.94)], h(0, 0.6, -1.4), W, ruddy(0.42)); // nose
  for (const k of [-1, 1]) {
    // A wet, slightly bulging eye under a heavy lid, with a small iris that never quite looks at anything.
    const e = (x, y, z) => h(x * k, y, z), r = look.eye, eye = (x, y, z) => e(0.29 + x * r * 1.35, eyeY - 0.01 + y * r, z + Math.max(0, x) * 0.11), oct = (q, z, cx = 0) => Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) / 8 * 6.283; return eye(cx + Math.cos(a) * q, Math.sin(a) * q, z); });
    skin.loft([{ w: W, pts: oct(1.18, -0.76) }, { w: W, pts: oct(1.14, -0.865) }], () => ruddy(1, 0.55)); skin.loft([{ w: W, pts: oct(1, -0.84) }, { w: W, pts: oct(0.82, -0.9) }], () => white);
    skin.patch(oct(look.iris, -0.908, k * (look.iris < 0.45 ? 0.16 : 0.05)), W, dark, deep);
    skin.loft([[-1.32, 0.45, -0.86], [-0.6, 0.62, -0.95], [0.6, 0.62, -0.95], [1.32, 0.3, -0.86]].map(([x, y, z]) => ({ w: W, pts: [eye(x, y, z), eye(x, y + 0.75, z + 0.03), eye(x, y + 0.75, z + 0.2), eye(x, y, z + 0.2)] })), () => ruddy(0.5, 0.86)); // upper lid
    skin.loft([[-1.1, -0.72, -0.86], [0, -1.05, -0.92], [1.2, -0.62, -0.86]].map(([x, y, z]) => ({ w: W, pts: [eye(x, y, z), eye(x, y - 0.4, z + 0.03), eye(x, y - 0.4, z + 0.2), eye(x, y, z + 0.2)] })), () => ruddy(0.65, 0.8)); // the bag under it
    skin.spike([e(0.05, browY - 0.07, browZ + 0.02), e(0.08, browY + 0.07, browZ + 0.05), e(0.62, browY + (look.bare ? 0.1 : 0.16), browZ + 0.4), e(0.6, browY - (look.bare ? 0.02 : -0.03), browZ + 0.36)], e(0.32, browY + 0.02, browZ - 0.06), W, look.bare ? hair : ruddy(0.35)); // brow
    skin.spike([e(0.68, 1.05, 0), e(0.66, 1.0, 0.24), e(0.62, 0.48, 0.12), e(0.64, 0.56, -0.08)], e(0.98, 0.94, 0.26), W, ruddy(0.8)); // ear
  }
  hairdo(skin, h, hair, look, rand);

  // Arms, hands, legs and feet: thin where bones show, knobbly at the joints.
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? -1 : 1, J = (n) => j[n + s], f = look.limb, g = look.joint, limb = (a, b, t, pts, w) => around(a.clone().lerp(b, t), b.clone().sub(a).normalize(), k, pts, w);
    const O = (x, y, dx = 0, dy = 0, back_ = y) => oval(x * f, y * f, dx * f, dy * f, back_ * f), K = (x, y, dx = 0, dy = 0, back_ = y) => oval(x * f * g, y * f * g, dx * f, dy * f, back_ * f * g);
    const U = 'upperArm' + s, F = 'foreArm' + s, H = 'hand' + s, T = 'thigh' + s, S = 'shin' + s, X = 'foot' + s, sh = J('shoulder'), el = J('elbow'), wr = J('wrist');
    skin.loft([
      limb(sh, el, -0.2, O(0.3, 0.42, -0.12), { chest: 0.8, [U]: 0.2 }), limb(sh, el, -0.02, O(0.58, 0.66), { chest: 0.4, [U]: 0.6 }), limb(sh, el, 0.26, O(0.54, 0.6, 0.05), { [U]: 1 }), limb(sh, el, 0.68, O(0.36, 0.42), { [U]: 1 }),
      limb(sh, el, 0.97, K(0.4, 0.38), { [U]: 0.5, [F]: 0.5 }), limb(el, wr, 0.28, O(0.46, 0.44, 0.03), { [F]: 1 }), limb(el, wr, 0.68, O(0.32, 0.31), { [F]: 1 }), limb(el, wr, 0.96, K(0.25, 0.3), { [F]: 0.6, [H]: 0.4 }),
    ], (i, m) => (look.bare && i < 2 && (m === 0 || m === 5 || m === 4) ? raw.clone().multiplyScalar(0.95 + rand() * 0.2) : ruddy([0.05, 0.05, 0.1, 0.5, 0.45, 0.4, 0.65][i])));
    // The hand: a wedge of a palm, four bent fingers and a thumb.
    const d = j['fingers' + s].clone().sub(wr).normalize(), out = d.clone().cross(V(0, 0, -1)).normalize(); if (out.x * k < 0) out.negate();
    const at = (a, o, fw) => wr.clone().addScaledVector(d, a * look.hand).addScaledVector(out, o * look.hand).add(V(0, 0, -fw * look.hand)), wh = { [H]: 1 }, box = (a, o, fw, x, y) => [[-x, y], [x, y], [x, -y], [-x, -y]].map(([p, q]) => at(a, o + p, fw + q));
    skin.loft([[0, 0, 0, 0.18, 0.25], [0.3, 0.02, 0, 0.2, 0.42], [0.82, 0, 0, 0.16, 0.48]].map((r) => ({ pts: box(...r), w: wh })), (i, n) => (n === 3 ? raw : ruddy(0.75)));
    for (let i = 0; i < 4; i++) { const fw = 0.36 - i * 0.24, len = [0.82, 0.95, 0.9, 0.7][i]; skin.loft([[0.76, 0, fw, 0.12, 0.105], [0.76 + len * 0.5, 0.02, fw * 1.12, 0.105, 0.1], [0.76 + len, -0.14, fw * 1.18, 0.07, 0.075]].map((r) => ({ pts: box(...r), w: wh })), () => ruddy(0.85)); }
    skin.loft([[0.12, -0.03, 0.34, 0.13, 0.13], [0.5, -0.1, 0.66, 0.12, 0.11], [0.86, -0.17, 0.76, 0.07, 0.07]].map((r) => ({ pts: box(...r), w: wh })), () => ruddy(0.85));

    const hip = J('hip'), kn = J('knee'), an = J('ankle');
    skin.loft([
      limb(hip, kn, -0.12, O(0.3, 0.46, 0, 0, 0.6), { pelvis: 0.8, [T]: 0.2 }), limb(hip, kn, 0.06, O(0.64, 0.74, -0.03, 0, 0.9), { pelvis: 0.35, [T]: 0.65 }), limb(hip, kn, 0.34, O(0.66, 0.78, -0.02, 0.02, 0.74), { [T]: 1 }), limb(hip, kn, 0.78, O(0.44, 0.5, 0, 0.02, 0.46), { [T]: 1 }),
      limb(hip, kn, 0.98, K(0.46, 0.58, 0, 0.05, 0.42), { [T]: 0.5, [S]: 0.5 }), limb(kn, an, 0.14, O(0.42, 0.42, 0, 0, 0.46), { [S]: 1 }), limb(kn, an, 0.32, O(0.48, 0.38, 0, -0.03, 0.7), { [S]: 1 }), limb(kn, an, 0.78, O(0.28, 0.29, 0, 0, 0.36), { [S]: 1 }), limb(kn, an, 1.0, K(0.31, 0.34, 0, 0, 0.36), { [S]: 0.5, [X]: 0.5 }),
    ], (i) => ruddy([0.02, 0.02, 0.05, 0.4, 0.7, 0.3, 0.25, 0.5][i]));
    const foot = (z, w, top, lean) => [[-w, -0.53], [-w * 0.8, top * 0.6 - 0.53], [0.05, top - 0.53], [w * 0.9, top * 0.4 - 0.53], [w, -0.53]].map(([x, y]) => an.clone().add(V((x + lean) * k * 1.1, y, z))), wf = { [X]: 1 };
    skin.loft([[0.62, 0.24, 0.4, 0], [0.36, 0.36, 0.72, 0], [-0.2, 0.38, 0.84, 0], [-0.95, 0.5, 0.48, 0.05], [-1.35, 0.54, 0.3, 0.08]].map((r) => ({ pts: foot(...r), w: wf })), () => ruddy(0.6));
    for (let i = 0; i < 4; i++) { const x = [-0.34, -0.04, 0.22, 0.45][i] + 0.06, w = [0.2, 0.13, 0.12, 0.1][i], len = [0.55, 0.5, 0.42, 0.32][i], toe = (z, q, y) => [[-q, -0.53], [-q, y - 0.53], [q, y - 0.53], [q, -0.53]].map(([a, b]) => an.clone().add(V((a + x) * k * 1.1, b, z))); skin.loft([{ pts: toe(-1.28, w, 0.26), w: wf }, { pts: toe(-1.35 - len, w * 0.8, 0.16), w: wf }], () => ruddy(0.85)); }
  }
  return { geometry: skin.geometry(), bind: j, white, dark, raw, BIG };
}

// Hair in thick wedges, always cut high enough to leave the nape bare.
function hairdo(skin, h, color, look, rand) {
  const w = { head: 1 }, pick = () => color.clone().multiplyScalar(0.85 + rand() * 0.45), top = look.face[look.face.length - 1][0], mid = look.face[look.face.length - 2], M = mid[1];
  const cap = (ys, grow) => skin.loft(ys.map(([y, r], n) => ({ w, pts: Array.from({ length: 10 }, (_, i) => { const a = (i + 0.5) / 10 * 6.283, c = Math.cos(a), lift = (c > 0.5 ? grow : c > 0 ? grow * 0.5 : 0) * [1, 0.35, 0, 0][n]; return h(Math.sin(a) * M[2][0] * 1.16 * r, y + lift, -c * (c > 0 ? -M[0][1] : M[4][1]) * 1.12 * r + 0.03); }) })), pick);
  if (look.style === 'lank') { // long wet curtains down both sides of the face, parted in the middle
    cap([[1.02, 1.05], [1.5, 1.08], [1.84, 0.7], [1.97, 0.2]], 0.45);
    for (const k of [-1, 1]) for (const [x, y, z, len, wd, ax, az] of [[0.34, 1.78, -0.62, 1.25, 0.2, 0.34, -0.24], [0.56, 1.62, -0.42, 1.5, 0.22, 0.16, -0.06], [0.68, 1.45, -0.05, 1.45, 0.24, 0.08, 0.04], [0.62, 1.4, 0.38, 1.1, 0.24, 0.1, 0.12]]) skin.lock(h(x * k, y, z), len * look.head * (0.9 + rand() * 0.25), wd * look.head, 0.14, V(ax * k, -1, az), w, pick);
    for (let i = 0; i < 3; i++) skin.lock(h((i - 1) * 0.34, 1.45, 0.62), 0.95, 0.3, 0.16, V((i - 1) * 0.1, -1, 0.16), w, pick);
  } else if (look.style === 'fringe') { // a thin bowl, cut straight, with a few strands that won't lie down
    cap([[0.98, 1.06], [1.3, 1.16], [1.62, 0.92], [1.84, 0.3]], 0.34);
    for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 1.9; skin.lock(h(Math.sin(a) * 0.62, 1.55, -Math.cos(a) * 0.72), 0.52, 0.2, 0.12, V(Math.sin(a) * 0.35, -1, -Math.cos(a) * 0.45), w, pick); }
    for (const [x, z] of [[0.05, 0.1], [-0.15, 0.25]]) skin.lock(h(x, 1.74, z), 0.5, 0.1, 0.08, V(x * 3, 1, 0.5), w, pick);
  } else { // a stiff mane swept straight back off a heavy brow
    cap([[1.0, 1.05], [1.32, 1.12], [1.58, 0.86], [1.74, 0.3]], 0.36);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - (r % 2); i++) { const x = (i - (3 - (r % 2)) / 2) * 0.34; skin.lock(h(x, 1.5 + (r < 2 ? 0.16 : 0) - Math.abs(x) * 0.3, -0.5 + r * 0.48), 1.05 - r * 0.12, 0.25, 0.2, V(x * 0.9, 0.42 - r * 0.38, 1), w, pick); }
    for (const k of [-1, 1]) skin.lock(h(0.72 * k, 1.12, -0.12), 0.8, 0.2, 0.12, V(0.1 * k, -1, -0.12), w, pick); // sideburns
  }
}

// The weak spot: a glowing cut down the back of the neck, the only thing in the game in this color.
const GLOW = [0xff3b1f, 0xff7a2e, 0x8f1420].map((c) => new THREE.Color(c));
let wound = null;
function napeMark() {
  if (!wound) { // a lens of flesh with a bright, raised middle
    const s = new Skin(['a']), w = { a: 1 }, q = [V(0, 0.72, -0.06), V(0.34, 0.08, -0.13), V(0, -0.74, 0.08), V(-0.34, 0.08, -0.13)], n = q.map((v) => v.clone().multiplyScalar(0.7).add(V(0, 0.01, 0.07))), inn = V(0, 0, -2);
    q.forEach((a, i) => { const m = (i + 1) % 4; s.patch([a, q[m], n[m], n[i]], w, GLOW[2], inn); s.patch([n[i], n[m], V(0, 0.02, 0.14)], w, i % 2 ? GLOW[0] : GLOW[1], inn); }); wound = s.geometry();
  }
  return new THREE.Mesh(wound, new THREE.MeshBasicMaterial({ vertexColors: true }));
}

export class TitanArt {
  constructor(scene, id = 0) {
    const i = id % LOOKS.length, look = LOOKS[i], m = cache[i] || (cache[i] = build(look)), BIG = m.BIG;
    this.material = poly({ rim: 0.42 }); this.body = new Body(m.geometry, this.material, PARTS, m.bind); this.group = this.body.group; scene.add(this.group); this.scene = scene;
    this.mark = this.body.attach('chest', napeMark(), m.bind.nape.clone().add(V(0, 0, -0.06)));
    const at = (x, y, z) => m.bind.neck.clone().add(V(x, y, z).multiplyScalar(BIG)), W = 0.5 * look.grin * BIG;
    // A mouth full of square teeth, wrapped round the front of the face, that opens when it reaches for you.
    // Everything in the mouth is laid out by distance along the face, so teeth keep their size round the corner.
    const ring = look.face[2][1].map(([x, z]) => [x * BIG, z * BIG]), l1 = Math.hypot(ring[1][0], ring[1][1] - ring[0][1]), l2 = Math.hypot(ring[2][0] - ring[1][0], ring[2][1] - ring[1][1]), soft = 0.12;
    const spot = (d) => { const u = Math.abs(d), q = (v) => (v < l1 ? [lerp(0, ring[1][0], v / l1), lerp(ring[0][1], ring[1][1], v / l1)] : [lerp(ring[1][0], ring[2][0], (v - l1) / l2), lerp(ring[1][1], ring[2][1], (v - l1) / l2)]), [x0, z0] = q(Math.max(0, u - soft)), [x1, z1] = q(u + soft), [x, z] = u < soft ? q(u) : [(x0 + x1) / 2, (z0 + z1) / 2]; return { x: x * Math.sign(d), z: z - 0.05, turn: u < soft ? 0 : Math.atan2(z1 - z0, x1 - x0) * Math.sign(d) }; };
    const dark = new THREE.MeshBasicMaterial({ color: m.dark }), white = new THREE.MeshLambertMaterial({ color: m.white, flatShading: true, emissive: 0x4a3f3c }), lip = new THREE.MeshLambertMaterial({ color: m.raw, flatShading: true });
    this.mouth = this.body.attach('head', new THREE.Group(), at(0, MOUTH, 0));
    const rise = (d) => (d / BIG) ** 2 * look.curl * BIG, n = 10, strip = (hgt, out, mat) => {
      const pts = []; for (let i = 0; i < n; i++) { const e = [i, i + 1].map((q) => (q / n * 2 - 1) * W * 1.06), thin = (d) => hgt * (1 - (Math.abs(d) / W / 1.06) ** 3 * 0.75), q = [[e[0], -1], [e[0], 1], [e[1], 1], [e[1], -1]].map(([d, y]) => { const p = spot(d); return [p.x + Math.sin(p.turn) * out, y * thin(d) + rise(d), p.z - Math.cos(p.turn) * out]; }); for (const k of [0, 1, 2, 0, 2, 3]) pts.push(...q[k]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, mat);
    };
    this.hole = strip(1, 0, dark); this.mouth.add(this.hole);
    this.rows = [1, -1].map((s) => {
      const g = new THREE.Group(), c = 10, r = rng(i * 7 + s + 2);
      for (let t = 0; t < c; t++) { const d = ((t + 0.5) / c * 2 - 1) * W * 0.93, p = spot(d), small = 1 - (Math.abs(d) / W) ** 3 * 0.55, tooth = new THREE.Mesh(new THREE.BoxGeometry(W * 2 / c * 0.86, 0.15 * small * (0.9 + r() * 0.25), 0.07), white); tooth.position.set(p.x, rise(d), p.z - 0.01); tooth.rotation.y = -p.turn; tooth.rotation.z = (r() - 0.5) * 0.1; g.add(tooth); }
      this.mouth.add(g); return { g, s };
    });
    this.lips = [1, -1].map((s) => { const q = strip(0.05, 0.05, lip); this.mouth.add(q); return { q, s }; }); this.W = W;
  }
  update(t, alpha) {
    const j = {}; for (const k in t.local) j[k] = t.prevLocal[k].clone().lerp(t.local[k], alpha);
    this.group.position.lerpVectors(t.prevPos, t.pos, alpha);
    let dy = t.yaw - t.prevYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.group.rotation.y = t.prevYaw + dy * alpha;
    const p = t.pose; this.body.pose(j, { pelvis: p.twist * 0.4, chest: p.twist, neck: p.twist + p.headYaw * 0.4, head: p.twist + p.headYaw });
    // The upper teeth barely lift. The jaw does the opening.
    const up = lerp(0.085, 0.13, p.jaw), low = lerp(0.085, 0.46, p.jaw), off = (s) => (s > 0 ? up : -low); this.hole.scale.y = (up + low) / 2 + 0.09; this.hole.position.y = (up - low) / 2;
    for (const { g, s } of this.rows) g.position.y = off(s); for (const { q, s } of this.lips) q.position.y = off(s) + s * 0.1;
    if (t.dead) { // turns to ash, then sinks away
      const k = Math.min(1, t.deadFor / 5); this.material.color.setRGB(lerp(1, 0.4, k), lerp(1, 0.4, k), lerp(1, 0.5, k)); this.mark.material.color.setScalar(1 - 0.85 * k);
      const s = Math.max(0, (t.deadFor - 5.5) / 3.5); this.group.position.y -= s * s * 3.2;
    }
  }
  dispose() { this.scene.remove(this.group); this.material.dispose(); this.mark.material.dispose(); this.body.mesh.skeleton.dispose(); }
}
