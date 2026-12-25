// Draws a game: town, titans, player, cables, gas, blade trails and dust.
import { THREE, V, clamp01, lerp, rng } from './math.js';
import { closestOnSegment } from './world.js';
import { buildTown } from './art/town.js';
import { TitanArt } from './art/titan.js';
import { PlayerArt } from './art/player.js';

const SKY = 0xa9cbd9, SUN = V(-0.55, 0.95, 0.42).normalize();

// Shades each face by how far up it points, so a puff reads as a solid little shape.
function facets(g) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3), p = g.attributes.position;
  for (let i = 0; i < n; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; for (let k = 0; k < 3; k++) c.set([0.9 + y * 0.12, 0.92 + y * 0.1, 0.95 + y * 0.06], (i + k) * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}

// Low poly puffs: steam, gas, dust and blood all come from one pool.
class Puffs {
  constructor(scene, n = 420) {
    this.n = n; this.i = 0; this.list = Array.from({ length: n }, () => ({ life: 0 }));
    this.mesh = new THREE.InstancedMesh(facets(new THREE.IcosahedronGeometry(1, 0)), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), n);
    this.fade = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); this.mesh.geometry.setAttribute('fade', this.fade);
    this.mesh.material.onBeforeCompile = (s) => { s.vertexShader = 'attribute float fade; varying float vFade;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFade = fade;'); s.fragmentShader = 'varying float vFade;\n' + s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a *= vFade;'); };
    this.mesh.frustumCulled = false; this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); scene.add(this.mesh); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.c = new THREE.Color();
  }
  add(p, v, { size = 0.3, grow = 1, life = 0.6, color = 0xffffff, alpha = 0.8, drop = 0, drag = 2, puff = false }) { const o = this.list[this.i = (this.i + 1) % this.n]; Object.assign(o, { p: p.clone(), v: v.clone(), size, grow, life, max: life, color, alpha, drop, drag, puff, spin: Math.random() * 6 }); }
  update(dt, eye) {
    this.list.forEach((o, i) => {
      if (o.life > 0) { o.life -= dt; o.v.multiplyScalar(Math.exp(-o.drag * dt)); o.v.y -= o.drop * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < 0.05) { o.p.y = 0.05; o.v.set(0, 0, 0); } }
      const t = o.life > 0 ? 1 - o.life / o.max : 1, near = o.life > 0 ? clamp01((o.p.distanceTo(eye) - 1.5) / 6) : 1, s = o.life > 0 ? near * (o.puff ? (o.size + o.grow * Math.min(1, t * 4)) * (1 - t) ** 0.7 : o.size + o.grow * t) : 0;
      this.q.setFromAxisAngle(V(0.6, 0.8, 0), (o.spin || 0) + t); this.m.compose(o.p || V(), this.q, V(s, s, s)); this.mesh.setMatrixAt(i, this.m); this.fade.array[i] = o.life > 0 ? (o.puff ? o.alpha : o.alpha * (1 - t)) : 0; if (o.color !== undefined) this.mesh.setColorAt(i, this.c.set(o.color));
    });
    this.mesh.instanceMatrix.needsUpdate = this.fade.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
  clear() { this.list.forEach((o) => { o.life = 0; }); }
}

// A flat band left behind a moving edge.
class Ribbon {
  constructor(scene, n, color, life) {
    this.n = n; this.life = life; this.points = []; this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); this.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 8), 4));
    const idx = []; for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); this.geo.setIndex(idx); this.color = new THREE.Color(color);
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false })); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  update(dt, a, b) {
    for (const p of this.points) p.age += dt; this.points = this.points.filter((p) => p.age < this.life);
    if (a) { this.points.unshift({ a: a.clone(), b: b.clone(), age: 0 }); this.points.length = Math.min(this.points.length, this.n); }
    const P = this.geo.attributes.position, C = this.geo.attributes.color, last = this.points[this.points.length - 1];
    for (let i = 0; i < this.n; i++) { const p = this.points[i] || last, al = this.points[i] ? (1 - p.age / this.life) * 0.7 : 0; for (const [k, v] of [[0, p && p.a], [1, p && p.b]]) { P.setXYZ(i * 2 + k, v ? v.x : 0, v ? v.y : 0, v ? v.z : 0); C.setXYZW(i * 2 + k, this.color.r, this.color.g, this.color.b, al * (k ? 1 : 0.15)); } }
    P.needsUpdate = C.needsUpdate = true; this.mesh.visible = this.points.length > 1;
  }
}

