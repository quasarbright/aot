import test from 'node:test';
import assert from 'node:assert/strict';
import { V, fresh, run, has, input as inputOf } from './help.js';
import { rng } from '../src/math.js';
import { gradeKill, cutsNow } from '../src/game.js';

// Flies level past the neck and lets go `off` seconds after the closest point (before it when negative).
const past = (speed, off, dx = 0.9, dy = 0.4, hold = 9) => { const g = fresh(), t = g.addTitan(V(0, 0, 85), 0), n = t.point('nape').clone(), p = g.player; t.roam = () => {}; p.reset(V(n.x + dx, n.y + dy, n.z + speed * 0.7)); p.vel.set(0, 0, -speed); g.events.length = 0; const when = Math.round((0.7 + off) * 50), log = []; for (let i = 0; i < 80; i++) { if (p.pos.z > n.z - 1) p.vel.y = 0.26; log.push(...run(g, 1, () => ({ slash: i < when && i >= when - hold * 50 }))); } return log; };
test('A neck cut counts if you come close enough during the swing, or were up to 0.2 s before it', () => { for (const v of [22, 35, 55]) { for (const off of [-0.3, -0.2, -0.1, 0, 0.06, Math.min(0.17, 7.6 / v)]) assert.ok(has(past(v, off), 'kill'), `${v} m/s, ${off} s`); for (const off of [-0.6, -0.54, 0.32, 0.4]) assert.ok(!has(past(v, off), 'kill'), `${v} m/s, ${off} s`); } });
test('A miss is only ever about where you were, never about when you let go or what you bumped', () => { const said = new Set(); for (const v of [22, 35, 55]) for (const off of [-0.7, -0.5, 0.3, 0.45]) for (const dx of [0, 0.9, 3]) for (const e of past(v, off, dx)) if (e.type === 'miss') said.add(e.why); assert.ok(said.size); for (const w of said) assert.ok(['Too far away', 'Too far to the side', 'Too high', 'Too low'].includes(w), w); });
test('A late release can’t save a pass that was too wide', () => { assert.ok(!has(past(35, 0.06, 3.1, 0, 0.3), 'kill')); assert.ok(!has(past(35, 0.06, 3.7, 0), 'kill')); });
// Hangs at a spot, not moving at all, and lets go.
const still = (spot, prep = () => {}) => { const g = fresh(), t = g.addTitan(V(0, 0, 85), 0), p = g.player; t.roam = () => {}; prep(t, g); p.reset(spot(t)); g.events.length = 0; const at = p.pos.clone(), log = []; for (let i = 0; i < 20; i++) { p.pos.copy(at); p.vel.set(0, 0, 0); log.push(...run(g, 1, () => ({ slash: i < 5 }))); } return { log, g, t }; };
test('A cut needs no speed at all', () => { assert.ok(has(still((t) => t.point('nape').add(V(0.4, 0.3, 1.6))).log, 'kill')); assert.ok(has(still((t) => t.point('eyes').add(V(0, 0.4, -1.4)), (t) => { t.tryBite = () => false; }).log, 'eyes')); assert.ok(has(still((t) => t.point('calfR').add(V(0.3, 0, 1.3))).log, 'knee')); });
test('On foot you can cut a heel from behind or beside, and nothing higher', () => {
  for (const [x, z] of [[1.2, 2], [-1.2, 2], [2.8, 0.8], [0, 2.2]]) { const g = fresh(V(x, 1.03, 85 + z)), t = g.addTitan(V(0, 0, 85), 0); t.roam = () => {}; const log = run(g, 25, (i) => ({ slash: i > 8 && i < 14, look: V(-x, 0, -z).normalize() })); assert.ok(g.player.grounded); assert.ok(has(log, 'knee'), `${x},${z}`); assert.ok(!has(log, 'kill') && !has(log, 'eyes')); }
});
test('One pass gives one cut, however often you tap', () => { const g = fresh(), t = g.addTitan(V(0, 0, 85), 0), n = t.point('nape').clone(), p = g.player; t.roam = () => {}; p.reset(V(n.x + 0.9, n.y, n.z + 25)); p.vel.set(0, 0.5, -35); assert.ok(run(g, 80, (i) => ({ slashTap: i % 3 === 0 })).filter((e) => e.type === 'kill').length <= 1); });
test('A decent player’s aim and timing kills most of the time, a sloppy one’s often', () => {
  const r = rng(9), gauss = () => { let s = 0; for (let i = 0; i < 12; i++) s += r(); return s - 6; }, rate = (late, spread, aim) => { let k = 0; for (let i = 0; i < 60; i++) if (has(past([22, 35, 55][i % 3], late + spread * gauss(), 0.7 + aim * 0.7 * gauss(), 0.3 + aim * 0.7 * gauss()), 'kill')) k++; return k / 60; };
  const decent = rate(-0.03, 0.09, 0.8), sloppy = rate(-0.03, 0.14, 1.1), late = rate(0.05, 0.09, 0.8); assert.ok(decent > 0.85, `decent ${decent}`); assert.ok(sloppy > 0.65 && sloppy < 1, `sloppy ${sloppy}`); assert.ok(late > 0.75, `late ${late}`);
});
test('A miss gives the true reason', () => {
  const why = (off, dx, dy) => past(35, off, dx, dy, 0.3).find((e) => e.type === 'miss')?.why;
  assert.equal(why(-0.1, 3.4, 0), 'Too far to the side'); assert.equal(why(-0.1, -3.4, 0), 'Too far to the side'); assert.equal(why(0, 4.2, 0.2), 'Too far to the side'); assert.equal(why(-0.55, 0.5, 0.2), 'Too far away'); assert.equal(why(-0.1, 0, 3.4), 'Too high');
  for (const off of [-0.5, -0.2, 0, 0.1]) for (const dx of [-4, -2.6, 0.9, 2.6, 4]) assert.notEqual(why(off, dx, 0.3), 'Come from behind', `${off} ${dx}`);
});
test('Speed and spacing make a kill worth more, and set its rank', () => {
  const pay = (speed, off = 0.5, o = {}) => gradeKill({ speed, off, ...o }); assert.equal(pay(48).rank, 'shattered'); assert.equal(pay(32, 0.8).rank, 'iced'); assert.equal(pay(20, 1.9).rank, 'melted'); assert.ok(pay(48).great && !pay(30).great);
  for (let v = 9; v <= 60; v++) assert.ok(pay(v).points > pay(v - 1).points && pay(v, 0.4).points > pay(v, 2).points, `${v}`); assert.ok(pay(0).points > 0 && pay(0).points <= 100);
});
test('Cutting its legs, eyes or hands first makes the kill pay less, whatever you cut', () => {
  const full = gradeKill({ speed: 40, off: 0.5 }).points; for (const o of [{ knee: true }, { blind: true }, { hands: 1 }, { hands: 2 }]) { const k = gradeKill({ speed: 40, off: 0.5, ...o }); assert.ok(k.points < full * 0.9, JSON.stringify(o)); assert.equal(k.rank, gradeKill({ speed: 40, off: 0.5 }).rank); }
  assert.ok(gradeKill({ speed: 40, off: 0.5, knee: true, blind: true, hands: 2 }).points >= full * 0.349);
});
test('Letting go on a red ring always cuts, even if the giant shifts aside or its arm knocks you away just before', () => {
  for (const shift of [0, 1.2]) for (const hit of [false, true]) {
    const g = fresh(V(0, 60, 200)), t = g.addTitan(V(0, 0, 85), 0), p = g.player; t.roam = () => {}; t.tryAttack = t.tryBite = () => false; t.alert = 0; g.tick(inputOf(p)); const nape = t.point('nape'); p.reset(V(nape.x, nape.y, nape.z + 9)); p.vel.set(0, 0, -20);
    let go = -1; const log = run(g, 60, (i) => { if (go < 0 && i > 4 && cutsNow({ part: 'nape', point: t.point('nape') }, p) && (!hit || t.point('nape').distanceTo(p.pos) < 3.6)) go = i; if (go >= 0 && i === go + 1) { t.pos.x += shift * 2; if (hit) g.knock('kick', t, V(1, 0, 1)); } return { slash: go < 0 }; });
    assert.ok(go > 0 && log.some((e) => e.type === 'kill'), `moved ${shift}, knocked ${hit}: ${log.map((e) => e.type + (e.why || '')).join(' ')}`);
  }
});
