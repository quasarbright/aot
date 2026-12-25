// The two hooks: aiming, throwing, holding on and coming back.
import { V, dir, flat } from '../math.js';
import { HOOKABLE } from '../world.js';
import { TICK, HOOK, LIMIT } from '../config.js';
import { AIM } from './tuning.js';

const TRAVEL = HOOK.speed * TICK;

export const newHook = () => ({ state: 'idle', target: null, length: 0, max: 0, normal: null, titan: null, kind: 0 });

// Faster heroes reach further, the more so the more they look along the way they fly.
export function reach(hero, look) {
  const level = dir(flat(look));
  return LIMIT.hookRange + AIM.perSpeed * Math.abs(level.x * hero.vel.x + level.z * hero.vel.z);
}

// ---- aiming

export function aimHooks(hero) {
  const { look, eye, snap } = hero.input, range = hero.hookRange(look);
  const snapped = snap ? hero.snapAim(range) : null;
  hero.snappedTo = snapped ? snapped.hit.titan : null;
  hero.snappedNeck = !!snapped?.neck;
  const aside = dir(V(-look.z, 0, look.x));
  hero.aim = [-1, 1].map((sign) => {
    const from = eye.clone().addScaledVector(aside, sign * AIM.apart);
    const hit = snapped ? snapped.hit : hero.world.raycast(from, look, AIM.reach, HOOKABLE);
    if (!hit) return { ok: false, inRange: false, snapped: false, point: null, dist: Infinity };
    const dist = hit.point.distanceTo(hero.pos);
    return {
      ok: true, inRange: dist <= range && (snapped || hit.dist <= range), snapped: !!snapped, dist,
      point: hit.point, titan: hit.titan ?? null, bone: hit.bone, normal: hit.normal, kind: hit.kind,
    };
  });
}

// ---- throwing and holding on

// While they pick themselves up from a landing or stick to a wall, the hero's hands aren't free.
const busy = (hero) => hero.landing?.kind === 'soft' || (!!hero.thump && !hero.thump.leaving);

// A slash that needs the hooks out of the way.
export const cutting = (hero) => hero.attacking && hero.slashDrops;

// Only what holds: a hook still on its way flies on.
export function letGoOfAll(hero) {
  hero.hooks.forEach((hook, i) => { if (hook.state === 'attached') hero.releaseHook(i); });
}

// Lets go of what the player let go of and of what isn't there anymore, and throws what they ask for.
export function useHooks(hero) {
  hero.hooks.forEach((hook, i) => {
    const held = !!hero.input.hooks[i], fresh = held && !hero.heldBefore[i], free = !busy(hero);
    if (fresh || !held) hero.slipped[i] = null;
    if (hook.state === 'attached' && ((free && !held) || hook.titan?.gone)) hero.releaseHook(i);
    if (hook.state === 'idle' && free && held && !cutting(hero)) fire(hero, hook, i, fresh);
  });
}

export function moveHooks(hero) {
  hero.hooks.forEach((hook, i) => {
    if (hook.state === 'flying' || hook.state === 'attached') follow(hero, hook, i);
    if (hook.state === 'flying') fly(hero, hook, i);
    else if (hook.state === 'attached') hook.length = hook.target.distanceTo(hero.pos);
    else if (hook.state === 'returning') comeBack(hero, hook);
  });
}

function fire(hero, hook, i, fresh) {
  const aim = hero.aim[i];
  if (!aim.ok || !aim.inRange) { if (fresh) hero.emit('nohook', { side: i }); return; }
  if (hero.slipped[i] && !clearOfSlip(hero, aim, hero.slipped[i])) return;
  Object.assign(hook, { state: 'flying', target: aim.point.clone(), length: 0, normal: aim.normal, titan: aim.titan, kind: aim.kind });
  hook.bone = aim.bone;
  hook.local = aim.titan ? aim.titan.toLocal(aim.bone, aim.point) : null;
  hero.emit('fire', { side: i });
}

// After a wall run let go of a cable, that hook only takes a spot well ahead of the way it's sending the hero.
function clearOfSlip(hero, aim, way) {
  return aim.dist > AIM.slippedNear && dir(aim.point.clone().sub(hero.pos)).dot(way) > AIM.slippedFacing;
}

// A hook in a giant moves with it, and lets go when the giant is gone.
function follow(hero, hook, i) {
  if (!hook.titan) return;
  if (hook.titan.gone) hero.releaseHook(i);
  else hook.target.copy(hook.titan.toWorld(hook.bone, hook.local));
}

// What the hero moves toward the target comes off the tip's own way, so chasing a hook doesn't slow it down.
function fly(hero, hook, i) {
  const offset = hook.target.clone().sub(hero.pos), distance = offset.length();
  hook.length += TRAVEL - hero.vel.dot(dir(offset)) * TICK;
  if (hook.length < distance) return;
  Object.assign(hook, { state: 'attached', length: distance, max: distance });
  hero.slipped[i] = null;
  if (!hero.wallRun) hero.wallUsed = null;
  hero.emit('attach', { side: i, point: hook.target.clone(), normal: hook.normal, titan: hook.titan, kind: hook.kind });
}

function comeBack(hero, hook) {
  hook.length = Math.min(hook.length, hook.target.distanceTo(hero.pos)) - TRAVEL;
  if (hook.length <= 0) Object.assign(hook, newHook());
}

export function comeAllBack(hero) { for (const hook of hero.hooks) if (hook.state === 'returning') comeBack(hero, hook); }
