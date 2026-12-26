// Draws less on a machine that can't keep up. It takes one step down at a time and goes back up if that didn't help,
// as on a phone saving its battery, which holds every page to 30 frames a second however little there is to draw.
import { lerp } from './math.js';

const SLOW = 1 / 48, ENOUGH = 0.6, SETTLE = 90, HELPED = 0.93, AGAIN = 60; // frames longer than SLOW count, in s; frames to wait before judging a step; what's left of a frame's time if it helped; seconds until it may try again
const EASY = 45, LONG = 0.007; // with the new look's glow: seconds without slow frames before it tries a step back up, and how slowly it makes up its mind (about 2 s of mostly slow frames)
// Sharpness (pixels drawn per screen pixel), and how many frames each picture of the shadows lasts. With `glow` there's one more step: the glow goes off, once the picture is down to a pixel per screen pixel or so.
export function levels(ratio, phone, glow = false) {
  const list = [{ ratio, shadows: 1 }]; for (let r = ratio * 0.8; r > (phone ? 0.9 : 0.6); r *= 0.8) list.push({ ratio: Math.max(phone ? 1 : 0.7, r), shadows: phone && r < 1.4 ? 2 : 1 }); if (!glow) return list;
  const i = Math.max(1, list.findLastIndex((l) => l.ratio > 0.95)); return [...list.slice(0, i + 1).map((l) => ({ ...l, bloom: true })), ...list.slice(i).map((l) => ({ ...l, bloom: false }))];
}
export class Pace {
  constructor(list) { this.list = list; this.at = 0; this.slow = 0; this.mean = 1 / 60; this.test = null; this.rest = 0; this.glow = 'bloom' in list[0]; this.easy = 0; this.top = 0; }
  get now() { return this.list[this.at]; }
  fresh() { this.top = 0; } // a new run may try again what was too much for the last one
  // Takes how long the last frame lasted. True when `now` has changed.
  frame(dt) {
    this.slow = lerp(this.slow, dt > SLOW ? 1 : 0, this.glow ? LONG : 0.02); this.mean = lerp(this.mean, dt, 0.04); this.easy = dt > SLOW ? Math.max(0, this.easy - 3) : this.easy + dt;
    if (this.test) {
      if (--this.test.left > 0) return false; const { before, up, bad } = this.test, helped = this.mean < before * HELPED; this.test = null;
      if (up) { if (this.easy > bad) return false; this.at++; this.top = this.at; this.slow = 0; return true; } // it slowed down again: back, and it stays there for this run
      this.slow = 0; if (helped) return false; this.at--; this.rest = AGAIN; return true;
    }
    if (this.glow && this.at > this.top && this.easy > EASY) { this.at--; this.easy = 0; this.slow = 0; this.test = { before: this.mean, left: SETTLE * 2, up: true, bad: 1 }; return true; }
    if ((this.rest -= dt) > 0 || this.slow < ENOUGH || this.at === this.list.length - 1) return false;
    this.easy = 0; this.test = { before: this.mean, left: SETTLE }; this.at++; return true;
  }
}
