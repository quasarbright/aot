// Everything the hero can do, staged. Each scenario is plain data:
// { name, place, start: { pos, vel, yaw, tank }, ticks, keys: [[from step, to step, { held keys }], ...], giants, feel, snap, camera, slack }
// Held keys: x and y (-1, 0, 1), left and right (hook buttons), reel (true unless `slack`), jump, vertical (1 up, -1 down), taps, slash, slashTap,
// and where you look: look [x, y, z], at [x, y, z] (a point), or aim [yaw, pitch, yaw per step, pitch per step]. Later entries win.
const F = 9999, all = (o) => [0, F, o], one = (i, o) => [i, i + 1, o];
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const double = (k, i, gap = 4) => [one(i, { taps: [k] }), one(i + 2, { taps: [k.toUpperCase()] }), one(i + gap, { taps: [k] }), one(i + gap + 2, { taps: [k.toUpperCase()] })];
const DIRS = { fwd: [0, 1], back: [0, -1], left: [-1, 0], right: [1, 0], fl: [-1, 1], fr: [1, 1], bl: [-1, -1], br: [1, -1] };
const list = []; const add = (group, name, o) => list.push({ group, name: `${group}/${name}`, place: 'open', ticks: 120, ...o });
const floor = [0, 1.025, 0], high = [0, 45, 0];

// --- running
for (const [d, [x, y]] of Object.entries(DIRS)) add('run', `start-stop-${d}`, { start: { pos: floor }, ticks: 140, keys: [[5, 80, { x, y }]] });
add('run', 'change-direction', { start: { pos: floor }, ticks: 220, keys: [[0, 40, { y: 1 }], [40, 80, { x: 1 }], [80, 120, { y: -1 }], [120, 160, { x: -1, y: 1 }]] });
add('run', 'look-around', { start: { pos: floor }, ticks: 200, keys: [all({ y: 1, aim: [0, 0, 0.03, 0] })] });
add('run', 'tap-keys', { start: { pos: floor }, ticks: 100, keys: [[0, 6, { y: 1 }], [12, 15, { x: 1 }], [30, 45, { y: 1 }], [46, 60, { y: 1 }]] });
for (const [n, pos, keys] of [['up-roof', [40, 11.03, 20], { y: 1 }], ['down-roof', [40, 11.03, 20], { y: -1 }], ['along-roof', [34, 11.03, 20], { x: 1 }], ['across-roof', [40, 11.03, 20], { x: 1, y: 1 }], ['off-box', [0, 4.03, 20], { y: 1 }], ['into-wall', [0, 1.03, -12], { y: 1 }], ['into-wall-slant', [0, 1.03, -12], { x: 1, y: 1 }], ['into-box', [0, 1.03, 30], { y: 1 }], ['gentle-roof', [70, 3.03, 25], { y: 1 }], ['gentle-roof-side', [60, 3.03, 23], { x: 1 }], ['tower', [-40, 18.03, 20], { y: 1 }]]) add('run', n, { place: 'blocks', start: { pos }, ticks: 160, keys: [[10, F, keys]] });

