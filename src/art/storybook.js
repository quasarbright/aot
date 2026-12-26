// A MOCK, not part of the game: another way to light the same town, tried on from outside while the game runs (Look.on, Look.off).
// Warm cream sun, shade that goes to blue and violet instead of gray, slow washes of color over big faces, and soft dark corners where
// things meet. The corners come from two small pictures of the town from above, made once, so they cost a phone almost nothing.
import { THREE, V, clamp01, dir, flat } from '../math.js';
import { SUN, SEE } from './look.js';

const HALF = 212;
export const TONE = { // every color light can be, in one place
  sun: [1.03, 0.92, 0.58], up: [0.25, 0.30, 0.70], side: [0.30, 0.23, 0.62], away: [0.17, 0.15, 0.56], warm: [0.62, 0.34, 0.42], // the sun; shade on top, on the side facing the sun, on the side away from it; and what the sunlit snow throws back up a wall
  lift: [0.050, 0.020, 0.085], deep: [0.40, 0.36, 0.62], fire: [1.5, 0.62, 0.2], haze: 0xbcbdf0, hazeSun: 0xffdcb0,
  skin: [0.24, 0.17, 0.13], blush: [1.12, 0.78, 0.88], low: [1.0, 0.84, 0.92], wash: 1, color: 1.06, rim: [0.74, 0.66, 0.84], glow: 0xffe2a0, cloud: [1, 1, 1], inner: 0, rune: [0.10, 0.46, 0.80], // rune: the cuts in the standing stones, steady and dimmer than a giant's weak spot; the figures' own light in shade; the edge of a shadow; sun low on a wall; how far washes drift warm; how colorful things are; the picture's dark rim; the sky round the sun
  sky: [[-0.1, 0xf7cfa4], [0.02, 0xf9d3a6], [0.1, 0xecc4c0], [0.24, 0xb2b4ee], [0.5, 0x73a0f2], [1, 0x4380e6]],
};
// Mike, on the first clips: good bloom, but too warm for a frozen town. ?light=2 is clear winter daylight (1 is halfway there, not shown). Then: "late in the day a bit
// darker and the giants can glow blue a little maybe? ... Maybe just very faint". ?light=3 is that: low sun (look.js), long blue shadows, still cold. ?inner=0 takes the glow out of the giants.
const COOLER = { 1: { cloud: [0.95, 1.0, 1.1], sun: [1.05, 1.0, 0.86], up: [0.24, 0.34, 0.70], side: [0.25, 0.28, 0.58], away: [0.15, 0.19, 0.51], warm: [0.40, 0.34, 0.44], lift: [0.030, 0.030, 0.080], deep: [0.38, 0.42, 0.62], haze: 0xbdcdf0, skin: [0.20, 0.18, 0.17], blush: [1.0, 0.86, 0.96], low: [0.98, 0.92, 0.98], wash: 0.5, color: 1.0, rim: [0.68, 0.70, 0.86], glow: 0xfff0cf, sky: [[-0.1, 0xf3dcc4], [0.02, 0xf2dec9], [0.1, 0xdcd3da], [0.24, 0xacc2ee], [0.5, 0x6fa6ee], [1, 0x3f82e0]] },
  2: { cloud: [0.86, 1.0, 1.24], sun: [0.98, 1.01, 1.0], up: [0.22, 0.38, 0.68], side: [0.20, 0.31, 0.54], away: [0.12, 0.21, 0.46], warm: [0.22, 0.33, 0.46], lift: [0.014, 0.036, 0.074], deep: [0.36, 0.46, 0.62], fire: [0.42, 0.20, 0.09], haze: 0xc3dcf0, skin: [0.26, 0.205, 0.165], blush: [0.88, 0.94, 1.02], low: [0.94, 0.97, 1.0], wash: 0.15, color: 0.92, rim: [0.64, 0.74, 0.88], glow: 0xffffff, sky: [[-0.1, 0xe2ecf4], [0.02, 0xdfebf5], [0.1, 0xcbdff2], [0.24, 0xa3c8ee], [0.5, 0x6eaae6], [1, 0x3d80cf]] },
  3: { cloud: [0.62, 0.72, 1.0], sun: [0.92, 0.86, 0.84], up: [0.110, 0.205, 0.470], side: [0.115, 0.180, 0.390], away: [0.060, 0.115, 0.310], warm: [0.10, 0.13, 0.26], lift: [0.006, 0.018, 0.052], deep: [0.40, 0.48, 0.66], fire: [1.05, 0.46, 0.16], haze: 0x7f9dcc, skin: [0.19, 0.16, 0.145], blush: [0.96, 0.90, 1.06], low: [0.95, 0.93, 1.0], wash: 0.3, color: 0.95, rim: [0.56, 0.64, 0.84], glow: 0xf2ead8, inner: 0.8, sky: [[-0.1, 0xb9c6de], [0.02, 0xc3cbe0], [0.1, 0x9db3dc], [0.24, 0x7196d2], [0.5, 0x4470b8], [1, 0x24488c]] },
  // Dusk ("Let's also see dusk"): the sun is all but gone, a thin rose band on the hills under a deep blue sky, and the fires and the ice start to carry the light.
  4: { cloud: [0.42, 0.44, 0.78], sun: [0.44, 0.36, 0.46], up: [0.075, 0.135, 0.360], side: [0.075, 0.115, 0.290], away: [0.042, 0.075, 0.225], warm: [0.08, 0.08, 0.19], lift: [0.005, 0.012, 0.044], deep: [0.36, 0.42, 0.64], fire: [1.35, 0.60, 0.20], haze: 0x52649e, skin: [0.30, 0.24, 0.27], blush: [0.98, 0.84, 1.06], low: [0.98, 0.88, 1.0], wash: 0.3, color: 0.96, rim: [0.50, 0.56, 0.80], glow: 0xf0b8a8, inner: 1.15, sky: [[-0.1, 0xb48aa0], [0.02, 0xc093a4], [0.08, 0x8f82b4], [0.2, 0x4f63a8], [0.45, 0x2b4088], [1, 0x162560]] } };
