// The town is laid out so that a wall you'd run along leads somewhere: a corner, a gap, or the next wall. This drives the real player along every wall.
process.env.GAP = '0.75'; // a bit off the wall, to test the layout and not clipped corners
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './help.js';
import { Game } from '../src/game.js';
import { CAVES } from '../src/layout.js';
import { V } from '../src/math.js';
const { runs, soon } = await import('../tools/wall-runs.mjs');

test('Few wall runs along a house end in a crash', () => {
  const list = runs(city, [6]).filter((r) => r.kind !== 'wall'), bad = list.filter(soon); assert.ok(list.length > 200, `only ${list.length} runs`);
  assert.ok(bad.length < list.length * 0.15, `${bad.length} of ${list.length} crash: ${bad.map((r) => r.path.at(-1)).join(' ')}`);
});
test('She can’t climb up behind the ice in a cave', () => {
  for (const [x, z] of CAVES) for (const y of [6, 12]) {
    const o = V(x, 0, z), look = o.clone().normalize(), g = new Game(city, { seed: 3, giants: false }), p = g.player; let top = 0; p.reset(o.clone().addScaledVector(look, -28).setY(y)); p.vel.copy(look).multiplyScalar(28).setY(4);
    for (let i = 0; i < 400; i++) { g.tick({ x: 0, y: 1, reel: false, stop: false, reelPressed: false, jumpPressed: false, hooks: [false], snap: true, vertical: 0, taps: [], slash: false, slashTap: false, look: look.clone(), eye: p.pos.clone() }); const r = g.world.raycast(p.pos.clone(), look, 30); if (p.pos.clone().sub(o).dot(look) > 14 && r) top = Math.max(top, p.pos.y); }
    assert.ok(top < 17.6 || top > 40, `up to ${top.toFixed(1)} m in the cave at ${x}, ${z}`);
  }
});
