// The numbers only the movement uses. The ones the rest of the game shares are in ../config.js.
// Meters, seconds, m/s and degrees throughout. A "share" is a part of the whole per step.

export const BODY = {
  standing: 1.025, // from the soles to the middle of the body
  footing: 1.1, // standing for sure when the ground is this close
  rim: 1.5, // up to here, a foot on something nearby is enough
  feet: 0.25, // how far around the body a foot can find ground
  footReach: 1.2,
  flight: [{ y: -0.72, r: 0.32 }, { y: -0.2, r: 0.32 }, { y: 0.35, r: 0.28 }],
  upright: [{ y: -0.2, r: 0.2 }, { y: 0.35, r: 0.25 }],
  stride: 0.25, // the body moves in pieces no longer than this, so it can't skip through a wall
};

export const RUN = {
  settle: 1, // this close to the wanted speed, just take it
  start: 0.1, slow: 0.04, stop: 0.2,
  flatGround: 0.99, // steeper than this, the run follows the slope
  lookDown: 2,
  turnedAway: 135, // landing this far from the way they flew keeps no speed
};

export const LANDING = {
  heard: 3, // falling slower than this makes no sound
  hard: 20, flat: 35, // falling faster than this hurts
  soft: 0.36, stagger: 1.2, lie: 0.8,
  level: 20,
};

export const SLIDE = {
  share: { along: 0.0275, across: 0.0375, back: 0.06 },
  along: 60, across: 120, // how far the body may be turned for each of those
  brakeAt: 120,
  coastAt: 0.9, // cosine
  turn: 120, // degrees a second the body turns until it's straight
  rise: 0.45, riseShare: 0.25,
};

export const JUMP = {
  standing: { lift: 0.14, kick: 0.327, over: 0.42 },
  running: { lift: 0.23, kick: 0.308, over: 0.82 },
  sliding: { lift: 0, kick: 0, over: 0.3 },
};

export const STEER = {
  push: 25, // on top of AIR.push
  offHook: 48, // the keys' top speed right after letting go of a cable
  pullingBack: -0.2, // cosine
  cable: { full: 1.25, fade: 48 }, // the push on a cable: all of it at first, none at 1.25 x 48
};

export const TAP_SLACK = 0.01; // so that a tap of exactly the longest time doesn't hang on rounding

export const CABLE = {
  payOut: 1, // how much slack the ground and a wall give at most
  overshoot: 0.6, // how far a tight cable pulls back in one step
  weight: { slack: 15, one: 6, two: 4 },
  drag: { height: 2.5, keep: 0.99 ** (60 / 50) }, // 1% per 60th of a second,
};

export const PULL = {
  strongest: 45,
  fast: 20, // where the strong pull from a standstill would be gone
  cruise: { least: 1, extra: 8.2, from: 12, to: 60 }, // what a fast hero still gets
  perDegree: 0.125,
  one: 2.7, two: 3.15,
  lean: { one: 0.21, two: 0.15, rate: 3 }, // a third of a second counts in full
  fullEase: 0.75, // FEEL.reel at which the gentle start counts fully
};

// How much of the speed across the pull is left after each step of reeling.
export const BLEED = { level: { one: 0.97, two: 0.92 }, vertical: { one: 0.97, two: 0.925 }, turn: 0.0019634955 };

export const AIM = { apart: 0.05, reach: 500, perSpeed: 0.5, slippedNear: 6, slippedFacing: 0.3 };

export const WALLS = {
  feet: 0.7, // how far below the middle of the body the feelers start
  ahead: 0.9375, aside: 1.25,
  steepest: 0.5, // the normal's height, up or down, of what still counts as a wall
};

export const THUMP = { angle: 20, speed: 0.4, dive: 0.7, steps: 28, fall: 12, turn: 5, wait: 16, out: 3, up: 3 };

export const HANG = { reach: 1, still: 3, stillSteps: 9, settle: 10, drag: 0.01 };

export const FACING = {
  turn: 5, dash: 20,
  overhead: 0.01, // a hook this straight above or below gives no way to turn to
  withSpeed: 0.1, // how much of the velocity counts while looking at a hook
  roll: { base: 37.5, share: 0.5, most: 75, low: 1, lowShare: 0.33, dead: 1.5 },
};

export const KNOCKED = { lift: 0.15, soonest: 0.15, fall: 20, drag: 0.15 };
export const DODGE = { rate: 1.4925, end: 0.4, turnFrom: 1 };
