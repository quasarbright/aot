// The player's movement: running, jumping, two hooks, reeling, air gas, bursts and wall runs.
// The rules and their order follow the reference game step by step, because the order is part of
// the feel. No drawing here.
import { THREE, V, UP, clamp, clamp01, lerp, ratio, flat, dir, angle, rightOf, project, perFrame, lerpPerFrame, lookRotation, rotateTowards, curve } from './math.js';
import { STRUGGLE, TICK, GRAVITY, SPEED, LIMIT, REEL_CURVE, HOOK, BURST, JUMP, LAND, SLASH, STUN, CAMERA, FEEL, EASE, AIR, KNEE, SNAP } from './config.js';
import { SOLID, OBSTACLE, HOOKABLE, TITAN, nearestToRay } from './world.js';
import { pushOff, tickWallRun } from './wallrun.js';

const forceCurve = curve([[0, 1, 0, 0], [1, 0, -2.423, -2.423]]);
const sideCurve = curve([[0, 0, 5.106, 5.106], [0.5, 1, 0, 0], [1, 0.5, 0, 0]]);
const wallStopCurve = curve([[0, 0, 3.203, 3.203], [1, 1, 0, 0]]);

export const WALL = { none: 0, run: 1, jump: 2, stop: 3 };

// How hard reeling pulls at a given speed: strong from a standstill, weak near top speed,
// a little stronger when you are moving away from the hook.
const reelCurve = (() => {
  const { max: B, quadratic, linear: L1 } = REEL_CURVE, M = LIMIT.horizontal;
  const Q = quadratic * quadratic * B / (M * M), L2 = 1 / (L1 * B) - 1;
  const b = L1 * L2 * B / M, c = L1 * B - B;
  const cross = (-b + Math.sqrt(b * b - 4 * Q * c)) / (2 * Q);
  return { B, Q, L1, L2, M, cross };
})();
export function reelAcceleration(speed, angleToHook) {
  const { B, Q, L1, L2, M, cross } = reelCurve;
  const base = Math.max(1, speed < cross ? B - Q * speed * speed : L1 * B * (L2 * speed / M + 1));
  return Math.min(B, base + B * Math.max(0, angleToHook) / 360);
}

const makeHook = () => ({ state: 'idle', target: V(), length: 0, max: 0, titan: null, bone: null, local: null, impulse: false });

export class Player {
  constructor(world, pos = V(0, 1, 0), yaw = 0) {
    this.world = world;
    this.events = [];          // things that happened this tick, for sound and effects
    this.reset(pos, yaw);
  }

  reset(pos, yaw = 0) {
    this.pos = pos.clone(); this.prevPos = pos.clone(); this.next = pos.clone();
    this.vel = V(); this.lastVel = V(); this.accel = V();
    this.rot = new THREE.Quaternion().setFromAxisAngle(UP, yaw); this.prevRot = this.rot.clone();
    this.hooks = [makeHook(), makeHook()];
    this.aim = [{ ok: false, inRange: false }, { ok: false, inRange: false }];
    this.grounded = false; this.sloped = false; this.height = 99; this.takeOff = false; this.takeOffTimer = 0;
    this.stationary = false; this.stillTicks = 0;
    this.jump = null; this.landing = null; this.slide = null; this.sliding = false; this.slideRise = 0;
    this.runSpeed = 0; this.landDir = V(0, 0, -1); this.wasGrounded = false;
    this.axisX = 0; this.lowPass = 0; this.gasTime = 0;
    this.tank = BURST.tank; this.tankDrain = 0; this.tankWait = 0;
    this.burst = null; this.burstTurn = null; this.burstAnim = 0; this.burstAt = -9; this.tap = { key: null, at: -9 }; this.burstKind = 0;
    this.wallRun = this.flip = this.kick = this.wallUsed = this.leftWall = null; this.slipped = [false, false]; this.snappedTo = null; this.wall = WALL.none; this.wallStop = null; this.wallJump = null; this.wallTime = 0; this.perched = false; this.perchTicks = 0; this.wallNormal = null;
    this.primed = false; this.base = this.rot.clone(); this.turned = null; this.slice = { side: 1, tilt: 0, pitch: 0, yaw: 0 }; this.sliceGoal = null; this.stun = null; this.stunSafe = -9; this.waitSlash = false; this.freedAt = -9; this.jumpUsed = this.jumpAgain = false; this.releasedAt = -9; this.slashGap = 9; this.slash = -1; this.slashSide = 1; this.slashSpeed = 0; this.slashTarget = null;
    this.heldHooks = [false, false]; this.heldSlash = false; this.slashDrops = false;
    this.reeling = this.steering = false; this.input = null; this.grabbed = null; this.dead = false; this.evade = null;
    this.time = 0;
  }

