// The rules of a run: titans arriving, cuts, grabs, score, streak and the end. No drawing here.
import { V, UP, clamp, clamp01, ratio, dir, rng } from './math.js';
import { TICK, LIMIT, SLASH, TITAN, SPAWN, RANK } from './config.js';
import { Player } from './player.js';
import { Titan, EAT, sweepDistance } from './titan.js';
import { closestOnSegment } from './world.js';

export const REACH = { nape: 2.5, calf: 1.6, eyes: 1.9, hand: 1.35, swipe: 1.9, mouth: 1.2, foot: 1.9 };
// `off` is how far your line runs from the center of the neck, `early` and `late` how long before or after it you let go.
export function gradeKill({ speed, off, early = 0, late = 0, danger = 0 }) {
  const s = RANK.share, timing = late > 0 ? 0.5 * (1 - ratio(late, 0, SLASH.late)) : 1 - ratio(early, 0.1, SLASH.napeFrames / 60);
  const score = s.speed * ratio(speed, ...RANK.speed) + s.line * (1 - ratio(off, 0.4, REACH.nape)) + s.timing * timing + s.danger * danger;
  return { score, rank: score >= RANK.shattered && !late ? 'shattered' : score >= RANK.iced ? 'iced' : 'melted' };
}

// How fast giants arrive this far into a run.
export function arrivals(time) {
  const along = (list) => { const i = list.findIndex(([t]) => t > time); if (i < 1) return list[i < 0 ? list.length - 1 : 0][1]; const [a, x] = list[i - 1], [b, y] = list[i]; return x + (y - x) * (time - a) / (b - a); };
  const few = SPAWN.few.filter(([t]) => t <= time).pop()[1], { from, every, time: long } = SPAWN.rest;
  return { wait: along(SPAWN.wait), alive: Math.floor(along(SPAWN.alive)), few, breather: time >= from && (time - from) % every < long };
}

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
    this.spawned = 0; this.look = null; this.spawnIn = 0; this.lastSpawn = -1; this.lastEscape = -Infinity; this.escapes = 0; this.grabTime = 0; this.eatAt = TITAN.eatTime; this.playerContact = 0; this.swing = null; this.passes = []; this.lastSpeed = 0;
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  tick(input) {
    const p = this.player;
    this.time += TICK; if (input.look) this.look = input.look;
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
    const p = this.player.pos, alive = this.titans.filter((t) => !t.dead).length, now = arrivals(this.time), d = (n) => Math.hypot(n.x - p.x, n.z - p.z);
    const add = (n) => { this.addTitan(V(n.x, 0, n.z), n.yaw ?? Math.atan2(p.x - n.x, p.z - n.z)); this.lastSpawn = this.city.titanSpawns.indexOf(n); this.spawned++; this.spawnIn = now.wait; };
    for (const t of this.titans) t.lure = p;
    if (!this.spawned) { // the first few are already in town with their backs to you, so a run starts quickly
      for (let i = 0; i < SPAWN.start; i++) { const near = this.city.nodes.filter((n) => d(n) > 120 + 40 * i && d(n) < 190 + 40 * i && !this.crowded(n, SPAWN.apart)); if (near.length) add(near[Math.floor(this.rand() * near.length)]); }
      if (this.spawned) return;
    }
    if (alive < now.few) this.spawnIn = Math.min(this.spawnIn, SPAWN.soon);
    if (alive >= now.alive || (this.spawnIn -= TICK) > 0 || now.breather) return;
    // The furthest gate you aren't watching. With every gate in sight, a street corner you can't see, then any gate far enough off.
    const open = (list) => list.filter((n) => !this.crowded(n, 9)), hidden = (list) => open(list).filter((n) => !this.sees(n)), furthest = (list) => list.reduce((a, n) => (!a || d(n) > d(a) ? n : a), null);
    const gates = this.city.titanSpawns, corners = () => { const list = hidden(this.city.nodes); return list[Math.floor(this.rand() * list.length)]; };
    const spot = furthest(hidden(gates.filter((_, i) => i !== this.lastSpawn))) || corners() || furthest(open(gates).filter((n) => d(n) > SPAWN.far));
    if (spot) add(spot); else this.spawnIn = 0.5;
  }
  crowded(n, room) { return this.titans.some((t) => Math.hypot(t.pos.x - n.x, t.pos.z - n.z) < room); }
  // Too close, or in front of you with nothing in the way of its head or chest.
  sees(n) {
    const eye = this.player.pos, to = V(n.x, 7, n.z).sub(eye), d = to.length();
    if (d < SPAWN.clear) return true;
    if (!this.look || to.normalize().dot(this.look) < SPAWN.inView) return false;
    return [7, 14].some((y) => { const ray = V(n.x, y, n.z).sub(eye), l = ray.length(), hit = this.world.raycast(eye, ray.normalize(), l); return !hit || hit.titan; });
  }
  addTitan(pos, yaw = 0) { const t = new Titan(this.city, pos, yaw, this.rand); this.titans.push(t); this.emit('spawn', { titan: t }); return t; }

  // --- cuts ---------------------------------------------------------------------------------------
  // Whether you're flying at its face, or past it toward its back. The neck never counts then, however close it is.
  static faceOn(t, v) { const s = v.length(); return s > 1 && v.dot(t.forward) / s < -0.45; }
  // The parts of a titan you're close enough to cut right now, from the side where it counts.
  // The whole path since the last step is checked, so nothing is too fast to hit.
  partsInReach(t) {
    const p = this.player, by = (part) => sweepDistance(p.prevPos, p.pos, t.point(part)), now = t.in(p.pos).z, was = t.in(p.prevPos).z, out = [];
    if (Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z) > 14) return out;
    // From behind or beside the neck, never through the throat or from the face. It goes by where you were when you came closest.
    const close = closestOnSegment(t.point('nape'), p.prevPos, p.pos);
    const nape = by('nape'); if (nape <= REACH.nape && t.in(close).z > t.local.nape.z - 0.55 && !Game.faceOn(t, p.vel)) out.push({ part: 'nape', d: nape });
    const eyes = by('eyes'); if (t.blind <= 0 && eyes <= REACH.eyes && Math.min(now, was) < t.local.eyes.z + 0.35) out.push({ part: 'eyes', d: eyes });
    // The back of the leg, from the knee down to the heel.
    if (t.injured.knee <= 0 && !t.down) for (const s of ['L', 'R']) { const d = Math.min(by('knee' + s), by('calf' + s), by('heel' + s)); if (d <= REACH.calf && Math.max(now, was) > t.local['calf' + s].z - 1.2) out.push({ part: 'calf' + s, d }); }
    return out.sort(this.closer(t));
  }
  // Two parts at once: from behind it's the neck, from anywhere else whatever you're closest to.
  closer(t) { const p = this.player, behind = p.vel.dot(t.forward) > 0.4 * p.speed; return (a, b) => (behind ? (b.part === 'nape') - (a.part === 'nape') : 0) || a.d - b.d; }
  checkSlash() {
    const p = this.player, speed = Math.max(p.speed, this.lastSpeed || 0); this.lastSpeed = p.speed;
    if (p.grabbed) { this.swing = null; this.passes = []; return; }
    // Remember the closest point of each pass, with the speed you had, so letting go a moment late still cuts.
    this.passes = this.passes.filter((w) => this.time - w.at < 0.5 && !w.t.dead && !w.used);
    const reached = [];
    for (const t of this.titans) if (!t.dead) for (const c of this.partsInReach(t)) {
      reached.push({ t, ...c }); const w = this.passes.find((x) => x.t === t && x.part === c.part);
      if (!w) this.passes.push({ t, ...c, at: this.time, speed }); else { w.speed = Math.max(w.speed, speed); if (c.d < w.d - 0.01) { w.d = c.d; w.at = this.time; } }
    }
    if (!p.attacking) { // a swing that ended close to a neck without touching it says why
      const w = this.swing; this.swing = null;
      if (w && !w.hit) { const why = this.missReason(w); if (why) this.miss(why); }
      return;
    }
    const frames = p.slashFrames;
    if (!this.swing || frames < this.swing.frames) { // just let go
      this.swing = { near: Infinity, front: false, hit: false, late: false };
      const good = this.passes.filter((w) => !reached.some((c) => c.t === w.t && c.part === w.part) && w.t.contact <= 0 && w.speed >= this.slowest(w.part)).sort((a, b) => (a.t === b.t ? this.closer(a.t)(a, b) : a.d - b.d))[0];
      if (good) {
        const late = this.time - good.at;
        if (late <= SLASH.late + 0.025 && good.t.point(good.part).distanceTo(p.pos) <= SLASH.lateReach) { this.swing.frames = frames; this.cut(good.t, good.part, good.speed, 4 + late * 60, true, late, good.d); return; }
        if (good.part === 'nape') this.swing.late = true;
      }
    }
    this.swing.frames = frames;
    for (const t of this.titans) { if (t.dead) continue; const d = t.point('nape').distanceTo(p.pos); if (d < this.swing.near) {
      const s = this.swing, came = p.pos.clone().addScaledVector(p.vel, -0.35), to = t.point('nape').sub(p.pos), k = to.dot(p.vel) / Math.max(1, p.vel.lengthSq()); // the side you came from, not the side you end up on
      if (s.t !== t) { s.gone = k < 0; s.gap = to.clone().addScaledVector(p.vel, -k).length(); s.behind = p.vel.dot(t.forward) > 0; }
      s.off = to.addScaledVector(p.vel, -k); // how far off the path runs, up or sideways
      s.near = d; s.t = t; s.front = Math.max(t.in(came).z, t.in(p.pos).z) < t.local.nape.z - 0.6 || Game.faceOn(t, p.vel);
    } if (t === this.swing.t && t.bump > 0) this.swing.bump = true; }
    const c = reached.find((x) => x.t.contact <= 0); if (c) { const w = this.passes.find((x) => x.t === c.t && x.part === c.part); this.cut(c.t, c.part, w && this.time - w.at <= SLASH.late + 0.011 + frames / 60 ? Math.max(speed, w.speed) : speed, frames, !!w && w.speed >= this.slowest(c.part)); }
  }
  // Why a swing touched nothing. It goes by the neck you came closest to, and the straight line you were on.
  missReason(w) {
    if (w.late) return 'Too late';
    const t = w.t, p = this.player; if (!t || t.dead) return null;
    const nape = t.point('nape'), to = nape.clone().sub(p.pos), v = p.vel, ahead = to.dot(v) / Math.max(1, v.lengthSq()), gap = to.clone().addScaledVector(v, -ahead).length();
    if (w.near >= 9 && !(ahead > 0 && ahead < 0.7 && gap < 4)) return null; // nowhere near one
    if (t.bump > 0 || w.bump) return 'You hit its body first';
    const slow = p.slashSpeed < SLASH.napeSpeed;
    if (w.gone && w.gap < REACH.nape && w.behind) return slow ? 'Too slow' : 'Too late';
    if (w.front) return 'Come from behind';
    if (ahead > 0.02 && gap < REACH.nape + 0.6) return slow ? 'Too slow' : 'Too early';
    return Math.abs(w.off.y) > Math.hypot(w.off.x, w.off.z) ? (w.off.y < 0 ? 'Too high' : 'Too low') : 'Too far to the side';
  }
  slowest(part) { return part === 'nape' ? SLASH.napeSpeed : SLASH.kneeSpeed; }
  cut(t, part, speed, frames, passed = false, late = 0, off = null) {
    const p = this.player, early = { nape: SLASH.napeFrames, eyes: SLASH.eyeFrames }[part] || SLASH.kneeFrames;
    t.contact = 1; this.swing.hit = true; for (const w of this.passes) if (w.t === t) w.used = true;
    if (speed < this.slowest(part)) return this.miss(passed ? 'Too late' : t.bump > 0 ? 'You hit its body first' : 'Too slow');
    if (frames > early) return this.miss('Too early');
    if (part === 'nape') return this.killTitan(t, speed, frames, late, off);
    if (part === 'eyes') t.hurtEyes(); else t.hurtKnee(part.slice(-1));
    this.renew(5); this.emit(part === 'eyes' ? 'eyes' : 'knee', { titan: t, point: t.point(part).clone(), dir: dir(p.vel) });
  }
  miss(why) { this.emit('miss', { why }); }
  killTitan(t, speed, frames, late, off) {
    if (off === null) { const p = this.player, to = t.point('nape').sub(p.pos), v = p.vel, ahead = to.dot(v) / Math.max(1, v.lengthSq()); off = to.addScaledVector(v, -Math.max(0, ahead)).length(); } // where your line will pass it
    const { rank } = gradeKill({ speed, off, late, early: frames / 60, danger: t.state === 'attack' ? 1 : t.aggro ? 0.5 : 0 });
    const p = this.player, max = LIMIT.horizontal;
    const fast = 1 + 0.5 * ratio(speed, SLASH.napeSpeed, 0.8 * (Math.abs(p.vel.y) > p.speedXZ ? LIMIT.vertical : max));
    const strike = 1 + 0.5 * (1 - ratio(frames, 4, 18));
    const hands = (t.injured.L > 0) + (t.injured.R > 0), knee = t.injured.knee > 0;
    const base = 600 + 150 * hands + (hands === 2 ? 100 : 0) + (knee ? 200 : 0) + (t.blind > 0 ? 200 : 0) + (hands === 2 && knee ? 400 : 0);
    this.kills++; this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak);
    const points = Math.round(base * fast * strike * clamp(1 + 0.1 * Math.sqrt(this.streak ** 3), 1, 1.5) / 10) * 10;
    this.score += points; this.renew(15);
    t.kill(); t.rank = rank;
    this.emit('kill', { titan: t, points, rank, streak: this.streak, point: t.point('nape').clone(), dir: dir(p.vel), speed });
  }
  renew(s) { if (this.streak) this.streakLeft = Math.min(30, this.streakLeft + s); }

  // --- being hit -------------------------------------------------------------------------------------
  checkTitanHits() {
    const p = this.player;
    this.playerContact = Math.max(0, this.playerContact - TICK);
    if (p.grabbed || p.evade) return;
    for (const t of this.titans) {
      if (t.dead) continue;
      if (t.biting && t.joints.mouth.distanceTo(closestOnSegment(t.joints.mouth, p.prevPos, p.pos)) < REACH.mouth) return this.die('eaten', t, 'bitten');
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
    const fall = clamp01(1 - (this.eatAt - this.grabTime) / EAT.drop); if (fall) spot.lerp(titan.point('mouth').lerp(titan.point('neck'), 0.5), fall * fall); // let go of, over its open mouth
    p.pos.copy(spot); p.next.copy(spot);
    if (this.grabTime >= this.escapeAt) {
      this.lastEscape = this.time; this.escapes++;
      titan.hurtHand(side); titan.contact = 1; titan.clock.attack = 2;
      p.letGo(); p.vel.copy(titan.forward.multiplyScalar(6).add(V(0, 7, 0)));
      this.emit('escape', { titan, point: spot.clone(), dir: UP.clone() }); return;
    }
    if (this.grabTime >= this.eatAt) this.die('eaten', titan);
  }
  die(how, titan, by = how) { this.player.dead = true; this.player.prevPos.copy(this.player.pos); this.player.prevRot.copy(this.player.rot); this.player.grabbed = null; if (titan) titan.letGo(); this.player.dropHooks(); this.over = { how, by, time: this.time }; this.emit('dead', { how, point: this.player.pos.clone() }); }
  get escapeSoon() { return this.player.grabbed && Number.isFinite(this.escapeAt) ? clamp01(this.grabTime / this.escapeAt) : 0; }
}
