// How a giant's arm can move. Each arm is four angles: where the upper arm points (up, back), how far it is rolled about its own
// length, and how far the elbow is bent. Those angles have a person's limits, and only they move, each at a speed a giant could
// manage. So an arm can't jump, bend the wrong way or cut a corner: to get from over the shoulder to under it, it has to come
// round the side. Bodies, heads, legs and the other arm push it away.
// Everything here is in the space of the torso, for a right arm (x outward). A left arm is the mirror image.
import { V, clamp, clamp01, lerp } from './math.js';

const D = Math.PI / 180, N = 4;
// What an arm is made of and what it can't go through. `solid`: ellipsoids [center, radii].
export const rig = (o) => ({ fat: 0.45, rise: 0.35, ...o });

// The limits of a shoulder and an elbow. Changes `c`.
export function limit(c) {
  c[0] = clamp(c[0], -103 * D, 78 * D);
  const up = clamp01((c[0] + 45 * D) / (105 * D)); c[1] = clamp(c[1], -118 * D, lerp(52, 34, up) * D);
  const r = Math.hypot(c[0], c[1]), most = 112 * D; if (r > most) { c[0] *= most / r; c[1] *= most / r; }
  c[2] = clamp(c[2], -115 * D, lerp(92, 155, clamp01((c[0] + 25 * D) / (55 * D))) * D); c[3] = clamp(c[3], 6 * D, 146 * D); return c;
}
// How far past its limits an arm is.
export function strain(c) { const l = limit([...c]); return l.reduce((s, v, i) => s + Math.abs(v - c[i]), 0); }

// Joints from angles. The shoulder itself rides up and back with the arm.
export function place(R, c, curl = 0) {
  const [a, b, t, e] = c, r = Math.hypot(a, b), s = r > 1e-6 ? Math.sin(r) / r : 1, ux = Math.cos(r), uy = a * s, uz = b * s, m = 1 / (1 + ux);
  // -z and y, carried along as x swings to the upper arm
  const fx = uz * m * (1 + ux), fy = uz * m * uy, fz = -1 + uz * m * uz, gx = -uy * m * (1 + ux), gy = 1 - uy * m * uy, gz = -uy * m * uz, ct = Math.cos(t), st = Math.sin(t);
  const nx = fx * ct + gx * st, ny = fy * ct + gy * st, nz = fz * ct + gz * st, ce = Math.cos(e), se = Math.sin(e);
  const lift = clamp01(a / (70 * D) + 0.35), sh = V(R.shoulder.x - 0.3 * R.rise * lift, R.shoulder.y + R.rise * lift, R.shoulder.z + 0.35 * R.rise * clamp(b / (50 * D), -1.4, 1));
  const el = V(sh.x + ux * R.upper, sh.y + uy * R.upper, sh.z + uz * R.upper), f = V(ux * ce + nx * se, uy * ce + ny * se, uz * ce + nz * se), palm = V(nx * ce - ux * se, ny * ce - uy * se, nz * ce - uz * se);
  const wr = el.clone().addScaledVector(f, R.fore), g = f.clone().addScaledVector(palm, 0.75 * curl).normalize();
  return { shoulder: sh, elbow: el, wrist: wr, fingers: wr.clone().addScaledVector(g, R.hand), palm, along: f, upper: V(ux, uy, uz), bend: V(nx, ny, nz) };
}

