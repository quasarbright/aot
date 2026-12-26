// Mocks only: left axes that are also the hook. Nothing in the game loads this file.
// Every model points like the game's axe: the haft runs down -Z to the head, the sharp side is -Y, the hand is at 0.
import { THREE, V, dir } from '/src/math.js';
import { Skin } from '/src/art/body.js';
import { poly } from '/src/art/look.js';
import { stowed } from '/src/art/hook.js';

const C = Object.fromEntries(Object.entries({ belt: 0x6b4830, wood: 0xb67c4a, woodDark: 0x8a5a36, steel: 0xc3d0dc, steelDark: 0x66748a, iron: 0x3b4152, edge: 0xffb14a, scarf: 0xff8a2a, ring: 0xff7a1f, rope: 0xd8452c, bone: 0xf0e2c4 }).map(([k, v]) => [k, new THREE.Color(v)]));
const W = { a: 1 }, solid = (draw) => { const s = new Skin(['a']); draw(s); const m = new THREE.Mesh(s.geometry(), poly({ rim: 0.5 })); m.castShadow = m.receiveShadow = true; return m; };
const at = (z, pts) => ({ w: W, pts: pts.map(([x, y]) => V(x, y, z)) }), bar = (s, z0, z1, x, y, c, dy = 0) => s.loft([z0, z1].map((z) => at(z, [[-x, -y + dy], [x, -y + dy], [x, y + dy], [-x, y + dy]])), () => c);
const ngon = (n, r) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });

