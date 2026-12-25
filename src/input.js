// Keys and mouse. This table is also what the controls lists are drawn from.
export const CONTROLS = [
  { keys: ['W', 'A', 'S', 'D'], does: 'Move' },
  { keys: ['Left Mouse', 'Right Mouse'], does: 'Left and right hooks (hold)' },
  { keys: ['Space'], does: 'Jump. In the air, hold to reel in or use gas' },
  { keys: ['F'], does: 'In the air, hold to ready, release to slash' },
  { keys: ['Shift'], does: 'Spread the hooks (hold)' },
  { keys: ['E', 'Q'], does: 'In the air, burst up or down' },
  { keys: ['W', 'A', 'S', 'D'], does: 'Double-tap to burst that way' },
  { keys: ['C'], does: 'Aim hooks at giants only (hold)' },
  { keys: ['Esc'], does: 'Pause or resume' },
];
const USED = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyF', 'KeyC', 'Space', 'ShiftLeft', 'ShiftRight', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

// Keys, buttons and mouse moves wait in line with the time they happened, and each physics step takes the
// ones that came before it. So what you press lands on the same step at any refresh rate.
export class Input {
  constructor(el) {
    this.el = el; this.active = false; this.held = new Set(); this.drag = false; this.line = []; this.moves = []; this.clear();
    const add = (e, code, on) => this.line.push({ t: e.timeStamp / 1000, code, on });
    addEventListener('keydown', (e) => {
      this.held.add(e.code);
      if (!this.active) return;
      if (USED.includes(e.code) && !e.metaKey && !e.ctrlKey) e.preventDefault();
      if (!e.metaKey) add(e, e.code, e.repeat ? 'again' : 'down'); // a repeat counts as held, so a key pressed just before play starts still works
    });
    addEventListener('keyup', (e) => { this.held.delete(e.code); add(e, e.code, 'up'); }, true); // first in line, so a menu can't hide that a key was let go
    addEventListener('blur', () => this.held.clear());
    addEventListener('mousedown', (e) => { if (!this.active) return; if (e.button === 0 || e.button === 2) add(e, 'Mouse' + e.button, 'down'); e.preventDefault(); });
    addEventListener('mouseup', (e) => { if (e.button === 0 || e.button === 2) add(e, 'Mouse' + e.button, 'up'); });
    addEventListener('contextmenu', (e) => { if (this.active || e.target === el) e.preventDefault(); });
    addEventListener('mousemove', (e) => {
      if (!this.active || !(this.drag || document.pointerLockElement === el)) return;
      if (Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return; // some browsers report a jump when capture starts
      this.moves.push({ t: e.timeStamp / 1000, x: e.movementX, y: e.movementY });
    });
  }
  clear() { this.down = new Set(); this.taps = []; this.line.length = this.moves.length = 0; this.reelPressed = this.slashTap = this.slashFresh = false; }
  // Movement keys already held when play starts count from the first moment.
  resume() { for (const k of this.held) if (/^Key[WASD]$/.test(k)) this.down.add(k); }
  // How far the mouse moved up to a moment, taken once. `ahead` is what's left after that, for the picture.
  turn(at = Infinity) { let x = 0, y = 0; while (this.moves.length && this.moves[0].t <= at) { const m = this.moves.shift(); x += m.x; y += m.y; } return [x, y]; }
  ahead() { let x = 0, y = 0; for (const m of this.moves) { x += m.x; y += m.y; } return [x, y]; }
  apply({ code, on }) {
    if (on === 'up') { if (code === 'KeyF' && this.slashFresh && this.down.has('KeyF')) this.slashTap = true; this.down.delete(code); return; }
    this.down.add(code); if (on === 'again') return;
    if (code === 'Space') this.reelPressed = true;
    if (code === 'KeyF') this.slashFresh = true;
    const t = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd' }[code]; if (t) this.taps.push(t);
  }
  // What the player is asking for at a step's moment. Presses count once.
  read(look, eye, at = Infinity) {
    while (this.line.length && this.line[0].t <= at) this.apply(this.line.shift());
    const k = (c) => this.down.has(c), slash = k('KeyF');
    const i = { x: k('KeyD') - k('KeyA'), y: k('KeyW') - k('KeyS'), reel: k('Space'), reelPressed: this.reelPressed, hooks: [k('Mouse0'), k('Mouse2')], split: k('ShiftLeft') || k('ShiftRight'), lock: k('KeyC'), snap: this.snap, vertical: k('KeyE') - k('KeyQ'), taps: this.taps, slash, slashTap: this.slashTap, look, eye };
    this.reelPressed = false; this.slashTap = false; this.slashFresh = false; this.taps = []; return i;
  }
}
