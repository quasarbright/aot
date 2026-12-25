// The picture behind the main menu: you, a moment before the cut. The giant stands on the right with its back to us,
// your hook in the back of its neck, and you come at that spot from above, from its side and a little behind. It's the real town, hero and giant, held in one pose with a little life in it.
import { V, THREE, clamp01 } from './math.js';
import { Game } from './game.js';
import { TICK } from './config.js';

export const SHOT = {
  giant: [-1.9, 47.2, -0.5], hero: [-5.73, 13.98, 51.47], turn: -1.28, dive: -0.55, side: 1, tilt: -0.5, pitch: 0, vel: [16, -8, -14], hook: [-0.25, -0.2, 0.05], // where each stands and faces, and where in the neck the hook bites
  eye: [-6.2, 13, 55.2], to: [-5.45, 15.35, 46], fov: 55, bob: 0.06,
};
const at = (a) => V(...a);

export class MenuScene {
  constructor(city, shot = SHOT) {
    this.shot = shot; this.time = 0; this.due = 0; const game = this.game = new Game(city, { seed: 3, titans: false }), p = game.player;
    let t; do { t = game.addTitan(V(shot.giant[0], 0, shot.giant[1]), shot.giant[2]); } while (t.id % 3 !== 2); // the horned one
    game.titans = [t]; this.giant = t; t.roam = () => {};
    // Ready the axes for real, out over open ground, then hold that pose here.
    const look = t.point('nape').sub(at(shot.hero)).normalize(); p.reset(V(0, 40, 100)); p.vel.copy(at(shot.vel));
    for (let i = 0; i < 16; i++) p.tick({ x: 0, y: 0, reel: false, reelPressed: false, hooks: [false, false], split: false, vertical: 0, taps: [], slash: i > 2, look, eye: p.pos.clone() });
    p.rot.setFromEuler(new THREE.Euler(shot.dive, shot.turn, 0, 'YXZ')); // facing the neck, coming down on it
    p.events.length = 0; game.events.length = 0; this.hold(0);
  }
  hold(dt) {
    const p = this.game.player, t = this.giant, s = this.shot, k = this.time;
    p.slashSide = p.slice.side = s.side; p.slice.tilt = s.tilt; p.slice.pitch = s.pitch; p.slice.was = { tilt: s.tilt, pitch: s.pitch }; p.slashTarget = null; p.time += dt; p.pos.copy(at(s.hero)).add(V(Math.sin(k * 0.7), Math.sin(k * 1.1), Math.sin(k * 0.5)).multiplyScalar(s.bob)); p.prevPos.copy(p.pos); p.prevRot.copy(p.rot); p.vel.copy(at(s.vel));
    const bite = t.out(t.local.nape.clone().add(at(s.hook)));
    Object.assign(p.hooks[0], { state: 'attached', target: bite, normal: V(0, 0, 1).applyAxisAngle(V(0, 1, 0), s.giant[2]), length: p.pos.distanceTo(bite), max: 20, current: 10, titan: null }); p.hooks[1].state = 'idle';
  }
  // One frame. With `calm` on, the camera and hero hold still and only the giant breathes.
  frame(view, dt, calm = false) {
    const step = Math.min(dt, 0.1); if (!calm) this.time += step;
    this.due += step; while (this.due >= TICK) { this.due -= TICK; this.giant.tick(null, []); this.giant.events.length = 0; }
    this.hold(step); view.update(this.game, this, clamp01(this.due / TICK), dt);
  }
  // Stands in for the chase camera.
  get position() { return at(this.shot.eye); }
  get look() { return at(this.shot.to).sub(at(this.shot.eye)).normalize(); }
  apply(c) {
    const s = this.shot, k = this.time, a = c.aspect; c.position.copy(at(s.eye)).add(V(Math.sin(k * 0.23) * 0.12, Math.sin(k * 0.31) * 0.08, 0)); c.lookAt(at(s.to)); c.fov = s.fov;
    const slide = (a < 1.6 ? 1.6 - a : 0.69 * (1.6 - a)) - 0.19; // half heights to slide the frame by, so you and the giant stay right of the buttons in any window
    const tall = clamp01((1.25 - a) / 0.35); c.fov += tall * 22; // a tall window puts you both under the buttons
    c.setViewOffset(a, 1, slide / 2 * (1 - tall * 0.55), -0.27 * tall, a, 1); c.updateMatrixWorld();
  }
  leave(c) { c.clearViewOffset(); }
}
