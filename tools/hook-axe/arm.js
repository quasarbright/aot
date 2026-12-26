// Mocks only: swaps her right forearm for the three-blade arm in the running game, and moves the rope to it. Call it before the scene plays.
import { THREE, V, dir } from '/src/math.js';
import { ARMS, socket } from './models.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (x) => x * x * (3 - 2 * x), point = (to, edge) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), to, edge.clone().negate().addScaledVector(to, edge.dot(to)).add(V(0.001, 0.002, 0.003))));
export function install(jotun, kind) {
  const view = jotun.view, art = view.player, cup = socket(), held = ARMS[kind](), fly = ARMS[kind](), cable = view.cables[0], draw = view.render.bind(view), update = art.update.bind(art), idle = { state: 'idle' }, as = new WeakMap(); let u = 0, len = 0, shown = 'idle';
  art.group.add(cup, held); view.scene.add(fly); art.blades[1].children.forEach((c) => { c.material = c.material.clone(); c.material.visible = false; }); art.blades[1].geometry = new THREE.BufferGeometry();
  Object.defineProperty(art.grab, 1, { get: () => null, set() {} }); // no axe to put on her back
  art.update = (p, alpha, dt) => { // the game thinks the hook is on her left wrist, so she's drawn as if it's on the right
    if (!as.has(p)) { const q = Object.create(p); Object.defineProperty(q, 'hooks', { get: () => [idle, p.hooks[0]] }); q.free = (i) => p.free(1 - i); as.set(p, q); }
    update(as.get(p), alpha, dt); { const j = art.joints, way = dir(j.wristR.clone().sub(j.elbowR)), w = (v) => v.applyQuaternion(art.group.quaternion).add(art.group.position); art.tips[1].copy(w(j.wristR.clone().addScaledVector(way, -held.nose))); art.hands[1].copy(w(j.wristR.clone())); } const h = p.hooks[0], s = h.state, to = s === 'flying' || s === 'attached' ? 1 : 0, L = h.target ? h.target.distanceTo(art.hands[1]) : 0;
    // the hook moves in steps of about 4 m, so slow motion needs its own smooth length
    if (to) { if (shown === 'idle') len = 0; len = Math.min(L, len + 250 * dt); shown = s === 'attached' && len >= L ? 'attached' : 'flying'; } else if (shown !== 'idle') { shown = 'returning'; len = Math.min(L, len) - 250 * dt; if (len <= 0) shown = 'idle'; }
    u = clamp(u + (to ? dt / 0.13 : -dt / 0.16), 0, 1);
  };
  view.render = () => {
    const h = jotun.game.player.hooks[0], out = shown !== 'idle', j = art.joints, way = dir(j.wristR.clone().sub(j.elbowR)), b = art.blades[1], q = point(way, V(0, -1, 0).applyQuaternion(b.quaternion)), world = (v) => v.applyQuaternion(art.group.quaternion).add(art.group.position);
    art.loops.forEach((l) => { l.visible = false; }); art.launchers.forEach((l) => { l.visible = false; }); cable.hook.hide(); art.body.bones.handR.matrix.scale(V(0.001, 0.001, 0.001));
    for (const m of [cup, held]) { m.position.copy(j.wristR); m.quaternion.copy(q); } held.visible = !out; fly.visible = cable.m.visible = out; const open = window.openAt ?? ease(u); held.open(window.openAt ?? ease(u)); fly.open(open);
    if (out) {
      const from = world(j.wristR.clone().addScaledVector(way, 0.15)), to = h.target.clone().sub(from), L = to.length(), k = shown === 'attached' ? 1 : clamp(len / L, 0, 1), d = dir(to), end = from.clone().addScaledVector(to, k), size = window.trueSize ? 1 : clamp(end.distanceTo(view.camera.position) * 0.075, 1, 2.3);
      fly.scale.setScalar(size); const aim = shown === 'attached' && h.turn ? V(0, 0, -1).applyQuaternion(h.turn) : d; fly.quaternion.copy(point(aim, V(0, 1, 0).addScaledVector(aim, -aim.y).normalize())); fly.position.copy(end).sub(V(0, 0, fly.nose + (shown === 'attached' ? fly.sink : 0)).multiplyScalar(size).applyQuaternion(fly.quaternion));
      const tail = V(0, 0, fly.ring).multiplyScalar(size).applyQuaternion(fly.quaternion).add(fly.position); if (tail.clone().sub(from).dot(d) < 0.02) { fly.position.addScaledVector(d, 0.02 - tail.clone().sub(from).dot(d)); tail.copy(from).addScaledVector(d, 0.02); }
      const M = tail.distanceTo(from), D = dir(tail.clone().sub(from)), x = D.clone().cross(V(0, 1, 0.001)).normalize(), y = x.clone().cross(D), a = cable.m.geometry.attributes.position, B = cable.m.geometry.userData.base, sag = (shown === 'returning' ? 0.05 : 0.004) * M;
      for (let i = 0; i < a.count; i++) { const t = B[i * 3 + 1], r = 0.02 + 0.0011 * M * t, w = from.clone().lerp(tail, t).addScaledVector(x, B[i * 3] * r).addScaledVector(y, B[i * 3 + 2] * r); w.y -= Math.sin(t * Math.PI) * sag; a.setXYZ(i, w.x, w.y, w.z); } a.needsUpdate = true; window.mockAt = end.clone();
    }
    window.headNow = () => (out ? fly.position.clone().add(V(0, 0, fly.nose * 0.55).multiplyScalar(fly.scale.x).applyQuaternion(fly.quaternion)) : world(j.wristR.clone().addScaledVector(way, 0.25))); window.armNow = () => world(j.wristR.clone()); if (window.aimCamera) window.aimCamera(window.headNow());
    draw();
  };
}
