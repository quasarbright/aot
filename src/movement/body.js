// The body against the world: what's under the feet, and moving without ending up inside anything.
import { V, UP, dir } from '../math.js';
import { SOLID } from '../world.js';
import { TICK } from '../config.js';
import { BODY, RUN } from './tuning.js';

const DOWN = UP.clone().negate();

// How far down it is to something solid.
const drop = (hero, from, reach) => hero.world.raycast(from, DOWN, reach, SOLID);

// Measures the height and says whether there's something to stand on.
export function findGround(hero) {
  const below = drop(hero, hero.pos, 500);
  hero.height = below ? below.dist : 500;
  if (hero.height <= BODY.footing) return true;
  if (hero.height > BODY.rim) return false;
  return [hero.forward, hero.side].some((way) => [1, -1].some((sign) =>
    drop(hero, hero.pos.clone().addScaledVector(way, sign * BODY.feet), BODY.footReach)));
}

export const onRim = (hero) => hero.height > BODY.footing;

// A level direction tilted along the slope underfoot, so a run neither digs in nor lifts off.
export function alongGround(hero, level) {
  const below = drop(hero, hero.pos, RUN.lookDown);
  if ((!below || below.normal.y >= RUN.flatGround) && !onRim(hero)) return level;
  const foot = (sign) => drop(hero, hero.pos.clone().addScaledVector(level, sign * BODY.feet), RUN.lookDown);
  const ahead = foot(1), behind = foot(-1);
  return ahead && behind ? dir(ahead.point.sub(behind.point)) : level;
}

// Moves the body by its velocity for one step, in pieces.
export function moveBody(hero) {
  const pieces = Math.max(1, Math.ceil(hero.speed * TICK / BODY.stride)), time = TICK / pieces;
  for (let i = 0; i < pieces; i++) {
    hero.pos.addScaledVector(hero.vel, time);
    pushOut(hero);
  }
}

// Whatever the body touches pushes it out and stops the speed into it.
export function pushOut(hero) {
  const center = V();
  for (const sphere of hero.grounded ? BODY.upright : BODY.flight) {
    center.copy(hero.pos).y += sphere.y;
    hero.world.collideSphere(center, sphere.r, (normal, depth) => {
      hero.pos.addScaledVector(normal, depth);
      center.addScaledVector(normal, depth);
      const into = hero.vel.dot(normal);
      if (into < 0) hero.vel.addScaledVector(normal, -into);
    });
  }
}

export const levelSpeed = (v) => Math.hypot(v.x, v.z);
