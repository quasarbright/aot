// Walls: feeling for one ahead, thumping into it, and hanging on it by a hook. Running on walls is in ../wallrun.js.
import { UP, dir, flat, angle } from '../math.js';
import { OBSTACLE } from '../world.js';
import { TICK, GRAVITY, LIMIT } from '../config.js';
import { pushOff } from '../wallrun.js';
import { levelSpeed } from './body.js';
import { WALLS, THUMP, HANG } from './tuning.js';

export const WALL = { none: 0, run: 1, jump: 2, stop: 3 };

const feet = (hero) => hero.pos.clone().addScaledVector(UP, -WALLS.feet);

// ---- feeling for a wall

// Looks for a wall where the hero is about to be. Remembers which way the last one faced.
export function feelForWall(hero) {
  if (hero.grounded || hero.perched) return null;
  const way = dir(flat(hero.vel)), travel = levelSpeed(hero.vel) * TICK, from = feet(hero).addScaledVector(hero.vel, TICK);
  const turned = (sign) => way.clone().applyAxisAngle(UP, sign * Math.PI / 4);
  for (const [d, reach] of [[way, WALLS.ahead], [turned(1), WALLS.aside], [turned(-1), WALLS.aside]]) {
    if (!d.lengthSq()) return null;
    const hit = hero.world.raycast(from, d, reach + travel, OBSTACLE);
    if (hit && Math.abs(hit.normal.y) <= WALLS.steepest) { hero.wallNormal = hit.normal.clone(); return hit; }
  }
  return null;
}

// ---- the thump

const coming = (hero) => {
  const v = hero.vel.clone().add(hero.push);
  if (!hero.hooked) v.y -= GRAVITY * TICK;
  return v;
};

export function startThump(hero, wall) {
  if (!wall || hero.wallRun || hero.thump || (hero.hooked && hero.input.reel && !hero.perched)) return;
  const fast = levelSpeed(hero.vel) > THUMP.speed * LIMIT.horizontal || Math.abs(hero.vel.y) > THUMP.speed * LIMIT.vertical;
  if (!fast || dir(hero.vel).y < -THUMP.dive || angle(coming(hero), wall.normal.clone().negate()) > THUMP.angle) return;
  hero.thump = { step: 0, vel: hero.vel.clone(), leaving: false, wait: THUMP.wait + 1, over: false };
  hero.emit('land', { fall: THUMP.fall });
}

// The share of the speed they flew in with that's left.
const crumple = (t) => Math.max(0, (1 - t) ** 2 * (0.5 - 0.6015 * t));

// Holds the hero against the wall, or lets them wait there to push off after a jump press.
export function tickThump(hero) {
  const { thump } = hero;
  if (!thump) return;
  if (thump.over || (hero.hooked && !thump.leaving)) hero.thump = null;
  else if (thump.leaving) {
    if (--thump.wait > 0) return;
    hero.vel.addScaledVector(hero.wallNormal, THUMP.out).addScaledVector(UP, THUMP.up);
    hero.emit('walljump');
    thump.over = true;
  } else if (hero.input.jumpPressed) {
    hero.jumpUsed = true;
    thump.leaving = true;
  } else {
    hero.face(hero.wallNormal.clone().negate(), THUMP.turn);
    if (thump.step === THUMP.steps) hero.thump = null;
    else hero.vel.copy(thump.vel).multiplyScalar(crumple(thump.step++ / THUMP.steps));
  }
}

// ---- hanging

// Still means slow for a while, so the top of a swing doesn't count.
export function tickStill(hero) {
  hero.stillFor = Math.round(hero.vel.length()) <= HANG.still ? hero.stillFor + 1 : 0;
  hero.still = hero.stillFor >= HANG.stillSteps;
}

export function tickHang(hero) {
  const pulling = hero.input.reel && hero.moving;
  const could = hero.hooked && !hero.grounded && hero.still && (hero.perched || !!wallInReach(hero));
  hero.settling = could ? hero.settling + 1 : 0;
  hero.perched = could && !pulling && (hero.perched || !hero.both || hero.settling >= HANG.settle);
  if (hero.perched && hero.input.jumpPressed) { hero.jumpUsed = true; hero.perched = false; pushOff(hero); }
}

const wallInReach = (hero) => hero.world.raycast(feet(hero), dir(flat(hero.forward)), HANG.reach, OBSTACLE);
