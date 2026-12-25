// Ties it together: menus, the clock, and handing what happened to the picture, sound and HUD.
import { V, lerp } from './math.js';
import { TICK } from './config.js';
import { buildCity } from './city.js';
import { Game } from './game.js';
import { View } from './render.js';
import { ChaseCamera } from './camera.js';
import { Input, CONTROLS } from './input.js';
import { Sound } from './sound.js';
import { Hud, clock } from './hud.js';
import { Recorder } from './record.js';
import { SCENES } from './scenes.js';

const $ = (id) => document.getElementById(id), canvas = $('view'), params = new URLSearchParams(location.search), scene = SCENES.find((s) => s.id === params.get('scene')), dev = params.has('dev') || !!scene;
const store = { get(k, d) { try { const v = localStorage.getItem('aot.' + k); return v === null ? d : +v; } catch { return d; } }, set(k, v) { if (scene) return; try { localStorage.setItem('aot.' + k, v); } catch { /* private mode */ } } };
for (const list of document.querySelectorAll('.keys')) for (const c of CONTROLS) { const d = document.createElement('div'), k = document.createElement('dt'), t = document.createElement('dd'); c.keys.forEach((n, i) => { if (i) k.append(' '); const b = document.createElement('kbd'); b.textContent = n; k.append(b); }); t.textContent = c.does; d.append(k, t); list.append(d); }

let screen = 'loading', left = 0, last = 0, ratio = Math.min(devicePixelRatio || 1, 2), slow = 0;
let city, game, view, chase, input, sound, hud, tape;
const show = (name) => { screen = name; document.body.dataset.screen = name; if (input) input.active = name === 'play'; const go = document.querySelector(`.for-${name} .go`); if (go) go.focus({ preventScroll: true }); };
const fail = (msg) => { $('failText').textContent = msg; show('fail'); };

function boot() {
  const touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; if (touch) return fail('This game needs a keyboard and mouse.');
  city = buildCity(); game = new Game(city);
  try { view = new View(canvas, city); } catch (e) { console.error(e); return fail('This browser can’t draw 3D graphics (WebGL). Try another browser, or turn on hardware acceleration.'); }
  chase = new ChaseCamera(city.world); input = new Input(canvas); sound = new Sound(store.get('volume', 70) / 100); hud = new Hud(!scene); input.drag = params.has('drag');
  for (const [id, key, d, fn] of [['sens', 'sens', 20, () => {}], ['volume', 'volume', 70, (v) => sound.setVolume(v / 100)]]) { const e = $(id), out = $(id + 'Out'); e.value = store.get(key, d); out.textContent = e.value; e.oninput = () => { out.textContent = e.value; store.set(key, e.value); fn(+e.value); }; }
  addEventListener('resize', resize); resize(); toMenu();
  $('play').onclick = $('again').onclick = $('restart').onclick = () => begin(); $('resume').onclick = () => capture(() => show('play')); $('menu1').onclick = $('menu2').onclick = toMenu;
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && screen === 'play' && !input.drag) pause(); });
  addEventListener('blur', () => { if (screen === 'play') pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') pause(); });
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && screen === 'play' && !document.pointerLockElement) pause(); });
  addEventListener('keydown', (e) => { if (e.code === 'Tab') document.body.classList.add('keyboard'); }); addEventListener('mousedown', () => document.body.classList.remove('keyboard'));
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('The 3D view stopped working. Reload the page to go on.'); });
  if (dev) { $('devRow').hidden = false; $('copyRun').onclick = () => navigator.clipboard.writeText(tape ? tape.text(game) : '').then(() => { $('copyRun').textContent = 'Copied'; setTimeout(() => { $('copyRun').textContent = 'Copy State and Moves'; }, 1500); }); }
  if (dev) window.aot = { get game() { return game; }, view, chase, input, hud, step: frame, city };
  requestAnimationFrame(loop);
}
function resize() { view.resize(innerWidth, innerHeight, ratio); if (screen === 'pause') view.render(); }

