// A MOCK, not part of the game: one simpler version each of the hero, the giant, a house and a pine. Big plain faces, few pieces, clean
// silhouettes, and no color changing from face to face, so the light does the work. ?simple turns them on. The rigs, sizes and solid shapes are the game's own.
import { THREE, V, dir, rng } from '../math.js';

const has = typeof location !== 'undefined' && new URLSearchParams(location.search).get('simple');
export const SIMPLE = { house: has && /all|house/.test(has), pine: has && /all|pine/.test(has), hero: has && /all|hero/.test(has), giant: has && /all|giant/.test(has) };
const C = (h) => new THREE.Color(h);

// --- pine: three long skirts with their points kicked out, and a hood of snow on each -----------------------------
export function simplePine() {
  const pos = [], col = [], GREEN = C(0x2f7168), DEEP = C(0x23545c), SNOW = C(0xf4f7fc), BARK = C(0x7a4c48);
  const tri = (a, b, c, k) => { for (const p of [a, b, c]) { pos.push(p.x, p.y, p.z); col.push(k.r, k.g, k.b); } }, N = 6;
  const ring = (rad, y, turn, dip) => Array.from({ length: N * 2 }, (_, i) => { const a = i / (N * 2) * 6.283 + turn, out = i % 2 ? 0.8 : 1; return V(Math.cos(a) * rad * out, y - (i % 2 ? 0 : dip), -Math.sin(a) * rad * out); });
  const T = [0.034, 0.024].map((r, k) => Array.from({ length: 5 }, (_, i) => V(Math.cos(i / 5 * 6.283) * r, k * 0.22, -Math.sin(i / 5 * 6.283) * r))); for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; tri(T[0][i], T[0][j], T[1][j], BARK); tri(T[0][i], T[1][j], T[1][i], BARK); }
  for (const [y0, y1, rad, turn, lean] of [[0.15, 0.6, 0.165, 0.2, 0.012], [0.39, 0.82, 0.122, 0.75, -0.012], [0.62, 1, 0.08, 0.1, 0.0]]) {
    const low = ring(rad, y0, turn, 0.035), waist = low.map((p, i) => V(p.x * 0.52, y0 + (y1 - y0) * 0.34, p.z * 0.52)), tip = V(lean, y1, lean), under = V(0, y0 + 0.05, 0), n = low.length;
    const snow = low.map((p, i) => { const k = i % 2 ? 0.4 : 0.72; return p.clone().lerp(waist[i], 1 - k).multiply(V(1.07, 1, 1.07)).add(V(0, 0.012, 0)); }), hood = waist.map((p) => V(p.x * 1.1, p.y + 0.014, p.z * 1.1)), top = tip.clone().add(V(0, 0.012, 0));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(low[j], low[i], under, DEEP); tri(low[i], low[j], waist[j], GREEN); tri(low[i], waist[j], waist[i], GREEN); tri(snow[i], snow[j], hood[j], SNOW); tri(snow[i], hood[j], hood[i], SNOW); tri(hood[i], hood[j], top, SNOW); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}

