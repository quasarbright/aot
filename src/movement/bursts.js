// Bursts: one instant kick through the air, paid for from the tank. On top of what a burst leaves in the speed for
// good comes a surge that fades within its first moments.
import { UP, flat, dir, clamp, rightOf } from '../math.js';
import { TICK, BURST, LIMIT } from '../config.js';
import { TAP_SLACK } from './tuning.js';

// Slower than this along a burst, something stopped it.
const STOPPED = 2;

// What's left of the surge this long after the burst.
const surgeAt = (t) => BURST.surge * Math.max(0, 1 - t / BURST.time) ** 2;

export function holdToLimits(v) {
  const level = Math.hypot(v.x, v.z), scale = Math.min(1, LIMIT.horizontal / level);
  if (level > LIMIT.horizontal) { v.x *= scale; v.z *= scale; }
  v.y = clamp(v.y, -LIMIT.vertical, LIMIT.vertical);
  return v;
}

// Which burst the player asks for this step, if any. The jump key and the key for a burst up count as one: going from
// one to the other isn't a new press.
export function burstAsked(hero, byJump) {
  const now = byJump ? 1 : hero.input.vertical ?? 0, tapped = doubleTap(hero);
  const fresh = now !== hero.lastVertical;
  hero.lastVertical = now;
  if (fresh && now) return now > 0 ? 'up' : 'down';
  return tapped;
}

// A quick press and a second one soon after. Any other key in between starts over.
function doubleTap(hero) {
  let asked = null;
  if (hero.grounded) return null;
  for (const key of hero.input.taps ?? []) {
    const low = key.toLowerCase(), { tap } = hero;
    const same = tap && tap.key === low, since = same ? hero.time - tap.at : 0;
    if (key !== low) { if (same) tap.quick = since < BURST.quickTap + TAP_SLACK; continue; }
    if (same && tap.quick && since < BURST.doubleTap + TAP_SLACK) { asked = low; hero.tap = null; } else hero.tap = { key: low, at: hero.time, quick: false };
  }
  return asked;
}

function burstDirection(hero, key) {
  const look = dir(flat(hero.input.look));
  return { up: UP.clone(), down: UP.clone().negate(), w: look, s: look.clone().negate(), d: rightOf(look), a: rightOf(look).negate() }[key];
}

export function startBurst(hero, key) {
  if (hero.grounded) { if (key === 'up' || key === 'down') hero.emit('noburst', { ground: true }); return; }
  if (hero.time - hero.burstAt < LIMIT.burstCooldown - 1e-9) return;
  if (hero.tank < BURST.cost - 1e-9) { hero.emit('noburst', { ground: false }); return; }
  if (hero.thump) return;
  endSurge(hero);
  const d = burstDirection(hero, key), along = hero.vel.dot(d);
  hero.vel.addScaledVector(d, Math.max(0, along) - along + (BURST.out[key] ?? BURST.out.level));
  holdToLimits(hero.vel).addScaledVector(d, BURST.surge);
  hero.tank -= BURST.cost;
  hero.burstAt = hero.time;
  hero.refillWait = BURST.refillDelay;
  hero.burst = { key, d, t: 0, surge: BURST.surge };
  hero.dash = { key, t: 0, face: dir(flat(key === 'up' || key === 'down' ? hero.forward : hero.input.look)) };
  hero.emit('burst', { key, dir: d.clone() });
}

// Takes what's left of the surge out of the velocity and ends the burst.
export function endSurge(hero) {
  if (!hero.burst) return;
  hero.vel.addScaledVector(hero.burst.d, -hero.burst.surge);
  hero.burst = null;
}

// After moving: the surge fades, or stops at whatever stands in the way.
export function fadeSurge(hero) {
  const { burst, dash } = hero;
  if (burst) {
    burst.t += TICK;
    const along = hero.vel.dot(burst.d);
    if (along < burst.surge) burst.surge = Math.max(0, along);
    const left = Math.min(burst.surge, surgeAt(burst.t));
    hero.vel.addScaledVector(burst.d, left - burst.surge);
    burst.surge = left;
    if (dash && hero.vel.dot(burst.d) < STOPPED) dash.t = Math.max(dash.t, BURST.hold - TICK);
    if (burst.t >= BURST.time - 1e-9) hero.burst = null;
  }
  if (hero.dash) {
    hero.dash.t += TICK;
    if (hero.dash.t > BURST.show) hero.dash = null;
  }
}

// The tank waits a while after a burst and then fills. The wait runs in the air too, but it only ends on something solid.
export function refillTank(hero) {
  const held = hero.grounded || hero.hooked || hero.wallRun || hero.thump;
  hero.refillWait = Math.max(held ? 0 : TICK, hero.refillWait - TICK);
  if (held && hero.refillWait < 1e-9) hero.tank = Math.min(BURST.tank, hero.tank + BURST.refill * TICK);
}
