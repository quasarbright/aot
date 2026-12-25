// Readying and swinging the axes: when a slash starts and ends, which side it comes from, how it tilts, and what it goes for.
// These are methods of the hero (see player.js). How the hero moves is in movement/.
import { THREE, V, UP, clamp, lerp, ratio, flat, dir, angle, rightOf, rotateTowards } from './math.js';
import { STRUGGLE, SLASH, SPIN } from './config.js';
import { WALL } from './movement/index.js';

export const slicing = {
  get attacking() { return this.slash >= 0; },
  get slashFrames() { return this.slash < 0 ? -1 : this.slash * 60; },
  resetSlash() {
    this.primed = false; this.base = this.rot.clone(); this.turned = null; this.slice = { side: 1, tilt: 0, pitch: 0, yaw: 0 }; this.sliceGoal = null; this.waitSlash = false; this.freedAt = -9; this.releasedAt = -9; this.slashGap = 9; this.slash = -1; this.slashSide = 1; this.slashSpeed = 0; this.slashTarget = null; this.heldSlash = false; this.slashDrops = false; this.sliced = false;
  },
  checkSlash() {
    const { input, dt } = this;
    if (!input.slash && this.time > this.freedAt + STRUGGLE.after) this.waitSlash = false; const can = this.wall !== WALL.stop && !this.stun && !this.waitSlash && !(this.spin && this.spin.t < SPIN.busy); // taps left over from breaking out of a giant's hand don't cut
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
  },
  // Which side the blades wind up on: 1 is your right, -1 your left. It's the side the target will be on
  // as you pass it, and it only changes when the target is clearly across, so it doesn't flicker.
  pickSide(fresh = false) {
    const hand = this.reachingHand(), t = hand ? { point: hand } : this.slashTarget; if (!t) { if (fresh) this.slashSide = 1; return; } // nothing near: right to left
    const to = flat(t.point.clone().sub(this.pos)), v = dir(flat(this.vel)), dist = to.length();
    if (!hand && this.speedXZ > 5 && to.dot(v) > 0) to.addScaledVector(v, -to.dot(v)); // where it is at the closest point
    const across = to.dot(rightOf(dir(flat(this.input.look)))); // left or right as you see it
    if (Math.abs(across) > (hand ? 0.25 : Math.max(0.6, dist * 0.06))) this.slashSide = Math.sign(across);
  },
  // A hand on its way to you, close enough that cutting it is the thing to do.
  reachingHand() {
    let best = null, near = 11;
    for (const titan of this.world.titans) { const h = titan.reaching; if (!h) continue; const p = titan.hand(h), d = p.distanceTo(this.pos); if (d < near) { near = d; best = p; } }
    return best;
  },
  releaseSlash() {
    this.slashTarget = this.nearestTitan(); this.pickSide(!this.primed); // fixed from here until the cut is over
    this.slashDrops = !!this.slashTarget && this.facingTitan(this.slashTarget.titan); // lets go of hooks
    this.slashGap = this.time - this.releasedAt; this.releasedAt = this.time;
    this.slash = 0; this.slashSpeed = this.lastVel.length(); this.slashVel = this.lastVel.clone();
    this.emit('slash');
  },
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
  },
  // Turned toward a spot, or left as you are with none. Always out ahead of the camera, never back toward it.
  pointAt(spot) {
    const look = this.input.look, deg = THREE.MathUtils.degToRad, l = dir(flat(look)), yawOf = (d) => Math.atan2(-d.x, -d.z);
    if (!spot) { const f = dir(flat(V(0, 0, -1).applyQuaternion(this.base))), d = f.lengthSq() ? f : l; return { yaw: yawOf(rotateTowards(l.clone(), d, deg(SLASH.free))), pitch: Math.asin(clamp(look.y, -1, 1)) * 0.5, rise: 0 }; }
    const to = spot.clone().sub(this.pos), out = Math.hypot(to.x, to.z), f = dir(flat(to).addScaledVector(l, Math.max(0, 1.5 - out))), away = f.lengthSq() ? angle(l, f) : 0; // right above or below you there's no way to turn
    const most = SLASH.yaw, turn = away <= most ? away : most * (180 - away) / (180 - most), rise = to.length() < 0.3 ? 0 : Math.atan2(to.y, Math.max(out, 0.8)); // something behind you doesn't swing you round and back
    return { yaw: yawOf(turn < 0.1 ? l : rotateTowards(l.clone(), f, deg(turn))), pitch: clamp(rise, -deg(SLASH.pitch), deg(SLASH.pitch)), rise };
  },
  easeSlice(want, k) { const s = this.slice; s.side = want.side; for (const n of ['tilt', 'pitch']) s[n] += (want[n] - s[n]) * k; s.yaw += Math.atan2(Math.sin(want.yaw - s.yaw), Math.cos(want.yaw - s.yaw)) * k; },
  // Bends a swing that's already going toward what it really hit.
  aimSlice(point) { if (this.attacking && point) this.sliceGoal = { ...this.slice, ...this.pointAt(point) }; },
  // Turns the body for a cut. That's only how you're seen: how you move goes on from `base`, so aiming a cut never steers you.
  faceCut() {
    this.slice.was = { tilt: this.slice.tilt, pitch: this.slice.pitch }; // the figure glides between steps
    this.base = this.rot.clone(); const on = (this.primed || this.attacking) && !this.wallRun && !this.flip && !this.evade; if (!this.primed && !this.attacking) this.sliceGoal = null; if (!on && !this.turned) { this.sliced = false; return; }
    if (on) {
      const held = this.primed && !this.attacking, want = held || !this.sliced ? this.sliceNow() : this.sliceGoal; // a tap has had no wind-up, so it takes its direction at once
      if (want) this.easeSlice(want, this.sliced ? SLASH.follow : 1); this.sliced = true;
    } else this.sliced = false;
    this.rot.copy(this.prevRot).slerp(on ? new THREE.Quaternion().setFromAxisAngle(UP, this.slice.yaw) : this.base, this.attacking ? SLASH.swingIn : SLASH.turnIn);
    if (!on && this.rot.angleTo(this.base) < 0.04) { this.rot.copy(this.base); this.turned = null; } else this.turned = this.rot.clone();
  },
  // What you're obviously going for: near, and close to where you look. From behind it's the neck, unless something else is much closer.
  nearestTitan() {
    let best = null, kept = null; const held = this.primed ? this.slashTarget : null; // while you hold, it stays on one spot unless another is clearly nearer
    for (const titan of this.world.titans) {
      if (titan.dead) continue;
      const front = titan.in(this.pos).z < titan.local.eyes.z;
      for (const part of front ? (titan.blind > 0 ? ['nape'] : ['nape', 'eyes']) : titan.down || titan.injured.knee > 0 ? ['nape'] : ['nape', 'calfL', 'calfR']) {
        const p = titan.point(part), d = p.distanceTo(this.pos);
        if (d >= SLASH.range) continue; const off = 1 - dir(p.clone().sub(this.pos)).dot(this.input ? this.input.look : this.forward), c = { titan, part, dist: d, rank: d * (1 + off) * (part !== 'nape' ? 1 : front ? 1.5 : 0.7) * (this.favor && this.favor.includes(part) ? 0.2 : 1), point: p, side: this.side.dot(p.clone().sub(this.pos)) < 0 ? -1 : 1 };
        if (!best || c.rank < best.rank) best = c; if (held && held.titan === titan && held.part === part) kept = c;
      }
    }
    return kept && kept.rank < best.rank * 2 + 3 ? kept : best;
  },
};