// --- house: fat logs below, one plain painted face above, thick posts, and a roof under one slab of snow -----------
const WALL = [0x97634c, 0xb08856, 0x7d5a54, 0x5d757c].map(C), DOOR = [0x3d7378, 0x4a5f86, 0x7c3a3c].map(C), OAK = C(0xd9a868), LOGS = C(0x80503f), STONE = C(0x8a86a8), SNOW = C(0xf6f9fe), BANK = C(0xe9eff9), DARK = C(0x40302e), PAINT = [0xb8432e, 0x2f79a0, 0xe5a53a].map(C), CREAM = C(0xf2e6cb);
export function simpleHouse(c, { p, fine, frame, sides, at, beam, beast, LIT }) {
  const f = frame(c), r = rng(Math.floor(c.tint * 9999) + 3), UP = V(0, 1, 0), s = sides(c), wall = WALL[Math.floor(c.tint * WALL.length)], door = DOOR[Math.floor(c.tint * 31) % 3], hw = c.w / 2, hd = c.d / 2, H = c.y1, mid = V(c.x, H * 0.5, c.z), low = H > 9 ? Math.min(6.6, H * 0.42) : H * 0.5;
  const rect = (q, u0, u1, y0, y1, out, col, pile = p) => pile.face([at(q, u0 / q.w, y0, out), at(q, u1 / q.w, y0, out), at(q, u1 / q.w, y1, out), at(q, u0 / q.w, y1, out)], q.n, col, 1);
  const post = (q, u, y0, y1, w, d, col, pile = p) => { rect(q, u - w, u + w, y0, y1, d, col, pile); const e = at(q, u / q.w, (y0 + y1) / 2, -1); for (const k of [-1, 1]) pile.off([at(q, (u + k * w) / q.w, y0, 0), at(q, (u + k * w) / q.w, y0, d), at(q, (u + k * w) / q.w, y1, d), at(q, (u + k * w) / q.w, y1, 0)], e, col, 0.94); for (const [y, k] of [[y1, 1], [y0, 0.8]]) pile.off([at(q, (u - w) / q.w, y, 0), at(q, (u + w) / q.w, y, 0), at(q, (u + w) / q.w, y, d), at(q, (u - w) / q.w, y, d)], e, col, k); };
  s.forEach((q, i) => {
    const end = i % 2 === 1;
    { const a = at(q, 0, 0, 0.55), b = at(q, 1, 0, 0.55), A = at(q, 0, 1.5, 0.12), B = at(q, 1, 1.5, 0.12); p.off([a, b, B, A], mid, STONE, 1); } // a stone foot that leans in
    const n = Math.max(2, Math.round((low - 1.5) / 1.7)), h = (low - 1.5) / n; for (let k = 0; k < n; k++) { const y = 1.5 + k * h; p.off([at(q, 0, y, 0), at(q, 1, y, 0), at(q, 1, y + h * 0.42, 0.3), at(q, 0, y + h * 0.42, 0.3)], mid, LOGS, 1); p.off([at(q, 0, y + h * 0.42, 0.3), at(q, 1, y + h * 0.42, 0.3), at(q, 1, y + h, 0), at(q, 0, y + h, 0)], mid, LOGS, 1); } // logs: two long faces each
    rect(q, 0, q.w, low, H, 0, wall); post(q, q.w / 2, low - 0.3, low + 0.45, q.w / 2, 0.3, OAK);
    for (const u of [0.32, q.w - 0.32]) post(q, u, 0, H, 0.7, 0.38, OAK);
    if (end) { const e = i === 1 ? 1 : -1; p.off([f(e * hw, H, hd), f(e * hw, H, -hd), f(e * hw, H + c.roof, 0)], mid, wall, 1); post(q, q.w / 2, H - 0.35, H + 0.35, q.w / 2, 0.3, OAK); }
    // Snow the wind has thrown up against the wall, in long low waves.
    { const m = Math.max(2, Math.round(q.w / 4.5)), ax = dir(q.b.clone().sub(q.a)), T = [], F = []; for (let k = 0; k <= m; k++) { const e = k === 0 ? -1 : k === m ? 1 : 0, door = end && Math.abs(k / m - 0.5) * q.w < 2.6; T.push(at(q, k / m, e ? 1.15 : door ? 0.6 : 0.95 + r() * 0.75, 0.1).addScaledVector(ax, e * 0.1)); F.push(at(q, k / m, 0.3, e ? 1.9 : 1.6 + r() * 0.9).addScaledVector(ax, e * 1.9)); } const under = mid.clone().setY(-30); for (let k = 0; k < m; k++) { p.off([T[k], T[k + 1], F[k + 1]], under, BANK, 1, true); p.off([T[k], F[k + 1], F[k]], under, BANK, 1, true); } } // one unbroken bank, sunk into the wall and the ground
    const window_ = (u, y, w, h2) => { rect(q, u - w, u + w, y, y + h2, 0.1, LIT, fine); post(q, u - w - 0.16, y - 0.3, y + h2 + 0.3, 0.17, 0.3, LOGS, fine); post(q, u + w + 0.16, y - 0.3, y + h2 + 0.3, 0.17, 0.3, LOGS, fine); post(q, u, y + h2, y + h2 + 0.34, w + 0.45, 0.36, LOGS, fine); post(q, u, y - 0.36, y, w + 0.45, 0.4, SNOW, fine); rect(q, u - 0.07, u + 0.07, y, y + h2, 0.16, LOGS, fine); };
    if (!end) { const w = Math.max(2, Math.round(q.w / 10)); for (let k = 0; k < w; k++) window_(q.w * (k + 0.5) / w, low + (H - low) * 0.32, 0.75, Math.min(1.9, (H - low) * 0.42)); }
    else { // one door, one window or a shield up in the gable
      const m = q.w / 2; rect(q, m - 1.5, m + 1.5, 0, 4.7, 0.4, door, fine); for (const y of [1.5, 3.6]) rect(q, m - 1.5, m + 1.1, y, y + 0.3, 0.46, C(0x3b4152), fine); for (const k of [-1, 1]) post(q, m + k * 1.75, 0, 4.9, 0.36, 0.62, OAK, fine); post(q, m, 4.9, 5.6, 2.5, 0.75, OAK, fine); post(q, m, 5.6, 6.1, 2.6, 0.95, SNOW, fine);
      if (i === 1) window_(m, H + c.roof * 0.16, 0.8, 1.7); else { const o = at(q, 0.5, H + c.roof * 0.3, 0.34), ax = V(q.n.z, 0, -q.n.x), R = 1.5, P = (a, k, d) => o.clone().addScaledVector(ax, Math.cos(a) * R * k).addScaledVector(q.n, d).add(V(0, Math.sin(a) * R * k, 0)), hub = o.clone().addScaledVector(q.n, -2); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, b = (k + 1) / 8 * 6.283; fine.off([P(a, 1, 0), P(b, 1, 0), P(b, 0.3, 0.32), P(a, 0.3, 0.32)], hub, PAINT[Math.floor(c.tint * 17) % 3], 1); fine.off([P(a, 1.14, 0), P(b, 1.14, 0), P(b, 0.98, 0.12), P(a, 0.98, 0.12)], hub, CREAM, 1); fine.off([P(a, 0.3, 0.32), P(b, 0.3, 0.32), o.clone().addScaledVector(q.n, 0.5)], hub, OAK, 1); } }
    }
  });
  // The roof: a plank underneath, then snow a meter thick with a soft chamfer and a few big waves along the eave.
  const over = 1.15, top = H + c.roof, drop = c.roof / hd * over, X = hw + 0.95, core = V(c.x, H, c.z);
  for (const k of [1, -1]) {
    const E = (u, t, up) => { const n = dir(V(0, hd, 0).add(c.az.clone().multiplyScalar(k * c.roof))); return f(u, H - drop + (c.roof + drop) * t, k * (hd + over) * (1 - t)).addScaledVector(n, up); };
    p.off([E(-X, 0, 0), E(X, 0, 0), E(X, 1, 0), E(-X, 1, 0)], core.clone().setY(H + 99), DARK, 1.3); p.off([E(-X, 0, 0.32), E(X, 0, 0.32), E(X, 1, 0.32), E(-X, 1, 0.32)], core.clone().setY(-99), OAK, 0.8); p.off([E(-X, 0, 0), E(X, 0, 0), E(X, 0, 0.32), E(-X, 0, 0.32)], core, OAK, 1); for (const e of [-1, 1]) p.off([E(e * X, 0, 0), E(e * X, 1, 0), E(e * X, 1, 0.34), E(e * X, 0, 0.34)], core, OAK, 1);
    const m = Math.max(2, Math.round(c.w / 5)), W = hw + 0.7, cut = Array.from({ length: m + 1 }, (_, i) => (i % 2 ? 0.2 : 0.06) + r() * 0.05), u = (i) => -W + 2 * W * i / m, thick = 1.0, ch = 0.4;
    for (let i = 0; i < m; i++) { const a = u(i), b = u(i + 1), ia = i ? a : a + ch, ib = i < m - 1 ? b : b - ch, sl = ch / Math.hypot(hd + over, c.roof + drop); p.off([E(ia, cut[i] + sl, thick), E(ib, cut[i + 1] + sl, thick), E(ib, 1, thick), E(ia, 1, thick)], core.clone().setY(-99), SNOW, 1, true); p.off([E(a, cut[i], thick - ch), E(b, cut[i + 1], thick - ch), E(ib, cut[i + 1] + sl, thick), E(ia, cut[i] + sl, thick)], core, SNOW, 1, true); p.off([E(a, cut[i], 0.3), E(b, cut[i + 1], 0.3), E(b, cut[i + 1], thick - ch), E(a, cut[i], thick - ch)], core, BANK, 1, true); }
    for (const e of [-1, 1]) { const x = e * W, xi = e * (W - ch), t0 = cut[e < 0 ? 0 : m]; p.off([E(x, t0, 0.3), E(x, 1, 0.3), E(x, 1, thick - ch), E(x, t0, thick - ch)], core, BANK, 1, true); p.off([E(x, t0, thick - ch), E(x, 1, thick - ch), E(xi, 1, thick), E(xi, t0, thick)], core, SNOW, 1, true); }
  }
  if (c.kind === 'store' || c.tint < 0.55) for (const e of [-1, 1]) beast(f(e * (hw + 0.3), top + 0.7, 0), c.ax.clone().multiplyScalar(e), c.kind === 'store' ? 2 : 1.6); 
}

