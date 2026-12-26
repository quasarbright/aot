// A MOCK, not part of the game: three frost giants that read as big rough Norse men made of ice. ?giant=1, 2 or 3 picks one. Same joints, height and
// weak spots as the live giants, so every move and cut works as it is. The helmet is the one Viking thing on them, plus a hide round the hips on two.
import { THREE, V, dir, rng } from '../math.js';
import { Skin } from './body.js';

const pick = typeof location !== 'undefined' ? +new URLSearchParams(location.search).get('giant') : 0;
const C = (h) => new THREE.Color(h);
const ICE = C(0x5f97c4), DEEP = C(0x3f75a8), PALE = C(0x86b3d0), HELM = C(0xe2f1f7), BAND = C(0x3a658f), HIDE = C(0x4a4f6e), SNOW = C(0xf4f8fd), DARK = C(0x0d2140), TOOTH = C(0xe4eff5);
// w: half width, f: depth in front, b: depth behind. gut and pecs swell the front.
const KIND = [null,
  { name: 'Brawler', seed: 5, waist: [1.95, 1.75, 1.35], hip: [1.75, 1.2, 1.2], ribs: [2.15, 1.55, 1.45], chest: [2.5, 1.5, 1.45], arm: 0.8, wrist: 0.68, leg: 1.12, neck: 1.12, head: [0.98, 0.92, 1.5], hide: 2.5, helm: 'horns', nose: 1.2, jaw: 0.96, ice: [0x5f97c4, 0x4377a6, 0x86b3d0], hump: 0.15, rough: 0.055 },
  { name: 'Raider', seed: 9, waist: [1.45, 1.0, 1.0], hip: [1.5, 1.0, 1.0], ribs: [2.0, 1.3, 1.3], chest: [2.75, 1.5, 1.35], arm: 0.86, wrist: 0.66, leg: 1.02, neck: 1.05, head: [0.9, 0.9, 1.5], hide: 2.9, helm: 'nose', nose: 0.95, jaw: 0.9, ice: [0x4c7fa3, 0x355f86, 0x739fbb], hump: 0, rough: 0.05 },
  { name: 'Old Boulder', seed: 14, waist: [2.0, 1.35, 1.6], hip: [1.85, 1.15, 1.3], ribs: [2.45, 1.45, 1.85], chest: [3.0, 1.35, 2.2], arm: 1.05, wrist: 0.88, leg: 1.22, neck: 1.18, head: [1.05, 0.95, 1.45], hide: 0, helm: 'broken', nose: 1.45, jaw: 1.04, ice: [0x86aabd, 0x5f86a3, 0xa9c6d2], hump: 0.9, rough: 0.11 },
];
export const NORSE = KIND[pick] || null;
if (NORSE) [ICE, DEEP, PALE].forEach((c, i) => c.set(NORSE.ice[i]));
export const norseLook = (look) => ({ ...look, ...{ neck: NORSE.neck, head: NORSE.head, arm: NORSE.arm * 0.75, fist: NORSE.wrist * 1.15, leg: NORSE.leg * 0.8, seed: NORSE.seed } });

const ringer = (rand, rough) => { const j = () => 1 + (rand() - 0.5) * 2 * rough; return (half, y, w, o = V(), k = 1) => { const h = half.map(([x, z]) => [x * j() * k, z * j() * k]), pts = [...h, ...h.slice(1, -1).reverse().map(([x, z]) => [-x * j(), z * j()])]; return { w, pts: pts.map(([x, z]) => V(x, y + (rand() - 0.5) * rough * 1.4, z).add(o)) }; }; };
// Half an outline from the middle of the front to the middle of the back. `cut` sinks the middle of the front, for a crease between muscles.
const body = ([w, f, b], cut = 1, side = 0.8) => [[0, -f * cut], [w * 0.42, -f], [w * side, -f * 0.68], [w, -0.05], [w * 0.86, b * 0.68], [w * 0.4, b], [0, b * 0.94]];

