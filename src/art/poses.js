// How a hurt giant holds itself: down on one knee, an arm that won't work, hands over its eyes, then
// blind and grabbing at the air. This only moves pose targets. The rules decide when each one happens.
import { V, clamp, clamp01, lerp } from '../math.js';

const SIDES = [['L', -1], ['R', 1]];
const wobble = (t, a, b, c) => (Math.sin(t * a) + Math.sin(t * b + 1.7) + Math.sin(t * c + 4.1)) / 3; // never quite repeats
// A target no further from here than `reach`, so a slow arm stays slow even when it has a long way to go.
export const eased = (from, to, reach) => { const d = to.clone().sub(from), l = d.length(); return l > reach ? from.clone().addScaledVector(d, reach / l) : to; };

// q: this frame's target pose. rate: how fast each part gets there, per 60th of a second.
export function injuryPose(giant, q, rate) {
  if (giant.dead) return;
  const { state, t, local, injured, sway } = giant, k = (s) => (s === 'L' ? -1 : 1);

  if (giant.down) { // the cut leg folds under it, the other foot is planted in front
    const cut = giant.kneeSide === 'R' ? 'R' : 'L', good = cut === 'L' ? 'R' : 'L', x = k(good);
    q['foot' + cut].set(-x * 1.35, 0, 3.1); q['foot' + good].set(x * 1.6, 0, -2.5); q.pelvisX = -x * 0.25; rate.foot = 0.14;
    if (state === 'fall' || state === 'kneel') { // one hand on the good knee, the other holding the hurt leg
      const drop = state === 'fall' ? clamp01(t / 0.75) : 1, jolt = state === 'fall' ? Math.sin(drop * Math.PI) : 0;
      q.pitch = 0.32 + jolt * 0.35; q.roll = -x * (0.1 + jolt * 0.12); q.twist = x * 0.12; q.headPitch += 0.12 * (1 - jolt); q.jaw = Math.max(q.jaw, jolt * 0.7);
      q['hand' + good] = local['knee' + good].clone().add(V(x * 0.05, 0.4, 0.5)); q['hand' + cut] = V(-x * 2.5, 3.2, -0.4); rate.hand[good] = rate.hand[cut] = 0.1;
    }
  }

  if (state === 'clutch') { // bent over with both hands pressed to its eyes, straining but almost still
    const ache = 0.5 + 0.5 * Math.sin(t * 2.6), shake = wobble(t, 31, 43, 37) * 0.035;
    q.pitch = Math.max(q.pitch, 0.34 + ache * 0.08); q.headPitch = 0.42 + ache * 0.1; q.headYaw = shake * 1.5; q.headRoll = 0.1 * Math.sin(t * 1.7) + shake; q.roll = 0.04 * Math.sin(t * 1.3); q.twist = shake;
    q.pelvisY -= 0.35 + ache * 0.15; q.jaw = 0.18 + ache * 0.16; q.curl = 0.25; rate.body = 0.16;
    for (const [s, x] of SIDES) { q['hand' + s] = local.face.clone().add(V(x * (0.62 + shake), -0.38 + shake, -0.2)); rate.hand[s] = 0.3; }
  }

  if (state === 'flail') { // each arm feels about slowly, low and close. The only fast arm is a real swing (sweepHand in giant.js), so you can tell which one to dodge
    const arms = giant.flail || (giant.flail = { L: { until: 0 }, R: { until: 0 }, look: 0, lookUntil: 0 }), r = giant.rand;
    if (sway > arms.lookUntil) { arms.look = (r() - 0.5) * 1.9; arms.lookUntil = sway + 0.35 + r() * 0.8; }
    let lean = 0;
    for (const [s, x] of SIDES) {
      const a = arms[s];
      if (sway > a.until) { a.until = sway + 0.8 + r() * 0.8; a.at = r() < 0.28 && arms[s === 'L' ? 'R' : 'L'].rub !== true ? null : V(x * lerp(0.6, 4.4, r()), lerp(5.5, 14, r()), -lerp(1.4, 4.2, r())); a.rub = !a.at; }
      q['hand' + s] = eased(giant.pose['hand' + s], (a.rub ? local.face.clone().add(V(x * 0.7 + Math.sin(sway * 11) * 0.3, -0.3, -0.3)) : a.at.clone()).add(V(wobble(sway + x, 3, 5, 2) * 0.6, wobble(sway - x, 4, 3, 6) * 0.6, 0)), a.rub ? 1.9 : 1.8); rate.hand[s] = a.rub ? 0.1 : 0.08; if (injured[s] <= 0 && a.at) lean += a.at.x * 0.06; // now and then it wipes at its eyes
    }
    const spin = clamp((giant.spin || 0) * 0.13, -0.3, 0.3); // it leans out as it whirls round, like someone about to fall over
    q.twist = clamp(-lean, -0.6, 0.6) + 0.25 * wobble(sway, 3.1, 4.7, 2.3); q.pitch = Math.max(q.pitch, 0.24 + 0.34 * wobble(sway, 2.7, 4.1, 3.3)); q.roll = 0.32 * wobble(sway, 2.1, 3.7, 5.3) + spin; if (!giant.down) { q.pelvisY -= 0.75 + 0.4 * wobble(sway, 2.3, 3.4, 4.9); q.pelvisX += 0.7 * wobble(sway, 1.9, 3.3, 2.6) - spin * 1.5; for (const [s, x] of SIDES) q['foot' + s].x += x * 0.6; }
    q.headYaw = arms.look; q.headPitch = -0.12 + 0.6 * wobble(sway, 3.9, 2.2, 6.1); q.headRoll = 0.5 * wobble(sway, 2.9, 5.1, 1.9); q.jaw = 0.6 + 0.4 * wobble(sway, 5.3, 8.1, 3.1); q.curl = 0.1 + 0.5 * wobble(sway, 6, 4, 9); rate.body = 0.15;
    if (!(giant.down) && giant.speed < 1) for (const [s, x] of SIDES) { const step = Math.max(0, Math.sin(sway * 4.4 + x * 1.57)); q['foot' + s].y = step * 0.7; q['foot' + s].z += Math.sin(sway * 1.9 + x) * 0.7; q['foot' + s].x += x * 0.35; } // shuffles to keep its balance
  } else if (giant.flail) giant.flail = null;

  for (const [s, x] of SIDES) if (injured[s] > 0) { // a dead weight hanging off the shoulder, half a beat behind the body
    const lag = Math.sin(giant.phase * 6.283 - 1.1) * clamp01(giant.speed / 7), down = giant.down ? 0.55 : 2.0;
    q['hand' + s] = V(x * 2.05 + q.roll * 3, Math.max(1.2, q.pelvisY - down), 0.35 - q.pitch * 2.4 + lag * 0.9); q.roll -= x * 0.07; rate.hand[s] = 0.07;
  }
}
