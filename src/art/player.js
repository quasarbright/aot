// The player's figure: joints for each thing you can be doing, and the look on top of them.
import { THREE, V, clamp, clamp01, lerp, dir } from '../math.js';
import { reach } from '../titan.js';
import { SLASH } from '../config.js';
import { sculpt, Body } from './sculpt.js';
import { toon, outlined, ink } from './toon.js';

const B = { thigh: 0.42, shin: 0.42, upperArm: 0.29, foreArm: 0.27, spine: 0.5, neck: 0.12, head: 0.2, hip: 0.1, shoulder: 0.19 };
export const PLAYER_PARTS = [['pelvis', 'pelvis', 'waist'], ['chest', 'waist', 'chest'], ['head', 'neck', 'headTop'],
  ...['L', 'R'].flatMap((s) => [['upperArm' + s, 'shoulder' + s, 'elbow' + s], ['foreArm' + s, 'elbow' + s, 'wrist' + s], ['thigh' + s, 'hip' + s, 'knee' + s], ['shin' + s, 'knee' + s, 'ankle' + s], ['foot' + s, 'ankle' + s, 'toe' + s]])];
const spin = (v, x, y = 0, z = 0) => v.clone().applyEuler(new THREE.Euler(x, y, z, 'YXZ'));
const rest = () => ({ y: 0, pitch: 0.05, twist: 0, roll: 0, head: 0, handL: V(-0.3, -0.18, -0.02), handR: V(0.3, -0.18, -0.02), footL: V(-0.12, -1, 0), footR: V(0.12, -1, 0), toe: 0, blade: 0, bladeL: V(-0.25, -0.35, 0.9), bladeR: V(0.25, -0.35, 0.9) });

function joints(p) {
  const j = {}; j.pelvis = V(0, -0.14 + p.y, 0);
  const torso = (v) => spin(v, -p.pitch, p.twist, p.roll).add(j.pelvis);
  j.waist = torso(V(0, 0.18, 0)); j.chest = torso(V(0, B.spine, 0)); j.neck = torso(V(0, B.spine + 0.05, 0));
  j.headTop = spin(V(0, B.neck + B.head, -0.02), -p.pitch * 0.35 - p.head, p.twist * 0.3).add(j.neck);
  for (const [s, k] of [['L', -1], ['R', 1]]) {
    j['shoulder' + s] = torso(V(k * B.shoulder, B.spine - 0.04, 0));
    const arm = reach(j['shoulder' + s], p['hand' + s], B.upperArm, B.foreArm, V(k * 0.6, -0.6, 0.7)); j['elbow' + s] = arm.mid; j['wrist' + s] = arm.end;
    j['hip' + s] = spin(V(k * B.hip, -0.04, 0), 0, p.twist * 0.3).add(j.pelvis);
    const leg = reach(j['hip' + s], p['foot' + s].clone().add(V(0, 0.08, 0)), B.thigh, B.shin, V(k * 0.15, 0, -1)); j['knee' + s] = leg.mid; j['ankle' + s] = leg.end;
    j['toe' + s] = leg.end.clone().add(V(k * 0.03, -0.05 - p.toe * 0.12, -0.17 + p.toe * 0.1));
  }
  return j;
}