export function norseGiant({ skin, j, look, spotColor, SPIN }) {
  const N0 = NORSE, rand = rng(N0.seed), ring = ringer(rand, N0.rough), P = (x, y, z) => j.pelvis.clone().add(V(x, y, z)), hips = { pelvis: 1 }, chest = { chest: 1 }, mix = (a) => ({ pelvis: 1 - a, chest: a }), o = j.pelvis;
  const mean = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // Trunk: hips, belly, ribs, chest and the slope of the shoulders, one skin. A groove runs down the middle of the chest.
  const T = [[-1.15, mean(N0.hip, [0.5, 0.5, 0.6], 0.55), 1, hips], [-0.3, N0.hip, 1, hips], [0.55, mean(N0.hip, N0.waist, 0.7), 1, mix(0.1)], [1.35, N0.waist, 0.98, mix(0.45)], [2.15, N0.ribs, 0.95, mix(0.85)], [2.55, mean(N0.ribs, N0.chest, 0.5).map((v, i) => (i === 1 ? v * 0.86 : v)), 0.92, chest], [2.95, N0.chest.map((v, i) => (i === 1 ? v * 1.2 : v)), 0.8, chest], [3.55, N0.chest, 0.86, chest], [4.0, N0.chest.map((v, i) => v * [0.84, 0.92, 0.88][i]), 0.95, chest], [4.28, [look.neck * 1.4, look.neck * 1.22, look.neck * 1.35 + N0.hump * 0.3], 1, chest]];
  skin.loft(T.map(([y, s, cut, w]) => ring(body(s, cut), y, w, o)), (i) => (i < 2 ? DEEP : ICE));
  // The neck: short, thick, bare all the way round, and the ice of it glows.
  const nw = { chest: 0.4, neck: 0.6 }, round = (y, r, w) => ({ w, pts: Array.from({ length: 8 }, (_, i) => { const q = (i + 0.5) / 8 * 6.283; return P(Math.cos(q) * look.neck * r, y, 0.08 + Math.sin(q) * look.neck * r); }) });
  skin.loft([round(4.12, 1.08, chest), round(4.34, 1.1, nw), round(4.62, 1.07, nw), round(4.92, 1.06, nw), round(5.2, 1.1, { neck: 1 })], (i) => spotColor('neckSpot', [0.5, 0.95, 1, 0.75][i]));

  // Head, built small round the neck joint and then scaled up like the live one. A man's face: brow, sockets, cheekbones, a real nose and an upper lip.
  const N = j.neck, [fw, fd] = look.head, W = { head: 1 }, from = skin.pos.length, h = (x, y, z) => N.clone().add(V(x * fw, y, z * fd)), face = ringer(rand, 0.012), F = (rows, col) => skin.loft(rows.map(([y, half]) => face(half.map(([x, z]) => [x * fw, z * fd]), y, W, N)), col);
  F([[0.36, [[0, -0.6], [0.4, -0.55], [0.62, -0.35], [0.72, 0], [0.66, 0.5], [0.35, 0.78], [0, 0.8]]], [0.42, [[0, -1.1], [0.36, -1.02], [0.68, -0.74], [0.8, 0], [0.8, 0.6], [0.4, 0.92], [0, 0.95]]], [0.56, [[0, -1.06], [0.42, -1.0], [0.84, -0.7], [0.94, 0], [0.86, 0.66], [0.42, 0.98], [0, 1.0]]], [0.7, [[0, -1.02], [0.5, -1.02], [0.98, -0.62], [0.98, 0], [0.88, 0.68], [0.42, 1.0], [0, 1.02]]], [0.82, [[0, -0.98], [0.3, -0.86], [0.88, -0.66], [0.98, 0], [0.9, 0.7], [0.42, 1.0], [0, 1.02]]], [1.06, [[0, -1.0], [0.3, -0.88], [0.88, -0.68], [0.98, 0], [0.9, 0.7], [0.42, 1.0], [0, 1.02]]], [1.2, [[0, -1.08], [0.36, -1.1], [0.9, -0.78], [1.0, 0], [0.92, 0.7], [0.42, 1.0], [0, 1.02]]], [1.42, [[0, -0.9], [0.36, -0.9], [0.8, -0.62], [0.92, 0], [0.84, 0.64], [0.4, 0.92], [0, 0.94]]]], () => ICE);
  // The brow: one heavy ridge, low over the nose, so it glares without a frame round the eyes.
  for (const k of [-1, 1]) skin.loft([[0, 1.02, -1.02, 0.12], [0.34, 1.1, -1.1, 0.14], [0.72, 1.24, -0.92, 0.13], [0.98, 1.34, -0.6, 0.07]].map(([x, y, z, r]) => ({ w: W, pts: [[-r * 0.9, -0.09], [-r * 0.5, 0.14], [r, 0.12], [r * 1.1, -0.1]].map(([a, b]) => h(k * x, y + a, z - b)) })), () => ICE);
  { const n = N0.nose, q = (x, y, z) => h(x, y, z); skin.loft([[1.1, 0.1, 1.06, 0.92], [0.84, 0.12 * n, 1.16, 0.9], [0.6, 0.2 * n, 1.2 + 0.18 * n, 0.95], [0.47, 0.25 * n, 1.12 + 0.12 * n, 0.95], [0.43, 0.16 * n, 1.02, 0.95]].map(([y, w, z, back]) => ({ w: W, pts: [q(-w, y, -back), q(-w * 0.5, y, -z), q(w * 0.5, y, -z), q(w, y, -back)] })), (i) => (i < 3 ? PALE : ICE)); } // nose
  helmet(skin, h, W, N0, rand);
  for (const k of [-1, 1]) skin.loft([[0.98, 0.98, 0.14, 0.03, 0.03], [1.06, 0.86, 0.12, 0.13, 0.2], [1.0, 0.56, 0.1, 0.07, 0.1]].map(([x, y, z, a, b]) => ({ w: W, pts: [h(k * (x - 0.06), y, z - b), h(k * (x + a), y, z - b * 0.4), h(k * (x + a), y, z + b), h(k * (x - 0.06), y, z + b)] })), () => PALE); // ears
  for (let i = from; i < skin.pos.length; i += 3) SPIN(V().fromArray(skin.pos, i).sub(N)).add(N).toArray(skin.pos, i);

  // Limbs: rings of 8 round a line, each a little uneven. rows: [how far along, side, depth, weights].
  const limb = (a, b, rows, col, { n = 8, rough = N0.rough, face = V(0, 0, -1), off = null } = {}) => { const al = dir(b.clone().sub(a)), f = dir(face.clone().addScaledVector(al, -face.dot(al) + 1e-4)), s = al.clone().cross(f); skin.loft(rows.map(([t, x, z, w, df = 0]) => ({ w, pts: Array.from({ length: n }, (_, k) => { const q = (k + 0.5) / n * 6.283, r = 1 + (rand() - 0.5) * 2 * rough; return a.clone().lerp(b, t).addScaledVector(s, Math.cos(q) * x * r).addScaledVector(f, Math.sin(q) * z * r + df); }) })), col); };
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? -1 : 1, U = 'upperArm' + s, A = 'foreArm' + s, H = 'hand' + s, Th = 'thigh' + s, S = 'shin' + s, X = 'foot' + s, J = (n) => j[n + s], sh = J('shoulder'), el = J('elbow'), wr = J('wrist'), a = N0.arm, r = N0.wrist;
    limb(sh, el, [[-0.42, a * 0.7, a * 0.8, { chest: 0.9, [U]: 0.1 }], [-0.14, a * 1.3, a * 1.35, { chest: 0.7, [U]: 0.3 }], [0.16, a * 1.36, a * 1.38, { chest: 0.25, [U]: 0.75 }], [0.42, a * 1.0, a * 1.08, { [U]: 1 }], [0.66, a * 1.0, a * 1.12, { [U]: 1 }], [0.9, a * 0.74, a * 0.82, { [U]: 0.8, [A]: 0.2 }], [1.08, a * 0.66, a * 0.7, { [U]: 0.4, [A]: 0.6 }]], () => ICE);
    limb(el, wr, [[-0.12, a * 0.62, a * 0.66, { [U]: 0.45, [A]: 0.55 }], [0.12, a * 0.88, a * 0.9, { [A]: 1 }], [0.36, a * 1.0, a * 0.98, { [A]: 1 }], [0.6, (a + r) * 0.44, (a + r) * 0.44, { [A]: 1 }], [0.74, r * 0.86, r * 0.86, { [A]: 1 }], [0.88, r * 0.8, r * 0.82, { [A]: 1 }], [1.02, r * 0.76, r * 0.86, { [A]: 0.7, [H]: 0.3 }]], (i, m) => (i === 4 ? spotColor('hand' + s, m % 2 ? 1 : 0.6) : (i === 3 && m % 3 === 0) || (i === 5 && m % 3 === 1) ? spotColor('hand' + s, 0.35) : ICE)); // the wrist glows like the neck does
    // Hand: a broad palm, three thick fingers and a thumb.
    const d = dir(j['fingers' + s].clone().sub(wr)), out = dir(d.clone().cross(V(0, 0, -1))); if (out.x * k < 0) out.negate(); const g = Math.max(1, r * 1.5), q = (x, y, z) => wr.clone().addScaledVector(d, x).addScaledVector(out, y).add(V(0, 0, -z)), wh = { [H]: 1 };
    limb(q(-0.1, 0, 0), q(0.95 * g, 0, 0), [[0, 0.32 * g, 0.46 * g, wh], [0.45, 0.38 * g, 0.6 * g, wh], [0.85, 0.34 * g, 0.62 * g, wh], [1, 0.24 * g, 0.54 * g, wh]], () => ICE, { rough: 0.05 });
    const digit = (i, p0, p1, p2, t) => { const n = `digit${s}${i}`; Object.assign(j, { [n + 'a']: p0, [n + 'aEnd']: p1, [n + 'b']: p1, [n + 'bEnd']: p2 }); limb(p0, p1, [[-0.25, t, t, { [n + 'a']: 1 }], [0.4, t * 0.98, t, { [n + 'a']: 1 }], [1.05, t * 1.02, t * 1.02, { [n + 'a']: 1 }]], () => ICE, { n: 6, rough: 0.04 }); limb(p1, p2, [[-0.12, t * 1.0, t * 1.0, { [n + 'b']: 1 }], [0.6, t * 0.86, t * 0.9, { [n + 'b']: 1 }], [1, t * 0.5, t * 0.55, { [n + 'b']: 1 }]], () => PALE, { n: 6, rough: 0.04 }); };
    for (let i = 0; i < 3; i++) { const c = (0.38 - i * 0.38) * g, len = (i === 1 ? 0.54 : 0.47) * g; digit(i, q(0.86 * g, 0, c), q(0.86 * g + len, 0, c * 1.1), q(0.86 * g + len * 1.9, 0, c * 1.12), 0.2 * g); }
    digit(3, q(0.2 * g, -0.03, 0.36 * g), q(0.52 * g, -0.1, 0.74 * g), q(0.92 * g, -0.12, 0.94 * g), 0.21 * g); j['palm' + s] = { d, out, g };
    // Legs: thick thighs that meet, a knee, a full calf whose back glows, and a broad bare foot.
    const hip = J('hip'), kn = J('knee'), an = J('ankle'), l = N0.leg;
    limb(hip, kn, [[-0.1, l * 0.9, l * 0.95, { pelvis: 0.7, [Th]: 0.3 }], [0.1, l * 1.04, l * 1.1, { pelvis: 0.3, [Th]: 0.7 }], [0.38, l * 1.04, l * 1.12, { [Th]: 1 }], [0.7, l * 0.86, l * 0.92, { [Th]: 1 }], [0.94, l * 0.76, l * 0.82, { [Th]: 0.8, [S]: 0.2 }], [1.05, l * 0.7, l * 0.76, { [Th]: 0.4, [S]: 0.6 }]], () => DEEP);
    limb(kn, an, [[-0.1, l * 0.68, l * 0.8, { [Th]: 0.45, [S]: 0.55 }], [0.06, l * 0.78, l * 0.9, { [Th]: 0.1, [S]: 0.9 }], [0.26, l * 0.82, l * 0.9, { [S]: 1 }, -0.12], [0.44, l * 0.85, l * 0.92, { [S]: 1 }, -0.14], [0.62, l * 0.76, l * 0.82, { [S]: 1 }, -0.08], [0.8, l * 0.64, l * 0.68, { [S]: 1 }], [1.0, l * 0.62, l * 0.7, { [S]: 0.6, [X]: 0.4 }]], (i, m) => ((m === 5 && i > 0 && i < 4) || (m === 6 && i > 1 && i < 5) ? spotColor('calf' + s, i === 2 || i === 3 ? 1 : 0.4) : i === 0 ? ICE : DEEP));
    const wf = { [X]: 1 }, foot = (z, w, t, x0 = 0) => ({ w: wf, pts: [[-w, -0.53], [-w * 0.92, t * 0.55 - 0.53], [-w * 0.45, t - 0.53], [w * 0.4, t - 0.53], [w * 0.92, t * 0.5 - 0.53], [w, -0.53]].map(([x, y]) => an.clone().add(V((x + x0) * k, y, z))) });
    skin.loft([foot(0.95, l * 0.46, 0.55), foot(0.45, l * 0.66, 1.05), foot(-0.3, l * 0.76, 1.15), foot(-1.1, l * 0.92, 0.72, 0.05)], () => ICE);
    for (let i = 0; i < 4; i++) { const x = l * (-0.66 + i * 0.44) + 0.05, big = i === 0 ? 1.25 : 1, c = (z, w, t) => ({ w: wf, pts: [[-w, -0.53], [-w * 0.8, t - 0.53], [w * 0.8, t - 0.53], [w, -0.53]].map(([p, y]) => an.clone().add(V((p + x) * k, y, z))) }); skin.loft([c(-0.95, l * 0.22 * big, 0.62), c(-1.45 + i * 0.06, l * 0.22 * big, 0.55), c(-1.75 + i * 0.1, l * 0.13 * big, 0.26)], () => PALE); }
  }
  if (N0.hide) hide(skin, P, N0, rand);
  finish(skin, look, rng(N0.seed + 1), P(0, 4.62, 0.11), look.neck + 0.5);
}

