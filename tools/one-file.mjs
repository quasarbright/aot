// Packs the whole game into one HTML file that opens with a double-click.
// Usage: npx esbuild src/main.js --bundle --minify --format=esm --outfile=/tmp/game.js && node tools/one-file.mjs /tmp/game.js titan-slayer.html
import { readFileSync, writeFileSync } from 'node:fs';
const [, , bundle, out] = process.argv, root = new URL('../', import.meta.url), css = readFileSync(new URL('style.css', root), 'utf8'), js = readFileSync(bundle, 'utf8').replaceAll('</script', '<\\/script');
let html = readFileSync(new URL('index.html', root), 'utf8');
html = html.replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}</style>`).replace('<script type="module" src="src/main.js"></script>', () => `<script type="module">${js}</script>`);
writeFileSync(out, html);
