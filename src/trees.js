// Pines you can chop down: which one a slice reaches, how it falls, and what's left standing. No drawing here.
// A tree is only ever cut by a swing that isn't cutting a giant. It leans the way she cut, picks up speed, and comes down on the
// snow or against whatever is in its way. A giant it touches is not hurt: the tree goes to pieces on it.
import { V, UP, THREE, clamp, clamp01, dir, flat, rightOf } from './math.js';
import { SLASH, TICK, TREE } from './config.js';
import { prism, closestOnSegment } from './world.js';
import { offStreet } from './layout.js';

export const trunkRadius = (h) => 0.021 * h, trunkTop = (h) => 0.13 * h; // under the lowest boughs
const FLAT = Math.PI / 2, deg = THREE.MathUtils.degToRad;
// The solid shape of planes and corners, for things that aren't upright.
const solid = (planes, corners) => ({ kind: 'pine', planes, min: corners.reduce((a, c) => a.min(c), V(1e9, 1e9, 1e9)), max: corners.reduce((a, c) => a.max(c), V(-1e9, -1e9, -1e9)) });
const inside = (c, p, r = 0) => c.planes.every((q) => q.n.dot(p) - q.d < r);

// Everything about a fallen tree's place follows from how far it has tipped.
export function lying(t, th = t.th) {
  const down = t.stop < FLAT ? 0 : clamp01((th - 0.9) / (FLAT - 0.9)) ** 2, foot = V(t.c.x, t.cut + (t.rest - t.cut) * down, t.c.z).addScaledVector(t.way, 1.3 * down); // the butt slides off its stump as it comes down
  return { foot, along: t.way.clone().multiplyScalar(Math.sin(th)).add(V(0, Math.cos(th), 0)), long: t.c.h - t.cut };
}
const spine = (t, th) => { const { foot, along, long } = lying(t, th); return (s) => foot.clone().addScaledVector(along, long * s); };

export class Trees {
  constructor(city) { this.city = city; this.world = city.world; this.reset(); }
  reset() {
    const w = this.world, pines = this.city.pines; w.whole ??= w.convexes; w.convexes = w.whole; w.trees = this;
    w.trunks = pines.map((c) => ({ x: c.x, z: c.z, r: trunkRadius(c.h), top: trunkTop(c.h) })); this.cut = []; this.passed = null; this.careless = false; // cut: every tree a blade has touched. careless: it doesn't look out for giants, for the gym
  }
  of(i) { return this.cut.find((t) => t.i === i); }
  standing(i) { const t = this.of(i); return !t || t.state === 'standing'; }

  // The nearest trunk a swing would reach along this step, out ahead of you and with your arms low enough to get under the boughs.
  near(p, reach = TREE.reach * p.reach) {
    let best = null, low = 1e9; const look = p.input ? dir(flat(p.input.look)) : dir(flat(p.forward));
    this.city.pines.forEach((c, i) => {
      if (Math.abs(c.x - p.pos.x) > 14 || Math.abs(c.z - p.pos.z) > 14 || !this.standing(i)) return;
      const q = closestOnSegment(V(c.x, 0, c.z), flat(p.prevPos), flat(p.pos)), d = Math.hypot(c.x - q.x, c.z - q.z) - trunkRadius(c.h), to = dir(V(c.x - p.prevPos.x, 0, c.z - p.prevPos.z));
      if (d < Math.min(low, reach) && Math.min(p.pos.y, p.prevPos.y) - TREE.under < trunkTop(c.h) && to.dot(look) > -0.25) { low = d; best = { i, c, dist: d, point: V(c.x, this.height(c, p), c.z) }; }
    });
    return best;
  }
  height(c, p) { const t = this.of(this.city.pines.indexOf(c)); return t ? t.cut : clamp(p.pos.y + 0.25, TREE.low, Math.max(TREE.low, 0.115 * c.h)); } // every blow lands in the same notch

