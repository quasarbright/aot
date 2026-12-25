// The drawn look: flat steps of light, and a dark outline around bodies.
import { THREE } from '../math.js';
const steps = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 185, 185, 185, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 4, 1);
steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
export const toon = (o = {}) => new THREE.MeshToonMaterial({ gradientMap: steps, ...o });
// A slightly fatter copy of the mesh, seen only from behind, gives the outline.
export function ink(width, color = 0x120d0c) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${width.toFixed(4)};`); };
  m.customProgramCacheKey = () => 'ink' + width;
  return m;
}
export function outlined(mesh, width) { const o = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, ink(width)) : new THREE.Mesh(mesh.geometry, ink(width)); if (mesh.isSkinnedMesh) { o.bind(mesh.skeleton, mesh.bindMatrix); o.frustumCulled = false; (mesh.parent || mesh).add(o); } else mesh.add(o); return o; }
