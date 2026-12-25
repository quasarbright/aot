// Helps a hook onto a giant when you aim just beside it. A method of the hero (see player.js).
import { THREE, dir } from './math.js';
import { SNAP } from './config.js';
import { HOOKABLE, nearestToRay } from './world.js';

export const snapping = {
  // A small help with aiming: close to a neck you can see, the hook goes for the neck, and just off a giant's body it goes for the body.
  snapAim(range) {
    const { eye, look } = this.input, deg = THREE.MathUtils.degToRad, straight = this.world.raycast(eye, look, range, HOOKABLE); let best = null;
    const reach = (titan, spot, most, degrees, neck) => { // the hook must really be able to land there
      const to = spot.clone().sub(eye), d = to.length(), along = to.dot(look); if (along < 3 || d > range || straight && !straight.titan && straight.dist < d * 0.6) return null; // aiming at something much closer means that
      const off = to.clone().addScaledVector(look, -along).length(); if (off > Math.min(most, Math.tan(deg(degrees)) * along) * (this.snappedTo === titan && this.snappedNeck === !!neck ? SNAP.keep : 1)) return null; // what it already holds keeps it a little longer
      const hit = this.world.raycast(eye, dir(to), range, HOOKABLE); return hit && hit.titan === titan ? { hit, off } : null;
    };
    const wall = !!straight && !straight.titan, most = wall ? SNAP.wallMost : SNAP.bodyMost, wide = wall ? SNAP.wall : SNAP.body; // a building in reach under the crosshair is probably what you want
    for (const titan of this.world.titans) {
      if (titan.dead || titan.pos.distanceTo(eye) > range + 14) continue;
      const neck = titan.in(eye).z > titan.local.nape.z - 0.55 && reach(titan, titan.point('nape'), SNAP.neckMost, SNAP.neck, true); // never through the throat from the front
      if (neck && (!best || !best.neck || neck.off < best.off)) { best = { ...neck, neck: true }; continue; }
      if (straight && straight.titan || best && best.neck) continue; // already on a giant
      for (const c of titan.capsules()) { // the spot on this bone nearest the line you're aiming along, just inside its surface
        const s = nearestToRay(eye, look, c.a, c.b), out = s.on.clone().sub(s.line), gap = out.length() - c.r; if (gap > most * SNAP.keep) continue;
        const body = reach(titan, s.on.clone().addScaledVector(dir(out), -c.r * 0.9), most + c.r * 0.1, wide + (wall ? 0.25 : 0.5)); if (body && (!best || body.off < best.off)) best = body;
      }
    }
    return best;
  },
};
