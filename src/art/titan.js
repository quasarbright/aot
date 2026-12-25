// What a titan looks like. Swap this file to change them; the rules only know the joints.
import { THREE, V, lerp } from '../math.js';
import { PARTS, restPose, solvePose } from '../titan.js';
import { sculpt, Body } from './sculpt.js';
import { toon, outlined } from './toon.js';

const bindPose = () => ({ ...restPose(), pitch: 0, handL: V(-4.9, 8.3, 0), handR: V(4.9, 8.3, 0), footL: V(-1.6, 0, 0), footR: V(1.6, 0, 0), curl: 0 });
let shared = null;
function build() {
  const j = solvePose(bindPose()), limbs = [];
  const add = (bone, a, b, r1, r2 = r1, more = {}) => limbs.push({ bone, a: a.clone(), b: b.clone(), r1, r2, ...more });
  const by = (v, x, y, z) => v.clone().add(V(x, y, z));
  add('pelvis', by(j.pelvis, -0.55, -0.15, 0.05), by(j.pelvis, 0.55, -0.15, 0.05), 0.92, 0.92, { deep: 0.85 });
  add('pelvis', j.pelvis, j.waist, 0.95, 0.88, { deep: 0.85 });
  add('chest', j.waist, by(j.chest, 0, -1.1, 0), 0.95, 1.15, { deep: 0.85 });
  add('chest', by(j.chest, -0.75, -0.95, 0), by(j.chest, 0.75, -0.95, 0), 1.02, 1.02, { deep: 0.95 });
  add('chest', by(j.shoulderL, 0.2, -0.1, 0.05), by(j.shoulderR, -0.2, -0.1, 0.05), 0.55);
  for (const k of [-1, 1]) {
    add('chest', by(j.chest, k * 0.5, -0.85, -0.72), by(j.chest, k * 0.75, -0.8, -0.6), 0.42, 0.36, { blend: 0.3 });
    add('chest', by(j.chest, k * 0.55, -0.9, 0.6), by(j.chest, k * 0.7, -0.5, 0.45), 0.36, 0.34, { blend: 0.35 });
    add('pelvis', by(j.pelvis, k * 0.45, -0.35, 0.42), by(j.pelvis, k * 0.5, -0.2, 0.4), 0.62);
  }
  add('pelvis', by(j.waist, 0, -0.6, -0.35), by(j.waist, 0, -0.1, -0.35), 0.62, 0.6, { wide: 1.2 });
  add('neck', by(j.chest, 0, -0.3, 0.05), by(j.neck, 0, 0.25, 0), 0.6, 0.5);
  add('head', by(j.neck, 0, 0.45, -0.1), by(j.neck, 0, 0.95, -0.12), 0.72, 0.8, { deep: 1.08 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; add('head', by(j.neck, Math.cos(a) * 0.42, 1.28, -0.05 + Math.sin(a) * 0.45), by(j.neck, Math.cos(a) * 0.78, 0.98 - Math.max(0, Math.sin(a)) * 0.35, -0.05 + Math.sin(a) * 0.82), 0.3, 0.16, { blend: 0.14 }); } // hair
  add('head', by(j.neck, 0, 0.05, -0.45), by(j.neck, 0, 0.35, -0.5), 0.5, 0.5, { wide: 1.1 }); // jaw
  add('head', by(j.neck, 0, 0.62, -0.95), by(j.neck, 0, 0.42, -1.08), 0.07, 0.15, { blend: 0.15 }); // nose
  for (const k of [-1, 1]) {
    add('head', by(j.neck, k * 0.14, 0.86, -0.86), by(j.neck, k * 0.5, 0.84, -0.7), 0.13, 0.1, { blend: 0.15 }); // brow
    add('head', by(j.neck, k * 0.76, 0.45, 0.02), by(j.neck, k * 0.82, 0.62, 0.05), 0.12, 0.14, { blend: 0.1 }); // ear
    add('head', by(j.neck, k * 0.3, 0.68, -0.98), by(j.neck, k * 0.32, 0.67, -0.98), 0.17, 0.17, { cut: true }); // eye socket
  }
  for (const s of ['L', 'R']) {
    const mid = (a, b, t) => a.clone().lerp(b, t), k = s === 'L' ? -1 : 1;
    add('upperArm' + s, j['shoulder' + s], mid(j['shoulder' + s], j['elbow' + s], 0.35), 0.58, 0.52); add('upperArm' + s, mid(j['shoulder' + s], j['elbow' + s], 0.3), j['elbow' + s], 0.52, 0.36);
    add('foreArm' + s, j['elbow' + s], mid(j['elbow' + s], j['wrist' + s], 0.35), 0.37, 0.43); add('foreArm' + s, mid(j['elbow' + s], j['wrist' + s], 0.35), j['wrist' + s], 0.43, 0.24);
    const w = j['wrist' + s], f = j['fingers' + s], along = f.clone().sub(w).normalize();
    add('hand' + s, w, w.clone().addScaledVector(along, 0.5), 0.26, 0.4, { deep: 1.15 });
    for (let i = 0; i < 4; i++) add('hand' + s, w.clone().addScaledVector(along, 0.6).add(V(0, 0, -0.36 + i * 0.24)), w.clone().addScaledVector(along, 1.55 - Math.abs(i - 1.3) * 0.12).add(V(-k * 0.12, 0, -0.42 + i * 0.28)), 0.13, 0.1, { blend: 0.08 });
    add('hand' + s, w.clone().addScaledVector(along, 0.25).add(V(0, 0, -0.3)), w.clone().addScaledVector(along, 0.85).add(V(0, 0, -0.78)), 0.15, 0.11, { blend: 0.12 });
    add('thigh' + s, by(j['hip' + s], 0, -0.1, 0.05), mid(j['hip' + s], j['knee' + s], 0.4), 0.88, 0.76); add('thigh' + s, mid(j['hip' + s], j['knee' + s], 0.4), j['knee' + s], 0.76, 0.46);
    add('shin' + s, j['knee' + s], mid(j['knee' + s], j['ankle' + s], 0.3).add(V(0, 0, 0.12)), 0.46, 0.52); add('shin' + s, mid(j['knee' + s], j['ankle' + s], 0.3).add(V(0, 0, 0.12)), j['ankle' + s], 0.5, 0.28);
    add('foot' + s, by(j['heel' + s], 0, 0.05, -0.1), by(j['toe' + s], 0, -0.02, 0.35), 0.32, 0.3, { wide: 1.15 });
  }
  const skin = new THREE.Color(0xc99673), pale = new THREE.Color(0xe0b392), hair = new THREE.Color(0x2e1d15), flush = new THREE.Color(0xb87862);
  const neck = j.neck;
  const paint = (p, bone, n) => {
    const c = skin.clone();
    if (bone === 'head' || bone === 'neck') {
      const y = p.y - neck.y, z = p.z - neck.z, x = Math.abs(p.x);
      if (y > 1.1 - z * 0.25 + 0.05 * Math.sin(p.x * 14) || (z > -0.1 && y > 0.42 + 0.05 * Math.sin(p.x * 11) && x < 0.79)) return hair.clone();
      if (z < -0.5 && y < 0.6) c.lerp(pale, 0.4);
    }
    if (p.distanceTo(j.nape) < 0.7 && n.z > 0) return c.lerp(pale, 0.7); // the bare nape
    if (/hand|foot|knee/.test(bone)) c.lerp(flush, 0.25);
    return c.lerp(pale, Math.max(0, n.y) * 0.25);
  };
  const geometry = sculpt({ limbs, bones: PARTS.map((p) => p[0]), cell: 0.155, blend: 0.45, paint });
  const material = toon({ vertexColors: true });
  return { geometry, material, bind: j };
}

export class TitanArt {
  constructor(scene) {
    shared = shared || build();
    this.material = shared.material.clone();
    this.body = new Body(shared.geometry, this.material, PARTS, shared.bind); this.group = this.body.group; scene.add(this.group); this.scene = scene;
    const n = shared.bind.neck, at = (x, y, z) => n.clone().add(V(x, y, z));
    const white = toon({ color: 0xf4efe2 }), dark = toon({ color: 0x1c1012 });
    for (const k of [-1, 1]) {
      this.body.attach('head', new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), white), at(k * 0.31, 0.68, -0.8));
      this.body.attach('head', new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), dark), at(k * 0.31, 0.68, -0.915));
    }
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), dark); mouth.scale.set(0.42, 0.12, 0.14); this.mouth = this.body.attach('head', mouth, at(0, 0.2, -0.93));
    this.teeth = [1, -1].map((k) => { const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.56, 4, 8).rotateZ(Math.PI / 2), white); t.scale.z = 1.4; return this.body.attach('head', t, at(0, 0.2 + k * 0.05, -1.04)); });
    this.outline = outlined(this.body.mesh, 0.045);
    this.body.group.traverse((o) => { if (o.isMesh && o !== this.body.mesh) o.castShadow = false; });
  }
  update(t, alpha) {
    const j = {}; for (const k in t.local) j[k] = t.prevLocal[k].clone().lerp(t.local[k], alpha);
    this.group.position.lerpVectors(t.prevPos, t.pos, alpha);
    let dy = t.yaw - t.prevYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.group.rotation.y = t.prevYaw + dy * alpha;
    const p = t.pose; this.body.pose(j, { pelvis: p.twist * 0.4, chest: p.twist, neck: p.twist + p.headYaw * 0.4, head: p.twist + p.headYaw });
    const jaw = p.jaw; this.mouth.scale.y = lerp(0.09, 0.32, jaw); this.teeth[0].position.y = this.mouth.position.y + lerp(0.045, 0.23, jaw); this.teeth[1].position.y = this.mouth.position.y - lerp(0.045, 0.23, jaw);
    if (t.dead) { // turns to ash, then sinks away
      const k = Math.min(1, t.deadFor / 5); this.material.color.setScalar(lerp(1, 0.42, k));
      const s = Math.max(0, (t.deadFor - 5.5) / 3.5); this.group.position.y -= s * s * 3.2;
    }
  }
  dispose() { this.scene.remove(this.group); this.material.dispose(); this.body.mesh.skeleton.dispose(); }
}
