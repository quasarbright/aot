// What a burst does to your speed, how it's asked for, and how it looks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { V, fresh, run, has } from './help.js';
import { THREE } from '../src/math.js';
import { BURST, LIMIT, SPIN, TICK } from '../src/config.js';
import { PlayerArt, armFaults } from '../src/art/player.js';

const WAY = { w: V(0, 0, -1), s: V(0, 0, 1), a: V(-1, 0, 0), d: V(1, 0, 0), up: V(0, 1, 0), down: V(0, -1, 0) }, KEYS = Object.keys(WAY), out = (k) => BURST.out[k] ?? BURST.out.level;
const press = (k, at = 0) => (i) => (k === 'up' || k === 'down' ? { vertical: i === at ? (k === 'up' ? 1 : -1) : 0 } : { taps: i === at || i === at + 4 ? [k] : i === at + 2 ? [k.toUpperCase()] : [] });
const start = (vel) => { const g = fresh(V(0, 45, 180)); g.player.vel.copy(vel); return g; };
// Your speed before and after, with the fall taken out.
const burst = (k, vel) => { const g = start(vel), p = g.player; let before = null, n = 0; run(g, 40, (i) => { if (!has([...p.events], 'x') && p.burstAt < 0) before = p.vel.clone(); if (p.burstAt > 0 && !p.burst && !n) n = p.vel.clone(); return press(k)(i); }); return { before, after: n, p }; };
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 0.8, `${why}: ${a.toFixed(2)}, not ${b.toFixed(2)}`);

