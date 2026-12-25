import test from 'node:test';
import assert from 'node:assert/strict';
import { V, fresh, run, has, pass, city } from './help.js';
import { Game } from '../src/game.js';
import { input } from './help.js';

const facing = (t, p) => t.forward.angleTo(p.pos.clone().sub(t.pos).setY(0)) * 180 / Math.PI;
test('Cutting the nape kills, from a quick release to a slightly early one', () => { for (const speed of [25, 40, 60]) for (const frames of [1, 4, 8, 12]) { const r = pass({ speed, frames }); assert.ok(has(r.log, 'kill'), `${speed} m/s, ${frames} frames early`); assert.equal(r.g.kills, 1); } });
test('Passing a little beside the nape still counts', () => { for (const [dx, dy] of [[1.4, 0], [-1.4, 0], [0, 1.4], [1, 1]]) assert.ok(has(pass({ dx, dy }).log, 'kill'), `${dx},${dy}`); });
test('A release far too early misses, and so does never letting go', () => { assert.ok(!has(pass({ frames: 24 }).log, 'kill')); assert.ok(!has(pass({ frames: -60 }).log, 'kill')); });
test('A quick tap of slash cuts too', () => assert.ok(has(pass({ tap: true }).log, 'kill')));
test('Too slow a cut says so and does not kill', () => { const { log } = pass({ speed: 14, frames: 3 }); assert.ok(!has(log, 'kill')); assert.equal(log.find((e) => e.type === 'miss')?.why, 'Too slow'); });
test('One cut never kills the same titan twice', () => assert.equal(pass({}).log.filter((e) => e.type === 'kill').length, 1));
test('Cutting a knee drops the titan without killing it', () => { const { log, t } = pass({ part: 'kneeL', speed: 35 }); assert.ok(has(log, 'knee')); assert.ok(!t.dead); assert.ok(t.injured.knee > 0); });
test('A titan that has noticed you turns to face you wherever you stand near it', () => {
  for (const [x, z] of [[9, 0], [-9, 0], [0, 10], [6, 7]]) { const g = fresh(V(x, 1.03, 85 + z)), t = g.addTitan(V(0, 0, 85), 0); t.alert = 100; let best = 180; for (let i = 0; i < 400 && !g.player.grabbed && !g.over; i++) { run(g, 1); if (!g.player.grabbed) best = Math.min(best, facing(t, g.player)); } assert.ok(best < 45, `standing at ${x},${z}: ${best.toFixed(0)} degrees off`); }
});
test('A titan grabs you when you stand in front of it, and the first grab can be broken', () => { for (const z of [81, 79, 77, 72, 65]) { const g = fresh(V(0, 1.03, z)); g.addTitan(V(0, 0, 85), 0); const log = run(g, 600); assert.ok(has(log, 'grabbed'), `standing ${85 - z} m in front`); assert.ok(has(log, 'escape')); } });
test('A titan reaches for you in the air in front of its face', () => { let grabs = 0; for (let k = 0; k < 6; k++) { const g = fresh(V(0, 10, 78)); g.addTitan(V(0, 0, 85), 0); for (let i = 0; i < 300 && !g.player.grabbed && !g.over; i++) { g.player.vel.set(0, 0, 0); g.player.pos.y = 9 + k * 0.6; run(g, 1); } if (g.player.grabbed || g.over) grabs++; } assert.ok(grabs >= 5, `${grabs} of 6`); });
test('Standing still is not a way to win', () => { const g = new Game(city, { seed: 5 }); g.player.reset(V(0, 1.03, 60)); for (let i = 0; i < 50 * 300 && !g.over; i++) { g.tick(input(g.player, { slash: i % 20 < 10 })); g.events.length = 0; } assert.ok(g.over, 'survived five minutes'); assert.equal(g.kills, 0); });
test('Titans keep coming, never more than six at once', () => { const g = new Game(city, { seed: 2 }); g.player.reset(V(0, 1.03, 200)); let most = 0; for (let i = 0; i < 50 * 400; i++) { g.player.dead = false; g.over = null; g.player.grabbed = null; g.player.pos.set(0, 60, 200); g.player.vel.set(0, 0, 0); g.tick(input(g.player)); g.events.length = 0; most = Math.max(most, g.titans.filter((t) => !t.dead).length); } assert.ok(most >= 4 && most <= 6, String(most)); });
test('A titan takes a while to notice you in front, and hardly notices you behind it', () => {
  const notice = (z) => { const g = fresh(V(0, 1.03, 85 + z)), t = g.addTitan(V(0, 0, 85), 0); t.roam = (p, o, dt) => t.notice(p, dt); for (let i = 0; i < 500; i++) { run(g, 1); if (t.aggro) return i / 50; } return Infinity; };
  const front = notice(-35); assert.ok(front > 1.5 && front < 5, String(front)); assert.equal(notice(35), Infinity);
});
test('You can not cut the nape through the throat', () => {
  const g = fresh(), t = g.addTitan(V(0, 0, 85), Math.PI), at = t.point('nape'), p = g.player; t.roam = () => {}; p.reset(V(at.x, at.y, at.z + 16)); p.vel.set(0, 2.6, -40); g.events.length = 0;
  const log = run(g, 40, () => ({ slash: p.pos.distanceTo(at) > 4.5 })); assert.ok(!has(log, 'kill'));
});
// Flies straight at an alert titan's side of the face, bursting (or not) 0.2 seconds after it starts to reach.
const approach = (speed, burst) => { const g = fresh(V(3, 12, 40)), t = g.addTitan(V(0, 0, 85), 0), p = g.player; t.alert = 100; p.vel.set(0, 0, speed); let at = -1; for (let i = 0; i < 170 && !p.grabbed && !g.over; i++) { if (at < 0 && t.state === 'attack') at = i; const k = at < 0 ? -1 : i - at - 10; if (k < 0 || !burst) p.vel.y = 0.26; run(g, 1, () => ({ look: V(0, 0, 1), vertical: burst && k >= 0 && k < 20 ? 1 : 0 })); } return !!p.grabbed || !!g.over; };
test('Flying straight at a titan gets you caught, and an early burst saves you', () => { for (const v of [15, 25, 35, 50]) { assert.ok(approach(v, false), `not caught at ${v} m/s`); assert.ok(!approach(v, true), `caught in a burst at ${v} m/s`); } });
test('Titans walk and turn like giants, slower than the reference', () => { const g = fresh(V(0, 1.03, 30)), t = g.addTitan(V(0, 0, 100), 0); t.alert = 100; let top = 0, late = 0; for (let i = 0; i < 200; i++) { run(g, 1); if (t.speed > top) top = t.speed; if (!late && t.speed > 4) late = i / 50; } assert.ok(top > 5 && top <= 6.01, `${top}`); assert.ok(late > 1.2, `reached walking speed in ${late} s`); });
test('The first titan is close by with its back to you', () => { for (let seed = 1; seed < 9; seed++) { const g = new Game(city, { seed }); run(g, 2); const t = g.titans[0], d = t.pos.clone().sub(g.player.pos).setY(0); assert.ok(d.length() > 110 && d.length() < 200, String(d.length())); assert.ok(d.normalize().dot(t.forward) > 0.9); } });
// A clumsy player: lets go of slash anywhere from much too early to a bit late, off to one side, at any frame.
test('A sloppy player with the right idea still gets most kills', () => { let kills = 0, n = 0; for (const speed of [24, 32, 42, 52]) for (const off of [-1.1, 0, 1.1]) for (const early of [1, 3, 5, 8, 11]) { n++; if (has(pass({ speed, dx: off, dy: off / 2, frames: early }).log, 'kill')) kills++; } assert.ok(kills / n > 0.85, `${kills} of ${n}`); });