const inside = (p, r, c, q) => { const x = (p.x - c.x) / q.x, y = (p.y - c.y) / q.y, z = (p.z - c.z) / q.z, k = Math.hypot(x, y, z), g = Math.hypot(x / q.x, y / q.y, z / q.z); return r - (g > 1e-6 ? k * (k - 1) / g : -Math.min(q.x, q.y, q.z)); };
const near = (p, a, b) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = x * x + y * y + z * z, t = l > 1e-9 ? clamp01(((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / l) : 0; return Math.hypot(p.x - a.x - x * t, p.y - a.y - y * t, p.z - a.z - z * t); };
// Points along an arm, with how thick it is there: [point, thickness, how far along].
function beads(R, j) {
  const m = (a, b, t) => V(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)), f = R.fat;
  return [[m(j.shoulder, j.elbow, 0.68), f * 0.55, 0], [m(j.shoulder, j.elbow, 0.86), f * 0.8, 0], [j.elbow, f, 1], [m(j.elbow, j.wrist, 0.33), f, 1], [m(j.elbow, j.wrist, 0.67), f, 1], [j.wrist, f, 1], [m(j.wrist, j.fingers, 0.5), f, 2], [j.fingers, f * 0.6, 2]];
}
// How deep the arm is in anything: the deepest, and all of it together. `rods`: [a, b, radius, allowed], round things in its way such as the head, legs and the other arm.
export function depth(R, c, rods, curl = 0, j = place(R, c, curl)) {
  let worst = 0, sum = 0;
  for (const [p, r, part] of beads(R, j)) {
    const hit = (d) => { if (d > 0) { sum += d; if (d > worst) worst = d; } };
    for (const [at, size] of R.solid) hit(inside(p, r, at, size));
    for (const [a, b, q, hand] of rods) if (!(hand && part === 2)) hit(r + q - near(p, a, b));
  }
  return { worst, sum };
}

// The most natural way to put the wrist at `to`, starting from the angles `was`.
// `zone`: 1 to come over the shoulder, -1 to come under it, 0 for whichever is easier.
export function solve(R, to, was, rods = [], curl = 0, zone = 0) {
  let best = null; const sh = place(R, was).shoulder;
  for (let round = 0; round < 2; round++) {
    const d = V(to.x - sh.x, to.y - sh.y, to.z - sh.z), l0 = d.length() || 1e-3, l = clamp(l0, Math.sqrt(R.upper ** 2 + R.fore ** 2 + 2 * R.upper * R.fore * Math.cos(146 * D)), (R.upper + R.fore) * 0.998), x = (R.upper ** 2 - R.fore ** 2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, R.upper ** 2 - x * x));
    d.divideScalar(l0); const s = V(0, -1, 0.02).addScaledVector(d, d.y - 0.02 * d.z), sl = s.length(); if (sl < 0.05) s.set(1, 0, 0).addScaledVector(d, -d.x); s.normalize(); const q = d.clone().cross(s); // s: elbow down
    best = null;
    const tryAt = (w) => {
      const k = Math.cos(w), n = Math.sin(w), ex = d.x * x + (s.x * k + q.x * n) * h, ey = d.y * x + (s.y * k + q.y * n) * h, ez = d.z * x + (s.z * k + q.z * n) * h;
      const c = angles(R, V(ex / R.upper, ey / R.upper, ez / R.upper), V((d.x * l - ex) / R.fore, (d.y * l - ey) / R.fore, (d.z * l - ez) / R.fore)); if (!c) return;
      const over = strain(c), g = limit([...c]), hit = depth(R, g, rods, curl), far = turnTo(was, g);
      const w0 = place(R, g).wrist, cost = 0.7 * w0.distanceTo(to) + 1.5 * over + 5 * hit.sum + 0.22 * ey / R.upper + 0.1 * Math.abs(g[2]) + 0.12 * far + (zone > 0 ? 4 * Math.max(0, 0.75 - g[0]) + 4 * Math.max(0, 1.1 - g[2]) : zone < 0 ? 3 * Math.max(0, g[0] + 0.1) : 0); if (!best || cost < best.cost) best = { cost, c: g, w, over, hit: hit.worst };
    };
    for (let i = 0; i < 20; i++) tryAt(i * Math.PI / 10); if (!best) return { c: [...was], miss: 9 };
    for (let step = Math.PI / 20; step > 0.02; step /= 2) { const w = best.w; tryAt(w - step); tryAt(w + step); }
    sh.copy(place(R, best.c).shoulder);
  }
  const c = best.c; free(R, c, rods, curl, 6); return { c, miss: place(R, c).wrist.distanceTo(to) };
}
// Angles from the way the two bones point.
function angles(R, u, f) {
  const ux = clamp(u.x, -1, 1); if (ux < -0.97) return null; const r = Math.acos(ux), s = Math.sin(r), k = s > 1e-5 ? r / s : 1, m = 1 / (1 + ux), ce = clamp(u.dot(f), -1, 1);
  const n = f.clone().addScaledVector(u, -ce), F = V(u.z, u.z * m * u.y, -1 + u.z * m * u.z), G = V(-u.y, 1 - u.y * m * u.y, -u.y * m * u.z);
  return [u.y * k, u.z * k, n.length() > 0.02 ? Math.atan2(n.dot(G), n.dot(F)) : 0, Math.acos(ce)];
}
const turnTo = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], 0.6 * (a[2] - b[2]), 0.6 * (a[3] - b[3]));
// Eases an arm out of whatever it is touching, by the smallest turn that does it. Changes `c`.
export function free(R, c, rods, curl = 0, tries = 4) {
  for (let i = 0; i < tries; i++) {
    const now = depth(R, c, rods, curl); if (now.worst < 0.02) return now.worst; const g = []; let gg = 0;
    for (let k = 0; k < N; k++) { const o = [...c]; o[k] += 0.02; const v = (depth(R, o, rods, curl).sum - now.sum) / 0.02; g.push(v); gg += v * v; }
    if (gg < 1e-6) return now.worst; const s = Math.min(now.sum / gg, 0.12 / Math.sqrt(gg)); for (let k = 0; k < N; k++) c[k] -= g[k] * s; limit(c);
  }
  return depth(R, c, rods, curl).worst;
}