// --- jumping and landing
for (const [n, keys] of [['standing', [one(5, { jump: 1 })]], ['running', [all({ y: 1 }), one(40, { jump: 1 })]], ['running-stop', [[0, 45, { y: 1 }], one(40, { jump: 1 })]], ['starts-running', [[8, F, { y: 1 }], one(5, { jump: 1 })]], ['stops-before', [[0, 30, { y: 1 }], one(34, { jump: 1 })]], ['just-off-standstill', [[4, F, { x: 1 }], one(6, { jump: 1 })]], ['again-in-crouch', [one(5, { jump: 1 }), one(12, { jump: 1 })]], ['again-in-air', [one(5, { jump: 1 }), one(40, { jump: 1 })]], ['again-late-fall', [all({ y: 1 }), one(5, { jump: 1 }), one(66, { jump: 1 })]], ['mash', [all({ y: 1 }), ...Array.from({ length: 30 }, (_, i) => one(5 + i * 13, { jump: 1 }))]], ['mash-still', Array.from({ length: 40 }, (_, i) => one(5 + i * 10, { jump: 1 }))], ['turn-in-air', [all({ y: 1 }), one(20, { jump: 1 }), [40, F, { x: 1, y: 0 }]]]]) add('jump', n, { start: { pos: floor }, ticks: n.startsWith('mash') ? 420 : 150, keys });
add('jump', 'under-a-hook', { place: 'blocks', start: { pos: [0, 1.03, -5] }, keys: [all({ look: [0, 0.8, -1] }), [0, 60, { left: 1, reel: false }], one(20, { jump: 1 })] });
for (const v of [0, 3, 6, 9, 14, 19, 20, 25, 34, 36, 48]) for (const [n, k] of [['still', {}], ['held', { y: 1 }], ['side', { x: 1 }]]) add('land', `fall-${v}-${n}`, { start: { pos: [0, 5, 0], vel: [0, -v, 0] }, ticks: 170, keys: [all(k)] });
for (const v of [8, 12, 15, 18]) for (const yaw of [0, 1.2, 2.2, 3.1, -1.2]) add('land', `skim-${v}-turned-${yaw}`, { start: { pos: [0, 4, 0], vel: [0, -4, -v], yaw }, ticks: 110, keys: [] });
add('land', 'get-up-early', { start: { pos: [0, 12, 0], vel: [0, -42, 0] }, ticks: 170, keys: [[25, 40, { y: 1 }]] });
add('land', 'get-up-jump', { start: { pos: [0, 12, 0], vel: [0, -42, 0] }, ticks: 170, keys: [one(30, { jump: 1 }), one(70, { jump: 1 })] });
add('land', 'hook-off-the-ground', { place: 'blocks', start: { pos: [0, 12, 0], vel: [0, -42, 0] }, ticks: 170, keys: [all({ look: [0, 0.5, -1] }), [30, F, { left: 1 }]] });
add('land', 'hook-soft', { place: 'blocks', start: { pos: [0, 4, 0], vel: [0, -5, 0] }, ticks: 100, keys: [all({ look: [0, 0.5, -1] }), [20, F, { left: 1 }]] });
for (const v of [20, 28, 40, 56]) for (const [n, k] of Object.entries({ none: {}, fwd: { y: 1 }, back: { y: -1 }, right: { x: 1 }, fl: { x: -1, y: 1 } })) add('slide', `${v}-${n}`, { start: { pos: [0, 3, 0], vel: [0, -6, -v] }, ticks: 200, keys: [all(k)] });
for (const yaw of [0.6, 1.3, 2, 3, -1.3, -2.4]) add('slide', `turned-${yaw}`, { start: { pos: [0, 3, 0], vel: [0, -6, -32], yaw }, ticks: 200, keys: [] });
for (const at of [12, 30, 60, 95]) add('slide', `jump-at-${at}`, { start: { pos: [0, 3, 0], vel: [0, -6, -34] }, ticks: 180, keys: [all({ y: 1 }), one(at, { jump: 1 })] });
add('slide', 'jump-twice', { start: { pos: [0, 3, 0], vel: [0, -6, -34] }, ticks: 180, keys: [one(20, { jump: 1 }), one(32, { jump: 1 })] });
add('slide', 'then-hook', { place: 'blocks', start: { pos: [-30, 3, 5], vel: [34, -6, 0], yaw: -1.57 }, ticks: 140, keys: [all({ look: [0.6, 0.5, -1] }), [25, F, { right: 1 }]] });
add('slide', 'into-wall', { place: 'blocks', start: { pos: [0, 3, 0], vel: [6, -6, -34] }, keys: [] });
add('slide', 'over-roof', { place: 'blocks', start: { pos: [62, 5, 45], vel: [0, -4, -34] }, ticks: 160, keys: [] });
add('slide', 'off-the-box', { place: 'blocks', start: { pos: [0, 4.4, 25], vel: [0, -4, -30] }, ticks: 140, keys: [] });
add('slide', 'steep-roof', { place: 'blocks', start: { pos: [40, 13, 24], vel: [0, -4, -28] }, ticks: 140, keys: [] });
add('slide', 'burst-key', { start: { pos: [0, 3, 0], vel: [0, -6, -34] }, ticks: 100, keys: [one(20, { vertical: -1 }), ...double('w', 26)] });

