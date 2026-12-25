// The small snap that pulls a hook onto a giant.
import test from 'node:test';
import assert from 'node:assert/strict';
import { V, fresh, input, city } from './help.js';
import { pack, unpack } from '../src/record.js';
import { rightOf } from '../src/math.js';

// Looks at a giant from behind, `off` degrees to the side of a spot on it, and says what the hooks aim at.
function look(spot, off, { o = {}, from = V(0, 16, 115), prep = () => {} } = {}) {
  const g = fresh(from), t = g.addTitan(V(0, 0, 85), 0), p = g.player; t.roam = () => {}; t.alert = 0; prep(t); p.vel.set(0, 0, 0); const to = spot(t).sub(p.pos).normalize(), l = to.clone().addScaledVector(rightOf(to), Math.tan(off * Math.PI / 180)).normalize();
  g.tick(input(p, { look: l, snap: true, ...o })); return { t, p, aim: p.aim[0], both: p.aim };
}
const nape = (t) => t.point('nape');
test('Aiming close to a neck snaps both hooks to the neck', () => { for (const off of [-3, 0, 3]) { const { t, both } = look(nape, off); for (const a of both) { assert.equal(a.titan, t); assert.ok(a.snapped && a.point.distanceTo(nape(t)) < 1.3, `${off}: ${a.point.distanceTo(nape(t))}`); } } });
test('Aiming just off a giant’s side snaps to its body, and well off it does not', () => {
  const edge = (t) => t.point('pelvis'); let first = null, last = null; for (let off = 0; off < 14; off += 0.25) { const { t, aim, both } = look(edge, off); if (aim.titan === t) { last = off; if (both[0].snapped) first ??= off; } } const plain = Array.from({ length: 56 }, (_, i) => i / 4).filter((off) => { const { t, aim } = look(edge, off, { o: { snap: false } }); return aim.titan === t; }).pop();
  assert.ok(last - plain >= 1 && last - plain <= 4, `snaps from ${first}, holds to ${last} degrees, without it ${plain}`);
});
test('From the front a hook never snaps to the neck, only from behind or beside', () => {
  for (const [from, want] of [[V(0, 16, 55), false], [V(12, 16, 62), false], [V(0, 16, 115), true], [V(24, 16, 92), true]]) { const { t, aim } = look(nape, 1, { from }); assert.equal(!!aim.snapped && aim.point.distanceTo(nape(t)) < 1.6, want, `${from.toArray()}`); }
});
test('With the setting off, or hooks spread, or a dead giant, nothing snaps', () => { for (const o of [{ snap: false }, { split: true }]) assert.ok(!look(nape, 3, { o }).aim.snapped); assert.ok(!look(nape, 3, { prep: (t) => t.kill() }).aim.snapped); });
test('It never snaps to a giant behind a wall, or to one far behind the wall you are aiming at', () => {
  let blocked = 0; const g = fresh(V(0, 5, 120)), p = g.player; for (const n of city.nodes) { g.titans.length = 0; p.reset(V(0, 5, 120)); const t = g.addTitan(V(n.x, 0, n.z), 0), d = t.point('nape').sub(p.pos); if (d.length() > 70 || !city.world.blocked(p.pos, t.point('nape'))) continue; g.tick(input(p, { look: d.normalize(), snap: true })); const h = p.aim[0]; blocked++; if (h.titan) assert.ok(!city.world.blocked(p.pos, h.point.clone().lerp(p.pos, 0.02))); } assert.ok(blocked > 3, `${blocked}`);
});
test('A recorded run keeps the snap setting', () => { for (const snap of [true, false]) assert.equal(unpack(pack({ ...input({ pos: V() }), snap })).snap, snap); });
