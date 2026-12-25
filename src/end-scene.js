// The picture behind the death screen: night has come, the giant that got you stands over the axes you dropped, and
// more are on their way. It cuts straight here. Only light colors change, so nothing has to be built again.
import { V, THREE, clamp01 } from './math.js';
import { Game } from './game.js';
import { TICK } from './config.js';

const SHOT = {
  giants: [[9.5, 60, 2.5], [6.4, 36, 3.1], [18.5, 26, 2.9]], // x, z and which way each one faces: the first is the one that got you
  axes: [[3.1, 2.1, 63.4, -0.85, 2.3, 0], [4.7, 2.0, 64.2, -0.75, -2.2, 0.1]], grow: 2.3, // where they stick in the snow, and how much bigger than life
  eye: [-1.6, 1.5, 71.5], to: [1.2, 6, 60], fov: 64,
};
const at = (a) => V(...a), NIGHT = { sun: 0xa9c4ff, power: 1.6, fill: 0.75, sky: 0x5b6f9c, fog: [25, 260] };

export class EndScene {
  constructor(city) { this.city = city; }
  // `kind` is which of the three giants it was.
  enter(view, kind = 2) {
    this.leave(); this.time = 0; this.due = 0; const s = SHOT, game = this.game = new Game(this.city, { seed: 3, titans: false }), want = [kind, (kind + 2) % 3, (kind + 1) % 3]; view.reset();
    game.titans = s.giants.map(([x, z, yaw], i) => { let t; do { t = game.addTitan(V(x, 0, z), yaw); } while (t.id % 3 !== want[i]); game.titans = []; t.roam = () => {}; t.alert = 100; return t; });
    game.events.length = 0; game.player.reset(V(-1, 2, 69)); game.over = { how: 'eaten', time: 0 };
    for (let i = 0; i < 60; i++) this.step(); // they've already seen you
    const { scene, sun } = view, fill = scene.children.find((o) => o.isHemisphereLight), sky = scene.children.find((o) => o.isGroup && o.renderOrder === -1).children.map((m) => m.material), fog = scene.fog;
    const was = { sun: sun.color.clone(), power: sun.intensity, fill: fill.intensity, fog: fog.color.clone(), near: fog.near, far: fog.far };
    sun.color.set(NIGHT.sun); sun.intensity = NIGHT.power; fill.intensity = NIGHT.fill; for (const m of sky) m.color.set(NIGHT.sky); fog.color.set(NIGHT.sky).multiplyScalar(0.8); [fog.near, fog.far] = NIGHT.fog;
    const lit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x3a2114 });
    const axes = s.axes.map(([x, y, z, a, b, c], i) => { const m = new THREE.Mesh(view.player.blades[i].geometry, lit); m.castShadow = true; m.position.set(x, y, z); m.quaternion.setFromEuler(new THREE.Euler(a, b, c, 'YXZ')); m.scale.setScalar(s.grow); scene.add(m); return m; });
    this.undo = () => { sun.color.copy(was.sun); sun.intensity = was.power; fill.intensity = was.fill; for (const m of sky) m.color.set(0xffffff); fog.color.copy(was.fog); fog.near = was.near; fog.far = was.far; scene.remove(...axes); lit.dispose(); view.camera.clearViewOffset(); view.reset(); };
  }
  leave() { if (this.undo) this.undo(); this.undo = null; }
  step() { for (const t of this.game.titans) { t.state = 'idle'; t.t = 0; t.clock.attack = t.clock.turn = 9; t.tick(this.game.player, []); t.events.length = 0; } }
  frame(view, dt, calm = false) { const d = Math.min(dt, 0.1); if (!calm) this.time += d; this.due += d; while (this.due >= TICK) { this.due -= TICK; this.step(); } view.update(this.game, this, clamp01(this.due / TICK), dt); }
  // Stands in for the chase camera, creeping in slowly.
  get position() { return at(SHOT.eye); }
  get look() { return at(SHOT.to).sub(at(SHOT.eye)).normalize(); }
  apply(c) {
    const a = c.aspect, k = 1 - Math.exp(-this.time * 0.12); c.position.copy(at(SHOT.eye)).addScaledVector(this.look.setY(0), k * 0.9); c.lookAt(at(SHOT.to)); c.fov = SHOT.fov;
    const slide = a < 1.6 ? 1.6 - a : 0.6 * (1.6 - a); const tall = clamp01((1.25 - a) / 0.35); c.fov += tall * 14; // in a tall window the giant stands clear of the title
    c.setViewOffset(a, 1, slide / 2 * (1 - tall * 0.75), -0.16 * tall, a, 1); c.updateMatrixWorld();
  }
}
