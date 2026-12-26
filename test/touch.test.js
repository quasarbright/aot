// Playing by thumb: how taps, arrows and Slice turn into the same input as keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Tether, Pairs, Label, arrows, aimGain, TOUCH } from '../src/touch-rules.js';
import { Player } from '../src/player.js';
import { TICK } from '../src/config.js';
import { V, city, input } from './help.js';

// A player in the air over the main street, looking at a house, stepped with taps at given times.
function fly({ taps = [], cutAt = null, look = null, turnAt = null, seconds = 1.2, each = () => {} }) {
  const p = new Player(city.world, V(0, 12, 120)), t = new Tether(), near = look || V(0.75, -0.1, -0.65).normalize(), far = V(0, 1, 0); p.vel.set(0, 0, -10); taps.forEach((x) => t.tap(x)); const log = [];
  for (let n = 1; n * TICK <= seconds; n++) {
    const at = n * TICK, i = input(p, { reel: true, look: turnAt && at >= turnAt.at ? turnAt.look : near }); i.slash = cutAt !== null && at >= cutAt && at < cutAt + 0.1;
    if (look === 'sky') i.look = far; t.step(p, i, at, TICK); p.tick(i); each(p, t, at); log.push(p.hooks.map((h) => h.state)); p.events.length = 0;
  }
  return { p, t, log };
}
const out = (p) => p.hooks.map((h) => h.state === 'attached' || h.state === 'flying'), count = (p) => out(p).filter(Boolean).length;

const LEFT = V(-0.35, 0, -0.93).normalize();
// The street narrows ahead, so a look a little to the left meets a house on the other side.
test('one press shoots one hook, and it stays out by itself', () => { const { p } = fly({ taps: [0.1] }); assert.equal(count(p), 1); assert.ok(p.hooked); });
test('pressing twice by habit is one hook, and never takes it back', () => { const { log } = fly({ taps: [0.1, 0.3], seconds: 0.8 }); const first = log.findIndex((s) => s.some((x) => x !== 'idle')); assert.ok(first > 0); for (const s of log.slice(first)) assert.equal(s.filter((x) => x === 'flying' || x === 'attached').length, 1); });
test('letting go of Slice unhooks, and the hook stays in', () => { const { p } = fly({ taps: [0.1], cutAt: 0.5, seconds: 1.4 }); assert.equal(count(p), 0); });
test('holding Slice keeps you hooked until you let go', () => { const { log } = fly({ taps: [0.1], cutAt: 0.5, seconds: 0.58 }); assert.ok(log.at(-1).includes('attached')); });
test('pressing again somewhere new lets go and catches there, never with two hooks out', () => {
  let most = 0; const { p } = fly({ taps: [0.1, 0.5], turnAt: { at: 0.44, look: LEFT }, seconds: 1.3, each: (q) => { most = Math.max(most, count(q)); } });
  assert.equal(count(p), 1); assert.equal(most, 1); assert.ok(p.hooks.find((h) => h.state === 'attached').target.x < 0);
});
test('pressing at the sky while hooked keeps the hook you have, and says it missed', () => { let n = 0; const { p } = fly({ taps: [0.1, 0.7], turnAt: { at: 0.6, look: V(0, 1, 0) }, seconds: 1.3, each: (q, t) => { n += t.missed; } }); assert.equal(count(p), 1); assert.equal(n, 1); });
test('a press at nothing gives up, and never shoots a hook later', () => { const { p, log } = fly({ taps: [0.1], look: V(0, 1, 0), turnAt: { at: 0.6, look: V(0.75, -0.1, -0.65).normalize() } }); assert.equal(count(p), 0); assert.ok(log.every((s) => s.every((x) => x === 'idle'))); });
test('a press a moment too early still catches', () => { const { p } = fly({ taps: [0.1], look: V(0, 1, 0), turnAt: { at: 0.25, look: LEFT }, seconds: 1 }); assert.equal(count(p), 1); });
test('a hook that comes loose is not shot again by itself', () => { const { p } = fly({ taps: [0.1], seconds: 1.2, each: (q, t, at) => { if (Math.abs(at - 0.6) < 0.005) q.dropHooks(); } }); assert.equal(count(p), 0); });
test('being knocked down lets go of the hook for good', () => { const { p } = fly({ taps: [0.1], seconds: 1.6, each: (q, t, at) => { if (Math.abs(at - 0.6) < 0.005) q.knock('stomp'); } }); assert.equal(count(p), 0); });

