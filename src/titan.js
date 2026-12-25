// Titans: a 15 meter body posed from joints, and the brain that walks it around and reaches for you.
// The joints are the truth for hooks, collisions and cuts. The mesh is drawn from the same joints.
// Local space: forward is -Z, right is +X, feet on y = 0.
import { V, UP, clamp, clamp01, lerp, ratio, dir, flat, angle, THREE } from './math.js';
import { TICK, TITAN, SLASH } from './config.js';
import { closestOnSegment } from './world.js';
import { clear } from './city.js';

export const BODY = {
  hip: 0.95, thigh: 3.95, shin: 3.95, ankle: 0.55, spine: 3.9, shoulder: 1.6, shoulderDrop: 0.1,
  neck: 1.25, head: 1.15, upperArm: 2.9, foreArm: 2.7, hand: 1.25, pelvis: 8.62,
};
export const PARTS = [ // [name, from joint, to joint, radius]
  ['pelvis', 'pelvis', 'waist', 1.0], ['chest', 'waist', 'chest', 1.2], ['neck', 'chest', 'neck', 0.55], ['head', 'neck', 'headTop', 0.72],
  ...['L', 'R'].flatMap((s) => [
    ['upperArm' + s, 'shoulder' + s, 'elbow' + s, 0.5], ['foreArm' + s, 'elbow' + s, 'wrist' + s, 0.42], ['hand' + s, 'wrist' + s, 'fingers' + s, 0.5],
    ['thigh' + s, 'hip' + s, 'knee' + s, 0.72], ['shin' + s, 'knee' + s, 'ankle' + s, 0.5], ['foot' + s, 'heel' + s, 'toe' + s, 0.32],
  ]),
];

const rotX = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x, v.y * c - v.z * s, v.y * s + v.z * c); };
const rotY = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c + v.z * s, v.y, -v.x * s + v.z * c); };
const rotZ = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c - v.y * s, v.x * s + v.y * c, v.z); };

// Two-bone reach from a to target: returns the middle joint and where the end really gets to.
export function reach(a, target, l1, l2, pole) {
  const to = target.clone().sub(a), d = clamp(to.length(), Math.abs(l1 - l2) + 0.2, l1 + l2 - 0.02), u = dir(to);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = dir(pole.clone().addScaledVector(u, -pole.dot(u)));
  return { mid: a.clone().addScaledVector(u, x).addScaledVector(p, h), end: a.clone().addScaledVector(u, d) };
}

export const restPose = () => ({
  pelvisY: BODY.pelvis, pelvisX: 0, pelvisZ: 0, pitch: 0.06, roll: 0, twist: 0, headPitch: 0, headYaw: 0, headRoll: 0, fall: 0, jaw: 0,
  handL: V(-2.9, 7.3, -0.7), handR: V(2.9, 7.3, -0.7), footL: V(-1.15, 0, 0), footR: V(1.15, 0, 0), curl: 0.2,
});

