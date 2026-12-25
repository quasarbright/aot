// Wall runs, wall jumps and the knee slide, on a long flat wall somewhere in the town.
import test from 'node:test';
import assert from 'node:assert/strict';
import { V, fresh, run, has, city } from './help.js';
import { plainWall } from '../src/wallrun.js';
import { RUNWALL as R, SPEED } from '../src/config.js';

const w = plainWall(city), into = w.out.clone().negate(), flat = (v) => Math.hypot(v.x, v.z);
// Beside the wall, `off` meters out, with speed along it and into it.
function beside(along, toward, { off = 1.6, y = 5, rise = 2 } = {}) { const g = fresh(w.foot.clone().addScaledVector(w.out, off).addScaledVector(w.along, along ? -8 : 0).setY(y)); g.player.vel.copy(w.along).multiplyScalar(along).addScaledVector(into, toward).setY(rise); return g; }
const alongKeys = { y: 1, look: w.along.clone().addScaledVector(into, 0.15).normalize() }, upKeys = { y: 1, look: into.clone() };
const space = (at, keys) => (i) => ({ ...keys, reelPressed: i === at, reel: i >= at && i < at + 3 });

test('Skimming a wall with a key held runs you along it, keeping most of your speed', () => {
  const g = beside(20, 4), p = g.player, log = run(g, 25, () => alongKeys); assert.ok(p.wallRun && p.wallRun.kind === 'side'); assert.equal(log.find((e) => e.type === 'wallrun').kind, 'side'); assert.ok(p.speedXZ > 17); assert.ok(p.pos.y > 4.9, 'gravity should be light at first');
});
test('A wall run needs a key held toward or along the wall, so you never stick by accident', () => {
  for (const keys of [{}, { y: -1, look: into.clone() }]) assert.ok(!has(run(beside(20, 4), 40, () => ({ look: w.along.clone(), ...keys })), 'wallrun'));
});
test('Reeling in on a hook past a wall never starts a wall run', () => {
  const g = beside(20, 3, { off: 2.5 }), log = run(g, 60, () => ({ ...alongKeys, look: w.along.clone().addScaledVector(into, 0.1).add(V(0, 0.2, 0)).normalize(), hooks: [true, true], reel: true })), at = log.find((e) => e.type === 'attach'); assert.ok(at); assert.ok(!log.some((e) => e.type === 'wallrun' && e.i > at.i));
});
test('A side run tires and lets you go, and you cannot start it again on the same wall without landing', () => {
  const g = beside(9, 2, { y: 7 }), log = run(g, 200, () => alongKeys); assert.ok(has(log, 'wallend')); const first = log.find((e) => e.type === 'wallrun').i, last = log.filter((e) => e.type === 'wallend').pop().i; assert.ok(last - first < R.time * 50 + 30);
});
test('Hitting a wall head-on with forward held runs you up it until the speed is gone, once', () => {
  const g = beside(0, 18, { off: 3 }), p = g.player; let top = 0; const log = run(g, 110, () => { top = Math.max(top, p.pos.y); return upKeys; }); assert.equal(log.filter((e) => e.type === 'wallrun').length, 1); assert.equal(log.find((e) => e.type === 'wallrun').kind, 'up'); assert.ok(top > 9, `only reached ${top}`); assert.ok(p.pos.y < top);
});
test('Space on a side run throws you off the wall with your speed', () => {
  const g = beside(20, 4), p = g.player; const log = run(g, 22, space(20, alongKeys)); assert.equal(log.find((e) => e.type === 'walljump').kind, 'side'); assert.ok(p.vel.dot(w.out) > R.off * 0.8 && p.vel.y > 5 && p.vel.dot(w.along) > 17);
});
test('A wall jump adds speed only up to 30, and above that you keep what you had', () => {
  for (const v of [15, 25, 29, 40]) { const g = beside(v, 4), p = g.player; let was = 0; run(g, 21, (i) => { if (i === 20) was = p.speedXZ; return space(20, alongKeys)(i); }); const now = flat(p.vel); assert.ok(p.vel.dot(w.out) > R.off * 0.8); assert.ok(now >= was - 0.3 && now <= Math.max(R.topJump, was) + 0.1, `${was} became ${now}`); }
});
test('Space on the way up hops higher, or backflips away when you pull back', () => {
  const hop = beside(0, 18, { off: 3 }); assert.equal(run(hop, 27, space(25, upKeys)).find((e) => e.type === 'walljump').kind, 'hop'); assert.ok(hop.player.vel.y > 7 && hop.player.vel.dot(w.out) < 4);
  const flip = beside(0, 18, { off: 3 }); const log = run(flip, 27, (i) => ({ ...space(25, upKeys)(i), y: i < 25 ? 1 : -1 })); assert.equal(log.find((e) => e.type === 'walljump').kind, 'flip'); assert.ok(flip.player.flip && flip.player.vel.dot(w.out) > 8);
});
test('A jump just after the wall lets you go still counts', () => {
  const g = beside(0, 12, { off: 2 }), p = g.player; let ended = 0; const log = run(g, 90, (i) => { if (!ended && i > 5 && !p.wallRun && p.leftWall) ended = i; return { ...upKeys, reelPressed: ended && i === ended + 4, reel: false }; }); assert.ok(ended); assert.ok(has(log, 'walljump'));
});
test('Bursts, hooks and slashes all work from a wall run', () => {
  assert.ok(has(run(beside(20, 4), 30, (i) => ({ ...alongKeys, vertical: i > 15 ? 1 : 0 })), 'burst')); assert.ok(has(run(beside(20, 4), 40, (i) => ({ ...alongKeys, slash: i > 8 && i < 20 })), 'slash')); assert.ok(has(run(beside(20, 4), 40, (i) => ({ ...alongKeys, look: w.along.clone().add(V(0, 0.4, 0)).addScaledVector(into, 0.2).normalize(), hooks: [i > 10, i > 10] })), 'fire'));
});
test('Landing fast slides you on your knees, easing down to a run, and you can jump out of it', () => {
  const land = (v) => { const g = beside(v, 0, { off: 5, y: 1.6, rise: -4 }); return g; }, keys = { y: 1, look: w.along.clone() };
  const g = land(30), p = g.player; let slid = 0; const log = run(g, 160, () => { if (p.sliding) slid++; return keys; }); assert.equal(log.filter((e) => e.type === 'slide').length, 1); assert.ok(slid > 30 && slid < 110, `slid for ${slid} ticks`); assert.ok(!p.sliding && flat(p.vel) <= SPEED.run + 0.5);
  assert.ok(!has(run(land(12), 60, () => keys), 'slide'), 'a normal landing should not slide');
  const out = land(30); assert.ok(has(run(out, 60, space(20, keys)), 'jump')); 
});
