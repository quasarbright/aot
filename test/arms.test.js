import { pace } from '../src/wallrun.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE, V } from '../src/math.js';
import { RUNWALL } from '../src/config.js';
import { PlayerArt, armFaults, shoulderTurn, LEG } from '../src/art/player.js';

// Every way the player can be posed. Each starts from standing, so the moves in between are checked too.
const base = () => ({ prevPos: V(), pos: V(), prevRot: new THREE.Quaternion(), rot: new THREE.Quaternion(), time: 0, runSpeed: 0, grounded: true, speed: 0, vel: V(), wall: 0, hooks: [] });
const air = { grounded: false, vel: V(0, -4, -24), speed: 24 };
export const POSES = {
  standing: {}, running: { runSpeed: 10 }, sliding: { sliding: true }, crouching: { jump: { fired: false } }, 'soft landing': { landing: { kind: 'soft' } }, 'hard landing': { landing: { kind: 'hard' } },
  falling: air, swinging: { ...air, hooked: true }, reeling: { ...air, hooked: true, gas: true }, bursting: { ...air, burst: true }, dodging: { ...air, evade: { t: 0.3 } }, 'wall running': { grounded: false, wall: 1 }, perched: { perched: true }, grabbed: { grabbed: true },
  'wound up': { ...air, primed: true }, 'wound up standing': { heldSlash: true }, 'wound up running': { heldSlash: true, runSpeed: 10 },
  'running along a wall on the right': { ...air, wall: 1, wallRun: { kind: 'side', side: 1, t: 0.5, steps: 0.5, n: V(-1, 0, 0) }, wallNormal: V(-1, 0, 0) }, 'running along a wall on the left': { ...air, wall: 1, wallRun: { kind: 'side', side: -1, t: 0.5, steps: 0.5, n: V(1, 0, 0) }, wallNormal: V(1, 0, 0) }, 'running up a wall': { ...air, speed: 12, wall: 1, wallRun: { kind: 'up', side: 1, t: 0.5, steps: 0.5, n: V(0, 0, 1) }, wallNormal: V(0, 0, 1) },
  'wound up in a slide': { sliding: true, speed: 24, runSpeed: 24, primed: true, slice: { side: 1, tilt: 0, pitch: 0, yaw: 0, cross: 1 } }, 'wound up to the side in a slide': { sliding: true, speed: 24, runSpeed: 24, primed: true, slice: { side: 1, tilt: 0, pitch: 0, yaw: 0, cross: 0 } },
  'sliding on the knees': { sliding: true, speed: 18, runSpeed: 18 }, 'rising from the slide': { slideRise: 0.2, runSpeed: 11 },
};
const tick = (p) => { p.time += 1 / 60; if (p.wallRun) p.wallRun.steps += pace(p.wallRun, p.speed) / 60; };
const inner = (art, v) => { const o = art.pose, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-o.pitch, o.twist, o.roll, 'YXZ')); return v.clone().sub(art.joints.pelvis).applyQuaternion(q.invert()); };
const check = (art, name, deep = 0.02) => { for (const s of ['L', 'R']) { const [a, b, c] = ['shoulder', 'elbow', 'wrist'].map((n) => inner(art, art.joints[n + s])), f = armFaults(a, b, c, art.joints.skull); assert.ok(f.head < deep && f.chest < 0.03 && f.limit < 0.1, `${name}, ${s} arm: ${JSON.stringify(f)} ${[a, b, c].map((v) => v.toArray().map((n) => n.toFixed(2)))}`); } };
// What people can do, checked from the outside, whatever the solver thinks. Mike: "her arms should bend forwards in front of her and then up ... human arms don't go around the back like that."
const human = (art, name) => { const j = art.joints, skull = j.neck.clone().lerp(j.headTop, 0.53), S = inner(art, skull); for (const [s, k] of [['L', -1], ['R', 1]]) {
  const [a, b, c] = ['shoulder', 'elbow', 'wrist'].map((n) => inner(art, j[n + s])), up = b.clone().sub(a).normalize(), fore = c.clone().sub(b).normalize(), fist = c.clone().addScaledVector(fore, 0.05), say = `${name}, ${s} arm: ` + [a, b, c].map((v) => v.toArray().map((n) => n.toFixed(2)).join(' ')).join(' | ');
  assert.ok(fist.distanceTo(S) > 0.22, `${say}: the hand is ${fist.distanceTo(S).toFixed(2)} from the middle of the head`);
  if (b.y > a.y + 0.03) assert.ok(b.z < a.z + 0.17 - 0.5 * (b.y - a.y), `${say}: a raised elbow is behind the shoulder`);
  if (c.y > a.y + 0.22 && Math.abs(c.x) < 0.34 && c.z > -0.1) assert.ok(b.z < a.z + 0.02 && up.x * k < 0.62, `${say}: the hand is over the head with the elbow out to the side`);
  const { turn, bend } = shoulderTurn(k, up, fore); if (bend > 0.35) assert.ok(turn < 1.75 && turn > -1.95, `${say}: the upper arm is turned ${(turn * 57.3).toFixed(0)} degrees`);
  const haft = V(0, 0, -1).applyQuaternion(art.blades[k < 0 ? 0 : 1].quaternion), wrist = j['wrist' + s].clone().sub(j['elbow' + s]).angleTo(haft); assert.ok(wrist < 1.76, `${say}: the wrist is bent ${(wrist * 57.3).toFixed(0)} degrees`);
  const un = (v) => v.applyAxisAngle(V(0, 1, 0), -art.pose.twist * art.pose.hips), t = un(j['knee' + s].clone().sub(j['hip' + s])).normalize(), shin = un(j['ankle' + s].clone().sub(j['knee' + s])).normalize();
  assert.ok(t.clone().cross(shin).x < 0.02, `${name}, ${s} knee bends the wrong way`); assert.ok(t.angleTo(shin) < LEG.fold + 0.02, `${name}, ${s} knee folded ${(t.angleTo(shin) * 57.3).toFixed(0)} degrees`); if (t.y < 0) assert.ok(Math.atan2(t.z, -t.y) < LEG.back + 0.02, `${name}, ${s} thigh too far back`); } };

