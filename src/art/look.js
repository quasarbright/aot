// The look every model shares: flat faces lit softly, cool shadows, and a cool edge of sky light
// that lifts shapes off whatever is behind them. No outlines.
import { THREE, V } from '../math.js';

const HOUR = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('light') : ''; // mock: 3 is late in the day, 4 is dusk, with the sun on the rim of the hills
export const SUN = (HOUR === '3' ? V(-0.78, 0.36, 0.42) : HOUR === '4' ? V(-0.84, 0.25, 0.44) : V(-0.72, 0.62, 0.3)).normalize();
export const LIGHT = { sun: 0xffdcb4, sunPower: 2.7, sky: 0xb9caf2, bounce: 0x8193bd, fill: 1.7, haze: 0xd6dcee };

export function addLights(scene) {
  const fill = new THREE.HemisphereLight(LIGHT.sky, LIGHT.bounce, LIGHT.fill), sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunPower);
  scene.add(fill, sun, sun.target); return { fill, sun };
}

// `rim` is how strongly faces turning away from you catch the sky.
// `loose` faces, such as beams, thin out when they are right in front of the lens (an `aLoose` of 1 on the mesh).
// `near` ones melt away right at the lens, like the giants (set by userData.near).
// `through` ones open up where they would hide you: a cone from the lens to SEE, where you are as the camera sees it. Trees do it
// all over, the town only on faces that don't point up, so the roof or street you stand on stays whole.
export const SEE = { value: new THREE.Vector3() };
const GRAIN = 'fract(sin(dot(floor(gl_FragCoord.xy / 1.5), vec2(12.9, 78.2))) * 43758.5)';
export function poly({ rim = 0.35, flat = true, loose = false, near = false, through = '', ...o } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: flat, ...o }), lens = { value: 1.6 }; m.userData.near = lens;
  m.onBeforeCompile = (s) => { if (through) { s.uniforms.uSee = SEE; s.fragmentShader = 'uniform vec3 uSee;\n' + s.fragmentShader; } if (near) { s.uniforms.uNear = lens; s.fragmentShader = 'uniform float uNear;\n' + s.fragmentShader; } if (loose) { s.vertexShader = 'attribute float aLoose; varying float vLoose;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoose = aLoose;'); s.fragmentShader = 'varying float vLoose;\n' + s.fragmentShader; }
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${loose ? 'if (vLoose > 0.5 && smoothstep(2.6, 5.0, length(vViewPosition)) < fract(sin(dot(floor(gl_FragCoord.xy / 1.5), vec2(12.9, 78.2))) * 43758.5)) discard;' : ''} ${through ? `{ float far = dot(uSee, uSee), along = far > 0.0 ? dot(-vViewPosition, uSee) / far : 2.0; if (along < 0.86${through === 'town' ? ' && dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz) < 0.4' : ''} && length(-vViewPosition - uSee * along) < (0.2 + 1.1 * max(along, 0.0)) * (0.75 + 0.35 * ${GRAIN})) discard; }` : ''} ${near ? 'if (length(vViewPosition) < uNear * (0.8 + 0.4 * fract(sin(dot(floor(gl_FragCoord.xy / 1.5), vec2(12.9, 78.2))) * 43758.5))) discard;' : ''}
    float edge = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.5);
    outgoingLight += edge * ${rim.toFixed(3)} * vec3(0.62, 0.72, 1.0) * (0.25 + diffuseColor.rgb); if (vColor.r > 1.5) outgoingLight = min(vColor.rgb * 0.36, vec3(1.0)); // lamplight
    #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'poly' + rim + loose + near + through; return m;
}