// --- hero: the same joints under a bigger head and helmet, one bell of a coat, mitts and big boots -----------------
export function simpleHero({ skin, j, mirror, limb: around, C: K, hex, ngon, HORN }) {
  const P = (x, y, z) => j.pelvis.clone().add(V(x, y, z)), S = 1.42, N = j.neck, h = (x, y, z) => N.clone().add(V(x, y, z).multiplyScalar(S)), W = { head: 1 }, chest = { chest: 1 };
  const PLUM = C(0x8f4fc0), DEEP = C(0x5b3a94), FUR = C(0xfaf1dd), ORANGE = C(0xff8427), GOLD = C(0xffc04a), STEEL = C(0x7f94c4), SKIN = C(0xffb48a), HAIR = C(0xf4c052), LEATHER = C(0x8a4f38), PANTS = C(0x47508c), HORNS = C(0xffeec4);
  const oval = (y, a, b, w, dz = 0, n = 8) => ({ w, pts: ngon(n, a, b, 0, dz, 0.5).map(([x, z]) => P(x, y, z)) });
  const skirt = (y, a, b, k) => { const pts = ngon(8, a, b, 0, 0, 0.5).map(([x, z]) => P(x, y, z)); return { pts, mid: { pelvis: 1 }, w: pts.map((v) => ({ pelvis: 1 - k, [v.x < 0 ? 'thighL' : 'thighR']: k })) }; };
  skin.loft([oval(0.47, 0.1, 0.085, chest), oval(0.4, 0.172, 0.13, chest), oval(0.24, 0.15, 0.125, chest), oval(0.09, 0.125, 0.112, { pelvis: 0.5, chest: 0.5 })], () => PLUM); // chest
  skin.loft([oval(0.1, 0.142, 0.128, { pelvis: 0.6, chest: 0.4 }), oval(0.03, 0.15, 0.135, { pelvis: 1 })], () => LEATHER); // belt
  skin.loft([skirt(0.04, 0.14, 0.125, 0), skirt(-0.13, 0.225, 0.195, 0.7)], () => PLUM); skin.loft([skirt(-0.11, 0.245, 0.215, 0.75), skirt(-0.19, 0.25, 0.22, 0.88)], () => FUR);
  skin.loft([oval(0.4, 0.16, 0.135, chest, 0.01), oval(0.45, 0.2, 0.165, chest, 0.01), oval(0.51, 0.185, 0.155, chest, 0.01), oval(0.55, 0.12, 0.105, chest, 0.01)], () => ORANGE); // a big scarf
  skin.spike([P(-0.1, 0.44, 0.16), P(0.1, 0.44, 0.16), P(0.09, 0.4, 0.08), P(-0.09, 0.4, 0.08)], P(0, 0.2, 0.185), chest, ORANGE); // its corner, down her back
  // Head: a plain wedge of a face, two dark dots for eyes, and hair as one shape under the helmet.
  const ring = (y, a, b, dz = 0, n = 8) => ({ w: W, pts: ngon(n, a, b, 0, dz, 0.5).map(([x, z]) => h(x, y, z)) });
  skin.loft([ring(0.02, 0.04, 0.05, -0.02), ring(0.085, 0.088, 0.098, -0.008), ring(0.21, 0.1, 0.11)], () => SKIN); skin.spike([h(-0.012, 0.15, -0.106), h(0.012, 0.15, -0.106), h(0.02, 0.105, -0.108), h(-0.02, 0.105, -0.108)], h(0, 0.112, -0.14), W, SKIN);
  for (const k of [-1, 1]) skin.loft([-0.09, -0.106].map((z) => ({ w: W, pts: ngon(6, 0.0115, 0.0165, k * 0.052, 0.137).map(([x, y]) => h(x, y, z)) })), () => C(0x2a2233));
  skin.patch([h(-0.02, 0.083, -0.112), h(0.02, 0.083, -0.112), h(0.011, 0.073, -0.111), h(-0.011, 0.073, -0.111)], W, C(0x9c4a44), h(0, 0.08, 0)); // mouth
  skin.loft([ring(0.06, 0.07, 0.04, 0.07), ring(0.12, 0.1, 0.066, 0.05), ring(0.2, 0.106, 0.07, 0.045)], () => HAIR); for (const k of [-1, 1]) skin.lock(h(k * 0.092, 0.185, -0.055), 0.2, 0.045, 0.035, V(k * 0.16, -1, 0.05), W, () => HAIR); // hair behind, and a lock down each side of her face
  const cap = (y, a, b, tip = 0.24) => { const q = ring(y, a, b); q.pts.forEach((v) => { v.y -= (v.z - N.z) * tip; }); return q; }; skin.loft([cap(0.165, 0.128, 0.142), cap(0.2, 0.131, 0.145)], () => GOLD); skin.loft([cap(0.195, 0.123, 0.137), cap(0.285, 0.112, 0.122, 0.12), cap(0.35, 0.06, 0.066, 0)], () => STEEL); // lower at the back skin.spike(ngon(8, 0.05, 0.055, 0, 0.008, 0.5).map(([x, z]) => h(x, 0.35, z)), h(0, 0.4, 0.008), W, GOLD);
  for (const y of [0]) skin.loft([[-0.02, 0.2], [0.02, 0.2]].map(([x]) => ({ w: W, pts: [h(x, 0.235, -0.15), h(x, 0.155, -0.152), h(x, 0.155, -0.136), h(x, 0.235, -0.13)] })), () => GOLD); // nose guard
  for (const k of [-1, 1]) { const line = new THREE.CatmullRomCurve3(HORN.map(([x, y, z]) => V((x * 1.12 + 0.012) * k, y * 1.02, z))), horn = (u, r) => { const c = line.getPoint(u), d = line.getTangent(u), a = V(0, 0, 1), b = d.clone().cross(a).normalize(); return { w: W, pts: ngon(5, r, r).map(([x, y]) => { const v = c.clone().addScaledVector(b, x * k).addScaledVector(a, y); return h(v.x, v.y, v.z); }) }; }; skin.loft([horn(0, 0.05), horn(0.38, 0.044), horn(0.72, 0.03), horn(1, 0.004)], () => HORNS); skin.loft([horn(0.05, 0.056), horn(0.2, 0.054)], () => GOLD); }
  const braid = (t, r) => ({ w: t < 0.3 ? W : { head: 0.3, chest: 0.7 }, pts: ngon(6, r, r * 0.85).map(([x, z]) => h(x, 0.12 - t * 0.3, 0.125 + 0.05 * Math.sin(t * 2.4) + z)) }); // one thick plait and a tuft
  skin.loft([braid(0, 0.052), braid(0.3, 0.044), braid(0.55, 0.036), braid(0.78, 0.026)], () => HAIR); skin.loft([braid(0.77, 0.026), braid(0.84, 0.026)], () => ORANGE); skin.loft([braid(0.84, 0.022), braid(0.94, 0.036), braid(1.08, 0.004)], () => HAIR);
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? -1 : 1, J = (q) => j[q + s], limb = (a, b, t, x, y, w, df = 0) => around(a.clone().lerp(b, t), b.clone().sub(a).normalize(), k, hex(x, y, df), w), U = 'upperArm' + s, F = 'foreArm' + s, H = 'hand' + s, T = 'thigh' + s, Q = 'shin' + s, X = 'foot' + s, sh = J('shoulder'), el = J('elbow'), wr = J('wrist'), hip = J('hip'), kn = J('knee'), an = J('ankle');
    skin.loft([limb(sh, el, -0.3, 0.05, 0.06, { chest: 0.7, ['collar' + s]: 0.3 }), limb(sh, el, 0.02, 0.08, 0.084, { ['collar' + s]: 0.6, [U]: 0.4 }), limb(sh, el, 0.97, 0.056, 0.058, { [U]: 0.5, [F]: 0.5 }), limb(el, wr, 0.7, 0.056, 0.058, { [F]: 1 })], () => PLUM); skin.loft([limb(el, wr, 0.62, 0.075, 0.077, { [F]: 1 }), limb(el, wr, 0.95, 0.078, 0.08, { [F]: 1 })], () => FUR);
    const d = dir(wr.clone().sub(el)), fist = (t, a, b) => around(wr.clone().addScaledVector(d, t), d, k, ngon(6, a, b, 0, 0, 0.5), { [H]: 1 }); skin.loft([fist(-0.03, 0.04, 0.045), fist(0.03, 0.056, 0.066), fist(0.1, 0.04, 0.05)], () => LEATHER);
    skin.loft([limb(hip, kn, -0.05, 0.09, 0.095, { pelvis: 0.6, [T]: 0.4 }), limb(hip, kn, 0.3, 0.092, 0.098, { [T]: 1 }), limb(hip, kn, 0.98, 0.064, 0.068, { [T]: 0.5, [Q]: 0.5 }), limb(kn, an, 0.2, 0.06, 0.064, { [Q]: 1 })], () => PANTS);
    skin.loft([limb(kn, an, 0.1, 0.088, 0.094, { [Q]: 1 }), limb(kn, an, 0.32, 0.09, 0.096, { [Q]: 1 })], () => FUR); skin.loft([limb(kn, an, 0.3, 0.074, 0.078, { [Q]: 1 }), limb(kn, an, 1.0, 0.06, 0.066, { [Q]: 0.5, [X]: 0.5 })], () => LEATHER);
    const foot = (z, w, t) => ({ w: { [X]: 1 }, pts: [[-w, -0.08], [-w * 0.75, t - 0.08], [w * 0.75, t - 0.08], [w, -0.08]].map(([x, y]) => an.clone().add(V(x * k, y, z))) }); skin.loft([foot(0.09, 0.055, 0.11), foot(-0.04, 0.066, 0.14), foot(-0.2, 0.066, 0.085), foot(-0.24, 0.04, 0.04)], () => LEATHER);
  }
}

