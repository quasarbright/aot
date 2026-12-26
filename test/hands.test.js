import test from 'node:test';
import assert from 'node:assert/strict';
import { HANDS } from '../src/config.js';
import { cutsNow } from '../src/game.js';
import { V, fresh, run, has, FORWARD } from './help.js';

// The hook comes out of her left wrist, and that hand can't swing its axe while the hook is out.
const at = (part, off, o = {}) => { const g = fresh(), t = g.addGiant(V(0, 0, 85), o.yaw || 0), p = g.player, spot = () => t.point(part).clone().add(off); t.roam = () => {}; p.reset(spot()); g.events.length = 0; return { g, t, p, spot }; };
// The hook caught by hand on a wall high above, so nothing else changes.
const rope = (p) => Object.assign(p.hooks[0], { state: 'attached', target: p.pos.clone().add(V(-6, 25, -6)), normal: V(0, 0, 1), giant: null, max: 60, length: 26 });
const swing = (c, hook, { letGo = 99, ticks = 24 } = {}) => run(c.g, ticks, (i, p) => { p.pos.copy(c.spot()); p.vel.set(0, 0, 0); return { slash: i < 4, hooks: [hook && i < letGo], look: FORWARD.clone() }; });
const NECK = V(0, 0, 1.6), HEEL = V(0, 0.3, 1.2);
test('With no hook out both axes swing, and a neck breaks', () => { const c = at('neckSpot', NECK); assert.ok(has(swing(c, false), 'kill')); });
test('With the hook out, the left axe still cuts a leg, and the hook stays in', () => { const c = at('calfL', HEEL); rope(c.p); const log = swing(c, true); assert.ok(has(log, 'knee'), log.map((e) => e.type).join()); assert.ok(c.p.hooked); assert.ok(c.p.free(0) && !c.p.free(1)); });
test("With the hook out, one axe isn't enough for a neck, and the game says so", () => { const c = at('neckSpot', NECK); rope(c.p); const log = swing(c, true, { ticks: 30 }); assert.ok(!has(log, 'kill')); assert.ok(has(log, 'glance')); assert.ok(!has(log, 'miss'), 'the scratch already said why'); });
test('The ring on a neck never turns red with the hook out', () => { const c = at('neckSpot', NECK); rope(c.p); run(c.g, 10, (i, p) => { p.pos.copy(c.spot()); p.vel.set(0, 0, 0); return { hooks: [true], slash: true }; }); assert.ok(!cutsNow({ part: 'neckSpot', point: c.t.point('neckSpot') }, c.p)); assert.ok(cutsNow({ part: 'eyes', point: c.p.pos.clone() }, c.p)); });
test('Letting go of the hook just after the slash still brings the second axe in', () => { const c = at('neckSpot', NECK); rope(c.p); assert.ok(has(swing(c, true, { letGo: 4 + Math.floor(HANDS.late * 50) - 1 }), 'kill')); });
test('A swing on the hook winds up on the right when there is nothing near', () => { const g = fresh(V(0, 60, 200)), p = g.player; p.slashSide = -1; rope(p); run(g, 3, () => ({ slash: true, hooks: [true] })); assert.equal(p.slashSide, 1); });
test('The free hand can cut the hand that reaches for you, and the rope holds', () => {
  const g = fresh(V(0, 11, 78)), t = g.addGiant(V(0, 0, 85), 0), p = g.player; t.alert = 100; let cut = false;
  for (let n = 0; n < 300 && !cut && !g.over && !p.grabbed; n++) { p.pos.set(0, 11, 78); p.vel.set(0, 0, 0); rope(p); const h = t.activeHand; cut = has(run(g, 1, () => ({ hooks: [true], look: V(0, 0, 1), slash: !(h && t.hand(h).distanceTo(p.pos) < 4.2) })), 'evade'); }
  assert.ok(cut); assert.ok(p.hooked); run(g, 45, () => ({ hooks: [true] })); assert.ok(p.hooked);
});
test('A hook pressed in the middle of a swing waits for the swing, then fires', () => {
  const g = fresh(V(0, 20, 150)), log = run(g, 40, (i) => ({ slash: i < 10, hooks: [i > 10], look: V(-0.8, 0, -0.6) })), fired = log.find((e) => e.type === 'fire')?.i ?? -1, cut = log.find((e) => e.type === 'slash').i; assert.ok(fired >= 0 && (fired - cut) / 50 >= HANDS.busy - 0.021 && (fired - cut) / 50 < HANDS.busy + 0.05, `slash ${cut}, fire ${fired}`);
});
test('On a touch screen a slice lets go of the hook and uses both axes', () => { const c = at('neckSpot', NECK); rope(c.p); const log = run(c.g, 20, (i, p) => { p.pos.copy(c.spot()); p.vel.set(0, 0, 0); return { slash: i < 4, hooks: [i < 4], cutDrops: true }; }); assert.ok(has(log, 'kill')); assert.ok(!c.p.hooked); });
test('Her arm stays a hook after a throw until she swings, then stays an axe until she throws, and nothing waits for it', () => {
  const g = fresh(V(0, 20, 150)), p = g.player, shapes = []; assert.equal(p.form, 'axe');
  const plan = (i) => ({ hooks: [i >= 5 && i < 40 || i >= 160 && i < 190], slash: i >= 100 && i < 102, look: V(-0.8, 0, -0.6) }), log = run(g, 230, (i) => { shapes.push(p.form); return plan(i); });
  const at = (type, n = 0) => log.filter((e) => e.type === type)[n]; assert.equal(shapes[99], 'hook', 'it closed by itself'); assert.equal(shapes[159], 'axe'); assert.equal(shapes[225], 'hook');
  assert.equal(log.filter((e) => e.type === 'reshape').length, 3); assert.ok(at('fire') && at('fire', 1) && at('slash'));
  const twin = fresh(V(0, 20, 150)); twin.player.reshape = () => {}; const other = run(twin, 230, plan), only = (l) => l.filter((e) => e.type === 'slash' || e.type === 'fire').map((e) => e.type + (e.tick ?? e.i ?? '')); assert.deepEqual(only(log), only(other));
  assert.ok(p.pos.distanceTo(twin.player.pos) < 1e-9);
});
