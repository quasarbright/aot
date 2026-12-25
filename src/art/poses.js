// Poses for hurt titans. Only pose targets change here: the rules and timers live in titan.js.
import { V, lerp } from '../math.js';
export function injuryPose(titan, q, handRate, setRate) {
  if (titan.dead) return;
  if (titan.state === 'clutch') { // hands over the eyes, straining a little
    const e = titan.local.eyes, s = Math.sin(titan.t * 23) * 0.05; q.pitch += 0.32; q.headPitch = 0.3 + s; q.headRoll = s; q.curl = 0.7; q.jaw = 0.45; setRate(0.16);
    for (const [k, x] of [['L', -1], ['R', 1]]) if (titan.injured[k] <= 0) { q['hand' + k] = e.clone().add(V(x * 0.75, -0.5 + s, -0.35)); handRate[k] = 0.24; }
  }
  if (titan.state === 'flail') { // arms groping out in front, head thrown about
    const t = titan.t; q.headYaw = Math.sin(t * 2.3) * 0.7; q.headRoll = Math.sin(t * 3.1) * 0.22; q.jaw = 0.3 + 0.3 * Math.sin(t * 4); q.curl = 0.1;
    for (const [k, x] of [['L', -1], ['R', 1]]) if (titan.injured[k] <= 0) { q['hand' + k] = V(x * (1.8 + Math.sin(t * 2.7 + x) * 1.6), lerp(q.pelvisY, q.pelvisY + 3.6, 0.5 + 0.5 * Math.sin(t * 1.9 + x * 2)), -4.2 + Math.sin(t * 3.3 + x) * 0.8); handRate[k] = 0.16; }
  }
}