test('Arms never pass through the head or chest, or bend where a person’s can’t', () => {
  for (const [name, set] of Object.entries(POSES)) { const art = new PlayerArt(new THREE.Scene()), p = { ...base(), slashSide: 1 }; for (let i = 0; i < 20; i++) art.update(p, 1, 1 / 60); Object.assign(p, set); for (let i = 0; i < 150; i++) { tick(p); if (i === 60) p.slashSide = -1; if (i === 108) p.slashSide = 1; art.update(p, 1, 1 / 60); check(art, `${name} frame ${i}`); } }
});
test('Arms stay sound through a backflip and a jump off a side run', () => {
  for (const [name, start, move] of [['backflip', 'running up a wall', { flip: { t: 0, time: 0.7, n: V(0, 0, 1) } }], ['jump off the right', 'running along a wall on the right', { kick: { t: 0, time: 0.45, side: 1 } }], ['jump off the left', 'running along a wall on the left', { kick: { t: 0, time: 0.45, side: -1 } }]]) {
    const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...POSES[start] }; for (let i = 0; i < 60; i++) { tick(p); art.update(p, 1, 1 / 60); }
    Object.assign(p, { wall: 0, wallRun: null }, move); for (let i = 0; i < 80; i++) { for (const k of ['flip', 'kick']) if (p[k] && (p[k].t += 1 / 60) >= p[k].time) p[k] = null; tick(p); art.update(p, 1, 1 / 60); check(art, `${name} frame ${i}`); }
  }
});
test('Running on a wall keeps hands, feet and hatchets out of it', () => {
  for (const [name, to] of [['running along a wall on the right', V(1, 0, 0)], ['running along a wall on the left', V(-1, 0, 0)], ['running up a wall', V(0, 0, -1)]]) {
    const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...POSES[name] }, v = V(); for (let i = 0; i < 120; i++) { tick(p); art.update(p, 1, 1 / 60); if (i < 30) continue; art.group.updateMatrixWorld(true);
      for (const n of ['wristL', 'wristR', 'ankleL', 'ankleR']) { art.group.localToWorld(v.copy(art.joints[n])); assert.ok(v.dot(to) < RUNWALL.gap, `${name} frame ${i}: ${n} ${v.dot(to).toFixed(2)}`); }
      art.blades.forEach((b, k) => { for (let u = 0; u <= 1; u += 0.1) { b.localToWorld(v.set(0, 0, -u)); assert.ok(v.dot(to) < RUNWALL.gap, `${name} frame ${i}: hatchet ${k} ${v.dot(to).toFixed(2)}`); } }); }
  }
});
test('The cut is clean all the way through, from either side, in the air and on the ground', () => {
  for (const slashSide of [1, -1]) for (const [where, set] of [['air', air], ['standing', {}], ['running', { runSpeed: 10 }]]) {
    const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...set, slashSide, ...(where === 'air' ? { primed: true } : { heldSlash: true }) }, name = `${where}, side ${slashSide}`; for (let i = 0; i < 60; i++) art.update(p, 1, 1 / 60);
    p.primed = p.heldSlash = false; if (where === 'air') p.attacking = true; for (p.slash = 0; p.slash < 0.28; p.slash += 1 / 60) { art.update(p, 1, 1 / 60); check(art, `${name}: cut at ${p.slash.toFixed(2)}`); }
    p.attacking = false; for (let i = 0; i < 60; i++) { art.update(p, 1, 1 / 60); check(art, `${name}: after the cut ${i}`); }
  }
});
test('The cut is sideways, and the left one mirrors the right one', () => {
  const tips = [1, -1].map((slashSide) => { const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...air, primed: true, slashSide }, out = []; for (let i = 0; i < 90; i++) art.update(p, 1, 1 / 60); p.primed = false; p.attacking = true; for (p.slash = 0; p.slash < 0.2; p.slash += 1 / 60) { art.update(p, 1, 1 / 60); out.push(art.tips.map((t) => t.clone())); } return out; });
  tips[0].forEach(([l, r], i) => { const [L, R] = tips[1][i]; assert.ok(Math.abs(l.x + R.x) < 0.02 && Math.abs(l.y - R.y) < 0.02 && Math.abs(r.z - L.z) < 0.02, `frame ${i} isn't mirrored`); });
  for (const k of [0, 1]) { const xs = tips[0].map((t) => t[k].x), ys = tips[0].map((t) => t[k].y); assert.ok(xs[0] > 0.2 && xs[xs.length - 1] < -0.2, `blade ${k} goes ${xs[0].toFixed(2)} to ${xs[xs.length - 1].toFixed(2)}`); assert.ok(Math.max(...ys) - Math.min(...ys) < 1.2, `blade ${k} rises ${(Math.max(...ys) - Math.min(...ys)).toFixed(2)}`); }
});
test('The arms swing out wide in the cut, instead of folding up under the chin', () => {
  for (const slashSide of [1, -1]) for (const set of [air, {}]) { const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...set, slashSide, primed: set === air, heldSlash: true }; for (let i = 0; i < 60; i++) art.update(p, 1, 1 / 60); p.primed = p.heldSlash = false; p.attacking = set === air;
    for (let i = 0; i < 7; i++) { p.slash = i / 60; art.update(p, 1, 1 / 60); if (i < 2) continue; for (const s of ['L', 'R']) { const j = art.joints, reach = j['wrist' + s].distanceTo(j['shoulder' + s]); assert.ok(reach > 0.36, `side ${slashSide}, frame ${i}, ${s} hand is only ${reach.toFixed(2)} from the shoulder`); } } }
});
test('Changing sides never puts a blade through the head or snaps a wrist back', () => {
  for (const set of [{ ...air, primed: true }, { heldSlash: true }, { heldSlash: true, runSpeed: 10 }]) for (const first of [1, -1]) { const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...set, slashSide: first }; for (let i = 0; i < 110; i++) { if (i === 50) p.slashSide = -first; if (i === 56) p.slashSide = first; if (i === 80) p.slashSide = -first; art.update(p, 1, 1 / 60); if (i < 20) continue; const j = art.joints, skull = j.neck.clone().lerp(j.headTop, 0.53);
    ['L', 'R'].forEach((s, k) => { const d = art.pose['blade' + s].clone().normalize(), g = art.blades[k].position; for (let u = 0.1; u < 1; u += 0.04) assert.ok(g.clone().addScaledVector(d, u).distanceTo(skull) > 0.14, `frame ${i}: blade ${s} in the head`); const bend = j['wrist' + s].clone().sub(j['elbow' + s]).angleTo(d); assert.ok(bend < 1.75, `frame ${i}: wrist ${s} bent ${bend.toFixed(2)}`); }); } }
});