test('A burst from a standstill leaves you at its own speed, that way', () => { for (const k of KEYS) { const { before, after } = burst(k, V()); near(after.dot(WAY[k]), Math.max(0, before.dot(WAY[k])) + out(k), k); } });
test('Speed you already had that way is added to', () => { for (const k of KEYS) { const { before, after } = burst(k, WAY[k].clone().multiplyScalar(20)); near(after.dot(WAY[k]), before.dot(WAY[k]) + out(k), k); } });
test('Speed the other way is gone', () => { for (const k of KEYS) { const { after } = burst(k, WAY[k].clone().multiplyScalar(-30)); near(after.dot(WAY[k]), out(k), k); } });
test('Speed across a burst is left alone, up and down included', () => { for (const k of KEYS) { const across = V(17, 13, -21), d = WAY[k]; across.addScaledVector(d, -across.dot(d)); const { before, after } = burst(k, across); const a = before.addScaledVector(d, -before.dot(d)), b = after.addScaledVector(d, -after.dot(d)); assert.ok(a.distanceTo(b) < 0.8, `${k}: ${a.toArray()} became ${b.toArray()}`); } });
test('It hits at once: the very next step already has all of it and more', () => { for (const k of KEYS) { const g = start(V()), p = g.player; let first = null; run(g, 12, (i) => { if (p.burstAt > 0 && first === null) first = p.vel.dot(WAY[k]); return press(k)(i); }); assert.ok(first > out(k) + BURST.surge * 0.6, `${k}: ${first}`); } });
test('Only the surge goes over the speed limit', () => { for (const k of KEYS) { const g = start(WAY[k].clone().multiplyScalar(48)), p = g.player; run(g, 40, (i) => { const over = p.burst ? BURST.surge : 0; assert.ok(p.speedXZ <= LIMIT.horizontal + over + 0.01 && Math.abs(p.vel.y) <= LIMIT.vertical + over + 0.01, `${k} ${i}`); return press(k)(i); }); } });
test('Up and down take one press, and holding on does nothing more', () => { for (const v of [1, -1]) assert.equal(run(start(V()), 60, () => ({ vertical: v })).filter((e) => e.type === 'burst').length, 1); });
test('One burst can cancel another, after a very short gap', () => {
  const second = (gap) => run(start(V()), 40, (i) => ({ vertical: i === 2 ? 1 : i === 2 + gap ? -1 : 0 })).filter((e) => e.type === 'burst').length; assert.equal(second(Math.round(LIMIT.burstCooldown / TICK) - 2), 1); assert.equal(second(Math.round(LIMIT.burstCooldown / TICK)), 2);
  const g = start(V()); run(g, 40, (i) => ({ vertical: i === 2 ? 1 : i === 11 ? -1 : 0 })); assert.ok(g.player.vel.y < -out('down') + 1, String(g.player.vel.y));
});
test('With less than a third of the bar there is no burst, and it says so', () => { const g = start(V()); g.player.tank = BURST.cost - 1; const log = run(g, 12, press('up')); assert.ok(!has(log, 'burst') && has(log, 'noburst')); });
test('A hook can be thrown in the middle of a burst', () => { const g = fresh(V(0, 14, 120)), log = run(g, 12, (i) => ({ look: V(-0.8, 0, -0.6), vertical: i === 2 ? 1 : 0, hooks: [i > 3, false] })); assert.ok(log.some((e) => e.type === 'fire' && e.i <= 6)); });
test('A burst away from a hook is not stopped by the cable', () => { const g = fresh(V(0, 14, 120)), p = g.player, look = V(-0.8, 0, -0.6), held = { look, hooks: [true, false] }; run(g, 30, () => held); assert.ok(p.left); const away = p.pos.clone().sub(p.hooks[0].target).normalize(), from = p.pos.clone(); run(g, 14, (i) => ({ ...held, ...press('s')(i) })); assert.ok(p.pos.clone().sub(from).dot(away) > 2, String(p.pos.clone().sub(from).dot(away))); });
test('Breaking out of a hand throws you clear in a spin', () => {
  const g = fresh(V(0, 11, 78)), t = g.addTitan(V(0, 0, 85), 0), p = g.player; p.grab({ titan: t, side: 'R' }); g.grabTime = 0; t.hold(p, 'R'); g.struggle = 0.999; g.events.length = 0;
  let log = run(g, 1, () => ({ slashTap: true })); assert.ok(has(log, 'escape') && has(log, 'spin') && p.spin); assert.ok(p.speed > SPIN.out - 2, String(p.speed)); const from = p.pos.clone(); log = run(g, Math.ceil(SPIN.time / TICK)); assert.ok(!p.spin && p.pos.distanceTo(from) > 6 && !has(log, 'grabbed'));
});
test('A hand that reaches you while you spin is cut, and can’t hold you', () => {
  const go = (spin) => { const g = fresh(V(0, 11, 78)), t = g.addTitan(V(0, 0, 85), 0), p = g.player; t.alert = 100; const log = run(g, 150, () => { p.pos.set(0, 11, 78); p.vel.set(0, 0, 0); if (spin) p.spin = { t: 0 }; return {}; }); return [has(log, 'grabbed'), has(log, 'evade')]; }; assert.deepEqual(go(false), [true, false]); assert.deepEqual(go(true), [false, true]);
});

const inner = (art, v) => { const o = art.pose, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-o.pitch, o.twist, o.roll, 'YXZ')); return v.clone().sub(art.joints.pelvis).applyQuaternion(q.invert()); };
const sound = (art, name) => { const skull = art.joints.neck.clone().lerp(art.joints.headTop, 0.53); ['L', 'R'].forEach((s, k) => {
  const [a, b, c] = ['shoulder', 'elbow', 'wrist'].map((n) => inner(art, art.joints[n + s])), f = armFaults(a, b, c, art.joints.skull); assert.ok(f.head < 0.02 && f.chest < 0.03 && f.limit < 0.1, `${name}, ${s} arm: ${JSON.stringify(f)}`);
  const d = art.pose['blade' + s].clone().normalize(); for (let u = 0.1; u < 1; u += 0.05) assert.ok(art.blades[k].position.clone().addScaledVector(d, u).distanceTo(skull) > 0.13, `${name}: axe ${s} in the head`); }); };
