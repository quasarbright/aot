import test from 'node:test';
import assert from 'node:assert/strict';
import { V, fresh, run, has, pass } from './help.js';

// Holds slash while flying at a titan's neck, passing dx to one side of it. Flying toward -Z, +X is on the right.
const hold = (dx, from = 1, ticks = 12, wobble = 0) => { const g = fresh(), t = g.addTitan(V(0, 0, 85), 0), at = t.point('nape'), p = g.player; t.roam = () => {}; p.reset(V(at.x - dx, at.y, at.z + 20)); p.vel.set(0, 2, -30); p.slashSide = from; const sides = []; for (let i = 0; i < ticks; i++) { if (wobble) p.vel.x = i % 2 ? wobble : -wobble; run(g, 1, () => ({ slash: true })); sides.push(p.slashSide); } return { g, p, t, sides }; };
test('The slash winds up on the side the neck will pass on', () => { for (const from of [1, -1]) { assert.equal(hold(3, from).p.slashSide, 1, 'neck on the right'); assert.equal(hold(-3, from).p.slashSide, -1, 'neck on the left'); } });
test('Drifting across counts, not just where the neck is now', () => { const g = fresh(), t = g.addTitan(V(0, 0, 85), 0), at = t.point('nape'), p = g.player; p.reset(V(at.x - 2, at.y, at.z + 20)); p.vel.set(10, 2, -28); run(g, 1, () => ({ slash: true })); assert.equal(p.slashSide, -1); });
test('With the neck straight ahead the side stays put', () => { for (const from of [1, -1]) assert.ok(hold(0, from, 14, 0.4).sides.every((s) => s === from)); });
test('With no titan near the side stays put', () => { for (const from of [1, -1]) { const g = fresh(V(0, 60, 200)), p = g.player; p.slashSide = from; run(g, 10, (i) => ({ slash: i < 5 })); assert.equal(p.slashSide, from); } });
test('A quick tap picks a side too, and it can’t change during the cut', () => { const { g, p, t } = hold(3, -1, 0); run(g, 1, () => ({ slashTap: true })); assert.equal(p.slashSide, 1); p.pos.x = t.point('nape').x + 4; run(g, 6, () => ({ slash: true })); assert.ok(p.attacking); assert.equal(p.slashSide, 1); });
test('Both sides reach equally far', () => { for (const d of [0.6, 1.2, 1.6]) assert.equal(has(pass({ dx: d }).log, 'kill'), has(pass({ dx: -d }).log, 'kill'), String(d)); });
