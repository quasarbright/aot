// The chase camera: over the right shoulder, further back and wider the faster you go.
import { V, UP, clamp, clamp01, lerp, lerpPerFrame, rightOf, dir, flat, THREE } from './math.js';
import { CAMERA, SPEED, LIMIT } from './config.js';
import { SOLID, HOOKABLE, closestOnSegment } from './world.js';

export class ChaseCamera {
  constructor(world) { this.world = world; this.yaw = 0; this.pitch = 0; this.reset(V()); }
  reset(pos, yaw = 0, pitch = -0.2) { this.yaw = yaw; this.pitch = pitch; this.trail = pos.clone(); this.dist = CAMERA.near; this.fov = CAMERA.fov; this.slide = 0; this.shake = 0; this.zoom = CAMERA.near; this.position = pos.clone(); this.target = pos.clone(); }
  turn(dx, dy) { this.yaw -= dx; const m = THREE.MathUtils.degToRad(CAMERA.pitchMax); this.pitch = clamp(this.pitch - dy, -m, m); }
  get look() { const c = Math.cos(this.pitch); return V(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c); }
  jolt(k) { this.shake = Math.max(this.shake, k); }
  update(player, pos, dt) {
    const look = this.look, right = rightOf(dir(flat(look))), up = right.clone().cross(look);
    const base = pos.clone().addScaledVector(up, CAMERA.offsetY).addScaledVector(right, CAMERA.offsetX);
    this.trail.lerp(base, lerpPerFrame(0.1, dt, 50)); if (this.trail.distanceTo(base) > 25) this.trail.copy(base);
    const target = base.clone().lerp(this.trail, 0.1), mask = player.grabbed ? SOLID : HOOKABLE;
    // Slide in from the shoulder when a wall is close on that side.
    const side = this.world.raycast(V(pos.x, target.y, pos.z), right, 1.1, mask), want = side ? Math.max(0, 1.1 - side.dist) : 0;
    this.slide = lerp(this.slide, want, lerpPerFrame(want > this.slide ? 0.3 : 0.05, dt)); target.addScaledVector(right, -Math.min(this.slide, 0.75));
    const s = player.speedXZ + Math.abs(player.vel.y) * 0.5, run = SPEED.run, max = LIMIT.horizontal, far = CAMERA.far, near = CAMERA.near;
    let d = s < run ? near : s < max / 3 ? near + (0.75 * far - near) * (s - run) / (max / 3 - run) : 0.75 * far + 0.75 * far / max * (s - max / 3);
    if (player.grabbed) d = 6.5;
    this.dist = lerp(this.dist, Math.min(d, far + 0.5), lerpPerFrame(0.08, dt));
    this.fov = lerp(this.fov, CAMERA.fov + CAMERA.fovExtra * clamp01((player.speed - run) / (max / 2 + run)), lerpPerFrame(0.08, dt));
    const back = look.clone().negate(), hit = this.world.raycast(target, back, this.dist + 0.3, mask);
    if (hit) this.dist = Math.max(0.35, Math.min(this.dist, hit.dist - 0.3));
    this.target.copy(target); this.position.copy(target).addScaledVector(back, this.dist); this.position.y = Math.max(0.25, this.position.y);
    if (player.grabbed) for (const c of player.grabbed.titan.capsules()) { // stay outside the body that is holding you
      const q = closestOnSegment(this.position, c.a, c.b), n = this.position.clone().sub(q), l = n.length(); if (l < c.r + 0.7) this.position.addScaledVector(l > 0.01 ? n.divideScalar(l) : back, c.r + 0.7 - l);
    }
    this.shake = Math.max(0, this.shake - dt * 2.5); this.eye = this.position.clone();
    if (this.shake > 0) { const t = performance.now() / 1000, a = this.shake * 0.12; this.position.addScaledVector(right, Math.sin(t * 71) * a).addScaledVector(UP, Math.sin(t * 83 + 1) * a); }
  }
  apply(cam) { cam.position.copy(this.position); cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); } }
}