// The helmet: a cap of clear pale ice that sits over the brow, with a rim band. h works in head sizes.
function helmet(skin, h, W, K, rand) {
  const cap = (y, k, front = 1) => ({ w: W, pts: Array.from({ length: 10 }, (_, i) => { const a = (i + 0.5) / 10 * 6.283, x = Math.cos(a), z = Math.sin(a); return h(x * 1.12 * k, y, 0.02 + z * (z < 0 ? 1.16 * front : 1.12) * k); }) });
  const tall = K.helm === 'nose' ? 0.98 : 0.7, rows = K.helm === 'nose' ? [[1.42, 1], [1.7, 0.9], [2.0, 0.62], [2.22, 0.3], [1.42 + tall, 0.05]] : [[1.42, 1], [1.66, 0.94], [1.88, 0.74], [2.04, 0.42], [2.1, 0.06]];
  skin.loft(rows.map(([y, k]) => cap(y, k)), () => HELM, { capStart: false }); skin.loft([cap(1.24, 0.98), cap(1.22, 1.07), cap(1.46, 1.08), cap(1.5, 0.98)], () => BAND, { capStart: false, capEnd: false }); // band
  const ridge = rows.map(([y, k]) => { const z = -1.16 * k; return { w: W, pts: [h(-0.12, y, z + 0.1), h(-0.09, y + 0.03, z - 0.09), h(0.09, y + 0.03, z - 0.09), h(0.12, y, z + 0.1)] }; }); skin.loft(ridge, () => BAND);
  if (K.helm === 'nose') skin.loft([[1.36, 0.17, 1.28], [1.0, 0.13, 1.3], [0.62, 0.17, 1.5], [0.54, 0.08, 1.5]].map(([y, w, z]) => ({ w: W, pts: [h(-w, y, -z + 0.08), h(-w * 0.5, y, -z - 0.05), h(w * 0.5, y, -z - 0.05), h(w, y, -z + 0.08)] })), () => HELM); // a guard down over the nose
  if (K.helm === 'nose') return;
  for (const k of [-1, 1]) {
    const whole = K.helm === 'horns' || k > 0, path = K.helm === 'horns' ? [[1.0, 1.5, 0.0, 0.27], [1.5, 1.56, -0.04, 0.24], [1.86, 1.8, -0.1, 0.17], [1.98, 2.14, -0.16, 0.02]] : [[1.0, 1.5, 0, 0.32], [1.55, 1.5, -0.1, 0.29], [2.05, 1.72, -0.3, 0.22], [2.25, 2.1, -0.5, 0.13], [2.2, 2.4, -0.62, 0.02]], use = whole ? path : path.slice(0, 2);
    const P = use.map(([x, y, z]) => V(k * x, y, z)); skin.loft(use.map(([, , , r], i) => { const al = dir(P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(0, i - 1)])), f = V(0, 0, 1), s = dir(al.clone().cross(f)); return { w: W, pts: Array.from({ length: 6 }, (_, m) => { const a = m / 6 * 6.283, q = P[i].clone().addScaledVector(s, Math.cos(a) * r * 0.85).addScaledVector(f, Math.sin(a) * r).addScaledVector(al, !whole && i === use.length - 1 ? (m % 2 ? 0.16 : -0.08) : 0); return h(q.x, q.y, q.z); }) }; }), (i) => (i === 0 ? BAND : PALE));
  }
}