// Turns a few pose numbers into every joint position, in local space.
export function solvePose(p) {
  const j = {}, B = BODY;
  j.pelvis = V(p.pelvisX, p.pelvisY, p.pelvisZ);
  const torso = (v) => rotY(rotZ(rotX(v, -p.pitch), p.roll), p.twist).add(j.pelvis);
  j.waist = rotY(rotX(V(0, 1.4, 0), -p.pitch * 0.5), p.twist * 0.4).add(j.pelvis);
  j.chest = torso(V(0, B.spine, 0));
  const head = (v) => rotY(rotZ(rotX(v, -p.pitch * 0.55 - p.headPitch), p.roll * 0.5 + p.headRoll), p.twist + p.headYaw).add(j.chest);
  j.neck = head(V(0, B.neck, -0.15)); j.headTop = head(V(0, B.neck + B.head, -0.3));
  j.mouth = head(V(0, B.neck + 0.35, -1.15)); j.face = head(V(0, B.neck + 0.8, -1.4));
  j.nape = torso(V(0, B.spine + 0.85, 0.75));
  for (const [s, k] of [['L', -1], ['R', 1]]) {
    const sh = j['shoulder' + s] = torso(V(k * B.shoulder, B.spine - B.shoulderDrop, 0));
    const hand = p['hand' + s];
    const arm = reach(sh, hand, B.upperArm, B.foreArm, V(k * 0.7, -0.5, 0.9));
    j['elbow' + s] = arm.mid; j['wrist' + s] = arm.end;
    const along = dir(arm.end.clone().sub(arm.mid)).addScaledVector(V(-k * 0.6, 0, -0.5), p.curl);
    j['fingers' + s] = arm.end.clone().addScaledVector(dir(along), B.hand);
    const hip = j['hip' + s] = rotY(V(k * B.hip, -0.3, 0), p.twist * 0.3).add(j.pelvis);
    const foot = p['foot' + s], leg = reach(hip, V(foot.x, foot.y + B.ankle, foot.z), B.thigh, B.shin, V(k * 0.12, 0, -1));
    j['knee' + s] = leg.mid; j['ankle' + s] = leg.end;
    const drop = foot.y > 0.1 ? -0.25 : -0.22;
    j['heel' + s] = leg.end.clone().add(V(0, drop, 0.55)); j['toe' + s] = leg.end.clone().add(V(k * 0.15, foot.y > 0.6 ? -0.6 : drop, -1.6));
  }
  if (p.fall) for (const k in j) { // tipping over around the ankles
    const v = rotX(j[k], -p.fall * Math.PI / 2 * 0.97); j[k].set(v.x, Math.max(v.y + p.fall * 0.9, 0.4), v.z);
  }
  return j;
}

const near = (a, b, t) => a.lerp(b, t);
let nextId = 1;

export class Titan {
  constructor(city, pos, yaw = 0, rand = Math.random) {
    this.id = nextId++; this.city = city; this.world = city.world; this.rand = rand;
    this.pos = pos.clone(); this.yaw = yaw; this.prevPos = pos.clone(); this.prevYaw = yaw;
    this.pose = restPose(); this.local = solvePose(this.pose); this.prevLocal = this.local;
    this.state = 'idle'; this.t = 0; this.speed = 0; this.phase = 0; this.walkRatio = 0.7 + 0.3 * rand();
    this.clock = { attack: 0, turn: 0, walk: 0.5 }; this.alert = 0; this.hiddenFor = 0; this.blockedFor = 0;
    this.injured = { L: 0, R: 0, knee: 0 }; this.dead = false; this.gone = false; this.deadFor = 0;
    this.attack = null; this.path = null; this.holding = null; this.bump = 0; this.contact = 0;
    this.events = []; this.sway = rand() * 9; this.refresh();
  }

  // --- shape --------------------------------------------------------------------------------
  refresh() {
    this.cos = Math.cos(this.yaw); this.sin = Math.sin(this.yaw);
    this.joints = {};
    for (const k in this.local) this.joints[k] = this.out(this.local[k]);
    this.shape = PARTS.map(([bone, a, b, r]) => ({ bone, a: this.joints[a], b: this.joints[b], r }));
  }
  out(v) { return V(v.x * this.cos + v.z * this.sin + this.pos.x, v.y + this.pos.y, -v.x * this.sin + v.z * this.cos + this.pos.z); }
  in(p) { const x = p.x - this.pos.x, z = p.z - this.pos.z; return V(x * this.cos - z * this.sin, p.y - this.pos.y, x * this.sin + z * this.cos); }
  capsules() { return this.shape; }
  point(part) { return part === 'nape' ? this.joints.nape : this.joints[part]; }
  get forward() { return V(-this.sin, 0, -this.cos); }
  hand(s) { return this.joints['wrist' + s].clone().lerp(this.joints['fingers' + s], 0.6); }
  // A hook remembers where along a bone it bit, so it rides the bone as it moves.
  boneFrame(bone) {
    const s = this.shape.find((c) => c.bone === bone), y = dir(s.b.clone().sub(s.a));
    let x = this.forward.cross(y); if (x.lengthSq() < 1e-3) x = V(this.cos, 0, -this.sin); x.normalize();
    return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(s.a);
  }
  toLocal(bone, p) { return p.clone().applyMatrix4(this.boneFrame(bone).invert()); }
  toWorld(bone, p) { return p.clone().applyMatrix4(this.boneFrame(bone)); }

