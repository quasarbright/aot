import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { THREE, V } from '../src/math.js';
import { Game } from '../src/game.js';
import { PlayerArt, PLANTED } from '../src/art/player.js';
import { city, run } from './help.js';

test('Winning is announced once, and the run can go on from where it was', () => {
  const g = new Game(city, { seed: 3 }); run(g, 20); g.score = 900; g.kills = 26; const at = g.time; g.win(); g.win();
  assert.equal(g.events.filter((e) => e.type === 'won').length, 1); assert.deepEqual(g.won, { time: at }); run(g, 50); assert.ok(g.time > at && !g.over && g.score >= 900 && g.kills === 26);
  const dead = new Game(city, { seed: 3 }); dead.over = { how: 'eaten', time: 0 }; dead.win(); assert.equal(dead.won, null, 'you can’t win after you die');
});
test('The song is in the game, small, and credited as Mike’s own', () => {
  const credits = readFileSync(new URL('../audio/CREDITS.md', import.meta.url), 'utf8').split('# Music'), name = 'you-saved-the-kingdom.mp3', file = readFileSync(new URL('../audio/' + name, import.meta.url));
  assert.ok(file.length < 400_000); assert.ok(credits[1].includes(name) && credits[1].includes('Mike') && !credits[0].includes(name)); assert.deepEqual(readdirSync(new URL('../audio/', import.meta.url)).filter((f) => !/\.wav$|CREDITS/.test(f)), [name]);
});
test('After the win you stand with feet apart and both hands on top of an axe whose head is on the ground', () => {
  const art = new PlayerArt(new THREE.Scene()), p = { prevPos: V(), pos: V(), prevRot: new THREE.Quaternion(), rot: new THREE.Quaternion(), time: 0, runSpeed: 0, grounded: true, speed: 0, vel: V(), wall: 0, hooks: [], victor: true }; for (let i = 0; i < 90; i++) { p.time += 1 / 60; art.update(p, 1, 1 / 60); }
  const j = art.joints, axe = art.blades[1], down = V(0, 0, -1).applyQuaternion(axe.quaternion), box = new THREE.Box3().setFromBufferAttribute(axe.geometry.attributes.position), top = axe.position.clone().addScaledVector(down, -box.max.z), low = axe.position.y + down.y * -box.min.z;
  assert.ok(down.y < -0.99, 'the axe stands straight, its head down'); assert.ok(low < -1.02 && low > -1.14, `its head is stuck in the ground, not at ${low.toFixed(2)}`);
  for (const s of ['L', 'R']) { const d = j['wrist' + s].clone().sub(top); assert.ok(d.length() < 0.24 && d.y > -0.05, `hand ${s} is ${d.toArray().map((n) => n.toFixed(2))} from the end of the axe`); }
  assert.ok(j.ankleR.x - j.ankleL.x > 0.4, 'feet apart'); assert.ok(PLANTED.at.z < -0.15, 'the axe is in front');
});
