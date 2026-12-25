// How she hangs from her ropes. Each rope comes out of a wrist, so that arm points along it, and the whole body leans and
// turns until the arms can do that the way a person's would: swinging under one hand, or turned right round when the ropes cross.
import { THREE, V, UP, clamp, clamp01, lerp, dir, angle, rotateTowards } from '../math.js';

const RAD = Math.PI / 180, smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c); };
// Where a right arm likes to pull from, seen from the chest: up and out in front, or low beside her. `FREE` degrees around that cost nothing, and it never goes past `MOST`.
const HIGH = dir(V(0.42, 0.62, -0.66)), LOW = dir(V(0.4, -0.8, -0.3)), FREE = 36, MOST = 80, ARM = 0.6;
const liked = (k, v) => [HIGH, LOW].map((b, i) => { const at = V(b.x * k, b.y, b.z); return { at, off: angle(v, at) + i * 10 }; }).reduce((a, b) => (b.off < a.off ? b : a));
export const strain = (k, v) => liked(k, v).off;

// How close two arms held out along these ways come to each other.
function between(l, r, half) {
  let near = 9; for (let i = 1; i <= 6; i++) { const a = V(-half, 0, 0).addScaledVector(l, ARM * i / 6); for (let n = 1; n <= 6; n++) near = Math.min(near, a.distanceTo(V(half, 0, 0).addScaledVector(r, ARM * n / 6))); } return near;
}
const turned = (way, lean, yaw) => { const up = rotateTowards(UP, way, Math.min(lean * angle(UP, way), 44) * RAD); return new THREE.Quaternion().setFromUnitVectors(UP, up).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw)); };

// The turn of the whole body for these ropes. `ways` are [left, right] directions as the body stands now, or null. `chest` is
// how the chest is turned on the hips. `stiff`: busy with a slice or a burst, so she only leans a little and keeps facing her way. `firm`: her feet are on something, so she only turns.
export function hang(ways, chest, last, stiff, firm) {
  const on = ways.map((v, i) => v && { v, k: i ? 1 : -1 }).filter(Boolean); if (!on.length) return { q: new THREE.Quaternion(), lean: 0, yaw: 0 };
  const sum = on.reduce((a, o) => a.add(o.v), V()), way = sum.length() > 0.25 ? dir(sum) : V(0, 1, 0), back = chest.clone().invert(), like = stiff ? 0.1 : 0.32, round = stiff ? 0.7 : 0.32;
  const cost = (lean, yaw) => {
    const inv = turned(way, lean, yaw).invert().premultiply(back), arms = on.map((o) => o.v.clone().applyQuaternion(inv)); let c = round * (1 - Math.cos(yaw)) + (stiff ? 1 : 0.5) * (lean - like) ** 2;
    arms.forEach((v, i) => { c += (Math.max(0, strain(on[i].k, v) - FREE) * RAD) ** 2; }); if (arms.length > 1) c += 14 * Math.max(0, 0.22 - between(arms[0], arms[1], 0.158));
    return c + (last ? 0.16 * (1 - Math.cos(yaw - last.yaw)) : 0); // stays as she is unless another way is clearly better
  };
  let best = null; const look = (lean, yaw) => { lean = clamp(lean, 0, 1); const c = cost(lean, yaw); if (!best || c < best.c) best = { c, lean, yaw }; };
  for (let i = 0; i < 16; i++) for (const lean of firm ? [0] : [0, 0.35, 0.7]) look(lean, (i / 16 * 2 - 1) * Math.PI);
  for (let s = 0.2; s > 0.01; s /= 2) { const { lean, yaw } = best; look(lean, yaw + s); look(lean, yaw - s); if (!firm) { look(lean + s * 0.8, yaw); look(lean - s * 0.8, yaw); } }
  return { q: turned(way, best.lean, best.yaw), lean: best.lean, yaw: best.yaw };
}

