// The tutorial: one thing at a time on the main street, each done once you've really done it. No drawing here.
// `line` is a list of words and keys: a string is text, { key } is an action whose key the player can change.
import { V } from './math.js';
import { BURST } from './config.js';

const START = V(0, 1.03, 184), GIANT = V(0, 0, 70); // the giant stands down the street with its back to you
export const DONE = 'Giants never stop coming, and they turn around and grab. Stay behind them, burst away from their hands, and score all you can.';
const PULL = 6, SWINGS = 3, COAST = 0.6, STUCK = 25, LINGER = 1.6; // `LINGER` outlasts the wait between bursts, so the next lesson's first try always counts
const k = (key) => ({ key });

// Why a double tap didn't become a burst.
export const SLIPS = {
  slow: 'Too slow. Tap twice, fast.',
  ground: 'You can only burst in the air. Hook something first.',
  empty: 'Out of gas. Wait a moment.',
};

const pull = (side) => ({
  start(t) { t.from = null; },
  tick(t, g) {
    const h = g.player.hooks[side]; if (h.state !== 'attached') { t.from = null; return; }
    t.from ??= g.player.pos.clone(); if (t.from.distanceTo(g.player.pos) > PULL) t.done();
  },
});
const burst = (key, name) => ({
  id: `burst-${key}`, tap: name,
  line: ['In the air, tap', k(name), `twice, fast, to burst ${name}`],
  start(t) { t.taps = 0; t.tapAt = -9; t.slip = t.slipAt = null; t.tried = false; },
  tick(t, g, input, events) {
    const now = g.time, late = BURST.doubleTap + 0.01;
    if (events.some((e) => e.type === 'burst' && e.key === key)) { t.taps = 2; t.slip = null; t.done(); return; }
    for (const tap of input.taps || []) if (tap === key) {
      t.tried = true; // until then the keys play the rhythm by themselves
      const gap = now - t.tapAt; t.tapAt = now; t.slipAt = null;
      if (gap > late) { t.taps = 1; t.slip = gap < 1 ? 'slow' : null; } // late, but it still counts as a first tap
      else { t.taps = 0; t.slip = g.player.grounded ? 'ground' : g.player.tank <= 1 ? 'empty' : null; }
    }
    if (t.slip) t.slipAt ??= now; else t.slipAt = null;
    if (t.taps === 1 && now - t.tapAt > late) t.taps = 0;
  },
});

export const STEPS = [
  { id: 'left', line: ['Aim at a house and hold', k('hookL'), 'to hook it'], ...pull(0) },
  { id: 'right', line: ['Now hold', k('hookR'), 'for your other hook'], ...pull(1) },
  { id: 'chain', line: ['Let go to keep your speed. Hook again before you land.'], of: SWINGS,
    start(t) { t.count = 0; },
    tick(t, g, input, events) {
      if (g.player.grounded) t.count = 0;
      t.count += events.filter((e) => e.type === 'attach').length; if (t.count >= SWINGS) { t.count = SWINGS; t.done(); }
    } },
  { id: 'stop', line: ['On a hook, hold', k('stop'), 'to stop the pull and swing'],
    start(t) { t.coast = 0; },
    tick(t, g, input) { const p = g.player; if (p.hooked && !p.grounded && !p.perched && t.stopped(input) && (t.coast += t.dt) > COAST) t.done(); } },
  burst('d', 'right'),
  burst('a', 'left'),
  { id: 'gas', line: [k('burstUp'), 'and', k('burstDown'), 'burst up and down. Every burst uses gas, and it refills by itself.'], start() {}, tick(t, g) { if (g.time - t.since > 5) t.done(0); } },
  { id: 'kill', giant: true, line: ['Come in from behind. Hold', k('slash'), 'and let go when the ring on its neck turns red.'],
    start() {}, tick(t, g, input, events) { if (events.some((e) => e.type === 'kill')) t.done(2.4); } },
];

export class Tutorial {
  // `stopped(input)` says whether the player is holding off the reel, whatever the controls call it.
  constructor(game, { stopped = (i) => i.stop ?? !i.reel, dt = 1 / 50 } = {}) {
    this.stopped = stopped; this.dt = dt; this.index = 0; this.finished = this.skipped = false; this.ending = null;
    game.spawning = false; game.titans.length = 0; game.player.reset(START); this.addGiant(game); this.enter(game);
  }
  get step() { return STEPS[this.index]; }
  get stuck() { return !this.finished && this.ending === null && this.now - this.since > STUCK; }
  // It stands still, never notices you and never strikes, even with its eyes or a heel cut. So there's no hurry and no way to lose.
  addGiant(g) {
    const t = this.giant = g.addTitan(GIANT.clone(), 0); t.roam = () => { t.speed = 0; }; t.tryBite = t.tryAttack = () => false;
    t.tickFlail = () => { t.speed = 0; if (t.blind <= 0) t.settle(); };
  }
  enter(g) { this.since = this.now = g.time; this.ending = null; if (this.step.giant && this.giant.dead) this.addGiant(g); this.step.start(this); }
  done(wait = LINGER) { if (this.ending === null) this.ending = this.now + wait; }
  skip() { if (this.ending === null) { this.skipped = true; this.done(0); } } // a skipped tutorial leaves the usual hints on

  // Call after each game step, with that step's input and events.
  tick(g, input, events) {
    if (this.finished) return; this.now = g.time;
    if (this.giant.gone) this.addGiant(g);
    if (this.ending === null) this.step.tick(this, g, input, events);
    if (this.ending === null || g.time < this.ending) return;
    if (this.index === STEPS.length - 1) this.finished = true; else { this.index++; this.enter(g); }
  }
}
