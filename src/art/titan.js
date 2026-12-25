// What a titan looks like: a low poly human body, a little wrong. The rules only know the joints,
// so this file can change freely.
import { THREE, V, lerp, rng } from '../math.js';
import { PARTS, restPose, solvePose } from '../titan.js';
import { Skin, Body, mirror, around } from './body.js';
import { toon, outlined } from './toon.js';

const bindPose = () => ({ ...restPose(), pitch: 0, handL: V(-4.9, 8.3, 0), handR: V(4.9, 8.3, 0), footL: V(-1.3, 0, 0), footR: V(1.3, 0, 0), curl: 0 });
// Three bodies: lean, heavy and broad.
export const LOOKS = [
  { skin: 0xd8a27c, hair: 0x4a2a1a, belly: 1, chest: 1, limb: 1.1, style: 'short', grin: 1 },
  { skin: 0xe0b08d, hair: 0xb8843c, belly: 1.38, chest: 1.06, limb: 1.2, style: 'bowl', grin: 0.75 },
  { skin: 0xc58c69, hair: 0x231a1a, belly: 0.96, chest: 1.12, limb: 1.04, style: 'swept', grin: 1.18 },
];
// Half outlines of the torso from the front middle to the back middle, by height above the hips.
const TORSO = [
  [-0.95, [[0, -0.3], [0.32, -0.34], [0.5, -0.1], [0.5, 0.2], [0.3, 0.42], [0, 0.3]]],
  [-0.42, [[0, -0.62], [0.62, -0.68], [1.36, -0.22], [1.36, 0.35], [0.74, 1.0], [0, 0.62]]],
  [0.3, [[0, -0.84], [0.6, -0.8], [1.24, -0.25], [1.22, 0.35], [0.64, 0.8], [0, 0.52]]],
  [1.25, [[0, -0.84], [0.52, -0.84], [1.06, -0.32], [1.06, 0.3], [0.56, 0.62], [0, 0.42]]],
  [2.15, [[0, -0.84], [0.62, -0.86], [1.2, -0.35], [1.26, 0.32], [0.66, 0.74], [0, 0.5]]],
  [2.75, [[0, -0.92], [0.72, -1.12], [1.38, -0.45], [1.44, 0.34], [0.78, 0.88], [0, 0.6]]],
  [3.4, [[0, -0.86], [0.78, -1.02], [1.42, -0.42], [1.44, 0.36], [0.84, 0.9], [0, 0.64]]],
  [3.98, [[0, -0.52], [0.78, -0.62], [1.5, -0.28], [1.5, 0.34], [0.85, 0.72], [0, 0.6]]],
  [4.4, [[0, -0.34], [0.4, -0.36], [0.82, -0.08], [0.82, 0.32], [0.5, 0.58], [0, 0.56]]],
  [4.85, [[0, -0.4], [0.3, -0.36], [0.49, -0.06], [0.49, 0.24], [0.31, 0.5], [0, 0.54]]],
  [5.35, [[0, -0.42], [0.3, -0.38], [0.47, -0.06], [0.47, 0.24], [0.31, 0.5], [0, 0.56]]],
];
const HEAD = [ // by height above the top of the neck
  [-0.16, [[0, -0.6], [0.2, -0.54], [0.4, -0.12], [0.42, 0.2], [0.28, 0.44], [0, 0.5]]],
  [0.02, [[0, -1.0], [0.24, -0.95], [0.52, -0.34], [0.54, 0.12], [0.36, 0.48], [0, 0.56]]],
  [0.26, [[0, -1.0], [0.31, -0.92], [0.63, -0.4], [0.62, 0.12], [0.44, 0.56], [0, 0.66]]],
  [0.56, [[0, -1.0], [0.36, -0.9], [0.7, -0.42], [0.67, 0.14], [0.5, 0.66], [0, 0.8]]],
  [0.84, [[0, -0.95], [0.34, -0.84], [0.7, -0.38], [0.71, 0.18], [0.55, 0.73], [0, 0.9]]],
  [1.02, [[0, -1.06], [0.42, -0.96], [0.73, -0.42], [0.73, 0.2], [0.56, 0.76], [0, 0.93]]],
  [1.38, [[0, -0.95], [0.4, -0.86], [0.68, -0.36], [0.68, 0.2], [0.52, 0.7], [0, 0.85]]],
  [1.68, [[0, -0.5], [0.24, -0.45], [0.4, -0.2], [0.4, 0.14], [0.3, 0.42], [0, 0.5]]],
];
const BIG = 1.16; // heads are a bit too large, like everything else about them
const OVAL = [[0, 1], [0.72, 0.72], [1, 0], [0.72, -0.72], [0, -1], [-0.72, -0.72], [-1, 0], [-0.72, 0.72]];
const oval = (s, f, ds = 0, df = 0, back = f) => OVAL.map(([a, b]) => [a * s + ds, b * (b > 0 ? f : back) + df]);

