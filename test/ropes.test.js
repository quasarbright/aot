// Hooks come out of her wrists. Mike: "your arm should be outstretched in the direction that the grapple is hooked. Just make sure that your arm doesn't go through your head or something."
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE, V } from '../src/math.js';
import { RUNWALL } from '../src/config.js';
import { PlayerArt } from '../src/art/player.js';
import { faults } from '../tools/motion-graph.mjs';
import { SCENES } from '../src/scenes.js';
import { Stage } from '../src/stage.js';
import { MenuScene } from '../src/menu-scene.js';
import { city } from './help.js';
import { POSES, base, air, tick, check, human } from './poses.js';

const rad = Math.PI / 180, WAYS = []; for (const el of [-60, -20, 20, 55, 88]) for (let az = 0; az < 360; az += el > 80 ? 360 : 60) WAYS.push(V(Math.sin(az * rad) * Math.cos(el * rad), Math.sin(el * rad), -Math.cos(az * rad) * Math.cos(el * rad)));
const name = (v) => (v ? v.toArray().map((n) => n.toFixed(1)).join(' ') : 'free'), hooks = (l, r) => [l, r].map((v) => (v ? { state: 'attached', target: v.clone().multiplyScalar(25) } : { state: 'idle' }));
const run = (art, p, n, see) => { for (let i = 0; i < n; i++) { tick(p); if (p.attacking) p.slash += 1 / 60; art.update(p, 1, 1 / 60); if (see) see(i); } };
const apart = (a, b, c, d) => { let near = 9; for (let i = 0; i <= 10; i++) { const p = a.clone().lerp(b, i / 10); for (let k = 0; k <= 10; k++) near = Math.min(near, p.distanceTo(c.clone().lerp(d, k / 10))); } return near; };
const off = (art, p, i) => { const s = 'LR'[i], fore = art.joints['wrist' + s].clone().sub(art.joints['elbow' + s]).applyQuaternion(art.group.quaternion); return fore.angleTo(p.hooks[i].target.clone().sub(art.reelPoint[i])) / rad; };
const flying = (l, r, set = {}) => { const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...air, height: 20, slashSide: 1, ...set }; run(art, p, 4); p.hooks = hooks(l, r); p.hooked = true; return [art, p]; };

