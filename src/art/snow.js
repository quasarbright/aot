// Deep snow that you and the giants plow through. A map of the town, seen from above, remembers where it has been
// pressed: red for the ground, green for the roofs. The snow near you is a fine mesh that sinks by that map.
// Far away the map only tints it. Fresh snow slowly fills everything in again.
import { THREE, V, clamp } from '../math.js';
import { SUN } from './look.js';

export const DEEP = 0.46, ROOF_DEEP = 0.56; // how thick it lies, in meters
const HALF = 212, SIZE = 3072, NEAR = 26, CELL = 0.26, HEAL = 0.6; // half the town, pixels across the map, how far the fine mesh reaches, how wide its squares are, seconds per step of filling in
const flatQuad = () => new THREE.PlaneGeometry(2, 2);

const flatSun = V(SUN.x, 0, SUN.z).normalize();
const MAP = `uniform sampler2D uPress; varying vec2 vAt; varying vec3 vLay; // vLay: which way the snow faced before anyone stepped in it, to keep the broken facets soft
vec4 pressed(vec2 p) { return texture2D(uPress, p / ${(HALF * 2).toFixed(1)} + 0.5); }
float sunk(float k) { return smoothstep(0.18, 0.92, k); } float lip(float k) { return smoothstep(0.02, 0.2, k) * (1.0 - smoothstep(0.2, 0.5, k)); }
vec2 hash(vec2 p) { return fract(sin(vec2(dot(p, vec2(12.71, 31.17)), dot(p, vec2(26.95, 18.33)))) * 4375.85); }
float lumps(vec2 p) { return 0.55 + 0.45 * sin(p.x * 2.3 + 1.7 * sin(p.y * 1.1)) * sin(p.y * 2.9 + 1.3 * sin(p.x * 1.7)); } // rims rise and dip
// Which way the snow leans here, so a track reads as a dent from far off and in the shade: over 0 faces the sun.
float lean(vec2 p, vec4 which) { vec2 e = vec2(${flatSun.x.toFixed(3)}, ${flatSun.z.toFixed(3)}) * 0.3; return sunk(dot(pressed(p + e), which)) - sunk(dot(pressed(p - e), which)); }
`;

