// Which way the body turns, and how it leans on a cable.
import { dir, flat, angle, clamp, clamp01, lookRotation, rotateTowards, THREE } from '../math.js';
import { TICK, BURST } from '../config.js';
import { FACING, LANDING, THUMP } from './tuning.js';

const FORWARD_AXIS = Object.freeze(new THREE.Vector3(0, 0, 1));
const { degToRad } = THREE.MathUtils;

// Eases the body toward a direction, tipped `roll` degrees to the right.
export function ease(hero, direction, rate, roll = 0) {
  if (direction.lengthSq() < 1e-12) return;
  const goal = lookRotation(dir(direction));
  if (roll) goal.multiply(new THREE.Quaternion().setFromAxisAngle(FORWARD_AXIS, -degToRad(roll)));
  hero.rot.slerp(goal, clamp01(rate * TICK));
}

// Turns the body on the spot by at most so many degrees a second.
export function turnTo(hero, direction, speed) {
  hero.rot = lookRotation(rotateTowards(flat(hero.forward), direction, degToRad(speed * TICK)));
}

export function turnBody(hero) {
  const level = dir(flat(hero.forward));
  if (hero.landing) return hero.face(level, LANDING.level);
  if (hero.thump || hero.wallRun || hero.flip || hero.spin) return;
  if (hero.dash && hero.dash.t < BURST.hold) return hero.face(hero.dash.face, FACING.dash);
  if (hero.perched) return faceHook(hero, hero.hookDirection());
  if (hero.hooked && !hero.grounded) return faceOnCable(hero);
  if (hero.slide && !hero.slide.fresh) return;
  hero.face(hero.moving ? hero.wish : level, FACING.turn);
}

function faceHook(hero, hook) {
  const level = flat(hook), overhead = level.length() < FACING.overhead;
  hero.face(overhead ? flat(hero.forward) : level, FACING.turn);
}

function faceOnCable(hero) {
  const hook = hero.hookDirection();
  if (hero.still) return faceHook(hero, hook);
  const way = hero.input.reel ? hero.vel : hook.clone().addScaledVector(hero.vel, FACING.withSpeed);
  hero.face(way, FACING.turn, rollOnCable(hero, hook));
}

// Leans toward the side the hook is on, as seen from the body as it leans already, and more so when flying across it.
function rollOnCable(hero, hook) {
  const { base, share, most, low, lowShare, dead } = FACING.roll, ahead = flat(hook), aside = 90 - angle(flat(hero.side), ahead);
  if (Math.abs(aside) < dead) return 0;
  const lift = Math.min(base, share * angle(hook, ahead)), across = Math.min(base, share * angle(flat(hero.vel), ahead));
  return Math.sign(aside) * clamp(base - lift + across, 0, most) * (hero.height < low ? lowShare : 1);
}
