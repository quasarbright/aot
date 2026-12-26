// Her scarf and braid: they rest where they should, blow back when she moves, and never shake.
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE, V } from '../src/math.js';
import { PlayerArt } from '../src/art/player.js';
import { STRANDS } from '../src/art/strands.js';
import { base } from './poses.js';

const play = (vel, seconds, fps = 60, art = new PlayerArt(new THREE.Scene()), each = () => {}) => { const p = { ...base(), vel }; for (let i = 0; i < seconds * fps; i++) { p.time += 1 / fps; art.update(p, 1, 1 / fps); each(art); } return art; };
const tip = (art, name) => { const s = art.strands.all.find((o) => o.name === name); return s.at[s.s.n].clone(); };
test('Standing still, both ends of the scarf hang down her front, one clearly shorter, and the braid down her back', () => {
  const art = play(V(), 4), l = tip(art, 'scarfL'), r = tip(art, 'scarfR'), b = tip(art, 'braid');
  assert.ok(l.z < -0.08 && r.z < -0.08, `in front: ${l.z.toFixed(2)} ${r.z.toFixed(2)}`); assert.ok(r.y - l.y > 0.1, 'one is shorter'); assert.ok(l.y < 0.15, 'the long one reaches her belt'); assert.ok(b.z > 0.1 && b.y < 0.4, 'the braid lies on her back');
});
test('Moving forward, the scarf and the braid flow behind her, and come back to rest when she stops', () => {
  const art = play(V(0, 0, -12), 1.5); for (const n of Object.keys(STRANDS)) assert.ok(tip(art, n).z > 0.2, `${n} ${tip(art, n).z.toFixed(2)}`); play(V(), 4, 60, art); assert.ok(tip(art, 'scarfL').z < -0.08);
});
test('They never shake, stretch or fly off, at any speed or frame rate', () => {
  for (const fps of [30, 60, 144]) for (const vel of [V(), V(0, 0, -30), V(0, -40, 0), V(20, 5, 0), V(0, 25, 10)]) {
    let was = null, step = null, worst = 0, n = 0; play(vel, 3, fps, undefined, (art) => { const all = art.strands.all.map((o) => o.at.map((v) => v.clone())); for (const o of art.strands.all) for (let i = 1; i < o.at.length; i++) assert.ok(Math.abs(o.at[i].distanceTo(o.at[i - 1]) - o.s.link) < 1e-6);
      if (++n > fps * 2) { const now = all.flatMap((a, k) => a.map((v, i) => v.clone().sub(was[k][i]))); if (step) now.forEach((v, i) => { worst = Math.max(worst, v.clone().sub(step[i]).length() * fps); }); step = now; } was = all; });
    assert.ok(worst < (vel.length() ? Math.max(6, 330 / fps) : 0.4), `${fps} fps at ${vel.toArray()}: jumps by ${worst.toFixed(2)} m/s in a frame`);
  }
});
