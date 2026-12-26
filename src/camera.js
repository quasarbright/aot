// The chase camera: over the right shoulder, further back and wider the faster you go.
import { V, UP, clamp, clamp01, lerp, lerpPerFrame, rightOf, dir, flat, THREE } from './math.js';
import { TICK, CAMERA, SPEED, LIMIT } from './config.js';
import { wallLean } from './wallrun.js';
import { SOLID, HOOKABLE, closestOnSegment } from './world.js';

// Masts, posts, vents and trees never block the camera. They thin out at the lens instead.
const slim = (c) => c.kind === 'pine' || Math.min(c.w ?? 99, c.d ?? 99) < 4.5;
const CLOSEST = 2.1; // backed against a wall it stops here, inside the wall if it has to, so you can always see yourself

export class ChaseCamera {
  constructor(world) { this.world = world; this.yaw = 0; this.pitch = 0; this.reset(V()); }
  reset(pos, yaw = 0, pitch = -0.2) { this.yaw = this.aimYaw = yaw; this.pitch = this.aimPitch = pitch; this.trail = pos.clone(); this.past = []; this.now = { lag: V(), slide: 0, dist: CAMERA.near, fov: CAMERA.fov, roll: 0, low: 0 }; this.was = this.now; this.dist = CAMERA.near; this.fov = CAMERA.fov; this.shake = 0; this.kick = 0; this.spring = { v: V(), at: V(), wide: 0, open: 0 }; this.eye = null; this.position = pos.clone(); this.target = pos.clone(); }
  // The mouse turns the aim one physics step at a time. The picture adds whatever moved since, so it never waits.
  turn(dx, dy) { [this.aimYaw, this.aimPitch] = this.turned(dx, dy); this.peek(0, 0); return this.look; }
  peek(dx, dy) { [this.yaw, this.pitch] = this.turned(dx, dy); }
  turned(dx, dy) { const m = THREE.MathUtils.degToRad(CAMERA.pitchMax); return [this.aimYaw - dx, clamp(this.aimPitch - dy, -m, m)]; }
  get look() { return this.pointing(this.yaw, this.pitch); }
  pointing(yaw, pitch) { const c = Math.cos(pitch); return V(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c); }
  punch(k) { this.kick = Math.max(this.kick, k); } // a touch of zoom on a hit
  // A burst throws you out ahead of the camera. It springs back within a third of a second, only in the picture, so your aim never moves.
  burst(d) { if (this.calm) return; this.spring.v.copy(d).multiplyScalar(-1); this.spring.wide = 1; }
  slam(k) { if (this.calm) return; this.spring.v.set(0, -k, 0); this.jolt(1.1 * k); } // a heavy landing drops the picture with you, and it comes back up
  jolt(k) { if (this.calm) return; this.shake = Math.max(this.shake, k); }
  base(pos, look) { const right = rightOf(dir(flat(look))), up = right.clone().cross(look); return { right, base: pos.clone().addScaledVector(up, CAMERA.offsetY).addScaledVector(right, CAMERA.offsetX) }; }
  // Moves the camera along with one physics step. Aiming goes by where it is here, never by when the screen draws.
  tick(player, look = this.look) {
    const pos = player.pos, dt = TICK, { right, base } = this.base(pos, look), was = this.was = this.now, now = this.now = { ...was };
    // In the air the camera hangs a little toward where you were over half a second ago, so gassing hard
    // carries you out ahead of it. On the ground it catches up.
    const past = this.past, last = past[past.length - 1], n = Math.round(CAMERA.trail / dt);
    if (last && last.distanceTo(base) > 6.8) { past.length = 0; this.trail.copy(base); } // moved without flying
    past.push(base); while (past.length > n + 1) past.shift();
    this.trail.lerp(player.grounded ? base : past[0], lerpPerFrame(0.1, dt, 50));
    now.lag = this.trail.clone().sub(base).multiplyScalar(0.1);
    const mask = this.mask = player.grabbed || player.dead ? SOLID : HOOKABLE, l = now.lag.length(), wall = l > 0.3 && this.world.raycast(base, dir(now.lag), l + 0.2, mask, slim); // never through a wall
    if (wall) now.lag.setLength(Math.max(0, wall.dist - 0.2));
    // Slide in from the shoulder when a wall is close on that side.
    const target = base.clone().add(now.lag), side = this.world.raycast(V(pos.x, target.y, pos.z), right, 1.1, mask), want = side ? Math.max(0, 1.1 - side.dist) : 0;
    now.slide = lerp(was.slide, want, lerpPerFrame(want > was.slide ? 0.3 : 0.05, dt)); target.addScaledVector(right, -Math.min(now.slide, 0.75));
    const s = player.speedXZ + Math.abs(player.vel.y) * 0.5, run = SPEED.run, max = LIMIT.horizontal, far = CAMERA.far, near = CAMERA.near;
    let d = s < run ? near : s < max / 3 ? near + (0.75 * far - near) * (s - run) / (max / 3 - run) : 0.75 * far + 0.75 * far / max * (s - max / 3);
    if (player.grabbed) d = 6.5; else if (player.wallRun || player.flip || player.grounded && player.sliding) d *= 0.72; // close enough to see it
    now.fov = lerp(was.fov, CAMERA.fov + CAMERA.fovExtra * clamp01((player.speed - run) / (max / 2 + run)), lerpPerFrame(0.08, dt));
    // It tips away from a wall you run along, sinks as you slide on your knees, and opens up a little for both.
    const lean = this.calm ? 0 : wallLean(player); now.roll = lerp(was.roll, lean * 0.12, lerpPerFrame(0.09, dt)); now.low = lerp(was.low, player.grounded && player.sliding ? 0.45 : 0, lerpPerFrame(0.12, dt)); target.y -= now.low; if (!this.calm && (lean || player.sliding && player.grounded)) now.fov = Math.min(CAMERA.fov + CAMERA.fovExtra + 4, now.fov + 0.35);
    // Pulls in quickly but never in one jump, and drifts back out. Aiming always starts from open air.
    const open = this.clear(target, look, Math.max(d, was.dist)), room = player.grabbed || open < CLOSEST && this.underRoof(target.clone().addScaledVector(look, -CLOSEST)) ? open : Math.max(CLOSEST, open), want2 = Math.min(d, room);
    now.dist = lerp(was.dist, want2, lerpPerFrame(want2 < was.dist && room < was.dist ? 0.28 : player.dash && want2 > was.dist ? 0.035 : 0.08, dt)); this.eye = this.place(player, target, look, Math.min(now.dist, open));
  }
  // Walls can be seen through from inside, but roofs can't, so the camera never goes up under one.
  underRoof(at) { return this.world.convexes.some((c) => c.roof && at.x > c.min.x - 1.2 && at.x < c.max.x + 1.2 && at.z > c.min.z - 1.2 && at.z < c.max.z + 1.2 && at.y > c.y1 - 1.6 && at.y < c.max.y && c.planes.every((p) => p.n.dot(at) - p.d < (Math.abs(p.n.y) < 0.1 ? 1.2 : 0.3))); }
  clear(target, look, dist) { const hit = this.world.raycast(target, look.clone().negate(), dist + 0.3, this.mask ?? HOOKABLE, slim); return hit ? Math.max(0.35, Math.min(dist, hit.dist - 0.3)) : dist; }
  place(player, target, look, dist) {
    const back = look.clone().negate(), at = target.clone().addScaledVector(back, dist); at.y = Math.max(0.25, at.y);
    if (player.grabbed) for (const c of player.grabbed.giant.capsules()) { // stay outside the body that is holding you
      const q = closestOnSegment(at, c.a, c.b), n = at.clone().sub(q), l = n.length(); if (l < c.r + 0.7) at.addScaledVector(l > 0.01 ? n.divideScalar(l) : back, c.r + 0.7 - l);
    }
    return at;
  }
  // The picture: between the last two steps, `part` of the way, looking where the mouse points right now.
  draw(player, pos, part, dt) {
    const look = this.look, { right, base } = this.base(pos, look), { was, now } = this, mix = (k) => lerp(was[k], now[k], part); base.y -= mix('low'); this.roll = mix('roll');
    this.target.copy(base).addScaledVector(was.lag.clone().lerp(now.lag, part), 1).addScaledVector(right, -Math.min(mix('slide'), 0.75));
    this.fov = mix('fov'); this.dist = mix('dist'); this.position.copy(this.place(player, this.target, look, this.dist));
    this.kick *= Math.exp(-7 * dt); this.fov -= this.kick;
    const s = this.spring; if (s.wide > 0.001 || s.open > 0.001 || s.at.lengthSq() > 1e-6) { // each eases toward an impulse that is itself dying away
      const die = Math.exp(-9 * dt), go = 1 - Math.exp(-26 * dt); s.v.multiplyScalar(die); s.wide *= die; s.at.lerp(s.v, go); s.open = lerp(s.open, s.wide, go); this.fov += CAMERA.burst.fov * s.open; this.roll += CAMERA.burst.roll * s.at.dot(right);
      const off = right.clone().multiplyScalar(-0.45 * s.at.dot(right)).add(s.at).multiplyScalar(CAMERA.burst.back), l = off.length(), hit = l > 0.01 && this.world.raycast(this.position, dir(off), l + 0.3, this.mask ?? HOOKABLE, slim); if (hit) off.setLength(Math.max(0, hit.dist - 0.3)); const was = this.position.distanceTo(pos), to = this.position.clone().add(off), near = to.distanceTo(pos), least = Math.min(was, CLOSEST + 0.6); this.position.copy(near < least ? to.sub(pos).setLength(least).add(pos) : to); // never pushed into you
    }
    this.shake = Math.max(0, this.shake - dt * 2.5);
    if (this.shake > 0) { const t = performance.now() / 1000, a = this.shake * 0.12; this.position.addScaledVector(right, Math.sin(t * 71) * a).addScaledVector(UP, Math.sin(t * 83 + 1) * a); }
  }
  // A window taller than it's wide sees more up and down, so you still see enough to the sides.
  widen(fov, aspect) { const half = Math.tan(THREE.MathUtils.degToRad(CAMERA.sideways / 2)) / aspect; return Math.max(fov, Math.min(CAMERA.tallest, THREE.MathUtils.radToDeg(2 * Math.atan(half)) + fov - CAMERA.fov)); }
  apply(cam) { cam.position.copy(this.position); cam.rotation.set(this.pitch, this.yaw, this.roll || 0, 'YXZ'); const fov = this.widen(this.fov, cam.aspect); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } }
}
