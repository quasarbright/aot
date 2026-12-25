import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MARK, markBox, overCross } from '../src/marks.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const across = (id, side) => { // the x range one bracket covers
  const xs = [], paths = html.match(new RegExp(`<svg id="${id}".*?</svg>`))[0].match(/<g>.*?<\/g>/g)[side].match(/ d="[^"]+"/g);
  for (const d of paths) { let x = 0; for (const [, c, a] of d.matchAll(/([MlhvL])(-?[\d.]+)?/g)) { x = c === 'M' || c === 'L' ? +a : c === 'v' ? x : x + +a; xs.push(x); } }
  return [Math.min(...xs), Math.max(...xs)];
};
test('the hook mark is a pair of brackets with room for the crosshair between them', () => {
  assert.deepEqual(across('mark', 0), [-MARK.out, -MARK.in]); assert.deepEqual(across('mark', 1), [MARK.in, MARK.out]);
  for (const wide of [false, true]) for (const k of [1, 1.4]) assert.ok(markBox(0, 0, 0, wide, k)[1] < markBox(0, 0, 1, wide, k)[0]);
});
test('a mark around the crosshair leaves it alone, and it hides only while a bracket on a giant is over it', () => {
  for (const k of [1, 1.4]) assert.equal(overCross(0, 0, false, k), false);
  assert.equal(overCross(13, 0), true); assert.equal(overCross(-13, 0), true); // half a bracket off to the side
  assert.equal(overCross(60, 0), false); assert.equal(overCross(13, 40), false);
});
