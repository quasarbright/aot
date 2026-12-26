import { RING, INWARD, WALL_THICK, RELIEF, SEAGATE, joint, face } from '../src/layout.js';
import { Game } from '../src/game.js';
import { V } from '../src/math.js';
import { RUNWALL } from '../src/config.js';
import { buildTown } from '../src/art/town.js';
// The town is laid out so that a wall you'd run along leads somewhere: a corner, a gap, or the next wall. This drives the real player along every wall.
process.env.GAP = '0.75'; // a bit off the wall, to test the layout and not clipped corners
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from './help.js';
const { runs, soon } = await import('../tools/wall-runs.mjs');

const all = runs(city, [6]);
test('Few wall runs along a house end in a crash', () => {
  const list = all.filter((r) => r.kind !== 'wall'), bad = list.filter(soon); assert.ok(list.length > 200, `only ${list.length} runs`);
  assert.ok(bad.length < list.length * 0.15, `${bad.length} of ${list.length} crash: ${bad.map((r) => r.path.at(-1)).join(' ')}`);
});
// Mike: "the outer wall is so bumpy wallrunning sucks on it", and "let's get rid of the ice caves on the wall".
test('A run goes all the way round the outer wall, at any height and either way, as if it were one long plank', () => {
  const lap = RING.reduce((s, _, i) => s + joint(i, WALL_THICK / 2).distanceTo(joint(i + 1, WALL_THICK / 2)), 0) * 0.97;
  for (const y of [4, 15, 36, 46]) for (const way of [1, -1]) {
    const g = new Game(city, { seed: 7, giants: false }), p = g.player, u = V(INWARD[3].z, 0, -INWARD[3].x).multiplyScalar(-way), look = u.clone(); p.reset(joint(3, WALL_THICK / 2 + 0.55).lerp(joint(4, WALL_THICK / 2 + 0.55), 0.5).setY(y)); p.vel.copy(u).multiplyScalar(28).addScaledVector(INWARD[3], -1); let gone = 0, last = null;
    for (let i = 0; gone < lap; i++) {
      g.tick({ x: 0, y: 1, reel: false, stop: true, jumpPressed: false, hooks: [false, false], vertical: 0, taps: [], slash: false, slashTap: false, look: look.clone(), eye: p.pos.clone() }); g.events.length = 0; p.pos.y = y; p.vel.y = 0; gone += p.speedXZ / 60; const f = V(p.vel.x, 0, p.vel.z).normalize(), { d } = face(p.pos.x, p.pos.z), at = `${y} m up, at ${p.pos.x.toFixed(0)}, ${p.pos.z.toFixed(0)}`; look.lerp(f, 0.3).normalize();
      if (i > 30) { assert.ok(p.wallRun, `she comes off it ${at}`); assert.ok(Math.abs(d - RUNWALL.gap) < 0.06, `${d.toFixed(2)} m off the wall ${at}`); assert.ok(p.speedXZ > 24 && f.angleTo(last) < 0.09, `a jolt ${at}`); } last = f;
    }
  }
});
test('Nothing drawn on the outer wall comes out far enough to reach a runner', () => {
  const town = buildTown(city); let seen = 0; for (const m of town.children) { const g = m.geometry?.attributes?.position; if (!g || m.isInstancedMesh || !m.visible) continue; for (let i = 0; i < g.count; i += 1) { const y = g.getY(i); if (y < 3 || y > 48.5) continue; const { d, n } = face(g.getX(i), g.getZ(i)); if (d < 0 || d > 3 || n.dot(INWARD[SEAGATE]) > 0.99) continue; /* a ship lies there */ seen++; assert.ok(d <= RELIEF + 0.02, `${d.toFixed(2)} m out at ${g.getX(i).toFixed(0)}, ${y.toFixed(0)}, ${g.getZ(i).toFixed(0)}`); } } assert.ok(seen > 500, `${seen} points`);
});