// --- in the air without a hook
for (const [d, [x, y]] of Object.entries(DIRS)) for (const v of [0, 12, 40]) add('air', `${d}-at-${v}`, { start: { pos: high, vel: [0, 0, -v] }, ticks: 90, keys: [[3, 60, { x, y }]] });
add('air', 'turning', { start: { pos: high, vel: [0, 0, -25] }, ticks: 110, keys: [all({ y: 1, aim: [0, 0, 0.03, 0] })] });
add('air', 'just-off-a-hook', { place: 'blocks', start: { pos: [0, 14, 30], vel: [0, 0, -20] }, ticks: 140, keys: [all({ y: 1, look: [0, 0.25, -1] }), [0, 45, { left: 1 }]] });
add('air', 'bend-off-a-hook', { place: 'blocks', start: { pos: [0, 14, 30], vel: [0, 0, -20] }, ticks: 140, keys: [all({ x: 1, look: [0, 0.25, -1] }), [0, 45, { left: 1 }]] });
add('air', 'fast-fall', { start: { pos: [0, 400, 0], vel: [0, -30, 0] }, ticks: 200, keys: [] });
add('air', 'too-fast', { start: { pos: [0, 400, 0], vel: [70, 60, -40] }, ticks: 60, keys: [] });
add('air', 'edge-of-the-world', { place: 'town', start: { pos: [0, 70, 150], vel: [55, 30, 10] }, ticks: 200, keys: [all({ x: 1 })] });

// --- bursts
const K = ['w', 's', 'a', 'd'];
const ask = (k, i) => (k === 'up' ? [one(i, { vertical: 1 })] : k === 'down' ? [one(i, { vertical: -1 })] : double(k, i));
for (const k of [...K, 'up', 'down']) for (const [n, vel] of Object.entries({ still: [0, 0, 0], ahead: [0, 0, -30], fast: [0, 8, -57], across: [22, 14, 9], falling: [5, -40, -5] })) add('burst', `${k}-${n}`, { start: { pos: [0, 60, 0], vel }, ticks: 80, keys: ask(k, 4) });
for (const [n, seq] of Object.entries({ 'up-up-up-up': ['up', 'up', 'up', 'up'], 'up-down': ['up', 'down'], 'w-s': ['w', 's'], 'w-a-up': ['w', 'a', 'up'], 'd-down': ['d', 'down'] })) for (const gap of [6, 8, 9, 10, 14, 25]) add('burst', `${n}-every-${gap}`, { start: { pos: [0, 60, 0], vel: [0, 0, -10] }, ticks: 110, keys: seq.flatMap((k, j) => ask(k, 4 + j * gap)) });
for (const [up, again] of [[2, 4], [9, 12], [10, 13], [11, 14], [12, 14], [2, 13], [2, 14], [2, 15], [1, 1]]) add('burst', `tap-up-${up}-again-${again}`, { start: { pos: high }, ticks: 50, keys: [one(3, { taps: ['d'] }), one(3 + up, { taps: ['D'] }), one(3 + again, { taps: up === again ? ['D', 'd'] : ['d'] })] });
add('burst', 'taps-of-two-keys', { start: { pos: high }, ticks: 50, keys: [one(3, { taps: ['d'] }), one(5, { taps: ['a'] }), one(6, { taps: ['D'] }), one(7, { taps: ['d', 'A'] }), one(9, { taps: ['a'] })] });
add('burst', 'held-up', { start: { pos: high }, ticks: 90, keys: [[3, 60, { vertical: 1 }]] });
add('burst', 'held-down-then-jump', { start: { pos: high }, ticks: 90, keys: [[3, 60, { vertical: -1 }], one(30, { jump: 1 })] });
add('burst', 'on-the-ground', { start: { pos: floor }, ticks: 60, keys: [one(5, { vertical: -1 }), ...double('w', 12)] });
add('burst', 'down-into-the-ground', { start: { pos: [0, 6, 0], vel: [0, 0, -12] }, ticks: 120, keys: ask('down', 4) });
add('burst', 'down-hard', { start: { pos: [0, 5, 0] }, ticks: 160, keys: ask('down', 4) });
add('burst', 'up-under-a-roof', { place: 'blocks', start: { pos: [0, 20, -19.5] }, ticks: 80, keys: ask('w', 4) });
add('burst', 'into-a-wall', { place: 'blocks', start: { pos: [0, 20, -15], vel: [0, 0, -10] }, ticks: 80, keys: ask('w', 4) });
add('burst', 'along-a-wall', { place: 'blocks', start: { pos: [0, 20, -19], vel: [20, 0, -3] }, ticks: 80, keys: [all({ y: 1, look: [1, 0, -0.1] }), ...ask('w', 12)] });
add('burst', 'empty-tank', { start: { pos: high, tank: 20 }, ticks: 120, keys: [...ask('up', 4), ...ask('w', 80)] });
add('burst', 'refill-on-landing', { start: { pos: [0, 3, 0], tank: 0 }, ticks: 260, keys: [] });
add('burst', 'refill-on-a-hook', { place: 'blocks', start: { pos: [0, 14, 0], tank: 0 }, ticks: 260, keys: [all({ look: [0, 0.4, -1], left: 1 })] });
add('burst', 'no-refill-in-the-air', { start: { pos: [0, 400, 0], tank: 50 }, ticks: 200, keys: [] });
for (const k of [...K, 'up', 'down']) for (const both of [0, 1]) for (const reel of [true, false]) add('burst', `${k}-on-${both ? 'two-hooks' : 'a-hook'}-${reel ? 'reeling' : 'slack'}`, { place: 'blocks', start: { pos: [0, 18, 25], vel: [0, 0, -8] }, ticks: 110, keys: [all({ look: [0, 0.2, -1], left: 1, right: both, reel }), ...ask(k, 35)] });
add('burst', 'then-hook', { place: 'blocks', start: { pos: [0, 18, 15] }, ticks: 110, keys: [all({ look: [0.3, 0.2, -1] }), ...ask('up', 4), [7, F, { left: 1 }]] });