const cache = [];
function build(look) {
  const j = solvePose(bindPose()), skin = new Skin(PARTS.map((q) => q[0])), rand = rng(look.hair), base = new THREE.Color(look.skin), hair = new THREE.Color(look.hair);
  // A few close skin tones so neighboring facets don't merge into one flat shape.
  const tones = [1, 0.93, 1.05, 0.965].map((k) => base.clone().multiplyScalar(k)), warm = base.clone().lerp(new THREE.Color(0xb85c48), 0.3), tone = () => tones[Math.floor(rand() * 4)];
  const sided = (f) => { const memo = {}; return (i, k, n = 10) => { const m = Math.min(k, n - 1 - k), key = i + ':' + m; return memo[key] || (memo[key] = f(i, m)); }; };
  const by = (v, x, y, z) => v.clone().add(V(x, y, z));

  // Torso and neck.
  const spine = (y) => (y < 0.4 ? { pelvis: 1 } : y < 1.6 ? { pelvis: 0.5, chest: 0.5 } : y < 4.5 ? { chest: 1 } : y < 5 ? { chest: 0.4, neck: 0.6 } : { neck: 0.6, head: 0.4 });
  skin.loft(TORSO.map(([y, half]) => {
    const fat = y > -0.6 && y < 2.4 ? look.belly : 1, wide = y > 2 && y < 4.3 ? look.chest : fat > 1 ? 1 + (fat - 1) * (y < 0 ? 0.2 : 0.55) : fat;
    return mirror(half.map(([x, z]) => [x * wide, z < 0 ? z * fat : z]), y, spine(y), 1, by(j.pelvis, 0, 0, 0));
  }), sided(() => tone()));
  // Shoulder blades give the big planes something to catch the light.
  for (const k of [-1, 1]) {
    const c = (x, y, z) => by(j.pelvis, x * k, y, z);
    skin.spike([c(0.3, 3.5, 0.72), c(1.05, 3.45, 0.68), c(0.95, 2.6, 0.7), c(0.42, 2.7, 0.74)], c(0.72, 3.15, 1.04), { chest: 1 }, tones[1]);
  }

  // The weak spot: a raw red welt down the back of the neck, the only thing in the game in this color.
  const welt = new THREE.Color(0xe8301f), core = V(0, j.nape.y, -0.4), back = (x, y, z) => V(x, j.nape.y + y, z), wn = { chest: 0.4, neck: 0.6 };
  skin.patch([back(0, -0.62, 0.67), back(0.3, -0.12, 0.62), back(0, -0.1, 0.72)], wn, welt, core); skin.patch([back(0, -0.62, 0.67), back(-0.3, -0.12, 0.62), back(0, -0.1, 0.72)], wn, welt.clone().multiplyScalar(0.86), core);
  skin.patch([back(0, 0.58, 0.68), back(0.3, -0.12, 0.62), back(0, -0.1, 0.72)], wn, welt.clone().multiplyScalar(1.12), core); skin.patch([back(0, 0.58, 0.68), back(-0.3, -0.12, 0.62), back(0, -0.1, 0.72)], wn, welt, core);

  // Head.
  const N = j.neck, h = (x, y, z) => by(N, x * BIG, y * BIG, z * BIG), W = { head: 1 };
  skin.loft(HEAD.map(([y, half]) => mirror(half, y * BIG, y < 0 ? { neck: 0.5, head: 0.5 } : W, y < 0 ? 1.06 : BIG, N)), sided((i, m) => (i >= 1 && i <= 3 && m === 1 ? warm.clone().lerp(base, 0.55) : tone())));
  const socket = base.clone().multiplyScalar(0.5), white = new THREE.Color(0xf6efdf), dark = new THREE.Color(0x2b0f10), iris = new THREE.Color(0x3b2a1c), gum = new THREE.Color(0x8d3a36), deep = h(0, 0.8, 0.2);
  skin.spike([h(-0.1, 0.96, -1.0), h(0.1, 0.96, -1.0), h(0.21, 0.52, -0.96), h(-0.21, 0.52, -0.96)], h(0, 0.56, -1.36), W, tones[2]); // nose
  for (const k of [-1, 1]) {
    const e = (x, y, z) => h(x * k, y, z);
    skin.patch([e(0.12, 0.93, -1.0), e(0.5, 0.95, -0.9), e(0.6, 0.78, -0.72), e(0.42, 0.62, -0.92), e(0.14, 0.66, -1.01)], W, socket, deep);
    skin.patch([e(0.17, 0.79, -1.03), e(0.3, 0.9, -1.0), e(0.47, 0.88, -0.93), e(0.54, 0.77, -0.85), e(0.4, 0.68, -0.95), e(0.24, 0.69, -1.02)], W, white, deep);
    skin.patch([e(0.27, 0.86, -1.04), e(0.38, 0.86, -1.005), e(0.39, 0.72, -1.0), e(0.28, 0.72, -1.04)], W, iris, deep);
    skin.spike([e(0.08, 0.98, -1.03), e(0.5, 1.08, -0.93), e(0.64, 0.95, -0.7), e(0.12, 0.9, -1.02)], e(0.36, 0.99, -1.13), W, hair.clone().lerp(base, 0.35)); // brow
    skin.spike([e(0.68, 0.98, 0), e(0.68, 0.92, 0.24), e(0.64, 0.42, 0.1), e(0.66, 0.5, -0.08)], e(0.92, 0.82, 0.22), W, warm); // ear
  }
  hairdo(skin, h, hair, look.style, rand);

  // Arms, hands, legs and feet.
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? -1 : 1, J = (n) => j[n + s], f = look.limb, shade = () => { const memo = {}; return (i, n) => memo[i + ':' + n] || (memo[i + ':' + n] = tone()); };
    const limb = (a, b, t, pts, w) => around(a.clone().lerp(b, t), b.clone().sub(a).normalize(), k, pts.map(([x, y]) => [x * f, y * f]), w);
    const U = 'upperArm' + s, F = 'foreArm' + s, H = 'hand' + s, T = 'thigh' + s, S = 'shin' + s, X = 'foot' + s, sh = J('shoulder'), el = J('elbow'), wr = J('wrist');
    skin.loft([
      limb(sh, el, -0.17, oval(0.3, 0.4, -0.12), { chest: 0.8, [U]: 0.2 }), limb(sh, el, -0.03, oval(0.5, 0.6, -0.02), { chest: 0.4, [U]: 0.6 }), limb(sh, el, 0.16, oval(0.55, 0.62, 0.05), { [U]: 1 }), limb(sh, el, 0.38, oval(0.42, 0.52, 0.04, 0.03), { [U]: 1 }), limb(sh, el, 0.62, oval(0.38, 0.5, 0, 0.05), { [U]: 1 }),
      limb(sh, el, 0.94, oval(0.35, 0.33), { [U]: 0.6, [F]: 0.4 }), limb(el, wr, 0.06, oval(0.37, 0.34, 0, 0, 0.4), { [U]: 0.3, [F]: 0.7 }), limb(el, wr, 0.28, oval(0.44, 0.4, 0.04), { [F]: 1 }), limb(el, wr, 0.62, oval(0.33, 0.3), { [F]: 1 }), limb(el, wr, 0.95, oval(0.2, 0.27), { [F]: 0.6, [H]: 0.4 }),
    ], shade());
    // The hand: a wedge of a palm, four bent fingers and a thumb.
    const d = j['fingers' + s].clone().sub(wr).normalize(), out = d.clone().cross(V(0, 0, -1)).normalize(); if (out.x * k < 0) out.negate();
    const at = (a, o, fw) => wr.clone().addScaledVector(d, a).addScaledVector(out, o).add(V(0, 0, -fw)), wh = { [H]: 1 }, box = (a, o, fw, x, y) => [[-x, y], [x, y], [x, -y], [-x, -y]].map(([p, q]) => at(a, o + p, fw + q));
    skin.loft([[0, 0, 0, 0.18, 0.25], [0.3, 0.02, 0, 0.2, 0.42], [0.82, 0, 0, 0.16, 0.48]].map((r) => ({ pts: box(...r), w: wh })), (i, n) => (n === 3 ? warm : tone()));
    for (let i = 0; i < 4; i++) { const fw = 0.36 - i * 0.24, len = [0.82, 0.95, 0.9, 0.7][i]; skin.loft([[0.76, 0, fw, 0.12, 0.105], [0.76 + len * 0.5, 0.02, fw * 1.12, 0.105, 0.1], [0.76 + len, -0.14, fw * 1.18, 0.07, 0.075]].map((r) => ({ pts: box(...r), w: wh })), () => tone()); }
    skin.loft([[0.12, -0.03, 0.34, 0.13, 0.13], [0.5, -0.1, 0.66, 0.12, 0.11], [0.86, -0.17, 0.76, 0.07, 0.07]].map((r) => ({ pts: box(...r), w: wh })), () => tone());

    const hip = J('hip'), kn = J('knee'), an = J('ankle');
    skin.loft([
      limb(hip, kn, -0.13, oval(0.2, 0.4, 0.02, 0, 0.5), { pelvis: 0.9, [T]: 0.1 }), limb(hip, kn, 0.02, oval(0.48, 0.64, -0.02, 0, 0.84), { pelvis: 0.6, [T]: 0.4 }), limb(hip, kn, 0.16, oval(0.6, 0.74, -0.03, 0.02, 0.84), { pelvis: 0.15, [T]: 0.85 }), limb(hip, kn, 0.34, oval(0.61, 0.78, -0.02, 0.04, 0.72), { [T]: 1 }), limb(hip, kn, 0.62, oval(0.55, 0.68, 0, 0.05, 0.56), { [T]: 1 }), limb(hip, kn, 0.88, oval(0.42, 0.48, 0, 0.04, 0.42), { [T]: 0.9, [S]: 0.1 }),
      limb(hip, kn, 0.98, oval(0.42, 0.56, 0, 0.04, 0.36), { [T]: 0.5, [S]: 0.5 }), limb(kn, an, 0.09, oval(0.4, 0.42, 0, 0.02, 0.4), { [T]: 0.1, [S]: 0.9 }), limb(kn, an, 0.28, oval(0.46, 0.38, 0, 0, 0.66), { [S]: 1 }), limb(kn, an, 0.55, oval(0.38, 0.34, 0, 0, 0.5), { [S]: 1 }), limb(kn, an, 0.84, oval(0.25, 0.27, 0, 0, 0.3), { [S]: 1 }), limb(kn, an, 1, oval(0.29, 0.32, 0, 0, 0.32), { [S]: 0.5, [X]: 0.5 }),
    ], shade());
    const foot = (z, w, top, lean) => [[-w, -0.53], [-w * 0.86, top * 0.55 - 0.53], [0.02, top - 0.53], [w * 0.9, top * 0.4 - 0.53], [w, -0.53]].map(([x, y]) => an.clone().add(V((x + lean) * k * f, y, z))), wf = { [X]: 1 };
    skin.loft([[0.5, 0.2, 0.34, 0], [0.36, 0.3, 0.6, 0], [-0.1, 0.33, 0.74, 0], [-0.75, 0.4, 0.46, 0.05], [-1.25, 0.44, 0.27, 0.08], [-1.62, 0.38, 0.17, 0.08]].map((r) => ({ pts: foot(...r), w: wf })), () => tone());
  }
  return { geometry: skin.geometry(), bind: j, white, dark, gum };
}

