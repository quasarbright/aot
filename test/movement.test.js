import test from 'node:test';
import assert from 'node:assert/strict';
import { V, fresh, run, has, input, city, FORWARD } from './help.js';
import { Player, reelAcceleration } from '../src/player.js';
import { ChaseCamera } from '../src/camera.js';
import { Game } from '../src/game.js';
import { TICK, LIMIT, SPEED } from '../src/config.js';

const street = () => fresh(V(0, 1.03, 120));
const up = V(-0.45, 0.45, -1).normalize();
const swing = (reel) => (i) => ({ look: up, hooks: [i > 5, false], reel: reel && i > 25, reelPressed: reel && i === 26 });

test('Running reaches 10 m/s and stays there', () => { const g = street(); run(g, 100, () => ({ y: 1 })); assert.ok(Math.abs(g.player.speedXZ - 10) < 0.05, String(g.player.speedXZ)); });
test('A standing jump leaves the ground and comes back', () => { const g = street(), log = run(g, 120, (i) => ({ reelPressed: i === 0 })); assert.ok(has(log, 'jump')); assert.ok(g.player.grounded); });
test('Gravity is 13 m/s each second in free fall', () => { const g = fresh(V(0, 45, 120)); run(g, 50); assert.ok(Math.abs(g.player.vel.y + 13) < 0.3, String(g.player.vel.y)); });
test('Holding a hook without reeling does not pull you in', () => {
  const g = street(); run(g, 25, swing(false)); const p = g.player, d = p.pos.distanceTo(p.hooks[0].target); run(g, 60, () => ({ look: up, hooks: [true, false] })); assert.ok(p.left); assert.ok(d - p.pos.distanceTo(p.hooks[0].target) < 1);
});
test('Reeling lifts you off the street toward the hook', () => { const g = street(); run(g, 90, swing(true)); assert.ok(g.player.pos.y > 8, String(g.player.pos.y)); assert.ok(g.player.speed > 15); });
test('Letting go of a hook keeps your speed', () => { const g = street(); run(g, 50, swing(true)); const v = g.player.vel.clone(); run(g, 1); assert.ok(g.player.vel.distanceTo(v) < 0.5, `${g.player.vel.distanceTo(v)}`); });
test('The two hooks fire and let go on their own', () => {
  const g = fresh(V(0, 1.03, 180)), a = (l, r) => () => ({ look: V(0, 0.2, -1).normalize(), split: true, hooks: [l, r] }); run(g, 45, a(true, true)); const p = g.player; assert.ok(p.left && p.right); run(g, 2, a(false, true)); assert.ok(!p.left && p.right);
});
test('Gas in the air tops out near 48 m/s and a burst goes past free gas', () => { const g = fresh(V(0, 48, 180)); run(g, 60, () => ({ y: 1, reel: true })); const s = g.player.speedXZ; assert.ok(s > 12 && s < 48, String(s)); run(g, 15, (i) => ({ y: 1, reel: true, taps: i === 0 || i === 4 ? ['w'] : [] })); assert.ok(g.player.speedXZ > s + 10); });
test('Bursts drain the bar and it refills after a second and a half', () => { const g = fresh(V(0, 48, 180)); run(g, 20, () => ({ vertical: 1 })); const t = g.player.tank; assert.ok(t < 75); run(g, 60); assert.ok(g.player.tank <= t); run(g, 100); assert.ok(g.player.tank > t); });
test('Speed never passes the limits', () => {
  const g = fresh(V(0, 45, 180)); let xz = 0, y = 0; run(g, 900, (i, p) => { xz = Math.max(xz, p.speedXZ); y = Math.max(y, Math.abs(p.vel.y)); return { y: 1, look: V(0, 0.1, -1).normalize(), reel: true, hooks: [i % 90 < 50, i % 90 >= 45], taps: i % 60 < 5 && i % 4 === 0 ? ['w'] : [] }; }); assert.ok(xz <= LIMIT.horizontal + 0.01 && y <= LIMIT.vertical + 0.01, `${xz} ${y}`);
});
test('Hooks reach farther the faster you go', () => { const g = street(), p = g.player; assert.equal(p.hookRange(FORWARD), 70); p.vel.set(0, 0, -40); assert.equal(p.hookRange(FORWARD), 90); });
test('Reeling pulls hardest from a standstill', () => { assert.equal(reelAcceleration(0, 0), 45); assert.ok(reelAcceleration(30, 0) < 40); assert.ok(reelAcceleration(59, 0) < 13); });
test('Holding slash never blocks or slows hooks, reeling or gas', () => {
  const go = (slash) => { const g = street(); run(g, 90, (i) => ({ ...swing(true)(i), slash: slash && i > 8 })); return g.player.pos; }; assert.ok(go(true).distanceTo(go(false)) < 1e-9);
});
test('Nobody falls through the street or gets inside a wall at full speed', () => {
  for (const d of [V(-1, 0, 0), V(1, -0.2, 0), V(0.5, -1, -0.5), V(-0.7, 0.1, -0.7)]) { const g = fresh(V(0, 14, 120)), p = g.player; p.vel.copy(d.normalize().multiplyScalar(58)); run(g, 200); assert.ok(p.pos.y > 0.3, `y ${p.pos.y}`); assert.ok(!city.world.blocked || !city.world.raycast(p.pos.clone(), V(0, 1, 0), 0.01), 'inside'); }
});
// The same two seconds of play at three frame rates, camera included.
function play(fps) {
  const g = fresh(V(0, 1.03, 120)), cam = new ChaseCamera(city.world); cam.reset(g.player.pos, 0, 0); let left = 0, tick = 0; const dt = 1 / fps, p = g.player, path = [];
  cam.turn(0, -0); for (let f = 0; f < fps * 3; f++) { left += dt; while (left >= TICK - 1e-9) { left -= TICK; const i = tick++; g.tick(input(p, { ...swing(true)(i), y: 1, hooks: [i > 5 && i < 80, i > 90 && i < 130], look: up, eye: cam.eye || p.pos.clone() })); path.push(p.pos.clone()); } cam.update(p, p.prevPos.clone().lerp(p.pos, left / TICK), dt); }
  return path;
}
test('The same swing goes the same way at 30, 60 and 144 frames a second', () => { const a = play(60); for (const f of [30, 144]) { const b = play(f), n = Math.min(a.length, b.length) - 1; assert.ok(a[n].distanceTo(b[n]) < 1.5, `${f} fps ends ${a[n].distanceTo(b[n]).toFixed(2)} m away`); } });
test('Letting go of slash during a wall run still swings', () => {
  const g = fresh(V(-3, 9, 120)), p = g.player; p.vel.set(-22, 6, -34); let on = 0;
  const log = run(g, 120, () => { if (p.wall === 1) on++; return { slash: on === 0 }; }); assert.ok(on > 0, 'never reached the wall'); assert.ok(has(log, 'slash'));
});
test('Letting go of slash in the middle of a burst still cuts', () => { for (const r of [31, 36, 45, 52]) { const g = fresh(V(0, 45, 180)); g.player.vel.set(0, 0, -30); assert.ok(has(run(g, 90, (i) => ({ taps: i === 26 || i === 30 ? ['w'] : [], slash: i > 5 && i < r })), 'slash'), `released at ${r}`); } });
test('A target too far away is seen but marked out of reach, and a press on it says so', () => { const g = fresh(city.playerSpawn), log = run(g, 60, (i) => ({ look: V(0, -0.1, -1).normalize(), hooks: [i > 40, false] })); assert.ok(g.player.aim[0].ok && !g.player.aim[0].inRange); assert.equal(log.filter((e) => e.type === 'nohook').length, 1); assert.ok(!has(log, 'fire')); });
