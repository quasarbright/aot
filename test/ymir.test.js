// Ymir, before he's in the game: his arms keep to a person's limits and out of his body, and his beard lies on his chest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE, V } from '../src/math.js';
import { depth, strain } from '../src/arms.js';
import { YmirShow, MOMENTS, BREAKING, YARM, around } from '../src/art/ymirpose.js';
import { YmirArt } from '../src/art/ymir.js';
import { ice } from '../src/art/look.js';

for (const [name, list] of [['Everything he does', MOMENTS], ['His armor coming off', BREAKING]]) test(`${name}: no arm goes through him, no beard through his chest, and nothing jumps`, () => {
  const y = new YmirShow(V(), 0, list), art = new YmirArt(new THREE.Scene()), total = list.reduce((s, [t]) => s + t, 0); let was = null, covered = 0, guarding = 0;
  for (let t = 0; t < total - 0.05; t += 0.02) {
    y.tick(0.02); art.update(y, 1, 0.02); const say = `${t.toFixed(2)} s, ${JSON.stringify(list[y.i][1])}`, rods = around(y.pose);
    for (const [s, k] of [['L', -1], ['R', 1]]) {
      const c = y.pose.arms[s].c, d = depth(YARM, c, rods.map(([a, b, r, hand]) => [V(a.x * k, a.y, a.z), V(b.x * k, b.y, b.z), r, hand]), y.pose['curl' + s]).worst * 2;
      assert.ok(d < 0.3, `${say}: arm ${s} is ${d.toFixed(2)} m deep`); assert.ok(strain(c) < 0.01, `${say}: arm ${s} is past what a joint can do`);
      if (was) assert.ok(was['wrist' + s].distanceTo(y.local['wrist' + s]) < 1.7, `${say}: hand ${s} jumped`);
      if (y.guard === s && y.t > 2) { guarding++; if (y.pose['cover' + s] > 0.9 && y.local['elbow' + s].y > y.local['shoulder' + s].y) covered++; }
    }
    art.pressed.forEach((v, i) => assert.ok(v < 0.02, `${say}: beard, half ${i}, is ${v.toFixed(2)} m into his chest`)); was = y.local;
  }
  assert.ok(guarding > 0 && covered === guarding, `the guarding hand is over his neck, elbow up: ${covered} of ${guarding}`);
});

test('nothing melts until it is told to, so a walking face keeps its shape', () => {
  assert.equal(ice().userData.melt.value.w, 0);
});