test('each arrow alone, both between two, and none in the middle', () => {
  const at = (deg, r = 60) => arrows(r * Math.sin(deg * Math.PI / 180), -r * Math.cos(deg * Math.PI / 180), TOUCH.dead);
  assert.deepEqual([0, 90, 180, 270].map((d) => at(d)), [['forward'], ['right'], ['back'], ['left']]); assert.deepEqual(at(20), ['forward']);
  assert.deepEqual(at(40), ['forward', 'right']); assert.deepEqual(at(50), ['right', 'forward']); assert.equal(at(225).length, 2); assert.deepEqual(at(0, 10), []);
});
test('a slow pair of taps still bursts, one held too long does not, and three taps are one burst', () => {
  const pair = (gap, hold) => { const p = new Pairs(); p.down('left', 0); p.up(hold); return p.down('left', gap); };
  assert.equal(pair(0.2, 0.08), 'quick'); assert.equal(pair(0.34, 0.1), 'slow'); assert.equal(pair(0.5, 0.1), null); assert.equal(pair(0.35, 0.3), null);
  const p = new Pairs(), said = [0, 0.33, 0.66].map((t) => { const r = p.down('left', t); p.up(t + 0.08); return r; }); assert.deepEqual(said, [null, 'slow', null]);
  p.down('left', 5); p.up(5.05); assert.equal(p.down('right', 5.2), null);
});
test('a fast finger turns you further than a slow one', () => { assert.equal(aimGain(0), TOUCH.gain[0]); assert.equal(aimGain(9), TOUCH.gain[1]); assert.ok(aimGain(0.8) > aimGain(0.4)); });
test('a pause keeps the hook you have', () => { const { p } = fly({ taps: [0.1], seconds: 1, each: (q, t, at) => { if (Math.abs(at - 0.6) < 0.005) t.pause(); } }); assert.equal(count(p), 1); });
test('a press that catches nothing says so once', () => { let n = 0; fly({ taps: [0.1], look: V(0, 1, 0), each: (q, t) => { n += t.missed; } }); assert.equal(n, 1); });
test('The jump button says Jump exactly when a press would jump, and Up when it would burst', () => {
  const seen = { true: 0, false: 0 }; let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let run = 0; run < 60; run++) {
    const p = new Player(city.world, V(-8 + 16 * rnd(), 1.03 + (run % 3) * 7, 40 + 100 * rnd()));
    p.vel.set(rnd() * 40 - 20, rnd() * 12, rnd() * 40 - 20); const go = p.vel.clone().setY(0.1).normalize(), wait = 5 + Math.floor(rnd() * 60), hooks = run % 4 === 1, y = run % 5 ? 1 : 0; let said = null, did = null;
    for (let n = 0; n <= wait; n++) { const last = n === wait; if (last) said = p.wouldJump; const crouching = p.jump && !p.jump.fired || p.landing || p.stun || p.hooked && p.grounded; p.events.length = 0; p.tick(input(p, { look: go, y, hooks: [hooks], reel: true, jumpPressed: last })); if (last && !crouching) did = p.events.some((e) => e.type === 'burst' && e.key === 'up') ? 'burst' : p.jumpUsed || p.jump || p.wallJump ? 'jump' : null; }
    if (did) { assert.equal(did, said ? 'jump' : 'burst', `run ${run}`); seen[said]++; }
  }
  assert.ok(seen.true > 8 && seen.false > 8, JSON.stringify(seen));
});
test('Touching down for an instant doesn’t change the jump button', () => { const l = new Label(); l.on = false; assert.ok(!l.step(true, 1)); assert.ok(!l.step(true, 1.06)); assert.ok(!l.step(false, 1.08)); assert.ok(!l.step(true, 1.1)); assert.equal(l.on, false); assert.ok(l.step(true, 1.21)); assert.equal(l.on, true); });
test('A hook in flat ground lets go once you stand over it, and you can walk off while still holding it', () => {
  for (const look of [V(0, -1, -0.1), V(0, -1, -1.2), V(0, -1, -5)]) { const p = new Player(city.world, V(0, 1.03, 120)); let from = 0; for (let k = 0; k < 260; k++) { if (k === 90) assert.ok(!p.hooked && p.speed < 14); if (k === 150) from = p.pos.z; p.tick(input(p, { look: look.clone().normalize(), hooks: [k > 5], reel: true, y: k > 90 ? -1 : 0 })); } assert.ok(!p.hooked); assert.ok(p.pos.z > from + 10, `${p.pos.z - from}`); }
});
test('With Auto-Hold Hook off, she is hooked only while a finger is on Hook, and a slice doesn’t unhook her', () => {
  const p = new Player(city.world, V(0, 12, 120)), t = new Tether(); t.auto = false; p.vel.set(0, 0, -10); t.hold(true, 0.1); t.hold(false, 0.9); const on = [];
  for (let n = 1; n < 70; n++) { const i = input(p, { reel: true, look: V(0.75, -0.1, -0.65).normalize() }); i.slash = n > 25 && n < 32; t.step(p, i, n * TICK, TICK); p.tick(i); on.push(p.hooked); }
  assert.ok(!on[3]); assert.ok(on[24] && on[40]); assert.ok(!on[50]);
  t.hold(true, 2); t.hold(false, 2.001); const i = input(p); t.step(p, i, 2.02, TICK); assert.ok(i.hooks[0]); t.step(p, i, 2.04, TICK); assert.ok(!i.hooks[0]);
});