const ASK = new URLSearchParams(typeof location !== 'undefined' ? location.search : ''); Object.assign(TONE, COOLER[ASK.get('light')]); if (ASK.has('inner')) TONE.inner = +ASK.get('inner');
const v3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join()})`;
const U = { uLow: { value: null }, uWide: { value: null }, uFire: { value: null }, uFeet: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -99, 0, 1)) }, uTint: { value: 1 } };

const PARS = `
uniform sampler2D uLow, uWide, uFire; uniform vec4 uFeet[6]; varying vec3 vSpot;
float above(sampler2D t, vec3 p, float bias) { vec2 m = texture2D(t, p.xz / ${(HALF * 2).toFixed(1)} + 0.5).rg * 40.0; float v = max(texture2D(t, p.xz / ${(HALF * 2).toFixed(1)} + 0.5).b * 1600.0 - m.x * m.x, 0.25), d = m.x - p.y - bias; return 0.5 + 0.5 * d / sqrt(v + d * d); }
vec3 storybook(vec3 albedo, vec3 direct, vec3 sunIn, vec3 n) {
  vec3 p = vSpot; float vis = clamp(dot(direct, vec3(1.0)) / max(dot(albedo * sunIn, vec3(1.0)) * 0.3183, 1e-5), 0.0, 1.0);
  float inside = step(max(abs(p.x), abs(p.z)), 208.0);
  #ifdef CORNERS
  float corner = inside * smoothstep(0.16, 0.95, above(uLow, p + n * 1.1 + vec3(0.0, 0.2, 0.0), 0.8)), street = inside * smoothstep(0.12, 1.0, above(uWide, p + n * 3.0, 1.5));
  #else
  float corner = 0.0, street = 0.0;
  #endif
  float foot = 0.0; for (int i = 0; i < 6; i++) { vec3 d = p - uFeet[i].xyz; foot = max(foot, exp(-dot(d.xz, d.xz) / (uFeet[i].w * uFeet[i].w)) * exp(-abs(d.y) * 0.8) * max(n.y, 0.0)); }
  float dark = 1.0 - (1.0 - 0.80 * corner) * (1.0 - 0.50 * street) * (1.0 - 0.5 * foot);
  float toSun = dot(n, ${v3(dir(flat(SUN)).toArray())}), up = max(n.y, 0.0), wall = 1.0 - abs(n.y), high = smoothstep(0.0, 17.0, p.y);
  float wash = sin(p.x * 0.043 + 1.4 * sin(p.z * 0.027)) * sin(p.z * 0.037 + 1.1 * sin(p.x * 0.021));                       // slow drifts of color over the ground and long walls
  vec3 shade = mix(mix(${v3(TONE.away)}, ${v3(TONE.side)}, 0.5 + 0.5 * toSun), ${v3(TONE.up)}, up);
  shade += ${v3(TONE.warm)} * wall * (0.25 + 0.55 * high) * (1.0 - 0.5 * dark);                                              // tall walls warm toward the top
  shade *= mix(vec3(1.0), ${v3(TONE.deep)}, dark) * (1.0 + ${(0.16 * TONE.wash).toFixed(3)} * wash * vec3(1.0, 0.2, -0.6));
  #ifdef USE_SKINNING
  shade = shade * 1.15 + ${v3(TONE.skin)};                                                                            // the hero and the giants keep their own colors in the shade
  #endif
  float day = min(vis * 1.45, 1.0) * (1.0 - 0.35 * dark); vec3 key = ${v3(TONE.sun)} * day * (1.0 + ${(0.1 * TONE.wash).toFixed(3)} * wash * vec3(0.2, 0.5, -1.4)) * mix(${v3(TONE.low)}, vec3(1.0), mix(1.0, high, wall));
  key = mix(key, key * ${v3(TONE.blush)}, 4.0 * vis * (1.0 - vis) * 0.45);                                              // the edge of a shadow blushes
  float lamp = 0.0;
  #ifdef FIRES
  vec4 f = texture2D(uFire, p.xz / ${(HALF * 2).toFixed(1)} + 0.5); lamp = f.r * exp(-pow((p.y - f.g / max(f.r, 1e-3) * 40.0) / 5.0, 2.0)); // light pools round the fires
  #endif
  float full = dot(albedo, vec3(0.3, 0.5, 0.2)); vec3 body = mix(vec3(full), albedo, ${TONE.color.toFixed(3)});
  return body * (shade * (1.0 - 0.92 * day) * (1.0 - vec3(0.0, ${(0.1 * Math.min(1, TONE.fire[0] / 1.5)).toFixed(3)}, ${(0.62 * Math.min(1, TONE.fire[0] / 1.5)).toFixed(3)}) * min(lamp, 1.0)) + key + ${v3(TONE.fire)} * min(lamp, 1.2) * (1.0 - 0.75 * day)) + ${v3(TONE.lift)} * (1.0 - day) * (1.0 - 0.7 * dark) * (1.0 - full);
}
`;

// Puts the light into a material the game already made, and can take it out again.
const was = new Map(); let parts = '', marks = true;
// The picture's alpha says what glows: 0 on lit windows, fires and weak spots, 1 on everything else. So bloom comes only from those, and bright snow never hazes.
// Loose powder: tinted like shaded snow and thinner, because see-through white blends brighter here, and pulled a little further toward the camera so the ground doesn't cut it in a line.
function powder(m) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey; was.set(m, { before, key });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('vec4(1.0, 1.0, 1.0, vA', marks ? 'vec4(0.62, 0.64, 0.95, 0.5 * vA' : 'vec4(0.82, 0.84, 1.0, 0.7 * vA'); s.vertexShader = s.vertexShader.replace('min(look.x, far * 0.5)', 'min(look.x * 2.5 + 0.8, far * 0.5)'); };
  m.customProgramCacheKey = () => 'storybookpowder' + marks; m.needsUpdate = true;
}
const flame = (m) => m.isMeshBasicMaterial && m.vertexColors && !m.transparent && m.side === THREE.FrontSide && m.fog;
function paint(m) {
  if (was.has(m)) return; if (flame(m)) { if (!marks) return; const before = m.onBeforeCompile, key = m.customProgramCacheKey; was.set(m, { before, key }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = 0.0;'); }; m.customProgramCacheKey = () => 'storybookflame'; m.needsUpdate = true; return; } if (m.isShaderMaterial && m.vertexShader.includes('attribute vec2 look')) { powder(m); return; } if (!m.isMeshLambertMaterial) return; const before = m.onBeforeCompile, key = m.customProgramCacheKey; was.set(m, { before, key });
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = 'varying vec3 vSpot;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 w = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n w = instanceMatrix * w;\n#endif\n vSpot = (modelMatrix * w).xyz; }');
    s.fragmentShader = s.fragmentShader.replace('void main() {', parts + PARS + 'void main() {').replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', 'vec3 outgoingLight = storybook(diffuseColor.rgb, reflectedLight.directDiffuse, directionalLights[0].color, inverseTransformDirection(normal, viewMatrix)) + totalEmissiveRadiance;' + (m.vertexColors && !m.userData.weak ? `\n if (vColor.b > 2.0 && vColor.r < 1.0) outgoingLight = ${v3(TONE.rune)};` : '') + (m.userData.weak && TONE.inner ? `\n { float thin = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 1.5); outgoingLight += ${TONE.inner.toFixed(2)} * vec3(0.006, 0.042, 0.090) * (0.6 + 1.3 * thin); }` : ''));
    if (m.vertexColors && marks) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n if (max(vColor.r, max(vColor.g, vColor.b)) > 1.5) gl_FragColor.a = vColor.b > 6.0 ? 0.35 : vColor.b > 2.0 && vColor.r < 1.0 ? 0.45 : 0.0;');
  }; const k = key.call(m); m.customProgramCacheKey = () => 'storybook' + marks + parts + k; m.needsUpdate = true;
}
function unpaint() { for (const [m, { before, key }] of was) { m.onBeforeCompile = before; m.customProgramCacheKey = key; m.needsUpdate = true; } was.clear(); }

// The town from above: how high everything is, blurred twice, plus where the fires are.
function survey(view) {
  const r = view.renderer, target = (n) => new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: n === 1024 }), town = view.scene.children.filter((o) => o.name === 'town' || view.snow.roofs.some((q) => q.plain === o)), hidden = view.scene.children.filter((o) => !town.includes(o) && o.visible);
  const top = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `varying float vY; void main() { vec4 w = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n w = instanceMatrix * w;\n#endif\n w = modelMatrix * w; vY = max(w.y, 0.0); gl_Position = vec4(w.xz / ${HALF.toFixed(1)}, 1.0 - vY / 60.0, 1.0); }`, fragmentShader: 'varying float vY; void main() { float h = vY / 40.0; gl_FragColor = vec4(h, h, h * h, 1.0); }' });
  const raw = target(1024), old = r.getRenderTarget(), shadows = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate, back = view.scene.background, color = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), culled = [];
  hidden.forEach((o) => { o.visible = false; }); view.scene.traverse((o) => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; culled.push(o); } }); r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false; view.scene.overrideMaterial = top; view.scene.background = null; r.setClearColor(0, 0); r.setRenderTarget(raw); r.clear(); r.render(view.scene, view.camera); view.scene.overrideMaterial = null; view.scene.background = back; hidden.forEach((o) => { o.visible = true; }); culled.forEach((o) => { o.frustumCulled = true; });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), eye = new THREE.Camera(), blur = (from, n, sigma) => { let src = from; for (const d of [[1, 0], [0, 1]]) { const out = target(n), px = sigma / (HALF * 2) / 4; quad.material = new THREE.ShaderMaterial({ uniforms: { t: { value: src.texture } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `uniform sampler2D t; varying vec2 u; void main() { vec4 a = vec4(0.0); float w = 0.0; for (int i = -10; i <= 10; i++) { float k = exp(-float(i * i) / 32.0); a += k * texture2D(t, u + vec2(${d}) * float(i) * ${px.toFixed(7)}); w += k; } gl_FragColor = a / w; }` }); r.setRenderTarget(out); r.render(quad, eye); src = out; } return src.texture; };
  U.uLow.value = blur(raw, 1024, 1.5); U.uWide.value = blur(raw, 256, 8);
  // Every fire, lantern and lit window.
  const N = 256, sum = new Float32Array(N * N * 4), spots = new Map(), add = (x, y, z, k, wide) => { const q = [x, y, z].map((c) => Math.round(c / 1.5)).join(); if (!spots.has(q)) spots.set(q, [x, y, z, k, wide]); };
  town[0].traverse((o) => { if (!o.isMesh) return; if (o.isInstancedMesh && o.material.isMeshBasicMaterial) { const m = new THREE.Matrix4(), a = V(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const s = Math.hypot(m.elements[0], m.elements[2]); a.setFromMatrixPosition(m); add(a.x, a.y + 0.5, a.z, 0.55 + 0.2 * s, 4 + 2.2 * s); } } else if (o.geometry.attributes.color && !o.isInstancedMesh) { const c = o.geometry.attributes.color, p = o.geometry.attributes.position, n = o.geometry.attributes.normal; for (let i = 0; i < c.count; i++) if (c.getX(i) > 1.5) add(p.getX(i) + n.getX(i), p.getY(i), p.getZ(i) + n.getZ(i), 0.09, 2.4); } });
  for (const [x, y, z, k, wide] of spots.values()) { const s = N / (HALF * 2), R = Math.ceil(wide * 2 * s), cx = (x + HALF) * s, cz = (z + HALF) * s; for (let j = Math.floor(cz) - R; j <= cz + R; j++) for (let i = Math.floor(cx) - R; i <= cx + R; i++) if (i >= 0 && j >= 0 && i < N && j < N) { const w = k * Math.exp(-((i + 0.5 - cx) ** 2 + (j + 0.5 - cz) ** 2) / (wide * s) ** 2), q = (j * N + i) * 4; sum[q] += w; sum[q + 1] += w * y / 40; } }
  const fire = U.uFire.value = new THREE.DataTexture(Uint16Array.from(sum, (x) => THREE.DataUtils.toHalfFloat(x)), N, N, THREE.RGBAFormat, THREE.HalfFloatType); fire.minFilter = fire.magFilter = THREE.LinearFilter; fire.needsUpdate = true;
  r.setRenderTarget(old); r.setClearColor(color, alpha); r.shadowMap.autoUpdate = shadows; r.shadowMap.needsUpdate = need; raw.dispose(); return spots.size;
}