const grounded = ['standing', 'running', 'crouching', 'soft landing', 'hard landing', 'wound up standing', 'wound up running'];
test('On the ground a foot stays near the ground, and no foot goes above the hips', () => {
  for (const name of grounded) { const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...POSES[name] }; for (let i = 0; i < 120; i++) { tick(p); art.update(p, 1, 1 / 60); if (i < 30) continue; const j = art.joints, low = Math.min(j.ankleL.y, j.ankleR.y); for (const s of ['L', 'R']) assert.ok(j['ankle' + s].y < j['hip' + s].y - 0.15, `${name}: foot ${s} at ${j['ankle' + s].y.toFixed(2)}`); assert.ok(low < -0.6, `${name}: both feet up at ${low.toFixed(2)}`); } }
});
// The first moments of the wind-up are let off: the hatchets whip past it there too fast to see.
test('The hatchets stay out of the rope winch', () => {
  const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...air }, v = V(), run = (n, label) => { for (let i = 0; i < n; i++) { if (p.attacking) p.slash += 1 / 60; art.update(p, 1, 1 / 60); art.group.updateMatrixWorld(true); let worst = 0; for (const b of art.blades) for (let u = 0.1; u <= 0.98; u += 0.04) { b.localToWorld(v.set(0, 0, -u)); art.winch.worldToLocal(v); worst = Math.max(worst, Math.min(0.2 - Math.abs(v.x), 0.09 - Math.hypot(v.y, v.z))); } if (label === 'wind-up' && i < 8) continue; assert.ok(worst < 0.03, `${label} frame ${i}: ${worst.toFixed(3)} deep`); } };
  run(60, 'flying'); p.primed = true; run(60, 'wind-up'); p.primed = false; p.attacking = true; p.slash = 0; run(17, 'cut'); p.attacking = false; run(60, 'return');
});
// Mike: "the slice should always go forward, never backward towards the camera."
test('Once it starts, a cut stays in front of the chest until the arms are back at rest', () => {
  for (const slashSide of [1, -1]) for (const [where, set] of [['air', air], ['standing', {}], ['running', { runSpeed: 10 }]]) { const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...set, slashSide, primed: true }; for (let i = 0; i < 60; i++) art.update(p, 1, 1 / 60); p.primed = false; p.attacking = true; p.slash = 0;
    for (let i = 0; i < 60; i++) { art.update(p, 1, 1 / 60); if (p.attacking && (p.slash += 1 / 60) > 0.32) p.attacking = false; if (i < 2) continue; art.tips.forEach((tip, k) => assert.ok(tip.z < art.joints.chest.z + 0.02, `${where}, side ${slashSide}, frame ${i}: axe ${k} is ${(tip.z - art.joints.chest.z).toFixed(2)} behind the chest`)); } }
});