  // --- small queries -----------------------------------------------------------------------
  get left() { return this.hooks[0].state === 'attached'; }
  get right() { return this.hooks[1].state === 'attached'; }
  get hooked() { return this.left || this.right; }
  get both() { return this.left && this.right; }
  get forward() { return V(0, 0, -1).applyQuaternion(this.rot); }
  get side() { return V(1, 0, 0).applyQuaternion(this.rot); }
  get speed() { return this.vel.length(); }
  get speedXZ() { return Math.hypot(this.vel.x, this.vel.z); }
  get moving() { return !!this.input && (this.input.x !== 0 || this.input.y !== 0); }
  get gas() { return !!this.burst; }
  get attacking() { return this.slash >= 0; }
  get slashFrames() { return this.slash < 0 ? -1 : this.slash * 60; }
  get locked() { return !!this.landing || this.wall === WALL.stop; } // landing recovery
  hookRange(look) { return LIMIT.hookRange + project(flat(this.vel), flat(look)).length() / 2; }
  hookDirection() {
    const d = V();
    this.hooks.forEach((h) => { if (h.state === 'attached') d.add(h.target).sub(this.pos); });
    return dir(d);
  }
  steerDirection() {
    const s = this.axisX > 0 ? this.side : this.axisX < 0 ? this.side.negate() : V();
    return dir(s.multiplyScalar((this.both ? 0.15 : 0.21) * (1 + AIR.steer * FEEL.control)).add(this.hookDirection()));
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  // input: { x, y, stop (hold the reel), reel (the opposite), jumpPressed, hooks:[bool,bool], lock, snap, vertical (1/-1/0),
  //          taps: [keys], slash, look (unit vector), eye (where aiming rays start) }
  tick(input) {
    const dt = TICK;
    this.time += dt;
    this.prevPos.copy(this.pos); this.prevRot.copy(this.rot);
    if (this.dead) return;
    if (this.grabbed) { this.prevPos.copy(this.pos); return; }
    if (this.turned && this.rot.equals(this.turned)) this.rot.copy(this.base); // see faceCut
    if (this.stun) input = this.tickStun(input);
    this.input = input; this.dt = dt; this.jumpUsed = false;
    if (this.evade) { this.tickEvade(); return; }

    const target = input.x;
    this.axisX = target === 0 ? Math.sign(this.axisX) * Math.max(0, Math.abs(this.axisX) - 3 * dt)
      : (this.axisX * target < 0 ? 0 : clamp(this.axisX + target * 3 * dt, -1, 1));

    this.checkGround(); this.checkStill(); this.checkJump(); this.checkLanding();
    this.checkWall(); this.checkAir(); this.checkDoubleJump(); this.checkBurstKeys(); this.checkSlash();
    this.aimHooks(); this.controlHooks();
    this.turn();

    this.reelProjection(); this.notePull();
    this.moveHooks();
    this.integrate();
    this.afterStep();
    this.capSpeed();
    this.next.copy(this.pos).addScaledVector(this.vel, dt);
    this.lastVel.copy(this.vel);
    this.faceCut();
  }

  // --- standing, jumping, landing -----------------------------------------------------------
  checkGround() {
    const { input, dt } = this;
    const down = V(0, -1, 0);
    const hit = this.world.raycast(this.pos, down, 500, SOLID);
    this.height = hit ? hit.dist : 500;
    this.wasGrounded = this.grounded;

    // HookLowPass: 1 when skimming the ground fast, 0 when clear of it.
    let want = this.height >= 2.5 ? 0 : this.height > 1.5 ? 1 - (this.height - 1.5) : 1;
    if (this.height >= 1.5 && this.speedXZ <= 30) want = 0;
    this.lowPass = lerp(this.lowPass, want, lerpPerFrame(0.1, dt));
    if ((want === 0 && this.lowPass <= 0.05) || (want === 1 && this.lowPass >= 0.95)) this.lowPass = want;

    let air = !!this.jump && this.jump.t > this.jump.leave || !!this.stun && !this.stun.down && this.vel.y > 0;
    if (this.hooked && this.takeOff) {
      if (this.height > 2 || !input.reel) { this.takeOffTimer += dt; if (this.takeOffTimer > 0.25) this.takeOff = false; }
      air = true;
    } else this.takeOffTimer = 0;
    if (!this.hooked) this.takeOff = false;
    if (this.hooked && input.reel && this.lowPass > 0) air = true;

    this.sloped = false;
    if (air) this.grounded = false;
    else if (this.height <= 1.1) this.grounded = true;
    else if (this.height <= 1.5) {
      const f = this.forward, r = this.side;
      const feet = [f, f.clone().negate(), r.clone().negate(), r].map((o) => this.pos.clone().addScaledVector(o, 0.25));
      this.grounded = this.sloped = feet.some((o) => this.world.raycast(o, down, 1.2, SOLID));
    } else this.grounded = false;
    if (this.grounded) this.pos.y += 1.025 - this.height;
    else { this.sliding = false; this.landDir = dir(flat(this.vel)).lengthSq() ? dir(flat(this.vel)) : this.landDir; this.landVy = this.vel.y; }
  }

  checkStill() {
    if (Math.round(this.speed) <= 3) { if (this.stillTicks++ >= 8) this.stationary = true; } else { this.stationary = false; this.stillTicks = 0; }
  }

  checkJump() {
    const { input, dt } = this;
    if (input.jumpPressed && this.grounded && !this.jump && !(this.hooked && input.reel) && !this.landing) {
      this.jumpUsed = true;
      const run = input.x !== 0 || input.y !== 0;
      // Out of a knee slide you're in the air at once, with no windup.
      if (this.sliding || this.slideRise > 0) { this.jump = { t: 0, run: true, at: 0, leave: 0, end: 0.3, fired: false }; this.sliding = false; this.slideRise = 0; }
      else this.jump = { t: 0, run, at: run ? JUMP.runDelay : JUMP.idleDelay, leave: run ? 0.23 : 0.14, end: run ? JUMP.runTime : JUMP.idleTime, fired: false };
    } else if (input.reel && this.grounded && this.hooked) { this.takeOff = true; this.grounded = false; }
    if (this.jump) {
      const j = this.jump; j.t += dt;
      if (!j.fired && j.t >= j.at) {
        j.fired = true;
        if (j.run || !this.hooked) { this.vel.y += j.run ? SPEED.runJump : SPEED.idleJump; this.emit('jump'); }
      }
      if (j.t >= j.end || this.hooked && j.fired) this.jump = null;
    }
  }

  checkLanding() {
    const { input, dt } = this;
    const moving = input.x !== 0 || input.y !== 0;
    if (this.grounded && !this.wasGrounded) {
      const fall = -(this.landVy || 0);
      if (fall > 3) this.emit('land', { fall });
      this.startRunning();
      if (this.runSpeed < this.slideStart() && !moving && !this.jump && !this.hooked) {
        this.landing = fall > LAND.fallSpeed ? { kind: 'fall', t: 0, end: Infinity } : fall > LAND.hardSpeed ? { kind: 'hard', t: 0, end: LAND.hard } : { kind: 'soft', t: 0, end: LAND.soft };
      }
    }
    if (this.landing) {
      const l = this.landing; l.t += dt;
      if (l.kind === 'fall' && (moving || input.jumpPressed || l.t > LAND.down)) { l.kind = 'rise'; l.t = 0; l.end = LAND.rise; }
      if (l.t >= l.end || !this.grounded || this.hooked) this.landing = null;
    }
  }

  // --- running and sliding ------------------------------------------------------------------
  startRunning() {
    const a = angle(flat(this.forward), this.landDir);
    const v = dir(flat(this.vel)).lengthSq() ? dir(flat(this.vel)) : this.landDir;
    this.slide = a <= 60 ? 'front' : a <= 120 ? (angle(this.side, v) > 90 ? 'right' : 'left') : 'back';
    this.runSpeed = this.speedXZ;
    if (this.runSpeed < this.slideStart()) this.runSpeed *= a <= 135 ? 1 - a / 135 : 0;
  }
  slideStart() { return KNEE.start; }
  slideEnd() { return KNEE.end; }

  runOnGround() {
    const { input, dt } = this;
    const wasSliding = this.sliding;
    const moving = (input.x !== 0 || input.y !== 0) && !this.locked;
    const target = moving || this.sliding ? SPEED.run : 0;
    this.sliding = this.sliding ? this.runSpeed > this.slideEnd() : this.runSpeed >= this.slideStart();
    if (wasSliding && !this.sliding) this.slideRise = 0.45;
    if (!wasSliding && this.sliding) this.emit('slide', { speed: this.runSpeed });
    let grip = 1; // how hard the knees dig in
    if (this.sliding && moving) {
      const l = dir(flat(input.look)), d = dir(l.clone().multiplyScalar(input.y).addScaledVector(rightOf(l), input.x)), along = d.dot(this.landDir);
      if (along < -0.5) grip = KNEE.brake; else { this.landDir = rotateTowards(this.landDir, d, THREE.MathUtils.degToRad(KNEE.steer) * dt); if (along > 0.9) grip = KNEE.coast; }
    }
    if (this.slideRise > 0) this.slideRise -= dt;
    const slideAnim = this.sliding || this.slideRise > 0;
    let rate = target === 0 ? 0.2 : this.runSpeed >= SPEED.run ? 0.04 : 0.1;
    if (slideAnim) {
      const face = this.slide === 'front' ? this.landDir : this.slide === 'back' ? this.landDir.clone().negate()
        : this.slide === 'right' ? rightOf(this.landDir) : rightOf(this.landDir).negate();
      rate = this.slide === 'front' ? 0.0275 : this.slide === 'back' ? 0.06 : 0.0375;
      rate *= grip;
      this.rot.copy(lookRotation(rotateTowards(dir(flat(this.forward)), face, THREE.MathUtils.degToRad(120) * dt)));
    }
    if (slideAnim && !this.sliding) rate /= 4;
    if (Math.abs(target - this.runSpeed) <= 1) this.runSpeed = target;
    let s = lerp(this.runSpeed, target, rate);
    if (slideAnim && !this.sliding) s = Math.max(s, SPEED.run);
    this.runSpeed = s;

    let d = slideAnim ? this.landDir.clone() : flat(this.forward);
    if (this.sloped || this.onSlope(d)) {
      const down = V(0, -1, 0), n = dir(d);
      const a = this.world.raycast(this.pos.clone().addScaledVector(n, 0.25), down, 2, SOLID);
      const b = this.world.raycast(this.pos.clone().addScaledVector(n, -0.25), down, 2, SOLID);
      if (a && b) d = a.point.clone().sub(b.point);
    }
    this.vel.copy(dir(d).multiplyScalar(this.runSpeed));
  }
  onSlope() { const h = this.world.raycast(this.pos, V(0, -1, 0), 2, SOLID); return !!h && h.normal.y < 0.99; }

  // --- walls --------------------------------------------------------------------------------
  findWall() {
    const o = V(this.next.x, this.pos.y - 0.7, this.next.z);
    const reach = Math.hypot(o.x - this.pos.x, o.z - this.pos.z);
    const v = dir(flat(this.vel)); if (!v.lengthSq()) return null;
    const l = rightOf(v).negate(), r = rightOf(v);
    for (const [d, m] of [[v, 0.9375], [dir(v.clone().add(l)), 1.25], [dir(v.clone().add(r)), 1.25]]) {
      const h = this.world.raycast(o, d, m + reach, OBSTACLE);
      if (h) return h;
    }
    return null;
  }
  checkWall() {
    const { input, dt } = this;
    const before = this.wall;
    this.wall = this.wallState();
    if (this.wall === WALL.none) this.wallTime = 0; else if (before === WALL.none) this.wallTime = 0;
    if (this.wall !== WALL.none) this.wallTime += dt;

    // Hanging still against a wall on a cable.
    if (this.hooked && this.stationary && !this.grounded) {
      const f = dir(flat(this.forward));
      const touching = this.world.raycast(V(this.pos.x, this.pos.y - 0.7, this.pos.z), f, 1, OBSTACLE);
      if (touching && !this.takeOff) { if (++this.perchTicks > (this.both ? 9 : 0) && (!input.reel || !this.moving)) this.perched = true; }
    } else { this.perchTicks = 0; this.perched = false; }
    if (this.perched && input.jumpPressed) { this.perched = false; this.jumpUsed = true; pushOff(this); }
    if (input.reel && this.moving) this.perched = false; // a key held carries on along the wall
  }
  wallState() {
    const { input, dt } = this;
    if (this.wallJump) {
      const hit = this.findWall() || this.wallHit;
      if (!hit) { this.wallJump = null; return WALL.none; }
      if (this.wallJump.ticks++ >= this.wallJump.wait) {
        const up = clamp01(this.wallJump.up);
        const v = hit.normal.clone().addScaledVector(UP, up).addScaledVector(dir(this.vel), 1 - up);
        this.vel.addScaledVector(v, 3 + 4 * (1 - up));
        this.wallJump = null; this.wallHit = null; this.emit('walljump');
      }
      return WALL.jump;
    }
    if (this.wallStop) {
      const s = this.wallStop;
      if (this.hooked) { this.wallStop = null; return WALL.none; }
      if (input.jumpPressed) { this.jumpUsed = true; this.wallStop = null; this.wallJump = { ticks: 0, wait: 16, up: 1 }; return WALL.jump; }
      this.vel.copy(s.from.clone().lerp(V(), clamp01(wallStopCurve(s.ticks / 28))));
      this.face(s.normal.clone().negate(), 5);
      if (s.ticks++ >= 28) { this.wallStop = null; return WALL.none; }
      return WALL.stop;
    }
    if (tickWallRun(this)) return WALL.run;
    if (this.grounded || this.perched) return WALL.none;
    const hit = this.findWall();
    if (!hit || Math.abs(hit.normal.y) > 0.5) return WALL.none;
    this.wallHit = hit; this.wallNormal = hit.normal;
    // Straight into a wall with no key held: you thump against it and hang there a moment.
    const v = dir(this.vel), hard = Math.max(Math.abs(this.vel.y) / LIMIT.vertical, this.speedXZ / LIMIT.horizontal) > 0.4 && v.y > -0.7;
    if (!hard || (this.hooked && input.reel) || angle(v, hit.normal) < 160) return WALL.none;
    this.wallStop = { ticks: 0, from: this.vel.clone().multiplyScalar(0.5), normal: hit.normal.clone() }; this.emit('land', { fall: 12 });
    return WALL.stop;
  }

  // --- moving in the air, and bursts --------------------------------------------------------
  // Hooks reel in by themselves until you hold them, and the movement keys push you whenever you're in the air. Only bursts use gas.
  checkAir() {
    this.reeling = this.hooked && this.input.reel && !this.grounded && !this.perched;
    this.steering = this.moving && !this.hooked && !this.grounded && !this.perched && this.wall === WALL.none;
  }

  // Jump again in the air and you burst up, unless that press already threw you off a wall or out of a slide.
  // A second press while you're still crouching to jump waits until your feet leave the ground.
  checkDoubleJump() {
    const { input } = this, crouching = !!this.jump && !this.jump.fired; if (!this.jump && this.grounded) this.jumpAgain = false;
    if (input.jumpPressed && !this.jumpUsed && crouching) this.jumpAgain = true;
    const again = this.jumpAgain && !this.grounded && !crouching; if (again) this.jumpAgain = false;
    if (again || input.jumpPressed && !this.jumpUsed && !this.grounded && !crouching && this.wall !== WALL.jump) this.input = { ...input, vertical: 1 };
  }
  checkBurstKeys() {
    const { input, time } = this;
    const empty = !this.grounded && this.tank <= 1 && !this.burst;
    if ((empty || this.grounded) && input.vertical && !this.heldVertical) this.emit('noburst', { ground: this.grounded });
    this.heldVertical = input.vertical;
    if (this.grounded || this.tank <= 0) { this.burst = null; this.burstTurn = null; this.tankDrain = 0; if (!empty) return; }
    if (time <= this.burstAt + LIMIT.burstCooldown || this.wall === WALL.stop) return;
    for (const key of input.taps || []) { // a capital letter is that key coming back up
      if (key !== key.toLowerCase()) { if (this.tap.key === key.toLowerCase()) this.tap.up = time - this.tap.at; continue; }
      if (this.tap.key === key && this.tap.up <= BURST.quickTap + 0.01 && time - this.tap.at <= BURST.doubleTap + 0.01) {
        this.tap = { key: null, at: -9 };
        if (empty) { this.emit('noburst'); continue; }
        if (!this.burst) return this.startBurst(key);
      } else this.tap = { key, at: time, up: 9 };
    }
    if (input.vertical && !this.burst && !empty) this.startBurst(input.vertical > 0 ? 'up' : 'down');
  }

  startBurst(key) {
    const look = this.input.look;
    this.burstAt = this.time;
    this.emit('burst', { key });
    if (key === 'up' || key === 'down') {
      const d = V(0, key === 'up' ? 1 : -1, 0).addScaledVector(dir(flat(this.forward)), 0.1);
      this.burstKind = key;
      this.burst = this.verticalBurst(dir(d), key === 'down');
      this.burstTurn = this.turnTo(dir(d), 0.875, false);
      return;
    }
    const r = rightOf(dir(flat(look)));
    const want = flat({ w: look, s: look.clone().negate(), a: r.clone().negate(), d: r }[key]);
    const v = this.speedXZ < 1 ? dir(flat(look)) : dir(flat(this.vel));
    const vr = rightOf(v), a = angle(v, want), sign = want.dot(vr) >= 0 ? 1 : -1;
    // Snap to one of eight directions around the way you are already going.
    const slot = a < 18 ? 0 : a < 63 ? 1 : a < 108 ? 2 : a < 153 ? 3 : 4;
    const d = [v, dir(v.clone().addScaledVector(vr, sign)), vr.clone().multiplyScalar(sign), dir(v.clone().negate().addScaledVector(vr, sign)), v.clone().negate()][slot].clone();
    this.burstKind = slot * (slot === 4 ? 1 : sign);
    this.burst = this.horizontalBurst(slot, d);
    this.burstTurn = this.turnTo(slot >= 3 ? d.clone().negate() : d, 0.5, true, slot >= 3 ? 0.825 : 0.584);
  }

  *turnTo(d, full, hold, animTime = 0) {
    const from = this.rot.clone(), to = lookRotation(d);
    const time = Math.max(full * angle(this.forward, d) / 180, 1e-3);
    for (let t = 0; t < 1;) { t += this.dt / time; this.rot.copy(from).slerp(to, clamp01(t)); yield; }
    if (hold && !this.hooked) for (let t = time; t < animTime; t += this.dt) yield;
  }

  damp(along, k) { const p = project(this.vel, along); this.vel.sub(p).multiplyScalar(k).add(p); }
  push(d, a) { this.accel.addScaledVector(d, a); }
  setXZ(v) { this.vel.x = v.x; this.vel.z = v.z; }

  *horizontalBurst(slot, d) {
    const pre = this.speedXZ, preDir = dir(flat(this.vel)), y0 = this.vel.y, y1 = y0 / 3, max = LIMIT.horizontal, F = SPEED.burst;
    let n = 0;
    const flatten = (t) => { this.vel.y = lerp(y0, y1, t); };
    if (slot <= 1) {
      for (; n < 15; n++) {
        const t = n / 15; flatten(t);
        if (slot === 1) this.damp(d, 0.93);
        this.push(d, F * (slot ? 2.5 : 4) * (1 - this.speedXZ / max) * forceCurve(t));
        this.tankDrain = BURST.drain; yield;
      }
      this.tankDrain = 0;
      const post = this.speedXZ;
      if (post > pre) {
        const keep = pre + (post - pre) * (slot ? 0.33 : 0.5) * (1 - pre / max);
        for (let t = 0; n < 22; n++, t += 2 / 15) { this.setXZ(dir(flat(this.vel)).multiplyScalar(lerp(post, keep, t))); yield; }
      }
    } else if (slot === 2) {
      for (; n < 15; n++) {
        const t = n / 15;
        const v = preDir.clone().multiplyScalar(lerp(pre, pre * 0.5, sideCurve(t))).add(project(this.vel, d));
        this.setXZ(v); flatten(t);
        this.push(d, F * 2.5 * forceCurve(t)); this.tankDrain = BURST.drain; yield;
      }
      this.tankDrain = 0;
    } else if (slot === 3) {
      for (let i = 0; i < 5; i++) yield;
      for (; n < 15; n++) { const t = n / 15; this.damp(d, 0.97); flatten(t); this.push(d, F * 3 * forceCurve(t)); this.tankDrain = BURST.drain; yield; }
      this.tankDrain = 0;
    } else {
      for (let i = 0; i < 5; i++) yield;
      const brake = Math.round(22 * ratio(pre, 0, max * 0.75));
      for (let m = 1; n < brake; n++, m -= 1 / brake) {
        if (this.speedXZ < SPEED.run / 3) break;
        this.setXZ(preDir.clone().multiplyScalar(lerp(pre, pre * 0.2, forceCurve(m)))); flatten(1 - m);
        this.tankDrain = BURST.drain; yield;
      }
      const step = 1 / Math.max(1, 22 - brake);
      for (let m = 1; n < 22; n++, m -= step) {
        flatten(1 - m);
        this.push(d, F * 2 * 0.33 * (1 - ratio(this.speedXZ, SPEED.run, max) + forceCurve(clamp01(1 - m))));
        this.tankDrain = BURST.drain; yield;
      }
      this.tankDrain = 0;
    }
    for (; n < 22; n++) { if (slot === 2) this.damp(preDir, lerp(1, 0.9, ratio(this.speedXZ, SPEED.run, max))); yield; }
  }

  *verticalBurst(d, downward) {
    const F = SPEED.burst, y = this.vel.y, reversing = downward ? y >= 0 : y < 0;
    let n = 0;
    if (reversing) while (n < 24) {
      this.damp(d, 0.97); this.push(d, F * 2); this.tankDrain = BURST.drain; n++; yield;
      if (downward ? this.vel.y <= 0 : this.vel.y >= 0) { this.vel.y = 0; break; }
    }
    const settle = 24 - n - Math.round(2 * (24 - n) / 3);
    const pre = this.vel.y;
    while (this.input.vertical !== 0 && this.tank > 0) {
      this.damp(d.clone().addScaledVector(dir(this.vel), 0.5), 0.975);
      let mod = clamp01(1 - Math.abs(this.vel.y) / LIMIT.vertical); if (downward) mod /= 2;
      this.push(d, F * clamp(1.5 * mod, 1, 1.5) * (this.hooked ? 0.5 : 1));
      const k = downward ? 0.985 : 0.98; this.vel.y *= k + (1 - k) * mod;
      this.tankDrain = BURST.drain; yield;
    }
    this.tankDrain = 0;
    const post = this.vel.y, keep = pre + (post - pre) * 0.66;
    const slow = (pre <= 0 && post <= 0 && pre > post) || (pre >= 0 && post >= 0 && pre < post);
    for (let i = 0; i < settle; i++) { if (slow) this.vel.y = lerp(post, keep, i / settle); yield; }
  }

  fillTank() {
    if (this.tankDrain > 0) { this.tank -= this.tankDrain * this.dt; this.tankWait = 0; } else if (this.tank < BURST.tank) {
      this.tankWait += this.dt;
      if (this.tankWait >= BURST.refillDelay) this.tank += BURST.refill * this.dt;
    }
    this.tank = clamp(this.tank, 0, BURST.tank);
  }

  // --- slash: hold to ready, release to cut ---------------------------------------------------
  checkSlash() {
    const { input, dt } = this;
    if (!input.slash && this.time > this.freedAt + STRUGGLE.after) this.waitSlash = false; const can = this.wall !== WALL.stop && !this.stun && !this.waitSlash; // taps left over from breaking out of a giant's hand don't cut
    this.heldSlash = input.slash;
    if (this.slash >= 0) { this.slash += dt; if (this.slash > SLASH.releaseTime) { this.slash = -1; } else return; }
    if (input.slash && can) {
      const fresh = !this.primed; if (fresh) { this.primed = true; this.emit('ready'); }
      this.slashTarget = this.nearestTitan(); this.pickSide(fresh);
    } else if (this.primed) {
      if (can) this.releaseSlash();
      this.primed = false;
    }
    // A press and release that both land between two ticks still cuts.
    if (input.slashTap && can && !this.primed && this.slash < 0) this.releaseSlash();
  }
  // Which side the blades wind up on: 1 is your right, -1 your left. It's the side the target will be on
  // as you pass it, and it only changes when the target is clearly across, so it doesn't flicker.
  pickSide(fresh = false) {
    const hand = this.reachingHand(), t = hand ? { point: hand } : this.slashTarget; if (!t) { if (fresh) this.slashSide = 1; return; } // nothing near: right to left
    const to = flat(t.point.clone().sub(this.pos)), v = dir(flat(this.vel)), dist = to.length();
    if (!hand && this.speedXZ > 5 && to.dot(v) > 0) to.addScaledVector(v, -to.dot(v)); // where it is at the closest point
    const across = to.dot(rightOf(dir(flat(this.input.look)))); // left or right as you see it
    if (Math.abs(across) > (hand ? 0.25 : Math.max(0.6, dist * 0.06))) this.slashSide = Math.sign(across);
  }
  // A hand on its way to you, close enough that cutting it is the thing to do.
  reachingHand() {
    let best = null, near = 11;
    for (const titan of this.world.titans) { const h = titan.reaching; if (!h) continue; const p = titan.hand(h), d = p.distanceTo(this.pos); if (d < near) { near = d; best = p; } }
    return best;
  }
  releaseSlash() {
    this.slashTarget = this.nearestTitan(); this.pickSide(!this.primed); // fixed from here until the cut is over
    this.slashDrops = !!this.slashTarget && this.facingTitan(this.slashTarget.titan); // lets go of hooks
    this.slashGap = this.time - this.releasedAt; this.releasedAt = this.time;
    this.slash = 0; this.slashSpeed = this.lastVel.length(); this.slashVel = this.lastVel.clone();
    this.emit('slash');
  }
  // --- the slice: the one direction that the wind-up, the swing and what you see of the hit all share ---
  // side: 1 winds up on your right, -1 on your left.
  // tilt: which way the blades travel. 0 is sideways, π/2 straight up, -π/2 straight down, and between them it slants.
  // pitch: how far up or down the swing points, so that it goes through the target. yaw: where the body turns to.
  // It follows you and the target while you hold, and stays as it is from the moment you let go.
  sliceNow() {
    const hand = this.reachingHand(), t = this.slashTarget, soon = Math.max(SLASH.near, this.speed * 0.45), spot = hand || (t && t.dist < soon ? t.point : null);
    const at = this.pointAt(spot), climb = this.grounded ? 0 : ratio(this.speed, ...SLASH.tiltSpeed);
    // How steeply you fly decides the tilt. The slower you go, the more the target's height does.
    const steep = lerp(spot ? at.rise : 0, Math.atan2(this.vel.y, this.speedXZ), climb), tilt = Math.sign(steep) * Math.PI / 2 * ratio(Math.abs(steep), ...SLASH.tilt.map(THREE.MathUtils.degToRad));
    return { side: this.slashSide, tilt: this.grounded ? tilt * 0.4 : tilt, pitch: at.pitch, yaw: at.yaw };
  }
  // Turned toward a spot, or left as you are with none. Always out ahead of the camera, never back toward it.
  pointAt(spot) {
    const look = this.input.look, deg = THREE.MathUtils.degToRad, l = dir(flat(look)), yawOf = (d) => Math.atan2(-d.x, -d.z);
    if (!spot) { const f = dir(flat(V(0, 0, -1).applyQuaternion(this.base))), d = f.lengthSq() ? f : l; return { yaw: yawOf(rotateTowards(l.clone(), d, deg(SLASH.free))), pitch: Math.asin(clamp(look.y, -1, 1)) * 0.5, rise: 0 }; }
    const to = spot.clone().sub(this.pos), out = Math.hypot(to.x, to.z), f = dir(flat(to).addScaledVector(l, Math.max(0, 1.5 - out))), away = f.lengthSq() ? angle(l, f) : 0; // right above or below you there's no way to turn
    const most = SLASH.yaw, turn = away <= most ? away : most * (180 - away) / (180 - most), rise = to.length() < 0.3 ? 0 : Math.atan2(to.y, Math.max(out, 0.8)); // something behind you doesn't swing you round and back
    return { yaw: yawOf(turn < 0.1 ? l : rotateTowards(l.clone(), f, deg(turn))), pitch: clamp(rise, -deg(SLASH.pitch), deg(SLASH.pitch)), rise };
  }
  easeSlice(want, k) { const s = this.slice; s.side = want.side; for (const n of ['tilt', 'pitch']) s[n] += (want[n] - s[n]) * k; s.yaw += Math.atan2(Math.sin(want.yaw - s.yaw), Math.cos(want.yaw - s.yaw)) * k; }
  // Bends a swing that's already going toward what it really hit.
  aimSlice(point) { if (this.attacking && point) this.sliceGoal = { ...this.slice, ...this.pointAt(point) }; }
  // Turns the body for a cut. That's only how you're seen: how you move goes on from `base`, so aiming a cut never steers you.
  faceCut() {
    this.base = this.rot.clone(); const on = (this.primed || this.attacking) && !this.wallRun && !this.flip && !this.evade; if (!this.primed && !this.attacking) this.sliceGoal = null; if (!on && !this.turned) { this.sliced = false; return; }
    if (on) {
      const held = this.primed && !this.attacking, want = held || !this.sliced ? this.sliceNow() : this.sliceGoal; // a tap has had no wind-up, so it takes its direction at once
      if (want) this.easeSlice(want, this.sliced ? SLASH.follow : 1); this.sliced = true;
    } else this.sliced = false;
    this.rot.copy(this.prevRot).slerp(on ? new THREE.Quaternion().setFromAxisAngle(UP, this.slice.yaw) : this.base, this.attacking ? SLASH.swingIn : SLASH.turnIn);
    if (!on && this.rot.angleTo(this.base) < 0.04) { this.rot.copy(this.base); this.turned = null; } else this.turned = this.rot.clone();
  }
  // The reference lets go of the hooks when a titan is in view along the aim, or right next to you.
  facingTitan(titan) {
    const { pos } = this, look = this.input.look;
    return titan.capsules().some((c) => [c.a, c.b].some((q) => {
      const to = q.clone().sub(pos), along = clamp(to.dot(look), 0, SLASH.range), d = to.length() - c.r;
      return d < 2.5 || (along > 0 && to.addScaledVector(look, -along).length() < 5 + c.r);
    }));
  }
  // What you're obviously going for: near, and close to where you look. From behind it's the neck, unless something else is much closer.
  nearestTitan() {
    let best = null, kept = null; const held = this.primed ? this.slashTarget : null; // while you hold, it stays on one spot unless another is clearly nearer
    for (const titan of this.world.titans) {
      if (titan.dead) continue;
      const front = titan.in(this.pos).z < titan.local.eyes.z;
      for (const part of front ? (titan.blind > 0 ? ['nape'] : ['nape', 'eyes']) : titan.down || titan.injured.knee > 0 ? ['nape'] : ['nape', 'calfL', 'calfR']) {
        const p = titan.point(part), d = p.distanceTo(this.pos);
        if (d >= SLASH.range) continue; const off = 1 - dir(p.clone().sub(this.pos)).dot(this.input ? this.input.look : this.forward), c = { titan, part, dist: d, rank: d * (1 + off) * (part !== 'nape' ? 1 : front ? 1.5 : 0.7), point: p, side: this.side.dot(p.clone().sub(this.pos)) < 0 ? -1 : 1 };
        if (!best || c.rank < best.rank) best = c; if (held && held.titan === titan && held.part === part) kept = c;
      }
    }
    return kept && kept.rank < best.rank * 1.3 + 1.5 ? kept : best;
  }

  // --- hooks ----------------------------------------------------------------------------------
  // A small help with aiming: close to a neck you can see, the hook goes for the neck, and just off a giant's body it goes for the body.
  snapAim(range) {
    const { eye, look, lock } = this.input, deg = THREE.MathUtils.degToRad, straight = this.world.raycast(eye, look, range, lock ? TITAN : HOOKABLE); let best = null;
    const reach = (titan, spot, most, degrees, neck) => { // the hook must really be able to land there
      const to = spot.clone().sub(eye), d = to.length(), along = to.dot(look); if (along < 3 || d > range || straight && !straight.titan && straight.dist < d * 0.6) return null; // aiming at something much closer means that
      const off = to.clone().addScaledVector(look, -along).length(); if (off > Math.min(most, Math.tan(deg(degrees)) * along) * (this.snappedTo === titan && this.snappedNeck === !!neck ? SNAP.keep : 1)) return null; // what it already holds keeps it a little longer
      const hit = this.world.raycast(eye, dir(to), range, HOOKABLE); return hit && hit.titan === titan ? { hit, off } : null;
    };
    const wall = !!straight && !straight.titan, most = wall ? SNAP.wallMost : SNAP.bodyMost, wide = wall ? SNAP.wall : SNAP.body; // a building in reach under the crosshair is probably what you want
    for (const titan of this.world.titans) {
      if (titan.dead || titan.pos.distanceTo(eye) > range + 14) continue;
      const neck = titan.in(eye).z > titan.local.nape.z - 0.55 && reach(titan, titan.point('nape'), SNAP.neckMost, SNAP.neck, true); // never through the throat from the front
      if (neck && (!best || !best.neck || neck.off < best.off)) { best = { ...neck, neck: true }; continue; }
      if (straight && straight.titan || best && best.neck) continue; // already on a giant
      for (const c of titan.capsules()) { // the spot on this bone nearest the line you're aiming along, just inside its surface
        const s = nearestToRay(eye, look, c.a, c.b), out = s.on.clone().sub(s.line), gap = out.length() - c.r; if (gap > most * SNAP.keep) continue;
        const body = reach(titan, s.on.clone().addScaledVector(dir(out), -c.r * 0.9), most + c.r * 0.1, wide + (wall ? 0.25 : 0.5)); if (body && (!best || body.off < best.off)) best = body;
      }
    }
    return best;
  }
  // Looks well past the hooks' reach, so you can be told when something is too far.
  aimHooks() {
    const { input } = this;
    const range = this.hookRange(input.look);
    const mask = input.lock ? TITAN : HOOKABLE;
    const camRight = rightOf(dir(flat(input.look)));
    const f = dir(flat(this.forward)), snap = input.snap ? this.snapAim(range) : null, snapped = snap && snap.hit; this.snappedTo = snapped && snapped.titan; this.snappedNeck = !!(snap && snap.neck);
    for (const i of [0, 1]) {
      const sign = i ? 1 : -1, aim = this.aim[i];
      const hit = snapped || this.world.raycast(input.eye.clone().addScaledVector(camRight, 0.05 * sign), input.look, 500, mask);
      aim.ok = !!hit; aim.snapped = !!snapped;
      if (hit) { aim.point = hit.point; aim.titan = hit.titan || null; aim.bone = hit.bone; aim.normal = hit.normal; aim.kind = hit.kind; }
      aim.inRange = false;
      if (hit) {
        const to = hit.point.clone().sub(this.pos), h = dir(flat(to));
        const side = rightOf(f).dot(h) * sign; // hooks refuse targets hard on the other side
        aim.inRange = to.length() <= range && hit.dist <= range && angle(h, f) <= 110 && side >= -0.9;
      }
      aim.dist = hit ? hit.point.distanceTo(this.pos) : 0;
    }
  }

  controlHooks() {
    const { input } = this;
    this.hooks.forEach((h, i) => {
      if (this.attacking && this.slashDrops) { if (h.state === 'attached') this.releaseHook(i); return; }
      if (this.locked && !this.sliding && !['rise', 'fall', 'hard'].includes(this.landing?.kind)) return; // a hook pulls you up off the ground
      const aim = this.aim[i]; if (!input.hooks[i] || !this.heldHooks[i]) this.slipped[i] = null;
      if (this.slipped[i] && !(aim.ok && aim.dist > 6 && dir(aim.point.clone().sub(this.pos)).dot(this.slipped[i]) > 0.3)) return; // a wall run let this cable go for you, so it only fires again ahead of you
      if (input.hooks[i] && h.state === 'idle' && aim.ok && aim.inRange && !this.burst) {
        Object.assign(h, { state: 'flying', target: aim.point.clone(), length: 0, titan: aim.titan, bone: aim.bone, normal: aim.normal, kind: aim.kind });
        h.local = aim.titan ? aim.titan.toLocal(aim.bone, aim.point) : null;
        this.emit('fire', { side: i });
      } else if (!input.hooks[i] && h.state === 'attached') this.releaseHook(i);
      else if (input.hooks[i] && !this.heldHooks[i] && h.state === 'idle' && !this.burst) this.emit('nohook', { side: i });
    });
    this.heldHooks = [...input.hooks];
  }
  releaseHook(i) {
    const h = this.hooks[i];
    if (h.state !== 'attached' && h.state !== 'flying') return;
    h.state = 'returning'; h.titan = null; this.emit('release', { side: i });
  }
  dropHooks() { this.releaseHook(0); this.releaseHook(1); }

  moveHooks() {
    const step = HOOK.speed * this.dt;
    this.hooks.forEach((h, i) => {
      if (h.state === 'idle') return;
      if (h.titan) {
        if (h.titan.gone) { this.releaseHook(i); return; }
        h.target.copy(h.titan.toWorld(h.bone, h.local));
      }
      const dist = h.target.distanceTo(this.pos);
      if (h.state === 'flying') {
        h.length += step - this.vel.dot(dir(h.target.clone().sub(this.pos))) * this.dt; // the tip flies at its own speed, however fast you follow it
        if (h.length >= dist) { h.state = 'attached'; h.length = h.max = dist; h.current = dist; this.slipped[i] = null; if (!this.wallRun) this.wallUsed = null; this.emit('attach', { side: i, point: h.target.clone(), normal: h.normal, titan: h.titan, kind: h.kind }); }
      } else if (h.state === 'returning') { h.length = Math.min(h.length, dist) - step; if (h.length <= 0) h.state = 'idle'; } else h.length = dist;
    });
  }

  // While reeling, speed across the line you are being pulled along bleeds off, more so with two hooks.
  reelProjection() {
    if (this.burst || this.wallRun || !this.hooked || !this.input.reel || !this.vel.lengthSq()) return;
    const steer = this.steerDirection();
    const away = Math.max(90, angle(flat(this.vel), flat(steer))) / 90 - 1;
    const along = project(this.vel, steer);
    let across = this.vel.clone().sub(along);
    const [xz, y] = this.both ? [0.92 + 0.08 * away, 0.925] : [0.97 + 0.03 * away, 0.97];
    across.x *= xz; across.z *= xz; across.y *= y;
    if (across.lengthSq() > 1e-9 && along.lengthSq() > 1e-9) across = rotateTowards(across, along, 0.0019634955);
    this.vel.copy(across.add(along));
  }
  // The pull goes by your speed before this step, as in the reference.
  notePull() { this.pullSpeed = this.speed; this.pullAngle = angle(this.vel, this.hookDirection()); }

  hookForces() {
    const { input } = this;
    this.gasTime = clamp(this.gasTime + (input.reel ? this.dt : -2 * this.dt), 0, EASE.time);
    if (this.perched || this.burst || this.burstTurn) return;
    if (input.reel) {
      const pull = reelAcceleration(this.pullSpeed, this.pullAngle) * this.reelShare() * (input.y < 0 ? 1 - Math.min(0.9, AIR.brake * FEEL.control) : 1);
      this.push(this.steerDirection(), pull * (this.both ? SPEED.reelDouble : SPEED.reelSingle));
      this.airKeys(1);
    } else this.airKeys(AIR.free);
    this.accel.y -= !input.reel ? SPEED.reelGravBrake : this.both ? SPEED.reelGravDouble : SPEED.reelGravSingle;
  }

  // A reel softer than the reference also builds up over its first moments instead of kicking.
  reelShare() { const soft = clamp01((1 - FEEL.reel) * 4); return FEEL.reel * lerp(lerp(1, EASE.from, soft), 1, this.gasTime / EASE.time); }
  // The movement keys push where you're looking, less the closer you are to top speed that way.
  airKeys(share) {
    const { input } = this; if (!FEEL.control || (!input.x && !input.y)) return;
    const look = dir(flat(input.look)), want = dir(look.multiplyScalar(input.y).addScaledVector(rightOf(look), input.x));
    this.push(want, AIR.push * share * FEEL.control * clamp01(1.25 - this.vel.dot(want) / (0.8 * LIMIT.horizontal)));
  }

  // In the air without a hook. The keys bend your path and push you, and never slow you down unless you pull back.
  airPush() {
    if (this.burst || this.burstTurn) return;
    const l = dir(flat(this.input.look)), want = dir(l.clone().multiplyScalar(this.input.y).addScaledVector(rightOf(l), this.input.x)), v = flat(this.vel), top = 0.8 * LIMIT.horizontal;
    if (v.lengthSq() > 1 && v.dot(want) > -0.2 * v.length()) this.setXZ(rotateTowards(v, want, THREE.MathUtils.degToRad(AIR.bend) * this.dt));
    this.push(want, LIMIT.freeGas * clamp01(1 - v.dot(want) / top)); this.airKeys(AIR.free);
  }

  // --- the physics step -------------------------------------------------------------------------
  integrate() {
    const { dt, input } = this;
    const freeFall = !this.grounded && !this.hooked && this.wall === WALL.none;
    if (freeFall || (this.grounded && this.height > 1.1)) this.accel.y -= GRAVITY;
    if (this.perched) { this.accel.y -= GRAVITY; this.vel.multiplyScalar(Math.max(0, 1 - 0.5 * dt)); }
    this.vel.addScaledVector(this.accel, dt); this.accel.set(0, 0, 0);
    if (this.hooked && !input.reel && this.height <= 2.5 && !this.grounded) this.vel.multiplyScalar(perFrame(0.99, dt));

    // Cables only ever get shorter: they hold you at the closest you have been.
    this.hooks.forEach((h) => { if (h.state === 'attached') this.holdCable(h, false); });
    const steps = Math.max(1, Math.ceil(this.speed * dt / 0.25)), s = dt / steps;
    for (let i = 0; i < steps; i++) { this.pos.addScaledVector(this.vel, s); this.collide(); }
    this.hooks.forEach((h) => { if (h.state === 'attached') this.holdCable(h, true); });
    this.collide();
    if (this.world.bounds) this.world.bounds(this.pos, this.vel);
  }
  holdCable(h, fix) {
    const out = this.pos.clone().sub(h.target), d = out.length(); if (d < 1e-3) return;
    out.divideScalar(d);
    if (this.wallRun) { h.max = h.current = Math.min(d + 1, this.hookRange(this.input.look)); return; } // running on a wall, the cable pays out
    const v = this.vel.dot(out);
    if (!fix) { const room = Math.max(0, h.max - d) / this.dt; if (v > room) this.vel.addScaledVector(out, room - v); return; }
    if (this.grounded) { h.max = Math.min(d + 1, this.hookRange(this.input.look)); return; }
    if (d > h.max) this.pos.addScaledVector(out, Math.max(h.max - d, -0.6)); else h.max = d;
    h.current = d;
  }
  collide() {
    const body = this.grounded ? [[-0.2, 0.2], [0.35, 0.25]] : [[-0.72, 0.32], [-0.2, 0.32], [0.35, 0.28]];
    for (const [y, r] of body) {
      const p = this.pos.clone(); p.y += y;
      this.world.collideSphere(p, r, (n, depth) => {
        this.pos.addScaledVector(n, depth); p.addScaledVector(n, depth);
        const into = this.vel.dot(n); if (into < 0) this.vel.addScaledVector(n, -into);
      });
    }
  }

  afterStep() {
    if (this.grounded && this.wall === WALL.none) this.runOnGround();
    if (this.wall === WALL.none) {
      if (this.steering) this.airPush();
      if (this.hooked) this.hookForces();
    }
    for (const k of ['burst', 'burstTurn']) if (this[k] && this[k].next().done) this[k] = null;
    if (this.grounded) { this.burst = this.burstTurn = null; this.tankDrain = 0; }
    this.fillTank();
  }

  capSpeed() {
    this.vel.y = clamp(this.vel.y, -LIMIT.vertical, LIMIT.vertical);
    const s = this.speedXZ; if (s > LIMIT.horizontal) { this.vel.x *= LIMIT.horizontal / s; this.vel.z *= LIMIT.horizontal / s; }
  }

  // --- facing -------------------------------------------------------------------------------------
  face(d, rate, roll = 0) {
    if (d.lengthSq() < 1e-9) return;
    const q = lookRotation(d);
    if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), THREE.MathUtils.degToRad(roll)));
    this.rot.slerp(q, clamp01(rate * this.dt));
  }
  lean() {
    const h = this.hookDirection(), hf = flat(h);
    const side = angle(flat(this.side), hf);
    const a = Math.min(37.5, angle(flat(this.vel), hf) / 2) + 37.5 - Math.min(37.5, angle(h, hf) / 2);
    const low = this.height < LIMIT.takeOffHeight ? 0.33 : 1;
    return Math.min(75, a) * low * (side <= 88.5 ? -1 : side < 91.5 ? 0 : 1);
  }
  turn() {
    const { input } = this;
    if (this.locked || this.wall !== WALL.none || this.flip || this.burst || this.burstTurn) {
      if (this.landing) { const f = flat(this.forward); this.face(f, 20); }
      return;
    }
    const toHook = () => { const h = flat(this.hookDirection()); return h.lengthSq() > 1e-4 ? h : flat(this.forward); };
    if (this.perched) return this.face(toHook(), 5);
    if (!this.grounded && this.hooked) {
      if (this.stationary) return this.face(toHook(), 5);
      const d = input.reel ? dir(this.vel) : this.hookDirection().addScaledVector(this.vel, 0.1);
      return this.face(d, 5, this.lean());
    }
    if (this.sliding || this.slideRise > 0 && this.grounded) return;
    const l = dir(flat(input.look));
    let d = l.clone().multiplyScalar(input.y).addScaledVector(rightOf(l), input.x);
    if (!d.lengthSq()) d = flat(this.forward);
    this.face(d, 5);
  }

  // --- knocked down -------------------------------------------------------------------------
  // A kick or a wild arm throws you, a stomp flattens you. You lie there for a moment and can't do anything about it.
  get canStun() { return !this.stun && !this.grabbed && !this.evade && !this.dead && this.time >= this.stunSafe; }
  knock(kind, out) {
    this.dropHooks(); this.wallRun = this.flip = this.kick = this.leftWall = null; this.burst = this.burstTurn = this.jump = this.landing = this.wallStop = this.wallJump = null; this.wall = WALL.none; this.perched = this.takeOff = this.sliding = false; this.primed = false; this.slash = -1;
    if (kind === 'stomp') { this.vel.set(0, Math.min(0, this.vel.y), 0); this.runSpeed = 0; } else { this.vel.copy(dir(flat(out))).multiplyScalar(STUN.out).setY(STUN.up); this.grounded = false; this.pos.y += 0.15; this.next.copy(this.pos); }
    this.stun = { kind, t: 0, time: STUN[kind] ?? STUN.kick, down: kind === 'stomp', air: 0 };
  }
  tickStun(input) {
    const s = this.stun; this.landing = null; if (!s.down) { s.air += TICK; if (this.grounded && s.air > 0.15 || s.air > STUN.longest) { s.down = true; this.emit('land', { fall: 20 }); } } else s.t += TICK;
    if (s.t >= s.time) { this.stun = null; this.stunSafe = this.time + STUN.safe; this.emit('up'); return input; }
    if (s.down) this.runSpeed *= 0.85; this.heldHooks = [...input.hooks];
    return { ...input, x: 0, y: 0, reel: true, stop: false, jumpPressed: false, hooks: [false, false], vertical: 0, taps: [], slash: false, slashTap: false };
  }

  // --- being caught ---------------------------------------------------------------------------------
  startEvade() { // a slash at the instant of a grab cuts the hand and carries you through
    const v = (this.slashVel || this.vel).clone();
    this.evade = { t: 0, v }; this.dropHooks(); this.burst = this.burstTurn = null; this.primed = false; this.releasedAt = -9; this.slashGap = 9; this.slash = -1;
    this.turned = null; if (v.lengthSq() > 1) this.rot.copy(lookRotation(v));
  }
  tickEvade() {
    const e = this.evade; e.t += this.dt * 1.4925;
    this.accel.set(0, 0, 0);
    this.vel.copy(e.v).multiplyScalar(lerp(1, 0.4, e.t));
    this.moveHooks(); this.integrate(); this.accel.set(0, 0, 0); this.checkGround(); this.grounded = false;
    this.next.copy(this.pos).addScaledVector(this.vel, this.dt); this.lastVel.copy(this.vel);
    if (e.t >= 1) this.evade = null;
  }
  grab(by) {
    this.dropHooks(); this.hooks.forEach((h) => { h.state = 'idle'; });
    this.grabbed = by; this.stun = null; this.vel.set(0, 0, 0); this.accel.set(0, 0, 0);
    this.wallRun = this.flip = this.kick = null; this.burst = this.burstTurn = this.jump = this.landing = this.wallStop = this.wallJump = null; this.wall = WALL.none; this.primed = false; this.releasedAt = -9; this.slashGap = 9; this.slash = -1; this.reeling = this.steering = false; this.tankDrain = 0;
    this.emit('grabbed');
  }
  letGo() { this.waitSlash = true; this.freedAt = this.time; this.grabbed = null; this.grounded = false; this.vel.set(0, 0, 0); this.next.copy(this.pos); this.emit('freed'); }
}
export { CAMERA };