// Cracks spread out from up to five wounds, along jagged lines fixed in the ice. Each is a center (as the
// body stands at rest) and how far it has run.
const CRACKS = `varying vec3 vRest; uniform vec4 uCracks[5]; uniform vec4 uRime;
float zig(float x) { return abs(fract(x) - 0.5) * 2.0 - 0.5; }
float vein(vec3 p, vec3 n, float k) { float d = dot(p, n) * k + 0.34 * zig(dot(p, n.zxy) * 0.62) + 0.13 * zig(dot(p, n.yzx) * 1.9); return abs(fract(d) - 0.5) / k; }
float cracked(vec3 p) { float on = 0.0; for (int i = 0; i < 5; i++) { float r = uCracks[i].w; if (r <= 0.0) continue; if (i == 2 && p.x * uCracks[i].x < 0.0) continue; /* a cut leg never cracks the other one */ float d = distance(p, uCracks[i].xyz) / r; if (d < 1.0) on = max(on, 1.0 - d * d); } if (on <= 0.0) return 0.0;
  float v = min(vein(p, vec3(0.80, 0.52, 0.30), 0.62), min(vein(p, vec3(-0.48, 0.80, 0.36), 0.55), vein(p, vec3(0.22, -0.35, 0.91), 0.7))); return 1.0 - smoothstep(0.035, 0.05, v / (0.3 + on)); }
`;

// Weak spots: thin clear ice with the light close behind it. All of them beat together, slowly, and nothing else
// on a giant shines as bright. A face's blue says which spot it belongs to (8 and up), its green how strong it is.
export const SPOTS = ['neckSpot', 'eyes', 'calfL', 'calfR', 'handL', 'handR'];
export const spotColor = (name, strength = 1) => new THREE.Color(0, strength, 8 + SPOTS.indexOf(name));
export const BEAT = { every: 1.15, low: [0.05, 0.6, 0.86], high: [0.6, 0.97, 1] }; // seconds a beat, and the two colors it goes between
const beat = { value: 0.5 };
export const beatNow = () => beat.value;
export function setBeat(time, calm) { const s = 0.5 - 0.5 * Math.cos(time / BEAT.every * 2 * Math.PI); beat.value = calm ? 0.6 : s * s * (3 - 2 * s); }

// The soft light round each weak spot, so you can find them from across the street. It only shows from the side the spot is on.
export class Halos {
  constructor() {
    const n = SPOTS.length, g = this.geometry = new THREE.BufferGeometry(); for (const k of ['position', 'side']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('how', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uBeat: beat, uTall: { value: 720 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 side; attribute vec2 how; uniform float uBeat; uniform float uTall; varying float vA; void main() { vec4 p = viewMatrix * vec4(position, 1.0); float facing = dot(side, side) < 0.01 ? 1.0 : smoothstep(0.05, 0.55, dot(normalize(side), normalize(cameraPosition - position))); float far = length(p.xyz); if (dot(side, side) < 0.01) p.xyz *= 1.0 - min(1.5 / far, 0.4); /* in front of the limb it goes round */ vA = how.y * facing * (0.3 + 0.7 * uBeat) * smoothstep(2.0, 9.0, far); gl_Position = projectionMatrix * p; gl_PointSize = vA > 0.004 ? min(400.0, max(how.x * projectionMatrix[1][1] * uTall / far, 7.0)) : 0.0; }`,
      fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = max(0.0, 1.0 - d); gl_FragColor = vec4(vec3(0.16, 0.8, 1.0) * a * a * vA, 1.0); }` })); this.points.frustumCulled = false;
  }
  // r: how wide, in meters. on: 0 to 1. out: which way the spot faces, or none if it shows from everywhere.
  set(name, at, out, r, on) { const i = SPOTS.indexOf(name), g = this.geometry.attributes; g.position.setXYZ(i, at.x, at.y, at.z); g.side.setXYZ(i, out ? out.x : 0, out ? out.y : 0, out ? out.z : 0); g.how.setXY(i, r, on); for (const k in g) g[k].needsUpdate = true; }
  tall(px) { this.points.material.uniforms.uTall.value = px; }
  dispose() { this.geometry.dispose(); this.points.material.dispose(); }
}

