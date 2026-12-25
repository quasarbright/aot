// The picture behind the death screen: night has come, and your run is painted on one of the town's runestones, with
// your axes, hook and rope lying in front of it. It cuts straight here. Only light colors change, so nothing in the
// town has to be built again.
import { V, THREE, clamp01 } from './math.js';
import { Game } from './game.js';
import { TICK } from './config.js';
import { stowed } from './art/hook.js';

// Every place is [right, up, toward you] from the foot of the stone, as you face it.
export const SHOT = {
  stone: 0, side: 1,
  eye: [-0.9, 3.1, 11.2], to: [0, 3.35, 0], fov: 46,
  axes: [[-2.45, 2.15, 2.6, -0.6, 0.5, 0.25], [3.0, 2.15, 2.2, -0.55, -0.7, -0.2]], grow: 2.5, // where they stick in the snow, how they lean, and how much bigger than life
  hook: [1.75, 0.72, 4.1, 0.3, 1.15, 0], hookSize: 1.8,
  rope: [[0.75, 3.55], [0.2, 3.7], [-0.35, 4.1], [0.1, 4.5], [0.75, 4.25], [0.5, 3.75], [-0.3, 3.5], [-1.2, 3.8], [-1.9, 4.4], [-2.8, 4.35], [-2.7, 3.7], [-1.8, 3.6], [-1.5, 4.1], [-2.2, 4.65], [-3.3, 4.6], [-4.2, 4.1], [-4.6, 3.4], [-3.9, 2.8], [-3.2, 2.6], [-2.6, 2.1]], // from the hook to the foot of an axe
};
const NIGHT = { sun: 0xa9c4ff, power: 1.6, fill: 0.75, sky: 0x5b6f9c, fog: [25, 260] }, FACE = [600, 1320], PAINT = '#ff9560', SNOW = 0.5, TALL = 1.05, WORDS = [1.6, 5.35]; // WORDS: how high on the stone the tally starts and ends

