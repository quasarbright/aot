import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { ChaseCamera } from '../src/camera.js';
import { World, prism } from '../src/world.js';
import { city, V, fresh } from './help.js';

// Walks the camera sideways past one solid standing behind the hero, and says the biggest jump and the closest it came.
const pass = (kind, w) => {
  const world = new World([prism({ x: 0, z: 1.4 + w / 2, w, d: w, y1: 40, kind })], []), c = new ChaseCamera(world), look = V(0, 0, -1), at = (x) => ({ pos: V(x, 20, 0), vel: V(8, 0, 0), speed: 8, speedXZ: 8, grounded: false, grabbed: null, hooks: [] });
  c.reset(at(-20).pos, 0, 0); let last = null, jump = 0, close = 99;
  for (let i = 0; i < 250; i++) { c.tick(at(-20 + i * 0.16), look, 1 / 50); const d = c.now.dist; if (last !== null) jump = Math.max(jump, Math.abs(d - last)); last = d; if (i > 25) close = Math.min(close, d); }
  return { jump, close };
};
test('a mast passing behind you does not move the camera', () => { const a = pass('mast', 1.5); assert.ok(a.jump < 0.2 && a.close > 2.9, JSON.stringify(a)); });
test('a house passing behind you brings the camera in without one big jump, and never too close to see yourself', () => { const a = pass('hall', 12); assert.ok(a.close < 2.5 && a.close >= 2, JSON.stringify(a)); assert.ok(a.jump < 0.6, JSON.stringify(a)); });
test('the picture holds still once you die', () => { const g = new Game(city, { seed: 1, titans: false }), p = g.player; p.prevPos.copy(p.pos).add(V(3, 0, 0)); g.die('eaten'); assert.equal(p.prevPos.distanceTo(p.pos), 0); });
test('beside a roof the camera never ends up inside it, where all you would see is black', () => {
  let bad = 0, n = 0;
  for (const r of city.world.convexes.filter((c) => c.roof && c.y1 > 5).slice(0, 12)) for (const k of [1, -1]) for (const up of [-1.5, 0.5]) for (let a = 0; a < 360; a += 90) for (const tilt of [-0.4, 0.4]) {
    const g = fresh(V(0, 60, 180)), p = g.player, at = V(r.x, 0, r.z).addScaledVector(r.az, k * (r.d / 2 + 0.7)).setY(r.y1 + up), out = Math.max(...r.planes.map((q) => q.n.dot(at) - q.d)); if (out < 0.5 || out > 4) continue;
    p.reset(at); const c = new ChaseCamera(city.world); c.reset(p.pos, a * Math.PI / 180, tilt); for (let i = 0; i < 30; i++) { p.pos.copy(at); p.vel.set(0, 0, 0); c.tick(p); } c.draw(p, p.pos, 1, 1 / 60); n++;
    if (city.world.convexes.some((q) => q.roof && c.position.y > q.y1 - 1.5 && q.planes.every((x) => x.n.dot(c.position) - x.d < 0))) bad++;
  }
  assert.ok(n > 60 && bad / n < 0.01, `${bad} of ${n}`);
});
