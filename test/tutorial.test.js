import test from 'node:test';
import assert from 'node:assert/strict';
import { city, input, V } from './help.js';
import { Game } from '../src/game.js';
import { LIMIT } from '../src/config.js';
import { Tutorial, STEPS } from '../src/tutorial.js';

function lesson(id) {
  const g = new Game(city, { seed: 7, titans: false }), t = new Tutorial(g); g.events.length = 0;
  if (id) { t.index = STEPS.findIndex((s) => s.id === id); t.enter(g); }
  const go = (ticks, how = () => ({})) => { for (let i = 0; i < ticks && !t.finished; i++) { const key = input(g.player, how(i, g.player)); g.tick(key); t.tick(g, key, g.events); g.events.length = 0; } return t; };
  return { g, t, go };
}
const air = (g, y = 45) => { g.player.reset(V(0, y, 150)); };
const taps = (...at) => (i) => ({ taps: at.includes(i) ? ['d'] : at.includes(i - 1) ? ['D'] : [] });

test('The first two lessons need their own hook, and being pulled by it', () => {
  const at = (x, hooks) => (i) => ({ look: V(x, 0.3, -0.85).normalize(), hooks, reel: i > 10, stop: i <= 10 });
  const a = lesson(); a.go(150, at(0.4, [false, true])); assert.equal(a.t.step.id, 'left');
  const b = lesson(); b.go(150, at(-0.4, [true, false])); assert.equal(b.t.step.id, 'right');
});
test('The next burst lesson only starts once another burst is allowed', () => { const { g, t, go } = lesson('burst-d'); air(g); go(9, taps(2, 8)); const at = g.player.burstAt; while (t.step.id === 'burst-d') go(1); assert.ok(g.time - at > LIMIT.burstCooldown); });
test('A single tap to steer is never called too slow', () => { const { g, t, go } = lesson('burst-d'); air(g, 80); go(40, taps(2)); assert.equal(t.slip, null); assert.ok(t.tried); });
test('A double tap in the air passes the burst lesson', () => { const { g, t, go } = lesson('burst-d'); air(g); go(12, taps(2, 8)); assert.equal(t.taps, 2); assert.ok(t.ending !== null); });
test('One tap lights the first key, then it goes out', () => { const { g, t, go } = lesson('burst-d'); air(g); go(4, taps(2)); assert.equal(t.taps, 1); go(20); assert.equal(t.taps, 0); assert.equal(t.slip, null); });
test('Tapping too slowly says so, and the late tap still starts a new pair', () => { const { g, t, go } = lesson('burst-d'); air(g); go(24, taps(2, 22)); assert.equal(t.slip, 'slow'); assert.equal(t.taps, 1); go(6, taps(4)); assert.equal(t.taps, 2); });
test('A double tap on the ground says to hook something first', () => { const { t, go } = lesson('burst-d'); go(30); go(8, taps(1, 5)); assert.equal(t.slip, 'ground'); assert.equal(t.ending, null); });
test('A double tap with no gas says so', () => { const { g, t, go } = lesson('burst-d'); air(g); g.player.tank = 0; go(8, taps(1, 5)); assert.equal(t.slip, 'empty'); });
test('Hooking three times only counts if you never touch the ground', () => {
  const { g, t } = lesson('chain'), at = (grounded, n) => { g.player.grounded = grounded; t.step.tick(t, g, {}, Array(n).fill({ type: 'attach' })); };
  at(false, 2); assert.equal(t.count, 2); at(true, 0); assert.equal(t.count, 0); at(false, 3); assert.ok(t.ending !== null);
});
test('Every lesson can be skipped, and skipping them all finishes', () => { const { t, go } = lesson(); for (const s of STEPS) { assert.equal(t.step, s); t.skip(); go(2); } assert.ok(t.finished); });
test('Killing the giant early brings another for the last lesson', () => { const { t, go } = lesson(); t.giant.kill(); while (t.step.id !== 'kill') { t.skip(); go(2); } assert.ok(!t.giant.dead); });
test('The giant never hurts you, even with its eyes and a heel cut', () => {
  for (const hurt of ['none', 'eyes', 'knee']) for (const spot of [V(0, 1.03, 66), V(0, 12, 66)]) {
    const { g, t, go } = lesson('kill'); if (hurt === 'eyes') t.giant.hurtEyes(); if (hurt === 'knee') t.giant.hurtKnee('L');
    for (let i = 0; i < 12; i++) { g.player.reset(spot); go(50); assert.ok(!g.over && !g.player.grabbed, hurt); }
  }
});
const reach = (burstAt) => { // hangs in front of the giant, and bursts this many steps into its reach
  const x = lesson('dodge'), { g, t, go } = x; let n = -1; t.giant.yaw = Math.PI; g.player.reset(V(0, 9, 82)); g.player.vel.set(0, 3, -4);
  for (let i = 0; i < 300 && t.ending === null && !g.player.grabbed; i++) { if (t.giant.state === 'attack') n++; if (n < 0 || burstAt < 0) { g.player.pos.set(0, 9, 75.5); g.player.vel.set(0, 0, 0); } go(1, () => ({ taps: n === burstAt || n === burstAt + 4 ? ['d'] : n === burstAt + 1 ? ['D'] : [] })); }
  return x;
};
test('Bursting away as the giant reaches passes the dodge lesson', () => { const { g, t } = reach(10); assert.ok(!g.player.grabbed); assert.ok(t.ending !== null); });
test('Hanging still gets you caught, then let go with both its hands good for another try', () => {
  const { g, t, go } = reach(-9); assert.ok(g.player.grabbed); for (let n = 0; n < 3; n++) { go(120); assert.ok(!g.over && !g.player.dead); }
  assert.equal(t.step.id, 'dodge'); assert.equal(t.ending, null); assert.equal(t.giant.injured.L + t.giant.injured.R, 0);
});
test('For the kill, the giant turns its back on you and stays put', () => { const { g, t, go } = lesson('dodge'); g.player.reset(V(0, 1.03, 90)); go(200); t.skip(); go(2); assert.equal(t.step.id, 'kill'); const from = g.player.pos.clone(); go(200); assert.ok(Math.abs(t.giant.facing(from)) > 2.4, String(t.giant.facing(from))); const at = t.giant.pos.clone(); go(100); assert.ok(at.distanceTo(t.giant.pos) < 0.1); });
test('A kill finishes the last lesson, once its effects have had time to play', () => { const { g, t, go } = lesson('kill'); t.tick(g, input(g.player), [{ type: 'kill' }]); go(60); assert.ok(!t.finished); go(80); assert.ok(t.finished); });
