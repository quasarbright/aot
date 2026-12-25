// The look every model shares: flat faces lit softly, cool shadows, and a cool edge of sky light
// that lifts shapes off whatever is behind them. No outlines.
import { THREE, V } from '../math.js';

export const SUN = V(-0.72, 0.62, 0.3).normalize();
export const LIGHT = { sun: 0xffd9a8, sunPower: 3.1, sky: 0xbdbdee, bounce: 0x7a5468, fill: 1.75, haze: 0xe9c7ad };

export function addLights(scene) {
  const fill = new THREE.HemisphereLight(LIGHT.sky, LIGHT.bounce, LIGHT.fill), sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunPower);
  scene.add(fill, sun, sun.target); return { fill, sun };
}

// `rim` is how strongly faces turning away from you catch the sky.
export function poly({ rim = 0.35, flat = true, ...o } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: flat, ...o });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
    float edge = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.5);
    outgoingLight += edge * ${rim.toFixed(3)} * vec3(0.62, 0.72, 1.0) * (0.25 + diffuseColor.rgb);
    #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'poly' + rim; return m;
}
