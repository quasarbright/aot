// The rules of a run: titans arriving, cuts, grabs, score, streak and the end. No drawing here.
import { V, UP, clamp, clamp01, ratio, dir, rng } from './math.js';
import { TICK, LIMIT, SLASH, TITAN, SPAWN } from './config.js';
import { Player } from './player.js';
import { Titan, sweepDistance } from './titan.js';
import { closestOnSegment } from './world.js';

export const REACH = { nape: 1.9, calf: 1.6, eyes: 1.5, hand: 1.35, swipe: 1.9, mouth: 1.5, foot: 1.9 };
const CUTS = [[0.82, 'Superb Cut!'], [0.6, 'Excellent Cut!'], [0.3, 'Great Cut!'], [0, 'Clean Cut!']];

export class Game {
  constructor(city, { seed = Date.now(), titans = true } = {}) {
    this.city = city; this.world = city.world; this.seed = seed; this.spawning = titans;
    this.player = new Player(this.world, city.playerSpawn, 0);
    this.reset();
  }
  reset() {
    this.rand = rng(this.seed);
    this.player.reset(this.city.playerSpawn, 0); this.player.events.length = 0;
    this.titans = []; this.world.titans = this.titans; this.events = [];
    this.time = 0; this.kills = 0; this.score = 0; this.streak = 0; this.streakLeft = 0; this.bestStreak = 0; this.over = null;
    this.spawned = 0; this.spawnIn = 0; this.lastSpawn = -1; this.lastEscape = -Infinity; this.escapes = 0; this.grabTime = 0; this.eatAt = TITAN.eatTime; this.playerContact = 0; this.swing = null;
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  tick(input) {
    const p = this.player;
    this.time += TICK;
    if (!this.over) p.tick(input);
    for (const t of this.titans) t.tick(this.over ? null : p, this.titans);
    this.titans = this.world.titans = this.titans.filter((t) => !t.gone);
    if (!this.over) { this.checkGrab(); this.checkSlash(); this.checkTitanHits(); }
    if (this.spawning) this.spawn();
    if (this.streak && !this.over && (this.streakLeft -= TICK) <= 0) { this.streak = 0; this.streakLeft = 0; }
    for (const e of p.events) this.events.push({ ...e, who: 'player' });
    p.events.length = 0;
    for (const t of this.titans) { this.events.push(...t.events); t.events.length = 0; }
  }

  // --- arrivals --------------------------------------------------------------------------------
  spawn() {
    const alive = this.titans.filter((t) => !t.dead).length;
    for (const t of this.titans) t.lure = this.player.pos;
    if (alive >= SPAWN.max || (this.spawnIn -= TICK) > 0) return;
    if (!this.spawned) { // the first one is already in town with its back to you, so a run starts quickly
      const p = this.player.pos, near = this.city.nodes.filter((n) => { const d = Math.hypot(n.x - p.x, n.z - p.z); return d > 120 && d < 190; }), n = near[Math.floor(this.rand() * near.length)];
      if (n) { this.addTitan(V(n.x, 0, n.z), Math.atan2(p.x - n.x, p.z - n.z)); this.spawned++; this.spawnIn = 25; return; }
    }
    const spots = this.city.titanSpawns.map((pos, i) => ({ pos, i, d: pos.distanceTo(this.player.pos) })).filter((s) => s.i !== this.lastSpawn && !this.titans.some((t) => t.pos.distanceTo(s.pos) < 9));
    if (!spots.length) { this.spawnIn = 1; return; }
    const spot = spots.reduce((a, s) => (s.d > a.d ? s : a));
    this.addTitan(spot.pos, Math.PI); this.lastSpawn = spot.i;
    const decay = Math.min(SPAWN.maxWait - SPAWN.minWait, this.spawned * 70 / SPAWN.killsToMin);
    this.spawned++;
    this.spawnIn = SPAWN.minWait + (SPAWN.maxWait - decay - SPAWN.minWait) * ratio(alive + 1, 0, SPAWN.max);
  }
  addTitan(pos, yaw = 0) { const t = new Titan(this.city, pos, yaw, this.rand); this.titans.push(t); this.emit('spawn', { titan: t }); return t; }

  // --- cuts ---------------------------------------------------------------------------------------
  checkSlash() {
    const p = this.player;
    if (!p.attacking || p.grabbed) { // a swing that ended close to a nape without touching it says why
      const w = this.swing; this.swing = null;
      if (w && !w.hit && !p.grabbed && w.near < 9) this.miss(w.front ? 'Wrong Side' : 'Too Far');
      return;
    }
    if (!this.swing || p.slashFrames < this.swing.frames) this.swing = { near: Infinity, front: false, hit: false };
    this.swing.frames = p.slashFrames;
    for (const t of this.titans) { if (t.dead) continue; const d = t.point('nape').distanceTo(p.pos); if (d < this.swing.near) { this.swing.near = d; this.swing.front = t.in(p.pos).z < t.local.nape.z - 0.6; } }
    const frames = p.slashFrames, speed = Math.max(p.speed, p.slashSpeed);
    for (const t of this.titans) {
      if (t.dead || t.contact > 0) continue;
      const by = (part) => sweepDistance(p.prevPos, p.pos, t.point(part));
      // The cut has to land from behind or beside the neck, never through the throat.
      if (by('nape') <= REACH.nape && Math.max(t.in(p.pos).z, t.in(p.prevPos).z) > t.local.nape.z - 0.6) {
        t.contact = 1; this.swing.hit = true;
        if (speed < SLASH.napeSpeed) this.miss(t.bump > 0 ? 'You Hit Its Body First' : 'Too Slow');
        else if (frames > SLASH.napeFrames) this.miss('Too Early'); else this.killTitan(t, speed, frames);
        return;
      }
      if (t.blind <= 0 && by('eyes') <= REACH.eyes && Math.min(t.in(p.pos).z, t.in(p.prevPos).z) < t.local.eyes.z + 0.2) {
        t.contact = 1; this.swing.hit = true;
        if (speed < SLASH.kneeSpeed) this.miss('Too Slow');
        else if (frames > SLASH.eyeFrames) this.miss('Too Early');
        else { t.hurtEyes(); this.renew(5); this.emit('eyes', { titan: t, point: t.point('eyes').clone(), dir: dir(p.vel) }); }
        return;
      }
      // The back of the leg, from the knee down to the heel.
      for (const s of ['L', 'R']) if (t.injured.knee <= 0 && !t.down && Math.max(t.in(p.pos).z, t.in(p.prevPos).z) > t.local['calf' + s].z - 1.2 && Math.min(by('knee' + s), by('calf' + s), by('heel' + s)) <= REACH.calf) {
        t.contact = 1; this.swing.hit = true;
        if (speed < SLASH.kneeSpeed) this.miss('Too Slow');
        else if (frames > SLASH.kneeFrames) this.miss('Too Early');
        else { t.hurtKnee(s); this.renew(5); this.emit('knee', { titan: t, point: t.point('calf' + s).clone(), dir: dir(p.vel) }); }
        return;
      }
    }
  }
  miss(why) { this.emit('miss', { why }); }
  killTitan(t, speed, frames) {
    const p = this.player, max = LIMIT.horizontal;
    const fast = 1 + 0.5 * ratio(speed, SLASH.napeSpeed, 0.8 * (Math.abs(p.vel.y) > p.speedXZ ? LIMIT.vertical : max));
    const strike = 1 + 0.5 * (1 - ratio(frames, 4, 15));
    const hands = (t.injured.L > 0) + (t.injured.R > 0), knee = t.injured.knee > 0;
    const base = 600 + 150 * hands + (hands === 2 ? 100 : 0) + (knee ? 200 : 0) + (t.blind > 0 ? 200 : 0) + (hands === 2 && knee ? 400 : 0);
    this.kills++; this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak);
    const points = Math.round(base * fast * strike * clamp(1 + 0.1 * Math.sqrt(this.streak ** 3), 1, 1.5) / 10) * 10;
    this.score += points; this.renew(15);
    const q = ((fast - 1) + (strike - 1)); // 0 to 1
    t.kill();
    this.emit('kill', { titan: t, points, label: CUTS.find(([v]) => q >= v)[1], point: t.point('nape').clone(), dir: dir(p.vel), speed });
  }
  renew(s) { if (this.streak) this.streakLeft = Math.min(30, this.streakLeft + s); }

