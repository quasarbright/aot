// The fire she catches on a run of kills: orange from the third, bigger and blue from the fifth. It's an aura, not flames on her:
// tall sharp tongues climb both sides of her like an open shell, with clear air between it and her, so her axes and their charge
// glow always show. Only a thin bright line touches her. It flares up on every kill and sinks as the time for the next one runs out,
// so it is the timer. Leaf-shaped flames in flat colors, like the rest of the game. `glow` marks them for the bloom of a light that has one.
import { THREE, V, clamp, clamp01, lerp } from '../math.js';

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
      vertexShader: `attribute vec3 root, way; attribute vec4 look; varying vec2 vP, vN; varying float vA, vBlue, vSeed;
        void main() { vP = position.xy; vBlue = look.z; vSeed = look.w; vec3 a = (viewMatrix * vec4(root, 1.0)).xyz, w = (viewMatrix * vec4(way, 0.0)).xyz; float len = length(way); vec2 flat2 = w.xy; float seen = max(length(flat2), len * 0.45); vec2 d = length(flat2) > 0.001 ? normalize(flat2) : vec2(0.0, 1.0);
          vec3 p = a + vec3(d * seen, w.z * 0.6) * position.y + vec3(-d.y, d.x, 0.0) * position.x * look.x; gl_Position = projectionMatrix * vec4(p, 1.0); vN = gl_Position.xy / gl_Position.w * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0); { vec4 b = projectionMatrix * vec4(p * (1.0 + 0.2 / max(0.5, -p.z)), 1.0); gl_Position.z = b.z / b.w * gl_Position.w; } // sorted a little behind her, so nothing of her or her axes is ever covered
          vA = look.y * smoothstep(0.7, 1.9, -a.z); }`,
      fragmentShader: `uniform float uTime; varying vec2 vP, vN; varying float vA, vBlue, vSeed;
        void main() { float y = vP.y, sway = 0.45 * y * y * sin(uTime * 11.0 + vSeed * 40.0 - y * 4.0), wide = smoothstep(0.0, 0.3, y) * pow(1.0 - y, 1.1) * 1.35, r = abs(vP.x - sway) / max(wide, 0.001); if (r > 1.0) discard;
          vec3 rim = mix(vec3(1.0, 0.13, 0.01), vec3(0.03, 0.10, 0.95), vBlue), mid = mix(vec3(1.0, 0.30, 0.02), vec3(0.06, 0.34, 1.0), vBlue), hot = mix(vec3(1.0, 0.62, 0.16), vec3(0.62, 0.88, 1.0), vBlue); // deeper than the yellow of a full charge
          float e = fwidth(r) + 0.02; vec3 c = mix(hot, mid, smoothstep(-e, e, r - 0.4 + y * 0.45)); c = mix(c, rim, smoothstep(0.74 - e, 0.74 + e, r)); float a = vA * mix(0.12, 1.0, smoothstep(0.06, 0.28, length(vN))) * (0.55 + 0.45 * smoothstep(0.0, 0.35, y)) * (1.0 - smoothstep(1.0 - 2.0 * e, 1.0, r)) * mix(1.0, 0.75, smoothstep(0.4, 1.0, r));
          gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a); }`.replace('#include', '\n#include') });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3; g.instanceCount = 0; scene.add(this.mesh);
    this.shed = Array.from({ length: 96 }, () => ({ t: 1, life: 0 })); this.i = 0; this.clear();
  }
  // The thin bright line round her: two hulls of her own body, a little bigger than she is.
  outline(art) {
    const { mesh, group } = art.body; this.rims = [[0.022, 0.9], [0.06, 0.28]].map(([out, a]) => {
      const m = new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: this.shine ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor }), wide = { value: 0 };
      m.onBeforeCompile = (s) => { s.uniforms.uWide = wide; s.vertexShader = 'attribute vec3 round; uniform float uWide;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + round * uWide;'); }; m.customProgramCacheKey = () => 'rim';
      const hull = new THREE.SkinnedMesh(mesh.geometry, m); hull.frustumCulled = false; hull.visible = false; hull.renderOrder = 2; hull.bind(mesh.skeleton, mesh.bindMatrix); group.add(hull); return { hull, m, wide, out, a };
    });
  }
  // With a light that has bloom, flames count as things that shine. Without one the marks would darken the page behind the picture.
  set glow(on) { this.shine = on; for (const { m } of this.rims || []) { m.blendDstAlpha = on ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor; m.needsUpdate = true; } this.material.blendDstAlpha = on ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor; this.material.needsUpdate = true; }
  clear() { this.k = 0; this.blue = 0; this.flare = 0; this.owed = 0; this.time = 0; for (const s of this.shed) s.life = 0; this.mesh.visible = false; for (const { hull } of this.rims || []) hull.visible = false; }
  // A new kill while she's burning, or the one that lights it.
  flash(calm, n = 0) { if (n >= BURN.blue) this.blue = 1; else if (n === BURN.orange) this.blue = 0; this.flare = calm ? 0.25 : 1; this.throw = calm ? 5 : 22; }
  drop(at, v, size, life) { Object.assign(this.shed[this.i = (this.i + 1) % this.shed.length], { p: at.clone(), v: v.clone(), size, life, t: 0, blue: this.blue, seed: Math.random() }); }
  // `art` is her figure. `few` is 1, or less for a calmer picture.
  update(game, art, dt, few = 1, eye = null) {
    const p = game.player, { level, k } = burning(game), calm = few < 1, want = k * k * (3 - 2 * k), rand = () => V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), was = this.k; this.time += dt; this.uniforms.uTime.value = this.time * (calm ? 0.45 : 1);
    this.k = game.over ? 0 : level ? lerp(this.k, 0.28 * (k > 0) + 0.72 * want, 1 - Math.exp(-dt * 14)) : this.k * Math.exp(-dt * 11); if (this.k < 0.01) this.k = 0; if (level) this.blue += clamp01(dt * 9) * ((level === 2 ? 1 : 0) - this.blue); this.flare *= Math.exp(-dt * 5.5); p.burning = { level: this.k ? Math.max(1, Math.round(1 + this.blue)) : 0, k: this.k, flare: this.flare };
    let n = 0; const put = (at, way, w, a, blue, seed) => { if (n >= MOST) return; this.root.setXYZ(n, at.x, at.y, at.z); this.way.setXYZ(n, way.x, way.y, way.z); this.look.setXYZW(n, w, a, blue, seed); n++; };
    if (this.k && art.joints && art.group.visible && dt > 0) {
      const to = eye ? p.pos.clone().sub(eye) : V(0, 0, -1), far = eye ? clamp01((to.length() - 4) / 6) : 0, v = p.vel, fast = clamp01(v.length() / 30), at = art.group.position.clone();
      // It stands in the plane of the picture. Across it, it leans away from where she's going, and it reaches further when she falls and less when she climbs.
      const side = to.setY(0).lengthSq() > 0.01 ? V(-to.z, 0, to.x).normalize() : V(1, 0, 0), slip = clamp(v.dot(side) / 26, -1, 1), up = UP.clone().addScaledVector(side, -0.75 * slip).normalize(), out = side.clone().addScaledVector(up, -side.dot(up)).normalize();
      const low = p.grounded ? 0.5 : 0.5 * clamp01(1.6 - (p.height ?? 9)); // near the ground its foot stays out of the snow
      const big = lerp(1, 1.18, this.blue) * (1 + 0.22 * far) * (1 + 0.22 * this.flare), tall = big * (0.45 + 0.55 * this.k) * clamp(1 - v.y / 60, 0.75, 1.4), wide = big * (1 + 0.1 * this.flare), few2 = calm ? 7 : Math.round(lerp(11, 14, this.blue)), spot = (s, u) => at.clone().addScaledVector(out, s * wide * (0.3 + 0.76 * Math.sqrt(clamp01(u / 0.24)) + 0.08 * u)).addScaledVector(up, lerp(-1.02 + low, 0.8 * tall + 0.4 * low, u));
      const roots = [];
      for (const s of [-1, 1]) for (let i = 0; i < few2; i++) { // they climb from under her feet and up past her head, in turn
        const u = (this.time * (calm ? 0.35 : 0.95) + (i + (s > 0 ? 0.5 : 0)) / few2) % 1, own = (i * 0.381 + (s > 0 ? 0.21 : 0)) % 1, grown = smooth(clamp01(0.3 + u / 0.09)) * clamp01(u / 0.03) * (1 - smooth(clamp01((u - 0.72) / 0.28))), outer = i % 3 !== 1, h = tall * (outer ? 0.7 + 0.75 * own : 0.6 + 0.3 * own) * (0.4 + 0.6 * grown), a = 0.85 * clamp01(this.k * 2) * grown, root = spot(s, u).addScaledVector(out, s * (outer ? 0.12 * own : -0.1));
        put(root, up.clone().addScaledVector(out, s * (outer ? 0.4 - 0.22 * u + 0.16 * Math.sin(i * 2.3) : 0.06)).normalize().multiplyScalar(h), 0.22 * wide * (0.7 + 0.5 * own), a, this.blue, own); if (u > 0.3) roots.push(root.addScaledVector(up, h * 0.6)); }
      const loose = (from, wild) => this.drop(from, v.clone().multiplyScalar(0.93).addScaledVector(up, 2.2 + 2 * Math.random()).addScaledVector(rand(), 1 + wild), (0.05 + Math.random() * 0.07) * big, 0.3 + Math.random() * 0.3); // slivers and sparks off the tips
      if (roots.length) { for (this.owed += dt * few * this.k * lerp(16, 34, this.blue); this.owed > 1; this.owed--) loose(roots[Math.floor(Math.random() * roots.length)], 0); for (; this.throw > 0; this.throw--) loose(roots[this.throw % roots.length], 5); }
    } else this.throw = 0;
    if (!this.rims && art.body && this.k) this.outline(art);
    for (const { hull, m, wide, out, a } of this.rims || []) { hull.visible = this.k > 0 && art.group.visible; if (hull.visible) { wide.value = out * (1 + 0.6 * this.flare); m.opacity = a * clamp01(this.k * 1.6); m.color.setRGB(lerp(1, 0.35, this.blue), lerp(0.42, 0.78, this.blue), lerp(0.08, 1, this.blue)); } }
    if (was && !this.k) this.out = true; // it has just gone out
    for (const s of this.shed) { if (s.life <= 0) continue; s.t += dt; const u = s.t / s.life; if (u >= 1 || game.over) { s.life = 0; continue; } s.p.addScaledVector(s.v, dt); const grow = Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.75)), rel = p.vel.clone().sub(s.v), way = rel.length() > 0.5 ? rel.multiplyScalar(-1).normalize().add(V(0, 0.3, 0)) : UP.clone(); put(s.p, way.normalize().multiplyScalar(s.size * 2.2 * grow), s.size * 0.36 * grow, 0.9 * (1 - smooth(clamp01((u - 0.6) / 0.4)) * 0.6), s.blue, s.seed); }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of [this.root, this.way, this.look]) a.needsUpdate = true;
  }
}
