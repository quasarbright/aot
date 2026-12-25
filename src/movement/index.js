// The hero's movement. This file holds their state and the order of a step; the files beside it do the parts.
import { V, UP, dir, flat, angle, rightOf, THREE } from '../math.js';

import { TICK, BURST } from '../config.js';
import { tickWallRun } from '../wallrun.js';
import { findGround, onRim, moveBody, pushOut, levelSpeed } from './body.js';
import * as ground from './ground.js';
import * as air from './air.js';
import * as bursts from './bursts.js';
import * as hooks from './hooks.js';
import * as cables from './cables.js';
import * as walls from './walls.js';
import * as facing from './facing.js';
import * as giants from './giants.js';
import { BODY, HANG, KNOCKED } from './tuning.js';

export { WALL } from './walls.js';
export { reelAcceleration } from './cables.js';

const NOTHING_HELD = { x: 0, y: 0, look: V(0, 0, -1), eye: V(), hooks: [false, false], reel: true, stop: false, jumpPressed: false, vertical: 0, taps: [], slash: false, slashTap: false, snap: false };

export class Movement {
  constructor(world, pos, yaw = 0) {
    this.world = world;
    this.reset(pos, yaw);
  }

  reset(pos, yaw = 0) {
    Object.assign(this, {
      events: [], time: 0, dt: TICK, input: NOTHING_HELD,
      pos: pos.clone(), prevPos: pos.clone(), next: pos.clone(), vel: V(), lastVel: V(),
      rot: new THREE.Quaternion().setFromAxisAngle(UP, yaw),
      push: V(), // what this step's pushes add to the speed in the next one
      flight: V(0, 0, -1), falling: 0, // which way over the ground they last flew, and how fast they fell in the last step in the air
      wish: V(), // the way the movement keys point

      grounded: false, height: 0, runSpeed: 0, slide: null, jump: null, landing: null, jumpUsed: false, jumpAgain: false,
      wall: walls.WALL.none, wallNormal: V(), thump: null, perched: false, settling: 0, still: false, stillFor: 0,
      wallRun: null, flip: null, kick: null, wallUsed: null, leftWall: null,

      hooks: [hooks.newHook(), hooks.newHook()], held: [false, false], heldBefore: [false, false], slipped: [null, null], hookedAt: -9,
      aim: [], snappedTo: null, snappedNeck: false, reeling: false, reelTime: 0, lean: { side: 0, left: 0 },

      tank: BURST.tank, refillWait: BURST.refillDelay, burst: null, burstAt: -9, dash: null, tap: null, lastVertical: 0,
      spin: null, stun: null, safeUntil: 0, evade: null, grabbed: null, dead: false,
    });
    this.prevRot = this.rot.clone();
    this.resetSlash();
  }

  // ---- one step

  tick(input) {
    this.time += TICK;
    this.prevPos = this.pos.clone();
    this.prevRot = this.rot.clone();
    if (this.grabbed || this.dead) return;
    this.begin(input);
    const evading = !!this.evade;
    if (evading) {
      giants.tickEvade(this);
    } else {
      this.settle();
      this.fly();
      this.drive();
      this.limitSpeed();
    }
    this.next = this.pos.clone().addScaledVector(this.vel, TICK);
    this.lastVel = this.vel.clone();
    if (!evading) this.faceCut();
  }

  begin(input) {
    if (this.turned && this.rot.equals(this.turned)) this.rot.copy(this.base);
    giants.tickStun(this);
    if (this.stun?.down) this.runSpeed *= 1 - KNOCKED.drag;
    this.input = this.stun ? { ...NOTHING_HELD, look: input.look, eye: input.eye, snap: input.snap } : input;
    this.heldBefore = this.held;
    if (!this.evade) this.held = this.input.hooks;
    else if (this.stun) this.held = input.hooks;
    const look = dir(flat(input.look));
    this.wish = dir(look.clone().multiplyScalar(this.input.y).addScaledVector(rightOf(look), this.input.x));
    this.jumpUsed = false;
  }

  // Works out how the hero stands, and what they start doing because of it or because of the keys.
  settle() {
    const wasGrounded = this.grounded, flight = this.vel.clone(), falling = -this.ownVelocity.y;
    if (this.hooked) this.hookedAt = this.time;
    this.grounded = findGround(this) && !this.keptOffGround();
    if (this.grounded) this.dash = null; else this.slide = null;
    const jumped = ground.askForJump(this);
    ground.recover(this);
    walls.tickStill(this);
    ground.tickJump(this);
    if (this.grounded) {
      if (!wasGrounded) ground.land(this);
      else if (jumped === 'sliding') ground.jumpOffSlide(this);
      bursts.endSurge(this);
    }
    this.meetWalls();
    walls.tickHang(this);
    this.reeling = this.hooked && this.input.reel && !this.grounded && !this.perched;
    this.startedHooked = this.hooked;
    this.burstFromKeys();
    giants.tickSpin(this);
    this.checkSlash();
    if (hooks.cutting(this)) hooks.letGoOfAll(this);
    hooks.aimHooks(this);
    hooks.useHooks(this);
    facing.turnBody(this);
    if (this.wallRun || this.flip || this.kick) this.dash = null;
    if (this.grounded) this.pos.y += BODY.standing - this.height;
    if (!this.grounded) this.rememberFlight(flight, falling);
    cables.tickLean(this);
    this.bleed();
    hooks.moveHooks(this);
    bursts.refillTank(this);
  }

  // While the hero is on their way up, the ground under them doesn't hold them.
  keptOffGround() {
    const thrown = this.stun && !this.stun.down && this.vel.y > 0;
    return (this.hooked && this.input.reel) || thrown || ground.feetLeft(this.jump);
  }