// Hair is a faceted cap with a jagged edge, cut high enough to leave the nape bare.
function hairdo(skin, h, color, style, rand) {
  const w = { head: 1 }, dark = color.clone().multiplyScalar(0.78), light = color.clone().lerp(new THREE.Color(0xffffff), 0.1), pick = () => [color, dark, light][Math.floor(rand() * 3)];
  const n = 12, edge = Array.from({ length: n }, (_, i) => i / n * Math.PI * 2), R = (a, y, k = 1) => h(Math.sin(a) * 0.8 * k, y, (0.0 - Math.cos(a) * (Math.cos(a) > 0 ? 1.0 : 0.95)) * k);
  const low = { short: (c) => (c > 0.35 ? 1.36 : c > -0.35 ? 0.96 : 0.62), bowl: (c) => (c > 0.35 ? 1.2 : c > -0.35 ? 0.78 : 0.6), swept: (c) => (c > 0.6 ? 1.46 : c > -0.35 ? 1.02 : 0.58) }[style];
  const rings = [edge.map((a) => R(a, low(Math.cos(a)))), edge.map((a) => R(a, Math.max(low(Math.cos(a)) + 0.22, 1.34), 0.99)), edge.map((a) => R(a, 1.74, 0.72)), edge.map((a) => R(a, 1.9, 0.3))];
  skin.loft(rings.map((pts) => ({ pts, w })), pick);
  edge.forEach((a, i) => { // locks along the edge
    const b = edge[(i + 1) % n], c = Math.cos((a + b + (i === n - 1 ? 6.283 : 0)) / 2), m = (a + (i === n - 1 ? 6.283 : b)) / 2, drop = { short: 0.24, bowl: 0.12, swept: 0.2 }[style] * (0.7 + rand() * 0.7);
    skin.spike([R(a, low(Math.cos(a)) + 0.02, 1.01), R(b, low(Math.cos(b)) + 0.02, 1.01), R(b, low(Math.cos(b)) + 0.3, 0.98), R(a, low(Math.cos(a)) + 0.3, 0.98)], R(m, low(c) - drop, 1.04), w, pick());
  });
  const tufts = { short: 7, bowl: 2, swept: 8 }[style];
  for (let i = 0; i < tufts; i++) { const a = rand() * 6.283, r = 0.25 + rand() * 0.4, c = h(Math.sin(a) * r, 1.72 - r * 0.25, -Math.cos(a) * r), z = style === 'swept' ? 0.55 : -0.1; skin.spike([[-0.2, 0.1], [0.05, -0.2], [0.22, 0.12]].map(([x, q]) => c.clone().add(V(x, 0, q))), c.clone().add(V(Math.sin(a) * 0.25, 0.3 + rand() * 0.14, z - Math.cos(a) * 0.2)), w, pick()); }
}