// --- hooks. A tall wall ahead at z = -20.
const keysOnHook = { none: {}, fwd: { y: 1 }, back: { y: -1 }, right: { x: 1 }, left: { x: -1 }, fr: { x: 1, y: 1 }, bl: { x: -1, y: -1 } };
for (const [h, held] of Object.entries({ one: { left: 1 }, two: { left: 1, right: 1 } })) {
  for (const [n, k] of Object.entries(keysOnHook)) for (const [m, reel] of [['reel', true], ['slack', false]]) {
    add('hook', `${h}-${m}-${n}-from-air`, { place: 'blocks', start: { pos: [0, 16, 40], vel: [6, 0, -12] }, ticks: 110, keys: [all({ ...held, ...k, reel, look: [0, 0.3, -1] })] });
    add('hook', `${h}-${m}-${n}-from-ground`, { place: 'blocks', start: { pos: [0, 1.03, 14] }, ticks: 150, keys: [all({ ...k, reel, look: [-0.3, 0.6, -1] }), [15, F, held]] });
  }
  for (const vel of [[30, 0, 0], [0, 20, 10], [-20, -15, -20], [0, 0, 35]]) for (const reel of [true, false]) add('hook', `${h}-${reel ? 'reel' : 'slack'}-thrown-${vel.join('_')}`, { place: 'blocks', start: { pos: [0, 20, 20], vel }, ticks: 120, keys: [all({ ...held, reel, look: [0, 0.3, -1] })] });
  add('hook', `${h}-reel-on-off`, { place: 'blocks', start: { pos: [0, 16, 44], vel: [0, 0, -10] }, ticks: 160, keys: [all({ ...held, look: [0.1, 0.35, -1] }), [30, 50, { reel: false }], [62, 66, { reel: false }], [80, 120, { reel: false }]] });
  add('hook', `${h}-let-go`, { place: 'blocks', start: { pos: [0, 10, 44], vel: [0, 0, -10] }, ticks: 160, keys: [all({ look: [0.1, 0.35, -1] }), [3, 40, held], [70, F, held]] });
  add('hook', `${h}-let-go-in-flight`, { place: 'blocks', start: { pos: [0, 10, 44], vel: [0, 0, -10] }, ticks: 60, keys: [all({ look: [0.1, 0.35, -1] }), [3, 8, held], [9, 12, held], [20, F, held]] });
  add('hook', `${h}-run-then-hook`, { place: 'blocks', start: { pos: [-20, 1.03, 20] }, ticks: 170, keys: [all({ y: 1, look: [0.5, 0.45, -1] }), [30, F, held]] });
  add('hook', `${h}-run-with-slack`, { place: 'blocks', start: { pos: [-20, 1.03, 5] }, ticks: 200, keys: [all({ y: 1, look: [1, 0, -0.1] }), [10, 13, { look: [0.3, 0.5, -1] }], [10, F, { ...held, reel: false }]] });
  add('hook', `${h}-jump-on-slack`, { place: 'blocks', start: { pos: [0, 1.03, 5] }, ticks: 160, keys: [all({ look: [0.3, 0.5, -1], ...held, reel: false }), one(30, { jump: 1 }), one(90, { jump: 1 })] });
  add('hook', `${h}-swing-low`, { place: 'blocks', start: { pos: [0, 9, 45], vel: [0, 0, -30] }, ticks: 170, keys: [all({ look: [0, 0.25, -1], ...held, reel: false })] });
  add('hook', `${h}-skim-the-ground`, { place: 'blocks', start: { pos: [0, 2.2, 40], vel: [0, -2, -45] }, ticks: 120, keys: [all({ look: [0, 0.02, -1], ...held })] });
  add('hook', `${h}-to-the-ground`, { place: 'blocks', start: { pos: [0, 20, 30], vel: [0, 0, -20] }, ticks: 150, keys: [all({ look: [0, -0.7, -1], ...held })] });
  add('hook', `${h}-hang-at-the-wall`, { place: 'blocks', start: { pos: [0, 16, 5], vel: [0, 0, -5] }, ticks: 260, keys: [all({ look: [0, 0.1, -1], ...held }), one(200, { jump: 1 })] });
  add('hook', `${h}-hang-slack`, { place: 'blocks', start: { pos: [0, 16, 0], vel: [0, 0, -14] }, ticks: 360, keys: [all({ look: [0, 0.5, -1], ...held, reel: false }), one(330, { jump: 1 })] });
  add('hook', `${h}-hang-then-climb`, { place: 'blocks', start: { pos: [0, 16, 5], vel: [0, 0, -5] }, ticks: 260, keys: [all({ look: [0, 0.6, -1], ...held }), [180, F, { y: 1 }]] });
  add('hook', `${h}-past-the-post`, { place: 'blocks', start: { pos: [0, 24, 100], vel: [14, 0, 0] }, ticks: 220, keys: [all({ at: [0, 26, 60], ...held }), [5, F, { look: [0, 0, -1] }], [150, F, { left: 0, right: 0 }]] });
  add('hook', `${h}-orbit-slack`, { place: 'blocks', start: { pos: [0, 24, 85], vel: [24, 0, 0] }, ticks: 260, keys: [all({ at: [0, 28, 60], ...held, reel: false }), [6, F, { look: [0, 0, -1] }]] });
  add('hook', `${h}-too-far`, { place: 'blocks', start: { pos: [8, 16, 70] }, ticks: 60, keys: [all({ look: [0, 0.1, -1], ...held })] });
  add('hook', `${h}-longer-reach-at-speed`, { place: 'blocks', start: { pos: [8, 24, 70], vel: [0, 0, -45] }, ticks: 60, keys: [all({ look: [0, 0.1, -1], ...held })] });
}
for (const feel of [0, 1, 2]) for (const [n, k] of Object.entries(keysOnHook)) add('feel', `${feel}-${n}`, { feel, place: 'blocks', start: { pos: [0, 16, 45], vel: [10, 0, 0] }, ticks: 90, keys: [all({ left: 1, right: 1, ...k, look: [0, 0.2, -1] })] });
for (const feel of [0, 1]) add('feel', `${feel}-air`, { feel, start: { pos: high, vel: [0, 0, -12] }, ticks: 90, keys: [all({ y: 1, x: 1 })] });
add('hook', 'one-then-the-other', { place: 'blocks', start: { pos: [-30, 14, 30], vel: [10, 0, -10] }, ticks: 220, keys: [all({ look: [0.4, 0.3, -1] }), [0, 60, { left: 1 }], [45, 110, { right: 1 }], [45, 60, { look: [1, 0.3, -1] }], [100, 150, { left: 1 }], [100, 150, { look: [-0.7, 0.4, -1] }]] });
add('hook', 'split', { place: 'blocks', start: { pos: [0, 14, 30], vel: [0, 0, -10] }, ticks: 140, keys: [all({ left: 1, look: [-0.8, 0.3, -1] }), [8, F, { right: 1, look: [0.8, 0.3, -1] }]] });
add('hook', 'split-slack', { place: 'blocks', start: { pos: [0, 14, 30], vel: [0, 0, -10] }, ticks: 260, keys: [all({ left: 1, reel: false, look: [-0.8, 0.3, -1] }), [8, F, { right: 1, look: [0.8, 0.3, -1] }]] });
add('hook', 'held-over-a-slash', { place: 'blocks', start: { pos: [0, 14, 40], vel: [0, 0, -10] }, ticks: 120, keys: [all({ left: 1, look: [0, 0.3, -1] }), [20, 40, { slash: 1 }], one(70, { slashTap: 1 })] });

