// Pausing and resuming: the mouse is always captured the same way, so the same hand movement always turns her the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { V } from './help.js';
// A stand-in browser: like Chrome it says no for 1.3 s after Esc, wants a click, and without raw movement the mouse is sped up.
const heard = {}, on = (type, f) => (heard[type] ||= []).push(f), off = (type, f) => { heard[type] = heard[type].filter((x) => x !== f); }, fire = (type, e = {}) => [...(heard[type] || [])].forEach((f) => f({ preventDefault() {}, ...e }));
const doc = globalThis.document = { pointerLockElement: null, addEventListener: on, removeEventListener: off, exitPointerLock() { if (!doc.pointerLockElement) return; doc.pointerLockElement = null; fire('pointerlockchange'); } }; globalThis.addEventListener = on;
const { Input } = await import('../src/input.js'), { Capture } = await import('../src/capture.js');
let now = 0, wait = [], raw = false, click = true, asked = []; const later = (f, ms) => wait.push([now + ms, f]);
const browser = ({ can = true, works = true } = {}) => { now = 0; wait = []; asked = []; click = true; doc.pointerLockElement = null; doc.until = 0; const el = { requestPointerLock: (o) => { asked.push(!!(o && o.unadjustedMovement)); const no = (name) => { fire('pointerlockerror'); return Promise.reject(Object.assign(new Error(name), { name })); };
  if (!works) return no('WrongDocumentError'); if (o && !can) return Promise.reject(Object.assign(new Error(), { name: 'NotSupportedError' })); if (!click || now < doc.until) return no('NotAllowedError'); raw = !!o; doc.pointerLockElement = el; fire('pointerlockchange'); return Promise.resolve(); } }; return el; };
const settle = async (p) => { let r; p.then((v) => { r = v; }); for (let i = 0; i < 60 && r === undefined; i++) { for (let k = 0; k < 12; k++) await null; if (r !== undefined) break; wait.sort((a, b) => a[0] - b[0]); const w = wait.shift(); if (w) { now = Math.max(now, w[0]); w[1](); } } return r; };
const esc = () => { doc.exitPointerLock(); doc.until = now + 1300; };
const swing = (input) => { input.active = true; fire('mousemove', { movementX: 380, movementY: 90, buttons: 0, timeStamp: 1 }); for (let i = 0; i < 10; i++) fire('mousemove', { movementX: raw ? 7 : 12, movementY: 0, buttons: 0, timeStamp: 2 + i }); const [x, y] = input.turn(); input.active = false; return [x, y]; };
test('The same mouse movement turns the camera the same after every pause, however soon and however often you resume', async () => {
  for (const can of [true, false]) {
    const el = browser({ can }), input = new Input(el), hold = new Capture(el, { doc, later, clicked: () => click }); assert.equal(await settle(hold.take()), 'held'); const first = swing(input); assert.deepEqual(first, [can ? 70 : 120, 0]);
    for (let i = 0; i < 40; i++) {
      esc(); hold.cancel(); now += [10, 300, 900, 2000][i % 4]; click = i % 3 !== 0; let got = await settle(hold.take()); if (!click) { assert.equal(got, 'refused'); assert.ok(!hold.held); click = true; got = await settle(hold.take()); }
      assert.equal(got, 'held', `resume ${i}`); assert.deepEqual(swing(input), first, `resume ${i}`);
    }
    if (can) assert.ok(asked.every(Boolean)); else assert.equal(asked.filter(Boolean).length, 1);
  }
});
test('Another screen coming up while it asks lets the mouse go again, and a browser that can’t hold it at all says so', async () => {
  const el = browser(), hold = new Capture(el, { doc, later, clicked: () => click }); assert.equal(await settle(hold.take()), 'held'); esc(); hold.cancel(); const p = hold.take(); for (let k = 0; k < 9; k++) await null; hold.cancel(); assert.equal(await settle(p), 'cancelled'); assert.ok(!hold.held);
  now += 3000; el.requestPointerLock(); assert.ok(!hold.held, 'held with nobody asking'); const none = new Capture(browser({ works: false }), { doc, later, clicked: () => true }); assert.equal(await settle(none.take()), 'never');
});