export class TitanArt {
  constructor(scene, id = 0) {
    const i = id % LOOKS.length, look = LOOKS[i], m = cache[i] || (cache[i] = build(look));
    this.material = toon({ vertexColors: true, flat: true }); this.body = new Body(m.geometry, this.material, PARTS, m.bind); this.group = this.body.group; scene.add(this.group); this.scene = scene;
    outlined(this.body.mesh, 0.035, 0.0016);
    const at = (x, y, z) => m.bind.neck.clone().add(V(x, y, z).multiplyScalar(BIG)), W = 0.5 * look.grin;
    // A mouth full of square teeth that opens when it reaches for you.
    const dark = new THREE.MeshBasicMaterial({ color: m.dark }), white = toon({ color: m.white, flat: true }), lip = toon({ color: m.gum, flat: true });
    // The mouth wraps around the front of the face and curls up at the corners.
    this.mouth = this.body.attach('head', new THREE.Group(), at(0, 0.28, 0));
    const wrap = (x) => { const u = Math.abs(x) / BIG; return -BIG * (u < 0.31 ? 1.0 - 0.26 * u : 0.92 - (u - 0.31) * 1.62) - 0.012; }, rise = (x) => x * x * 0.55, n = 9, strip = (h, out, mat) => {
      const pts = []; for (let i = 0; i < n; i++) { const x0 = (i / n * 2 - 1) * W * 1.06, x1 = ((i + 1) / n * 2 - 1) * W * 1.06, q = [[x0, -h], [x0, h], [x1, h], [x1, -h]].map(([x, y]) => [x, y + rise(x), wrap(x) - out]); for (const k of [0, 1, 2, 0, 2, 3]) pts.push(...q[k]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, mat);
    };
    this.hole = strip(1, 0, dark); this.mouth.add(this.hole);
    this.rows = [1, -1].map((s) => {
      const g = new THREE.Group(), c = 8;
      for (let t = 0; t < c; t++) { const x = ((t + 0.5) / c * 2 - 1) * W * 0.9, z = wrap(x), turn = Math.atan2(wrap(x + 0.02) - wrap(x - 0.02), 0.04), tooth = new THREE.Mesh(new THREE.BoxGeometry(W * 2 / c * 0.83 / Math.cos(turn), 0.115, 0.05), white); tooth.position.set(x, rise(x), z - 0.02); tooth.rotation.y = -turn; g.add(tooth); }
      this.mouth.add(g); return { g, s };
    });
    this.lips = [1, -1].map((s) => { const q = strip(0.035, 0.03, lip); this.mouth.add(q); return { q, s }; }); this.W = W;
  }
  update(t, alpha) {
    const j = {}; for (const k in t.local) j[k] = t.prevLocal[k].clone().lerp(t.local[k], alpha);
    this.group.position.lerpVectors(t.prevPos, t.pos, alpha);
    let dy = t.yaw - t.prevYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.group.rotation.y = t.prevYaw + dy * alpha;
    const p = t.pose; this.body.pose(j, { pelvis: p.twist * 0.4, chest: p.twist, neck: p.twist + p.headYaw * 0.4, head: p.twist + p.headYaw });
    const jaw = p.jaw; const gap = lerp(0.065, 0.27, jaw); this.hole.scale.y = gap + 0.07; for (const { g, s } of this.rows) g.position.y = s * gap; for (const { q, s } of this.lips) q.position.y = s * (gap + 0.08);
    if (t.dead) { // turns to ash, then sinks away
      const k = Math.min(1, t.deadFor / 5); this.material.color.setScalar(lerp(1, 0.42, k));
      const s = Math.max(0, (t.deadFor - 5.5) / 3.5); this.group.position.y -= s * s * 3.2;
    }
  }
  dispose() { this.scene.remove(this.group); this.material.dispose(); this.body.mesh.skeleton.dispose(); }
}
