// The fire she catches on a run of kills: orange from the third, big and blue from the fifth. It burns on her axes, shoulders and
// back and streams out behind her, flares up on every kill, and dies down as the time for the next one runs out, so it is the timer.
// Leaf-shaped flames in flat colors, like the rest of the game. `glow` marks them for the bloom of a light that has one.
import { THREE, V, clamp01, lerp } from '../math.js';

export const BURN = { orange: 3, blue: 5, fade: 2.4 }; // which kill lights it and which turns it blue, and the seconds over which it dies down
const smooth = (x) => x * x * (3 - 2 * x), MOST = 150, UP = V(0, 1, 0);
// How it burns right now: `level` 0 to 2, and `k`, 1 while there's plenty of time and 0 when it's out.
export function burning(game) {
  const n = game.over ? 0 : game.streak || 0, level = n >= BURN.blue ? 2 : n >= BURN.orange ? 1 : 0;
  return { level, k: level ? clamp01((game.streakLeft || 0) / BURN.fade) : 0 };
}
export class Fire {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const add = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.root = add('root', 3); this.way = add('way', 3); this.look = add('look', 4); // look: width, alpha, how blue, a number of its own
    this.uniforms = { uTime: { value: 0 } };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      // A leaf standing on its root, turned to face the camera. It thins right at the lens and round the crosshair, so it never covers what she's aiming at.
      vertexShader: `attribute vec3 root, way; attribute vec4 look; varying vec2 vP; varying float vA, vBlue, vSeed;
        void main() { vP = position.xy; vBlue = look.z; vSeed = look.w; vec3 a = (viewMatrix * vec4(root, 1.0)).xyz, w = (viewMatrix * vec4(way, 0.0)).xyz; float len = length(way); vec2 flat2 = w.xy; float seen = max(length(flat2), len * 0.45); vec2 d = length(flat2) > 0.001 ? normalize(flat2) : vec2(0.0, 1.0);
          vec3 p = a + vec3(d * seen, w.z * 0.6) * position.y + vec3(-d.y, d.x, 0.0) * position.x * look.x; gl_Position = projectionMatrix * vec4(p, 1.0);
          vec4 mid = projectionMatrix * vec4(a + vec3(d * seen * 0.5, 0.0), 1.0); vec2 c = mid.xy / mid.w * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);
          vA = look.y * smoothstep(0.7, 1.9, -a.z) * mix(0.1, 1.0, smoothstep(0.03, 0.13, length(c))); }`,
      fragmentShader: `uniform float uTime; varying vec2 vP; varying float vA, vBlue, vSeed;
        void main() { float y = vP.y, sway = 0.7 * y * y * sin(uTime * 13.0 + vSeed * 40.0 - y * 5.0), wide = (0.25 + 0.75 * smoothstep(0.0, 0.22, y)) * pow(1.0 - y, 1.15) * 1.05 * (1.0 + 0.12 * sin(uTime * 21.0 + vSeed * 17.0 + y * 11.0)), r = abs(vP.x - sway) / max(wide, 0.001); if (r > 1.0) discard;
          vec3 rim = mix(vec3(1.0, 0.16, 0.01), vec3(0.03, 0.10, 0.95), vBlue), mid = mix(vec3(1.0, 0.42, 0.03), vec3(0.06, 0.34, 1.0), vBlue), hot = mix(vec3(1.0, 0.86, 0.35), vec3(0.72, 0.92, 1.0), vBlue);
          float e = fwidth(r) + 0.02; vec3 c = mix(hot, mid, smoothstep(-e, e, r - 0.4 + y * 0.45)); c = mix(c, rim, smoothstep(0.74 - e, 0.74 + e, r)); float a = vA * (1.0 - smoothstep(1.0 - 2.0 * e, 1.0, r)) * mix(1.0, 0.75, smoothstep(0.4, 1.0, r));
          gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a); }`.replace('#include', '\n#include') });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3; g.instanceCount = 0; scene.add(this.mesh);
    this.shed = Array.from({ length: 96 }, () => ({ t: 1, life: 0 })); this.i = 0; this.clear();
  }
  // With a light that has bloom, flames count as things that shine. Without one the marks would darken the page behind the picture.
  set glow(on) { this.material.blendDstAlpha = on ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor; this.material.needsUpdate = true; }
  clear() { this.k = 0; this.blue = 0; this.flare = 0; this.owed = 0; this.time = 0; for (const s of this.shed) s.life = 0; this.mesh.visible = false; }
  // A new kill while she's burning, or the one that lights it.
  flash(calm, n = 0) { if (n >= BURN.blue) this.blue = 1; else if (n === BURN.orange) this.blue = 0; this.flare = calm ? 0.25 : 1; this.throw = calm ? 5 : 22; }
  drop(at, v, size, life) { Object.assign(this.shed[this.i = (this.i + 1) % this.shed.length], { p: at.clone(), v: v.clone(), size, life, t: 0, blue: this.blue, seed: Math.random() }); }
  // `art` is her figure, for where her axes and shoulders are. `few` is 1, or less for a calmer picture.
  update(game, art, dt, few = 1, eye = null) {
    const p = game.player, { level, k } = burning(game), calm = few < 1, want = k * k * (3 - 2 * k), rand = () => V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), was = this.k; this.time += dt; this.uniforms.uTime.value = this.time * (calm ? 0.45 : 1);
    this.k = game.over ? 0 : level ? lerp(this.k, 0.28 * (k > 0) + 0.72 * want, 1 - Math.exp(-dt * 14)) : this.k * Math.exp(-dt * 11); if (this.k < 0.01) this.k = 0; if (level) this.blue += clamp01(dt * 9) * ((level === 2 ? 1 : 0) - this.blue); this.flare *= Math.exp(-dt * 5.5); p.burning = { level: this.k ? Math.max(1, Math.round(1 + this.blue)) : 0, k: this.k, flare: this.flare };
    let n = 0; const put = (at, way, w, a, blue, seed) => { if (n >= MOST) return; this.root.setXYZ(n, at.x, at.y, at.z); this.way.setXYZ(n, way.x, way.y, way.z); this.look.setXYZW(n, w, a, blue, seed); n++; };
    if (this.k && art.joints && art.group.visible && dt > 0) {
      const far = eye ? clamp01((eye.distanceTo(p.pos) - 4) / 6) : 0, big = lerp(1, 1.6, this.blue) * (1 + 0.45 * far), /* the camera hangs back at speed, so it burns bigger there */ size = this.k * big * (1 + 0.55 * this.flare), v = p.vel, fast = clamp01(v.length() / 28), back = v.length() > 1 ? v.clone().normalize().negate() : V(), lean = UP.clone().multiplyScalar(1 - 0.6 * fast).addScaledVector(back, 1.35 * fast), J = (name) => art.group.localToWorld(art.joints[name].clone());
      const lick = (at, h, w, i) => { const f = calm ? 1 : 0.82 + 0.3 * Math.abs(Math.sin(this.time * (9 + i * 1.7) + i * 2.4)); put(at, lean.clone().add(V(Math.sin(i * 2.4 + this.time * 5) * 0.16, 0, Math.cos(i * 1.9 + this.time * 4) * 0.16)).multiplyScalar(h * size * f), w * size ** 0.8, 0.95, this.blue, i * 0.137 % 1); };
      const roots = []; [0, 1].forEach((s) => { const a = art.hands[s], b = art.tips[s]; for (const [i, f] of [0.3, 0.55, 0.78, 0.98].entries()) { const at = a.clone().lerp(b, f); roots.push(at); lick(at, 0.36 + 0.13 * i - 0.12 * (i === 3), 0.07 + 0.012 * i, i + s * 5); } });
      for (const [i, name] of ['shoulderL', 'shoulderR'].entries()) { const at = J(name); at.y += 0.03; roots.push(at, at); lick(at, 0.36, 0.085, 11 + i); lick(at.clone().lerp(J('neck'), 0.45).addScaledVector(back, 0.05), 0.26, 0.08, 14 + i); }
      const mid = J('chest').lerp(J('pelvis'), 0.4).addScaledVector(back, 0.14); roots.push(mid);
      // Flames that let go of her and stream out behind. They keep most of her speed, or they would be gone at once.
      const shed = (at, wild) => this.drop(at.clone().addScaledVector(v, -dt * Math.random()), v.clone().multiplyScalar(lerp(0.9, 0.76, fast)).add(V(0, 1.6, 0)).addScaledVector(rand(), 1.4 + wild), (0.2 + Math.random() * 0.16) * size, (0.2 + Math.random() * 0.16) * lerp(1, 1.5, this.blue));
      for (this.owed += dt * few * this.k * lerp(46, 120, this.blue) * (0.5 + 0.5 * fast); this.owed > 1; this.owed--) shed(roots[Math.floor(Math.random() * roots.length)], 0);
      for (; this.throw > 0; this.throw--) shed(roots[this.throw % roots.length], 7);
    } else this.throw = 0;
    if (was && !this.k) this.out = true; // it has just gone out
    for (const s of this.shed) { if (s.life <= 0) continue; s.t += dt; const u = s.t / s.life; if (u >= 1 || game.over) { s.life = 0; continue; } s.p.addScaledVector(s.v, dt); const grow = Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.75)), rel = p.vel.clone().sub(s.v), way = rel.length() > 0.5 ? rel.multiplyScalar(-1).normalize().add(V(0, 0.3, 0)) : UP.clone(); put(s.p, way.normalize().multiplyScalar(s.size * 2.2 * grow), s.size * 0.36 * grow, 0.9 * (1 - smooth(clamp01((u - 0.6) / 0.4)) * 0.6), s.blue, s.seed); }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of [this.root, this.way, this.look]) a.needsUpdate = true;
  }
}