// --- walls
for (const [n, vel] of Object.entries({ straight: [0, 2, -30], slow: [0, 2, -10], slant: [14, 3, -26], glance: [30, 2, -8], falling: [0, -20, -14], rising: [0, 25, -28] })) for (const [m, k] of Object.entries({ none: {}, fwd: { y: 1 }, back: { y: -1 }, right: { x: 1 } })) add('wall', `${n}-${m}`, { place: 'blocks', start: { pos: [0, 14, -8], vel }, ticks: 150, keys: [all(k)] });
for (const at of [16, 24, 34, 50]) for (const [n, k] of Object.entries({ none: {}, fwd: { y: 1 }, right: { x: 1, y: 1 } })) add('wall', `jump-at-${at}-${n}`, { place: 'blocks', start: { pos: [0, 12, -8], vel: [n === 'right' ? 18 : 0, 3, -26] }, ticks: 140, keys: [all(k), one(at, { jump: 1 })] });
add('wall', 'thump-then-hook', { place: 'blocks', start: { pos: [0, 14, -8], vel: [0, 2, -30] }, ticks: 120, keys: [all({ look: [0.5, 0.8, -1] }), [28, F, { left: 1 }]] });
add('wall', 'thump-then-burst', { place: 'blocks', start: { pos: [0, 14, -8], vel: [0, 2, -30] }, ticks: 120, keys: [...ask('up', 22), ...ask('s', 60)] });
add('wall', 'run-and-hook', { place: 'blocks', start: { pos: [-20, 12, -17], vel: [22, 3, -6] }, ticks: 170, keys: [all({ y: 1, look: [1, 0.3, -0.25] }), [20, F, { left: 1, right: 1 }]] });
add('wall', 'reel-up', { place: 'blocks', start: { pos: [0, 5, 10], vel: [0, 0, -20] }, ticks: 170, keys: [all({ y: 1, left: 1, right: 1, look: [0, 0.4, -1] })] });
add('wall', 'reel-over-the-top', { place: 'blocks', start: { pos: [0, 25, 10], vel: [0, 0, -20] }, ticks: 190, keys: [all({ y: 1, left: 1, look: [0, 0.45, -1] })] });
add('wall', 'burst-off', { place: 'blocks', start: { pos: [-20, 12, -17], vel: [22, 3, -6] }, ticks: 120, keys: [all({ y: 1, look: [1, 0, -0.25] }), ...ask('up', 25), ...ask('a', 50)] });
add('wall', 'into-the-post', { place: 'blocks', start: { pos: [0.2, 12, 72], vel: [0, 2, -28] }, ticks: 90, keys: [] });