  rememberFlight(velocity, falling) {
    const level = flat(velocity);
    if (level.lengthSq() > 1e-12) this.flight = dir(level);
    this.falling = falling;
  }

  meetWalls() {
    const wall = walls.feelForWall(this), running = !this.thump && tickWallRun(this);
    if (running) this.thump = null;
    if (this.thump) walls.tickThump(this);
    else if (!running) walls.startThump(this, wall);
    this.wall = running ? walls.WALL.run : !this.thump ? walls.WALL.none : this.thump.leaving ? walls.WALL.jump : walls.WALL.stop;
  }

  // A jump press in the air asks for a burst up. During a windup it's kept until the feet have left.
  burstFromKeys() {
    const windingUp = this.jump && !this.jump.fired;
    if (this.input.jumpPressed && !this.jumpUsed && !this.thump && (windingUp || !this.grounded)) this.jumpAgain = true;
    const byJump = this.jumpAgain && !windingUp && !this.grounded;
    if (byJump) this.jumpAgain = false;
    const asked = bursts.burstAsked(this, byJump);
    if (asked) bursts.startBurst(this, asked);
  }

  // Reeling wears down the speed across the pull before anything else uses it, and the reel pulls by what's left.
  bleed() {
    this.flown = { speed: this.speed, away: 0 };
    if (!this.input.reel || this.grounded || !this.hooked || this.burst || this.wallRun) return;
    cables.bleed(this, cables.pullDirection(this));
    this.flown = { speed: this.speed, away: angle(this.vel, this.hookDirection()) };
  }

  // Moves the body with the speed of the last step, its pushes and gravity.
  fly() {
    const { free } = this;
    if (this.perched) this.vel.multiplyScalar(1 - HANG.drag);
    this.vel.add(this.push);
    this.push = V();
    if (free && (this.grounded ? onRim(this) : !this.hooked)) air.fall(this);
    if (this.perched) air.fall(this);
    if (this.hooked && !this.grounded) cables.dragNearGround(this);
    cables.holdCables(this);
    moveBody(this);
    cables.pullTaut(this);
    pushOut(this);
    this.world.bounds?.(this.pos, this.vel);
  }

  // The speed and the pushes for the next step.
  drive() {
    if (this.grounded) {
      if (this.slide) ground.slideOn(this); else ground.run(this);
    }
    if (this.hooked && !this.wallRun) cables.tickEase(this);
    if (!this.free || this.perched) return;
    if (!this.grounded && !this.startedHooked) air.steerInAir(this);
    if (this.hooked) {
      cables.steerOnCable(this);
      cables.weighDown(this);
      if (this.input.reel) cables.reelIn(this);
    }
  }

  limitSpeed() {
    bursts.fadeSurge(this);
    const { burst } = this;
    if (burst) this.vel.addScaledVector(burst.d, -burst.surge);
    bursts.holdToLimits(this.vel);
    if (burst) this.vel.addScaledVector(burst.d, burst.surge);
  }

  // ---- what the rest of the game asks for

  emit(type, data) { this.events.push({ type, ...data }); }
  face(direction, rate, roll = 0) { facing.ease(this, direction, rate, roll); }
  hookRange(look) { return hooks.reach(this, look); }

  hookDirection() {
    const sum = V();
    for (const hook of this.hooks) if (hook.state === 'attached') sum.add(hook.target).sub(this.pos);
    return dir(sum);
  }

  releaseHook(i) {
    const hook = this.hooks[i];
    if (hook.state === 'attached' || hook.state === 'flying') this.emit('release', { side: i });
    if (hook.state !== 'idle') hook.state = 'returning';
  }

  dropHooks() { this.releaseHook(0); this.releaseHook(1); }

  // Whether a slash at this giant should let go of the hooks: they're close, or about to fly into it.
  facingTitan(titan) {
    const { look } = this.input;
    return titan.capsules().some(({ a, b, r }) => [a, b].some((end) => {
      const along = end.clone().sub(this.pos).dot(look);
      return end.distanceTo(this.pos) < r + 2.5
        || (along > 0 && along < 30 && end.distanceTo(this.pos.clone().addScaledVector(look, along)) < r + 5);
    }));
  }

  knock(kind, out) { giants.knock(this, kind, out); }
  startEvade() { giants.startEvade(this); }
  grab(by) { giants.grab(this, by); }
  letGo() { giants.letGo(this); }
  breakFree(out) { giants.breakFree(this, out); }

  // ---- what the rest of the game reads

  get left() { return this.hooks[0].state === 'attached'; }
  get right() { return this.hooks[1].state === 'attached'; }
  get hooked() { return this.left || this.right; }
  get both() { return this.left && this.right; }
  get forward() { return V(0, 0, -1).applyQuaternion(this.rot); }
  get side() { return V(1, 0, 0).applyQuaternion(this.rot); }
  get speed() { return this.vel.length(); }
  get speedXZ() { return levelSpeed(this.vel); }
  get moving() { return !!(this.input.x || this.input.y); }
  get free() { return !this.burst && !this.thump && !this.wallRun; }
  get gas() { return !!this.burst; }
  get locked() { return !!(this.landing || this.thump); }
  get sliding() { return !!this.slide && !this.slide.rise; }
  get slideRise() { return this.slide?.rise ?? 0; }
  get surge() { return this.burst?.surge ?? 0; }
  get ownVelocity() { return this.burst ? this.vel.clone().addScaledVector(this.burst.d, -this.burst.surge) : this.vel.clone(); }
  get ownSpeed() { return this.ownVelocity.length(); }
  get canStun() { return !this.stun && !this.grabbed && !this.evade && !this.dead && this.time >= this.safeUntil; }
}
