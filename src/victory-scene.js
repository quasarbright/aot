// The picture after Ymir falls: his head stands in the snow of the square, and you stand on top of it with an axe
// planted in front of you. The camera starts on the axe and pulls back until you see what you're standing on.
// Only light colors change, so nothing in the town has to be built again.
import { V, UP, THREE, clamp01, lerp } from './math.js';
import { Game } from './game.js';
import { YmirArt } from './art/ymir.js';
import { YmirShow } from './art/ymirpose.js';

// How long the pull back takes: two bars of the song (audio/kingdom.mp3), which has a beat every 0.484 seconds.
export const BEAT = 0.484, REVEAL = BEAT * 8;
export const SHOT = {
  at: [0, 0, 6], turn: Math.PI * 0.45, // where his head stands and which way it looks, in the middle of the square
  sunk: 24.9, tilt: 0.05, roll: 0.045, stand: 2.55, // how much of him is under the snow, how the head leans, and how far forward on it you stand
  body: { at: [15, 0, -34], turn: 0.5 },
  near: { eye: [0.55, 0.0, 1.9], to: [0, -0.35, 0], fov: 40 }, // from the middle of your body: right, up, toward the camera
  far: { eye: [-0.9, -2.2, 9.7], to: [0, -1.62, 0], fov: 41 }, tall: { eye: [-1.0, -2.6, 11.5], to: [0, -1.1, 0], fov: 44 }, // tall: a window taller than it's wide
};
const DAWN = { sun: 0xffc98a, power: 3.2, fill: 1.55, sky: [1.12, 0.98, 0.9], fog: [60, 700] }, WIND = V(-7, 0.5, 2.5), TALL = 1.05;
const smooth = (x) => { const c = clamp01(x); return c * c * c * (c * (c * 6 - 15) + 10); };

export class VictoryScene {
  constructor(city) { this.city = city; }
  enter(view) {
    this.leave(); this.time = 0; const s = SHOT, game = this.game = new Game(this.city, { seed: 3, titans: false }), p = game.player; view.reset(); game.events.length = 0;
    const { scene, sun } = view, fill = scene.children.find((o) => o.isHemisphereLight), sky = scene.children.find((o) => o.isGroup && o.renderOrder === -1).children.map((m) => m.material), fog = scene.fog;
    const was = { sun: sun.color.clone(), power: sun.intensity, fill: fill.intensity, fog: fog.color.clone(), near: fog.near, far: fog.far };
    sun.color.set(DAWN.sun); sun.intensity = DAWN.power; fill.intensity = DAWN.fill; for (const m of sky) m.color.setRGB(...DAWN.sky); fog.color.multiply(new THREE.Color().setRGB(...DAWN.sky)); [fog.near, fog.far] = DAWN.fog;
    // He is long dead: no light left in his eyes or his armor.
    const lying = (at, turn) => { const y = new YmirShow(V(...at), turn, [[99, { dead: true }]]); for (let i = 0; i < 200; i++) y.tick(0.02); y.pos.copy(y.home); y.prevPos.copy(y.home); y.cold = true; return y; };
    this.head = { art: new YmirArt(scene), y: lying(s.at, s.turn) }; this.body = { art: new YmirArt(scene), y: lying(V(...s.at).add(this.out(s.body.at)).toArray(), s.turn - Math.PI + s.body.turn) }; this.head.art.near = this.body.art.near = 0.2; /* no melting away near the lens */
    this.place = new THREE.Matrix4().makeTranslation(0, -s.sunk, 0).multiply(new THREE.Matrix4().makeTranslation(0, 26, 0)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(s.tilt, 0, s.roll))).multiply(new THREE.Matrix4().makeTranslation(0, -26, 0));
    this.pose(0); const skull = new THREE.Mesh(this.head.art.model.body, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); skull.matrixAutoUpdate = false; skull.matrixWorld.multiplyMatrices(this.head.art.group.matrixWorld, this.place);
    const foot = V(...s.at).add(this.out([0, 40, s.stand])), hit = new THREE.Raycaster(foot, V(0, -1, 0)).intersectObject(skull)[0]; skull.material.dispose();
    p.reset(hit.point.clone().add(V(0, 1, 0)), s.turn); p.rot.setFromEuler(new THREE.Euler(0, s.turn, 0)); p.prevRot.copy(p.rot); p.prevPos.copy(p.pos); Object.assign(p, { grounded: true, victor: true }); p.vel.copy(this.out(WIND.toArray())); this.at = p.pos.clone();
    const axe = view.player.blades[1], steel = axe.material; axe.material = steel.clone(); axe.material.color.setScalar(1.3); // bright steel, so the planted axe reads from afar
    this.undo = () => { axe.material.dispose(); axe.material = steel; sun.color.copy(was.sun); sun.intensity = was.power; fill.intensity = was.fill; for (const m of sky) m.color.set(0xffffff); fog.color.copy(was.fog); fog.near = was.near; fog.far = was.far; this.head.art.dispose(); this.body.art.dispose(); view.camera.clearViewOffset(); view.reset(); };
    for (let i = 0; i < 60; i++) view.player.update(p, 1, 1 / 30); // already standing there, not getting into it
  }
  leave() { if (this.undo) this.undo(); this.undo = null; }
  pose(dt) { for (const { art, y } of [this.head, this.body]) art.update(y, 1, dt); this.head.art.loose(this.place); this.body.art.beheaded(); this.head.art.group.updateMatrixWorld(true); }
  frame(view, dt, calm = false) { const step = Math.min(dt, 0.1); this.time += step; this.calm = calm; this.game.player.time += step; this.pose(step); view.update(this.game, this, 1, dt); }
  // From right, up and toward the camera, as you face him, to the town's directions.
  out([x, y, z]) { return V(x, y, z).applyAxisAngle(UP, SHOT.turn - Math.PI); }
  // How far back the camera is, 0 to 1. With `calm` on it's there from the start.
  get back() { return this.calm ? 1 : smooth(this.time / REVEAL); }
  spot(v) { return this.at.clone().add(this.out(v)); }
  get end() { return this.aspect < TALL ? SHOT.tall : SHOT.far; }
  get position() { return this.spot(SHOT.near.eye).lerp(this.spot(this.end.eye), this.back); }
  get look() { return this.spot(SHOT.near.to).lerp(this.spot(this.end.to), this.back).sub(this.position).normalize(); }
  // Stands in for the chase camera.
  apply(c) {
    const a = this.aspect = c.aspect, k = this.back, to = this.spot(SHOT.near.to).lerp(this.spot(this.end.to), k); c.position.copy(this.position); c.fov = lerp(SHOT.near.fov, this.end.fov, k);
    const x = 0.5 + (a < TALL ? 0 : Math.min(0.2, a * 0.13)) * k, y = 0.5 + (a < TALL ? 0.05 : 0) * k;
    c.lookAt(to); c.setViewOffset(a, 1, (0.5 - x) * a, 0.5 - y, a, 1); c.updateMatrixWorld();
  }
}
