import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { ChaseCamera } from '../src/camera.js';
import { World, prism } from '../src/world.js';
import { city, V } from './help.js';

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
