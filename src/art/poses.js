// How a hurt titan holds itself: down on one knee, an arm that won't work, hands over its eyes, then
// blind and grabbing at the air. This only moves pose targets. The rules decide when each one happens.
import { V, clamp, clamp01, lerp } from '../math.js';

const SIDES = [['L', -1], ['R', 1]];
const wobble = (t, a, b, c) => (Math.sin(t * a) + Math.sin(t * b + 1.7) + Math.sin(t * c + 4.1)) / 3; // never quite repeats

// q: this frame's target pose. rate: how fast each part gets there, per 60th of a second.
export function injuryPose(titan, q, rate) {
  const { state, t, local, injured, sway } = titan, k = (s) => (s === 'L' ? -1 : 1);

  if (injured.knee > 0 && !titan.dead) { // the cut leg folds under it, the other foot is planted in front
    const cut = titan.kneeSide === 'R' ? 'R' : 'L', good = cut === 'L' ? 'R' : 'L', x = k(good);
    q.pelvisY = 4.75; q['foot' + cut].set(-x * 1.35, 0, 3.1); q['foot' + good].set(x * 1.6, 0, -2.5); q.pelvisX = -x * 0.25; rate.body = 0.1; rate.foot = 0.14;
    if (state === 'fall' || state === 'kneel') { // one hand on the good knee, the other holding the hurt leg
      const drop = state === 'fall' ? clamp01(t / 0.75) : 1, jolt = state === 'fall' ? Math.sin(drop * Math.PI) : 0;
      q.pitch = 0.32 + jolt * 0.35; q.roll = -x * (0.1 + jolt * 0.12); q.twist = x * 0.12; q.headPitch += 0.12 * (1 - jolt); q.jaw = Math.max(q.jaw, jolt * 0.7);
      q['hand' + good] = local['knee' + good].clone().add(V(x * 0.1, 0.75, 0.5)); q['hand' + cut] = V(-x * 2.5, 3.2, -0.4); rate.hand[good] = rate.hand[cut] = 0.1;
    }
  }

  if (state === 'clutch') { // bent over with both hands pressed to its eyes, straining but almost still
    const ache = 0.5 + 0.5 * Math.sin(t * 2.6), shake = wobble(t, 31, 43, 37) * 0.035;
    q.pitch = Math.max(q.pitch, 0.34 + ache * 0.08); q.headPitch = 0.42 + ache * 0.1; q.headYaw = shake * 1.5; q.headRoll = 0.1 * Math.sin(t * 1.7) + shake; q.roll = 0.04 * Math.sin(t * 1.3); q.twist = shake;
    q.pelvisY -= 0.35 + ache * 0.15; q.jaw = 0.18 + ache * 0.16; q.curl = 0.25; rate.body = 0.16;
    for (const [s, x] of SIDES) { q['hand' + s] = local.face.clone().add(V(x * (0.62 + shake), -0.38 + shake, -0.2)); rate.hand[s] = 0.3; }
  }

  if (state === 'flail') { // each arm goes its own way: slow, searching reaches broken up by sudden swipes
    const arms = titan.flail || (titan.flail = { L: { until: 0 }, R: { until: 0 }, look: 0, lookUntil: 0 }), r = titan.rand;
    if (sway > arms.lookUntil) { arms.look = (r() - 0.5) * 1.9; arms.lookUntil = sway + 0.35 + r() * 0.8; }
    let lean = 0;
    for (const [s, x] of SIDES) {
      const a = arms[s];
      if (sway > a.until || !a.at) { a.fast = r() < 0.55; a.until = sway + (a.fast ? 0.22 + r() * 0.25 : 0.5 + r() * 0.6); a.at = V(x * lerp(-1.6, 4.2, r()), lerp(5.5, 14.5, r()), -lerp(2.8, 5.4, r())); }
      q['hand' + s] = a.at.clone().add(V(wobble(sway + x, 7, 11, 5) * 0.7, wobble(sway - x, 9, 6, 13) * 0.7, 0)); rate.hand[s] = a.fast ? 0.27 : 0.1; if (injured[s] <= 0) lean += a.at.x * 0.045;
    }
    const grab = titan.swipe, reach = grab && injured[grab.side] <= 0 ? k(grab.side) : 0; // the one real grab: drawn back, then thrown through the spot it heard you in
    if (reach) {
      const aim = grab.aim, back = V(aim.x + reach * 5.5, aim.y + 1.2, Math.min(aim.z + 4, -0.5)), past = V(aim.x - reach * 4.5, aim.y - 0.8, Math.min(aim.z + 1, -1.5)), u = clamp01((grab.t - 0.5) / 0.4);
      q['hand' + grab.side] = grab.t < 0.5 ? back : u < 0.5 ? back.lerp(aim, u * 2) : aim.clone().lerp(past, u * 2 - 1); rate.hand[grab.side] = grab.t < 0.5 ? 0.16 : grab.t < 0.9 ? 0.55 : 0.12;
      lean = grab.t < 0.5 ? reach * 0.35 : -reach * 0.45;
    }
    q.twist = clamp(-lean, -0.5, 0.5) + 0.1 * wobble(sway, 3.1, 4.7, 2.3); q.pitch = Math.max(q.pitch, 0.2 + 0.12 * wobble(sway, 2.7, 4.1, 3.3)); q.roll = 0.12 * wobble(sway, 2.1, 3.7, 5.3);
    q.headYaw = arms.look; q.headPitch = 0.25 * wobble(sway, 3.9, 2.2, 6.1); q.headRoll = 0.3 * wobble(sway, 2.9, 5.1, 1.9); q.jaw = 0.35 + 0.4 * wobble(sway, 5.3, 8.1, 3.1); q.curl = 0.1 + 0.5 * wobble(sway, 6, 4, 9); rate.body = 0.15;
    if (!(injured.knee > 0) && titan.speed < 1) for (const [s, x] of SIDES) { const step = Math.max(0, Math.sin(sway * 4.4 + x * 1.57)); q['foot' + s].y = step * 0.7; q['foot' + s].z += Math.sin(sway * 1.9 + x) * 0.7; q['foot' + s].x += x * 0.35; } // shuffles to keep its balance
  } else if (titan.flail) titan.flail = null;

  for (const [s, x] of SIDES) if (injured[s] > 0) { // a dead weight hanging off the shoulder, half a beat behind the body
    const lag = Math.sin(titan.phase * 6.283 - 1.1) * clamp01(titan.speed / 7), down = injured.knee > 0 ? 0.55 : 2.0;
    q['hand' + s] = V(x * 2.05 + q.roll * 3, Math.max(1.2, q.pelvisY - down), 0.35 - q.pitch * 2.4 + lag * 0.9); q.roll -= x * 0.07; rate.hand[s] = 0.07;
  }
}
