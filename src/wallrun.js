// Running on walls, the way parkour games do it: along a wall, straight up one, and jumping off either.
import { V, UP, clamp, clamp01, lerp, ratio, dir, flat, rightOf, perFrame, lerpPerFrame } from './math.js';
import { TICK, GRAVITY, RUNWALL as R } from './config.js';
import { OBSTACLE } from './world.js';

const steep = (hit) => hit && Math.abs(hit.normal.y) < 0.3;
// Where the movement keys point, or null with none held.
function wish(p) { const l = dir(flat(p.input.look)), d = l.clone().multiplyScalar(p.input.y).addScaledVector(rightOf(l), p.input.x); return d.lengthSq() ? dir(d) : null; }
// Reeling in on a cable that ends at this wall or beyond it.
const towed = (p) => p.hooked && p.input.reel;
const free = (p) => !p.grounded && !p.perched && !p.burst && (p.height > R.minHeight || towed(p));

// The wall you're flying into or skimming, if you're holding a key that way.
function touch(p) {
  const want = wish(p), v = flat(p.vel), s = v.length(); if (!want || s < R.start && p.vel.y < R.start) return null;
  const go = s > 1 ? dir(v) : want, o = V(p.pos.x, p.pos.y - 0.4, p.pos.z);
  for (const d of [go, rightOf(go), rightOf(go).negate(), dir(go.clone().add(rightOf(go))), dir(go.clone().sub(rightOf(go)))]) {
    const hit = p.world.raycast(o, d, R.reach + Math.max(0, d.dot(v)) * TICK * 2, OBSTACLE); if (!steep(hit)) continue;
    const n = dir(flat(hit.normal)); const near = p.world.raycast(o, n.clone().negate(), R.reach + 2, OBSTACLE); if (!steep(near)) continue;
    if (towed(p) && near.dist > R.touch + Math.max(0, -v.dot(n)) * TICK) continue; // on a cable you have to really touch it, so flying close past a wall never grabs you
    if (want.dot(n) < R.away && v.dot(n) < 1) return { hit, n };
  }
  return null;
}
// Reeling low over a roof, your feet clear a ridge or a chimney top instead of catching on it.
function stepOver(p) {
  const v = flat(p.vel), s = v.length(), want = wish(p); if (!towed(p) || !want || s < R.start || want.dot(v) <= 0) return;
  const go = dir(v), reach = 0.4 + s * TICK, at = (y) => V(p.pos.x, p.pos.y + y, p.pos.z), foot = [-0.95, -0.7].map((y) => p.world.raycast(at(y), go, reach, OBSTACLE)).find(steep); if (!foot || p.world.raycast(at(-0.3), go, reach + 0.3, OBSTACLE)) return;
  // The highest thing under the width of your body, since a roof's ridge can peak beside you.
  const over = at(-0.05).addScaledVector(go, foot.dist + 0.1), tops = [-0.35, 0, 0.35].map((x) => { const o = over.clone().addScaledVector(rightOf(go), x), h = p.world.raycast(o, UP.clone().negate(), 1.1, OBSTACLE); return h ? o.y - h.dist : -Infinity; }), lift = Math.max(...tops) + 1.08 - p.pos.y;
  if (lift > 0 && lift < 0.9 && !p.world.raycast(at(0.6), UP, lift, OBSTACLE)) { p.pos.y += lift; p.vel.y = Math.max(p.vel.y, 1); }
}
// One tick of it. Returns true while you're on the wall.
export function tickWallRun(p) {
  const { input } = p;
  if (p.grounded) { p.wallUsed = null; p.leftWall = null; } // a new hook landing also gives you the wall back, see moveHooks
  if (p.flip && (p.flip.t += TICK) > p.flip.time || p.flip && (p.grounded || p.hooked)) p.flip = null;
  if (p.kick && (p.kick.t += TICK) > p.kick.time || p.kick && (p.grounded || p.hooked)) p.kick = null;
  let w = p.wallRun;
  // A jump off the wall, which still counts for a moment after it runs out. It lets go of your hooks, or they'd pull you straight back.
  if (w && input.jumpPressed) { jumpOff(p, w); return false; }
  if (!w && p.leftWall && !p.grounded) { if (p.time - p.leftWall.at > R.grace) p.leftWall = null; else if (input.jumpPressed && !p.hooked) { jumpOff(p, p.leftWall); return false; } }
  if (!free(p) || p.kick && p.kick.t < 0.2 || p.flip) { if (w) leave(p); return false; }
  if (!w) {
    stepOver(p); const t = touch(p); if (!t) return false;
    const v = flat(p.vel), into = Math.max(0, -v.dot(t.n)), along = v.clone().addScaledVector(t.n, -v.dot(t.n)), a = along.length(), up = into > a * R.steep && wish(p).dot(t.n) < -0.5;
    const same = p.wallUsed && p.wallUsed.n.dot(t.n) > 0.9 ? p.wallUsed : null;
    if (up) {
      if (same && same.up) return false; // one climb of the same wall until you land, hook on or use another wall
      // Reeling in keeps more of your speed: the cable turns it up the wall instead of stopping you dead.
      if (towed(p)) p.vel.copy(UP).multiplyScalar(clamp(Math.max(p.vel.y, 0) * 0.8 + into * R.towLift + 3, R.hop, R.towClimb));
      else p.vel.copy(UP).multiplyScalar(clamp(Math.max(p.vel.y, 0) * 0.6 + into * R.lift + R.hop, R.hop, R.climb));
    } else {
      if (a < R.start) return false;
      if (same && same.t > R.time * 0.8) return false; // coming back to the same wall, you carry on tiring where you left off
      p.vel.copy(dir(along)).multiplyScalar(Math.min(v.length() * R.keep, 55)).setY(clamp(p.vel.y * 0.5, -1, 4) + R.pop);
    }
    const heading = up ? t.n.clone().negate() : dir(along);
    w = p.wallRun = { kind: up ? 'up' : 'side', n: t.n, into, t: 0, tired: !up && same ? same.t : 0, steps: 0.5, heading, side: Math.sign(rightOf(heading).dot(t.n)) * -1 || 1 }; // side 1: the wall is on your right
    p.emit('wallrun', { kind: w.kind });
  }
  const tow = towed(p) ? p.hookDirection() : null, pull = tow ? Math.max(0, tow.dot(w.kind === 'up' ? UP : w.heading)) * R.tow : 0; // the cable helps while it's ahead of you, and never drags you back
  if (!pull || w.kind === 'up') w.t += TICK;
  // Still there, still wanted?
  const chest = V(p.pos.x, p.pos.y - 0.4, p.pos.z), hit = p.world.raycast(chest, w.n.clone().negate(), R.reach + (w.t < 0.2 ? 2 : 0.5), OBSTACLE), want = wish(p);
  if (!steep(hit)) {
    if (w.kind === 'up' && p.vel.y > 0) { p.vel.y = Math.max(p.vel.y, R.vault); p.vel.addScaledVector(w.n, -Math.max(R.vault * 0.8, w.into * (0.85 - w.t))); } // over the top and onto the roof
    leave(p, w.kind === 'up'); return false;
  }
  const n = dir(flat(hit.normal)); if (!want || want.dot(n) > R.away) { leave(p); return false; }
  if (w.kind === 'side') {
    w.heading = dir(w.heading.clone().addScaledVector(n, -w.heading.dot(n))); w.n = n;
    const s = p.speedXZ * perFrame(p.speedXZ > R.cruise ? R.drag : 1, TICK) + (p.speedXZ < R.towTop ? pull * TICK : 0); if (w.t + w.tired > R.time || s < R.stop) { leave(p); return false; }
    p.vel.set(w.heading.x * s, p.vel.y - GRAVITY * lerp(R.light, R.heavy, ratio(w.t + w.tired, R.time * 0.3, R.time)) * TICK, w.heading.z * s);
  } else {
    w.n = n; w.heading = n.clone().negate(); p.vel.set(0, p.vel.y + (p.vel.y < R.towClimb ? pull * TICK : 0) - GRAVITY * R.climbGravity * TICK, 0); if (p.vel.y < 0.5) { leave(p); return false; }
  }
  const at = hit.point.clone().addScaledVector(n, R.gap), k = lerpPerFrame(0.25, TICK); p.pos.x = lerp(p.pos.x, at.x, k); p.pos.z = lerp(p.pos.z, at.z, k);
  const was = Math.floor(w.steps); w.steps += pace(w, p.speed) * TICK; if (Math.floor(w.steps) > was) p.emit('wallstep'); // art/player.js moves the legs by the same count
  p.face(w.heading, 12); p.wallNormal = n;
  return true;
}
// Steps a second on a wall: long bounds, not a patter.
export const pace = (w, speed) => { const [long, least, most] = R.pace[w.kind]; return clamp(speed / long, least, most); };
// The cables you've already run past.
const passed = (p, w) => p.hooks.map((_, i) => i).filter((i) => p.hooks[i].state === 'attached' && p.hooks[i].target.clone().sub(p.pos).dot(w.kind === 'up' ? UP : w.heading) < 0);
const letGo = (p, w) => { for (const i of passed(p, w)) { p.releaseHook(i); p.slipped[i] = w.kind === 'up' ? UP : w.heading.clone(); } };
const used = (p, w) => { p.wallUsed = { n: w.n, t: w.t + w.tired, up: w.kind === 'up' || !!(p.wallUsed && p.wallUsed.up && p.wallUsed.n.dot(w.n) > 0.9) }; };
function leave(p, over = false) {
  const w = p.wallRun; used(p, w);
  // A cable you've run past lets go, or it would yank you to a stop. Still holding the button, you hook whatever you aim at next.
  letGo(p, w);
  p.wallRun = null; if (!over) p.leftWall = { ...w, at: p.time }; p.emit('wallend'); }
