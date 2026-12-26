import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE, V } from '../src/math.js';
import { Clock } from '../src/clock.js';
import { PlayerArt } from '../src/art/player.js';

const flying = (more) => ({ prevPos: V(), pos: V(), prevRot: new THREE.Quaternion(), rot: new THREE.Quaternion(), time: 0, runSpeed: 0, grounded: false, speed: 20, vel: V(0, 6, -18), wall: 0, hooks: [], ...more });
test('She vaults an edge on one straight arm, with both legs swung past on the other side', () => {
  for (const side of [1, -1]) {
    const art = new PlayerArt(new THREE.Scene()), p = flying({}), at = V(side * 0.36, -0.5, -0.2); for (let i = 0; i < 30; i++) { p.time += 1 / 60; art.update(p, 1, 1 / 60); }
    let near = 9; for (let i = 0; i <= 18; i++) { const t = i * 0.02; p.vault = { t, time: 0.36, n: V(0, 0, 1), side, at: at.clone().add(V(0, 0, t * 1.5)) }; p.time += 0.02; art.update(p, 1, 0.02); if (i === 9) { const j = art.joints, hand = j[side > 0 ? 'wristR' : 'wristL'], other = j[side > 0 ? 'wristL' : 'wristR']; near = hand.distanceTo(p.vault.at); assert.ok(near < 0.3, `her hand is on the edge, not ${near.toFixed(2)} m off it`); assert.ok(other.y > hand.y + 0.3); for (const f of ['ankleL', 'ankleR']) assert.ok(j[f].x * side < 0.05, `${f} swings past on the other side, not at ${(j[f].x * side).toFixed(2)}`); } }
  }
});
test('A kill holds the flying pieces still too, so they stay with her; other hits only hold her', () => {
  for (const [all, want] of [[true, 0.1], [false, 0.2]]) { const c = new Clock(); let moved = 0, ticks = 0; c.hold(0.1, all); for (let i = 0; i < 12; i++) { c.advance(1 / 60, i / 60, () => ticks++); moved += c.moved(1 / 60); } assert.ok(Math.abs(moved - want) < 0.001, String(moved)); assert.ok(ticks >= 4 && ticks <= 5); c.hold(0.02); c.advance(0.05, 1, () => {}); assert.equal(c.moved(0.05), 0.05); }
});
