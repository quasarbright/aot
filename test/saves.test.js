import test from 'node:test';
import assert from 'node:assert/strict';
test('Scores and keys saved under the old name carry over, and never replace newer ones', async () => {
  const kept = globalThis.localStorage = { 'aot.best3': '4200', 'aot.keys': '{}', 'jotunheim.keys': '{"jump":"KeyJ"}', other: 'x' };
  for (const [k, f] of Object.entries({ getItem: (k) => (Object.hasOwn(kept, k) ? kept[k] : null), setItem: (k, v) => { kept[k] = v; }, removeItem: (k) => { delete kept[k]; } })) Object.defineProperty(kept, k, { value: f });
  await import('../src/saves.js');
  assert.deepEqual({ ...kept }, { 'jotunheim.best3': '4200', 'jotunheim.keys': '{"jump":"KeyJ"}', other: 'x' });
});
