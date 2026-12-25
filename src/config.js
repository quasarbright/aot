// Every number that decides how the game feels. The values come from the reference game
// (docs/reference.md lists them side by side). Units are meters, seconds and degrees.

export const TICK = 1 / 50;          // physics step
export const FRAME = 60;             // frame rate assumed for the reference's per-frame rules
export const GRAVITY = 13;

export const SPEED = {
  run: 10, idleJump: 7, runJump: 8,
  reelDouble: 3.15, reelSingle: 2.7,                       // multiply the acceleration curve
  reelGravDouble: 4, reelGravSingle: 6, reelGravBrake: 15, // downward pull while hooked
  burst: 35,
};

export const LIMIT = {
  horizontal: 60, vertical: 50, freeGas: 25,
  hookRange: 70, burstCooldown: 0.75, takeOffHeight: 1,
};

export const REEL_CURVE = { max: 45, quadratic: 3, linear: 0.25 };

// How hard gas pulls on a hook, and how much the movement keys change your speed while you gas.
// The gym's feel page changes these two while you fly.
export const FEELS = [
  { name: 'As It Was', reel: 1, control: 0 },
  { name: 'Softer', reel: 0.75, control: 0 },
  { name: 'Softer, More Control', reel: 0.75, control: 1 },
];
export const FEEL = { ...FEELS[2] };
export const EASE = { time: 0.3, from: 0.45 };  // a softer reel also starts gently: this share of the pull at first, all of it after `time`
export const AIR = { push: 11, brake: 0.3, steer: 1, free: 0.5, bend: 45 }; // keys while gassing on a hook: extra push, how much of the pull S takes off, how much wider A and D bend the path, the share of the push without a hook or while you hold the reel, and how many degrees a second the keys turn your path in free air

// Wall running, wall jumps and the knee slide. These are ours: the reference has only a plain wall slide.
export const RUNWALL = {
  start: 8, stop: 5, reach: 1, gap: 0.5, minHeight: 1.6, away: 0.35, // how fast to catch a wall, and `away` is how far off it you may steer
  steep: 1.2, // you run up when you hit it more head-on than this, along it otherwise
  keep: 0.97, drag: 0.996, cruise: 12, pop: 2.5, light: 0.1, heavy: 0.9, time: 1.8, // along: most of your speed kept, gravity light at first
  lift: 0.45, hop: 7, climb: 18, climbGravity: 1.25, vault: 5, // up: your speed turned into height, then it runs out
  topJump: 30, // a wall jump only adds speed up to here, so bouncing between two walls never beats the hooks
  touch: 0.4, towLift: 0.62, towClimb: 28, tow: 16, towTop: 34, // reeling into a wall: how close counts as touching it, how much speed turns upward, and how much the cable adds
  grace: 0.2, push: 2, off: 9, up: 7.5, hopUp: 8.5, hopOut: 2, flipOut: 14, flipUp: 8.5, flipTime: 0.7,
  pace: { side: [4.8, 2.6, 3.8], up: [3.6, 2, 3.4] }, // steps: meters each, and the fewest and most a second
};
export const KNEE = { start: 19, end: 11.5, steer: 50 }; // landing this fast slides you on your knees down to a run

export const HOOK = { speed: 250 };
// Hooks snap a little: to the neck, or else to any part of a giant, when you aim this many degrees off it, and no more than this many meters. With a building in reach under the crosshair, the `wall` pair is used for the body. `keep` holds on a bit longer so it doesn't flicker.
export const SNAP = { neck: 4, neckMost: 2.2, body: 3, bodyMost: 1.5, wall: 1.5, wallMost: 0.5, keep: 1.35 };

export const BURST = { tank: 100, drain: 110, refill: 75, refillDelay: 1.5, doubleTap: 0.2 };

export const JUMP = { idleDelay: 0.327, runDelay: 0.308, idleTime: 0.42, runTime: 0.82 };

export const LAND = { soft: 0.36, hard: 1.2, hardSpeed: 20, fallSpeed: 35, down: 0.8, rise: 1.2 };

export const SLASH = {
  minHeight: 1.25,
  releaseTime: 0.32,       // how long the cut itself lasts
  napeFrames: 21, kneeFrames: 14, evadeFrames: 6, // how early you can let go, in 60ths of a second
  late: 0.2, lateReach: 9, // and how late: this long after the closest point of a good pass, and this far from it
  eyeFrames: 14, evadeGap: 0.5, // no hand cut if you slashed just before, so mashing doesn't work
  napeSpeed: 17, kneeSpeed: 15,
  range: 30,
};

// How good a kill was: speed, a clean line, clean timing, and whether the titan knew about you.
export const RANK = { speed: [17, 50], share: { speed: 0.4, line: 0.25, timing: 0.2, danger: 0.15 }, iced: 0.5, shattered: 0.8, hold: { melted: 0.04, iced: 0.07, shattered: 0.12, cut: 0.025 } };

export const CAMERA = {
  fov: 60, fovExtra: 10, near: 3, far: 8, trail: 0.58, offsetX: 0.55, offsetY: 0.4, pitchMax: 80,
  degreesPerPixel: 0.1,
};

export const TITAN = {
  reach: 7.1, chaseSpeed: 6, wanderSpeed: 5,
  pace: 0.75, turnTime: 1.16, // everything a titan does with its body runs at this much of the reference's speed: they're giants
  windup: 0.3, commit: 0.55, // an extra moment to see it coming; then the hand goes for one place, so a late dodge beats it
  attackCooldown: 1.5, turnCooldown: 2, walkCooldown: 2, lead: 0.85, // aims at where you'll be this long after the reach begins
  alertLimit: 50, forgetHidden: 3.3, forgetBlocked: 4.2, // how it notices and forgets you
  handHeals: 15, kneeHeals: 30,
  eatTime: 5.417 * 0.85, eatFast: 2.6, // a grab you can't break ends sooner
  biteWindup: 0.5, biteCooldown: 1.5, bitePath: 2, // head back and mouth open, then it snaps
  swipeEnd: 0.95, swipeGap: 0.8, // a blind swing catches you from half a second in until here
  clutch: 1.2, flail: 7, // after an eye cut: holding its face, then swinging blind
};

// Giants come faster the longer you last. Each list is [seconds into the run, value], straight lines between.
export const SPAWN = {
  start: 3, apart: 60, // how many are in town when you begin, and the room between them
  wait: [[0, 18], [360, 7], [720, 4]], alive: [[0, 4], [360, 8], [600, 10]],
  few: [[0, 1], [120, 2], [300, 3]], soon: 4, // with fewer than this many left to fight, the next is never further off than `soon`
  rest: { from: 90, every: 90, time: 20 }, // breathers, when nobody arrives
  clear: 60, inView: 0.5, far: 100, // never closer than `clear` or in plain view; if every way in is in view, one past `far`
};
