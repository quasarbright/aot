// Plays every scenario through two versions of the game and says where they part.
//   node tools/match/compare.mjs <old checkout> <new checkout> [name filter] [--first] [--json file]
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { play } from './play.mjs';
import { scenarios } from './scenarios.mjs';

const EXACT = 1e-6;
// The first difference between two values, as [path, old, new, how far apart].
export function differ(a, b, path = '') {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) > EXACT ? [path, a, b, Math.abs(a - b)] : null;
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) { for (let i = 0; i < a.length; i++) { const d = differ(a[i], b[i], `${path}[${i}]`); if (d) return d; } return null; }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = differ(a[k], b[k], path ? `${path}.${k}` : k); if (d) return d; } return null; }
  return a === b ? null : [path, a, b, null];
}
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export function judge(old, now) {
  const out = { first: null, off: 0, speed: 0, cm: null, events: true };
  for (let i = 0; i < old.length; i++) {
    const a = old[i], b = now[i]; if (!out.first) { // every field that differs on the first step where any does
      const list = Object.keys(a).map((k) => differ(a[k], b[k], k)).filter(Boolean); if (list.length) out.first = { step: i, list };
    }
    const d = gap(a.pos, b.pos); out.off = Math.max(out.off, d); out.speed = Math.max(out.speed, gap(a.vel, b.vel)); if (out.cm === null && d > 0.01) out.cm = i;
    if (a.events.map((e) => e.type).join() !== b.events.map((e) => e.type).join()) out.events = false;
  }
  return out;
}
export async function compare(oldRoot, newRoot, list) {
  const out = []; for (const s of list) { const a = await play(oldRoot, s); let b; try { b = await play(newRoot, s); } catch (e) { out.push({ name: s.name, group: s.group, error: e.stack.split('\n').slice(0, 4).join('\n') }); continue; } out.push({ name: s.name, group: s.group, steps: a.length, ...judge(a, b) }); }
  return out;
}
// The same, spread over the machine's cores.
export async function compareAll(oldRoot, newRoot, list, cores = availableParallelism()) {
  if (list.length < 8 || cores < 2) return compare(oldRoot, newRoot, list);
  const parts = Array.from({ length: cores }, (_, k) => list.map((s, i) => [i, s]).filter(([i]) => i % cores === k)), out = [];
  await Promise.all(parts.map((part) => new Promise((done, fail) => { const w = new Worker(new URL(import.meta.url), { workerData: { oldRoot, newRoot, list: part.map(([, s]) => s) } }); w.on('message', (res) => { res.forEach((r, j) => (out[part[j][0]] = r)); done(); }); w.on('error', fail); })));
  return out;
}
export function report(results, first = false) {
  const lines = [], groups = new Map(); for (const r of results) (groups.get(r.group) || groups.set(r.group, []).get(r.group)).push(r);
  const f = (x) => (typeof x === 'number' ? +x.toPrecision(9) : JSON.stringify(x));
  for (const [g, rs] of groups) lines.push(`${g ?? 'custom'}: ${rs.filter((r) => !r.error && !r.first).length} of ${rs.length} the same at every step, ${rs.filter((r) => !r.error && r.cm === null && r.events).length} within 1 cm with the same events, ${rs.filter((r) => r.error).length} crashed, worst ${Math.max(0, ...rs.map((r) => r.off || 0)).toFixed(3)} m`);
  if (first) for (const r of results) if (r.error) lines.push(`\n${r.name}: CRASHED ${r.error}`); else if (r.first) lines.push(`\n${r.name}: parts at step ${r.first.step}, at most ${r.off.toFixed(3)} m and ${r.speed.toFixed(3)} m/s apart${r.cm === null ? '' : `, over 1 cm from step ${r.cm}`}\n${r.first.list.slice(0, 8).map(([p, a, b]) => `    ${p}: ${f(a)} wanted, ${f(b)} got`).join('\n')}`);
  return lines.join('\n');
}
if (!isMainThread && workerData?.oldRoot) parentPort.postMessage(await compare(workerData.oldRoot, workerData.newRoot, workerData.list));
else if (isMainThread && process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), flag = (n) => args.includes(n), [a, b, want = ''] = args.filter((x, i) => !x.startsWith('--') && args[i - 1] !== '--json');
  const list = scenarios.filter((s) => s.name.includes(want)), res = await compareAll(a, b, list); console.log(report(res, flag('--first')));
  if (flag('--json')) writeFileSync(args[args.indexOf('--json') + 1], JSON.stringify(res));
  process.exitCode = res.some((r) => r.error || r.first) ? 1 : 0;
}