// Every direction a slice can take: sideways, slanted, and the X cuts straight down and up, aimed level, up and down.
const SLICES = [-90, -68, -52, -35, -15, 0, 15, 35, 52, 68, 90].flatMap((tilt) => [-50, -25, 0, 25, 50].map((pitch) => ({ tilt, pitch }))), rad = Math.PI / 180;
const slicing = ({ tilt, pitch }, slashSide = 1, set = air) => ({ ...base(), ...set, slashSide, slice: { side: slashSide, tilt: tilt * rad * (set.grounded === false ? 1 : 0.4), pitch: pitch * rad, yaw: 0 }, primed: true });
const skullOf = (art) => art.joints.neck.clone().lerp(art.joints.headTop, 0.53), nearHead = (art, k) => { const d = V(0, 0, -1).applyQuaternion(art.blades[k].quaternion); let near = 9; for (let u = 0.1; u < 1; u += 0.04) near = Math.min(near, art.blades[k].position.clone().addScaledVector(d, u).distanceTo(skullOf(art))); return near; };
test('A slice in any direction keeps the arms sound, the axes out of the head, and goes forward', () => {
  for (const slashSide of [1, -1]) for (const [where, set] of [['air', air], ['standing', { grounded: true }]]) for (const s of SLICES) { const art = new PlayerArt(new THREE.Scene()), p = slicing(s, slashSide, set), name = `${where}, side ${slashSide}, tilt ${s.tilt}, pitch ${s.pitch}`;
    for (let i = 0; i < 40; i++) art.update(p, 1, 1 / 60); check(art, name); for (const k of [0, 1]) assert.ok(nearHead(art, k) > 0.13, `${name}: wound up, axe ${k} ${nearHead(art, k).toFixed(2)} from the head`); p.primed = false; p.attacking = true; p.slash = 0;
    for (let i = 0; i < 40; i++) { art.update(p, 1, 1 / 60); check(art, `${name}, frame ${i}`); if (p.attacking && (p.slash += 1 / 60) > 0.32) p.attacking = false; if (i < 2) continue; art.tips.forEach((tip, k) => { assert.ok(tip.z < art.joints.chest.z + 0.02, `${name}, frame ${i}: axe ${k} is ${(tip.z - art.joints.chest.z).toFixed(2)} behind the chest`); assert.ok(nearHead(art, k) > 0.13, `${name}, frame ${i}: axe ${k} ${nearHead(art, k).toFixed(2)} from the head`); }); } }
});
test('The blades travel the way the slice tilts, with the sharp side first', () => {
  for (const slashSide of [1, -1]) for (const tilt of [-90, -45, 0, 45, 90]) { const art = new PlayerArt(new THREE.Scene()), p = slicing({ tilt, pitch: 0 }, slashSide); for (let i = 0; i < 40; i++) art.update(p, 1, 1 / 60); p.primed = false; p.attacking = true; p.slash = 0; const go = V(), at = [];
    for (let i = 0; i < 7; i++) { art.update(p, 1, 1 / 60); p.slash += 1 / 60; at.push(art.tips.map((t) => t.clone())); if (i === 2) art.blades.forEach((b, k) => { const edge = V(0, -1, 0).applyQuaternion(b.quaternion), way = art.tips[k].clone().sub(at[1][k]).normalize(); assert.ok(edge.dot(way) > 0.6, `tilt ${tilt}, side ${slashSide}: axe ${k} leads with its edge by ${edge.dot(way).toFixed(2)}`); }); }
    for (const k of [0, 1]) go.add(at[6][k]).sub(at[1][k]); go.setZ(0).normalize(); assert.ok(go.dot(V(-slashSide * Math.cos(tilt * rad), Math.sin(tilt * rad), 0)) > 0.8, `tilt ${tilt}, side ${slashSide}: went ${go.toArray().map((n) => n.toFixed(2))}`); }
});
test('Held through a loop from diving to climbing and back, the wind-up moves without a jump', () => {
  for (const slashSide of [1, -1]) { const art = new PlayerArt(new THREE.Scene()), p = slicing({ tilt: -90, pitch: 0 }, slashSide); let last = null; for (let i = 0; i < 260; i++) { p.slice.tilt = -Math.cos(Math.max(0, i - 40) / 35) * Math.PI / 2; art.update(p, 1, 1 / 60); check(art, `side ${slashSide}, frame ${i}`, 0.045); if (i < 40) continue; if (last) art.tips.forEach((t, k) => assert.ok(t.distanceTo(last[k]) < 0.4, `side ${slashSide}, frame ${i}: axe ${k} jumped ${t.distanceTo(last[k]).toFixed(2)}`)); last = art.tips.map((t) => t.clone()); for (const k of [0, 1]) assert.ok(nearHead(art, k) > 0.12, `side ${slashSide}, frame ${i}: axe ${k} in the head`); } }
});

