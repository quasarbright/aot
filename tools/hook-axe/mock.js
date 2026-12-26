// Puts a mock axe in her left hand in the running game, for pictures. It only changes what's drawn, right before each frame.
import { THREE, V, UP, dir } from '/src/math.js';
import { MAKE, rope } from './models.js';
const FLIP = new THREE.Quaternion().setFromAxisAngle(UP, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const point = (to, edge) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), to, edge.clone().negate().addScaledVector(to, edge.dot(to)).add(V(0.001, 0.002, 0.003))));
export function install(jotun, kind) {
  const view = jotun.view, art = view.player, held = MAKE[kind](), stuck = MAKE[kind](), arm = kind === 'arm', cable = view.cables[0], draw = view.render.bind(view);
  art.group.add(held); view.scene.add(stuck); if (stuck.open) stuck.open(1);
  const tie = new THREE.Mesh(new THREE.BufferGeometry(), rope()); if (!arm) art.group.add(tie); // the slack end of the rope, from the ring to her wrist
  const drop = new THREE.Object3D(); art.blades[0].children.forEach((c) => { c.material.visible = false; }); art.blades[0].geometry = new THREE.BufferGeometry(); window.mock = { held, stuck };
  view.render = () => {
    const p = jotun.game.player, h = p.hooks[0], out = h.state !== 'idle', j = art.joints; art.loops.forEach((l) => { l.visible = false; }); art.stowed.forEach((s) => { s.visible = false; }); cable.hook.hide();
    held.visible = !out; stuck.visible = out; tie.visible = !out; let from = art.reelPoint[0].clone(); const b = art.blades[0], world = (v) => v.applyQuaternion(art.group.quaternion).add(art.group.position);
    if (arm) { // the hook flies, the blade stays on her
      art.launchers[0].visible = false; art.body.bones.handL.matrix.scale(V(0.001, 0.001, 0.001)); const way = dir(j.wristL.clone().sub(j.elbowL)), edge = V(0, -1, 0).applyQuaternion(b.quaternion); stuck.visible = false;
      held.visible = true; held.position.copy(j.wristL).addScaledVector(way, -0.02); held.quaternion.copy(point(way, edge)); held.open(out ? 1 : 0); held.claw.visible = !out; if (out) cable.hook.mesh.visible = true; return draw();
    } else { held.position.copy(b.position); held.quaternion.copy(b.quaternion);
      if (!out) { const a = V(0, 0, 0.175).applyQuaternion(b.quaternion).add(b.position), c = art.reelPoint[0].clone().sub(art.group.position).applyQuaternion(art.group.quaternion.clone().invert()), m = a.clone().lerp(c, 0.5).add(V(0, -0.1, 0.02)); tie.geometry.dispose(); tie.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m, c]), 10, 0.011, 5); } }
    cable.m.visible = out && !p.dead; if (out) { if (stuck.open) stuck.open(h.state === 'attached' ? 1 : 0.5);
      const to = h.target.clone().sub(from), L = to.length(), k = h.state === 'attached' ? 1 : clamp(h.length / L, 0, 1), d = dir(to), end = from.clone().addScaledVector(to, k), n = (h.normal || d.clone().negate()).clone(), size = window.trueSize ? 1 : clamp(end.distanceTo(view.camera.position) * 0.075, 1, 2.3), s = stuck; s.scale.setScalar(size);
      const flat = d.clone().negate().addScaledVector(n, d.dot(n)), side = kind === 'fan' ? V(0, 1, 0).addScaledVector(d, -d.y) : V(0, -1, 0).addScaledVector(d, d.y);
      if (s.how === 'pick' && h.state === 'attached') { // the pick is in the wall and the haft hangs along it, pulled toward her
        const along = dir(flat.multiplyScalar(0.8).add(V(0, -0.75, 0).addScaledVector(n, 0.75 * n.y))), butt = dir(along.clone().addScaledVector(n, 0.42 + 0.25 * Math.max(0, -d.dot(n)))); s.quaternion.copy(point(butt.clone().negate(), n.clone()));
        s.position.copy(end).sub(V(0, s.bite[0] - s.sink, s.bite[1]).multiplyScalar(size).applyQuaternion(s.quaternion));
      } else { const way = (h.state === 'attached' && h.turn ? V(0, 0, -1).applyQuaternion(h.turn) : d.clone()); s.quaternion.copy(point(way, side.lengthSq() > 0.01 ? side.normalize() : V(1, 0, 0))); s.position.copy(end).sub(V(0, 0, (s.how === 'pick' ? -0.95 : s.nose + s.sink)).multiplyScalar(size).applyQuaternion(s.quaternion)); }
      const tail = V(0, 0, s.ring).multiplyScalar(size).applyQuaternion(s.quaternion).add(s.position), D = dir(tail.clone().sub(from)), x = D.clone().cross(V(0, 1, 0.001)).normalize(), y = x.clone().cross(D), M = tail.distanceTo(from), a = cable.m.geometry.attributes.position, u = cable.m.geometry.userData.base, sag = (p.input && p.input.reel ? 0 : 0.012) * M;
      for (let i = 0; i < a.count; i++) { const t = u[i * 3 + 1], r = 0.02 + 0.0011 * M * t, q = from.clone().lerp(tail, t).addScaledVector(x, u[i * 3] * r).addScaledVector(y, u[i * 3 + 2] * r); q.y -= Math.sin(t * Math.PI) * sag; a.setXYZ(i, q.x, q.y, q.z); } a.needsUpdate = true;
      window.mockAt = end.clone(); window.mockN = n;
    }
    draw();
  };
}
