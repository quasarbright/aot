import test from 'node:test';
import assert from 'node:assert/strict';
import { V, fresh, run, has } from './help.js';
import { rng } from '../src/math.js';
import { gradeKill } from '../src/game.js';

// Flies level past the neck and lets go `off` seconds after the closest point (before it when negative).
const past = (speed, off, dx = 0.9, dy = 0.4) => { const g = fresh(), t = g.addTitan(V(0, 0, 85), 0), n = t.point('nape').clone(), p = g.player; t.roam = () => {}; p.reset(V(n.x + dx, n.y + dy, n.z + speed * 0.7)); p.vel.set(0, 0, -speed); g.events.length = 0; const when = Math.round((0.7 + off) * 50), log = []; for (let i = 0; i < 80; i++) { if (p.pos.z > n.z - 1) p.vel.y = 0.26; log.push(...run(g, 1, () => ({ slash: i < when }))); } return log; };
test('A neck cut counts from 0.35 seconds early to 0.2 late, or 9 meters past', () => { for (const v of [22, 35, 55]) { for (const off of [-0.35, -0.2, -0.1, 0, 0.06, Math.min(0.19, 7.6 / v)]) assert.ok(has(past(v, off), 'kill'), `${v} m/s, ${off} s`); for (const off of [-0.6, -0.54, 0.28, 0.35]) assert.ok(!has(past(v, off), 'kill'), `${v} m/s, ${off} s`); } });
test('Letting go long after a good pass says Too Late', () => { for (const v of [22, 35, 55]) assert.equal(past(v, 0.3).find((e) => e.type === 'miss')?.why, 'Too late', String(v)); });
test('A late release can’t save a pass that was too wide or too slow', () => { assert.ok(!has(past(35, 0.06, 3.1, 0), 'kill')); assert.ok(!has(past(14, 0.06), 'kill')); });
test('One pass gives one cut, however often you tap', () => { const g = fresh(), t = g.addTitan(V(0, 0, 85), 0), n = t.point('nape').clone(), p = g.player; t.roam = () => {}; p.reset(V(n.x + 0.9, n.y, n.z + 25)); p.vel.set(0, 0.5, -35); assert.ok(run(g, 80, (i) => ({ slashTap: i % 3 === 0 })).filter((e) => e.type === 'kill').length <= 1); });
test('A decent player’s aim and timing kills most of the time, a sloppy one’s often', () => {
  const r = rng(9), gauss = () => { let s = 0; for (let i = 0; i < 12; i++) s += r(); return s - 6; }, rate = (late, spread, aim) => { let k = 0; for (let i = 0; i < 60; i++) if (has(past([22, 35, 55][i % 3], late + spread * gauss(), 0.7 + aim * 0.7 * gauss(), 0.3 + aim * 0.7 * gauss()), 'kill')) k++; return k / 60; };
  const decent = rate(-0.03, 0.09, 0.8), sloppy = rate(-0.03, 0.14, 1.1), late = rate(0.05, 0.09, 0.8); assert.ok(decent > 0.85, `decent ${decent}`); assert.ok(sloppy > 0.65 && sloppy < 0.95, `sloppy ${sloppy}`); assert.ok(late > 0.75, `late ${late}`);
});
test('A miss gives the true reason', () => {
  const why = (off, dx, dy) => past(35, off, dx, dy).find((e) => e.type === 'miss')?.why;
  assert.equal(why(-0.1, 3.4, 0), 'Too far to the side'); assert.equal(why(-0.1, -3.4, 0), 'Too far to the side'); assert.equal(why(0, 4.2, 0.2), 'Too far to the side'); assert.equal(why(-0.55, 0.5, 0.2), 'Too early'); assert.equal(why(-0.1, 0, 3.4), 'Too high');
  for (const off of [-0.5, -0.2, 0, 0.1]) for (const dx of [-4, -2.6, 0.9, 2.6, 4]) assert.notEqual(why(off, dx, 0.3), 'Come from behind', `${off} ${dx}`);
});
test('A clean fast kill on an alert titan shatters it, a scrappy one melts it, and a late one never shatters', () => {
  assert.equal(gradeKill({ speed: 46, off: 0.5, early: 0.05, danger: 0.5 }).rank, 'shattered'); assert.equal(gradeKill({ speed: 32, off: 0.8, early: 0.08 }).rank, 'iced'); assert.equal(gradeKill({ speed: 20, off: 1.9, early: 0.28 }).rank, 'melted');
  for (let speed = 17; speed <= 60; speed++) assert.notEqual(gradeKill({ speed, off: 0, late: 0.02, danger: 1 }).rank, 'shattered');
});
