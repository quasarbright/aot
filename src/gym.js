// The gym page: plays any staged scene through the real rules and the real drawing, from any side and at any speed.
// main.js runs a whole game; this runs one scene over and over. `happened` and `draw` do what main.js does with each step.
import { V, clamp, dir, flat, lerp } from './math.js';
import { RANK, TICK } from './config.js';
import { buildCity } from './city.js';
import { View } from './render.js';
import { Clock } from './clock.js';
import { Sound, quietFall } from './sound.js';
import { Stage } from './stage.js';
import { SCENES } from './scenes.js';
import { listed } from './moves.js';
import { keyName } from './keys.js';

const $ = (id) => document.getElementById(id), make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const ICONS = { prev: 'M19 5v14L9 12zM5 5v14', next: 'M5 5v14l10-7zM19 5v14', back: 'M15 6l-6 6 6 6', on: 'M9 6l6 6-6 6', play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', again: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5', slower: 'M5 12h14', faster: 'M5 12h14M12 5v14', loud: 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14', quiet: 'M11 5L6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6', close: 'M6 6l12 12M18 6L6 18', list: 'M4 6h16M4 12h16M4 18h16', out: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6' };
const icon = (name, solid = false) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', solid ? 'i solid' : 'i'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[name]); s.append(p); return s; };
const button = (label, tip, onclick, ...kids) => { const b = make('button', { type: 'button', onclick }, ...kids); b.setAttribute('aria-label', label); if (tip) b.dataset.tooltip = tip; return b; };
const touch = matchMedia('(hover: none)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// --- the camera you hold -------------------------------------------------------------------------
const ANGLES = { Front: [0, 0.08], Behind: [Math.PI, 0.12], Left: [-Math.PI / 2, 0.05], Right: [Math.PI / 2, 0.05], Above: [Math.PI, 1.35] };
const ROOM = { hero: 4, giant: 12 }; // how far around the subject nothing in between is cut away
class Orbit {
  constructor() { this.focus = V(0, 8, 85); this.face = 0; this.turn = 0; this.tilt = 0.1; this.far = 20; this.room = 12; this.lift = 0; this.free = true; this.position = V(); }
  get yaw() { return this.face + this.turn + Math.PI; } // it looks back at what it's in front of
  get look() { const c = Math.cos(this.tilt); return V(-Math.sin(this.yaw) * c, -Math.sin(this.tilt), -Math.cos(this.yaw) * c); }
  place() { this.position.copy(this.focus).addScaledVector(this.look, -this.far); this.position.y = Math.max(0.7, this.position.y); }
  apply(cam) {
    cam.position.copy(this.position); cam.rotation.set(-this.tilt, this.yaw, 0, 'YXZ'); cam.fov = 50;
    // Whatever stands between you and the subject isn't drawn, as long as that leaves the ground whole down to the bottom of the picture.
    const half = Math.atan(Math.tan(25 * Math.PI / 180) * (1 + 2 * this.lift / innerHeight)), down = this.tilt + half, ground = down > 0.02 ? Math.max(0.2, this.position.y - 0.7) / Math.sin(down) * Math.cos(half) * 0.95 : Infinity;
    cam.near = clamp(Math.min(this.far - this.room, ground), 0.2, 200); cam.updateProjectionMatrix();
  }
}

// --- the page --------------------------------------------------------------------------------------
const groups = listed(SCENES), scenes = groups.flatMap((g) => g.scenes).filter((s) => !s.play);
const SPEEDS = [0.0625, 0.125, 0.25, 0.5, 1, 2], NAMES = { 0.0625: '1/16×', 0.125: '1/8×', 0.25: '1/4×', 0.5: '1/2×', 1: '1×', 2: '2×' };
const MARKS = { jump: 'Jump', land: 'Lands', slide: 'Slides', fire: 'Fires', attach: 'Bites', release: 'Lets go', burst: 'Burst', noburst: 'No gas', wallrun: 'On the wall', walljump: 'Jumps off', slash: 'Cuts', kill: 'Kill', eyes: 'Eyes cut', knee: 'Leg cut', evade: 'Hand cut', sever: 'Hand chopped off', grabbed: 'Grabbed', escape: 'Breaks free', tug: 'Tugs', dead: 'Dead', stun: 'Stunned', bump: 'Hits the body', spawn: 'Arrives', attack: 'Attacks', miss: 'Misses' };
let city, view, hud, stage, scene, sound = null, info = null, playing = true, speed = 1, clockTime = 0, angle = 'Default', chosen = null, side = 0, follow = null, dirty = true, last = 0, wantTick = null, ratio = Math.min(devicePixelRatio || 1, 2), slow = 0;
const clock = new Clock(), orbit = new Orbit(), started = new WeakMap(), ui = {};

// A side you picked stays picked from scene to scene. Otherwise each scene opens on its own best angle.
function open(s) {
  scene = s; info = Stage.log(city, s); stage = new Stage(city, s); angle = chosen || (s.view === 'game' ? 'Game' : 'Default'); follow = null;
  history.replaceState(null, '', '#' + s.id); $('title').textContent = s.name; $('open').firstChild.textContent = s.name;
  for (const [x, b] of ui.items) { const on = x === s; b.toggleAttribute('aria-current', on); if (on) { b.setAttribute('aria-current', 'true'); const d = b.closest('details'); if (!d.open) d.open = true; b.scrollIntoView({ block: 'nearest' }); } }
  $('seek').max = lastTick(); drawMarks(); restart(); aim(); if (playing) refresh(); else pause(false);
}
function restart() { stage.reset(); view.reset(); hud.reset(); clock.reset(); clockTime = 0; if (sound) sound.hush(); for (const a of animations()) a.cancel(); dirty = true; }
// The main moments, written over the line where they happen, as many as fit.
function drawMarks() {
  const box = $('marks'), wide = box.clientWidth, n = scene.time * 50; box.textContent = ''; let end = -99, was = {};
  const rank = (e) => (['kill', 'eyes', 'knee', 'evade', 'sever', 'grabbed', 'escape', 'dead', 'stun'].includes(e.type) ? 0 : ['fire', 'release', 'attack', 'bump'].includes(e.type) ? 2 : 1), all = info.log.filter((e) => MARKS[e.type] && !(e.type === 'land' && e.tick < 5) && (e.tick - (was[e.type] ?? -99) > 6 && (was[e.type] = e.tick, true)));
  const placed = []; for (const e of all.sort((a, b) => rank(a) - rank(b) || a.tick - b.tick)) { const x = e.tick / n * wide, t = make('span', { textContent: MARKS[e.type] }); box.append(t); const half = t.offsetWidth / 2, at = clamp(x, half - 8, wide - half + 8); if (placed.some((p) => Math.abs(p.at - at) < p.half + half + 8)) { t.remove(); continue; } placed.push({ at, half }); t.style.left = at + 'px'; const i = make('i'); i.style.left = x + 'px'; box.append(i); }
}

// --- the picture -------------------------------------------------------------------------------------
const inGame = () => angle === 'Game';
const giants = () => info.stage.game.titans.length || info.states.size, target = () => follow || (scene.on === 'hero' ? 'hero' : scene.on);
// Turns the camera to the picked side, or to the scene's own angle.
const heading = (p) => (p.speedXZ > 3 ? Math.atan2(-p.vel.x, -p.vel.z) : stage.chase.aimYaw); // the way the hero sets off, or looks
function aim() {
  const on = target(), first = stage.game.titans[0] || info.stage.game.titans[0], p = stage.game.player, small = on === 'hero' || on === 'hook', own = !follow || on === scene.on;
  orbit.face = on === 'lineup' ? 0 : small || !first ? heading(p) : stage.game.titans[0] ? first.yaw : 0;
  const [turn, tilt, far] = scene.cam, preset = ANGLES[angle]; [orbit.turn, orbit.tilt] = preset || (own ? [turn, tilt] : [0.7, 0.1]);
  orbit.far = own ? far : small ? 7 : 24; if (innerWidth < innerHeight) orbit.far *= on === 'lineup' ? 1.9 : small ? 1.15 : 1.35; orbit.room = small ? (giants() && on === 'hero' ? ROOM.giant : ROOM.hero) : on === 'lineup' ? 16 : ROOM.giant; orbit.jump = true; centerPicture(); dirty = true;
}
function focusOn(dt) {
  const g = stage.game, p = g.player, on = target(), t = g.titans[0]; let at;
  if (on === 'hero' || !t && on !== 'hook' && on !== 'lineup') at = !t && on !== 'hero' ? V(0, 8, 85) : p.prevPos.clone().lerp(p.pos, playing ? clock.part : 1);
  else if (on === 'hook') { const e = info.log.find((x) => x.type === 'attach'); at = e ? e.point : p.pos; } else if (on === 'lineup') at = V(0, 8.6, 4); else if (on === 'giant') at = t.pos.clone().setY(8.4 - 4 * (t.pose.fall || 0)).addScaledVector(t.forward, 6 * (t.pose.fall || 0)); else at = t.point(on) || t.pos.clone().setY(8);
  if (orbit.jump || on === 'hero') orbit.focus.copy(at); else orbit.focus.lerp(at, 1 - Math.exp(-7 * dt)); orbit.jump = false; orbit.place();
}
// The words and frost run on the page's own animations. They follow the scene's clock, so they pause, slow and wind back with it.
// Plain fades (transitions) are left alone: they only follow what's showing.
const animations = () => [...$('hud').getAnimations({ subtree: true }), ...$('view').getAnimations()].filter((x) => !(window.CSSTransition && x instanceof CSSTransition));
function windAnimations() { for (const a of animations()) { if (!started.has(a)) { started.set(a, clockTime); a.pause(); } const at = Math.max(0, clockTime - started.get(a)) * 1000, end = a.effect.getComputedTiming().endTime; if (at >= end) a.finish(); else a.currentTime = at; } }
function happened(e, quiet) {
  const g = stage.game, p = g.player, chase = stage.chase; view.react(e, g); hud.react(e, g); if (sound && !quiet) sound.play(e, p);
  const size = e.type === 'kill' ? e.rank : ['eyes', 'knee', 'evade', 'sever'].includes(e.type) ? 'cut' : null;
  if (size && !calm) { if (!quiet) clock.hold(RANK.hold[size] * Math.min(1, speed)); /* no longer to the eye in slow motion, where it would look stuck */ chase.punch({ melted: 2, iced: 4, shattered: 7, cut: 1.5 }[size]); }
  if (e.type === 'burst') chase.burst(e.dir); else if (e.type === 'sever') chase.jolt(1);
  if (e.type === 'walljump' && !calm) chase.punch(e.kind === 'flip' ? 5 : 3);
  if (e.type === 'step') { const d = e.titan.pos.distanceTo(p.pos); if (p.grounded && d < 70 && !quietFall(e)) chase.jolt((1 - d / 70) * (e.heavy ? 1.6 : 0.8)); } else if (e.type === 'grabbed' || e.type === 'stun') chase.jolt(1.4); else if (e.type === 'tug') chase.jolt(0.35);
}
function step(quiet = false) { for (const e of stage.tick()) happened(e, quiet); }
const lastTick = () => Math.round(scene.time * 50);
// Shows one moment. `dt` is how much of the scene's own time has passed since the picture before.
function draw(dt, real) {
  const g = stage.game, p = g.player, chase = stage.chase, a = playing ? clock.part : 1, game = inGame(), cam = view.camera; document.body.classList.toggle('ingame', game); document.body.classList.toggle('over', !!g.over); document.body.dataset.screen = game ? 'play' : 'gym';
  chase.draw(p, p.prevPos.clone().lerp(p.pos, a), a, dt); if (!game) focusOn(real); else if (cam.near !== 0.2) { cam.near = 0.2; cam.updateProjectionMatrix(); }
  view.update(g, game ? chase : orbit, a, dt); hud.update(g, view, dt); windAnimations(); if (sound) { if (playing) sound.update(p, !!g.over); else sound.hush(); } view.render(); $('seek').value = stage.ticks; $('seek').style.setProperty('--p', stage.ticks / lastTick() * 100 + '%');
}
// The subject sits in the middle of the room the list leaves. The game's camera keeps the middle of the window, where its crosshair is.
function centerPicture() { const cam = view.camera, w = innerWidth, h = innerHeight, game = scene && inGame(), over = game ? 0 : -side / 2, up = orbit.lift = game ? 0 : w > 899 ? 45 : 30; if (over || up) cam.setViewOffset(w, h, over, up, w, h); else cam.clearViewOffset(); }
// Goes to a moment. Going back means playing it again from the start, without the sound.
function seek(tick) {
  tick = clamp(tick, 0, lastTick()); if (tick < stage.ticks) restart(); clock.reset(); const from = stage.ticks;
  while (stage.ticks < tick) { clockTime = (stage.ticks + 1) * TICK; step(true); if ((stage.ticks - from) % 3 === 0 && stage.ticks < tick) { focusOn(0.06); stage.chase.draw(stage.game.player, stage.game.player.pos, 1, 0.06); view.update(stage.game, inGame() ? stage.chase : orbit, 1, 0.06); windAnimations(); } }
  clockTime = stage.ticks * TICK; dirty = true;
}
function loop(now) {
  requestAnimationFrame(loop); const raw = Math.min(0.1, (now - last) / 1000 || 0); last = now; if (document.hidden) return;
  if (wantTick !== null) { const to = wantTick; wantTick = null; seek(to); }
  if (playing) {
    const dt = raw * speed; clockTime += dt; clock.advance(dt, now / 1000, () => { if (stage.ticks < lastTick()) step(); });
    if (stage.ticks >= lastTick()) { restart(); orbit.jump = true; }
    draw(dt, raw);
    if (raw < 0.09 && raw > 0) { slow = lerp(slow, raw > 1 / 40 ? 1 : 0, 0.02); if (slow > 0.7 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.8); slow = 0; resize(); } } // fewer pixels on a machine that can't keep up
  } else if (dirty) draw(0, 1);
  dirty = false;
}
function resize() { view.resize(innerWidth, innerHeight, ratio); side = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--side')) || 0; centerPicture(); dirty = true; if (scene) drawMarks(); }

// --- the controls ----------------------------------------------------------------------------------------
const pause = (on = playing) => { playing = !on; if (sound) { if (playing) sound.start(); else sound.pause(); } refresh(); };
const nudge = (by) => { if (playing) pause(true); wantTick = (wantTick ?? stage.ticks) + by; };
const go = (by) => open(scenes[(scenes.indexOf(scene) + by + scenes.length) % scenes.length]);
const faster = (by) => { speed = SPEEDS[clamp(SPEEDS.indexOf(speed) + by, 0, SPEEDS.length - 1)]; refresh(); };
const pick = (name) => { angle = name; chosen = name === 'Default' ? null : name; aim(); centerPicture(); refresh(); };
function setSound() { if (!sound) { sound = new Sound(0.7); sound.start(); if (!playing) sound.pause(); } else { sound.hush(); sound.pause(); sound = null; } refresh(); }
function refresh() {
  for (const [name, b] of Object.entries(ui.angles)) b.setAttribute('aria-pressed', String(name === angle));
  ui.play.replaceChildren(icon(playing ? 'pause' : 'play', !playing)); ui.play.setAttribute('aria-label', playing ? 'Pause' : 'Play'); ui.play.dataset.tooltip = playing ? 'Pause (Space)' : 'Play (Space)';
  $('speed').textContent = NAMES[speed]; ui.slower.disabled = speed === SPEEDS[0]; ui.faster.disabled = speed === SPEEDS[SPEEDS.length - 1];
  ui.sound.replaceChildren(icon(sound ? 'loud' : 'quiet')); ui.sound.setAttribute('aria-pressed', String(!!sound)); ui.sound.dataset.tooltip = sound ? 'Turn sound off (M)' : 'Turn sound on (M)'; ui.sound.setAttribute('aria-label', 'Sound');
  const both = giants() && scene.on !== 'lineup' && scene.on !== 'hook'; ui.who.hidden = !both || inGame(); const hero = target() === 'hero'; ui.hero.setAttribute('aria-pressed', String(hero)); ui.giant.setAttribute('aria-pressed', String(!hero));
  ui.own.hidden = !!scene.act; ui.own.href = `index.html?scene=${scene.id}`;
}
function controls() {
  const bar = (...kids) => make('div', { className: 'bar' }, ...kids), views = bar(); views.id = 'views'; ui.angles = {};
  for (const [name, tip] of [['Default', 'This scene’s own angle (0)'], ['Game', 'What you see while playing (G)'], ['Front', 'From the front (1)'], ['Behind', 'From behind (2)'], ['Left', 'From its left (3)'], ['Right', 'From its right (4)'], ['Above', 'From above (5)']]) views.append(ui.angles[name] = button(name, tip, () => pick(name), name));
  ui.hero = button('Follow the hero', 'Keep the hero in the middle', () => { follow = 'hero'; aim(); refresh(); }, 'Hero'); ui.giant = button('Follow the giant', 'Keep the giant in the middle', () => { follow = scene.on === 'hero' ? 'giant' : scene.on; aim(); refresh(); }, 'Giant'); ui.who = bar(ui.hero, ui.giant); ui.who.id = 'who';
  ui.own = make('a', { className: 'link bar', id: 'own' }, 'Play It Yourself', icon('out')); ui.own.dataset.tooltip = 'Start the real game at this moment'; $('angles').append(views, ui.who, ui.own);
  ui.play = button('Play', '', () => pause()); ui.play.id = 'go'; ui.slower = button('Slower', 'Half the speed (−)', () => faster(-1), icon('slower')); ui.faster = button('Faster', 'Twice the speed (+)', () => faster(1), icon('faster')); ui.sound = button('Sound', '', setSound);
  $('run').append(bar(button('Previous scene', 'Previous scene (↑)', () => go(-1), icon('prev', true)), button('Next scene', 'Next scene (↓)', () => go(1), icon('next', true))), bar(button('Back one step', 'Back one step (←)', () => nudge(-1), icon('back')), ui.play, button('Forward one step', 'Forward one step (→)', () => nudge(1), icon('on'))), bar(ui.slower, make('output', { id: 'speed' }), ui.faster), bar(ui.sound));
  $('open').append(icon('list')); $('open').onclick = () => { document.body.classList.add('listing'); const on = document.querySelector('[aria-current=true]'); if (on) on.scrollIntoView({ block: 'center' }); }; $('close').append(icon('close')); $('close').onclick = () => document.body.classList.remove('listing');
  const line = $('seek'); let was = false; line.oninput = () => { wantTick = +line.value; }; line.onpointerdown = () => { was = playing; if (playing) pause(true); }; line.onpointerup = line.onpointercancel = () => { if (was) pause(false); was = false; };
  // The list, one group open at a time.
  ui.items = [];
  for (const { group, scenes: list } of groups) {
    const box = make('div', { className: 'moves' }), own = !!list[0].play; if (own) box.append(make('p', { textContent: 'These open the real game, with you at the controls.' }));
    for (const s of list) { const e = own ? make('a', { href: `index.html?scene=${s.id}` }, s.name, icon('out')) : make('button', { type: 'button', textContent: s.name, onclick: () => { open(s); document.body.classList.remove('listing'); } }); box.append(e); if (!own) ui.items.push([s, e]); }
    const d = make('details', { name: 'groups' }, make('summary', {}, make('span', { textContent: group }), make('small', { textContent: list.length }), icon('on')), box); $('groups').append(d);
  }
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'Escape') return document.body.classList.remove('listing');
    const on = document.activeElement, does = { ' ': () => pause(), ArrowLeft: () => nudge(-1), ArrowRight: () => nudge(1), ArrowUp: () => go(-1), ArrowDown: () => go(1), '-': () => faster(-1), '=': () => faster(1), '+': () => faster(1), m: setSound, g: () => pick('Game'), 0: () => pick('Default'), 1: () => pick('Front'), 2: () => pick('Behind'), 3: () => pick('Left'), 4: () => pick('Right'), 5: () => pick('Above') }[e.key];
    if (!does || e.repeat && e.key === ' ' || (e.key === ' ' && on && /^(BUTTON|A|SUMMARY)$/.test(on.tagName) && document.body.classList.contains('tabbing'))) return; e.preventDefault(); does();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Tab') document.body.classList.add('tabbing'); }); addEventListener('pointerdown', () => document.body.classList.remove('tabbing'));
  hold($('view')); $('tell').textContent = touch ? 'Drag to look around, pinch to zoom' : 'Drag to look around, scroll to zoom';
}
// Drag to turn around the subject, scroll or pinch to come closer. From the game's camera, a drag takes over from where it is.
function hold(el) {
  const down = new Map(); let gap = 0;
  const take = () => {
    $('tell').classList.add('gone'); if (angle === 'Free') return; const from = inGame(); angle = 'Free'; chosen = null;
    if (from) { const c = stage.chase; follow = 'hero'; aim(); orbit.turn = c.yaw - Math.PI - orbit.face; orbit.tilt = -c.pitch; orbit.far = Math.max(4, c.dist + 2); centerPicture(); } refresh();
  };
  const zoom = (k) => { orbit.far = clamp(orbit.far * k, 1.8, 90); dirty = true; };
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); down.set(e.pointerId, e); gap = 0; document.body.classList.add('turning'); });
  el.addEventListener('pointermove', (e) => {
    const was = down.get(e.pointerId); if (!was) return; const dx = e.clientX - was.clientX, dy = e.clientY - was.clientY; if (!dx && !dy) return; take(); down.set(e.pointerId, e);
    if (down.size === 1) { orbit.turn -= dx * 0.007; orbit.tilt = clamp(orbit.tilt + dy * 0.006, -0.9, 1.5); } else { const [a, b] = [...down.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (gap) zoom(gap / d); gap = d; } dirty = true;
  });
  const up = (e) => { down.delete(e.pointerId); gap = 0; if (!down.size) document.body.classList.remove('turning'); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { e.preventDefault(); take(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016)); }, { passive: false });
}