for (const at of [18, 24, 32]) for (const [n, k] of Object.entries({ back: { y: -1 }, none: { y: 0 }, side: { y: 0, x: 1 } })) add('wall', `climb-then-jump-${at}-${n}`, { place: 'blocks', start: { pos: [0, 12, -8], vel: [0, 3, -26] }, ticks: 130, keys: [all({ y: 1 }), [at, F, k], one(at, { jump: 1 })] });
for (const at of [40, 60, 80, 95]) add('wall', `jump-as-it-ends-${at}`, { place: 'blocks', start: { pos: [0, 12, -8], vel: [0, 3, -16] }, ticks: 150, keys: [[0, at - 4, { y: 1 }], one(at, { jump: 1 })] });
add('wall', 'climb-twice', { place: 'blocks', start: { pos: [0, 12, -8], vel: [0, 3, -26] }, ticks: 260, keys: [all({ y: 1 }), [70, 82, { y: -1 }], ...double('s', 72), ...double('w', 90)] });
add('wall', 'jump-as-you-turn-back', { place: 'blocks', start: { pos: [0, 12, -8], vel: [0, 3, -26] }, ticks: 130, keys: [[0, 26, { y: 1 }], [26, F, { y: -1 }], one(31, { jump: 1 })] });
for (const v of [15, 30]) for (const x of [110, 110.6]) add('wall', `reel-over-a-stump-${v}-${x}`, { place: 'blocks', start: { pos: [x, 6.3, 42], vel: [0, 0, -v] }, ticks: 90, keys: [all({ y: 1, left: 1, at: [x, 5.45, 20.7] })] });

