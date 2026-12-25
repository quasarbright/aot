// Turns uneven screen frames into even physics steps, so a run goes the same at every refresh rate.
import { TICK } from './config.js';

export const LONGEST = 0.1; // a frame longer than this slows the game down instead of jumping ahead

export class Clock {
  constructor() { this.left = 0; }
  reset() { this.left = 0; }
  // Runs `step(at)` once for each step that has come due. `at` is that step's own moment, in seconds on the
  // same clock as `now`, so a key press counts from when it happened and not from when the screen drew.
  advance(dt, now, step) {
    this.left += Math.min(LONGEST, dt);
    while (this.left >= TICK - 1e-9) { this.left -= TICK; step(now - this.left); }
    this.left = Math.max(0, this.left);
  }
  get part() { return Math.min(1, this.left / TICK); } // how far the picture is from the last step to the next
}
