// Drawing less when a machine can't keep up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Pace, levels } from '../src/pace.js';

// Plays frames that take `cost(level)` seconds, and says which levels it went through.
const play = (p, seconds, cost) => { const seen = [p.at]; for (let t = 0; t < seconds;) { const dt = cost(p.now); t += dt; if (p.frame(dt)) seen.push(p.at); } return seen; };
for (const [name, phone] of [['computer', false], ['phone', true]]) {
  test(`${name}: a machine that keeps up is left alone`, () => { assert.deepEqual(play(new Pace(levels(2, phone)), 30, () => 1 / 60), [0]); });
  test(`${name}: drawing goes down until it keeps up, then stays`, () => { const p = new Pace(levels(2, phone)); play(p, 60, (l) => Math.max(1 / 60, 0.03 * (l.ratio / 2) ** 2)); assert.ok(p.at > 0 && p.now.ratio < 1.7); });
  test(`${name}: held to 30 frames a second, it stays sharp`, () => { const p = new Pace(levels(2, phone)); play(p, 50, () => 1 / 30); assert.equal(p.at, 0); });
}
test('a phone never goes below one pixel per screen pixel, and gives up shadow updates first', () => { const l = levels(2, true); assert.ok(l.every((x) => x.ratio >= 1)); assert.equal(l.at(-1).shadows, 2); assert.equal(levels(2, false).at(-1).ratio, 0.7); });
