// The tutorial: one thing at a time on the main street, each done once you've really done it. No drawing here.
// `line` is a list of words and keys: a string is text, { key } is an action whose key the player can change.
import { V } from './math.js';
import { BURST } from './config.js';

const START = V(0, 1.03, 184), PLACES = [V(0, 0, 70), V(0, 0, 112), V(0, 0, 28)]; // the giant stands down the street with its back to you, and another takes a free place if you kill it early
export const DONE = 'Giants never stop coming, so score all you can. Faster, cleaner cuts score more. Stay behind them, and burst away from their hands.';
const HOLD = 1, HOOKS = 3, APART = 8, COAST = 0.6, RUN = 0.35, LINGER = 1.1, REST = 1.6; // `REST` outlasts the wait between bursts, so the next lesson's first try always counts
const k = (key) => ({ key });

// Why a double tap didn't become a burst.
export const SLIPS = {
  slow: 'Too slow. Tap twice, fast.',
  ground: 'You can only burst in the air. Hook something first.',
  empty: 'Out of gas. Wait a moment.',
};

const hold = (side) => ({ start(t) { t.held = 0; }, tick(t, g) { t.held = g.player.hooks[side].state === 'attached' ? t.held + t.dt : 0; if (t.held > HOLD) t.done(); } });
const on = (test) => ({ start() {}, tick(t, g, input, events) { if (events.some((e) => test(e, t))) t.done(); } });

export const STEPS = [
  { id: 'left', line: ['Aim at a house and hold', k('hookL'), 'to hook it'], ...hold(0) },
  { id: 'right', line: ['Now hold', k('hookR'), 'for your other hook'], ...hold(1) },
  { id: 'air', line: ['Let go and you keep your speed. Steer in the air with', k('forward'), k('left'), k('back'), k('right'), 'and hook another house before you land.'], of: HOOKS,
    start(t) { t.count = 0; t.last = null; },
    tick(t, g, input, events) { // each hook has to land somewhere new
      if (g.player.grounded) { if (t.count) t.tell('You landed, so start again'); t.count = 0; t.last = null; }
      for (const e of events) if (e.type === 'attach' && !(t.last && t.last.distanceTo(e.point) < APART)) { t.count++; t.last = e.point.clone(); t.tell(null); }
      if (t.count >= HOOKS) { t.count = HOOKS; t.done(); }
    } },
  { id: 'stop', line: ['Hooks reel you in by themselves. Hold', k('stop'), 'to stop reeling and swing.'],
    start(t) { t.coast = 0; },
    tick(t, g, input) { const p = g.player; if (p.hooked && !p.grounded && !p.perched && t.stopped(input) && (t.coast += t.dt) > COAST) t.done(); } },
  { id: 'wallrun', line: ['Hook a house and keep holding', k('forward'), 'as you reach the wall to run on it'],
    start(t) { t.ran = 0; }, tick(t, g) { if (g.player.wallRun && (t.ran += t.dt) > RUN) t.done(0.8); } }, // short, so you can be told to jump while you're still up there
  { id: 'walljump', line: ['Run on a wall again, and press', k('jump'), 'to jump off it'], ...on((e) => e.type === 'walljump') },
  { id: 'burst', tap: 'right', line: ['In the air, tap', k('right'), 'twice, fast, to burst right. It works in every direction.'],
    start(t) { t.taps = 0; t.tapAt = -9; t.slip = t.slipAt = null; t.tried = false; },
    tick(t, g, input, events) {
      const now = g.time, late = BURST.doubleTap + 0.01, p = g.player;
      if (events.some((e) => e.type === 'burst' && e.key === 'd')) { t.taps = 2; t.slip = null; t.done(REST); return; }
      if (t.slip === 'ground' && !p.grounded || t.slip === 'empty' && p.tank > 1 || t.slip === 'slow' && now - t.slipAt > 2) t.slip = null; // no longer true
      for (const tap of input.taps || []) if (tap === 'd') {
        t.tried = true; // until then the keys play the rhythm by themselves
        const gap = now - t.tapAt; t.tapAt = now; t.slipAt = null;
        if (gap > late) { t.taps = 1; t.slip = gap < 1 ? 'slow' : null; } // late, but it still counts as a first tap
        else { t.taps = 0; t.slip = p.grounded ? 'ground' : p.tank <= 1 ? 'empty' : null; }
      }
      if (t.slip) t.slipAt ??= now; else t.slipAt = null;
      if (t.taps === 1 && now - t.tapAt > late) t.taps = 0;
    } },
  { id: 'gas', line: ['Only bursts use gas. A full bar is three, and it refills by itself. In the air, press', k('burstUp'), 'to burst up or', k('burstDown'), 'to burst down.'], ...on((e) => e.type === 'burst' && ['up', 'down'].includes(e.key)) },
  { id: 'dodge', giant: true, awake: true, line: ['A giant has seen you. Fly up to it, and burst away when it reaches for you.'],
    start(t) { t.dodged = false; },
    tick(t, g, input, events) { // a burst while it reaches, and then its hand closes on air
      const G = t.giant, reaching = G.state === 'attack' && G.swingTime <= 0.67; if (reaching && events.some((e) => e.type === 'burst')) t.dodged = true;
      if (g.player.grabbed) t.dodged = false; else if (t.dodged && !reaching) t.done();
    } },
  { id: 'hand', giant: true, awake: true, line: ['Let it catch you this once, then tap', k('slash'), 'fast to cut free before it eats you. A cut hand can’t grab.'], ...on((e, t) => e.type === 'evade' || e.type === 'escape' && t.giant.injured.L + t.giant.injured.R > 0) },
  { id: 'legs', giant: true, line: ['Now it has lost you. Get behind its legs, hold', k('slash'), 'and let go when the ring turns red. That drops it to a knee.'], ...on((e) => e.type === 'knee') },
  { id: 'eyes', giant: true, line: ['Cut its eyes the same way, from the front. That blinds it.'], ...on((e) => e.type === 'eyes') },
  { id: 'neck', giant: true, line: ['Only the back of the neck kills it. Come in from behind, hold', k('slash'), 'and let go when the ring turns red.'], start() {}, tick(t, g, input, events) { if (events.some((e) => e.type === 'kill')) t.done(2.4); } },
];

