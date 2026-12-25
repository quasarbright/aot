// The picture behind the main menu: you, a moment before the cut. The giant stands on the right with its back to us,
// your hook in the back of its neck, and you come at that spot from above, from its side and a little behind. It's the real town, hero and giant,
// stopped like a photograph: nothing moves, not even the snow in the air.
import { V, THREE, clamp01 } from './math.js';
import { Game } from './game.js';
import { TICK } from './config.js';
import { fire } from './art/town.js';

export const SHOT = {
  giant: [-1.9, 47.2, -0.5], hero: [-5.73, 13.98, 51.47], turn: -1.28, dive: -0.55, side: 1, tilt: -0.5, pitch: 0, vel: [16, -8, -14], hook: [-0.25, -0.2, 0.05], // where each stands and faces, and where in the neck the hook bites
  eye: [-6.2, 13, 55.2], to: [-5.45, 15.35, 46], fov: 55, beat: 1,
};
const at = (a) => V(...a);

export class MenuScene {
  constructor(city, shot = SHOT) {
    this.shot = shot; const game = this.game = new Game(city, { seed: 3, giants: false }), p = game.player;
    let t; do { t = game.addGiant(V(shot.giant[0], 0, shot.giant[1]), shot.giant[2]); } while (t.id % 3 !== 2); // the horned one
    game.giants = [t]; this.giant = t; t.roam = () => {};
    // Ready the axes for real, out over open ground, then hold that pose here.
    const look = t.point('neckSpot').sub(at(shot.hero)).normalize(); p.reset(V(0, 40, 100)); p.vel.copy(at(shot.vel));
    for (let i = 0; i < 16; i++) p.tick({ x: 0, y: 0, reel: false, reelPressed: false, hooks: [false, false], split: false, vertical: 0, taps: [], slash: i > 2, look, eye: p.pos.clone() });
    p.rot.setFromEuler(new THREE.Euler(shot.dive, shot.turn, 0, 'YXZ')); // facing the neck, coming down on it
    for (let i = 0; i < 40; i++) t.tick(null, []);
    p.events.length = 0; game.events.length = 0; t.events.length = 0; this.hold();
  }
  hold() {
    const p = this.game.player, t = this.giant, s = this.shot;
    p.slashSide = p.slice.side = s.side; p.slice.tilt = s.tilt; p.slice.pitch = s.pitch; p.slice.cross = 0; p.slice.was = { ...p.slice, was: null }; p.slashTarget = null; p.pos.copy(at(s.hero)); p.prevPos.copy(p.pos); p.prevRot.copy(p.rot); p.vel.copy(at(s.vel));
    const bite = t.out(t.local.neckSpot.clone().add(at(s.hook)));
    Object.assign(p.hooks[0], { state: 'attached', target: bite, normal: V(0, 0, 1).applyAxisAngle(V(0, 1, 0), s.giant[2]), length: p.pos.distanceTo(bite), max: 20, current: 10, giant: null }); p.hooks[1].state = 'idle';
  }
  // The models are run until they settle into the pose, and after that only the camera is set, so it fits a window that changes size.
  frame(view) {
    if (!view.giants.has(this.giant)) { view.beat = this.shot.beat; for (let i = 0; i < 40; i++) view.update(this.game, this, 1, TICK); view.beat = this.shot.beat; view.update(this.game, this, 1, 0); }
    fire.at = 0.4; this.apply(view.camera);
  }
  // Stands in for the chase camera.
  get position() { return at(this.shot.eye); }
  get look() { return at(this.shot.to).sub(at(this.shot.eye)).normalize(); }
  apply(c) {
    const s = this.shot, a = c.aspect; c.position.copy(at(s.eye)); c.lookAt(at(s.to)); c.fov = s.fov;
    const slide = (a < 1.6 ? 1.6 - a : 0.69 * (1.6 - a)) - 0.19; // half heights to slide the frame by, so you and the giant stay right of the buttons in any window
    const tall = clamp01((1.25 - a) / 0.35); c.fov += tall * 22; // a tall window puts you both under the buttons
    c.setViewOffset(a, 1, slide / 2 * (1 - tall * 0.55), -0.31 * tall, a, 1); c.updateMatrixWorld();
  }
  leave(c) { fire.at = null; c.clearViewOffset(); }
}
