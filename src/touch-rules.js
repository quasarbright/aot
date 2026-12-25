// What fingers mean, apart from the screen they're on: hooks that stay out by themselves, arrows, taps and aiming.
import { clamp01 } from './math.js';
import { BURST } from './config.js';

export const TOUCH = {
  double: 0.3,            // two taps this close (s) throw both hooks
  grace: 0.25,            // a tap keeps trying this long, so one that came a moment early still catches
  tapTime: 0.4, tapMove: 16, slop: 4, // a finger down no longer, and moved no further (px), is a tap. Under `slop` it hasn't begun to aim
  burstTap: 0.36, burstHold: 0.26,     // two taps of an arrow: how far apart, and how long the first may last. A little kinder than on keys
  linger: 0.4,            // press jump this soon after an arrow and you keep going that way
  pure: 28,               // within this many degrees of an arrow it's that arrow alone, between two it's both
  settle: 0.05,           // on a wall, a thumb that slides onto Jump and stays this long jumps. Crossing over it is quicker
  gain: [3, 7], pace: [0.25, 1.4], // aiming, in mouse pixels per screen pixel, for a slow finger and a fast one (px per ms)
};

// Hooks on a touch screen stay out until you cut, or until the next one has caught.
export class Tether {
  constructor() { this.reset(); }
  reset() { this.want = [null, null]; this.taps = []; this.swap = null; this.last = -9; this.hand = 1; this.slash = false; }
  // The hooks you have stay through a pause. Everything else a finger had begun is dropped.
  pause() { this.taps.length = 0; this.slash = false; this.last = -9; }
  tap(t) { this.taps.push(t); }
  throw(i, again) { this.want[i] = { out: false, left: TOUCH.grace, again }; this.hand = i; }
  // Call before each step, up to that step's moment. Fills in input.hooks.
  step(p, input, at, dt) {
    this.missed = false;
    const cut = input.slashTap || this.slash && !input.slash; this.slash = input.slash;
    if (cut || p.grabbed || p.stun || p.dead) { this.want = [null, null]; this.swap = null; if (!cut) this.taps.length = 0; }
    this.want.forEach((w, i) => {
      if (!w || w.again) return; const s = p.hooks[i].state;
      if (s === 'flying' || s === 'attached') w.out = true;
      else if (w.out || s === 'idle' && (w.left -= dt) < 0) { this.want[i] = null; this.missed ||= !w.out; } // it came loose, or there was nothing to catch
    });
    if (this.swap !== null && !this.want[1 - this.swap]) this.swap = null; // the new one missed, so the old one stays
    if (this.swap !== null && p.hooks[1 - this.swap].state === 'attached') { this.want[this.swap] = null; this.swap = null; }
    while (this.taps.length && this.taps[0] <= at) this.tapped(p, this.taps.shift());
    input.cutDrops = true; input.hooks = this.want.map((w) => { if (!w) return false; if (w.again) { w.again = false; return false; } return true; });
  }
  tapped(p, t) {
    const busy = (i) => p.hooks[i].state === 'flying' || p.hooks[i].state === 'attached', twice = t - this.last <= TOUCH.double; this.last = twice ? -9 : t;
    const reach = (i) => p.aim[i].ok && p.aim[i].inRange; let other = !twice && busy(0) !== busy(1) ? +busy(0) : 1 - this.hand; // the free hand, or else the one that didn't throw last
    if (!twice && !reach(other) && reach(1 - other)) other = 1 - other; // each arm only reaches so far across you
    if (twice) { // the first tap threw one hook already. An old one that can't follow is let go once the new one catches
      if (busy(other) && !reach(other)) return; this.swap = null; return this.throw(other, busy(other));
    }
    if (busy(0) && busy(1) && !reach(other)) return; // nothing to catch, so hold on to what you have
    this.throw(other, busy(other)); this.swap = busy(1 - other) ? 1 - other : null;
  }
}

// The arrows, from where the thumb is around the middle of the pad. Empty in the middle.
export function arrows(x, y, dead) {
  if (Math.hypot(x, y) < dead) return []; const a = Math.atan2(x, -y) * 180 / Math.PI, near = (to) => Math.abs(((a - to + 540) % 360) - 180) < 90 - TOUCH.pure, off = (to) => Math.abs(((a - to + 540) % 360) - 180);
  return [['forward', 0], ['right', 90], ['back', 180], ['left', -90]].filter(([, to]) => near(to)).sort((p, q) => off(p[1]) - off(q[1])).map(([id]) => id);
}

// Whether this press of an arrow is the second of a pair. `quick` pairs already count by the game's own rule for keys.
export class Pairs {
  constructor() { this.first = null; }
  down(id, t) { const f = this.first, pair = !!f && f.id === id && t - f.at <= TOUCH.burstTap && f.held <= TOUCH.burstHold; this.first = pair ? null : { id, at: t, held: 9 }; return pair ? (t - f.at <= BURST.doubleTap && f.held <= BURST.quickTap ? 'quick' : 'slow') : null; }
  up(t) { if (this.first && this.first.held === 9) this.first.held = t - this.first.at; }
}

// A slow finger aims finely, a fast one turns you round.
export function aimGain(speed) { const [a, b] = TOUCH.gain, [from, to] = TOUCH.pace; return a + (b - a) * clamp01((speed - from) / (to - from)); }