// --- giants
const giant = [{ x: 0, z: -30 }];
for (const v of [15, 35]) for (const x of [0, 1.5, 4]) add('giant', `bump-${v}-off-${x}`, { start: { pos: [x, 9, -10], vel: [0, 4, -v] }, giants: [{ ...giant[0], still: true }], ticks: 110, keys: [] });
add('giant', 'hook-and-cut', { start: { pos: [0, 14, 5], vel: [0, 0, -10] }, giants: [{ ...giant[0], still: true }], ticks: 140, keys: [all({ left: 1, right: 1, at: [0, 13.4, -29], y: 1 }), [5, 47, { slash: 1 }]] });
for (const off of [30, 36, 42, 50]) add('giant', `cut-let-go-${off}`, { start: { pos: [-1.5, 12, 5], vel: [0, 7, -34] }, giants: [{ ...giant[0], still: true }], ticks: 110, keys: [[5, off, { slash: 1 }]] });
add('giant', 'it-dies-on-your-hook', { start: { pos: [0, 14, 5] }, giants: [{ ...giant[0], still: true }], ticks: 200, keys: [all({ left: 1, at: [0, 12, -30], reel: false }), one(60, { kill: 1 })] });
add('giant', 'on-a-walking-one', { start: { pos: [0, 14, 5] }, giants: [{ ...giant[0], alert: 0 }], ticks: 300, keys: [all({ left: 1, at: [0, 12, -30], reel: false }), [160, F, { reel: true }]] });
add('giant', 'grabbed-from-the-front', { start: { pos: [0, 10, -70], yaw: Math.PI, vel: [0, 6, 20] }, giants: [{ ...giant[0], alert: 100 }], ticks: 320, keys: [all({ look: [0, 0, 1] }), ...Array.from({ length: 60 }, (_, i) => one(60 + i * 4, { slashTap: 1 }))] });
add('giant', 'standing-in-front', { start: { pos: [0, 1.03, -36] }, giants: [{ ...giant[0], alert: 100 }], ticks: 500, keys: [all({ look: [0, 0.3, 1] }), ...Array.from({ length: 90 }, (_, i) => one(60 + i * 4, { slashTap: 1 }))] });
add('giant', 'standing-beside', { start: { pos: [2.5, 1.03, -31] }, giants: [{ ...giant[0], alert: 100 }], ticks: 500, keys: [all({ look: [-1, 0.3, 0] })] });
for (const [n, k] of Object.entries({ kick: ['kick', [1, 0, 1]], stomp: ['stomp', [0, 0, 0]] })) { add('giant', `${n}-on-the-ground`, { start: { pos: floor }, ticks: 220, keys: [all({ y: 1 }), one(30, { knock: k })] }); add('giant', `${n}-in-the-air`, { place: 'blocks', start: { pos: [0, 12, 10], vel: [0, 2, -10] }, ticks: 260, keys: [all({ y: 1, left: 1, look: [0, 0.3, -1] }), one(30, { knock: k })] }); add('giant', `${n}-twice`, { start: { pos: [0, 8, 0], vel: [0, 2, -10] }, ticks: 300, keys: [one(5, { knock: k }), [80, 85, { y: 1, jump: 1 }], one(200, { knock: k })] }); }
for (const vel of [[0, 0, -40], [12, -10, 5], [0, 0, 0]]) add('giant', `dodge-${vel.join('_')}`, { start: { pos: [0, 30, 0], vel }, ticks: 110, keys: [all({ y: 1 }), one(10, { dodge: 1 })] });
add('giant', 'dodge-on-a-hook', { place: 'blocks', start: { pos: [0, 18, 30], vel: [0, 0, -10] }, ticks: 110, keys: [all({ left: 1, look: [0, 0.3, -1] }), one(40, { dodge: 1 })] });
add('giant', 'dodge-into-a-wall', { place: 'blocks', start: { pos: [0, 18, 0], vel: [0, 0, -45] }, ticks: 110, keys: [one(6, { dodge: 1 })] });