  // --- being hit -------------------------------------------------------------------------------------
  checkTitanHits() {
    const p = this.player;
    this.playerContact = Math.max(0, this.playerContact - TICK);
    if (p.grabbed || p.evade) return;
    for (const t of this.titans) {
      if (t.dead) continue;
      if (t.biting && t.joints.mouth.distanceTo(closestOnSegment(t.joints.mouth, p.prevPos, p.pos)) < REACH.mouth) return this.die('eaten', t);
      const s = t.stomping;
      if (s && p.pos.y < 2.2) { const f = closestOnSegment(p.pos, t.joints['heel' + s], t.joints['toe' + s]); if (Math.hypot(f.x - p.pos.x, f.z - p.pos.z) < REACH.foot && f.y < 1.6) return this.die('stomped', t); }
      const h = t.activeHand;
      if (h && t.contact <= 0 && sweepDistance(p.prevPos, p.pos, t.hand(h)) < (t.swipe ? REACH.swipe : REACH.hand)) {
        if (p.slashFrames > 0 && p.slashFrames <= SLASH.evadeFrames && p.slashGap >= SLASH.evadeGap) {
          t.hurtHand(h); t.contact = 1; if (this.swing) this.swing.hit = true; p.startEvade(); this.renew(5); this.emit('evade', { titan: t, point: t.hand(h), dir: dir(p.slashVel) });
        } else { p.grab({ titan: t, side: h }); this.grabTime = 0; this.planEscape(); t.hold(p, h, this.eatAt); }
        return;
      }
      this.bumpInto(t);
    }
  }
  // Bodies are solid. The first touch costs half your speed.
  bumpInto(t) {
    const p = this.player;
    if (Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z) > 11) return;
    for (const c of t.capsules()) {
      const q = closestOnSegment(p.pos, c.a, c.b), n = p.pos.clone().sub(q), d = n.length(), gap = c.r + 0.38;
      if (d >= gap || d < 1e-4) continue;
      n.divideScalar(d); p.pos.addScaledVector(n, gap - d);
      const into = p.vel.dot(n);
      if (into < 0) {
        p.vel.addScaledVector(n, -into);
        if (t.bump <= 0) { p.vel.multiplyScalar(0.5); t.bump = 0.5; this.emit('bump', { titan: t }); }
      }
    }
  }
  // The first grab of a run can always be broken. After that it depends on how long it's been.
  planEscape() {
    const r = this.escapes ? ratio(this.time - this.lastEscape, 30, 180) : 1;
    this.escapeAt = this.rand() <= r * r ? 1.5 + 1.5 * (1 - r) : Infinity;
    this.eatAt = Number.isFinite(this.escapeAt) ? TITAN.eatTime : TITAN.eatFast;
  }
  checkGrab() {
    const p = this.player, g = p.grabbed;
    if (!g) return;
    this.grabTime += TICK;
    const { titan, side } = g, spot = titan.hand(side);
    if (titan.dead || !titan.holding) { p.letGo(); return; } // killed, or hurt enough to drop you
    p.pos.copy(spot); p.next.copy(spot);
    if (this.grabTime >= this.escapeAt) {
      this.lastEscape = this.time; this.escapes++;
      titan.hurtHand(side); titan.contact = 1; titan.clock.attack = 2;
      p.letGo(); p.vel.copy(titan.forward.multiplyScalar(6).add(V(0, 7, 0)));
      this.emit('escape', { titan, point: spot.clone(), dir: UP.clone() }); return;
    }
    if (this.grabTime >= this.eatAt) this.die('eaten', titan);
  }
  die(how, titan) { this.player.dead = true; this.player.grabbed = null; if (titan) titan.letGo(); this.player.dropHooks(); this.over = { how, time: this.time }; this.emit('dead', { how, point: this.player.pos.clone() }); }
  get escapeSoon() { return this.player.grabbed && Number.isFinite(this.escapeAt) ? clamp01(this.grabTime / this.escapeAt) : 0; }
}
