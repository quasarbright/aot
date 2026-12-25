// How Ymir stands, walks, guards his neck, roars, grabs, kneels and falls. Only numbers here, no drawing,
// so the rules can use the same joints. Local space is the giants': forward -Z, right +X, feet on y = 0.
import { V, clamp01, lerp, dir } from '../math.js';
import { reach } from '../giant.js';

export const SIDES = [['L', -1], ['R', 1]];
export const PLATES = ['armL', 'armR', 'legL', 'legR', 'neckL', 'neckR']; // the armor that comes off. The chest plate never does.
// Twice a normal giant: 29.4 m to the top of the head, and the horns go higher.
export const YMIR = { pelvis: 13.6, hip: 1.97, thigh: 6.25, shin: 6.42, ankle: 1.2, waist: 3.1, spine: 9.9, shoulder: 6.47, shoulderDrop: 0.1, upperArm: 7.0, foreArm: 7.5, hand: 2.3, neck: 1.5, head: 4.4 };

const turnX = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x, v.y * c - v.z * s, v.y * s + v.z * c); };
const turnY = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); };
const turnZ = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c - v.y * s, v.x * s + v.y * c, v.z); };

export const standing = () => ({
  pelvisX: 0, pelvisY: YMIR.pelvis, pelvisZ: 0, pitch: 0, roll: 0, twist: 0, headPitch: 0, headYaw: 0, headRoll: 0, jaw: 0, fall: 0,
  handL: V(-8.1, 10.1, -1.75), handR: V(8.1, 10.1, -1.75), footL: V(-2.7, 0, 0.4), footR: V(2.7, 0, 0.4), tiptoeL: 0, tiptoeR: 0,
  curlL: 0.3, curlR: 0.3, coverL: 0, coverR: 0, // cover: how far that hand is laid over the back of the neck, 0 to 1
});

export function solveYmir(p) {
  const j = {}, B = YMIR; j.pelvis = V(p.pelvisX, p.pelvisY, p.pelvisZ);
  const torso = (v) => turnY(turnZ(turnX(v, -p.pitch), p.roll), p.twist).add(j.pelvis);
  j.waist = turnY(turnX(V(0, B.waist, 0), -p.pitch * 0.5), p.twist * 0.4).add(j.pelvis); j.chest = torso(V(0, B.spine, -0.2));
  const head = (v) => turnY(turnZ(turnX(v, -p.pitch * 0.45 - p.headPitch), p.roll * 0.5 + p.headRoll), p.twist + p.headYaw).add(j.neck);
  j.neck = torso(V(0, B.spine + B.neck, -0.7)); j.headTop = head(V(0, B.head, -0.9)); j.eyes = head(V(0, 2.5, -3.0)); j.face = head(V(0, 2.2, -3.6)); j.mouth = head(V(0, 0.75, -3.0));
  j.neckSpot = torso(V(0, B.spine + 1.3, 1.6));
  for (const [s, k] of SIDES) {
    const sh = j['shoulder' + s] = torso(V(k * B.shoulder, B.spine - B.shoulderDrop, 0)), c = p['cover' + s];
    const on = torso(V(k * 0.6, B.spine + 1.9, 3.6)), hand = p['hand' + s].clone().lerp(on, c), over = Math.sin(c * Math.PI); hand.add(V(k * 3.2, 2.6, 1.2).multiplyScalar(over)); // goes round the horns, not through them
    const up = clamp01((hand.y - sh.y + 3) / 7), pole = turnY(V(k * lerp(0.45, 1, up), lerp(-0.25, 0.3, up), lerp(0.9, -0.1, up)).lerp(V(k * 0.8, 1, 0), c), p.twist), arm = reach(sh, hand, B.upperArm, B.foreArm, pole);
    j['elbow' + s] = arm.mid; j['wrist' + s] = arm.end; const along = dir(arm.end.clone().sub(arm.mid)); j['hinge' + s] = dir(arm.mid.clone().sub(sh).cross(along));
    j['fingers' + s] = arm.end.clone().addScaledVector(dir(along.lerp(turnY(V(-k, -0.3, -0.05), p.twist), c)), B.hand);
    const hip = j['hip' + s] = turnY(V(k * B.hip, 0, 0), p.twist * 0.3).add(j.pelvis), foot = p['foot' + s], leg = reach(hip, V(foot.x, foot.y + B.ankle, foot.z), B.thigh, B.shin, V(k * 0.14, 0, -1)), tip = p['tiptoe' + s];
    j['knee' + s] = leg.mid; j['ankle' + s] = leg.end; j['calf' + s] = leg.mid.clone().lerp(leg.end, 0.72).add(V(0, 0, 1));
    const f = (z) => leg.end.clone().add(turnX(V(0, -0.5, z), -tip)); j['heel' + s] = f(1.4); j['toe' + s] = f(-2.8);
    // The middle of each glowing crack: outside of the forearm, outside of the calf, and the two sides of the collar.
    const out = j['hinge' + s].clone().multiplyScalar(k); j['crackArm' + s] = arm.mid.clone().lerp(arm.end, 0.5).addScaledVector(out, 1.9); j['crackLeg' + s] = leg.mid.clone().lerp(leg.end, 0.34).add(V(k * 1.9, 0, -0.3)); j['crackNeck' + s] = torso(V(k * 2.1, B.spine + 0.9, 0.9));
  }
  if (p.fall) for (const n in j) { if (/^hinge/.test(n)) { j[n] = turnX(j[n], -p.fall * 1.52); continue; } const v = turnX(j[n], -p.fall * 1.52); j[n].set(v.x, Math.max(v.y + p.fall * 2.9, 0.9), v.z); }
  return j;
}