export class Snow {
  // field: the ground inside the walls. lane: the trodden streets, only used for their color. roofs: the snow on the houses.
  constructor(renderer, scene, { field, lane, bare, roofs }) {
    this.renderer = renderer; this.stamps = []; this.heal = 0; const target = (o) => new THREE.WebGLRenderTarget(o.format ? SIZE : 2048, o.format ? SIZE : 2048, { depthBuffer: false, ...o }); this.map = target({ format: THREE.RGFormat }); this.color = target({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }); this.eye = new THREE.Camera();
    this.uniforms = { uPress: { value: this.map.texture }, uColor: { value: this.color.texture }, uWin: { value: new THREE.Vector3(0, 0, NEAR) } };
    this.paint(field, lane, bare);

    // Ground: a plain sheet with a window cut out around you, and the fine mesh that fills the window.
    const top = `diffuseColor.rgb = texture2D(uColor, vAt / ${(HALF * 2).toFixed(1)} + 0.5).rgb; if (texture2D(uColor, vAt / ${(HALF * 2).toFixed(1)} + 0.5).a < 0.5) discard; float press = pressed(vAt).r; diffuseColor.rgb *= (mix(vec3(1.0), vec3(0.68, 0.77, 0.94), sunk(press)) + 0.06 * lip(press)) * (1.0 - vec3(0.34, 0.28, 0.17) * lean(vAt, vec4(1.0, 0.0, 0.0, 0.0)));`;
    const sheet = this.ground = new THREE.Mesh(field, this.material('sheet', `transformed.y += ${DEEP.toFixed(3)};`, `if (max(abs(vAt.x - uWin.x), abs(vAt.y - uWin.y)) < uWin.z - 0.25) discard; ${top}`));
    const n = Math.round(NEAR * 2 / CELL), g = new THREE.PlaneGeometry(NEAR * 2, NEAR * 2, n, n).rotateX(-Math.PI / 2), patch = this.patch = new THREE.Mesh(g, this.material('patch', `vec2 wander = hash(floor(vAt / ${CELL.toFixed(2)} + 0.5)) - 0.5; transformed.xz += wander * ${(CELL * 0.75).toFixed(3)}; vAt += wander * ${(CELL * 0.75).toFixed(3)}; float k = pressed(vAt).r * (1.0 - smoothstep(uWin.z - 6.0, uWin.z - 0.6, max(abs(vAt.x - uWin.x), abs(vAt.y - uWin.y)))); transformed.y += ${DEEP.toFixed(3)} * (1.0 - 0.9 * sunk(k)) + 0.06 * lip(k) * lumps(vAt);`, top, true));
    patch.frustumCulled = sheet.frustumCulled = false; sheet.receiveShadow = patch.receiveShadow = true; scene.add(sheet, patch);
    const snowy = this.material('roof', `float k = pressed(vAt).g;  transformed += normal * (0.07 * lip(k) * lumps(vAt) - ${(ROOF_DEEP - 0.12).toFixed(3)} * sunk(k)) * loose;`, 'float press = pressed(vAt).g; diffuseColor.rgb *= mix(vec3(1.0), vec3(0.72, 0.8, 0.95), sunk(press)) * (1.0 - vec3(0.32, 0.26, 0.15) * lean(vAt, vec4(0.0, 1.0, 0.0, 0.0)));', true, true);
    this.roofs = roofs.map(({ fine, plain, at }) => { const [f, p] = [fine, plain].map((q) => { const m = new THREE.Mesh(q, snowy); m.receiveShadow = true; m.castShadow = q === plain; scene.add(m); return m; }); return { fine: f, plain: p, at }; });

    // Presses: capsule shapes drawn into the map, keeping the deepest.
    const quad = flatQuad(), G = new THREE.InstancedBufferGeometry(); G.index = quad.index; G.setAttribute('position', quad.attributes.position); this.most = 96;
    this.line = new THREE.InstancedBufferAttribute(new Float32Array(this.most * 4), 4); this.how = new THREE.InstancedBufferAttribute(new Float32Array(this.most * 3), 3); G.setAttribute('line', this.line); G.setAttribute('how', this.how);
    const over = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
    this.press = new THREE.Mesh(G, new THREE.ShaderMaterial({ ...over, blendEquation: THREE.MaxEquation, vertexShader: `attribute vec4 line; attribute vec3 how; varying vec2 vP; varying vec4 vLine; varying vec3 vHow;
      void main() { vec2 d = line.zw - line.xy; float l = length(d); d = l > 0.001 ? d / l : vec2(1.0, 0.0); vec2 p = (line.xy + line.zw) * 0.5 + d * position.x * (l * 0.5 + how.x) + vec2(-d.y, d.x) * position.y * how.x; vP = p; vLine = line; vHow = how; gl_Position = vec4(p / ${HALF.toFixed(1)}, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vP; varying vec4 vLine; varying vec3 vHow; void main() { vec2 d = vLine.zw - vLine.xy, a = vP - vLine.xy; float t = clamp(dot(a, d) / max(dot(d, d), 0.0001), 0.0, 1.0), k = vHow.y * (1.0 - smoothstep(0.3, 1.0, length(a - d * t) / vHow.x)); gl_FragColor = vHow.z > 0.5 ? vec4(0.0, k, 0.0, 0.0) : vec4(k, 0.0, 0.0, 0.0); }`, side: THREE.DoubleSide })); this.press.frustumCulled = false;
    this.fill = new THREE.Mesh(flatQuad(), new THREE.ShaderMaterial({ ...over, blendEquation: THREE.ReverseSubtractEquation, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.0 / 255.0); }' })); this.fill.frustumCulled = false; this.clear();
  }
  material(name, vertex, fragment, flat = false, colored = false) {
    const m = new THREE.MeshLambertMaterial({ flatShading: flat, vertexColors: colored });
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.uniforms); s.vertexShader = MAP + `uniform vec3 uWin; ${colored ? 'attribute float loose;' : ''}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vAt = (modelMatrix * vec4(position, 1.0)).xz; vLay = normalMatrix * normal; ${vertex}`); s.fragmentShader = MAP + 'uniform sampler2D uColor; uniform vec3 uWin;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${flat ? 'normal = normalize(mix(normal, vLay, 0.5));' : ''}`).replace('#include <color_fragment>', `#include <color_fragment>\n ${fragment}`); };
    m.customProgramCacheKey = () => 'snow' + name; return m;
  }
  into(target, mesh) { const r = this.renderer, was = r.getRenderTarget(), auto = r.autoClear; r.autoClear = false; r.setRenderTarget(target); r.render(mesh, this.eye); r.setRenderTarget(was); r.autoClear = auto; }
  // The streets' colors, drawn once from above.
  paint(field, lane, bare) { // bare: where there's no snow at all
    const shader = (body, a = '1.0') => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec3 color; varying vec3 vC; void main() { vC = color; gl_Position = vec4(position.xz / ${HALF.toFixed(1)}, 0.0, 1.0); }`, fragmentShader: `varying vec3 vC; void main() { gl_FragColor = vec4(${body}, ${a}); }` }), c = new THREE.Color(0xe9f0fb);
    for (const m of [new THREE.Mesh(field, shader(`vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`)), new THREE.Mesh(lane, shader('vC')), new THREE.Mesh(bare, shader('vec3(0.8, 0.88, 0.95)', '0.0'))]) { m.frustumCulled = false; this.into(this.color, m); m.material.dispose(); }
  }
  // Something r wide went from a to b. k: how deep, 0 to 1. `roof` when it's up on a house.
  stamp(a, b, r, k = 1, roof = false) { if (this.stamps.length < this.most) this.stamps.push([a.x, a.z, b.x, b.z, r, k, roof ? 1 : 0]); }
  clear() { const r = this.renderer, was = r.getRenderTarget(), c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setRenderTarget(this.map); r.setClearColor(0, 0); r.clear(true, false, false); r.setClearColor(c, a); r.setRenderTarget(was); this.stamps.length = 0; }
  update(dt, at) {
    const step = CELL * 4, x = clamp(Math.round(at.x / step) * step, -HALF, HALF), z = clamp(Math.round(at.z / step) * step, -HALF, HALF); this.patch.position.set(x, 0, z); this.uniforms.uWin.value.set(x, z, NEAR);
    for (const r of this.roofs) { r.fine.visible = Math.hypot(r.at.x - at.x, r.at.z - at.z) < 46; r.plain.visible = !r.fine.visible; } // only the roofs round you are worth the detail
    if ((this.heal += dt) > HEAL) { this.heal %= HEAL; this.into(this.map, this.fill); }
    if (!this.stamps.length) return; this.stamps.forEach((s, i) => { this.line.setXYZW(i, s[0], s[1], s[2], s[3]); this.how.setXYZ(i, s[4], s[5], s[6]); }); this.line.needsUpdate = this.how.needsUpdate = true; this.press.geometry.instanceCount = this.stamps.length; this.into(this.map, this.press); this.stamps.length = 0;
  }
}

// Collects the snow on roofs as sheets, by the block of town they're in: fine ones that feet can sink into, and plain ones for far away.
export class RoofSnow {
  constructor() { this.blocks = new Map(); }
  // A four-cornered sheet: a and b along the bottom, c above b, d above a.
  sheet(a, b, c, d, n, color, k, rows = 0) { // rows: the same for strips side by side, so their edges meet
    const B = 40, x = Math.round((a.x + c.x) / 2 / B), z = Math.round((a.z + c.z) / 2 / B), key = x + ',' + z; if (!this.blocks.has(key)) this.blocks.set(key, { at: V(x * B, 0, z * B), fine: { pos: [], nrm: [], col: [], idx: [], loose: [] }, plain: { pos: [], nrm: [], col: [], idx: [], loose: [] } });
    const add = (o, u, v) => { // loose: 0 along the ridge and the eaves, where the snow stays put
      const from = o.pos.length / 3, w = u + 1;
      for (let j = 0; j <= v; j++) for (let i = 0; i <= u; i++) { const r = i && i < u && j && j < v ? 0.7 : 0, x = (i + (Math.random() - 0.5) * r) / u, y = (j + (Math.random() - 0.5) * r) / v, p = a.clone().lerp(b, x).lerp(d.clone().lerp(c, x), y); o.loose.push(j && j < v ? 1 : 0); o.pos.push(p.x, p.y, p.z); o.nrm.push(n.x, n.y, n.z); o.col.push(color.r * k, color.g * k, color.b * k); }
      for (let j = 0; j < v; j++) for (let i = 0; i < u; i++) { const q = from + j * w + i; o.idx.push(q, q + 1, q + w + 1, q, q + w + 1, q + w); } };
    const o = this.blocks.get(key), cells = (l) => Math.max(1, Math.ceil(l / 0.36)); add(o.fine, cells(a.distanceTo(b)), rows || cells(Math.max(a.distanceTo(d), b.distanceTo(c)))); add(o.plain, 1, 1);
  }
  geometry() { return [...this.blocks.values()].map(({ at, fine, plain }) => { const [f, p] = [fine, plain].map((o) => { const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', o.pos], ['normal', o.nrm], ['color', o.col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('loose', new THREE.Float32BufferAttribute(o.loose, 1)); g.setIndex(o.idx); return g; }); return { at, fine: f, plain: p }; }); }
}