test('Every pose is one a person could hold, and so is every moment between poses', () => {
  for (const [name, set] of Object.entries(POSES)) for (const from of ['standing', 'falling', 'wound up']) { const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...POSES[from], slashSide: 1 }; for (let i = 0; i < 30; i++) { tick(p); art.update(p, 1, 1 / 60); } for (const k in POSES[from]) if (!(k in base())) delete p[k]; Object.assign(p, base(), set, { time: p.time }); for (let i = 0; i < 70; i++) { tick(p); art.update(p, 1, 1 / 60); human(art, `${from} to ${name}, frame ${i}`); } }
});
test('Every slant of a slice is wound up and swung the way a person would', () => {
  for (const slashSide of [1, -1]) for (let tilt = -90; tilt <= 90; tilt += 6) for (const pitch of [-50, -25, 0, 25, 50]) { const art = new PlayerArt(new THREE.Scene()), p = slicing({ tilt, pitch }, slashSide), name = `side ${slashSide}, tilt ${tilt}, pitch ${pitch}`; p.primed = false; for (let i = 0; i < 20; i++) art.update(p, 1, 1 / 60); p.primed = true;
    for (let i = 0; i < 40; i++) { art.update(p, 1, 1 / 60); human(art, `${name}, winding up ${i}`); } p.primed = false; p.attacking = true; p.slash = 0; for (let i = 0; i < 50; i++) { art.update(p, 1, 1 / 60); human(art, `${name}, frame ${i}`); if (p.attacking && (p.slash += 1 / 60) > 0.32) p.attacking = false; } }
});
test('Straight down, the elbows come up in front and the axes hang behind the head. Straight up, the arms reel right back', () => {
  for (const pitch of [-50, 0, 50]) { const held = (tilt, primed = true) => { const art = new PlayerArt(new THREE.Scene()), p = { ...slicing({ tilt, pitch }), primed }; for (let i = 0; i < 60; i++) art.update(p, 1, 1 / 60); return art; }, down = held(-90), up = held(90), idle = held(90, false), at = (a, n) => inner(a, a.joints[n]), tip = (a, k) => a.blades[k].position.clone().add(V(0, 0, -0.9).applyQuaternion(a.blades[k].quaternion)).sub(a.joints.pelvis);
    for (const [k, s] of [[0, 'L'], [1, 'R']]) { const e = at(down, 'elbow' + s), w = at(down, 'wrist' + s); assert.ok(e.z < -0.09 && e.y > 0.62, `down, ${s} elbow ${e.toArray()}`); assert.ok(w.y > 0.78 && w.z > e.z, `down, ${s} hand ${w.toArray()}`); assert.ok(tip(down, k).z > 0.45 && tip(down, k).y < w.y, `down, axe ${k} ${tip(down, k).toArray()}`);
      assert.ok(at(up, 'wrist' + s).y < 0.4, `up, ${s} fist too high ${at(up, 'wrist' + s).y.toFixed(2)}`); assert.ok(at(up, 'wrist' + s).z > at(idle, 'wrist' + s).z + 0.15, `up, ${s} hand ${at(up, 'wrist' + s).z.toFixed(2)}, idle ${at(idle, 'wrist' + s).z.toFixed(2)}`); assert.ok(tip(up, k).z > 0.72 && tip(up, k).y < 0.4 && tip(idle, k).z < -0.4, `up, axe ${k} ${tip(up, k).z.toFixed(2)}, idle ${tip(idle, k).z.toFixed(2)}`); } }
});
test('Every wind-up is far from the way the axes hang when you just fly', () => { // Mike, of the rising X: "it looks a little bit too similar to the idle animation"
  for (const hooked of [false, true]) for (let tilt = -90; tilt <= 90; tilt += 10) { const make = (primed) => { const art = new PlayerArt(new THREE.Scene()), p = { ...slicing({ tilt, pitch: 0 }), hooked, primed }; for (let i = 0; i < 60; i++) art.update(p, 1, 1 / 60); return art; }, a = make(true), b = make(false), moved = [0, 1].map((k) => a.tips[k].distanceTo(b.tips[k])); assert.ok(Math.min(...moved) > 0.8 && Math.max(...moved) > 1.2, `tilt ${tilt}: the axes moved ${moved.map((n) => n.toFixed(2))}`); }
});

