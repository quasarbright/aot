import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { city } from './help.js';
import { SCENES } from '../src/scenes.js';
import { GROUPS, ABOUT, listed } from '../src/moves.js';
import { Stage } from '../src/stage.js';
const src = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const scenes = listed(SCENES).flatMap((g) => g.scenes), played = scenes.filter((s) => !s.play), runs = new Map(played.map((s) => [s, Stage.log(city, s)]));
const seen = (pick) => new Set(played.flatMap((s) => [...pick(runs.get(s))]));

test('Every gym scene has its own id and says how to show it', () => {
  assert.equal(new Set(SCENES.map((s) => s.id)).size, SCENES.length, 'two scenes share an id');
  for (const s of scenes) { assert.ok(GROUPS.includes(s.group), s.id); assert.ok(s.name && s.time > 0 && s.cam.length === 3, s.id); }
  for (const id of Object.keys(ABOUT)) assert.ok(SCENES.some((s) => s.id === id), `ABOUT has ${id}, which isn't a scene`);
});
test('Every gym scene shows what it promises before it starts over', () => {
  for (const s of played) { const r = runs.get(s); for (const m of s.shows || []) assert.ok(r.moves.has(m), `${s.id} never shows ${m}`); for (const m of s.states || []) assert.ok(r.states.has(m), `${s.id} never reaches ${m}`); for (const m of s.events || []) assert.ok(r.log.some((e) => e.type === m), `${s.id} never has ${m}`); }
});
test('Every move the hero has is in the gym', () => {
  const have = seen((r) => r.moves);
  for (const m of ['stand', 'run', 'jump-stand', 'jump-run', 'rise', 'fall', 'land-soft', 'land-hard', 'land-fall', 'land-rise', 'slide-front', 'slide-back', 'slide-left', 'slide-right', 'left-hook', 'right-hook', 'both-hooks', 'burst-w', 'burst-a', 'burst-s', 'burst-d', 'burst-up', 'burst-down', 'spin', 'wall-left', 'wall-right', 'climb', 'kick-off', 'flip', 'thump', 'perch', 'ready-left', 'ready-right', 'cut-left', 'cut-right', 'grabbed', 'stunned', 'dead']) assert.ok(have.has(m), `no scene shows ${m}`);
});
test('Every attack a giant has is in the gym', () => {
  const kinds = new Set([...src('titan.js').matchAll(/kind(?::| ===) '(\w+)'/g)].map((m) => m[1])), have = seen((r) => r.log.filter((e) => e.type === 'attack').map((e) => e.kind)); assert.ok(kinds.size >= 6, [...kinds].join());
  for (const k of kinds) assert.ok(have.has(k), `no scene shows a ${k}`);
});
test('Everything that happens on screen is in the gym', () => {
  const all = new Set([...(src('render.js') + src('hud.js')).matchAll(/e\.type === '(\w+)'/g)].map((m) => m[1])), have = seen((r) => r.log.map((e) => e.type)); assert.ok(all.size >= 15, [...all].join());
  for (const e of all) assert.ok(have.has(e), `no scene has ${e}`);
});
