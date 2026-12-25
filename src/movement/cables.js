// What a cable does to the hero: it holds them, weighs on them and reels them in.
import { UP, dir, flat, angle, clamp, clamp01, lerp, ratio, project, rightOf, rotateTowards } from '../math.js';
import { TICK, FEEL, EASE, AIR } from '../config.js';
import { CABLE, PULL, BLEED, STEER } from './tuning.js';

const attached = (hero) => hero.hooks.filter((hook) => hook.state === 'attached');

// ---- holding

// Before moving: speed outward that would stretch a cable goes.
export function holdCables(hero) {
  for (const hook of attached(hero)) {
    const offset = hook.target.clone().sub(hero.pos), distance = offset.length(), inward = dir(offset);
    if (hero.wallRun) hook.max = withSlack(hero, distance);
    const outward = -hero.vel.dot(inward);
    if (hero.burst) {
      const taut = distance > Math.max(hook.max, reachNow(hero));
      if (taut && outward > 0) hero.vel.addScaledVector(inward, outward);
      hook.max = Math.max(distance, reachNow(hero));
      continue;
    }
    const room = Math.max(0, hook.max - distance) / TICK;
    if (outward > room) hero.vel.addScaledVector(inward, outward - room);
  }
}

const reachNow = (hero) => hero.hookRange(hero.input.look);
const withSlack = (hero, distance) => Math.min(distance + CABLE.payOut, reachNow(hero));

// After moving. Going around a hook in straight steps drifts outward a little, and this takes it back.
export function pullTaut(hero) {
  for (const hook of attached(hero)) {
    const offset = hook.target.clone().sub(hero.pos), distance = offset.length(), over = distance - hook.max;
    if (hero.grounded || hero.wallRun) hook.max = withSlack(hero, distance);
    else if (over > 0) hero.pos.addScaledVector(dir(offset), Math.min(CABLE.overshoot, over));
    else hook.max = distance;
  }
}

// Near the ground a hanging hero drags through the air close to it.
export function dragNearGround(hero) {
  if (!hero.input.reel && hero.height < CABLE.drag.height) hero.vel.multiplyScalar(CABLE.drag.keep);
}

// ---- reeling

// How hard a reel pulls at a hero this fast who flies this far off the way to the hook.
export function reelAcceleration(speed, degreesAway) {
  const { strongest, fast, cruise } = PULL;
  const fromStandstill = strongest * (1 - (speed / fast) ** 2);
  const onTheWay = cruise.least + cruise.extra * ratio(cruise.to - speed, 0, cruise.to - cruise.from);
  return Math.min(strongest, Math.max(fromStandstill, onTheWay) + PULL.perDegree * degreesAway);
}

// Where the reel pulls: toward the hook, or between two of them, tilted by the left and right keys.
export function pullDirection(hero) {
  const way = hero.hookDirection(), lean = hero.both ? PULL.lean.two : PULL.lean.one;
  return dir(way.addScaledVector(hero.side, hero.lean.side * lean * (1 + AIR.steer * FEEL.control)));
}

// The keys lean the pull, and it stays leaned after they're let go for as long as they were held, up to a point. Going
// from one side straight to the other, there's one step without a lean in between.
export function tickLean(hero) {
  const { lean } = hero, side = Math.sign(hero.input.x), across = side && side === -lean.side;
  lean.left = across ? 0 : clamp01(lean.left + (side ? 1 : -1) * PULL.lean.rate * TICK);
  lean.side = across || !lean.left ? 0 : side || lean.side;
}

// Reeling bends the flight toward the hook by wearing down the speed across the pull.
export function bleed(hero, pull) {
  const sort = hero.both ? 'two' : 'one', along = project(hero.vel, pull), across = hero.vel.clone().sub(along);
  const level = lerp(BLEED.level[sort], 1, ratio(angle(flat(hero.vel), flat(pull)), 90, 180));
  across.x *= level; across.z *= level; across.y *= BLEED.vertical[sort];
  hero.vel = rotateTowards(across, along, BLEED.turn).add(along);
}

// The gentle start: part of the pull at first, all of it after a moment, as far as FEEL asks for it.
function ease(hero) {
  const gentle = lerp(EASE.from, 1, hero.reelTime / EASE.time);
  return lerp(1, gentle, ratio(1 - FEEL.reel, 0, 1 - PULL.fullEase));
}

export function tickEase(hero) {
  hero.reelTime = clamp(hero.reelTime + (hero.input.reel ? TICK : -2 * TICK), 0, EASE.time);
}

// The push of a step of reeling. How hard it is comes from how the hero flew when the step began, and the way from
// where the step took them.
export function reelIn(hero) {
  const { speed, away } = hero.flown;
  const pull = pullDirection(hero), strength = reelAcceleration(speed, away) * (hero.both ? PULL.two : PULL.one) * FEEL.reel * ease(hero);
  const held = hero.input.y < 0 ? 1 - AIR.brake * FEEL.control : 1;
  hero.push.addScaledVector(pull, strength * held * TICK);
}

export function weighDown(hero) {
  const { slack, one, two } = CABLE.weight;
  hero.push.addScaledVector(UP, -(hero.input.reel ? (hero.both ? two : one) : slack) * TICK);
}

// Left and right alone only lean the pull. Together with forward or back they push too, and pulling back mirrors them,
// like steering a car in reverse.
export function steerOnCable(hero) {
  const { x, y } = hero.input;
  if (!y) return;
  const look = dir(flat(hero.input.look)), way = dir(look.clone().addScaledVector(rightOf(look), x)).multiplyScalar(y);
  const { full, fade } = STEER.cable, share = clamp01(full - hero.vel.dot(way) / fade);
  hero.push.addScaledVector(way, AIR.push * FEEL.control * (hero.input.reel ? 1 : AIR.free) * share * TICK);
}