// A blade from three lines of [y, z]: where it leaves the head, where the grinding starts, and the cutting edge. `x` shifts it sideways.
function blade(s, inner, mid, outer, { x = 0, thick = 0.022, edgeX = x } = {}) {
  const n = inner.length, ring = (a, b, ta, tb, xb = x) => a.map(([y, z], i) => ({ w: W, pts: [V(x - ta(i), y, z), V(x + ta(i), y, z), V(xb + tb(i), b[i][0], b[i][1]), V(xb - tb(i), b[i][0], b[i][1])] }));
  const thin = (i) => thick * (0.45 + 0.1 * (1 - i / n)), full = (i) => thick * (1 - 0.45 * i / (n - 1));
  s.loft(ring(inner, mid, full, thin), (i, k) => C.steelDark.clone().multiplyScalar(k % 2 ? 0.95 : i % 2 ? 1.02 : 1.14));
  s.loft(ring(mid, outer, thin, () => 0.0012, edgeX), () => C.edge);
}
// A toothed ice pick down a spine of [y, z, depth], like the ones on today's hook, ending in an orange point.
function pick(s, spine, tip, teeth = [], wide = 0.024) {
  const inn = (i) => { const a = spine[Math.max(0, i - 1)], b = spine[i + 1] || tip, d = dir(V(0, b[0] - a[0], b[1] - a[1])); return [-d.z, d.y].map((v) => v * Math.sign(-d.z * -1 || 1) || 0) && (() => { const c = [d.z, -d.y]; return c[1] < 0 ? [-c[0], -c[1]] : c; })(); };
  const rings = spine.map(([y, z, h], i) => { const [iy, iz] = inn(i), t = wide - i * 0.0025; return { w: W, pts: [V(-t, y, z), V(t, y, z), V(t * 0.5, y + iy * h, z + iz * h), V(-t * 0.5, y + iy * h, z + iz * h)] }; });
  s.loft(rings, (i, k) => (k === 0 ? C.steel : k === 2 ? C.steelDark : i % 2 ? C.steel : C.steel.clone().multiplyScalar(0.86))); s.spike(rings.at(-1).pts, V(0, ...tip), W, C.edge);
  for (const i of teeth) { const [y, z, h] = spine[i], [iy, iz] = inn(i), ny = iz, nz = -iy, c = (u, v, x = 0) => V(x, y + iy * u + ny * v, z + iz * u + nz * v); s.spike([c(h * 0.7, -0.032, -0.01), c(h * 0.7, -0.032, 0.01), c(h * 0.7, 0.032, 0.01), c(h * 0.7, 0.032, -0.01)], c(h + 0.055, 0.012), W, C.steel); }
}
const ringAt = (s, z, r = 0.05) => { const p = (i, q, x) => { const a = i / 8 * Math.PI * 2; return V(x, Math.cos(a) * q, z + Math.sin(a) * q); }; for (let i = 0; i < 8; i++) s.loft([i, i + 1].map((n) => ({ w: W, pts: [p(n, r * 0.55, -0.016), p(n, r, -0.016), p(n, r, 0.016), p(n, r * 0.55, 0.016)] })), () => C.ring); };
// The same haft as her other axe, with an iron cap and a ring for the rope at the end of it.
function haft(s, top = -0.9, ring = 0.175) {
  bar(s, top, -0.08, 0.0145, 0.021, C.wood); bar(s, -0.07, 0.1, 0.018, 0.022, C.belt); bar(s, 0.1, 0.13, 0.025, 0.031, C.iron); for (const z of [-0.2, -0.24]) bar(s, z - 0.018, z, 0.0175, 0.024, C.scarf);
  if (ring) ringAt(s, ring);
}
const spike = (s, z, tip, r = 0.03) => { bar(s, z - 0.03, z + 0.03, r, r * 1.15, C.iron); s.spike([V(-r * 0.75, -r * 0.9, z - 0.03), V(r * 0.75, -r * 0.9, z - 0.03), V(r * 0.75, r * 0.9, z - 0.03), V(-r * 0.75, r * 0.9, z - 0.03)], V(0, 0, tip), W, C.steel); };
// The bearded blade: its lower corner runs back along the haft into a point, with a gap you could hook a shield rim in.
const BEARD = { inner: [[-0.03, -0.9], [-0.03, -0.82], [-0.035, -0.74], [-0.125, -0.665], [-0.185, -0.585], [-0.215, -0.49]], mid: [[-0.12, -0.965], [-0.18, -0.875], [-0.215, -0.775], [-0.235, -0.67], [-0.24, -0.58], [-0.226, -0.47]], outer: [[-0.13, -1.025], [-0.222, -0.92], [-0.274, -0.8], [-0.292, -0.675], [-0.28, -0.56], [-0.232, -0.43]] };
// A slimmer, more hooked one: a claw with an edge all along the outside. Three of these make a grapple.
const CLAW = { inner: [[-0.03, -0.9], [-0.03, -0.81], [-0.1, -0.76], [-0.175, -0.69], [-0.225, -0.59], [-0.245, -0.47]], mid: [[-0.12, -0.945], [-0.2, -0.87], [-0.25, -0.775], [-0.278, -0.67], [-0.28, -0.56], [-0.258, -0.43]], outer: [[-0.14, -1.0], [-0.24, -0.915], [-0.303, -0.8], [-0.333, -0.675], [-0.326, -0.54], [-0.262, -0.375]] };
const scaled = (b, k, z = -0.8) => Object.fromEntries(Object.entries(b).map(([n, pts]) => [n, pts.map(([y, q]) => [y * k, z + (q - z) * k])]));