  // After the giants have had their pick of this swing. What it reaches is settled at once and breaks when the blades get there, like every cut.
  swing(game) {
    const p = game.player, s = game.swing; if (p.grabbed || p.dead) return;
    const near = this.near(p); if (near) this.passed = { near, at: game.time };
    if (!p.attacking || !s) return;
    if (!s.wood) { if (s.hit || s.sure || s.scraped) return; const late = this.passed && game.time - this.passed.at <= SLASH.late + p.waited + 0.025 && this.standing(this.passed.near.i) && p.slash < 0.03 && this.passed.near; s.wood = near || late || null; if (!s.wood) return; p.aimSlice(s.wood.point); }
    if (p.slash < SLASH.lands - 1e-6 || s.chopped) return; s.chopped = true; this.hit(game, s.wood, p.heavy ? TREE.hits : 1);
  }
  hit(game, { i, c, point }, force) {
    const p = game.player; let t = this.of(i); if (t && t.state !== 'standing') return;
    const away = dir(flat(point).sub(flat(p.pos))), out = away.lengthSq() ? away : dir(flat(p.forward)), across = rightOf(dir(flat(p.input ? p.input.look : p.forward))).multiplyScalar(-(p.slashSide || 1) * Math.cos(p.slice.tilt));
    const way = dir(out.clone().multiplyScalar(0.8).addScaledVector(across, 0.6)); // on past her, and the way the blades went
    if (!t) this.cut.push(t = { i, c, cut: point.y, hits: 0, state: 'standing', t: 0, th: 0, was: 0, w: 0, notches: [] });
    t.hits += force; t.shaken = game.time; t.way = way; t.notches.push(out.clone().negate()); const at = point.clone().addScaledVector(out, -trunkRadius(c.h));
    game.emit('treehit', { tree: t, point: at, dir: way.clone(), big: force > 1 }); if (t.hits >= TREE.hits) this.fell(game, t, way);
  }