// Ice: light comes through from behind, and any face colored brighter than white shines on its own.
export function ice() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), glow = { value: 1 }, frost = { value: 0 }, near = { value: 1.6 }, cracks = { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 0, 0)) }, rime = { value: new THREE.Vector4(0, 0, 0, 0) }; const weak = { value: SPOTS.map(() => 1) }, melt = { value: new THREE.Vector4() }; m.userData = { melt, glow, frost, cracks, rime, near, weak };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uGlow: glow, uFrost: frost, uNear: near, uCracks: cracks, uRime: rime, uWeak: weak, uMelt: melt, uBeat: beat, uSun: { value: SUN } }); s.vertexShader = 'varying vec3 vRest;\nuniform vec4 uMelt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position;').replace('#include <project_vertex>', `#include <project_vertex>
    if (uMelt.w > 0.0) { // melting: where it stands, and how far along it is. The ice runs down in tongues, and spreads where it meets the puddle.
      vec4 at = modelMatrix * vec4(transformed, 1.0); vec3 off = at.xyz - uMelt.xyz; float up = max(off.y, 0.0), run = sin(off.x * 1.7 + off.y * 0.25) * sin(off.z * 1.6 - off.y * 0.2 + 1.0), skirt = exp(-up * 0.9) * uMelt.w * (1.0 - smoothstep(3.0, 5.0, length(off.xz))); // not the head that rolled off
      at.y -= uMelt.w * (0.35 + 0.75 * run * run) * min(up * 0.45, 1.1); at.xz = uMelt.xz + off.xz * (1.0 + 0.55 * skirt);
      mvPosition = viewMatrix * at; gl_Position = projectionMatrix * mvPosition; }`); s.fragmentShader = CRACKS + 'uniform float uWeak[6]; uniform float uBeat; uniform float uGlow; uniform float uFrost; uniform float uNear; uniform vec3 uSun;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
    if (length(vViewPosition) < uNear * (0.8 + 0.4 * fract(sin(dot(floor(gl_FragCoord.xy / 1.5), vec2(12.9, 78.2))) * 43758.5))) discard; // melts away right at the lens
    vec3 toEye = normalize(vViewPosition), sunV = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
    float edge = pow(1.0 - clamp(dot(toEye, normal), 0.0, 1.0), 2.0), through = pow(clamp(dot(-toEye, sunV), 0.0, 1.0), 2.0);
    float glint = pow(clamp(dot(reflect(-sunV, normal), toEye), 0.0, 1.0), 24.0);
    if (vColor.b > 6.0) { float on = 0.0; for (int i = 0; i < 6; i++) if (abs(vColor.b - 8.0 - float(i)) < 0.5) on = uWeak[i]; outgoingLight = mix(vec3(0.012, 0.028, 0.07), mix(vec3(${BEAT.low.map((v) => v.toFixed(3)).join()}), vec3(${BEAT.high.map((v) => v.toFixed(3)).join()}), uBeat) * mix(1.0, vColor.g, 0.7), on * min(uGlow, 1.0)); }
    else if (max(vColor.r, max(vColor.g, vColor.b)) > 1.5) outgoingLight = mix(vec3(0.16, 0.28, 0.42), min(vColor.rgb * 0.3, vec3(1.0)) * vec3(0.5, 0.52, 0.62), min(uGlow, 1.0)); // the light in the other gaps stays low
    else { outgoingLight += diffuseColor.rgb * (edge * 0.55 + through * 0.9) * vec3(0.7, 1.0, 1.1) + glint * 0.35; outgoingLight = mix(outgoingLight, vec3(0.80, 0.86, 0.93) * (0.55 + 0.45 * dot(outgoingLight, vec3(0.33))), uFrost); }
    if (uRime.w > 0.0) { float q = distance(vRest, uRime.xyz) + 0.9 * zig(dot(vRest, vec3(0.7, 0.4, 0.5))) + 0.5 * zig(dot(vRest, vec3(-0.9, 1.3, 0.6))); outgoingLight = mix(outgoingLight, outgoingLight * 0.72 + vec3(0.13, 0.22, 0.36), 0.8 * (1.0 - smoothstep(uRime.w - 0.5, uRime.w, q))); }
    float split = cracked(vRest), lit = min(uGlow, 1.0), flare = max(uGlow - 1.0, 0.0); outgoingLight *= mix(vec3(0.5, 0.56, 0.68), vec3(1.0), lit); outgoingLight = mix(outgoingLight, mix(vec3(0.24, 0.4, 0.6), vec3(0.62, 0.98, 1.0), lit) + flare * vec3(0.16, 0.02, 0.02), split);
    #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'ice'; return m;
}
