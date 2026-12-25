// Makes one smooth, bendable body out of rounded limbs: the limbs melt into each other, a mesh is
// wrapped around them, and every point of it follows the nearest bones.
import { THREE, V } from '../math.js';

const smin = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; };
// Distance to a limb that goes from radius r1 at a to r2 at b, optionally squashed along z.
function limb(p, s) {
  const bx = s.b.x - s.a.x, by = s.b.y - s.a.y, bz = s.b.z - s.a.z, px = p[0] - s.a.x, py = p[1] - s.a.y, pz = p[2] - s.a.z;
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1)));
  const dx = (px - bx * t) / (s.wide || 1), dy = py - by * t, dz = (pz - bz * t) / (s.deep || 1);
  return (Math.hypot(dx, dy, dz) - (s.r1 + (s.r2 - s.r1) * t)) * Math.min(1, s.wide || 1, s.deep || 1);
}

// limbs: [{ bone, a, b, r1, r2, wide, deep, cut }], paint(p, bone) -> THREE.Color
export function sculpt({ limbs, bones, cell, blend, paint, soft = 0.35 }) {
  const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9);
  for (const l of limbs) if (!l.cut) for (const p of [l.a, l.b]) { const r = Math.max(l.r1, l.r2) * Math.max(1, l.wide || 1, l.deep || 1) + cell * 2; lo.min(V(p.x - r, p.y - r, p.z - r)); hi.max(V(p.x + r, p.y + r, p.z + r)); }
  const n = [0, 1, 2].map((i) => Math.ceil((hi.getComponent(i) - lo.getComponent(i)) / cell) + 1), [nx, ny, nz] = n;
  const field = (p) => {
    let d = 1e9;
    for (const l of limbs) if (!l.cut) d = d > 1e8 ? limb(p, l) : smin(d, limb(p, l), l.blend || blend);
    for (const l of limbs) if (l.cut) d = Math.max(d, -limb(p, l));
    return d;
  };
  const val = new Float32Array(nx * ny * nz), id = (x, y, z) => x + nx * (y + ny * z);
  const at = (x, y, z) => [lo.x + x * cell, lo.y + y * cell, lo.z + z * cell];
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) val[id(x, y, z)] = field(at(x, y, z));
  // Surface nets: one point per cell the surface crosses, joined across each crossed edge.
  const vert = new Int32Array(nx * ny * nz).fill(-1), pos = [], index = [];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const v = (i) => val[id(x + (i & 1), y + (i >> 1 & 1), z + (i >> 2 & 1))];
    for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) {
      const p = v(i), q = v(i | b); if ((p < 0) === (q < 0)) continue;
      const t = p / (p - q); sx += (i & 1) + (b === 1 ? t : 0); sy += (i >> 1 & 1) + (b === 2 ? t : 0); sz += (i >> 2 & 1) + (b === 4 ? t : 0); c++;
    }
    if (c) { vert[id(x, y, z)] = pos.length / 3; pos.push(...at(x + sx / c, y + sy / c, z + sz / c)); }
  }
  const quad = (a, b, c, d, flip) => { if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const a = val[id(x, y, z)] < 0;
    if (a !== val[id(x + 1, y, z)] < 0) quad(vert[id(x, y - 1, z - 1)], vert[id(x, y, z - 1)], vert[id(x, y, z)], vert[id(x, y - 1, z)], !a);
    if (a !== val[id(x, y + 1, z)] < 0) quad(vert[id(x - 1, y, z - 1)], vert[id(x - 1, y, z)], vert[id(x, y, z)], vert[id(x, y, z - 1)], !a);
    if (a !== val[id(x, y, z + 1)] < 0) quad(vert[id(x - 1, y - 1, z)], vert[id(x, y - 1, z)], vert[id(x, y, z)], vert[id(x - 1, y, z)], !a);
  }
  const count = pos.length / 3, nrm = new Float32Array(count * 3), col = new Float32Array(count * 3), si = new Uint16Array(count * 4), sw = new Float32Array(count * 4);
  const boneIndex = new Map(bones.map((b, i) => [b, i])), e = cell * 0.5;
  for (let i = 0; i < count; i++) {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const g = V(field([p[0] + e, p[1], p[2]]) - field([p[0] - e, p[1], p[2]]), field([p[0], p[1] + e, p[2]]) - field([p[0], p[1] - e, p[2]]), field([p[0], p[1], p[2] + e]) - field([p[0], p[1], p[2] - e])).normalize();
    nrm.set([g.x, g.y, g.z], i * 3);
    const near = new Map();
    for (const l of limbs) if (!l.cut) { const d = limb(p, l), k = boneIndex.get(l.bone); if (!near.has(k) || d < near.get(k)) near.set(k, d); }
    const best = [...near].sort((a, b) => a[1] - b[1]).slice(0, 4), min = best[0][1];
    const w = best.map(([, d]) => Math.exp(-(d - min) / (soft * blend))), sum = w.reduce((a, b) => a + b);
    best.forEach(([k], j) => { si[i * 4 + j] = k; sw[i * 4 + j] = w[j] / sum; });
    const c = paint(V(...p), bones[best[0][0]], g); col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); geo.setIndex(index);
  return geo;
}

// A posable copy of a sculpted body. `frames` gives each bone's matrix from the joints.
export class Body {
  constructor(geometry, material, parts, bindJoints) {
    this.parts = parts; this.bind = bindJoints; this.group = new THREE.Group();
    this.bones = {}; const bones = parts.map(([name]) => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; this.group.add(b); this.bones[name] = b; return b; });
    this.rest = parts.map(([, a, b]) => bindJoints[b].clone().sub(bindJoints[a]).normalize());
    const inverses = parts.map(([, a]) => new THREE.Matrix4().makeTranslation(bindJoints[a]).invert());
    this.mesh = new THREE.SkinnedMesh(geometry, material); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4()); this.group.add(this.mesh);
  }
  // turns: how far each of the torso and head bones is twisted about the vertical
  pose(joints, turns = {}) {
    const q = new THREE.Quaternion(), y = new THREE.Quaternion(), up = V(0, 1, 0), one = V(1, 1, 1);
    this.parts.forEach(([name, a, b], i) => {
      const d = joints[b].clone().sub(joints[a]).normalize(), t = turns[name] || 0;
      y.setFromAxisAngle(up, t); d.applyQuaternion(y.clone().invert());
      q.setFromUnitVectors(this.rest[i], d); q.premultiply(y);
      this.bones[name].matrix.compose(joints[a], q, one);
    });
  }
  // Hang something on a bone, placed in bind-pose coordinates.
  attach(name, object, at) { const a = this.parts.find(([n]) => n === name)[1]; object.position.copy(at).sub(this.bind[a]); this.bones[name].add(object); return object; }
}