// The nearest way to `v` that this arm can really point, seen from the chest. High up it goes in front of the helmet's horn, or outside it.
export function pointing(k, v) {
  const { at, off } = liked(k, v), d = off > MOST ? rotateTowards(at, v, MOST * RAD) : v.clone(), high = smooth((d.y - 0.4) / 0.35), wide = smooth((d.x * k - 0.35) / 0.25), front = -0.36 * high * (1 - wide);
  if (d.z > front) d.z = lerp(d.z, front, 1 - wide); return dir(d);
}
// Two arms that would cross in front of her: one goes over the other. `over` is 1 when it's the left one, and stays that way while they cross.
export function part(l, r, over) {
  const gap = between(l, r, 0.158); if (gap > 0.2) return [l, r, l.y > r.y ? 1 : -1]; const by = (0.2 - gap) * 1.7 * (over || 1); return [dir(l.clone().add(V(0, by, 0))), dir(r.clone().add(V(0, -by, 0))), over || 1];
}
// How far to move the free hand so that arm and its axe pass the rope arm with room to spare. `rope` and `free` are [shoulder, hand],
// `blade` is where the free axe points. `sides` remembers whether it's passing over or under, so it never changes its mind halfway.
const GAP = 0.17;
export function clear(rope, free, blade, sides, i) {
  const way = dir(rope[1].clone().sub(rope[0])), off = V(0, 1, 0).addScaledVector(way, -way.y); if (off.lengthSq() < 0.04) off.set(0, 0, 1).addScaledVector(way, -way.z); off.normalize();
  const line = [free[0].clone().lerp(free[1], 0.55), free[1], free[1].clone().addScaledVector(blade, 0.9)], long = rope[1].distanceTo(rope[0]) + 1.4 /* the rope past the hand too */; let most = 0, near = 9, at = 0; const seen = [];
  for (let n = 0; n <= 24; n++) { const p = n <= 8 ? line[0].clone().lerp(line[1], n / 8) : line[1].clone().lerp(line[2], (n - 8) / 16), v = p.sub(rope[0]), t = clamp(v.dot(way), 0.12, long); v.addScaledVector(way, -t); const s = v.dot(off), l = Math.sqrt(Math.max(0, v.lengthSq() - s * s)), d = v.length(); seen.push([s, l]); if (d < near) { near = d; at = s; } }
  if (near > GAP * 1.6 || !sides[i]) sides[i] = at < 0 ? -1 : 1;
  for (const [s, l] of seen) if (l < GAP) most = Math.max(most, Math.sqrt(GAP * GAP - l * l) - s * sides[i]);
  return off.multiplyScalar(sides[i] * Math.min(most, 0.4));
}
// Turn an arm's way just enough that it passes the helmet's horns, wherever the head has turned them.
export function miss(way, shoulder, horns, room = 0.115) {
  for (let n = 0; n < 4; n++) {
    let near = room, off = null, far = 1; for (const h of horns) for (let i = 1; i < h.length; i++) for (let u = 0; u <= 1; u += 0.25) { const v = h[i - 1].clone().lerp(h[i], u).sub(shoulder), t = clamp(v.dot(way), 0.15, ARM + 0.1), d = way.clone().multiplyScalar(t).sub(v), l = d.length(); if (l < near) { near = l; off = d; far = t; } }
    if (!off) break; way = dir(way.clone().addScaledVector(dir(off), (room - near) / far));
  }
  return way;
}
// Where a hook is drawn. Two that bite the same spot sit side by side, each on its own hand's side, with room for the claws.
export function bite(h, other, pos, i) {
  const at = h.target.clone(), near = other && other.state !== 'idle' && other.target ? at.distanceTo(other.target) : 9; if (near >= 0.9) return at;
  const n = h.normal, face = n && Math.hypot(n.x, n.z) > 0.6 ? V(-n.x, 0, -n.z) : at.clone().sub(pos).setY(0); if (face.lengthSq() < 0.01) face.set(0, 0, -1);
  return at.addScaledVector(dir(face.cross(UP)), (i ? 1 : -1) * (0.9 - near) / 2);
}
// Where the ring is that the rope runs to: out from a wall by half a hook, and a little below the bite. Up close that's what her hand goes to.
export function ring(h, other, pos, i) { const at = bite(h, other, pos, i), n = h.normal; return h.state === 'attached' && n && n.y < 0.5 ? at.addScaledVector(n, 0.34).add(V(0, -0.12, 0)) : at; }
export { ARM };
