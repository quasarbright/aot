import { INWARD } from '../src/layout.js';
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
// Mike: "let's get rid of the ice caves on the wall". And no corner so sharp that a run ends in the next side.
test('Nothing but the gate stops a run along the outer wall, and it bends gently enough to run round', () => {
  const list = all.filter((r) => r.kind === 'wall'), bad = list.filter(soon); assert.ok(list.length > 60 && bad.length <= 2, `${bad.length} of ${list.length} crash: ${bad.map((r) => r.path.at(-1)).join(' ')}`);
  INWARD.forEach((n, i) => { const bend = Math.acos(n.dot(INWARD[(i + 1) % INWARD.length])) * 180 / Math.PI; assert.ok(bend < 36, `side ${i}: ${bend.toFixed(0)} degrees`); });
});