// The tally, painted over the runes. Each entry is [label, value]; the first one is the score, set biggest.
function paint(rows, slab) {
  const cv = document.createElement('canvas'); [cv.width, cv.height] = FACE; const g = cv.getContext('2d'), mid = FACE[0] / 2;
  g.fillStyle = slab; g.beginPath(); for (const [x, y] of [[30, 1320], [0, 480], [110, 120], [330, 10], [500, 120], [600, 480], [590, 1320]]) g.lineTo(x, y); g.fill();
  g.fillStyle = PAINT; g.textAlign = 'center'; const text = (t, y, size, font) => { g.font = `${font === 'Cut' ? 400 : 700} ${size}px ${font}`; g.fillText(t, mid, y, 540); };
  const few = rows.length < 4; let y = few ? 340 : 270;
  rows.forEach(([label, value], i) => {
    if (i === 1 || i === 3) { g.fillRect(60, y - 5, 480, 10); y += few ? 110 : 84; }
    text(label, y, 68, 'Barlow'); y += i ? 126 : 146; text(value, y, i ? 136 : 172, 'Cut'); y += (i % 2 ? 90 : 46) + (few ? 40 : 0);
  });
  return cv;
}
const texture = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export class EndScene {
  constructor(city) { this.stones = city.extras.filter((c) => c.kind === 'stone'); this.city = city; }
  at([u, y, v]) { const c = this.stones[SHOT.stone], s = SHOT.side; return V(c.x, y, c.z).addScaledVector(c.ax, u * s).addScaledVector(c.az, v * s); }
  // `rows` is what the stone says, as [label, value].
  enter(view, rows) {
    this.leave(); this.time = 0; const s = SHOT, c = this.stones[s.stone], turn = Math.atan2(c.az.x * s.side, c.az.z * s.side), game = this.game = new Game(this.city, { seed: 3, titans: false }); view.reset();
    game.titans = []; game.events.length = 0; game.player.reset(this.at([0, 2, 30])); game.over = { how: 'eaten', time: 0 };
    const { scene, sun } = view, fill = scene.children.find((o) => o.isHemisphereLight), sky = scene.children.find((o) => o.isGroup && o.renderOrder === -1).children.map((m) => m.material), fog = scene.fog;
    const was = { sun: sun.color.clone(), power: sun.intensity, fill: fill.intensity, fog: fog.color.clone(), near: fog.near, far: fog.far };
    sun.color.set(NIGHT.sun); sun.intensity = NIGHT.power; fill.intensity = NIGHT.fill; for (const m of sky) m.color.set(NIGHT.sky); fog.color.set(NIGHT.sky).multiplyScalar(0.8); [fog.near, fog.far] = NIGHT.fog;
    const things = new THREE.Group(), lit = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x3a2114 }); things.position.copy(this.at([0, 0, 0])); things.rotation.y = turn; scene.add(things);
    const put = (m, [x, y, z, a, b, c], size) => { m.castShadow = true; m.position.set(x, y, z); m.quaternion.setFromEuler(new THREE.Euler(a, b, c, 'YXZ')); m.scale.setScalar(size); things.add(m); return m; };
    s.axes.forEach((a, i) => put(new THREE.Mesh(view.player.blades[i].geometry, lit), a, s.grow));
    const hook = put(new THREE.Mesh(stowed().geometry, lit), s.hook, s.hookSize); hook.updateMatrix();
    const ring = V(0, 0, -0.41).applyMatrix4(hook.matrix), line = new THREE.CatmullRomCurve3([ring, ...s.rope.map(([x, z], i) => V(x, SNOW + (i % 3 === 1 ? 0.05 : 0), z))]), cord = new THREE.MeshLambertMaterial({ color: 0xc8322b, emissive: 0x4a0f0c, flatShading: true });
    const rope = new THREE.Mesh(new THREE.TubeGeometry(line, 260, 0.034, 5), cord); rope.castShadow = true; things.add(rope);
    const tally = texture(paint(rows, '#4d5470')), glow = texture(paint(rows, '#30385a')), face = new THREE.MeshLambertMaterial({ map: tally, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: 0.85, transparent: true }), slab = new THREE.Mesh(new THREE.PlaneGeometry(2, 4.9), face);
    slab.position.set(0, 3.55, c.d / 2 + 0.03); slab.rotation.x = -0.03; slab.receiveShadow = true; things.add(slab);
    this.undo = () => { sun.color.copy(was.sun); sun.intensity = was.power; fill.intensity = was.fill; for (const m of sky) m.color.set(0xffffff); fog.color.copy(was.fog); fog.near = was.near; fog.far = was.far; scene.remove(things); for (const m of [lit, cord, face, tally, glow, rope.geometry, slab.geometry]) m.dispose(); view.camera.clearViewOffset(); view.reset(); };
  }
  leave() { if (this.undo) this.undo(); this.undo = null; }
  frame(view, dt, calm = false) { if (!calm) this.time += Math.min(dt, 0.1); view.update(this.game, this, 1, dt); }
  // Stands in for the chase camera, creeping in slowly.
  get position() { return this.at(SHOT.eye); }
  get look() { return this.at(SHOT.to).sub(this.position).normalize(); }
  apply(c) {
    const a = c.aspect, k = 1 - Math.exp(-this.time * 0.12), to = this.at(SHOT.to); let x = 0.5 + Math.min(0.2, a * 0.13), y = 0.47;
    c.position.copy(this.position).addScaledVector(this.look, k * 0.35); c.fov = SHOT.fov;
    if (a < TALL || innerHeight < 420) { // a tall window: step in until the tally fills the gap between the words and the buttons. A phone on its side: until it fills the height
      const flat = a >= TALL, top = flat ? 0.02 : document.getElementById('overTip').getBoundingClientRect().bottom / innerHeight, foot = flat ? 1 : document.getElementById('again').getBoundingClientRect().top / innerHeight, room = Math.max(0.2, foot - top - 0.03), eye = 9;
      to.copy(this.at([0, (WORDS[0] + WORDS[1]) / 2, 0.65])); c.position.copy(this.at([0, 2.9, 0.65 + eye - k * 0.2])); c.fov = 2 * Math.atan(Math.min((WORDS[1] - WORDS[0]) / room, 9) / 2 / eye) * 180 / Math.PI; x = flat ? 0.72 : 0.5; y = (top + foot) / 2;
    }
    c.lookAt(to); c.setViewOffset(a, 1, (0.5 - x) * a, 0.5 - y, a, 1); c.updateMatrixWorld(); // the middle of the stone goes to x, y in the window
  }
}
