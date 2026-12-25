// What giants do to the hero: knocking them down, grabbing them, and the dodge that slips through a hand.
import { UP, dir, flat, lerp, lookRotation } from '../math.js';
import { TICK, STUN, SPIN } from '../config.js';
import { newHook, comeAllBack } from './hooks.js';
import { findGround } from './body.js';
import { WALL } from './walls.js';
import { BODY, KNOCKED, DODGE } from './tuning.js';

// Whatever the hero was in the middle of, they aren't anymore.
function stopEverything(hero) {
  hero.wallRun = hero.flip = hero.kick = hero.burst = hero.dash = hero.jump = hero.landing = hero.spin = hero.thump = null;
  hero.wall = WALL.none;
  hero.perched = false;
  hero.primed = false;
  hero.slash = -1;
}

// ---- knocked down

export function knock(hero, kind, out) {
  stopEverything(hero);
  hero.dropHooks();
  hero.leftWall = hero.slide = null;
  const thrown = kind !== 'stomp';
  if (thrown) {
    hero.vel = dir(flat(out)).multiplyScalar(STUN.out).addScaledVector(UP, STUN.up);
    hero.pos.y += KNOCKED.lift;
    hero.next = hero.pos.clone();
    hero.grounded = false;
  } else {
    hero.vel.set(0, Math.min(0, hero.vel.y), 0);
    hero.runSpeed = 0;
  }
  hero.stun = { kind, t: 0, time: STUN[kind], down: !thrown, flown: 0 }; // `t` runs once they're down
}

export function tickStun(hero) {
  const { stun } = hero;
  if (!stun) return;
  hero.landing = null;
  if (!stun.down) {
    stun.flown += TICK;
    if ((hero.grounded && stun.flown >= KNOCKED.soonest) || stun.flown >= STUN.longest) {
      stun.down = true;
      hero.emit('land', { fall: KNOCKED.fall });
    }
    return;
  }
  stun.t += TICK;
  if (stun.t >= stun.time) {
    hero.stun = null;
    hero.safeUntil = hero.time + STUN.safe;
    hero.emit('up');
  }
}

// ---- dodging

export function startEvade(hero) {
  hero.dropHooks();
  hero.burst = hero.dash = hero.spin = null;
  hero.primed = false; hero.slash = -1; hero.releasedAt = -9; hero.slashGap = 9; hero.turned = null;
  hero.push.set(0, 0, 0);
  hero.evade = { t: 0, vel: (hero.slashVel ?? hero.vel).clone() };
  if (hero.evade.vel.lengthSq() > DODGE.turnFrom ** 2) hero.rot = lookRotation(hero.evade.vel);
}

export function tickEvade(hero) {
  const { evade } = hero;
  evade.t += DODGE.rate * TICK;
  hero.vel.copy(evade.vel).multiplyScalar(lerp(1, DODGE.end, evade.t));
  comeAllBack(hero);
  hero.fly();
  if (findGround(hero) && !hero.keptOffGround()) hero.pos.y += BODY.standing - hero.height;
  else hero.rememberFlight(hero.vel, -hero.vel.y);
  hero.grounded = false;
  if (evade.t >= 1) hero.evade = null;
}

// ---- caught

export function grab(hero, by) {
  stopEverything(hero);
  hero.releasedAt = -9; hero.slashGap = 9;
  hero.dropHooks();
  hero.hooks = [newHook(), newHook()];
  hero.reeling = false;
  hero.stun = hero.evade = null;
  hero.vel.set(0, 0, 0);
  hero.grabbed = by;
  hero.emit('grabbed');
}

export function letGo(hero) {
  hero.grabbed = null;
  hero.vel.set(0, 0, 0);
  hero.waitSlash = true;
  hero.freedAt = hero.time;
  hero.emit('freed');
}

export function breakFree(hero, out) {
  letGo(hero);
  hero.vel.copy(out);
  hero.rot = lookRotation(flat(out));
  hero.turned = null;
  hero.base = hero.rot.clone();
  hero.spin = { t: 0 };
  hero.grounded = false;
  hero.emit('spin', { dir: dir(out) });
}

export function tickSpin(hero) {
  if (!hero.spin) return;
  hero.spin.t += TICK;
  if (hero.spin.t >= SPIN.time || hero.grounded || hero.wallRun) hero.spin = null;
}