test('Hanging from a hook in any direction, that arm points along the rope and no arm goes through her', () => {
  for (const i of [0, 1]) for (const w of WAYS) { const [art, p] = flying(i ? null : w, i ? w : null), say = `${'LR'[i]} hook ${name(w)}`; run(art, p, 60, (f) => { check(art, `${say}, frame ${f}`); human(art, `${say}, frame ${f}`); }); assert.ok(off(art, p, i) < 50, `${say}: the arm is ${off(art, p, i).toFixed(0)} degrees off the rope`); }
});
test('Any two hooks at once make sense, crossed and behind her too', () => {
  for (const [n, l] of WAYS.entries()) for (const [m, r] of WAYS.entries()) { if ((n + m) % 3) continue; const [art, p] = flying(l, r), say = `left ${name(l)}, right ${name(r)}`; run(art, p, 45); check(art, say); human(art, say); const j = art.joints; for (const i of [0, 1]) assert.ok(off(art, p, i) < 80, `${say}: the ${'LR'[i]} arm is ${off(art, p, i).toFixed(0)} degrees off`); assert.ok(apart(j.elbowL, j.wristL, j.elbowR, j.wristR) > 0.04, `${say}: the arms go through each other`); }
});
test('With the ropes crossed she turns round to face the camera', () => { // Mike: "you could make the character actually face you or something"
  const [art, p] = flying(V(1, 0.3, 0.1).normalize(), V(-1, 0.3, 0.1).normalize()); run(art, p, 60); assert.ok(V(0, 0, -1).applyQuaternion(art.group.quaternion).z > 0.5);
});
test('One-handed slices work in every slant with the other hand on a rope', () => {
  for (const i of [0, 1]) for (const w of WAYS) for (const side of [1, -1]) for (const tilt of [-90, -50, 0, 50, 90]) { if ((WAYS.indexOf(w) + tilt / 10 + i + (side > 0)) % 2) continue; const [art, p] = flying(i ? null : w, i ? w : null, { slashSide: side, slice: { side, tilt: tilt * rad, pitch: 0, yaw: 0 } }), say = `${'LR'[i]} hook ${name(w)}, side ${side}, tilt ${tilt}`;
    run(art, p, 20); p.primed = true; run(art, p, 30, (f) => check(art, `${say}, wind-up ${f}`)); const from = art.tips[1 - i].clone(), rest = art.tips[i].clone(); p.primed = false; p.attacking = true; p.slash = 0; p.cutHands = [i !== 0, i !== 1]; let moved = 0, idle = 0; run(art, p, 16, (f) => { check(art, `${say}, cut ${f}`); human(art, `${say}, cut ${f}`); moved = Math.max(moved, from.distanceTo(art.tips[1 - i])); idle = Math.max(idle, rest.distanceTo(art.tips[i])); });
    assert.ok(moved > 1, `${say}: the free axe only moved ${moved.toFixed(2)}`); assert.ok(art.ropes[i].stow === 1 && idle < moved, `${say}: the hip axe swung`); }
});
test('An axe goes to the hip when its hand hooks, and is back in the hand in a fifth of a second', () => {
  const [art, p] = flying(null, V(0.3, 0.6, -0.7)); run(art, p, 8); const j = art.joints, held = (i) => art.blades[i].position.distanceTo(j['grip' + 'LR'[i]]); assert.equal(art.ropes[1].stow, 1); assert.equal(art.ropes[0].stow, 0); assert.ok(art.blades[1].position.distanceTo(art.joints.gripR) > 0.3); p.hooks = hooks(null, null); p.hooked = false; run(art, p, 12); assert.ok(art.blades[1].position.distanceTo(art.joints.gripR) < 0.01, `${held(1)}`);
});
test('Hip axes and rope arms stay out of the snow, her legs and walls', () => {
  const walls = { 'running along a wall on the right': V(1, 0, 0), 'running along a wall on the left': V(-1, 0, 0), 'running up a wall': V(0, 0, -1) }, v = V();
  for (const [pose, set] of Object.entries(POSES)) { if (pose === 'grabbed') continue; for (const w of WAYS) { const to = walls[pose], ground = set.grounded !== false; if (to && w.dot(to) > 0.2 || ground && w.y < 0) continue; const art = new PlayerArt(new THREE.Scene()), p = { ...base(), slashSide: 1, ...set }, say = `${pose}, hooks ${name(w)}`; run(art, p, 20); p.hooks = hooks(w, w); p.hooked = true; run(art, p, 45, (f) => {
    human(art, say); if (f < 16) return; art.group.updateMatrixWorld(true); const j = art.joints; art.blades.forEach((b) => { for (let u = 0; u <= 1; u += 0.1) { b.localToWorld(v.set(0, 0, -u)); if (ground) assert.ok(v.y > -1.03, `${say}: an axe is ${(-1 - v.y).toFixed(2)} into the snow`); if (to) assert.ok(v.dot(to) < RUNWALL.gap + 0.03, `${say}: an axe is in the wall`); } });
    if (to) for (const n of ['wristL', 'wristR']) { art.group.localToWorld(v.copy(j[n])); assert.ok(v.dot(to) < RUNWALL.gap + 0.02, `${say}: ${n} is in the wall`); } }); } }
});
test('Flying past what she’s hooked to, the arm follows it round without a jump', () => {
  for (const at of [V(3, 6, -14), V(-3, 6, -14), V(8, 0, -14), V(-8, 0, -14), V(0.5, 10, -14)]) for (const i of [0, 1]) { const [art, p] = flying(null, null); p.hooks[i] = { state: 'attached', target: at }; const seen = { hand: [], elbow: [], axe: [] }, s = 'LR'[i]; for (let f = 0; f < 160; f++) { p.pos.z = p.prevPos.z = -Math.max(0, f - 40) * 0.25; run(art, p, 1); if (f < 40) continue; seen.hand.push(art.joints['wrist' + s].toArray()); seen.elbow.push(art.joints['elbow' + s].toArray()); seen.axe.push(art.tips[i].clone().sub(p.pos).toArray()); check(art, `past ${name(at)}, ${s} arm, frame ${f}`, 0.045); }
    for (const [n, v] of Object.entries(seen)) { const o = faults(v); assert.ok(Math.max(...o.move) < 0.25, `past ${name(at)}, ${s} hook: the ${n} moves ${Math.max(...o.move).toFixed(2)} in a frame`); } }
});
test('The hero on the title screen has a real pose, with one hand on the rope and the other ready to cut', () => {
  const m = new MenuScene(city), p = m.game.player, art = new PlayerArt(new THREE.Scene()); run(art, p, 40); for (const [n, v] of Object.entries(art.joints)) if (v.isVector3) assert.ok(Number.isFinite(v.x + v.y + v.z), n); human(art, 'title screen'); assert.equal(art.ropes[0].on, 1); assert.equal(art.ropes[1].on, 0);
});
// Mike's photo: hips back, feet braced on the wall, a hand on the hook close to it. "But if there's no wall ahead, just have the legs hang."
for (const [id, feet] of [['perch', [1, 1]], ['perch-one', [1, 1]], ['perch-edge', null], ['perch-beam', [0, 0]], ['perch-slice', [1, 1]]]) test(`Reeled up to a hook, scene ${id}: feet go on the wall where there is one, and nothing goes into it`, () => {
  const s = new Stage(city, SCENES.find((x) => x.id === id)), art = new PlayerArt(new THREE.Scene()), v = V(), inside = (at) => city.world.convexes.some((c) => at.x > c.min.x && at.x < c.max.x && at.z > c.min.z && at.z < c.max.z && at.y < c.max.y && c.planes.every((f) => f.n.dot(at) < f.d - 0.03)); let last = null;
  for (let n = 0; n < 190; n++) { s.tick(); const p = s.game.player; art.update(p, 1, 1 / 50); if (n < 15) continue; human(art, `${id} at ${(n / 50).toFixed(2)} s`); art.group.updateMatrixWorld(true); const j = art.joints;
    for (const k of ['pelvis', 'chest', 'headTop', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'toeL', 'toeR', 'wristL', 'wristR', 'elbowL', 'elbowR']) assert.ok(!inside(art.group.localToWorld(v.copy(j[k]))), `${id} at ${(n / 50).toFixed(2)} s: ${k} is in the wall`);
    art.blades.forEach((b, i) => { for (let u = 0; u <= 1; u += 0.1) assert.ok(!inside(b.localToWorld(v.set(0, 0, -u))), `${id} at ${(n / 50).toFixed(2)} s: axe ${i} is in the wall`); });
    const now = [j.pelvis, j.ankleL, j.ankleR].map((q) => art.group.localToWorld(q.clone())); if (last && n > 40) now.forEach((q, i) => assert.ok(q.distanceTo(last[i]) < 0.12, `${id} at ${(n / 50).toFixed(2)} s jumps ${q.distanceTo(last[i]).toFixed(2)}`)); last = now; }
  const b = art.brace; if (feet) feet.forEach((on, i) => assert.ok(Math.abs(b.foot[i] - on) < 0.05, `foot ${i}`)); else assert.ok(Math.abs(b.foot[0] - b.foot[1]) > 0.9, 'one foot on, one hanging');
  ['L', 'R'].forEach((k, i) => { if (b.foot[i] < 0.9) return; const at = art.group.localToWorld(art.joints['ankle' + k].clone()), hit = city.world.raycast(at, b.n.clone().negate(), 1); assert.ok(hit && hit.dist < 0.14, `${id}: foot ${k} is ${hit && hit.dist.toFixed(2)} from the wall`); });
});