// Knee slides: a cross slice for what's ahead, a side slice for what's beside you, and anything between while one turns into the other.
const SLIDES = [0, 0.3, 0.6, 1].flatMap((cross) => [-0.47, -0.2, 0, 0.16].flatMap((tilt) => [-50, 0, 50].flatMap((pitch) => [1, -1].map((side) => ({ cross, tilt, pitch: pitch * rad, side })))));
const slideSlice = (s, each) => { const art = new PlayerArt(new THREE.Scene()), p = { ...base(), sliding: true, slide: 'front', runSpeed: 24, speed: 24, vel: V(0, 0, -24), slashSide: s.side, slice: { ...s, yaw: 0 } }; for (let i = 0; i < 40; i++) art.update(p, 1, 1 / 60); const legs = ['ankleL', 'ankleR', 'kneeL', 'kneeR'].map((n) => art.joints[n].clone()), lean = art.pose.pitch; p.primed = true;
  for (let i = 0; i < 110; i++) { if (i === 45) { p.primed = false; p.attacking = true; p.slash = 0; } art.update(p, 1, 1 / 60); each(art, i, legs, lean); if (p.attacking && (p.slash += 1 / 60) > 0.32) p.attacking = false; } };
test('In a slide every slice is one a person could make, and the axes and hands never touch the ground', () => {
  for (const s of SLIDES) { let last = null; slideSlice(s, (art, i) => { const name = `cross ${s.cross}, tilt ${s.tilt}, pitch ${s.pitch.toFixed(1)}, side ${s.side}, frame ${i}`; human(art, name); check(art, name, 0.045); art.group.updateMatrixWorld(true); const v = V(), tips = art.tips.map((t) => t.clone()); if (i > 62 && last) tips.forEach((t, k) => assert.ok(t.distanceTo(last[k]) < 0.45, `${name}: axe ${k} jumped ${t.distanceTo(last[k]).toFixed(2)} on its way back`)); last = tips; for (const k of [0, 1]) { assert.ok(nearHead(art, k) > 0.12, `${name}: axe ${k} in the head`); for (const [y, z] of [[0, -1], [-0.235, -0.98], [-0.235, -0.585]]) { art.blades[k].localToWorld(v.set(0, y, z)); assert.ok(v.y > -1.03, `${name}: axe ${k} is ${(-1.03 - v.y).toFixed(2)} into the ground`); } } }); }
});
test('A slice in a slide keeps the legs where they were', () => { for (const s of SLIDES) slideSlice(s, (art, i, legs) => { if (i < 95) ['ankleL', 'ankleR', 'kneeL', 'kneeR'].forEach((n, k) => assert.ok(art.joints[n].distanceTo(legs[k]) < 0.3, `cross ${s.cross}, side ${s.side}, frame ${i}: ${n} moved ${art.joints[n].distanceTo(legs[k]).toFixed(2)}`)); }); });
test('The cross slice sends each axe to the other side, over the other', () => { slideSlice({ cross: 1, tilt: 0, pitch: 0, side: 1 }, (art, i) => { const [l, r] = art.tips; if (i === 44) assert.ok(l.x < -0.8 && r.x > 0.8 && Math.min(l.z, r.z) > 0, 'wound up wide open and back'); if (i === 58) assert.ok(l.x > 0.7 && r.x < -0.7, `${l.x} ${r.x}`); }); });
test('When a target ahead turns into one beside you, the axes go round in front, clear of the neck', () => {
  for (const side of [1, -1]) for (const to of [0, 1]) { const art = new PlayerArt(new THREE.Scene()), slice = { side, tilt: 0, pitch: 0, yaw: 0, cross: 1 - to }, p = { ...base(), sliding: true, slide: 'front', runSpeed: 24, speed: 24, vel: V(0, 0, -24), slashSide: side, primed: true, slice }; let last = null;
    for (let i = 0; i < 100; i++) { if (i > 40) slice.cross += (to - slice.cross) * 0.085; art.update(p, 1, 1 / 60); if (i < 40) continue; human(art, `side ${side}, to ${to}, frame ${i}`); art.blades.forEach((b, k) => { const d = V(0, 0, -1).applyQuaternion(b.quaternion); for (let u = 0; u < 1; u += 0.05) assert.ok(b.position.clone().addScaledVector(d, u).distanceTo(art.joints.neck) > 0.24, `side ${side}, to ${to}, frame ${i}: axe ${k} at the neck`); if (last) assert.ok(art.tips[k].distanceTo(last[k]) < 0.45, `side ${side}, to ${to}, frame ${i}: axe ${k} jumped ${art.tips[k].distanceTo(last[k]).toFixed(2)}`); }); last = art.tips.map((t) => t.clone()); } }
});
