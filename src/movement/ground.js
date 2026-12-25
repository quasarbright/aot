// On the ground: running, landing, getting hurt by a landing, sliding on the knees and jumping.
import { V, flat, dir, angle, clamp01, rightOf, rotateTowards, lookRotation, THREE } from '../math.js';
import { TICK, SPEED, KNEE } from '../config.js';
import { turnTo } from './facing.js';
import { alongGround, levelSpeed } from './body.js';
import { RUN, LANDING, SLIDE, JUMP } from './tuning.js';

const { degToRad } = THREE.MathUtils;

// ---- landing

// The first step on the ground.
export function land(hero) {
  const speed = levelSpeed(hero.vel), way = hero.flight.clone(), fall = hero.falling;
  if (fall > LANDING.heard) hero.emit('land', { fall });
  if (speed >= KNEE.start) return startSlide(hero, way, speed);
  hero.runSpeed = speed * clamp01(1 - angle(flat(hero.forward), way) / RUN.turnedAway);
  if (!hero.moving && !hero.jump && !hero.hooked) {
    hero.landing = { kind: fall > LANDING.flat ? 'fall' : fall > LANDING.hard ? 'hard' : 'soft', t: TICK };
  }
}

const RECOVERY = { soft: LANDING.soft, hard: LANDING.stagger, fall: LANDING.lie, rise: LANDING.stagger };

export function recover(hero) {
  const { landing } = hero;
  if (!landing) return;
  if (!hero.grounded || hero.hooked) { hero.landing = null; return; }
  landing.t += TICK;
  const over = landing.t >= RECOVERY[landing.kind] - 1e-9;
  if (landing.kind === 'fall') {
    if (over || hero.moving || hero.input.jumpPressed) hero.landing = { kind: 'rise', t: 0 };
  } else if (over) hero.landing = null;
}

// ---- running

export function run(hero) {
  const goal = hero.moving && !hero.locked ? SPEED.run : 0, missing = goal - hero.runSpeed;
  if (Math.abs(missing) <= RUN.settle) hero.runSpeed = goal;
  else hero.runSpeed += missing * (goal === 0 ? RUN.stop : hero.runSpeed >= SPEED.run ? RUN.slow : RUN.start);
  hero.vel = alongGround(hero, dir(flat(hero.forward))).clone().multiplyScalar(hero.runSpeed);
}

// ---- sliding on the knees

// `slide` keeps going while they get up again, with `rise` counting down.
function startSlide(hero, way, speed) {
  const off = angle(flat(hero.forward), way);
  hero.slide = { way, fresh: true, turned: off <= SLIDE.along ? 'along' : off <= SLIDE.across ? 'across' : 'back', rise: 0 };
  hero.runSpeed = speed;
}

// Jumping off a slide, the knees touch the ground once more. Fast enough, that's a slide again.
export function jumpOffSlide(hero) {
  const { way } = hero.slide;
  hero.slide = null;
  if (hero.runSpeed >= KNEE.start) startSlide(hero, way, hero.runSpeed);
}

export function slideOn(hero) {
  const { slide } = hero, share = SLIDE.share[slide.turned];
  if (slide.fresh) hero.emit('slide', { speed: hero.runSpeed });
  if (slide.rise) {
    slide.rise -= TICK;
    if (slide.rise <= 0) { hero.slide = null; return run(hero); }
    easeSlide(hero, hero.moving, share * SLIDE.riseShare);
  } else if (!slide.fresh && hero.runSpeed <= KNEE.end) {
    slide.rise = SLIDE.rise - TICK;
    easeSlide(hero, true, share * SLIDE.riseShare);
  } else easeSlide(hero, hero.moving || !slide.fresh, share * steerSlide(hero, slide));
  if (slide.rise) hero.runSpeed = Math.max(SPEED.run, hero.runSpeed);
  slide.fresh = false;
  turnStraight(hero, slide);
  hero.vel = alongGround(hero, slide.way).clone().multiplyScalar(hero.runSpeed);
}

// Slows down toward a run. Landing or getting up without a key held, the brake is as hard as if they wanted to stand.
function easeSlide(hero, toRun, share) {
  const goal = toRun ? SPEED.run : 0, missing = goal - hero.runSpeed;
  hero.runSpeed = Math.abs(missing) <= RUN.settle ? goal : hero.runSpeed + missing * share;
}

// Turns the slide toward the keys, and says how much harder or softer it brakes because of them.
function steerSlide(hero, slide) {
  if (!hero.moving) return 1;
  if (angle(hero.wish, slide.way) > SLIDE.brakeAt) return KNEE.brake;
  const coasting = hero.wish.dot(slide.way) > SLIDE.coastAt;
  slide.way = rotateTowards(slide.way, hero.wish, degToRad(KNEE.steer * TICK));
  return coasting ? KNEE.coast : 1;
}

// The body settles along the slide, across it or backward, whichever it landed closest to.
function turnStraight(hero, slide) {
  let goal = slide.way.clone();
  if (slide.turned === 'back') goal.negate();
  if (slide.turned === 'across') { goal = rightOf(goal); if (goal.dot(hero.forward) < 0) goal.negate(); }
  turnTo(hero, goal, SLIDE.turn);
}

// ---- jumping

// Returns what kind of jump starts, if one does.
export function askForJump(hero) {
  if (!hero.input.jumpPressed || !hero.grounded || hero.jump || hero.landing) return null;
  hero.jumpUsed = true;
  const kind = hero.slide ? 'sliding' : hero.moving ? 'running' : 'standing';
  hero.jump = { t: 0, fired: false, kind };
  return kind;
}

// Winds up, kicks off and runs out.
export function tickJump(hero) {
  const { jump } = hero;
  if (!jump) return;
  const { kick, over } = JUMP[jump.kind];
  jump.t += TICK;
  if (!jump.fired && jump.t >= kick) {
    jump.fired = true;
    if (!(jump.kind === 'standing' && hero.hooked)) {
      hero.vel.y += jump.kind === 'standing' ? SPEED.idleJump : SPEED.runJump;
      hero.emit('jump');
    }
  }
  if (jump.t >= over || (jump.fired && hero.hooked)) hero.jump = null;
}

export const feetLeft = (jump) => jump && jump.t > JUMP[jump.kind].lift;
