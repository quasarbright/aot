// Keys and mouse. This table is also what the controls lists are drawn from.
export const CONTROLS = [
  { keys: ['W', 'A', 'S', 'D'], does: 'Move' },
  { keys: ['Left Mouse', 'Right Mouse'], does: 'Left and right hooks (hold)' },
  { keys: ['Space'], does: 'Jump. In the air, hold to reel in or use gas' },
  { keys: ['F'], does: 'In the air, hold to ready, release to slash' },
  { keys: ['Shift'], does: 'Spread the hooks (hold)' },
  { keys: ['E', 'Q'], does: 'Burst up or down' },
  { keys: ['W', 'A', 'S', 'D'], does: 'Double-tap to burst that way' },
  { keys: ['C'], does: 'Aim hooks at titans only (hold)' },
  { keys: ['Esc'], does: 'Pause or resume' },
];
const USED = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyF', 'KeyC', 'Space', 'ShiftLeft', 'ShiftRight', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

export class Input {
  constructor(el) {
    this.el = el; this.active = false; this.held = new Set(); this.drag = false; this.down = new Set(); this.taps = []; this.reelPressed = false; this.slashTap = false; this.slashFresh = false; this.mouse = [false, false]; this.dx = this.dy = 0;
    addEventListener('keydown', (e) => {
      this.held.add(e.code);
      if (!this.active) return;
      if (USED.includes(e.code) && !e.metaKey && !e.ctrlKey) e.preventDefault();
      if (e.metaKey) return;
      this.down.add(e.code); // a repeat counts as held, so a key pressed just before play starts still works
      if (e.repeat) return;
      if (e.code === 'Space') this.reelPressed = true;
      if (e.code === 'KeyF') this.slashFresh = true;
      const t = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd' }[e.code]; if (t) this.taps.push(t);
    });
    addEventListener('keyup', (e) => { if (e.code === 'KeyF' && this.slashFresh && this.down.has('KeyF')) this.slashTap = true; this.down.delete(e.code); this.held.delete(e.code); }); addEventListener('blur', () => this.held.clear());
    addEventListener('mousedown', (e) => { if (!this.active) return; if (e.button === 0) this.mouse[0] = true; if (e.button === 2) this.mouse[1] = true; e.preventDefault(); });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse[0] = false; if (e.button === 2) this.mouse[1] = false; });
    addEventListener('contextmenu', (e) => { if (this.active || e.target === el) e.preventDefault(); });
    addEventListener('mousemove', (e) => {
      if (!this.active || !(this.drag || document.pointerLockElement === el)) return;
      if (Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return; // some browsers report a jump when capture starts
      this.dx += e.movementX; this.dy += e.movementY;
    });
  }
  clear() { this.down.clear(); this.taps = []; this.mouse = [false, false]; this.reelPressed = this.slashTap = this.slashFresh = false; this.dx = this.dy = 0; }
  // Movement keys already held when play starts count from the first moment.
  resume() { for (const k of this.held) if (/^Key[WASD]$/.test(k)) this.down.add(k); }
  turn() { const t = [this.dx, this.dy]; this.dx = this.dy = 0; return t; }
  // What the player is asking for this step. Presses count once.
  read(look, eye) {
    const k = (c) => this.down.has(c), slash = k('KeyF');
    const i = { x: k('KeyD') - k('KeyA'), y: k('KeyW') - k('KeyS'), reel: k('Space'), reelPressed: this.reelPressed, hooks: [...this.mouse], split: k('ShiftLeft') || k('ShiftRight'), lock: k('KeyC'), vertical: k('KeyE') - k('KeyQ'), taps: this.taps, slash, slashTap: this.slashTap, look, eye };
    this.reelPressed = false; this.slashTap = false; this.slashFresh = false; this.taps = []; return i;
  }
}
