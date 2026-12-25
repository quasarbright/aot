import test from 'node:test';
import assert from 'node:assert/strict';
import { HANDS } from '../src/config.js';
import { cutsNow } from '../src/game.js';
import { V, fresh, run, has, FORWARD } from './help.js';

// Each hand throws its own hook, and can't swing its axe while that hook is out.
const at = (part, off, o = {}) => { const g = fresh(), t = g.addGiant(V(0, 0, 85), o.yaw || 0), p = g.player, spot = () => t.point(part).clone().add(off); t.roam = () => {}; p.reset(spot()); g.events.length = 0; return { g, t, p, spot }; };
// Holds a hook in a hand by hand: a wall high above, so nothing else changes.
const rope = (p, i, on = true) => Object.assign(p.hooks[i], on ? { state: 'attached', target: p.pos.clone().add(V(i ? 6 : -6, 25, -6)), giant: null, max: 60, length: 26 } : { state: 'idle' });
const swing = (c, hooks, { letGo = [], ticks = 24 } = {}) => run(c.g, ticks, (i, p) => { p.pos.copy(c.spot()); p.vel.set(0, 0, 0); const held = hooks.map((h, k) => h && !(letGo[k] <= i)); return { slash: i < 4, hooks: held, look: FORWARD.clone() }; });
const NECK = V(0, 0, 1.6), HEEL = V(0, 0.3, 1.2);
test('With no hooks out both axes swing, and a neck breaks', () => { const c = at('neckSpot', NECK); assert.ok(has(swing(c, [false, false]), 'kill')); });
for (const i of [0, 1]) {
  const one = [i === 0, i === 1], side = i ? 'right' : 'left';
  test(`With the ${side} hook out, the other axe still cuts a leg, and the hook stays in`, () => { const c = at('calfL', HEEL); rope(c.p, i); const log = swing(c, one); assert.ok(has(log, 'knee'), log.map((e) => e.type).join()); assert.equal(c.p.hooks[i].state, 'attached'); });
  test(`With the ${side} hook out, one axe isn't enough for a neck, and the game says so`, () => { const c = at('neckSpot', NECK); rope(c.p, i); const log = swing(c, one, { ticks: 30 }); assert.ok(!has(log, 'kill')); assert.ok(has(log, 'glance')); assert.ok(!has(log, 'miss'), 'the scratch already said why'); });
  test(`The ring on a neck never turns red with the ${side} hook out`, () => { const c = at('neckSpot', NECK); rope(c.p, i); run(c.g, 10, (i, p) => { p.pos.copy(c.spot()); p.vel.set(0, 0, 0); return { hooks: one, slash: true }; }); assert.ok(!cutsNow({ part: 'neckSpot', point: c.t.point('neckSpot') }, c.p)); assert.ok(cutsNow({ part: 'eyes', point: c.p.pos.clone() }, c.p)); });
  test(`Letting go of the ${side} hook just after the slash still brings the second axe in`, () => { const c = at('neckSpot', NECK); rope(c.p, i); assert.ok(has(swing(c, one, { letGo: one.map((h) => (h ? 4 + Math.floor(HANDS.late * 50) - 1 : 0)) }), 'kill')); });
  test(`A swing with the ${side} hand free only winds up on that hand's own side when there's nothing near`, () => { const g = fresh(V(0, 60, 200)), p = g.player; rope(p, 1 - i); run(g, 3, () => ({ slash: true, hooks: [i === 1, i === 0] })); assert.equal(p.slashSide, i ? 1 : -1); });
}
test('With both hooks out nothing swings, both hooks stay in, and the game says why', () => { const c = at('calfL', HEEL); rope(c.p, 0); rope(c.p, 1); const log = swing(c, [true, true]); assert.ok(!has(log, 'slash') && !has(log, 'knee')); assert.ok(has(log, 'nohands')); assert.ok(c.p.both); });
test('Letting go of both hooks a moment after the slash still kills', () => { const c = at('neckSpot', NECK); rope(c.p, 0); rope(c.p, 1); assert.ok(has(swing(c, [true, true], { letGo: [8, 9] }), 'kill')); });
test('A free hand can cut the hand that reaches for you, and the rope holds', () => {
  for (const i of [0, 1]) { const g = fresh(V(0, 11, 78)), t = g.addGiant(V(0, 0, 85), 0), p = g.player; t.alert = 100; const one = [i === 0, i === 1]; let cut = false;
    for (let n = 0; n < 300 && !cut && !g.over && !p.grabbed; n++) { p.pos.set(0, 11, 78); p.vel.set(0, 0, 0); rope(p, i); const h = t.activeHand; cut = has(run(g, 1, () => ({ hooks: one, look: V(0, 0, 1), slash: !(h && t.hand(h).distanceTo(p.pos) < 4.2) })), 'evade'); }
    assert.ok(cut, `hook ${i}`); assert.equal(p.hooks[i].state, 'attached'); run(g, 45, () => ({ hooks: one })); assert.equal(p.hooks[i].state, 'attached'); }
});
test('A hook pressed in the middle of a swing waits for the swing, then fires', () => {
  const g = fresh(V(0, 20, 150)), p = g.player; let fired = -1; const log = run(g, 40, (i) => ({ slash: i < 10, hooks: [i > 10, false], look: V(-0.8, 0, -0.6) })); fired = log.find((e) => e.type === 'fire')?.i ?? -1; const cut = log.find((e) => e.type === 'slash').i; assert.ok(fired >= 0 && (fired - cut) / 50 >= HANDS.busy - 0.021 && (fired - cut) / 50 < HANDS.busy + 0.05, `slash ${cut}, fire ${fired}`);
});
test('On a touch screen a slice lets go of the hooks and uses both axes', () => { const c = at('neckSpot', NECK); rope(c.p, 0); rope(c.p, 1); const log = run(c.g, 20, (i, p) => { p.pos.copy(c.spot()); p.vel.set(0, 0, 0); return { slash: i < 4, hooks: [i < 4, i < 4], cutDrops: true }; }); assert.ok(has(log, 'kill')); assert.ok(!c.p.hooked); });
