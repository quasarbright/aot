// Flying free: gravity, and how much the movement keys can do without a cable.
import { dir, flat, clamp01, rotateTowards, THREE } from '../math.js';
import { TICK, GRAVITY, AIR, FEEL } from '../config.js';
import { STEER } from './tuning.js';

export function fall(hero) { hero.vel.y -= GRAVITY * TICK; }

export function steerInAir(hero) {
  if (!hero.moving) return;
  const { vel, wish } = hero, level = flat(vel), top = hero.time - hero.hookedAt < AIR.after ? STEER.offHook : AIR.top;
  const along = level.dot(wish), push = STEER.push + AIR.push * AIR.free * FEEL.control;
  hero.push.addScaledVector(wish, push * clamp01(1 - along / top) * TICK);
  if (level.length() > 1 && dir(level).dot(wish) > STEER.pullingBack) {
    const bent = rotateTowards(level, wish, THREE.MathUtils.degToRad(AIR.bend * TICK));
    vel.x = bent.x; vel.z = bent.z;
  }
}
