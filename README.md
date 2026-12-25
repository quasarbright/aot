# Titan Slayer

A browser game about swinging through a walled town on two hooks and cutting down titans. Its movement is
modeled on Roark's Attack on Titan Fan Game.

To play it, serve this folder and open it in a browser on a computer with a keyboard and mouse:

    python3 -m http.server 8941

Then go to http://localhost:8941. There's nothing to install or build.

`tools/one-file.mjs` packs the game into one HTML file that opens with a double-click.

`npm test` checks the rules. The numbers behind the movement are in `src/config.js`, and
`docs/reference.md` compares them with the reference. `?dev` on the address exposes the running game
as `aot` in the console, and `lab.html` stages scenes for screenshots.

Three.js is included under its MIT license in `vendor/`.