const group = (parts, more) => Object.assign(new THREE.Group().add(...parts), more);
// name, how it sits when stuck ('nose': head on, 'pick': by its back pick), how deep, and where the rope is tied.
export const MAKE = {
  anchor: () => group([solid((s) => {
    haft(s); bar(s, -0.9, -0.7, 0.03, 0.042, C.iron); blade(s, BEARD.inner, BEARD.mid, BEARD.outer);
    pick(s, [[0.03, -0.86, 0.1], [0.15, -0.885, 0.1], [0.245, -0.835, 0.085], [0.3, -0.74, 0.065], [0.318, -0.63, 0.045]], [0.31, -0.5], [1, 2, 3]); spike(s, -0.92, -1.15);
  })], { how: 'nose', nose: -1.15, sink: 0.3, ring: 0.21 }),
  ice: () => group([solid((s) => {
    haft(s); bar(s, -0.9, -0.71, 0.03, 0.042, C.iron); const b = scaled(BEARD, 0.94); blade(s, b.inner, b.mid, b.outer);
    pick(s, [[0.03, -0.87, 0.12], [0.17, -0.885, 0.1], [0.3, -0.85, 0.08], [0.41, -0.785, 0.06]], [0.53, -0.68], [1, 2, 3]);
  })], { how: 'pick', bite: [0.53, -0.68], sink: 0.09, ring: 0.21 }),
  fan: () => {
    const core = solid((s) => { haft(s); s.loft([-0.93, -0.9, -0.7, -0.67].map((z, i) => at(z, ngon(8, i % 3 ? 0.05 : 0.036))), (i) => (i === 1 ? C.iron : C.steelDark)); for (const z of [-0.875, -0.725]) s.loft([z - 0.012, z + 0.012].map((q) => at(q, ngon(8, 0.056))), () => C.ring); spike(s, -0.94, -1.13, 0.026); });
    const leaves = [0, 1, 2].map((i) => { const b = CLAW, x = (i - 1) * 0.0145, g = new THREE.Group(); g.add(solid((s) => { blade(s, b.inner, b.mid, b.outer, { x, thick: 0.0075, edgeX: (i - 1) * 0.002 }); for (const [y, z, dy, dz] of [[-0.15, -0.715, 0.035, 0.05], [-0.208, -0.625, 0.045, 0.035], [-0.238, -0.52, 0.045, 0.02]]) s.spike([V(x - 0.006, y - 0.012, z - 0.035), V(x + 0.006, y - 0.012, z - 0.035), V(x + 0.006, y - 0.012, z + 0.03), V(x - 0.006, y - 0.012, z + 0.03)], V(x, y + dy, z + dz), W, C.steel); })); return g; });
    const g = group([core, ...leaves], { how: 'nose', nose: -1.13, sink: 0.27, ring: 0.21 }); g.open = (u) => leaves.forEach((l, i) => { l.rotation.z = (i - 1) * u * Math.PI * 2 / 3; }); g.open(0); return g;
  },
  // A hook for a hand, today's own, with a blade on a rail under the wrist: forward it's an axe, slid back it lies along her forearm.
  arm: () => {
    const cup = socket(), claw = new THREE.Group(), hook = stowed(), blades = new THREE.Group(), z = 0.36, m = (p) => p.map(([y, q]) => [y * 0.76, -0.8 + z + (q + 0.8) * 0.76]);
    hook.scale.setScalar(0.42); hook.rotation.y = Math.PI; claw.add(hook); claw.position.z = -0.3;
    blades.add(solid((s) => { bar(s, 0.17, -0.55, 0.019, 0.028, C.iron); bar(s, -0.54, -0.34, 0.03, 0.04, C.iron); blade(s, m(BEARD.inner), m(BEARD.mid), m(BEARD.outer)); s.spike([V(-0.018, -0.026, -0.55), V(0.018, -0.026, -0.55), V(0.018, 0.026, -0.55), V(-0.018, 0.026, -0.55)], V(0, -0.01, -0.68), W, C.steel);  }));
    blades.position.set(0, -0.135, -0.09); const lug = solid((s) => { for (const q of [-0.1, 0.05]) { bar(s, q - 0.022, q + 0.022, 0.03, 0.049, C.steelDark, -0.105); bar(s, q - 0.01, q + 0.01, 0.033, 0.052, C.ring, -0.105); } });
    const g = group([cup, lug, claw, blades], { claw, own: true }); g.open = (u) => { blades.position.z = -0.09 + 0.33 * u; }; g.open(0); return g;
  },
};
// Her new forearm: a carved wooden socket laced over what's left of her arm, bound in iron, with the rope wound round the end. -Z is toward the hand.
export const socket = () => solid((s) => {
  const cup = (z, r, ry = r) => at(z, ngon(8, 1).map(([x, y]) => [x * r, y * ry]));
  s.loft([cup(0.2, 0.066), cup(0.12, 0.068), cup(-0.02, 0.058), cup(-0.06, 0.054)], (i, k) => (k % 2 ? C.wood : C.wood.clone().multiplyScalar(0.86)));
  for (const [z, r, c] of [[0.17, 0.073, C.belt], [0.09, 0.071, C.belt], [0.02, 0.066, C.iron]]) s.loft([cup(z + 0.016, r), cup(z - 0.016, r)], () => c);
  for (let i = 0; i < 4; i++) s.loft([cup(-0.052 - i * 0.02, 0.05), cup(-0.062 - i * 0.02, 0.062), cup(-0.072 - i * 0.02, 0.05)], () => (i % 2 ? C.rope : C.rope.clone().multiplyScalar(0.82)));
  s.loft([cup(-0.13, 0.06), cup(-0.165, 0.052)], () => C.iron);
});
// The pick, 2026-12-26: the three blades as a prosthetic right arm. `wrist` puts them where her hand would be, `shaft` on a short handle.
// Everything is measured from her wrist, so the part that flies sits in the socket without moving.
export const ARMS = Object.fromEntries([['wrist', 0.5, 1.04], ['shaft', 0.2, 1]].map(([name, lift, k]) => [name, () => {
  const c = -0.8 + lift, m = (p) => p.map(([y, q]) => [y * k, c + (q + 0.8) * k]), b = Object.fromEntries(Object.entries(CLAW).map(([n, p]) => [n, m(p)]));
  const core = solid((s) => {
    s.loft([at(-0.12, ngon(8, 0.03)), at(-0.2, ngon(8, 0.03))], () => C.iron); ringAt(s, -0.1, 0.04);
    if (name === 'shaft') { s.loft([-0.17, c + 0.1].map((z) => at(z, ngon(8, 0.027))), () => C.wood); for (const z of [-0.26, -0.3]) s.loft([z - 0.01, z + 0.01].map((q) => at(q, ngon(8, 0.034))), () => C.scarf); }
    s.loft([c + 0.12, c + 0.1, c - 0.1, c - 0.13].map((z, i) => at(z, ngon(8, i % 3 ? 0.052 : 0.036))), (i) => (i === 1 ? C.iron : C.steelDark)); for (const z of [c + 0.075, c - 0.075]) s.loft([z - 0.012, z + 0.012].map((q) => at(q, ngon(8, 0.058))), () => C.ring); spike(s, c - 0.14, c - 0.33, 0.026);
  });
  const leaves = [0, 1, 2].map((i) => { const x = (i - 1) * 0.0145, g = new THREE.Group(); g.add(solid((s) => { blade(s, b.inner, b.mid, b.outer, { x, thick: 0.0075, edgeX: (i - 1) * 0.002 }); for (const [y, z, dy, dz] of [[-0.15, -0.715, 0.035, 0.05], [-0.208, -0.625, 0.045, 0.035], [-0.238, -0.52, 0.045, 0.02]]) { const [[Y, Z]] = m([[y, z]]); s.spike([V(x - 0.006, Y - 0.012, Z - 0.035), V(x + 0.006, Y - 0.012, Z - 0.035), V(x + 0.006, Y - 0.012, Z + 0.03), V(x - 0.006, Y - 0.012, Z + 0.03)], V(x, Y + dy, Z + dz), W, C.steel); } })); return g; });
  const g = group([core, ...leaves], { nose: c - 0.33, sink: 0.27, ring: -0.1 }); g.open = (u) => leaves.forEach((l, i) => { l.rotation.z = (i - 1) * u * Math.PI * 2 / 3; }); g.open(0); return g;
}]));
export const rope = () => new THREE.MeshLambertMaterial({ color: 0xc8321e, flatShading: true });