export class Tutorial {
  // `stopped(input)` says whether the player is holding off the reel, whatever the controls call it.
  constructor(game, { stopped = (i) => i.stop ?? !i.reel, dt = 1 / 50 } = {}) {
    this.stopped = stopped; this.dt = dt; this.index = 0; this.finished = this.skipped = false; this.ending = null;
    game.spawning = false; game.titans.length = 0; game.player.reset(START);
    // You can be caught, but it always lets go, and nothing kills you.
    game.die = () => {}; this.addGiant(game); this.enter(game);
  }
  get step() { return STEPS[this.index]; }
  get number() { return this.index + 1; }
  get total() { return STEPS.length; }
  get passed() { return this.ending !== null && !this.jumped; } // for the moment between doing it and the next lesson
  tell(words) { this.note = words; this.noteAt = this.now; }
  addGiant(g) {
    const clear = (p) => Math.min(g.player.pos.distanceTo(p), ...g.titans.map((t) => t.pos.distanceTo(p))), at = PLACES.find((p) => clear(p) > 25) || PLACES[0];
    this.giant = g.addTitan(at.clone(), 0); if (this.step.awake) this.wake(); else this.calm();
  }
  // It stands still, never notices you and never strikes, even with its eyes or a heel cut. Told who to forget, it turns its back on them first.
  calm(player = null) {
    const t = this.giant, away = player ? t.facing(player.pos) + Math.PI : 0, by = Math.atan2(Math.sin(away), Math.cos(away)); let left = Math.abs(by);
    t.alert = 0; t.path = null; t.tryBite = t.tryAttack = () => false; t.feel = () => {}; t.tickFlail = () => { t.speed = 0; if (t.blind <= 0) t.settle(); };
    t.roam = (p, others, dt) => { t.speed = 0; const turn = Math.min(left, 1.2 * dt); left -= turn; t.yaw += Math.sign(by) * turn; };
  }
  // It knows where you are and comes for you, with its hands only. Hang too high or too far and it still reaches, so there's always a hand to dodge.
  wake() {
    const t = this.giant; delete t.roam; delete t.tryAttack; t.notice = () => { t.alert = 100; };
    t.tryAttack = (p) => {
      if (Object.getPrototypeOf(t).tryAttack.call(t, p)) { if (['kick', 'stomp'].includes(t.attack.kind)) t.attack.kind = 'low'; return true; }
      const at = t.in(p.pos); if (t.clock.attack > 0 || t.state === 'kneel' || p.grabbed || p.evade || p.stun || at.z > -1 || Math.hypot(at.x, at.z) > 10) return false;
      t.attack = { kind: 'grab', side: at.x < 0 ? 'L' : 'R', aim: at, hit: false, kneeling: false }; t.go('attack'); t.emit('attack', { kind: 'grab' }); return true;
    };
  }
  enter(g) {
    this.since = this.now = g.time; this.ending = null; this.jumped = false; this.note = null; g.grip = 0;
    g.dropAt = this.step.id === 'hand' ? 4.4 : 2.5; // long enough to tap your way out
    if (this.step.giant && this.giant.dead) this.addGiant(g); else if (this.step.awake) this.wake(); else if (this.step.id === 'legs') this.calm(g.player);
    this.step.start(this, g);
  }
  done(wait = LINGER) { if (this.ending === null) this.ending = this.now + wait; }
  skip() { if (this.ending === null) { this.skipped = this.jumped = true; this.done(0); } } // a skipped tutorial leaves the usual hints on

  // Call after each game step, with that step's input and events.
  tick(g, input, events) {
    if (this.finished) return; this.now = g.time;
    if (this.giant.dead && this.ending === null && this.giant.deadFor > 2) this.addGiant(g);
    if (this.note && g.time - this.noteAt > 2) this.note = null;
    if (this.ending === null) this.step.tick(this, g, input, events);
    if (this.step.awake && this.ending === null) { this.giant.injured.L = this.giant.injured.R = 0; g.grip = 0; } // both hands stay good for another try, and breaking out stays easy
    if (this.ending === null || g.time < this.ending) return;
    if (this.index === STEPS.length - 1) this.finished = true; else { this.index++; this.enter(g); }
  }
}
