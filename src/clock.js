// Turns uneven screen frames into even physics steps, so a run goes the same at every refresh rate.
import { TICK } from './config.js';

export const LONGEST = 0.1; // a frame longer than this slows the game down instead of jumping ahead

export class Clock {
  constructor() { this.reset(); }
  reset() { this.left = 0; this.held = 0; }
  // Stops time for a moment on a hit. It comes out of the same clock, so it lasts as long at any refresh rate.
  hold(seconds) { this.held = Math.max(this.held, seconds); }
  // Runs `step(at)` once for each step that has come due. `at` is that step's own moment, in seconds on the
  // same clock as `now`, so a key press counts from when it happened and not from when the screen drew.
  advance(dt, now, step) {
    this.left += Math.min(LONGEST, dt);
    for (;;) {
      const wait = Math.min(this.held, this.left); this.held -= wait; this.left -= wait;
      if (this.held > 1e-9 || this.left < TICK - 1e-9) break;
      this.left -= TICK; step(now - this.left);
    }
    this.left = Math.max(0, this.left);
  }
  get part() { return Math.min(1, this.left / TICK); } // how far the picture is from the last step to the next
}
