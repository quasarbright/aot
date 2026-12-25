import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MARK, markBox, overCross } from '../src/marks.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const across = (id) => { // the x range a mark's drawing covers
  const xs = [], paths = html.match(new RegExp(`<svg id="${id}".*?</svg>`))[0].match(/ d="[^"]+"/g);
  for (const d of paths) { let x = 0; for (const [, c, a] of d.matchAll(/([MlhvL])(-?[\d.]+)?/g)) { x = c === 'M' || c === 'L' ? +a : c === 'v' ? x : x + +a; xs.push(x); } }
  return [Math.min(...xs), Math.max(...xs)];
};
test('the left hook mark stays left and the right one right, with room for the crosshair between them', () => {
  const [l0, l1] = across('markL'), [r0, r1] = across('markR');
  assert.deepEqual([l0, l1], [-MARK.out, -MARK.in]); assert.deepEqual([r0, r1], [MARK.in, MARK.out]);
  for (const wide of [false, true]) for (const k of [1, 1.4]) assert.ok(markBox(0, 0, 0, wide, k)[1] < markBox(0, 0, 1, wide, k)[0]);
});
test('marks around the crosshair leave it alone, and it hides only while a mark on a giant is over it', () => {
  for (const side of [0, 1]) for (const k of [1, 1.4]) assert.equal(overCross(0, 0, side, false, k), false);
  assert.equal(overCross(13, 0, 0), true); assert.equal(overCross(-13, 0, 1), true); // half a bracket off to the side
  assert.equal(overCross(60, 0, 0), false); assert.equal(overCross(13, 40, 0), false);
});
