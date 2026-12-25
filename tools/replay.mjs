// Replays a pasted run ("Copy State and Moves" on the pause screen with ?dev): node tools/replay.mjs run.json
import { readFileSync } from 'node:fs';
import { buildCity } from '../src/city.js';
import { Game } from '../src/game.js';
import { SCENES } from '../src/scenes.js';
import { unpack } from '../src/record.js';
export function replay(run, onEvent = () => {}) {
  const g = new Game(buildCity(), { seed: run.seed }), s = SCENES.find((x) => x.id === run.scene); if (s) { s.set(g); g.events.length = 0; }
  for (const a of run.steps) { g.tick(unpack(a)); for (const e of g.events) onEvent(g, e); g.events.length = 0; } return g;
}
if (process.argv[2]) {
  const run = JSON.parse(readFileSync(process.argv[2], 'utf8')), g = replay(run, (x, e) => { if (e.type !== 'step') console.log(x.time.toFixed(2), e.type, e.why || e.label || e.how || e.kind || '', 'at', x.player.pos.toArray().map((n) => n.toFixed(1)).join(', ')); });
  console.log('Ends at', g.time.toFixed(2), 'at', g.player.pos.toArray().map((n) => n.toFixed(2)).join(', '), '. Recorded end:', JSON.stringify(run.end));
}
