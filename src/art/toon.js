// The drawn look: flat steps of light, and a dark outline around bodies.
import { THREE } from '../math.js';
const steps = new THREE.DataTexture(new Uint8Array([95, 95, 100, 255, 122, 122, 126, 255, 158, 158, 160, 255, 200, 200, 200, 255, 236, 236, 236, 255, 255, 255, 255, 255]), 6, 1);
steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
export const toon = ({ flat = false, ...o } = {}) => { const m = new THREE.MeshToonMaterial({ gradientMap: steps, ...o }); m.flatShading = flat; return m; };
// A slightly fatter copy of the mesh, seen only from behind, gives the outline.
export function ink(width, attribute = 'normal', color = 0x1a1210) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (s) => { s.vertexShader = (attribute === 'normal' ? '' : `attribute vec3 ${attribute};\n`) + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(${attribute}) * ${width.toFixed(4)};`); };
  m.customProgramCacheKey = () => 'ink' + width + attribute;
  return m;
}
export function outlined(mesh, width) { const o = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, ink(width, 'round')) : new THREE.Mesh(mesh.geometry, ink(width)); if (mesh.isSkinnedMesh) { o.bind(mesh.skeleton, mesh.bindMatrix); o.frustumCulled = false; (mesh.parent || mesh).add(o); } else mesh.add(o); return o; }