// Hooks still out when you jump let go too. With the button still held, one only fires again at something out ahead of the jump.
const drop = (p, w) => { p.hooks.forEach((h, i) => { if (h.state === 'attached' || h.state === 'flying') { p.releaseHook(i); p.slipped[i] = w.n.clone(); } }); };
// Hanging still at the end of a cable, a jump goes off the wall the same way.
export function pushOff(p) { const hit = p.world.raycast(V(p.pos.x, p.pos.y - 0.4, p.pos.z), dir(flat(p.forward)), 1.5, OBSTACLE); if (steep(hit)) jumpOff(p, { kind: 'up', n: dir(flat(hit.normal)) }); }
// Off a side run: up and away, keeping your speed. Off a climb: aim or steer away from the wall for a backflip, or hop higher.
function jumpOff(p, w) { p.jumpUsed = true;
  const want = wish(p), look = flat(p.input.look), away = w.kind === 'up' && (want ? want.dot(w.n) > -0.2 : look.dot(w.n) > -0.2); if (p.wallRun) { used(p, w); letGo(p, w); } drop(p, w); p.wallRun = p.leftWall = null;
  if (w.kind === 'side') { const s = Math.max(p.speedXZ, R.start), most = Math.min(Math.hypot(s + R.push, R.off), Math.max(s, R.topJump)); p.vel.copy(w.heading).multiplyScalar(Math.sqrt(most ** 2 - R.off ** 2)).addScaledVector(w.n, R.off).setY(Math.max(p.vel.y, 0) + R.up); p.kick = { t: 0, time: 0.45, side: w.side }; } else if (away) { p.vel.copy(w.n).multiplyScalar(R.flipOut).setY(R.flipUp); p.flip = { t: 0, time: R.flipTime, n: w.n.clone() }; } else { p.vel.copy(w.n).multiplyScalar(R.hopOut).setY(Math.max(p.vel.y * 0.5, 0) + R.hopUp); p.kick = { t: 0, time: 0.45, side: 0 }; }
  p.emit('walljump', { kind: w.kind === 'side' ? 'side' : away ? 'flip' : 'hop' });
}
// A long, tall, flat wall in this town, for the gym and the tests (not the gate, which has beams across it): a point at its foot, the way out from it, and the way along it.
export function plainWall(city, half = 9, tall = 13) {
  for (const n of city.nodes.filter((n) => Math.abs(n.z) < 170)) for (const out of [V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1)]) {
    const along = rightOf(out), into = out.clone().negate(), far = (s, y) => { const h = city.world.raycast(V(n.x, y, n.z).addScaledVector(along, s), into, 22, OBSTACLE); return h && Math.abs(h.normal.dot(out)) > 0.99 ? h.dist : -1; }, d = far(0, 3); if (d < 6) continue;
    if ([-1, -0.5, 0.5, 1].every((s) => [1.2, tall / 2, tall].every((y) => Math.abs(far(s * half, y) - d) < 0.15))) return { foot: V(n.x, 0, n.z).addScaledVector(into, d), out, along };
  }
  return null;
}
// How much the picture should tip: toward 1 with the wall on your right, -1 on your left.
export const wallLean = (p) => (p.wallRun && p.wallRun.kind === 'side' ? p.wallRun.side * clamp01(p.wallRun.t / 0.15) : 0);
