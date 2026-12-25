import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE, V } from '../src/math.js';
import { PlayerArt, armFaults } from '../src/art/player.js';

// Every way the player can be posed. Each starts from standing, so the moves in between are checked too.
const base = () => ({ prevPos: V(), pos: V(), prevRot: new THREE.Quaternion(), rot: new THREE.Quaternion(), time: 0, runSpeed: 0, grounded: true, speed: 0, vel: V(), wall: 0, hooks: [] });
const air = { grounded: false, vel: V(0, -4, -24), speed: 24 };
export const POSES = {
  standing: {}, running: { runSpeed: 10 }, sliding: { sliding: true }, crouching: { jump: { fired: false } }, 'soft landing': { landing: { kind: 'soft' } }, 'hard landing': { landing: { kind: 'hard' } },
  falling: air, swinging: { ...air, hooked: true }, reeling: { ...air, hooked: true, gas: true }, bursting: { ...air, burst: true }, dodging: { ...air, evade: { t: 0.3 } }, 'wall running': { grounded: false, wall: 1 }, perched: { perched: true }, grabbed: { grabbed: true },
  'wound up': { ...air, primed: true }, 'wound up standing': { heldSlash: true }, 'wound up running': { heldSlash: true, runSpeed: 10 },
};
const inner = (art, v) => { const o = art.pose, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-o.pitch, o.twist, o.roll, 'YXZ')); return v.clone().sub(art.joints.pelvis).applyQuaternion(q.invert()); };
const check = (art, name) => { for (const s of ['L', 'R']) { const [a, b, c] = ['shoulder', 'elbow', 'wrist'].map((n) => inner(art, art.joints[n + s])), f = armFaults(a, b, c, art.joints.skull); assert.ok(f.head < 0.02 && f.chest < 0.03 && f.limit < 0.1, `${name}, ${s} arm: ${JSON.stringify(f)} ${[a, b, c].map((v) => v.toArray().map((n) => n.toFixed(2)))}`); } };

test('Arms never pass through the head or chest, or bend where a person’s can’t', () => {
  for (const [name, set] of Object.entries(POSES)) { const art = new PlayerArt(new THREE.Scene()), p = { ...base() }; for (let i = 0; i < 20; i++) art.update(p, 1, 1 / 60); Object.assign(p, set); for (let i = 0; i < 90; i++) { p.time += 1 / 60; art.update(p, 1, 1 / 60); check(art, `${name} frame ${i}`); } }
});
test('The cut is clean all the way through', () => {
  const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...air, primed: true }; for (let i = 0; i < 60; i++) art.update(p, 1, 1 / 60);
  p.primed = false; p.attacking = true; for (p.slash = 0; p.slash < 0.35; p.slash += 1 / 60) { art.update(p, 1, 1 / 60); check(art, `cut at ${p.slash.toFixed(2)}`); }
  p.attacking = false; for (let i = 0; i < 60; i++) { art.update(p, 1, 1 / 60); check(art, `after the cut ${i}`); }
});

const grounded = ['standing', 'running', 'crouching', 'soft landing', 'hard landing', 'wound up standing', 'wound up running'];
test('On the ground a foot stays near the ground, and no foot goes above the hips', () => {
  for (const name of grounded) { const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...POSES[name] }; for (let i = 0; i < 120; i++) { p.time += 1 / 60; art.update(p, 1, 1 / 60); if (i < 30) continue; const j = art.joints, low = Math.min(j.ankleL.y, j.ankleR.y); for (const s of ['L', 'R']) assert.ok(j['ankle' + s].y < j['hip' + s].y - 0.15, `${name}: foot ${s} at ${j['ankle' + s].y.toFixed(2)}`); assert.ok(low < -0.6, `${name}: both feet up at ${low.toFixed(2)}`); } }
});
// The first moments of the wind-up are let off: the blades whip past the boxes there too fast to see.
test('Blades stay out of the gear boxes', () => {
  const art = new PlayerArt(new THREE.Scene()), p = { ...base(), ...air }, v = V(), run = (n, label) => { for (let i = 0; i < n; i++) { if (p.attacking) p.slash += 1 / 60; art.update(p, 1, 1 / 60); art.group.updateMatrixWorld(true); let worst = 0; for (const b of art.blades) for (const box of art.boxes) for (let u = 0.1; u <= 0.98; u += 0.04) { b.localToWorld(v.set(0, 0, -u)); box.worldToLocal(v); worst = Math.max(worst, Math.min(0.06 - Math.abs(v.x), v.y + 0.115, 0.145 - v.y, v.z + 0.12, 0.45 - v.z)); } if (label === 'wind-up' && i < 8) continue; assert.ok(worst < 0.03, `${label} frame ${i}: ${worst.toFixed(3)} deep`); } };
  run(60, 'flying'); p.primed = true; run(60, 'wind-up'); p.primed = false; p.attacking = true; p.slash = 0; run(17, 'cut'); p.attacking = false; run(60, 'return');
});
