// The rules' tests don't load the screens, so check that every file at least parses.
import test from 'node:test';
import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const root = new URL('..', import.meta.url);
for (const dir of ['src/', 'src/art/', 'ui/']) for (const f of readdirSync(new URL(dir, root)).filter((n) => n.endsWith('.js'))) test(`${dir}${f} parses`, () => {
  const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(new URL(dir + f, root)) }); assert.equal(r.status, 0, String(r.stderr));
});