let shared = null;
function build() {
  const j = joints({ ...rest(), pitch: 0, handL: V(-0.62, 0.02, 0), handR: V(0.62, 0.02, 0), footL: V(-0.17, -1, 0), footR: V(0.17, -1, 0) }), limbs = [];
  const add = (bone, a, b, r1, r2 = r1, more = {}) => limbs.push({ bone, a: a.clone(), b: b.clone(), r1, r2, ...more }), by = (v, x, y, z) => v.clone().add(V(x, y, z));
  add('pelvis', by(j.pelvis, -0.05, 0, 0), by(j.pelvis, 0.05, 0, 0), 0.12); add('pelvis', j.pelvis, j.waist, 0.125, 0.11, { deep: 0.85 });
  add('chest', j.waist, by(j.chest, 0, -0.14, 0), 0.115, 0.14, { deep: 0.85 }); add('chest', by(j.shoulderL, 0.06, -0.04, 0), by(j.shoulderR, -0.06, -0.04, 0), 0.085);
  add('chest', by(j.pelvis, 0, -0.06, 0.02), by(j.waist, 0, 0, 0.01), 0.16, 0.125); // jacket hem
  add('head', by(j.neck, 0, -0.02, 0), by(j.neck, 0, 0.08, 0), 0.05); add('head', by(j.neck, 0, 0.15, -0.01), by(j.neck, 0, 0.21, 0.005), 0.1, 0.118);
  for (const s of ['L', 'R']) {
    add('upperArm' + s, j['shoulder' + s], j['elbow' + s], 0.068, 0.05); add('foreArm' + s, j['elbow' + s], j['wrist' + s], 0.052, 0.036); add('foreArm' + s, j['wrist' + s], j['wrist' + s].clone().lerp(j['elbow' + s], -0.25), 0.046);
    add('thigh' + s, j['hip' + s], j['knee' + s], 0.092, 0.06); add('shin' + s, j['knee' + s], j['ankle' + s], 0.064, 0.048); add('foot' + s, by(j['ankle' + s], 0, -0.04, 0.02), j['toe' + s], 0.046, 0.04);
  }
  // Spiky short hair.
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, s = Math.sin(a), c = Math.cos(a); add('head', by(j.neck, c * 0.05, 0.27, 0.01 + s * 0.05), by(j.neck, c * 0.125, 0.2 - Math.max(0, s) * 0.09 + (i % 2) * 0.03, 0.01 + s * 0.13), 0.05, 0.022, { blend: 0.02 }); }
  add('chest', by(j.neck, -0.05, -0.005, 0.04), by(j.neck, 0.05, -0.005, 0.04), 0.05, 0.05, { blend: 0.03 }); // collar
  const jacket = new THREE.Color(0x8a4a1e), shirt = new THREE.Color(0xd9cfb4), skin = new THREE.Color(0xd9a583), hair = new THREE.Color(0x15110f), pants = new THREE.Color(0xe9e6de), strap = new THREE.Color(0x3b2119), boot = new THREE.Color(0x4a2015), skirt = new THREE.Color(0x3a1f1c);
  const paint = (p, bone) => {
    const y = p.y - j.neck.y;
    if (bone === 'head') return (y > 0.2 - Math.min(0, p.z) * -0.12 && y > 0.17) || (p.z > -0.01 && y > 0.085) ? hair : skin;
    if (bone.startsWith('foreArm')) return Math.abs(p.x) > Math.abs(j.wristR.x) - 0.015 ? skin : jacket;
    if (bone.startsWith('thigh')) { const d = j.hipL.y - p.y; return d < 0.13 ? skirt : Math.abs(d - 0.2) < 0.018 || Math.abs(d - 0.32) < 0.018 || Math.abs(Math.abs(p.x) - 0.2) < 0.012 ? strap : pants; }
    if (bone.startsWith('shin')) return p.y < j.kneeL.y - 0.04 ? boot : pants; if (bone.startsWith('foot')) return boot;
    if (bone === 'pelvis' && p.y < j.waist.y - 0.13) return Math.abs(p.y - j.waist.y + 0.15) < 0.02 ? strap : skirt;
    if (p.z < -0.05 && Math.abs(p.x) < 0.045) return shirt;
    return bone === 'pelvis' ? (p.y < j.waist.y - 0.06 ? shirt : jacket) : jacket;
  };
  return { geometry: sculpt({ limbs, bones: PLAYER_PARTS.map((p) => p[0]), cell: 0.022, blend: 0.05, paint }), bind: j };
}

