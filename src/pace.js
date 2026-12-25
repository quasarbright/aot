// Draws less on a machine that can't keep up. It takes one step down at a time and goes back up if that didn't help,
// as on a phone saving its battery, which holds every page to 30 frames a second however little there is to draw.
import { lerp } from './math.js';

const SLOW = 1 / 48, ENOUGH = 0.6, SETTLE = 90, HELPED = 0.93, AGAIN = 60; // frames longer than SLOW count, in s; frames to wait before judging a step; what's left of a frame's time if it helped; seconds until it may try again
// Sharpness (pixels drawn per screen pixel), and how many frames each picture of the shadows lasts.
export function levels(ratio, phone) {
  const list = [{ ratio, shadows: 1 }]; for (let r = ratio * 0.8; r > (phone ? 0.9 : 0.6); r *= 0.8) list.push({ ratio: Math.max(phone ? 1 : 0.7, r), shadows: phone && r < 1.4 ? 2 : 1 }); return list;
}
export class Pace {
  constructor(list) { this.list = list; this.at = 0; this.slow = 0; this.mean = 1 / 60; this.test = null; this.rest = 0; }
  get now() { return this.list[this.at]; }
  // Takes how long the last frame lasted. True when `now` has changed.
  frame(dt) {
    this.slow = lerp(this.slow, dt > SLOW ? 1 : 0, 0.02); this.mean = lerp(this.mean, dt, 0.04);
    if (this.test) {
      if (--this.test.left > 0) return false; const helped = this.mean < this.test.before * HELPED; this.test = null; this.slow = 0;
      if (helped) return false; this.at--; this.rest = AGAIN; return true;
    }
    if ((this.rest -= dt) > 0 || this.slow < ENOUGH || this.at === this.list.length - 1) return false;
    this.test = { before: this.mean, left: SETTLE }; this.at++; return true;
  }
}
