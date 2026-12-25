// Knocked out, the way cartoons show it: a few curly spirals wheeling round over her head, once round for every round of the
// tweets in the sound (0.9 s, see 'dazed' in src/sound.js). They pop out one after another and pop away as she comes to.
import { THREE, V, clamp01, lerp } from '../math.js';

const COUNT = 3, ROUND = 0.9, WIDE = 0.54, SIZE = 0.18;
// A flat curl that gets thicker toward its outer end, drawn as a strip around its own line. `fat` widens it for the dark edge behind.
function curl(fat) {
  const n = 46, turns = 2.3, at = [], index = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = u * turns * 2 * Math.PI, r = 0.06 + 0.94 * u, w = (0.07 + 0.075 * u) * Math.min(1, (1 - u) * 9 + 0.35) + fat;
    for (const k of [-1, 1]) at.push(Math.cos(a) * (r + k * w), Math.sin(a) * (r + k * w), 0);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); return g;
}
const pop = (u) => { const v = clamp01(u) - 1; return 1 + 2.7 * v * v * v + 1.7 * v * v; }; // comes out a little too big, then settles

export class Dizzy {
  constructor(scene) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); this.at = V(); this.t = 0;
    const paint = (color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false }), light = [paint(0xffc23d), paint(0xff8a2a), paint(0xffe07a)], dark = paint(0x3a2430), line = curl(0), edge = curl(0.06);
    this.curls = Array.from({ length: COUNT }, (_, i) => { const g = new THREE.Group(), back = new THREE.Mesh(edge, dark), front = new THREE.Mesh(line, light[i]); back.position.z = -0.02; g.add(back, front); this.group.add(g); return g; });
  }
  // `stun` is the player's, or null. `head` is where the top of her head is.
  update(stun, head, camera, dt) {
    const on = !!stun && stun.down && !!head; this.group.visible = on; if (!on) { this.t = 0; return; }
    const want = head.clone().add(V(0, 0.42, 0)); if (this.t === 0) this.at.copy(want); else this.at.lerp(want, 1 - Math.exp(-14 * dt)); this.t += dt; const t = this.t, left = stun.time - stun.t;
    this.curls.forEach((g, i) => {
      const a = (t / ROUND + i / COUNT) * 2 * Math.PI, k = pop((t - 0.3 - i * 0.12) / 0.28) * clamp01((left - 0.1 - i * 0.07) / 0.14); g.visible = t > 0.3 + i * 0.12 && k > 0.01; if (!g.visible) return;
      g.position.set(Math.cos(a) * WIDE, Math.sin(a * 2 + i) * 0.07 + Math.sin(a) * 0.1, Math.sin(a) * WIDE).add(this.at); // a ring that wobbles like a plate
      g.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -t * lerp(6, 7.5, i / COUNT) + i * 2)); g.scale.setScalar(SIZE * k * (1 + 0.1 * Math.sin(t * 9 + i * 2)));
    });
  }
}