function toMenu() {
  if (document.pointerLockElement) document.exitPointerLock(); game.reset(); view.reset(); hud.reset(); sound.hush();
  // A couple of titans to look at while you read.
  game.addTitan(V(3, 0, 70), 0.4); game.addTitan(V(-58, 0, 60), 2); show('menu');
}
// The browser can refuse the mouse for a second after Esc, so keep asking for a moment.
function capture(then) {
  sound.start(); input.clear(); if (input.drag) return then();
  let tries = 0; const ask = () => { let r; try { r = canvas.requestPointerLock({ unadjustedMovement: true }); } catch { r = null; } Promise.resolve(r).then(() => new Promise((ok, no) => setTimeout(() => (document.pointerLockElement ? ok() : no()), 60))).then(then).catch(() => { if (document.pointerLockElement) return then(); if (++tries < 7) setTimeout(() => { let q; try { q = canvas.requestPointerLock(); } catch { q = null; } Promise.resolve(q).then(() => setTimeout(() => (document.pointerLockElement ? then() : tries < 7 ? ask() : give()), 60)).catch(() => (tries < 7 ? setTimeout(ask, 200) : give())); }, 120); else give(); }); };
  const give = () => { input.drag = true; then(); hud.note('Your browser won’t hold the mouse, so turning stops at the window’s edge'); }; ask();
}
function begin() { capture(() => { game = new Game(city); view.reset(); hud.reset(); chase.reset(game.player.pos, 0, -0.16); left = 0; tape = dev ? new Recorder(game.seed, scene && scene.id) : null; if (scene) { scene.set(game, chase); game.events.length = 0; } show('play'); }); }
function pause() { if (screen !== 'play') return; input.clear(); game.player.primed = false; sound.pause(); if (document.pointerLockElement) document.exitPointerLock(); show(game.over ? 'over' : 'pause'); if (game.over) finish(); }
function finish() {
  input.clear(); sound.hush(); $('overTitle').textContent = { eaten: 'A Titan Ate You', stomped: 'A Titan Stepped on You' }[game.over.how];
  for (const [id, v] of [['endScore', game.score.toLocaleString('en-US')], ['endKills', game.kills], ['endStreak', game.bestStreak], ['endTime', clock(game.over.time)]]) $(id).textContent = v;
  const best = store.get('best', 0); $('endBest').textContent = Math.max(best, game.score).toLocaleString('en-US'); $('newBest').hidden = !(game.score > best && game.score > 0); if (game.score > best) store.set('best', game.score); show('over'); if (document.pointerLockElement) document.exitPointerLock();
}

const quiet = { x: 0, y: 0, reel: false, reelPressed: false, hooks: [false, false], split: false, vertical: 0, taps: [], slash: false };
function frame(dt) {
  const p = game.player;
  if (screen === 'play') { const s = +$('sens').value, k = s * 0.005 * Math.PI / 180, [x, y] = input.turn(); chase.turn(x * k, y * k); }
  if (screen === 'play' || screen === 'over') {
    left += dt;
    while (left >= TICK) { left -= TICK; let i = screen === 'play' ? input.read(chase.look, chase.eye || p.pos.clone()) : quiet; if (tape && screen === 'play') i = tape.keep(i); game.tick(i); for (const e of game.events) { view.react(e, game); sound.play(e, p); hud.react(e, game); if (e.type === 'step') { const d = e.titan.pos.distanceTo(p.pos); if (p.grounded && d < 70) chase.jolt((1 - d / 70) * (e.heavy ? 1.6 : 0.8)); } else if (e.type === 'grabbed') chase.jolt(1.2); else if (e.type === 'kill') chase.jolt(0.35); } game.events.length = 0; }
    const a = left / TICK; chase.update(p, p.prevPos.clone().lerp(p.pos, a), dt); view.update(game, chase, a, dt); hud.update(game, view, dt); sound.update(p, !!game.over);
    if (game.over && screen === 'play' && game.time - game.over.time > 1.5) finish();
  } else if (screen === 'menu') { // the town from the top of the wall
    left += dt; while (left >= TICK) { left -= TICK; for (const t of game.titans) { t.tick(null, game.titans); t.events.length = 0; } }
    const t = performance.now() / 1000; chase.yaw = 0.18 + Math.sin(t * 0.05) * 0.16; chase.pitch = -0.27; chase.position.set(-26, 52.4, 206.5); chase.fov = 58; view.update(game, chase, left / TICK, dt); view.player.setVisible(false);
  }
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000 || 0, dt = Math.min(0.1, raw); last = now; if (document.hidden) return;
  if (screen !== 'pause' && screen !== 'fail') { frame(dt); view.render(); }
  // Draw fewer pixels on a machine that can't keep up, and give them back when it can.
  if (screen === 'play' && raw < 0.5 && !dev) { slow = lerp(slow, raw > 1 / 48 ? 1 : 0, 0.02); if (slow > 0.6 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.8); slow = 0; resize(); } }
}
requestAnimationFrame(() => setTimeout(boot, 30));