// Places an arm can always pass through on its way round: hanging out to the side, straight out, raised, low in front, high in front.
const WAYS = [[-38, 12, -10, 35], [0, -5, 25, 45], [42, -8, 85, 75], [-55, -48, 0, 55], [8, -65, 30, 50]].map((w) => w.map((v) => v * D));
const blocked = (R, a, b, rods, slack) => { let worst = 0; for (let i = 1; i < 8; i++) { const u = i / 8, d = depth(R, a.map((v, k) => lerp(v, b[k], u)), rods).worst; if (d > slack) worst = Math.max(worst, d - slack); } return worst; };

export const arm = (c = [-81.7 * D, 8.5 * D, 0.5 * D, 32.3 * D]) => ({ c: [...c], v: [0, 0, 0, 0], via: null, goal: [...c] });
// One step toward putting the wrist at `to`. `quick`: how eager the arm is, in 1/seconds.
export function move(R, A, to, quick, dt, rods = [], curl = 0, top = 8, zone = 0) {
  const want = solve(R, to, A.goal, rods, curl, zone); A.goal = want.c; let aim = want.c;
  const slack = 0.1 + Math.max(depth(R, A.c, rods, curl).worst, depth(R, aim, rods, curl).worst), stuck = turnTo(A.c, aim) > 0.35 ? blocked(R, A.c, aim, rods, slack) : 0;
  if (stuck) { // the short way is through its own body: go round
    let best = [stuck * 6 + turnTo(A.c, aim), null]; WAYS.forEach((w, i) => { const cost = 6 * (blocked(R, A.c, w, rods, slack) + blocked(R, w, aim, rods, slack)) + turnTo(A.c, w) + turnTo(w, aim) - (A.via === i ? 0.4 : 0); if (cost < best[0]) best = [cost, i]; });
    A.via = best[1]; if (A.via !== null) aim = WAYS[A.via];
  } else A.via = null;
  const w = Math.min(quick, 0.7 / dt), was = [...A.c];
  for (let i = 0; i < N; i++) { A.v[i] = clamp((A.v[i] + w * w * (aim[i] - A.c[i]) * dt) / (1 + 2 * w * dt + w * w * dt * dt), -top, top); A.c[i] += A.v[i] * dt; }
  limit(A.c); A.touch = free(R, A.c, rods, curl); for (let i = 0; i < N; i++) A.v[i] = clamp((A.c[i] - was[i]) / dt, -top, top);
  return A;
}
// How eager an arm must be to keep up with something that closes `rate` of the gap every 60th of a second.
export const eager = (rate, pace = 1) => -Math.log(1 - Math.min(rate, 0.9)) * 60 * pace * 2.1;