// --- anything at all, in the real town, as fast as someone mashing keys
function wild(seed, { ticks = 400, giants = 0, busy = 1 } = {}) {
  const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)], keys = [], roll = (every, make) => { for (let i = 0; i < ticks;) { const n = 1 + Math.floor(r() * every); make(i, Math.min(ticks, i + n)); i += n; } };
  let yaw = r() * 6.28, pitch = 0.2; roll(40, (a, b) => { const dy = (r() - 0.5) * 0.08, du = (r() - 0.5) * 0.03; keys.push([a, b, { aim: [yaw, pitch, dy, du] }]); yaw += dy * (b - a); pitch = Math.max(-0.7, Math.min(0.9, pitch + du * (b - a))); if (Math.abs(pitch) > 0.6) pitch *= 0.4; });
  roll(60, (a, b) => { const [x, y] = r() < 0.25 ? [0, 0] : pick(Object.values(DIRS)); keys.push([a, b, { x, y }]); });
  roll(70, (a, b) => { if (r() < 0.6) keys.push([a, b, { left: 1 }]); }); roll(70, (a, b) => { if (r() < 0.6) keys.push([a, b, { right: 1 }]); });
  roll(80, (a, b) => { if (r() < 0.25) keys.push([a, b, { reel: false }]); }); roll(60 / busy, (a) => { if (r() < 0.6) keys.push(one(a, { jump: 1 })); });
  roll(90 / busy, (a) => { if (r() < 0.5) keys.push(...ask(pick([...K, 'up', 'down']), a)); }); roll(80, (a, b) => { if (r() < 0.5) keys.push([a, b, { slash: 1 }]); });
  const spot = [(r() - 0.5) * 200, 3 + r() * 40, (r() - 0.5) * 260], v = 40 * r();
  return { place: 'town', camera: true, start: { pos: spot, vel: [(r() - 0.5) * v, (r() - 0.5) * v, (r() - 0.5) * v], yaw: r() * 6.28 }, ticks, keys, giants: Array.from({ length: giants }, () => ({ x: spot[0] + (r() - 0.5) * 60, z: spot[2] + (r() - 0.5) * 60, yaw: r() * 6.28, alert: r() * 100 })) };
}
for (let i = 1; i <= 60; i++) add('wild', `alone-${i}`, wild(i));
for (let i = 1; i <= 40; i++) add('wild', `with-giants-${i}`, wild(1000 + i, { giants: 3 }));
for (let i = 1; i <= 20; i++) add('wild', `frantic-${i}`, wild(2000 + i, { giants: 1, busy: 4 }));
export { wild };
export const scenarios = list;
