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

// The new look has a glow that can go off, and steps come back after a long easy spell.
const glowing = (ratio, phone) => new Pace(levels(ratio, phone, true)), changes = (seen) => seen.length - 1;
test('The glow goes off only after the picture is down to about a pixel per screen pixel, and there is something after it', () => {
  for (const [ratio, phone] of [[2, true], [3, true], [2, false], [1, false]]) { const l = levels(ratio, phone, true), i = l.findIndex((x) => !x.bloom); assert.ok(i > 0 && l[i - 1].ratio < 1.35 && l.slice(i).every((x) => !x.bloom), JSON.stringify(l)); assert.equal(l[i].ratio, l[i - 1].ratio); }
});
test('A short hitch never changes the picture', () => { const p = glowing(2, false); let t = 0; assert.deepEqual(play(p, 60, () => ((t += 1 / 60) % 10 < 0.8 ? 1 / 30 : 1 / 60)), [0]); });
test('After a slow spell ends, the picture comes back, but only after a long easy one', () => {
  const p = glowing(2, false); play(p, 8, () => 1 / 40 * p.now.ratio / 2 + 0.004); assert.ok(p.at > 0); const low = p.at; play(p, 30, () => 1 / 60); assert.equal(p.at, low); play(p, 60 * low + 30, () => 1 / 60); assert.equal(p.at, 0);
});
test('A machine that is only just too slow settles: a step that slows it down again is not tried twice in a run', () => {
  const p = glowing(2, false), cost = (l) => (l.ratio > 1.7 ? 1 / 40 : 1 / 60), seen = play(p, 600, cost); assert.ok(changes(seen) <= 3, seen.join()); assert.equal(p.at, 1); p.fresh(); play(p, 60, cost); assert.equal(p.at, 1);
});
test('Held to 30 frames a second with the glow on, it stays sharp and glowing', () => { const p = glowing(2, true); play(p, 50, () => 1 / 30); assert.equal(p.at, 0); });
