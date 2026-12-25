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