  emit(type, data = {}) { this.events.push({ type, titan: this, ...data }); }
  go(state) { this.state = state; this.t = 0; }

  // --- brain --------------------------------------------------------------------------------
  tick(player, others, dt = TICK) {
    this.prevPos.copy(this.pos); this.prevYaw = this.yaw; this.prevLocal = this.local;
    this.t += dt; this.sway += dt; this.contact = Math.max(0, this.contact - dt); this.bump = Math.max(0, this.bump - dt);
    for (const k in this.clock) this.clock[k] = Math.max(0, this.clock[k] - dt);
    for (const k of ['L', 'R']) this.injured[k] = Math.max(0, this.injured[k] - dt);
    if (this.dead) this.tickDead(dt);
    else {
      const alive = player && !player.dead;
      if (this.injured.knee > 0 && this.state !== 'fall' && this.state !== 'kneel' && this.state !== 'rise') this.go('fall');
      switch (this.state) {
        case 'fall': this.speed = 0; if (this.t > 0.75) this.go('kneel'); break;
        case 'kneel':
          this.injured.knee -= dt; if (this.injured.knee <= 0) { this.injured.knee = 0; this.go('rise'); }
          if (alive) this.tryAttack(player);
          break;
        case 'rise': if (this.t > 1.5) this.go('idle'); break;
        case 'attack': this.speed = lerp(this.speed, 0, 0.1); this.tickAttack(player, dt); break;
        case 'eat': this.speed = 0; if (this.t > 5.417 || !this.holding) { this.holding = null; this.clock.attack = TITAN.attackCooldown * 1.5; this.go('idle'); } break;
        case 'turn': this.yaw += this.turnBy * dt / TITAN.turnTime * (Math.PI / 2) * Math.sin(Math.PI * clamp01(this.t / TITAN.turnTime)); this.speed = 0; if (this.t >= TITAN.turnTime) { if (this.aggro) this.clock.turn = TITAN.turnCooldown; this.go('idle'); } break;
        default: this.roam(alive ? player : null, others, dt);
      }
    }
    this.animate(player, dt);
    this.refresh();
  }

  facing(p) { const v = this.in(p); return Math.atan2(-v.x, -v.z); } // signed, + is to its left

  get aggro() { return this.alert >= TITAN.alertLimit; }
  // It takes a titan a few seconds to notice you: sooner when you are close, in front of it or hooked
  // to it, and hardly ever from behind. Losing sight of you for a while makes it forget.
  notice(player, dt) {
    const d = Math.hypot(player.pos.x - this.joints.headTop.x, player.pos.z - this.joints.headTop.z), front = Math.cos(this.facing(player.pos));
    const near = d < 6 ? 5 : d < 12 ? 3 - d / 12 : d < 54 ? 1 - (d - 12) / 42 : -ratio(d, 54, 60);
    const side = front < -0.5 ? -(1 - ratio(front, -1, -0.5)) : ratio(front, -0.5, 0.5);
    const hooked = player.hooks.some((h) => h.state === 'attached' && h.titan === this);
    this.hiddenFor = this.world.blocked(this.joints.headTop, player.pos) ? this.hiddenFor + dt : 0;
    if (this.hiddenFor > TITAN.forgetHidden || (this.aggro && this.blockedFor > TITAN.forgetBlocked)) { this.alert = 0; this.hiddenFor = 0; this.blockedFor = 0; this.clock.walk = 1; }
    else if (!this.hiddenFor || this.aggro) this.alert = clamp(this.alert + 1.2 * (20 * near + 10 * side + 15 * hooked) * dt, 0, 100);
  }