export class PlayerArt {
  constructor(scene) {
    shared = shared || build(); this.scene = scene; this.pose = rest(); this.phase = 0; this.cutSide = 1;
    this.body = new Body(shared.geometry, toon({ vertexColors: true }), PLAYER_PARTS, shared.bind); this.group = this.body.group; scene.add(this.group);
    outlined(this.body.mesh, 0.009);
    const steel = toon({ color: 0xdfe6ea, emissive: 0x5a6a74, emissiveIntensity: 0.35 }), metal = toon({ color: 0xa9b0ad }), pale = toon({ color: 0xe4e8e6 }), dark = toon({ color: 0x3d3b3a }), line = ink(0.008);
    const make = (geo, mat, out = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; if (out) m.add(new THREE.Mesh(geo, line)); return m; };
    // Straight blades with a slanted tip and scored segments.
    const shape = new THREE.Shape(); shape.moveTo(0, -0.026); shape.lineTo(0.86, -0.026); shape.lineTo(0.93, 0.026); shape.lineTo(0, 0.026); shape.closePath();
    const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-0.004, 0, -0.09);
    this.blades = ['L', 'R'].map(() => {
      const g = new THREE.Group(); g.add(make(blade, steel), make(new THREE.BoxGeometry(0.03, 0.045, 0.2), dark), make(new THREE.BoxGeometry(0.035, 0.1, 0.03).translate(0, -0.02, -0.1), metal));
      for (let i = 1; i < 6; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.0095, 0.052, 0.004), dark); m.position.z = -0.09 - i * 0.145; m.rotation.x = 0.5; g.add(m); }
      this.group.add(g); return g;
    });
    // Blade boxes at the hips with a gas cylinder on each, and the cable winch at the back of the belt.
    const c = shared.bind;
    this.boxes = [-1, 1].map((k) => {
      const g = new THREE.Group(); g.add(make(new THREE.BoxGeometry(0.095, 0.17, 0.62).translate(0, -0.03, 0.2), metal), make(new THREE.CylinderGeometry(0.052, 0.052, 0.6, 14).rotateX(Math.PI / 2).translate(0, 0.105, 0.2), pale));
      for (const z of [0.02, 0.36]) g.add(make(new THREE.BoxGeometry(0.112, 0.26, 0.05).translate(0, 0.02, z), dark, false));
      return this.body.attach('pelvis', g, c.pelvis.clone().add(V(k * 0.235, -0.02, 0.02)));
    });
    this.body.attach('pelvis', make(new THREE.CylinderGeometry(0.062, 0.062, 0.13, 16).rotateZ(Math.PI / 2), pale), c.pelvis.clone().add(V(0, 0.09, 0.18)));
    for (const k of [-1, 1]) this.body.attach('pelvis', make(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14).rotateX(Math.PI / 2), metal), c.pelvis.clone().add(V(k * 0.12, 0.09, 0.16)));
    // A plain crest on the back: a pale shield with two crossed swords.
    const crest = new THREE.Shape(); crest.moveTo(-0.072, 0.075); crest.lineTo(0.072, 0.075); crest.lineTo(0.072, -0.02); crest.quadraticCurveTo(0.06, -0.07, 0, -0.1); crest.quadraticCurveTo(-0.06, -0.07, -0.072, -0.02);
    const badge = new THREE.Group(); badge.add(new THREE.Mesh(new THREE.ShapeGeometry(crest), toon({ color: 0xd5dadb })));
    for (const k of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.15, 0.003), dark); m.rotation.z = k * 0.65; m.position.z = 0.003; badge.add(m); }
    this.body.attach('chest', badge, c.chest.clone().add(V(0, -0.15, 0.137))); badge.rotation.x = -0.04;
    this.tips = [V(), V()]; this.hands = [V(), V()];
  }

  update(p, alpha, dt) {
    const pos = p.prevPos.clone().lerp(p.pos, alpha), rot = p.prevRot.clone().slerp(p.rot, alpha);
    this.group.position.copy(pos); this.group.quaternion.copy(rot);
    const q = rest(), t = p.time, run = clamp01(p.runSpeed / 10), hooked = p.hooked; let rate = 14, fast = 14;
    const cycle = (k, amp, lift) => { const a = this.phase + (k > 0 ? Math.PI : 0); return V(k * 0.1, -1 + Math.max(0, Math.cos(a)) * lift, -Math.sin(a) * amp); };
    if (p.grabbed) { q.footL.set(-0.1, -0.9, 0.12 * Math.sin(t * 14)); q.footR.set(0.1, -0.9, -0.12 * Math.sin(t * 14)); q.handL.set(-0.5, 0.35, 0.05); q.handR.set(0.5, 0.35, 0.05); q.head = 0.3 * Math.sin(t * 9); } else if (p.wall === 1) {
      this.phase += dt * 16; q.footL = cycle(-1, 0.4, 0.4); q.footR = cycle(1, 0.4, 0.4); q.pitch = 0.35; q.handL.set(-0.35, 0.05, 0.25 * Math.sin(this.phase)); q.handR.set(0.35, 0.05, -0.25 * Math.sin(this.phase));
    } else if (p.perched || p.wall > 1) { q.footL.set(-0.14, -0.62, -0.32); q.footR.set(0.14, -0.72, -0.34); q.pitch = 0.1; q.handL.set(-0.3, 0.1, -0.25); q.handR.set(0.3, 0.1, -0.25); } else if (p.grounded) {
      if (p.sliding) { q.y = -0.28; q.pitch = 0.35; q.footL.set(-0.2, -1, -0.42); q.footR.set(0.18, -1, 0.35); q.handL.set(-0.5, -0.1, 0.15); q.handR.set(0.35, -0.7, 0.1); } else if (p.landing) { const k = p.landing.kind === 'soft' ? 0.25 : 0.42; q.y = -k; q.pitch = 0.5; q.footL.set(-0.18, -1, -0.15); q.footR.set(0.18, -1, 0.18); q.handR.set(0.2, -0.75, -0.3); } else {
        this.phase += dt * lerp(0, 15.5, run); q.footL = cycle(-1, 0.42 * run, 0.38 * run); q.footR = cycle(1, 0.42 * run, 0.38 * run); q.y = run ? Math.abs(Math.sin(this.phase)) * 0.05 * run - 0.04 * run : Math.sin(t * 2) * 0.006;
        q.pitch = 0.05 + 0.24 * run; q.twist = Math.sin(this.phase) * 0.18 * run; q.handL.lerp(V(-0.32, -0.02, 0.1 + 0.25 * Math.sin(this.phase)), run); q.handR.lerp(V(0.32, -0.02, 0.1 - 0.25 * Math.sin(this.phase)), run);
        if (p.jump && !p.jump.fired) { q.y = -0.22; q.pitch = 0.4; }
      }
    } else {
      const up = clamp(p.vel.y / 20, -1, 1), s = clamp01(p.speed / 30);
      q.pitch = lerp(0.25, 0.75, s); q.footL.set(-0.13, -0.86 + 0.12 * up, 0.28 + 0.25 * s); q.footR.set(0.12, -0.62, 0.05 + 0.2 * s); q.toe = 0.8;
      q.handL.set(-0.46, 0.12, 0.12); q.handR.set(0.46, 0.12, 0.12); if (hooked) { q.pitch = 0.45; q.handL.set(-0.36, 0.02, -0.1); q.handR.set(0.36, 0.02, -0.1); }
      if (p.gas) { q.footL.z += 0.12; q.footR.z += 0.12; }
      if (p.burst) { q.pitch += 0.15; q.handL.set(-0.4, -0.1, 0.4); q.handR.set(0.4, -0.1, 0.4); }
    }
    if (p.primed) { // both swords drawn back over the shoulders, chest open: easy to read from behind
      q.twist = 0; q.pitch = -0.02; q.handL.set(-0.36, 0.62, 0.16); q.handR.set(0.36, 0.62, 0.16); q.bladeL.set(-0.75, 0.62, 0.45); q.bladeR.set(0.75, 0.62, 0.45); q.head = 0; fast = 26;
    }
    if (p.attacking) {
      const k = clamp01(p.slash / 0.16), e = 1 - (1 - k) ** 3, f = p.slash > SLASH.releaseTime * 0.75 ? 0.6 : 1; fast = 60; rate = 30;
      const a = lerp(1.9, -2.2, e); q.pitch = lerp(0, 0.85, e); q.y = -0.05;
      q.handL.set(-0.36 + e * 0.5, lerp(0.6, -0.12, e), -0.42 * Math.sin(e * Math.PI) - 0.12 * f); q.handR.set(0.36 - e * 0.5, lerp(0.6, -0.12, e), -0.42 * Math.sin(e * Math.PI) - 0.12 * f);
      q.bladeL.set(-Math.sin(a) * 0.9, Math.cos(a) * 0.3 + 0.35 * (1 - e) - 0.3 * e, -Math.cos(a * 0.8)); q.bladeR.set(Math.sin(a) * 0.9, q.bladeL.y, -Math.cos(a * 0.8));
    }
    if (p.evade) { q.pitch = 0.4; q.twist = p.evade.t * 6.28; }
    const o = this.pose, k = (r) => 1 - Math.exp(-r * dt);
    for (const n of ['y', 'pitch', 'twist', 'roll', 'head', 'toe']) o[n] = lerp(o[n], q[n], k(rate));
    if (p.evade) o.twist = q.twist;
    for (const n of ['footL', 'footR']) o[n].lerp(q[n], k(p.grounded || p.wall === 1 ? 40 : 10)); for (const n of ['handL', 'handR', 'bladeL', 'bladeR']) o[n].lerp(q[n], k(fast));
    const j = joints(o); this.body.pose(j, { pelvis: o.twist * 0.4, chest: o.twist, head: o.twist * 0.3 });
    this.blades.forEach((g, i) => {
      const s = i ? 'R' : 'L', w = j['wrist' + s], d = dir(o['blade' + s]); g.position.copy(w).addScaledVector(dir(w.clone().sub(j['elbow' + s])), 0.05);
      g.quaternion.setFromUnitVectors(V(0, 0, -1), d); this.tips[i].copy(g.position).addScaledVector(d, 1.05).applyQuaternion(rot).add(pos); this.hands[i].copy(g.position).addScaledVector(d, 0.35).applyQuaternion(rot).add(pos);
    });
    this.world = (v) => v.clone().applyQuaternion(rot).add(pos);
    this.reelPoint = [-1, 1].map((s) => this.world(j.pelvis.clone().add(V(s * 0.21, 0.08, 0.02)))); this.gasPoint = this.world(j.pelvis.clone().add(V(0, 0.09, 0.3)));
    const tilt = p.grounded ? -0.75 : -0.35 - 0.3 * clamp01(p.speed / 30); for (const b of this.boxes) b.rotation.x = lerp(b.rotation.x, -tilt, k(8));
  }
  setVisible(v) { this.group.visible = v; }
}
