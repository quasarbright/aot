import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const root = new URL('..', import.meta.url).pathname, js = (dir) => readdirSync(root + dir).filter((f) => f.endsWith('.js')).map((f) => root + dir + f);
// The page's own files (hud.js, main.js) are never loaded by the other tests, so a typo there would only show up live.
test('Every script the page loads parses', async () => { for (const f of ['src/', 'src/art/', 'ui/'].flatMap(js)) { const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' }); assert.equal(r.status, 0, f + '\n' + r.stderr); } });