// --- giant: a handful of great blocks of ice. The crown of crystals, the glowing neck and the eyes carry it ---------
export function simpleGiant({ skin, j, look, spot, spotColor, SPIN }) {
  const ICE = C(0x3a80c6), PALE = C(0x7dbbe4), DEEP = C(0x2a5ca8), SNOW = C(0xf4f8fd), P = (x, y, z) => j.pelvis.clone().add(V(x, y, z)), chest = { chest: 1 }, hips = { pelvis: 1 }, [cw, cd] = look.chest;
  // A block: rings of n corners down a line, the same corners all the way, so every side is one long plain face.
  const block = (cuts, col, { n = 6, turn = 0.5, face = V(0, 0, -1), snow = false } = {}) => { const along = dir(cuts[cuts.length - 1][0].clone().sub(cuts[0][0])), f = dir(face.clone().addScaledVector(along, -face.dot(along) + 1e-4)), s = along.clone().cross(f); skin.loft(cuts.map(([p, a, b, w]) => ({ w, pts: Array.from({ length: n }, (_, k) => { const q = (k + turn) / n * 6.283; return p.clone().addScaledVector(s, Math.cos(q) * a).addScaledVector(f, Math.sin(q) * b); }) })), (i) => (snow && i >= cuts.length - 2 ? SNOW : col)); };
  const crystal = (o, aim, len, r, w, col = PALE) => { const d = dir(aim), s = dir(d.clone().cross(V(0.31, 0.17, 0.93))), u = s.clone().cross(d), R = (k, t) => ({ w, pts: Array.from({ length: 5 }, (_, i) => o.clone().addScaledVector(s, Math.cos(i * 1.257) * r * k).addScaledVector(u, Math.sin(i * 1.257) * r * k).addScaledVector(d, len * t)) }), m = R(1, 0.55); skin.loft([R(0.8, -0.15), m], () => col, { capEnd: false }); skin.spike(m.pts, o.clone().addScaledVector(d, len), w, col); };
  block([[P(0, -1.05, 0), 0.6, 0.5, hips], [P(0, 0.1, 0), 1.15, 0.85, hips], [P(0, 0.95, 0), 0.92, 0.72, hips]], DEEP);
  block([[P(0, 0.7, 0), 0.95, 0.75, { pelvis: 0.5, chest: 0.5 }], [P(0, 3.05, -0.05), cw * 1.22, cd * 1.25, chest], [P(0, 3.75, 0.1), cw * 1.02, cd * 1.0, chest], [P(0, 4.05, 0.12), cw * 0.6, cd * 0.66, chest]], ICE, { n: 8, snow: true }); for (const k of [-1, 1]) block([[P(k * cw * 0.3, 1.75, -cd * 0.8), cw * 0.3, 0.2, chest], [P(k * cw * 0.5, 3.0, -cd * 1.12), cw * 0.5, 0.3, chest], [P(k * cw * 0.5, 3.65, -cd * 0.86), cw * 0.42, 0.2, chest]], PALE, { n: 5, turn: 0.25 }); // two plates of a chest // one great wedge of a chest, snow over the shoulders
  const nw = { chest: 0.4, neck: 0.6 }, round = (y, r, w) => ({ w, pts: Array.from({ length: 8 }, (_, i) => { const q = (i + 0.5) / 8 * 6.283; return P(Math.cos(q) * look.neck * r, y, 0.1 + Math.sin(q) * look.neck * r); }) });
  skin.loft([round(4.0, 1.4, chest), round(4.35, 1.2, nw), round(4.9, 1.16, nw), round(5.15, 1.2, { neck: 1 })], (i) => spotColor('neckSpot', [0.6, 1, 0.85][i]));
  const N = j.neck, [fw, fd, fh] = look.head, h = (x, y, z) => N.clone().add(V(x, y, z)), W = { head: 1 }, from = skin.pos.length;
  block([[h(0, 0.25, 0.1), fw * 0.98, fd * 0.92, W], [h(0, 1.0, 0.04), fw * 1.08, fd * 0.98, W], [h(0, fh * 0.86, 0.12), fw * 0.9, fd * 0.86, W], [h(0, fh, 0.16), fw * 0.5, fd * 0.5, W]], ICE, { n: 8 });
  for (const k of [-1, 1]) block([[h(k * 0.02, 0.98, -fd * 1.16), 0.24, 0.2, W], [h(k * fw * 1.16, 1.5, -fd * 0.66), 0.22, 0.17, W]], PALE, { n: 4, face: V(0, 1, 0), turn: 0 }); // one slab of brow, scowling
  for (const k of [-1, 1]) block([[h(k * fw * 0.3, 0.5, -fd * 1.04), 0.13, 0.1, W], [h(k * fw * 1.08, 0.74, -fd * 0.5), 0.17, 0.16, W]], ICE, { n: 4, face: V(0, 1, 0), turn: 0 });
  skin.spike([h(-0.16, 1.02, -fd * 1.02), h(0.16, 1.02, -fd * 1.02), h(0.22, 0.52, -fd * 0.98), h(-0.22, 0.52, -fd * 0.98)], h(0, 0.56, -fd * 1.42), W, PALE);
  for (const [x, z, l, a] of [[0, -0.1, 1.9, 0], [-0.46, 0.06, 1.4, -0.42], [0.46, 0.06, 1.4, 0.42]]) crystal(h(x, fh * 0.8, z), V(a, 1, 0.12), l, 0.34, W); // a crown of three
  for (let i = from; i < skin.pos.length; i += 3) SPIN(V().fromArray(skin.pos, i).sub(N)).add(N).toArray(skin.pos, i);
  for (const s of ['L', 'R']) {
    const k = s === 'L' ? -1 : 1, U = 'upperArm' + s, F = 'foreArm' + s, H = 'hand' + s, T = 'thigh' + s, S = 'shin' + s, X = 'foot' + s, J = (n) => j[n + s], sh = J('shoulder'), el = J('elbow'), wr = J('wrist'), at = (a, b, t) => a.clone().lerp(b, t), o = look.arm * 1.15, fist = Math.max(0.78, look.fist * 1.1);
    block([[at(sh, el, -0.26), o * 1.2, o * 1.3, { chest: 0.85, [U]: 0.15 }], [at(sh, el, 0.08), o * 1.95, o * 1.9, { chest: 0.6, [U]: 0.4 }], [at(sh, el, 0.4), o * 1.15, o * 1.2, { [U]: 1 }]], ICE); block([[at(sh, el, 0.3), o * 0.95, o, { [U]: 1 }], [at(sh, el, 1.0), o * 0.86, o * 0.9, { [U]: 0.6, [F]: 0.4 }]], DEEP);
    block([[at(el, wr, -0.06), o * 0.95, o, { [F]: 0.8, [U]: 0.2 }], [at(el, wr, 0.62), fist * 1.12, fist * 1.12, { [F]: 1 }], [at(el, wr, 0.97), fist * 0.8, fist * 0.8, { [F]: 0.8, [H]: 0.2 }]], ICE);
    for (const [x, l, a] of [[0.0, 2.7, 0.3], [0.5, 2.3, 0.75], [0.95, 1.6, 1.35]]) crystal(sh.clone().add(V(k * (x - 0.1), 0.35, 0.05)), V(k * a, 1, 0.12), l, 0.42, { chest: 0.85, [U]: 0.15 });
    const d = dir(j['fingers' + s].clone().sub(wr)), out = dir(d.clone().cross(V(0, 0, -1))); if (out.x * k < 0) out.negate(); const g = Math.max(1, look.fist * 1.25), q = (a, b, c) => wr.clone().addScaledVector(d, a).addScaledVector(out, b).add(V(0, 0, -c)), wh = { [H]: 1 };
    block([[q(-0.05, 0, 0), 0.3 * g, 0.42 * g, wh], [q(0.88 * g, 0, 0), 0.3 * g, 0.6 * g, wh]], ICE);
    const digit = (i, a, b, c, r) => { const A = `digit${s}${i}a`, B = `digit${s}${i}b`; Object.assign(j, { [A]: a, [A + 'End']: b, [B]: b, [B + 'End']: c }); block([[at(a, b, -0.2), r, r, { [A]: 1 }], [at(a, b, 1), r * 1.05, r * 1.05, { [A]: 1 }]], ICE, { n: 5 }); block([[at(b, c, -0.1), r * 1.02, r * 1.02, { [B]: 1 }], [at(b, c, 1), r * 0.5, r * 0.5, { [B]: 1 }]], PALE, { n: 5 }); };
    for (let i = 0; i < 3; i++) { const c = (0.38 - i * 0.38) * g, len = (i === 1 ? 0.56 : 0.5) * g; digit(i, q(0.8 * g, 0, c), q(0.8 * g + len, 0, c * 1.1), q(0.8 * g + len * 1.95, 0, c * 1.12), 0.2 * g); } digit(3, q(0.2 * g, -0.03, 0.34 * g), q(0.52 * g, -0.1, 0.72 * g), q(0.95 * g, -0.12, 0.92 * g), 0.21 * g); j['palm' + s] = { d, out, g };
    for (const e of [1, -1]) spot('hand' + s, at(el, wr, 0.8).addScaledVector(out, e * fist * 0.92), out.clone().multiplyScalar(e), d.clone().negate(), look.fist * 0.42, 0.52, { [F]: 1 }, 0);
    const hip = J('hip'), kn = J('knee'), an = J('ankle'), l = look.leg * 1.12;
    block([[at(hip, kn, -0.06), l * 1.0, l * 1.05, { pelvis: 0.5, [T]: 0.5 }], [at(hip, kn, 0.35), l * 1.24, l * 1.26, { [T]: 1 }], [at(hip, kn, 1.02), l * 0.84, l * 0.88, { [T]: 0.7, [S]: 0.3 }]], DEEP); block([[at(kn, an, -0.08), l * 0.98, l * 1.04, { [S]: 0.8, [T]: 0.2 }], [at(kn, an, 0.35), l * 1.12, l * 1.12, { [S]: 1 }], [at(kn, an, 0.97), l * 0.78, l * 0.82, { [S]: 0.7, [X]: 0.3 }]], ICE);
    spot('calf' + s, at(kn, an, 0.58).add(V(0, 0, l * 0.96)), V(0, 0, 1), V(0, 1, 0), l * 0.42, 0.78, { [S]: 1 }, 0);
    const wf = { [X]: 1 }, foot = (z, w, t) => ({ w: wf, pts: [[-w, -0.53], [-w * 0.8, t - 0.53], [w * 0.8, t - 0.53], [w, -0.53]].map(([x, y]) => an.clone().add(V(x * k, y, z))) }); skin.loft([foot(0.8, l * 0.75, 0.7), foot(0, l * 1.05, 1.1), foot(-1.5, l * 1.1, 0.45)], () => PALE);
  }
}
