import { test } from 'node:test';
import assert from 'node:assert/strict';
import { V, fresh, run } from './help.js';
import { dir, flat } from '../src/math.js';

const burst = (look, vel, at = V(0, 40, 80), eye = null) => {
  const g = fresh(at), p = g.player; p.vel.copy(vel); const from = p.pos.clone(), base = { look: dir(look), eye: eye || from.clone().addScaledVector(dir(look), -6) };
  run(g, 1, () => ({ ...base, taps: ['w'] })); run(g, 3, () => base); run(g, 1, () => ({ ...base, taps: ['W'] })); run(g, 3, () => base); const before = p.vel.clone(), log = run(g, 1, () => ({ ...base, taps: ['w'] }));
  return { g, p, before, log, d: (log.find((e) => e.type === 'burst') || {}).dir };
};

test('A forward burst goes where you look, up and down too, and just as hard', () => {
  for (const y of [-0.9, -0.4, 0, 0.4, 0.9]) {
    const look = dir(V(0.3, y * 2, -1)), { p, d } = burst(look, V()); assert.ok(d, 'it bursts'); assert.ok(d.dot(look) > 0.97, `looking ${look.y.toFixed(2)}: went ${d.y.toFixed(2)}`); assert.ok(p.vel.dot(d) > 28);
  }
});
test('Aimed up while falling, it cancels the fall and keeps the speed across', () => {
  const { p, d } = burst(V(0, 1.7, -1), V(9, -25, 0)); run; assert.ok(p.vel.y > 15, `rises ${p.vel.y}`); assert.ok(p.vel.x > 8); assert.ok(d.y > 0.8);
});
test('It flies at what the crosshair is on, with the camera off to one side', () => {
  const at = V(0, 40, 80), eye = V(1.5, 42, 86), { p, g } = burst(V(0, -0.5, -1), V(), at, eye), look = dir(V(0, -0.5, -1)), hit = g.player.world.raycast(eye, look, 500);
  assert.ok(hit); assert.ok(dir(hit.point.clone().sub(at)).angleTo(p.burst.d) < 0.06);
});
test('Aimed into the ground from just above it, it goes along it at full strength', () => {
  const { d } = burst(V(0, -1, -1), V(0, 1, 0), V(0, 1.7, 80)); assert.ok(d && Math.abs(d.y) < 1e-6 && flat(d).length() > 0.99);
});