// What he is doing, as a pose to move toward. `y` is anything with these fields:
// hit: the plate that broke at the start of this. speed 0 to 1, phase, sway (seconds), guard 'L' | 'R' | null, limp { L, R }, act 'roar' | 'grab' | null, t (seconds into it), kneel 'L' | 'R' | null, dead, look (yaw), aim (where a grab goes)
export function ymirPose(y) {
  const q = standing(), go = y.speed || 0, ph = (y.phase || 0) * 6.283, breath = Math.sin(y.sway * 0.9), t = y.t || 0;
  const foot = (off) => { const u = ((y.phase || 0) + off) % 1, l = 3.9 * go; return u < 0.5 ? { z: lerp(-l, l, u * 2), y: 0, tip: 0 } : { z: lerp(l, -l, (u - 0.5) * 2), y: Math.sin((u - 0.5) * 6.283) * 2 * go, tip: Math.sin(Math.min(1, (u - 0.5) * 3) * Math.PI) * 0.5 * go }; };
  for (const [s, off] of [['L', 0.75], ['R', 0.25]]) { const f = foot(off); q['foot' + s].z += f.z; q['foot' + s].y = f.y; q['tiptoe' + s] = f.tip; }
  q.pelvisY -= 0.55 * go - 0.3 * go * Math.cos(ph * 2) - breath * 0.05; q.pelvisX = -0.45 * go * Math.sin(ph); q.pitch = 0.03 + 0.09 * go + breath * 0.012; q.twist = 0.13 * go * Math.sin(ph); q.roll = 0.03 * go * Math.sin(ph);
  q.handL.z += Math.sin(ph) * 2.6 * go; q.handR.z -= Math.sin(ph) * 2.6 * go; q.handL.y += breath * 0.12; q.handR.y += breath * 0.12; q.headYaw = y.look || 0; q.headPitch = 0.05 + breath * 0.02;
  if (y.act === 'roar') { const k = clamp01(t / 0.5) * clamp01((2.4 - t) / 0.5), shake = Math.sin(t * 41) * 0.02 * k; q.pitch -= 0.3 * k; q.headPitch -= 0.34 * k - shake; q.jaw = k; q.pelvisY -= 0.5 * k; for (const [s, x] of SIDES) { q['hand' + s].add(V(x * 5.4, 7.5, 0.5).multiplyScalar(k)); q['curl' + s] = lerp(0.3, -0.05, k); } }
  if (y.act === 'grab') { // draws the arm back for a second, sweeps out, closes and lifts
    const s = y.hand, x = s === 'L' ? -1 : 1, aim = y.aim || V(x * 2, 12, -11);
    if (t < 1) { q['hand' + s] = V(x * 11.5, 19, 4); q.twist = -x * 0.38; q.pitch = -0.04; q['curl' + s] = -0.1; } else { const low = clamp01((17 - aim.y) / 14); q['hand' + s] = aim.clone(); q.twist = x * 0.36; q.pitch = 0.14 + 0.4 * low; q.pelvisY -= 2.2 * low; q['curl' + s] = t < 1.45 ? -0.15 : 1.25; if (t > 1.9) q['hand' + s].lerp(V(x * 2.6, 22, -9.5), clamp01((t - 1.9) / 1)); }
    q.headPitch += 0.12;
  }
  if (y.kneel) { const x = y.kneel === 'L' ? -1 : 1, good = x < 0 ? 'R' : 'L'; q.pelvisY = 7.9; q.pelvisX = -x * 0.4; q['foot' + y.kneel] = V(x * 2.4, 0.15, 5.4); q['tiptoe' + y.kneel] = 1.15; q['foot' + good] = V(-x * 3, 0, -4.4); q.pitch = 0.2; q.roll = x * 0.06; q.headPitch -= 0.05; q['hand' + good] = V(-x * 3.4, 10.4, -6.2); q['hand' + y.kneel] = V(x * 7.6, 4.2, -2.6); }
  for (const [s, x] of SIDES) if (y.limp && y.limp[s]) { q['hand' + s] = V(x * 7.4 + q.roll * 6, q.pelvisY - (y.kneel ? 5.2 : 4.4), 0.9 + Math.sin(ph - 1.1) * 1.3 * go); q['curl' + s] = 0.12; }
  if (y.hit) { const x = /L$/.test(y.hit) ? -1 : 1, k = clamp01(t / 0.12) * clamp01((1 - t) / 0.6) * 1.9; q.twist -= x * 0.34 * k; q.roll -= x * 0.12 * k; q.headRoll += x * 0.16 * k; q.jaw = Math.max(q.jaw, 0.35 * k); if (/^leg/.test(y.hit)) { q.pelvisY -= 1.5 * k; q.pitch += 0.16 * k; } else { q.pitch -= 0.06 * k; if (/^arm/.test(y.hit)) q['hand' + y.hit.slice(-1)].add(V(x * 2.5, 3, 2).multiplyScalar(k)); } } // a plate just broke off him
  if (y.guard) q['cover' + y.guard] = 1; if (y.guard) { const x = y.guard === 'L' ? -1 : 1; q['curl' + y.guard] = 0.5; q.roll += x * 0.03; q.headPitch += 0.08; }
  if (y.dead) { q.fall = clamp01((t - 0.3) / 2.4) ** 2.2; q.coverL = q.coverR = 0; q.handL = V(-7.2, 11.5, 1); q.handR = V(7.2, 11.5, 1); q.headPitch = 0.25; q.jaw = 0.35; if (y.kneel) q.pelvisY = lerp(7.9, YMIR.pelvis - 0.4, q.fall); }
  return q;
}