const flying = () => ({ prevPos: V(), pos: V(), prevRot: new THREE.Quaternion(), rot: new THREE.Quaternion(), time: 0, runSpeed: 0, grounded: false, vel: V(0, -4, -24), speed: 24, wall: 0, hooks: [], slashSide: 1 });
test('Every burst pose, the spin, and a slash held through them keep the arms and axes sound', () => {
  for (const extra of [{}, { hooked: true }, { primed: true }]) for (const k of [...KEYS, 'spin']) { const art = new PlayerArt(new THREE.Scene()), p = Object.assign(flying(), extra); for (let i = 0; i < 40; i++) art.update(p, 1, 1 / 60);
    if (k === 'spin') p.spin = { t: 0 }; else p.dash = { key: k, t: 0 }; for (let i = 0; i < 70; i++) { p.time += 1 / 60; for (const [n, end] of [['spin', SPIN.time], ['dash', BURST.show]]) if (p[n] && (p[n].t += 1 / 60) >= end) p[n] = null; art.update(p, 1, 1 / 60); sound(art, `${k} ${Object.keys(extra)} frame ${i}`); } }
});
// Mike: the character is "still kind of in control, but also is affected by the burst".
const riding = (k, frames) => { const art = new PlayerArt(new THREE.Scene()), p = flying(); p.dash = { key: k, t: 0 }; for (let i = 0; i < frames; i++) { p.dash.t += 1 / 60; art.update(p, 1, 1 / 60); } return { art, p }; };
test('The shove throws the feet and axes behind the body, whichever way it goes', () => { for (const k of KEYS) { const { art } = riding(k, 8), at = (v) => v.dot(WAY[k]), mid = (at(art.world(art.joints.chest)) + at(art.world(art.joints.pelvis))) / 2; for (const n of ['ankleL', 'ankleR']) assert.ok(at(art.world(art.joints[n])) < mid - 0.05, `${k}: ${n} leads`); assert.ok(at(art.tips[0]) + at(art.tips[1]) < 2 * mid - 0.5, `${k}: the axes lead`); } });
// Mike: "Make it so your arms aren't wobbly when you burst."
test('Her arms go straight to where they stay, with no wobble', () => { for (const k of KEYS) { const art = new PlayerArt(new THREE.Scene()), p = flying(), path = []; for (let i = 0; i < 30; i++) art.update(p, 1, 1 / 60); p.dash = { key: k, t: 0 }; while ((p.dash.t += 1 / 60) < BURST.hold) { p.time += 1 / 60; art.update(p, 1, 1 / 60); path.push(['L', 'R'].map((s) => art.joints['wrist' + s].clone().sub(art.joints['shoulder' + s]))); }
  for (const n of [0, 1]) { const left = path.map((f) => f[n].distanceTo(path.at(-1)[n])); left.forEach((d, i) => assert.ok(!i || d < left[i - 1] + 0.004, `${k}: hand ${n} goes back out at frame ${i}, by ${(d - left[i - 1]).toFixed(3)}`)); } } });
test('Then you hold still, braced: no flapping', () => { for (const k of KEYS) { const { art, p } = riding(k, 20); let was = null; for (let i = 0; i < 6; i++) { p.dash.t += 1 / 60; art.update(p, 1, 1 / 60); const now = ['wristL', 'wristR', 'ankleL', 'ankleR'].map((n) => art.joints[n].clone()); if (was) now.forEach((v, n) => assert.ok(v.distanceTo(was[n]) < 0.012, `${k}: limb ${n} moved ${v.distanceTo(was[n]).toFixed(3)} in a frame`)); was = now; } } });
test('Up bursts alone can\u2019t keep you flying: three, then you come down', () => { const g = start(V()), p = g.player; let t = 0, n = 0; while (!p.grounded && t++ < 3000) { const was = p.burstAt; run(g, 1, () => ({ vertical: t % 12 ? 0 : 1 })); if (p.burstAt !== was) n++; } assert.equal(n, 3); assert.ok(p.grounded); });
test('Gas comes back while you hang on a hook', () => { const g = start(V()), p = g.player; run(g, 1); p.tank = 0; Object.defineProperty(p, 'hooked', { get: () => true }); for (let i = 0; i < 3.5 / TICK; i++) p.fillTank(); assert.equal(p.tank, BURST.tank); });
test('The kick\u2019s extra shove doesn\u2019t count for the score', () => { const g = start(V()), p = g.player; run(g, 1); p.vel.set(0, 0, 0); p.startBurst('w'); assert.ok(p.speed > BURST.out.level + 10); near(p.ownSpeed, BURST.out.level, 'own speed'); });