// A rough hide round the hips under a plain belt: it hangs from the pelvis and swings with the thighs, and makes the long legs read shorter.
function hide(skin, P, K, rand) {
  const [w, f, b] = K.hip, n = 16, at = (y, k, drop = 0) => ({ y, k, drop }), rows = [at(0.55, 1.1), at(-0.5, 1.2), at(-1.5, 1.34), at(-K.hide, 1.42, 0.55)];
  const ring = ({ y, k, drop }, i) => { const pts = [], ws = []; for (let m = 0; m < n; m++) { const a = m / n * 6.283, x = Math.cos(a), z = Math.sin(a), t = Math.min(0.75, i * 0.25), side = x < 0 ? 'thighL' : 'thighR', hang = t * Math.min(1, Math.abs(x) * 1.6); pts.push(P(x * w * k * (Math.abs(x) > 0.5 ? 1 : 1.05), y - (m % 2 ? drop : 0) - (drop ? rand() * 0.3 : 0), z * (z < 0 ? f : b) * k * 1.06)); ws.push({ pelvis: 1 - hang, [side]: hang }); } return { pts, w: ws }; };
  skin.loft(rows.map(ring), () => HIDE, { capStart: false, capEnd: false });
  const belt = (y, k) => ({ w: { pelvis: 1 }, pts: Array.from({ length: n }, (_, m) => { const a = m / n * 6.283, x = Math.cos(a), z = Math.sin(a); return P(x * w * k * (Math.abs(x) > 0.5 ? 1 : 1.05), y, z * (z < 0 ? f : b) * k * 1.06); }) }); skin.loft([belt(0.16, 1.14), belt(0.2, 1.26), belt(0.66, 1.26), belt(0.72, 1.08)], () => BAND, { capStart: false, capEnd: false });
}

