// Plays one scenario through the game at `root` (any checkout of this repo) and writes down what the hero did at every step.
// Scenarios are plain data (see scenarios.mjs), so the same one can be played by two versions and compared.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const versions = new Map();
export async function load(root) {
  root = resolve(root);
  if (!versions.has(root)) {
    const get = (f) => import(pathToFileURL(`${root}/src/${f}`).href);
    const [game, city, world, math, config, camera] = await Promise.all(['game.js', 'city.js', 'world.js', 'math.js', 'config.js', 'camera.js'].map(get));
    versions.set(root, { ...game, ...city, ...world, ...math, ...config, ...camera, cities: {} });
  }
  return versions.get(root);
}

// Places to play in. `town` is the real one, the others are bare so that one rule shows at a time.
function place(L, name) {
  if (L.cities[name]) return L.cities[name];
  const corner = (x, z) => ({ x, z, pos: L.V(x, 0, z), links: [] }), loop = [corner(0, -30), corner(20, -60), corner(-20, -60)]; loop.forEach((n) => (n.links = loop.filter((m) => m !== n)));
  const bare = (list) => ({ world: new L.World(list.map((o) => L.prism(o))), nodes: loop, playerSpawn: L.V(0, 1.03, 0), titanSpawns: [] });
  const make = {
    town: () => L.buildCity(),
    open: () => bare([]),
    // A long tall wall whose face is at z = -20, a low box, a house with a pitched roof, a flat roof with a stump on it, a leaning tower top and a narrow post.
    blocks: () => bare([{ x: 0, z: -25, w: 160, d: 10, y1: 40 }, { x: 0, z: 20, w: 12, d: 12, y1: 3 }, { x: 40, z: 20, w: 16, d: 12, y1: 6, roof: 4 }, { x: -40, z: 20, w: 14, d: 14, y1: 8, roof: 9, taper: true, yaw: 0.6 }, { x: 0, z: 60, w: 1, d: 1, y1: 30 }, { x: 70, z: 20, w: 40, d: 24, y1: 0.5, roof: 1.5 }, { x: 110, z: 20, w: 30, d: 40, y1: 5 }, { x: 110, z: 20, w: 1.4, d: 1.4, y1: 5.6 }]),
  };
  return (L.cities[name] = make[name]());
}

const r = (x) => (typeof x === 'number' ? (Number.isFinite(x) ? x : String(x)) : x ?? null), v = (a) => (a ? [r(a.x), r(a.y), r(a.z)] : null);
export function snapshot(p) {
  return {
    pos: v(p.pos), vel: v(p.vel), rot: [p.rot.x, p.rot.y, p.rot.z, p.rot.w], base: [p.base.x, p.base.y, p.base.z, p.base.w], next: v(p.next), prevPos: v(p.prevPos),
    grounded: p.grounded, height: r(p.height), runSpeed: r(p.runSpeed), sliding: p.sliding, rising: p.slideRise > 0, jump: p.jump ? [p.jump.t, !!p.jump.fired] : null, landing: p.landing ? p.landing.kind : null,
    wall: p.wall, wallRun: p.wallRun ? p.wallRun.kind : null, kick: !!p.kick, flip: !!p.flip, perched: !!p.perched, reeling: !!p.reeling, gas: !!p.gas,
    tank: r(p.tank), burst: p.burst ? p.burst.key : null, dash: p.dash ? [p.dash.key, p.dash.t] : null, spin: p.spin ? p.spin.t : null, stun: p.stun ? [p.stun.kind, !!p.stun.down, p.stun.t] : null, evade: p.evade ? p.evade.t : null, grabbed: !!p.grabbed, dead: p.dead,
    hooks: p.hooks.map((h) => [h.state, h.state === 'idle' ? null : v(h.target), h.state === 'idle' ? 0 : r(h.length)]), aim: p.aim.map((a) => [!!a.ok, !!a.inRange, !!a.snapped, a.ok ? v(a.point) : null]),
    primed: p.primed, slash: r(p.slash), slashSide: p.slashSide, slice: [p.slice.side, p.slice.tilt, p.slice.pitch, p.slice.yaw],
  };
}
const tidy = (e) => { const o = {}; for (const [k, x] of Object.entries(e)) o[k] = k === 'titan' ? !!x : x && x.isVector3 ? v(x) : x && typeof x === 'object' ? null : r(x); return o; };

export async function play(root, s) {
  const L = await load(root), city = place(L, s.place || 'town'), V = L.V;
  Object.assign(L.FEEL, L.FEELS[s.feel ?? L.FEELS.length - 1]);
  const g = new L.Game(city, { seed: s.seed ?? 7, titans: false }), p = g.player, at = s.start || {};
  p.reset(at.pos ? V(...at.pos) : city.playerSpawn, at.yaw || 0); if (at.vel) p.vel.set(...at.vel); if (at.tank !== undefined) p.tank = at.tank;
  const giants = (s.giants || []).map((t) => { const k = g.addTitan(V(t.x, 0, t.z), t.yaw || 0); k.alert = t.alert || 0; if (t.still) k.roam = () => {}; return k; });
  g.events.length = 0; p.events.length = 0;
  let yaw = 0, pitch = 0, look = V(0, 0, -1), cam = null;
  const steps = [];
  for (let i = 0; i < s.ticks; i++) {
    const k = {}; for (const [from, to, keys] of s.keys || []) if (i >= from && i < to) Object.assign(k, keys);
    const turned = V();
    if (k.at) { turned.set(...k.at).sub(p.pos); if (turned.lengthSq() > 1e-6) look = turned.normalize(); } else if (k.look) look = V(...k.look).normalize(); else if (k.aim) { // [yaw, pitch] and how fast each changes, in radians a step
      const from = (s.keys.filter(([a, b, o]) => i >= a && i < b && o.aim).pop())[0], [y, u, dy = 0, du = 0] = k.aim; yaw = y + dy * (i - from); pitch = Math.max(-1.4, Math.min(1.4, u + du * (i - from))); look = V(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    }
    if (s.camera && !cam) { cam = new L.ChaseCamera(city.world); cam.reset(p.pos, Math.atan2(-look.x, -look.z), Math.asin(look.y)); }
    const eye = s.camera ? (cam.eye || p.pos).clone() : p.pos.clone();
    const stop = !(k.reel ?? !s.slack);
    g.tick({ x: k.x || 0, y: k.y || 0, stop, reel: !stop, jumpPressed: !!k.jump, hooks: [!!k.left, !!k.right], snap: s.snap ?? true, vertical: k.vertical || 0, taps: k.taps || [], slash: !!k.slash, slashTap: !!k.slashTap, look: look.clone(), eye });
    if (k.tank !== undefined) p.tank = k.tank;
    if (k.knock) p.knock(k.knock[0], V(...k.knock[1])); // struck by a giant's foot or arm
    if (k.dodge) p.startEvade();
    if (k.kill) giants[k.kill - 1].kill();
    if (cam) cam.tick(p, look);
    steps.push({ ...snapshot(p), events: g.events.map(tidy), kills: g.kills, score: g.score, giants: giants.map((t) => [v(t.pos), t.state]) });
    g.events.length = 0;
  }
  return steps;
}