// Moves one pose a step toward another, each part at its own weight. He is huge, so nothing is quick.
export function ease(p, q, dt, quick = 1) {
  const k = (r) => 1 - Math.exp(-r * quick * dt);
  for (const n in q) { if (n === 'fall') p.fall = q.fall; else if (q[n].isVector3) p[n].lerp(q[n], k(/^foot/.test(n) ? 11 : 4.2)); else p[n] += (q[n] - p[n]) * k(/^cover/.test(n) ? 2.6 : /^curl|jaw/.test(n) ? 6 : 4.5); }
  return p;
}

// Ymir with nobody at the controls, for the gym: plays a list of moments over and over.
// Each is [seconds, what he does, plate that breaks at the start].
export class YmirShow {
  constructor(pos, yaw, list) { this.pos = pos.clone(); this.prevPos = pos.clone(); this.home = pos.clone(); this.yaw = this.prevYaw = yaw; this.list = list; this.i = -1; this.sway = 0; this.phase = 0; this.blind = 0; this.pose = standing(); this.local = this.prevLocal = solveYmir(this.pose); this.broken = []; this.fresh = 0; this.next(); }
  next() { this.i = (this.i + 1) % this.list.length; const [secs, doing, plate] = this.list[this.i]; if (this.i === 0) { this.broken = []; this.fresh++; this.pose = standing(); this.pos.copy(this.home); this.prevPos.copy(this.home); } this.left = secs; this.t = 0; Object.assign(this, { act: null, speed: 0, guard: null, limp: null, kneel: null, dead: false, look: 0, aim: null, hit: plate || null, ...doing }); if (plate) this.broken.push(plate); }
  // A guarding hand covers both neck cracks.
  get covered() { return this.guard ? ['neckL', 'neckR'] : []; }
  tick(dt) {
    this.prevPos.copy(this.pos); this.prevYaw = this.yaw; this.prevLocal = this.local; if ((this.left -= dt) <= 0) this.next();
    this.t += dt; this.sway += dt; this.phase = (this.phase + this.speed * dt * 0.3) % 1; this.pos.add(V(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).multiplyScalar(this.speed * dt * 4.7));
    ease(this.pose, ymirPose(this), dt, this.act === 'grab' && this.t > 1 && this.t < 1.5 ? 2 : this.hit && this.t < 0.5 ? 2.6 : 1); this.local = solveYmir(this.pose);
  }
}
export const MOMENTS = [
  [3, {}], [6, { speed: 1 }], [3, { act: 'roar' }], [4, { guard: 'R', act: 'grab', hand: 'L' }], [3, { guard: 'L', limp: { R: true } }], [4, { guard: 'L', limp: { R: true }, look: -0.7 }],
  [4, { limp: { L: true, R: true } }], [4, { kneel: 'L', limp: { L: true, R: true } }], [5, { kneel: 'L', limp: { L: true, R: true }, dead: true }],
];
export const BREAKING = [
  [2, {}], [3, { guard: 'R' }], [3, { guard: 'R' }, 'armR'], [3, { guard: 'L', limp: { R: true } }], [3, { guard: 'L', limp: { R: true } }, 'armL'], [3, { limp: { L: true, R: true } }], [3, { limp: { L: true, R: true } }, 'neckL'], [3, { limp: { L: true, R: true } }, 'neckR'], [3, { limp: { L: true, R: true } }, 'legL'], [4, { limp: { L: true, R: true } }, 'legR'],
];
