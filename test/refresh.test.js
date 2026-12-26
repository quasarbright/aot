// The same presses and mouse moves, at the same moments, through the game's own input, clock and camera.
import test from 'node:test';
import assert from 'node:assert/strict';
import { V, city } from './help.js';
import { Game } from '../src/game.js';
import { ChaseCamera } from '../src/camera.js';
import { Clock, LONGEST } from '../src/clock.js';
import { rng } from '../src/math.js';

const heard = {}; globalThis.addEventListener = (type, f) => (heard[type] ||= []).push(f); globalThis.document ??= {};
const { Input } = await import('../src/input.js');
let mask = 0; const send = (type, t, o) => { if (o.button !== undefined) { const bit = [1, 4, 2][o.button]; mask = type === 'mousedown' ? mask | bit : mask & ~bit; o = { buttons: mask, ...o }; }
  for (const f of heard[type]) f({ timeStamp: t * 1000, preventDefault() {}, ...o }); };
const key = (t, code, on) => [t, on ? 'keydown' : 'keyup', { code }], mouse = (t, button, on) => [t, on ? 'mousedown' : 'mouseup', { button }];
// Eight seconds: run, hook, gas, steer, a double tap, a turn of the mouse, and a slash through a neck.
const script = () => {
  const s = [key(0.013, 'KeyW', 1), mouse(0.337, 0, 1), key(0.612, 'Space', 1), key(1.031, 'KeyD', 1), key(1.449, 'KeyD', 0), mouse(1.603, 0, 0), key(1.45, 'KeyW', 0), key(1.517, 'KeyW', 1), key(1.578, 'KeyW', 0), key(1.661, 'KeyW', 1), mouse(2.003, 2, 1), key(2.404, 'KeyF', 1), key(2.951, 'KeyF', 0), key(3.2, 'KeyF', 1), key(3.209, 'KeyF', 0), mouse(3.4, 2, 0), key(3.6, 'KeyE', 1), key(3.9, 'KeyE', 0)];
  for (let t = 0.20113; t < 6; t += 0.0083) s.push([t, 'mousemove', { movementX: Math.sin(t * 2.1) * 9, movementY: Math.cos(t * 3.3) * 5 - 0.8 }]);
  for (const e of s) if (e[1] !== 'mousemove') e[0] += 0.00371; // never exactly on a step
  return s.sort((a, b) => a[0] - b[0]);
};
function play(gaps, { neck = false } = {}) {
  for (const k of Object.keys(heard)) heard[k].length = 0;
  const g = new Game(city, { seed: 5, giants: false }), input = new Input({}), cam = new ChaseCamera(city.world), clock = new Clock(), p = g.player, path = [], log = []; input.drag = input.active = true;
  p.reset(V(0, neck ? 13.4 : 1.03, neck ? 122 : 126)); g.addGiant(V(0, 0, 85), 0); if (neck) p.vel.set(0, 4, -33); cam.reset(p.pos, 0, neck ? 0 : 0.45); g.events.length = 0;
  const all = neck ? [key(0.1037, 'KeyF', 1), key(neck, 'KeyF', 0)] : script(); let now = 0, n = 0;
  while (now < (neck ? 2 : 8)) {
    const dt = gaps(n++); now += dt; while (all.length && all[0][0] <= now) { const [t, type, o] = all.shift(); send(type, t, o); }
    clock.advance(dt, now, (at) => { const [a, b] = input.turn(at), look = cam.turn(a * 0.002, b * 0.002); g.tick(input.read(look, cam.eye || p.pos.clone(), at)); cam.tick(p, look); for (const e of g.events.splice(0)) if (e.type !== 'step') log.push(`${path.length} ${e.type} ${e.why || ''}`); path.push({ at: p.pos.clone(), eye: cam.eye.clone() }); });
    const [x, y] = input.ahead(); cam.peek(x * 0.002, y * 0.002); cam.draw(p, p.prevPos.clone().lerp(p.pos, clock.part), clock.part, dt);
  }
  return { path, log };
}
const steady = (hz) => () => 1 / hz, r = rng(4), uneven = () => (r() < 0.05 ? 0.09 : 0.004 + r() * 0.03);
test('A run goes exactly the same way at 30, 60, 120 and 144 frames a second, and with uneven frames', () => {
  const a = play(steady(60)); assert.ok(a.path[300].at.distanceTo(a.path[0].at) > 20, 'it went nowhere'); for (const w of ['fire', 'attach', 'burst', 'slash']) assert.ok(a.log.some((l) => l.includes(` ${w}`)), `no ${w}`);
  for (const [name, gaps] of [['30', steady(30)], ['120', steady(120)], ['144', steady(144)], ['uneven', uneven]]) {
    const b = play(gaps), n = Math.min(a.path.length, b.path.length); assert.ok(n > 395);
    for (let i = 0; i < n; i++) { assert.ok(a.path[i].at.distanceTo(b.path[i].at) < 1e-6, `${name}: the path is ${a.path[i].at.distanceTo(b.path[i].at)} m off at step ${i}`); assert.ok(a.path[i].eye.distanceTo(b.path[i].eye) < 1e-6, `${name}: the camera differs at step ${i}`); }
    const cut = (l) => l.filter((x) => +x.split(' ')[0] < n - 1); assert.deepEqual(cut(b.log), cut(a.log), name);
  }
});
test('Letting go of slash lands on the same step at every rate, right up to the edge of the window', () => { for (let t = 0.3037; t < 1.5; t += 0.09) { const a = play(steady(60), { neck: t }).log; for (const gaps of [steady(30), steady(144), uneven]) assert.deepEqual(play(gaps, { neck: t }).log.filter((l) => +l.split(' ')[0] < 95), a.filter((l) => +l.split(' ')[0] < 95), `released at ${t}`); } });
test('Only a frame longer than a tenth of a second slows the game down', () => { const c = new Clock(); let n = 0; c.advance(0.1, 0.1, () => n++); assert.equal(n, 5); n = 0; c.advance(1, 1.1, () => n++); assert.equal(n, Math.round(LONGEST * 50)); });
test('A hit pause lasts as long at every rate and loses no steps', () => { for (const hz of [30, 60, 144]) { const c = new Clock(); let n = 0, now = 0; for (let i = 0; i < hz * 2; i++) { now += 1 / hz; c.advance(1 / hz, now, () => { if (++n === 25) c.hold(0.12); }); } assert.ok(Math.abs(n - 94) <= 1, `${hz}: ${n}`); } });
