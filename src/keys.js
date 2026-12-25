// Stand-in until the build thread's version lands: which key does what, saved in this browser.
const MAC = /Mac/.test(globalThis.navigator?.platform || '');
export const ACTIONS = [
  { id: 'forward', name: 'Run forward', code: 'KeyW' }, { id: 'back', name: 'Run back', code: 'KeyS' }, { id: 'left', name: 'Run left', code: 'KeyA' }, { id: 'right', name: 'Run right', code: 'KeyD' },
  { id: 'hookL', name: 'Left hook (hold)', code: 'Mouse0' }, { id: 'hookR', name: 'Right hook (hold)', code: 'Mouse2' }, { id: 'jump', name: 'Jump', code: 'Space' }, { id: 'slash', name: 'Hold to ready, let go to slash', code: 'KeyF' },
  { id: 'stop', name: 'Stop reeling in (hold)', code: MAC ? 'Control' : 'KeyC' }, { id: 'giants', name: 'Aim hooks at giants only (hold)', code: 'Shift' }, { id: 'burstUp', name: 'Burst up', code: 'KeyE' }, { id: 'burstDown', name: 'Burst down', code: 'KeyQ' },
];
const FIRST = Object.fromEntries(ACTIONS.map((a) => [a.id, a.code])), told = [];
const NAMES = { Mouse0: 'Left Mouse', Mouse1: 'Middle Mouse', Mouse2: 'Right Mouse', Control: 'Ctrl' };
export const label = (c) => NAMES[c] || c.replace(/^(Key|Digit)/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
export const codeOf = (id) => ACTIONS.find((a) => a.id === id).code;
export const onKeys = (fn) => told.push(fn);
const changed = () => told.forEach((f) => f());
export const isDefault = () => ACTIONS.every((a) => a.code === FIRST[a.id]);
export function bind(id, raw) { const code = raw.replace(/^(Shift|Control|Alt)(Left|Right)$/, '$1'), a = ACTIONS.find((x) => x.id === id), b = ACTIONS.find((x) => x.code === code); if (/^Meta/.test(code) || code === 'Control' && !MAC) return 'That key belongs to your browser. Pick another.'; if (b) b.code = a.code; a.code = code; changed(); return null; }
export function resetKeys() { for (const a of ACTIONS) a.code = FIRST[a.id]; changed(); }