// Faces differ a little like cut ice, the body darkens toward the feet, and snow lies on the shoulders and helmet but never near the neck.
function finish(skin, look, rand, neck, clear) {
  const P = skin.pos, K = skin.col, a = V(), b = V(), c = V(), n = V(); for (let i = 0; i < P.length; i += 9) {
    if (K[i + 2] > 1.5) continue; a.fromArray(P, i); b.fromArray(P, i + 3); c.fromArray(P, i + 6); n.copy(b).sub(a).cross(c.clone().sub(a)).normalize(); const y = (a.y + b.y + c.y) / 3, up = n.y > 0.66 && y > 12.2 && y < 14 && Math.abs(a.x + b.x + c.x) > 4.2 && a.z + b.z + c.z > -2.4 && [a, b, c].every((v) => v.distanceTo(neck) > clear), q = (0.93 + rand() * 0.14) * (0.8 + 0.2 * Math.min(1, y / 12));
    for (let m = 0; m < 9; m += 3) { if (up) { K[i + m] = SNOW.r; K[i + m + 1] = SNOW.g; K[i + m + 2] = SNOW.b; } else { K[i + m] *= q; K[i + m + 1] *= q; K[i + m + 2] *= q; } }
  }
}

// Jaw and mouth: a square chin with a lower lip, a few blunt teeth, dark behind. Each is built round the neck joint like the live one.
export function norseJaw(look) {
  const [fw, fd] = look.head, w = { a: 1 }, K = NORSE.jaw, face = ringer(rng(2), 0.01), low = new Skin(['a']), up = new Skin(['a']), hole = new Skin(['a']), F = (s, rows, col) => s.loft(rows.map(([y, half]) => face(half.map(([x, z]) => [x * fw, z * fd]), y, w)), col);
  F(low, [[-0.36, [[0, -0.98 * K], [0.3, -0.94 * K], [0.46, -0.6], [0.5, 0], [0.4, 0.2], [0.2, 0.3], [0, 0.3]]], [-0.16, [[0, -1.14 * K], [0.38, -1.08 * K], [0.66 * K, -0.72], [0.76 * K, 0], [0.7, 0.3], [0.3, 0.4], [0, 0.4]]], [0.12, [[0, -1.06 * K], [0.4, -1.0 * K], [0.76 * K, -0.7], [0.86 * K, 0], [0.8, 0.4], [0.3, 0.5], [0, 0.5]]], [0.2, [[0, -1.1 * K], [0.38, -1.02 * K], [0.74 * K, -0.72], [0.86 * K, 0], [0.8, 0.4], [0.3, 0.5], [0, 0.5]]], [0.29, [[0, -1.03 * K], [0.36, -0.98 * K], [0.7 * K, -0.68], [0.8, 0], [0.74, 0.4], [0.3, 0.5], [0, 0.5]]]], (i) => (i === 3 ? PALE : ICE));
  const tooth = (s, x, y, z, r, len, col = TOOTH) => { const p = (a, b, c) => V((x + a) * fw, y + b, (z + c) * fd); s.loft([{ w, pts: [p(-r, 0, -r * 0.6), p(r, 0, -r * 0.6), p(r, 0, r * 0.6), p(-r, 0, r * 0.6)] }, { w, pts: [p(-r * 0.6, len, -r * 0.3), p(r * 0.6, len, -r * 0.3), p(r * 0.6, len, r * 0.3), p(-r * 0.6, len, r * 0.3)] }], () => col); };
  for (const x of [-0.48, -0.24, 0, 0.24, 0.48]) { tooth(low, x, 0.24, (-0.9 + Math.abs(x) * 0.3) * K, 0.1, 0.12); tooth(up, x, 0.46, -0.93 + Math.abs(x) * 0.3, 0.11, -0.12); } const box = (s, y0, y1, k, col) => s.loft([y0, y1].map((y) => ({ w, pts: Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) / 8 * 6.283; return V(Math.cos(a) * fw * 0.72 * k, y, -fd * 0.18 + Math.sin(a) * fd * 0.6 * k); }) })), () => col); box(up, 0.1, 0.5, 1, DARK); box(hole, 0, 1, 0.95, DARK.clone().multiplyScalar(0.7));
  return { low: low.geometry(), up: up.geometry(), hole: hole.geometry() };
}
// Two eyes of light in the sockets, narrow and level at the bottom, cut off on top by the slope of the brow.
export function norseEyes(look, spotColor) {
  const [fw, fd] = look.head, s = new Skin(['a']), w = { a: 1 }; for (const k of [-1, 1]) { const p = (x, y) => V(k * x * fw, y, -fd * (0.965 - (x - 0.3) * 0.345)); s.patch([p(0.24, 0.8), p(0.22, 0.93), p(0.42, 1.03), p(0.74, 1.1), p(0.76, 0.9), p(0.6, 0.79)], w, spotColor('eyes'), V(k * 0.4, 0.8, 0.4)); } return s.geometry();
}
