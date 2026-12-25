// The drawn look: flat steps of light, and a dark outline around bodies.
import { THREE } from '../math.js';
const steps = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 104, 104, 104, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 6, 1);
steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
export const toon = ({ flat = false, ...o } = {}) => { const m = new THREE.MeshToonMaterial({ gradientMap: steps, ...o }); m.flatShading = flat; return m; };
// A slightly fatter copy of the mesh, seen only from behind, gives the outline.
export function ink(width, attribute = 'normal', far = 0, color = 0x1a1210) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (s) => { s.vertexShader = (attribute === 'normal' ? '' : `attribute vec3 ${attribute};\n`) + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(${attribute}) * max(${width.toFixed(4)}, ${(far).toFixed(5)} * -(modelViewMatrix * vec4(position, 1.0)).z);`); };
  m.customProgramCacheKey = () => 'ink' + width + attribute + far;
  return m;
}
// `far` keeps the line at least that wide for each meter of distance.
export function outlined(mesh, width, far = 0) { const o = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, ink(width, 'round', far)) : new THREE.Mesh(mesh.geometry, ink(width)); if (mesh.isSkinnedMesh) { o.bind(mesh.skeleton, mesh.bindMatrix); o.frustumCulled = false; (mesh.parent || mesh).add(o); } else mesh.add(o); return o; }
