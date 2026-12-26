// Keeps her arms and axes from passing through each other, or through the rest of her.
import { V, clamp01, dir } from '../math.js';

const THICK = { up: 0.05, fore: 0.045, haft: 0.02, head: 0.02, skull: 0.15, torso: 0.12, thigh: 0.07 }, ROOM = 0.012, AXES = [[0.12, -0.8, 0.2], [0, -0.57, 0.25]]; // each axe: how far it goes back past the hand, where the head is, and how far out it reaches
// The nearest points of two straight pieces.
export function nearest([p, q], [a, b]) {
  const u = q.clone().sub(p), v = b.clone().sub(a), r = p.clone().sub(a), A = u.dot(u), E = v.dot(v), f = v.dot(r), c = u.dot(r), B = u.dot(v), D = A * E - B * B;
  let s = D > 1e-9 ? clamp01((B * f - c * E) / D) : 0, t = E > 1e-9 ? (B * s + f) / E : 0; if (t < 0) { t = 0; s = A > 1e-9 ? clamp01(-c / A) : 0; } else if (t > 1) { t = 1; s = A > 1e-9 ? clamp01((B - c) / A) : 0; }
  return { on: p.clone().addScaledVector(u, s), off: a.clone().addScaledVector(v, t), u, v };
}
// Everything as straight pieces, from the joints and from how each axe is held ({ position, quaternion }, or null for one that's out on the rope).
export function pieces(j, axes) {
  const o = { skull: [j.skullAt, j.skullAt.clone().add(V(0, 0.001, 0))], torso: [j.pelvis.clone().lerp(j.chest, 0.15), j.pelvis.clone().lerp(j.chest, 0.8)], thighL: [j.hipL, j.kneeL], thighR: [j.hipR, j.kneeR] };
  ['L', 'R'].forEach((s, k) => { o['up' + s] = [j['shoulder' + s], j['elbow' + s]]; o['fore' + s] = [j['elbow' + s], j['wrist' + s]]; const g = axes[k]; if (!g) return; const at = (y, z) => V(0, y, z).applyQuaternion(g.quaternion).add(g.position); const [end, z, y] = AXES[k]; o['haft' + s] = [at(0, end), at(0, k ? -0.94 : -1)]; o['head' + s] = [at(0, z), at(-y, z)]; });
  return o;
}
const ARMS = ['up', 'fore', 'haft', 'head'], PAIRS = [...ARMS.flatMap((a) => ARMS.map((b) => [a + 'L', b + 'R'])), ...['L', 'R'].flatMap((s) => ['fore', 'haft', 'head'].flatMap((a) => ['skull', 'torso', 'thighL', 'thighR'].map((b) => [a + s, b])))], kind = (n) => n.replace(/[LR]$/, '');
// Every place where two of them overlap: which, how deep, and where.
export function tangles(j, axes, room = 0) {
  const o = pieces(j, axes), out = []; for (const [a, b] of PAIRS) { if (!o[a] || !o[b]) continue; const near = nearest(o[a], o[b]), deep = THICK[kind(a)] + THICK[kind(b)] + room - near.on.distanceTo(near.off); if (deep > 0) out.push({ a, b, deep, ...near }); }
  return out;
}
// How far each hand has to move [left, right] to clear them. Two arms part along the shortest way out, so each stays on the side
// it came from. `free` says which arms may move, `share` how much of it the left one takes, `up` the way the left one goes if they're dead level.
export function part(j, axes, up, free, share = 0.5) {
  const move = [V(), V()]; for (const { a, b, deep, on, off, u, v } of tangles(j, axes, ROOM)) {
    let n = on.clone().sub(off); if (n.lengthSq() < 1e-6) { n = u.clone().cross(v); if (n.dot(up) < 0) n.negate(); } n = dir(n);
    const both = /[LR]$/.test(b) && !/^thigh/.test(b), of = both ? (free[0] && free[1] ? [share, 1 - share] : [+free[0], +free[1]]) : [+a.endsWith('L') && +free[0], +a.endsWith('R') && +free[1]];
    [0, 1].forEach((k) => { if (!of[k]) return; const m = n.clone().multiplyScalar(deep * of[k] * (both && k ? -1 : 1)), had = move[k].dot(m) / m.length(); if (had < m.length()) move[k].addScaledVector(m, 1 - Math.max(0, had) / m.length()); }); // two pushes the same way count once
  }
  return move[0].lengthSq() + move[1].lengthSq() > 1e-7 ? move : null;
}
// How far a hand has to move for the axe in it to clear her legs, shins and boots included.
export function offLegs(j, g) {
  const at = (y, z) => V(0, y, z).applyQuaternion(g.quaternion).add(g.position), axe = [[at(0, 0.1), at(0, -0.98)], [at(-0.2, -0.95), at(-0.23, -0.6)]]; let most = 0.002, move = null;
  for (const piece of axe) for (const [a, b, thick] of [['hipL', 'kneeL', 0.085], ['hipR', 'kneeR', 0.085], ['kneeL', 'ankleL', 0.068], ['kneeR', 'ankleR', 0.068]]) { const { on, off } = nearest(piece, [j[a], j[b]]), out = on.clone().sub(off), deep = thick - out.length(); if (deep > most) { most = deep; const n = dir(out), way = dir(n.clone().add(V(-1.2, 0, 0))); /* round the outside of the leg, not between them */ move = way.multiplyScalar((deep + 0.004) / Math.max(0.5, way.dot(n))); } }
  return move;
}