const STOPS = TONE.sky.map(([y, h]) => [y, new THREE.Color(h)]);
function dome(mesh) { const p = mesh.geometry.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), glow = new THREE.Color(TONE.glow), sun = dir(flat(SUN)); for (let i = 0; i < p.count; i++) { const d = dir(V().fromBufferAttribute(p, i)); let k = 1; while (k < STOPS.length - 1 && d.y > STOPS[k][0]) k++; const [y0, a] = STOPS[k - 1], [y1, b] = STOPS[k]; c.copy(a).lerp(b, clamp01((d.y - y0) / (y1 - y0))); c.lerp(glow, 0.7 * clamp01(d.dot(sun)) ** 3 * clamp01(1 - d.y * 1.5)); col.set([c.r, c.g, c.b], i * 3); } return new THREE.BufferAttribute(col, 3); }

// Glow round the few things that shine, a darker rim to the picture and fine grain. The only part that needs a second pass over the screen.
class Finish {
  constructor(r) { const s = r.getDrawingBufferSize(new THREE.Vector2()), t = (k, o = {}) => new THREE.WebGLRenderTarget(Math.ceil(s.x / k), Math.ceil(s.y / k), { type: THREE.HalfFloatType, depthBuffer: false, ...o }); this.full = t(1, { depthBuffer: true, samples: 4 }); this.a = t(4); this.b = t(4); this.c = t(8); this.d = t(8); this.eye = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    const mat = (body, u) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.keys(u).map((k) => [k, { value: u[k] }])), vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 u; uniform sampler2D t, g, d2; uniform vec2 d; ${body}` });
    this.pick = mat('void main() { vec4 c = texture2D(t, u); gl_FragColor = vec4(min(c.rgb, vec3(1.5)) * clamp(1.0 - c.a, 0.0, 1.0), 1.0); }', { t: this.full.texture, g: null, d: null }); // only what's marked as glowing
    this.blur = mat('void main() { vec3 a = vec3(0.0); float w = 0.0; for (int i = -8; i <= 8; i++) { float k = exp(-float(i * i) / 20.0); a += k * texture2D(t, u + d * float(i)).rgb; w += k; } gl_FragColor = vec4(a / w, 1.0); }', { t: null, g: null, d: new THREE.Vector2() });
    this.last = mat(`void main() { vec3 c = texture2D(t, u).rgb + texture2D(g, u).rgb * 0.75 + texture2D(d2, u).rgb * 0.75; float e = length((u - 0.5) * vec2(1.0, 0.85)); c *= mix(vec3(1.0), ${v3(TONE.rim)}, smoothstep(0.45, 0.95, e)); gl_FragColor = vec4(c, 1.0); gl_FragColor = sRGBTransferOETF(gl_FragColor); gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.008; }`, { t: this.full.texture, g: this.a.texture, d: null, d2: this.c.texture }); }
  pass(r, m, to) { this.quad.material = m; r.setRenderTarget(to); r.render(this.quad, this.eye); }
  draw(r, scene, camera) { r.setRenderTarget(this.full); r.render(scene, camera); this.pass(r, this.pick, this.a); const px = 1 / this.a.width, py = 1 / this.a.height; for (const k of [1]) { this.blur.uniforms.t.value = this.a.texture; this.blur.uniforms.d.value.set(px * k, 0); this.pass(r, this.blur, this.b); this.blur.uniforms.t.value = this.b.texture; this.blur.uniforms.d.value.set(0, py * k); this.pass(r, this.blur, this.a); } for (const [from, to, x, y] of [[this.a, this.d, 1.6 / this.c.width, 0], [this.d, this.c, 0, 1.6 / this.c.height]]) { this.blur.uniforms.t.value = from.texture; this.blur.uniforms.d.value.set(x, y); this.pass(r, this.blur, to); } this.pass(r, this.last, null); }
}

let kept = null, finish = null;
export function on(view, { post = true, corners = true, fires = true } = {}) {
  marks = post; // without bloom nothing reads the marks, and the page would show them as black
  parts = (corners ? '#define CORNERS\n' : '') + (fires ? '#define FIRES\n' : '');
  view.scene.children.find((o) => o.isGroup && o.getObjectByName('pines')).name = 'town'; if (!U.uLow.value) survey(view);
  const all = () => view.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) paint(m); }); all(); // again on every frame, because giants and broken pieces come along later
  const sky = view.scene.children.find((o) => o.renderOrder === -1).children; kept = { fog: view.scene.fog.color.clone(), sky: sky[0].geometry.attributes.color, near: view.scene.fog.near, far: view.scene.fog.far, render: view.render, sky0: sky, cloud: sky[1].material.color.clone() };
  sky[0].geometry.setAttribute('color', view.dome ??= dome(sky[0])); sky[1].material.color.setRGB(...TONE.cloud); view.scene.fog.color.set(TONE.haze); view.scene.background.set(TONE.haze); view.scene.fog.near = 45; view.scene.fog.far = 780;
  feet(view); if (post) { finish ??= new Finish(view.renderer); view.render = () => { all(); feet(view); finish.draw(view.renderer, view.scene, view.camera); }; } else view.render = () => { all(); feet(view); view.renderer.render(view.scene, view.camera); };
}
export function off(view) { if (!kept) return; unpaint(); view.scene.fog.color.copy(kept.fog); view.scene.background.copy(kept.fog); view.scene.fog.near = kept.near; view.scene.fog.far = kept.far; kept.sky0[0].geometry.setAttribute('color', kept.sky); kept.sky0[1].material.color.copy(kept.cloud); delete view.render; kept = null; }
// Soft dark spots where the hero and the nearest giants stand.
function feet(view) { const p = view.player.group.position, all = [[p.x, p.y - 1, p.z, 0.75]]; for (const [t] of view.giants) for (const s of ['L', 'R']) { const h = t.point('heel' + s); all.push([h.x, h.y, h.z, 2.2]); } U.uFeet.value.forEach((f, i) => f.set(...(all[i] || [0, -99, 0, 1]))); }