  // --- coming down ---------------------------------------------------------------------------------
  fell(game, t, way) {
    const w = this.world, own = t.c; Object.assign(t, this.pick(t, way, this.careless ? [] : game.giants)); t.state = 'falling'; t.t = 0; t.th = t.was = 0; t.w = TREE.push; t.pull = TREE.pull / own.h;
    w.convexes = w.convexes.filter((c) => c !== own); w.trunks[t.i].top = t.cut; for (const [k, h] of game.player.hooks.entries()) if (h.convex === own) game.player.releaseHook(k);
    game.emit('treegoes', { tree: t, point: V(own.x, t.cut, own.z), dir: t.way.clone() });
  }
  // The way she cut, or as near to it as there's room for it to lie down, and clear of giants if it can be.
  pick(t, want, giants) {
    const { c } = t, rest = trunkRadius(c.h) + 0.35, high = c.h, close = this.world.convexes.filter((o) => o.kind !== 'pine' && o.min.x < c.x + high && o.max.x > c.x - high && o.min.z < c.z + high && o.max.z > c.z - high); let best = null, top = -1e9;
    for (const off of [0, 12, -12, 24, -24, 36, -36, 48, -48, 60, -60, 75, -75, 90, -90]) {
      const way = want.clone().applyAxisAngle(UP, deg(off)), q = { c, cut: t.cut, rest, way, stop: FLAT }; q.stop = this.room(q, close);
      const giant = giants.some((g) => { if (g.dead) return false; const to = flat(g.pos).sub(V(c.x, 0, c.z)), a = to.dot(way); return a > 0 && a < high + 3 && to.addScaledVector(way, -a).length() < 4; });
      const score = Math.min(1, q.stop / FLAT) * 1.4 - Math.abs(off) / 100 - (giant ? 0.7 : 0); if (score > top + 1e-9) { top = score; best = q; }
    }
    return { way: best.way, stop: best.stop, rest };
  }
  // How far over it gets before its trunk meets something solid.
  room(q, close) {
    for (let a = 0.12; a < FLAT; a += 0.06) { const at = spine({ ...q, stop: 0 }, a); for (let s = 0.2; s <= 0.96; s += 0.076) { const p = at(s); if (close.some((o) => p.x > o.min.x && p.x < o.max.x && p.z > o.min.z && p.z < o.max.z && p.y < o.max.y && p.y > o.min.y && inside(o, p, 0.1))) return Math.max(0.1, a - 0.03); } }
    return FLAT;
  }
  tick(game) {
    for (const t of this.cut) {
      t.was = t.th; if (t.state !== 'standing' && !t.stump) this.stump(t, game.player); if (t.state === 'standing' || t.state === 'gone') continue; t.t += TICK;
      if (t.state !== 'sinking' && this.meets(t, game.giants)) { this.smash(game, t); continue; }
      if (t.state === 'falling') {
        t.w += t.pull * Math.sin(t.th + 0.02) * TICK; t.th += t.w * TICK;
        if (t.th < t.stop) continue; t.th = t.stop; const hard = !t.landed;
        if (hard) { t.landed = true; const at = spine(t); game.emit('treelands', { tree: t, point: at(0.5), from: at(0.1), to: at(1), dir: t.way.clone(), flat: t.stop >= FLAT }); }
        if (hard && t.w > 0.6) t.w *= -0.13; else { t.state = 'down'; t.t = 0; t.w = 0; } // one small bounce
      } else if (t.state === 'down') {
        if (!t.shape) { const s = this.shape(t); if (!s.some((c) => inside(c, game.player.pos, 1.1))) { t.shape = s; this.world.convexes = [...this.world.convexes, ...s]; } } // it turns solid once you're clear of it
        if (t.stop >= FLAT && t.t > TREE.lies && this.onStreet(t)) { this.unsolid(game, t); t.state = 'sinking'; t.t = 0; } // the streets stay open
      } else if (t.t > TREE.sinks) t.state = 'gone';
    }
  }
  // Something to stand on, once she's clear of it. Until then it only keeps her out sideways.
  stump(t, p) { const r = trunkRadius(t.c.h), s = prism({ kind: 'pine', x: t.c.x, z: t.c.z, yaw: 0, w: r * 1.8, d: r * 1.8, y1: t.cut }); if (inside(s, p.pos, 1.1)) return; t.stump = s; this.world.convexes = [...this.world.convexes, s]; this.world.trunks[t.i].top = 0; }
  onStreet(t) { const at = spine(t); return [0, 0.2, 0.4, 0.6, 0.8, 1].some((s) => { const p = at(s); return offStreet(p.x, p.z) < 0; }); }
  meets(t, giants) { const at = spine(t), pts = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map(at); return giants.some((g) => !g.dead && Math.hypot(g.pos.x - t.c.x, g.pos.z - t.c.z) < t.c.h + 8 && g.capsules().some((c) => pts.some((p, i) => p.distanceTo(closestOnSegment(p, c.a, c.b)) < c.r + (0.9 - i * 0.12)))); }
  smash(game, t) { const at = spine(t); this.unsolid(game, t); t.state = 'gone'; game.emit('treebreaks', { tree: t, point: at(0.5), from: at(0), to: at(1), dir: t.way.clone() }); }
  unsolid(game, t) { if (!t.shape) return; this.world.convexes = this.world.convexes.filter((c) => !t.shape.includes(c)); game.player.hooks.forEach((h, k) => { if (t.shape.includes(h.convex)) game.player.releaseHook(k); }); t.shape = null; }
  // Flat on the ground: a low ridge you can run up and over, and the bare trunk at its foot. Leaning on something: the tree's own shape, tipped over.
  shape(t) {
    const { c } = t;
    if (t.stop < FLAT) {
      const turn = new THREE.Quaternion().setFromUnitVectors(UP, lying(t).along), at = V(c.x, t.cut, c.z), to = (p) => p.clone().sub(at).applyQuaternion(turn).add(at);
      const planes = c.planes.map(({ n, d }) => { const m = n.clone().applyQuaternion(turn); return { n: m, d: d - n.dot(at) + m.dot(at) }; }), corners = [V(c.x, c.max.y, c.z)]; for (const x of [c.min.x, c.max.x]) for (const z of [c.min.z, c.max.z]) for (const y of [c.y0, c.y1]) corners.push(V(x, y, z));
      return [solid(planes, corners.map(to))];
    }
    const { foot, long } = lying(t), side = rightOf(t.way), wide = 0.12 * c.h, tall = 0.072 * c.h + t.rest, start = flat(foot).addScaledVector(t.way, 0.1 * c.h), end = flat(foot).addScaledVector(t.way, long), tip = 0.15;
    const A = [start.clone().addScaledVector(side, wide), start.clone().addScaledVector(side, -wide), start.clone().setY(tall)], B = [end.clone().addScaledVector(side, wide * tip), end.clone().addScaledVector(side, -wide * tip), end.clone().setY(tall * tip)], mid = start.clone().lerp(end, 0.4).setY(tall * 0.2);
    const plane = (a, b, d) => { const n = dir(b.clone().sub(a).cross(d.clone().sub(a))); if (n.dot(mid) > n.dot(a)) n.negate(); return { n, d: n.dot(a) }; };
    const m = foot.clone().addScaledVector(t.way, 0.05 * c.h), r = trunkRadius(c.h);
    return [solid([plane(A[0], A[2], B[0]), plane(A[1], A[2], B[1]), plane(A[0], A[1], A[2]), plane(B[0], B[1], B[2]), { n: V(0, -1, 0), d: 0 }], [...A, ...B]), prism({ kind: 'pine', x: m.x, z: m.z, yaw: Math.atan2(-t.way.z, t.way.x), w: 0.1 * c.h, d: r * 2, y1: foot.y + r * 0.9 })];
  }
}
