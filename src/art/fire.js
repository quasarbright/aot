// The fire she catches on a run of kills: orange from the third, bigger and blue from the fifth. It's an aura, not flames on her:
// one shell of fire that starts narrow under her feet, sweeps out and up both sides past her head, and is open at the top. Its outer edge is
// all sharp spikes that climb and flicker, and inward it fades to clear air, so her axes and their charge glow always show. Only a thin bright
// line touches her. It flares up on every kill and sinks as the time for the next one runs out, so it is the timer. `glow` marks it for the bloom of a light that has one.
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
          vec3 mid = mix(vec3(1.0, 0.30, 0.02), vec3(0.08, 0.40, 1.0), vBlue), hot = mix(vec3(1.0, 0.66, 0.22), vec3(0.80, 0.95, 1.0), vBlue);
          vec3 c = mix(hot, mid, smoothstep(0.2, 0.9, r + y * 0.3)); float a = vA * mix(0.12, 1.0, smoothstep(0.05, 0.22, length(vN))) * (1.0 - smoothstep(0.6, 1.0, r)) * (1.0 - 0.6 * y);
          gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a); }`.replace('#include', '\n#include') });
    this.mesh = new THREE.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3; g.instanceCount = 0; scene.add(this.mesh);
    // The shell: one sheet standing in the plane of the picture round her, drawn in meters from her middle.
    this.shell = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.4).translate(0, 1.4, 0), new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uBlue: { value: 0 }, uK: { value: 0 }, uTall: { value: 1 }, uFlare: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: `varying vec2 vQ, vN; varying float vNear;
        void main() { vQ = position.xy; vec4 v = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; vN = gl_Position.xy / gl_Position.w * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0); vNear = smoothstep(0.7, 1.9, -v.z);
          vec4 b = projectionMatrix * vec4(v.xyz * (1.0 + 0.2 / max(0.5, -v.z)), 1.0); gl_Position.z = b.z / b.w * gl_Position.w; } // sorted a little behind her, so nothing of her or her axes is ever covered`,
      fragmentShader: `uniform float uTime, uBlue, uK, uTall, uFlare; varying vec2 vQ, vN; varying float vNear;
        float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
        float path(float y) { return 1.24 * (1.0 - exp(-1.2 * max(0.0, y + 1.12))) + 0.05 * max(0.0, y); } // how far out the shell stands at this height
        // One row of spikes along the edge: each grows out to a sharp tip and drops back at once. They all climb.
        float spikes(float c, float gap, float speed, float seed) { float t = (c - uTime * speed) / gap + seed, i = floor(t), f = t - i, h = hash(i + seed * 7.0); return (0.3 + 0.7 * h) * (0.8 + 0.2 * sin(uTime * 13.0 + h * 40.0)) * pow(f, 1.35) * (1.0 - smoothstep(0.93, 1.0, f)); }
        void main() { float y = vQ.y / uTall, side = sign(vQ.x), x = abs(vQ.x), slope = (path(y + 0.02) - path(y - 0.02)) / 0.04, out1 = (x - path(y)) / sqrt(1.0 + slope * slope), px = fwidth(vQ.y) * 1.2;
          float grow = smoothstep(-1.1, -0.1, y) * (1.0 + 0.5 * uFlare), c = vQ.y - 1.35 * out1, seed = side * 3.7 + 11.0;
          float tip = max(max(0.88 * spikes(c, 0.62, 2.2, seed), 0.6 * spikes(c, 0.37, 2.9, seed + 5.3)), 0.26 * spikes(c, 0.17, 2.5, seed + 9.1)) * (0.25 + 0.75 * grow);
          float inside = tip - out1; if (inside < -px) discard; // meters in from the ragged edge
          // Streaks run up through it, and each ends in a point at its own height, so the top is ragged too.
          float col = (x - path(y)) * 5.0 + 0.6 * sin(y * 2.6 - uTime * 5.0 + side * 2.0) + 0.25 * sin(y * 7.0 - uTime * 11.0), n = floor(col), f = abs(fract(col) - 0.5) * 2.0, h = hash(n + side * 31.0), streak = 1.0 - f, top = 1.45 + 0.75 * h + 0.22 * sin(uTime * (7.0 + 5.0 * h) + h * 50.0) - 0.55 * f * f + 0.25 * uFlare;
          float up = 1.0 - smoothstep(top - 0.9, top, y), foot = smoothstep(-1.12, -0.85, y);
          float deep = 0.36 + 0.24 * hash(n * 1.7 + 3.0) * (0.7 + 0.3 * sin(uTime * 9.0 + n)), fade = 1.0 - smoothstep(0.1, 1.0, max(0.0, -out1) / deep); // how far in it reaches before it's clear air
          vec3 edge = mix(vec3(1.0, 0.27, 0.01), vec3(0.02, 0.20, 1.0), uBlue), hot = mix(vec3(1.0, 0.60, 0.16), vec3(0.62, 0.90, 1.0), uBlue), soft = mix(vec3(1.0, 0.36, 0.04), vec3(0.08, 0.42, 1.0), uBlue); // deeper than the yellow of a full charge
          float core = smoothstep(0.05, 0.13, inside) * (1.0 - smoothstep(0.2, 0.5, inside)); vec3 col3 = mix(mix(edge, soft, smoothstep(0.1, 0.4, inside)), hot, core * (0.75 + 0.25 * streak));
          float a = smoothstep(-px, px, inside) * fade * up * foot * (0.94 + 0.06 * streak) * mix(0.2, 1.0, smoothstep(0.05, 0.2, length(vN))) * vNear * clamp(uK * 1.8, 0.0, 1.0);
          gl_FragColor = vec4(col3, 1.0); #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a); }`.replace('#include', '\n#include') }));
    this.shell.frustumCulled = false; this.shell.visible = false; this.shell.renderOrder = 3; this.shell.matrixAutoUpdate = false; scene.add(this.shell);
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
  set glow(on) { this.shine = on; for (const { m } of this.rims || []) { m.blendDstAlpha = on ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor; m.needsUpdate = true; } this.material.blendDstAlpha = on ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor; this.material.needsUpdate = true; this.shell.material.blendDstAlpha = this.material.blendDstAlpha; this.shell.material.needsUpdate = true; }
  clear() { this.k = 0; this.blue = 0; this.flare = 0; this.owed = 0; this.time = 0; for (const s of this.shed) s.life = 0; this.mesh.visible = this.shell.visible = false; for (const { hull } of this.rims || []) hull.visible = false; }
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
      const big = lerp(1, 1.18, this.blue) * (1 + 0.4 * far) * (1 + 0.22 * this.flare), tall = big * (0.45 + 0.55 * this.k) * clamp(1 - v.y / 60, 0.75, 1.4), wide = big * (1 + 0.1 * this.flare);
      const u = this.shell.material.uniforms, mid = at.clone().addScaledVector(up, low * 0.6); this.shell.matrix.makeBasis(out.clone().multiplyScalar(wide), up.clone().multiplyScalar(big), out.clone().cross(up).normalize()).setPosition(mid); this.shell.matrixWorldNeedsUpdate = true; this.shell.visible = true;
      u.uTime.value += dt * (calm ? 0.35 : 1) * (0.8 + 0.4 * fast); u.uBlue.value = this.blue; u.uK.value = this.k; u.uTall.value = tall / big * 1.05; u.uFlare.value = this.flare;
      const roots = Array.from({ length: 10 }, () => { const s = Math.random() < 0.5 ? -1 : 1, y = Math.random() * 1.7 - 0.1; return mid.clone().addScaledVector(out, s * wide * (1.05 + 0.1 * y + 0.35 * Math.random())).addScaledVector(up, y * tall); }); // where bits of it tear off
      const loose = (from, wild) => this.drop(from, v.clone().multiplyScalar(0.93).addScaledVector(up, 2.2 + 2 * Math.random()).addScaledVector(rand(), 1 + wild), (0.05 + Math.random() * 0.07) * big, 0.3 + Math.random() * 0.3); // slivers and sparks off the tips
      if (roots.length) { for (this.owed += dt * few * this.k * lerp(16, 34, this.blue); this.owed > 1; this.owed--) loose(roots[Math.floor(Math.random() * roots.length)], 0); for (; this.throw > 0; this.throw--) loose(roots[this.throw % roots.length], 5); }
    } else { this.throw = 0; this.shell.visible = false; }
    if (!this.rims && art.body && this.k) this.outline(art);
    for (const { hull, m, wide, out, a } of this.rims || []) { hull.visible = this.k > 0 && art.group.visible; if (hull.visible) { wide.value = out * (1 + 0.6 * this.flare); m.opacity = a * clamp01(this.k * 1.6); m.color.setRGB(lerp(1, 0.35, this.blue), lerp(0.42, 0.78, this.blue), lerp(0.08, 1, this.blue)); } }
    if (was && !this.k) this.out = true; // it has just gone out
    for (const s of this.shed) { if (s.life <= 0) continue; s.t += dt; const u = s.t / s.life; if (u >= 1 || game.over) { s.life = 0; continue; } s.p.addScaledVector(s.v, dt); const grow = Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.75)), rel = p.vel.clone().sub(s.v), way = rel.length() > 0.5 ? rel.multiplyScalar(-1).normalize().add(V(0, 0.3, 0)) : UP.clone(); put(s.p, way.normalize().multiplyScalar(s.size * 3 * grow), s.size * 0.22 * grow, 0.9 * (1 - smooth(clamp01((u - 0.6) / 0.4)) * 0.6), s.blue, s.seed); }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of [this.root, this.way, this.look]) a.needsUpdate = true;
  }
}