  roam(player, others, dt) {
    let goal = null, chase = false;
    if (player) {
      this.notice(player, dt);
      if (this.aggro) {
        chase = true; if (this.tryAttack(player)) return;
        goal = flat(player.pos).setY(0);
        // Someone up on a roof is watched from the street below them.
        if (!clear(this.world, this.pos, goal, 1.6)) goal = this.follow(goal);
        else this.path = null;
      }
    }
    if (!goal) goal = this.wander();
    const to = goal.clone().sub(this.pos).setY(0), dist = to.length();
    let a = this.facing(goal);
    const near = chase && dist < 4.5;
    if (Math.abs(a) > THREE.MathUtils.degToRad(this.speed > 1 ? 100 : 75) && this.clock.turn <= 0 && dist > 1.5) {
      this.turnBy = clamp(a, -Math.PI, Math.PI); this.clock.turn = chase ? TITAN.turnCooldown : 0.6; this.go('turn'); return;
    }
    if (near) a = this.facing(player.pos);
    const deg = Math.abs(THREE.MathUtils.radToDeg(a)), rate = (deg > 90 ? deg - 90 : deg) / 90 * 0.92 + 0.262; // past a right angle it has to stop and turn round
    this.yaw += clamp(a, -rate * dt, rate * dt);
    const want = near ? 0 : (chase ? TITAN.chaseSpeed : TITAN.wanderSpeed * this.walkRatio) * clamp01(1.25 - Math.abs(a) / 1.6);
    this.speed += clamp(want - this.speed, -4 * dt, 2.4 * dt);
    if (this.clock.walk > 0 && !chase) this.speed = lerp(this.speed, 0, 0.08);
    this.move(others, dt, chase);
  }
  move(others, dt, chase) {
    const step = this.forward.multiplyScalar(this.speed * dt), before = this.pos.clone();
    this.pos.add(step);
    for (const o of others) if (o !== this && !o.dead) { // titans keep out of each other's way
      const d = Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z);
      if (d < 7.2 && d > 0.01) { const k = Math.min(0.1, (7.2 - d) / 2) / d; this.pos.x += (this.pos.x - o.pos.x) * k; this.pos.z += (this.pos.z - o.pos.z) * k; }
    }
    const body = V(this.pos.x, 6, this.pos.z);
    this.world.collideSphere(body, 1.9, (n, depth) => { if (Math.abs(n.y) < 0.9) { this.pos.addScaledVector(flat(n), depth); body.addScaledVector(flat(n), depth); } });
    const moved = Math.hypot(this.pos.x - before.x, this.pos.z - before.z);
    if (this.speed > 1.5 && moved < this.speed * dt * 0.35) this.blockedFor += dt; else this.blockedFor = Math.max(0, this.blockedFor - dt * 2);
    if (this.blockedFor > 1 && !chase) { this.path = null; this.target = null; this.blockedFor = 0; }
    const was = this.phase; this.phase = (this.phase + moved / 8.6) % 1;
    for (const at of [0.25, 0.75]) if (was < at && this.phase >= at || (was > this.phase && at < 0.5 && was < 1 && this.phase >= at)) this.emit('step');
  }
  nearestNode(p) { let best = null, bd = 1e9; for (const n of this.city.nodes) { const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2; if (d < bd) { bd = d; best = n; } } return best; }
  wander() {
    if (!this.target || Math.hypot(this.target.x - this.pos.x, this.target.z - this.pos.z) < 3) {
      const from = this.target || this.nearestNode(this.pos);
      if (!this.target) this.target = from;
      else {
        const f = this.forward, options = from.links.filter((n) => n !== this.lastNode);
        const score = (n) => dir(flat(n.pos.clone().sub(from.pos))).dot(f) + this.rand() * 1.1 + (this.lure ? dir(flat(n.pos.clone().sub(from.pos))).dot(dir(flat(this.lure.clone().sub(from.pos)))) * 1.1 : 0);
        this.lastNode = from; this.target = (options.length ? options : from.links).reduce((a, n) => (score(n) > score(a) ? n : a));
      }
    }
    return this.target.pos;
  }
  // Shortest way through the streets toward somewhere it can't walk straight to.
  follow(goal) {
    const end = this.nearestNode(goal);
    if (!this.path || this.path.end !== end || !this.path.list.length) {
      const start = this.nearestNode(this.pos), cost = new Map([[start, 0]]), from = new Map(), open = [start];
      while (open.length) {
        open.sort((a, b) => cost.get(b) + b.pos.distanceTo(end.pos) - cost.get(a) - a.pos.distanceTo(end.pos));
        const n = open.pop(); if (n === end) break;
        for (const m of n.links) { const c = cost.get(n) + n.pos.distanceTo(m.pos); if (!cost.has(m) || c < cost.get(m)) { cost.set(m, c); from.set(m, n); if (!open.includes(m)) open.push(m); } }
      }
      const list = [end]; while (from.has(list[0])) list.unshift(from.get(list[0]));
      this.path = { end, list };
    }
    const l = this.path.list;
    while (l.length > 1 && (Math.hypot(l[0].x - this.pos.x, l[0].z - this.pos.z) < 4 || clear(this.world, this.pos, l[1].pos, 2))) l.shift();
    return l[0].pos;
  }

  // --- reaching for you --------------------------------------------------------------------------
  // Where you'll be when the hand gets there.
  predict(player) {
    if (player.grounded) return player.pos.clone();
    return player.pos.clone().addScaledVector(player.vel, TITAN.lead);
  }
  tryAttack(player) {
    if (this.clock.attack > 0 || player.grabbed || player.evade) return false;
    const R = TITAN.reach, kneeling = this.state === 'kneel';
    const world = this.predict(player), p = this.in(world), now = this.in(player.pos);
    const hips = V(0, this.local.pelvis.y, 0), chest = V(0, this.local.shoulderL.y / 2 + this.local.shoulderR.y / 2, 0), nape = this.local.nape;
    const front = p.z < 0, both = this.injured.L > 0 && this.injured.R > 0;
    let kind = null;
    if (p.distanceTo(chest) <= R) {
      const mouth = V(0, this.local.mouth.y, 0);
      if (front) {
        if (now.z < this.local.mouth.z && p.distanceTo(mouth) <= R * 0.55) kind = 'bite';
        else if (!both && now.z < 0) kind = 'grab';
      } else if (!both && !kneeling) {
        if (p.distanceTo(chest) > R * 0.8 && Math.abs(p.x) > R * 0.4) kind = 'grab';
        else if (player.speed > 15 && p.distanceTo(nape) <= R * 0.4 && p.y - nape.y <= 2 && p.y - nape.y >= -1) kind = 'nape';
      }
    } else if (p.distanceTo(hips) <= R && p.y <= hips.y - R * 0.2 && p.y >= hips.y - R * 0.5) {
      if (front ? now.z < 0 : Math.abs(p.x) >= R * 0.35 && Math.abs(p.x) <= R * 0.8) kind = both ? null : 'low';
    } else if (p.length() <= R * 1.05 && p.y <= 2 && front) kind = !kneeling && Math.hypot(p.x, p.z) < 3.4 ? 'stomp' : both ? null : 'low';
    if (!kind) return false;
    let side = p.x < 0 ? 'L' : 'R';
    if (kind !== 'bite' && kind !== 'stomp' && this.injured[side] > 0) { if (Math.abs(p.x) > 2) return false; side = side === 'L' ? 'R' : 'L'; }
    this.attack = { kind, side, aim: p, hit: false, kneeling, from: this.pose['hand' + side].clone() };
    this.go('attack'); this.emit('attack', { kind });
    return true;
  }
  // Attacks play a windup, then the reference's motion at a giant's pace.
  get swingTime() { return Math.max(0, this.t - TITAN.windup) * TITAN.pace; }
  get activeHand() { const a = this.attack; return this.state === 'attack' && a.kind !== 'bite' && a.kind !== 'stomp' && this.swingTime > 0.3 && this.swingTime <= 0.67 && this.injured[a.side] <= 0 ? a.side : null; }
  get biting() { return this.state === 'attack' && this.attack.kind === 'bite' && this.swingTime > 0.22 && this.swingTime <= 0.5; }
  get stomping() { return this.state === 'attack' && this.attack.kind === 'stomp' && this.swingTime >= 0.45 && this.swingTime < 0.75 ? this.attack.side : null; }
  tickAttack(player, dt) {
    const a = this.attack, end = a.kind === 'stomp' ? 1.5 : 1.208;
    if (player && !player.dead && !player.grabbed && this.t < TITAN.commit) { // follows you until it commits
      const want = this.in(player.pos.clone().addScaledVector(player.vel, player.grounded ? 0.1 : Math.max(0.08, TITAN.lead - this.t)));
      a.aim.lerp(want, 1 - Math.pow(0.9, dt * 60)); a.spot = this.out(a.aim);
    } else if (a.spot) a.aim.copy(this.in(a.spot)); // then goes for that place, even while the body still slides
    if (a.kind === 'stomp' && this.swingTime >= 0.6 && !a.hit) { a.hit = true; this.emit('step', { heavy: true }); }
    if (this.swingTime >= end) { this.clock.attack = TITAN.attackCooldown; const k = a.kneeling; this.attack = null; this.go(k && this.injured.knee > 0 ? 'kneel' : 'idle'); }
  }
  hold(player, side) { this.holding = { player, side }; this.attack = null; this.go('eat'); }
  letGo() { this.holding = null; }
  hurtHand(side) { this.injured[side] = TITAN.handHeals; this.clock.attack = TITAN.attackCooldown; if (this.state === 'attack' || this.state === 'eat') { this.attack = null; this.holding = null; this.go('idle'); } }
  hurtKnee(side) { if (this.injured.knee > 0) return false; this.injured.knee = TITAN.kneeHeals; this.kneeSide = side; this.attack = null; this.go('fall'); return true; }
  kill() { this.dead = true; this.holding = null; this.attack = null; this.wasKneeling = this.injured.knee > 0; this.go('dead'); this.emit('death'); }
  tickDead(dt) { this.speed = 0; this.deadFor += dt; if (this.deadFor > 9) this.gone = true; if (!this.thud && this.pose.fall > 0.93) { this.thud = true; this.emit('step', { heavy: true }); } }

  // --- body ---------------------------------------------------------------------------------------
  animate(player, dt) {
    const p = this.pose, q = restPose(), k = (r) => 1 - Math.pow(1 - r, dt * 60 * TITAN.pace);
    const go = clamp01(this.speed / 5.2), ph = this.phase * 2 * Math.PI;
    let rate = 0.12, handRate = { L: 0.12, R: 0.12 }, footRate = 0.35;
    const stride = 2.15 * go, foot = (off) => {
      const u = (this.phase + off) % 1;
      return u < 0.5 ? { z: lerp(-stride, stride, u * 2), y: 0 } : { z: lerp(stride, -stride, (u - 0.5) * 2), y: Math.sin((u - 0.5) * 2 * Math.PI) * 1.3 * go };
    };
    const L = foot(0.75), R = foot(0.25);
    q.footL.z = L.z; q.footL.y = L.y; q.footR.z = R.z; q.footR.y = R.y;
    q.pelvisY -= 0.35 * go - 0.18 * go * Math.cos(ph * 2); q.pitch = 0.05 + 0.14 * go; q.twist = 0.16 * go * Math.sin(ph); q.pelvisX = Math.sin(ph) * -0.18 * go;
    q.roll = Math.sin(this.sway * 0.8) * 0.025; q.handL.z += Math.sin(ph) * 1.5 * go; q.handR.z -= Math.sin(ph) * 1.5 * go;
    q.headRoll = Math.sin(this.sway * 0.37) * 0.09;
    if (this.state === 'turn') { const s = Math.sin(this.t / TITAN.turnTime * Math.PI); q.footL.y = Math.max(0, Math.sin(this.t / TITAN.turnTime * 2 * Math.PI)) * 0.8; q.footR.y = Math.max(0, -Math.sin(this.t / TITAN.turnTime * 2 * Math.PI)) * 0.8; q.pelvisY -= 0.2 * s; }
    if (this.aggro && player && !this.dead) { // looks at you
      const v = this.in(player.pos).sub(this.local.chest);
      q.headYaw = clamp(Math.atan2(-v.x, -v.z), -1.1, 1.1); if (v.z > 0) q.headYaw = clamp(-v.x, -1, 1) * 1.1;
      q.headPitch = clamp(Math.atan2(-(v.y - 1.5), Math.hypot(v.x, v.z)), -0.6, 0.7);
      if (this.in(player.pos).length() < 22) { q.handL.add(V(0.2, 1.1, -1.4)); q.handR.add(V(-0.2, 1.1, -1.4)); }
    }
    const down = this.state === 'fall' || this.state === 'kneel' || (this.attack && this.attack.kneeling) || (this.state === 'eat' && this.injured.knee > 0) || (this.dead && this.wasKneeling);
    if (down) { q.pelvisY = 4.7; q.footL.set(-1.35, 0, 3.1); q.footR.set(1.35, 0, 3.1); q.pitch = 0.2; q.handL.y -= 3.2; q.handR.y -= 3.2; rate = 0.1; }
    if (this.state === 'attack') this.animateAttack(q, handRate, (r) => { rate = r; });
    if (this.state === 'eat' && this.holding) {
      const s = this.holding.side, m = this.t > TITAN.eatTime - 0.7 ? 1 : 0;
      const mouth = this.local.mouth, x = s === 'L' ? -1 : 1;
      q['hand' + s] = V(x * (m ? 0.35 : 0.9), mouth.y - (m ? 0.5 : 1.0), mouth.z - (m ? 0.9 : 2.6)); q.headPitch = 0.15; q.headYaw = 0; q.jaw = m || 0.25; handRate[s] = 0.06; q.curl = 1.1;
    }
    for (const s of ['L', 'R']) if (this.injured[s] > 0 && !this.dead) { q['hand' + s] = V(s === 'L' ? -2.3 : 2.3, q.pelvisY - 1.9, 0.3); }
    if (this.dead) {
      q.fall = clamp01((this.t - 0.25) / 1.6) ** 2; q.handL.set(-2.6, 7.5, 0.6); q.handR.set(2.6, 7.5, 0.6); q.headPitch = 0.4; q.jaw = 0.5; q.headYaw = 0;
      p.fall = q.fall * (this.wasKneeling ? 0.92 : 1); footRate = 0.05;
    } else p.fall = 0;
    for (const n of ['pelvisY', 'pelvisX', 'pelvisZ', 'pitch', 'roll', 'twist', 'headPitch', 'headYaw', 'headRoll', 'jaw', 'curl']) p[n] = lerp(p[n], q[n], k(rate));
    near(p.handL, q.handL, k(handRate.L)); near(p.handR, q.handR, k(handRate.R)); near(p.footL, q.footL, k(footRate)); near(p.footR, q.footR, k(footRate));
    this.local = solvePose(p);
  }
  animateAttack(q, handRate, setRate) {
    const a = this.attack, t = this.swingTime, s = a.side, x = s === 'L' ? -1 : 1, aim = a.aim;
    q.headYaw = clamp(Math.atan2(-aim.x, -aim.z), -1, 1);
    if (a.kind === 'bite') {
      const back = t < 0.18; q.jaw = t < 0.42 ? 1 : 0; setRate(0.28);
      q.pitch = back ? -0.18 : t < 0.55 ? clamp(0.3 + (13.6 - aim.y) * 0.16, 0.1, 0.95) : 0.1; q.pelvisZ = back ? 0.4 : t < 0.55 ? -1.0 : 0; q.twist = back ? 0 : clamp(-aim.x * 0.12, -0.35, 0.35);
      q.headPitch = back ? -0.2 : clamp((13.6 - aim.y) * 0.1, -0.5, 0.4); return;
    }
    if (a.kind === 'stomp') {
      const f = 'foot' + s, r = clamp(Math.hypot(aim.x, aim.z), 0.8, TITAN.reach * 0.715), d = dir(flat(aim));
      const tx = d.x * r, tz = Math.min(-0.8, d.z * r) + 0.9; setRate(0.2);
      if (t < 0.9) { q[f].set(clamp(tx, x < 0 ? -4 : -0.6, x < 0 ? 0.6 : 4), t < 0.45 ? 3.4 : 0, tz); q.pelvisZ = -0.7; q.pelvisY -= 0.5; q.roll = x * 0.12; }
      q.pitch = 0.3; q.headPitch = 0.4; return;
    }
    // Hands: draw back where you can see it, sweep through where you'll be, then return.
    const shoulder = this.local['shoulder' + s], low = clamp01((9.5 - aim.y) / 8), far = clamp01((Math.hypot(aim.x, aim.z) - 3.5) / 3);
    setRate(0.17);
    if (t < 0.8) { q.pitch = 0.1 + low * (1 + 0.22 * far); q.pelvisY -= a.kneeling ? 0.8 : low * (2.6 + 0.9 * far); q.pelvisZ = low * (0.9 - 1.7 * far); q.twist = clamp(-aim.x * 0.09 * (aim.z < 0 ? 1 : 2.4), -0.8, 0.8); if (low > 0.4) q['foot' + s].z += 1.4;
      const o = s === 'L' ? 'R' : 'L'; if (this.injured[o] <= 0) { q['hand' + o] = V(-x * 2.7, lerp(7.3, 3.6, low), -0.7 - 1.6 * low); handRate[o] = 0.2; } } // the other arm hangs down as it bends
    q.curl = t < 0.5 ? -0.25 : 1.0;
    if (a.kind === 'nape') { // slaps at the back of its own neck
      q['hand' + s] = t < 0.25 ? V(x * 3.4, 13.5, -0.5) : t < 0.7 ? this.local.nape.clone().add(V(-x * 0.5, 0.2, 0.7)) : q['hand' + s]; handRate[s] = 0.32; return;
    }
    const to = aim.clone().sub(shoulder), back = V(x * 2.4, 1.6, 1.6).add(shoulder);
    const through = aim.clone().add(dir(V(-x * 0.8, 0, -0.5)).multiplyScalar(t > 0.5 ? 1.2 : -0.2));
    if (t < 0.26) { q['hand' + s] = back; handRate[s] = 0.2; } else if (t < 0.7) { q['hand' + s] = through.addScaledVector(dir(to), -0.7); handRate[s] = 0.3; } else handRate[s] = 0.1;
  }
}

// How far a moving point's path passes from a body point.
export const sweepDistance = (from, to, point) => closestOnSegment(point, from, to).distanceTo(point);
export { SLASH, UP, angle };
