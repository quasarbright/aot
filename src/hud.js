// Everything drawn flat over the game: crosshair and hook marks, readouts, messages and hints.
import { V, clamp } from './math.js';
import { SLASH, BURST } from './config.js';

const $ = (id) => document.getElementById(id);
const clock = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const HINTS = [
  { id: 'hook', text: 'Hold <kbd>Left Mouse</kbd> or <kbd>Right Mouse</kbd> to hook what you aim at' },
  { id: 'reel', text: 'Hold <kbd>Space</kbd> while hooked to reel in' },
  { id: 'slash', text: 'In the air, hold <kbd>F</kbd> to ready your blades and release to slash the nape' },
];
export { clock };

export class Hud {
  constructor() { this.last = {}; this.hint = 0; this.reeled = 0; try { this.hint = +localStorage.getItem('aot.hint') || 0; } catch { /* private mode */ } this.marks = [$('markL'), $('markR')]; this.v = V(); }
  text(id, v) { if (this.last[id] !== v) { this.last[id] = v; $(id).textContent = v; } }
  cls(id, name, on) { const k = id + name; if (this.last[k] !== on) { this.last[k] = on; $(id).classList.toggle(name, on); } }
  reset() { $('shout').className = ''; $('note').className = ''; this.reeled = 0; }
  shout(big, small, kind) { const e = $('shout'); e.innerHTML = ''; const b = document.createElement('b'); b.textContent = big; e.append(b); if (small) { const s = document.createElement('span'); s.textContent = small; e.append(s); } e.className = ''; void e.offsetWidth; e.className = 'on ' + kind; }
  note(t) { const e = $('note'); e.textContent = t; e.className = ''; void e.offsetWidth; e.className = 'on'; }
  react(e) {
    if (e.type === 'kill') this.shout(e.label, `+${e.points.toLocaleString('en-US')}`, 'good'); else if (e.type === 'miss') this.shout('Missed', e.why, 'bad'); else if (e.type === 'knee') this.shout('Knee Cut', 'It can’t walk', 'fine'); else if (e.type === 'evade') this.shout('Hand Cut', 'You slipped the grab', 'fine'); else if (e.type === 'escape') this.shout('You Broke Free', '', 'fine'); else if (e.type === 'grabbed') this.shout('Grabbed', '', 'bad');
    const done = { attach: 0, slash: 2 }[e.type]; if (done === this.hint && !(e.type === 'attach' && e.who !== 'player')) this.nextHint();
  }
  nextHint() { this.hint++; try { localStorage.setItem('aot.hint', this.hint); } catch { /* private mode */ } }
  place(el, p, cam, w, h) { const v = this.v.copy(p).project(cam); const on = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; el.style.transform = `translate(${((v.x + 1) * w / 2).toFixed(1)}px,${((1 - v.y) * h / 2).toFixed(1)}px)`; return on; }
  update(game, view, dt) {
    const p = game.player, cam = view.camera, w = innerWidth, h = innerHeight, alive = game.titans.filter((t) => !t.dead);
    this.text('time', clock(game.time)); this.text('titans', String(alive.length)); this.text('kills', String(game.kills)); this.text('score', game.score.toLocaleString('en-US')); this.text('streak', String(game.streak));
    $('streakBar').style.transform = `scaleX(${game.streak ? clamp(game.streakLeft / 30, 0, 1) : 0})`;
    $('burstFill').style.transform = `scaleX(${p.tank / BURST.tank})`; this.cls('burst', 'low', p.tank < 25);
    cam.updateMatrixWorld();
    // One mark per hook, where it would land. Brackets when it will reach, a small cross when it won't.
    this.marks.forEach((m, i) => { const a = p.aim[i], idle = p.hooks[i].state === 'idle' && !p.grabbed && !game.over; const on = idle && a.ok && this.place(m, a.point, cam, w, h); m.classList.toggle('on', !!on); m.classList.toggle('far', !a.inRange); m.classList.toggle('flesh', !!a.titan); });
    const near = game.over || p.grabbed ? null : p.nearestTitan(), show = near && this.place($('nape'), near.titan.point(near.part), cam, w, h); this.cls('nape', 'on', !!show); if (show) this.cls('nape', 'fast', p.speed >= (near.part === 'nape' ? SLASH.napeSpeed : SLASH.kneeSpeed));
    this.finder(alive, p, cam, w, h); this.cls('grip', 'on', !!p.grabbed);
    if (p.gas && p.hooked) { this.reeled += dt; if (this.hint === 1 && this.reeled > 0.6) this.nextHint(); }
    const hint = HINTS[this.hint], want = hint && !game.over && !(this.hint === 2 && !near) ? hint.id : ''; if (this.last.hint !== want) { this.last.hint = want; if (want) $('hint').innerHTML = hint.text; $('hint').classList.toggle('on', !!want); }
  }
  // Points to the closest titan: above its head when you can see that way, at the edge when you can't.
  finder(alive, p, cam, w, h) {
    const e = $('finder'); let best = null, bd = 1e9; for (const t of alive) { const d = t.pos.distanceTo(p.pos); if (d < bd) { bd = d; best = t; } }
    if (!best || bd < 32) { e.classList.remove('on'); this.text('nearest', best ? `${Math.round(bd)} m` : '-'); return; }
    this.text('nearest', `${Math.round(bd)} m`); const v = this.v.copy(best.pos).setY(17.5).applyMatrix4(cam.matrixWorldInverse), behind = v.z > 0; v.applyMatrix4(cam.projectionMatrix); let x = v.x, y = v.y; if (behind) { x = -x; y = -Math.abs(y) - 0.2; }
    const m = Math.max(Math.abs(x) / 0.93, Math.abs(y) / 0.86), off = behind || m > 1; if (off) { x /= m || 1; y /= m || 1; }
    e.style.transform = `translate(${((x + 1) * w / 2).toFixed(1)}px,${((1 - y) * h / 2).toFixed(1)}px) rotate(${off ? Math.atan2(x * w, y * h) + Math.PI : 0}rad)`; e.classList.add('on');
  }
}
