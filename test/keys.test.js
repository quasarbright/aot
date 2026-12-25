// The keys and which ones can be used, and what holding them asks for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { V } from './help.js';
const kept = {}, heard = {}; globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v); }, removeItem: (k) => { delete kept[k]; } };
globalThis.addEventListener = (type, f) => (heard[type] ||= []).push(f); globalThis.document ??= {};
const { ACTIONS, codeOf, bind, resetKeys, label, isDefault, onKeys, MAC } = await import('../src/keys.js'), { Input, controls } = await import('../src/input.js');
const input = new Input({}); input.active = true;
let t = 0, stopped = 0; const send = (type, o) => { t += 1; for (const f of heard[type]) f({ timeStamp: t, preventDefault() { stopped++; }, ...o }); }, ask = () => input.read(V(0, 0, -1), V()), code = (id) => ({ Shift: 'ShiftLeft', Control: 'ControlLeft' }[codeOf(id)] || codeOf(id));
test('Every action has its own key and a name for it', () => { assert.equal(new Set(ACTIONS.map((a) => a.code)).size, ACTIONS.length); for (const a of ACTIONS) assert.ok(a.name && label(a.code)); assert.equal(label('Mouse0'), 'Left Mouse'); assert.equal(label('ShiftRight'), 'Shift'); assert.equal(label('KeyQ'), 'Q'); });
test('Hooks reel by themselves until you hold the stop key', () => { assert.ok(ask().reel); send('keydown', { code: code('stop') }); assert.ok(ask().stop && !ask().reel); send('keyup', { code: code('stop') }); assert.ok(ask().reel); });
test('Every held action reaches the game, and a jump press counts once', () => {
  for (const [id, read] of [['forward', (i) => i.y === 1], ['back', (i) => i.y === -1], ['left', (i) => i.x === -1], ['right', (i) => i.x === 1], ['slash', (i) => i.slash], ['giants', (i) => i.lock], ['burstUp', (i) => i.vertical === 1], ['burstDown', (i) => i.vertical === -1]]) { send('keydown', { code: code(id) }); assert.ok(read(ask()), id); send('keyup', { code: code(id) }); assert.ok(!read(ask()), id); }
  send('keydown', { code: 'Space' }); assert.ok(ask().jumpPressed); assert.ok(!ask().jumpPressed); send('keyup', { code: 'Space' });
});
test('A click with Ctrl held fires the left hook, even where the browser calls it the right button', () => {
  for (const button of [0, 2]) { send('mousedown', { button, buttons: 1, ctrlKey: true }); assert.deepEqual(ask().hooks, [true, false]); send('mousedown', { button: 2, buttons: 3, ctrlKey: true }); assert.deepEqual(ask().hooks, [true, true]); send('mouseup', { button, buttons: 2, ctrlKey: true }); assert.deepEqual(ask().hooks, [false, true]); send('mouseup', { button: 2, buttons: 0 }); assert.deepEqual(ask().hooks, [false, false]); }
});
test('A changed key is saved, a taken one swaps, and Reset brings them all back', () => {
  let told = 0; const quiet = onKeys(() => told++); assert.equal(bind('slash', 'KeyE'), null); assert.equal(codeOf('slash'), 'KeyE'); assert.equal(codeOf('burstUp'), 'KeyF'); assert.ok(told === 1 && !isDefault() && JSON.parse(kept['aot.keys']).slash === 'KeyE');
  assert.equal(bind('giants', 'AltRight'), null); assert.equal(codeOf('giants'), 'Alt'); send('keydown', { code: 'KeyE' }); assert.ok(ask().slash); send('keyup', { code: 'KeyE' }); assert.ok(controls().some((c) => c.keys.includes('E') && /slash/.test(c.does)));
  resetKeys(); assert.ok(isDefault() && !kept['aot.keys']); quiet();
});
test('Keys the browser or computer needs are refused with a reason', () => { for (const c of ['Escape', 'MetaLeft', 'F5', '', ...(MAC ? [] : ['ControlLeft'])]) assert.match(bind('slash', c), /\.$/); assert.ok(isDefault()); });
