// Draws value graphs of an animation and points out what isn't smooth.
//   node tools/motion-graph.mjs motion.json graph.svg
// motion.json is { dt, tracks: { name: [[x, y, z] or number, one per frame] }, marks: { label: frame } }. tools/film.cjs writes
// one next to the frames it films. For each track you get the values, the speed under them, and these faults:
//   steps  it holds still and then moves again, over and over: something runs on a slower clock than the picture
//   jumps  one frame moves several times further than the frames around it: a pose snapped
//   pulses the speed surges and sags at an even beat: the same slower clock, hidden under easing. The beat in frames tells you which clock
// Shaded gray is where it stands still for a while, which is only a fault if you didn't mean it. A hit or a snap is meant to be sudden, so
// look at each jump before you smooth it. This finds rough timing and says nothing about whether a pose looks right.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const list = (v) => (Array.isArray(v) ? v : [v]);
export function faults(values, { still = 0.12, jump = 3.5, small = 1e-3 } = {}) {
  const move = values.slice(1).map((v, i) => Math.hypot(...list(v).map((n, k) => n - list(values[i])[k]))), n = move.length, out = { steps: [], jumps: [], pulses: [], stalls: [], move };
  const top = [...move].sort((a, b) => a - b)[Math.floor(n * 0.98)] || 0, floor = Math.max(small, top * 0.02);
  for (let i = 1; i < n - 1; i++) {
    const near = move.slice(Math.max(0, i - 7), i + 8), most = Math.max(...near); if (most < floor) continue;
    const around = [...near].sort((a, b) => a - b), mid = around[Math.floor(around.length * 0.7)]; // what it usually does around here
    if (move[i] > jump * Math.max(mid, floor) && move[i] >= move[i - 1] && move[i] >= move[i + 1]) out.jumps.push(i + 1);
    if (move[i] < still * most && Math.max(...move.slice(Math.max(0, i - 7), i)) > most * 0.4 && Math.max(...move.slice(i + 1, i + 8)) > most * 0.4) out.steps.push(i + 1);
  }
  const peaks = []; for (let i = 1, low = move[0]; i < n - 1; i++) { low = Math.min(low, move[i]); if (move[i] > floor && move[i] > move[i - 1] && move[i] >= move[i + 1]) { const next = move.slice(i + 1, i + 9), dip = Math.min(...next); if (dip < move[i] * 0.8 && low < move[i] * 0.8) { peaks.push(i); low = move[i + 1]; } } }
  for (let i = 0; i < peaks.length; i++) { const run = [peaks[i]], gap = peaks[i + 1] - peaks[i]; while (gap > 1 && gap < 13 && Math.abs(peaks[i + 1] - peaks[i] - gap) <= 1) run.push(peaks[++i]); if (run.length >= 4) out.pulses.push([run[0] + 1, run.at(-1) + 1, (run.at(-1) - run[0]) / (run.length - 1)]); }
  for (let i = 0, from = -1; i <= n; i++) { const quiet = i < n && move[i] < top * 0.01; if (quiet && from < 0) from = i; if (!quiet && from >= 0) { if (from > 0 && i < n && i - from >= 5) out.stalls.push([from, i]); from = -1; } }
  return out;
}
export function graph({ dt = 1 / 60, tracks, marks = {} }) {
  const names = Object.keys(tracks), W = 1200, H = 150, L = 190, inks = ['#ff9d5c', '#7fd6ff', '#b9f28a'], n = Math.max(...names.map((k) => tracks[k].length)), X = (i) => L + (W - L - 20) * i / Math.max(1, n - 1); let out = '', y = 30; const report = {};
  const line = (vals, lo, hi, top, h, ink, w = 1.6) => `<polyline fill="none" stroke="${ink}" stroke-width="${w}" points="${vals.map((v, i) => `${X(i).toFixed(1)},${(top + h - (v - lo) / (hi - lo || 1) * h).toFixed(1)}`).join(' ')}"/>`;
  for (const k of names) {
    const v = tracks[k].map(list), f = faults(tracks[k]), all = v.flat(), lo = Math.min(...all), hi = Math.max(...all), fast = Math.max(...f.move, 1e-9); report[k] = { steps: f.steps.length, jumps: f.jumps, pulses: f.pulses, stalls: f.stalls };
    out += `<rect x="${L}" y="${y}" width="${W - L - 20}" height="${H - 14}" fill="#1b2233"/><text x="12" y="${y + 20}" fill="#fff" font-size="15">${k}</text><text x="12" y="${y + 40}" fill="#9fb0cc" font-size="12">${lo.toFixed(2)} to ${hi.toFixed(2)}</text><text x="12" y="${y + 110}" fill="#9fb0cc" font-size="12">speed, top ${(fast / dt).toFixed(1)}/s</text><text x="12" y="${y + 62}" fill="${f.steps.length + f.jumps.length + f.pulses.length ? '#ff7d8f' : '#8fe39a'}" font-size="12">${f.steps.length} steps, ${f.jumps.length} jumps${f.pulses.length ? `, a pulse every ${f.pulses[0][2].toFixed(1)}` : ', no pulse'}</text>`;
    for (const [a, b] of f.stalls) out += `<rect x="${X(a)}" y="${y}" width="${X(b) - X(a)}" height="${H - 14}" fill="#fff" opacity=".05"/>`; for (const [a, b] of f.pulses) out += `<rect x="${X(a)}" y="${y + 88}" width="${X(b) - X(a)}" height="${H - 102}" fill="#ff7d8f" opacity=".3"/>`; for (const i of f.jumps) out += `<line x1="${X(i)}" x2="${X(i)}" y1="${y}" y2="${y + H - 14}" stroke="#ff7d8f"/>`;
    v[0].forEach((_, c) => { out += line(v.map((p) => p[c]), lo, hi, y + 5, 80, inks[c % 3]); }); out += line(f.move, 0, fast, y + 92, 40, '#ffe27a', 1.2); y += H;
  }
  for (const [label, i] of Object.entries(marks)) out += `<line x1="${X(i)}" x2="${X(i)}" y1="24" y2="${y - 14}" stroke="#fff" stroke-dasharray="4 4" opacity=".6"/><text x="${X(i) + 4}" y="20" fill="#fff" font-size="12">${label}</text>`;
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y}" font-family="sans-serif"><rect width="100%" height="100%" fill="#10141f"/>${out}</svg>`, report };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const { svg, report } = graph(JSON.parse(readFileSync(process.argv[2]))); if (process.argv[3]) writeFileSync(process.argv[3], svg); for (const [k, r] of Object.entries(report)) console.log(k.padEnd(22), `steps ${r.steps}  jumps at ${r.jumps.join(' ') || 'none'}  pulses ${r.pulses.map(([a, b, g]) => `${a}-${b} every ${g.toFixed(1)}`).join(', ') || 'none'}`); }