export class View {
  constructor(canvas, city, { quality = 1 } = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; this.quality = quality;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, 0.2, 1100); this.scene.fog = new THREE.Fog(SKY, 150, 760); this.scene.background = new THREE.Color(SKY);
    this.scene.add(new THREE.HemisphereLight(0xd6e6f3, 0xa29584, 2.0));
    this.sun = new THREE.DirectionalLight(0xffedcf, 2.3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.12;
    const c = this.sun.shadow.camera; c.left = c.bottom = -75; c.right = c.top = 75; c.near = 1; c.far = 330; this.scene.add(this.sun, this.sun.target);
    this.scene.add(sky(), buildTown(city)); this.player = new PlayerArt(this.scene); this.titans = new Map(); this.puffs = new Puffs(this.scene); this.trails = [0, 1].map(() => new Ribbon(this.scene, 26, 0xeaf6ff, 0.1));
    this.cables = [0, 1].map(() => { const g = new THREE.CylinderGeometry(1, 1, 1, 5, 14, true).translate(0, 0.5, 0); g.userData = { base: g.attributes.position.array.slice() }; const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x111214 })); m.frustumCulled = false; const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x55595c })); this.scene.add(m, tip); return { m, tip, slack: 0 }; });
    this.gasLeft = 0;
  }
  resize(w, h, ratio) { this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  reset() { this.puffs.clear(); this.trails.forEach((t) => { t.points = []; }); for (const a of this.titans.values()) a.dispose(); this.titans.clear(); }

  // What just happened, as things to see.
  react(e, game) {
    const rand = () => V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), p = game.player;
    const spray = (at, along, n, k = 1) => { for (let i = 0; i < n; i++) this.puffs.add(at.clone().addScaledVector(rand(), 0.8 * k), along.clone().multiplyScalar(4 + Math.random() * 12).addScaledVector(rand(), 10 * k).add(V(0, 4, 0)), { size: 0.09 + Math.random() * 0.2 * k, grow: -0.08, life: 0.5 + Math.random() * 0.7, color: i % 3 ? 0x9d1a14 : 0xc22a1c, alpha: 1.6, drop: 13, drag: 0.6 }); };
    const dust = (at, n, r) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.puffs.add(at.clone().add(V(Math.cos(a) * r * 0.4, 0.2, Math.sin(a) * r * 0.4)), V(Math.cos(a) * r * 2, 0.6 + Math.random(), Math.sin(a) * r * 2), { size: 0.2, grow: 0.35 * r, life: 0.5 + Math.random() * 0.5, color: 0xc9c0ae, alpha: 0.5 }); } };
    if (e.type === 'kill') spray(e.point, e.dir, 46, 1.4); else if (e.type === 'knee' || e.type === 'evade' || e.type === 'escape') spray(e.point, e.dir, 22);
    else if (e.type === 'dead') spray(e.point, V(0, 1, 0), 24, 0.7);
    else if (e.type === 'step') { const t = e.titan; if (e.heavy) dust(t.pos.clone().add(t.forward.multiplyScalar(t.dead ? 7 : 3)), 18, 2.4); else dust(t.pos, 4, 1); } else if (e.type === 'land' && e.fall > 6) dust(p.pos.clone().add(V(0, -1, 0)), 9, 0.9);
    else if (e.type === 'attach' && !e.titan) for (let i = 0; i < 6; i++) this.puffs.add(e.point, e.normal.clone().multiplyScalar(2 + Math.random() * 3).addScaledVector(rand(), 3), { size: 0.05 + Math.random() * 0.06, grow: 0.12, life: 0.35, color: 0xd8d2c4, alpha: 0.9, drop: 8 });
    else if (e.type === 'burst') for (let i = 0; i < 12; i++) this.puffs.add(this.player.gasPoint || p.pos, p.vel.clone().multiplyScalar(0.2).addScaledVector(rand(), 6), { size: 0.08, grow: 0.32, life: 0.45, color: 0xffffff, alpha: 0.92, puff: true });
  }

  update(game, chase, alpha, dt) {
    const p = game.player, dead = !!game.over;
    this.player.setVisible(!dead); this.player.update(p, alpha, dt);
    for (const t of game.titans) { let a = this.titans.get(t); if (!a) this.titans.set(t, a = new TitanArt(this.scene, t.id)); a.update(t, alpha); if (t.dead && t.deadFor > 0.8 && Math.random() < dt * 26) { const c = t.capsules()[Math.floor(Math.random() * t.capsules().length)]; this.puffs.add(c.a.clone().lerp(c.b, Math.random()), V(0, 3 + Math.random() * 2, 0), { size: 0.4, grow: 2.2, life: 1.8, color: 0xf2f2ee, alpha: 0.35, drag: 0.3 }); }
      for (const s of ['L', 'R']) if (t.injured[s] > 0 && Math.random() < dt * 9) this.puffs.add(t.hand(s), V(0, 2.5, 0), { size: 0.15, grow: 0.8, life: 1, color: 0xf2f2ee, alpha: 0.4, drag: 0.3 }); if (t.injured.knee > 0 && !t.dead && Math.random() < dt * 12) this.puffs.add(t.point('knee' + t.kneeSide), V(0, 2.5, 0), { size: 0.2, grow: 1, life: 1, color: 0xf2f2ee, alpha: 0.4, drag: 0.3 }); }
    for (const [t, a] of this.titans) if (!game.titans.includes(t)) { a.dispose(); this.titans.delete(t); }
    if (!dead && (p.gas || p.burst)) { this.gasLeft += dt * (p.burst ? 80 : 32); while (this.gasLeft > 1) { this.gasLeft--; const k = Math.random(); this.puffs.add(this.player.gasPoint.clone().addScaledVector(p.vel, -dt * k), p.vel.clone().multiplyScalar(0.25).addScaledVector(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), 1.4), { size: 0.04, grow: p.burst ? 0.28 : 0.16, life: p.burst ? 0.75 : 0.5, color: 0xffffff, alpha: 0.92, puff: true }); } }
    this.trails.forEach((t, i) => { const on = !dead && (p.attacking || p.evade); t.update(dt, on ? this.player.hands[i].clone().lerp(this.player.tips[i], 0.6) : null, this.player.tips[i]); });
    this.cables.forEach((c, i) => this.cable(c, p.hooks[i], this.player.reelPoint[i], p, dead));
    chase.apply(this.camera);
    // Don't draw a titan while the camera is passing through it.
    for (const [t, a] of this.titans) a.group.visible = !!t.holding || !t.capsules().some((c) => closestOnSegment(this.camera.position, c.a, c.b).distanceTo(this.camera.position) < c.r + 0.55);
    this.puffs.update(dt, this.camera.position);
    const f = this.camera.position, snap = 150 / 2048 * 8, x = Math.round((f.x + chase.look.x * 32) / snap) * snap, z = Math.round((f.z + chase.look.z * 32) / snap) * snap;
    this.sun.target.position.set(x, 0, z); this.sun.position.set(x, 0, z).addScaledVector(SUN, 170);
  }
  render() { this.renderer.render(this.scene, this.camera); }
  // A dark cord with a slight sag that goes straight under load.
  cable({ m, tip }, h, from, p, dead) {
    const on = !dead && h.state !== 'idle'; m.visible = tip.visible = on; if (!on) return;
    const to = h.target.clone().sub(from), L = to.length() || 1, k = h.state === 'attached' ? 1 : clamp01(h.length / L), end = from.clone().addScaledVector(to, k), sag = (h.state === 'returning' ? 0.09 : p.input && p.input.reel ? 0 : 0.012) * L * k, a = m.geometry.attributes.position, b = m.geometry.userData.base;
    const d = to.clone().normalize(), x = d.clone().cross(V(0, 1, 0.001)).normalize(), y = x.clone().cross(d);
    for (let i = 0; i < a.count; i++) { const t = b[i * 3 + 1], r = 0.02 + 0.0011 * L * k * t, q = from.clone().lerp(end, t).addScaledVector(x, b[i * 3] * r).addScaledVector(y, b[i * 3 + 2] * r); q.y -= Math.sin(t * Math.PI) * sag; a.setXYZ(i, q.x, q.y, q.z); }
    a.needsUpdate = true; tip.position.copy(end); tip.lookAt(end.clone().sub(d)); 
  }
}

// A pale sky with a few flat, low clouds.
function sky() {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(900, 24, 12), col = new Float32Array(geo.attributes.position.count * 3), hi = new THREE.Color(0x5f9fc4), lo = new THREE.Color(0xc4dde4), c = new THREE.Color();
  for (let i = 0; i < geo.attributes.position.count; i++) { c.copy(lo).lerp(hi, clamp01(geo.attributes.position.getY(i) / 650)); col.set([c.r, c.g, c.b], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
  const r = rng(5), puff = new THREE.IcosahedronGeometry(1, 1), mat = new THREE.MeshBasicMaterial({ color: 0xeaf4f7, fog: false });
  for (let i = 0; i < 22; i++) { const a = r() * 6.28, d = 520 + r() * 220, y = 130 + r() * 190, s = 0.7 + r(); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(puff, mat); m.position.set(Math.cos(a + k * 0.055 * s) * d, y + (r() - 0.5) * 10, Math.sin(a + k * 0.055 * s) * d); m.scale.set(lerp(34, 16, Math.abs(k - 1.5) / 1.5) * s, 8 * s, 22 * s); m.rotation.y = -a; g.add(m); } }
  g.renderOrder = -1; return g;
}