const wait = (text) => { $('wait').hidden = !text; $('wait').textContent = text; };
async function boot() {
  // The game's own words, frost and marks, from the game's own page, so they can't drift apart from it.
  const page = new DOMParser().parseFromString(await (await fetch('index.html')).text(), 'text/html'); $('view').after(document.adoptNode(page.getElementById('hud'))); document.querySelector('#grip kbd').textContent = touch ? 'Slice' : keyName('slash'); document.querySelectorAll('#burst kbd').forEach((k, i) => { k.textContent = keyName(['jump', 'burstDown'][i]); });
  city = buildCity(); try { view = new View($('view'), city); } catch (e) { console.error(e); return wait('This browser can’t draw 3D graphics (WebGL). Try another browser, or turn on hardware acceleration.'); }
  const { Hud } = await import('./hud.js'); hud = new Hud(false); view.calm = hud.effects.calm = calm; controls(); resize(); addEventListener('resize', resize);
  const find = () => scenes.find((s) => s.id === location.hash.slice(1)); open(find() || scenes[0]); addEventListener('hashchange', () => { const s = find(); if (s && s.id !== scene.id) open(s); });
  $('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); playing = false; wait('The 3D view stopped working. Reload the page to carry on.'); });
  window.gym = { events: () => info.log.filter((e) => MARKS[e.type] && e.tick > 5).map((e) => e.tick * TICK), get stage() { return stage; }, get scene() { return scene; }, view, orbit, seek: (t) => seek(Math.round(t * 50)), open: (id) => open(scenes.find((s) => s.id === id)), pick, pause, draw: () => { draw(0, 1); dirty = false; }, scenes }; // for checks
  wait(''); requestAnimationFrame(loop);
}
requestAnimationFrame(() => setTimeout(() => boot().catch((e) => { console.error(e); wait('The gym couldn’t start. Reload the page to try again.'); }), 30));
