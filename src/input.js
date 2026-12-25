// Keys and mouse, turned into what the player is asking for. Which key does what is in keys.js.
import { codeOf, keyName, plain, MAC, ACTIONS } from './keys.js';

const MOVES = { forward: 'w', back: 's', left: 'a', right: 'd' };
// The controls lists are drawn from this.
export const controls = () => {
  const move = Object.keys(MOVES).map(keyName);
  return [
    { keys: move, does: 'Move, on the ground or in the air' },
    { keys: [keyName('hookL'), keyName('hookR')], does: 'Left and right hooks (hold). They reel you in' },
    { keys: [keyName('stop')], does: 'Stop reeling and swing (hold)' },
    { keys: [keyName('jump')], does: 'Jump. Press it again in the air to burst up' },
    { keys: [keyName('slash')], does: 'Hold to ready, release to slash' },
    { keys: move, does: 'In the air, tap the same key twice, fast, to burst that way. Bursts use gas' },
    { keys: [keyName('burstDown')], does: 'In the air, burst down' },
    { keys: [keyName('giants')], does: 'Aim hooks at giants only (hold)' },
    { keys: ['Esc'], does: 'Pause or resume' },
  ];
};
const BUTTONS = [[1, 'Mouse0'], [2, 'Mouse2'], [4, 'Mouse1'], [8, 'Mouse3'], [16, 'Mouse4']];
const used = (code) => ['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) || ACTIONS.some((a) => codeOf(a.id) === code);

// Keys, buttons and mouse moves wait in line with the time they happened, and each physics step takes the
// ones that came before it. So what you press lands on the same step at any refresh rate.
export class Input {
  constructor(el) {
    this.el = el; this.active = false; this.held = new Set(); this.drag = false; this.line = []; this.moves = []; this.buttons = 0; this.clear();
    const add = (e, code, on) => this.line.push({ t: e.timeStamp / 1000, code, on });
    addEventListener('keydown', (e) => {
      const code = plain(e.code); this.held.add(e.code);
      if (!this.active) return;
      if (used(code) && !e.metaKey && (!e.ctrlKey || MAC)) e.preventDefault(); // on a Mac Ctrl is a key of the game, and shortcuts use Command
      if (!e.metaKey) add(e, code, e.repeat ? 'again' : 'down'); // a repeat counts as held, so a key pressed just before play starts still works
    });
    addEventListener('keyup', (e) => { this.held.delete(e.code); add(e, plain(e.code), 'up'); }, true); // first in line, so a menu can't hide that a key was let go
    addEventListener('blur', () => this.held.clear());
    // Which buttons are down, by the list that comes with each event. With Ctrl held on a Mac, some browsers call the
    // left button the right one, but the list still says left.
    const mouse = (e, on) => {
      const was = this.buttons, is = e.buttons; this.buttons = is;
      for (const [bit, code] of BUTTONS) { if (!on && was & bit && !(is & bit)) add(e, code, 'up'); if (on && this.active && is & bit && !(was & bit)) add(e, code, 'down'); }
    };
    addEventListener('mousedown', (e) => { mouse(e, true); if (this.active) e.preventDefault(); });
    addEventListener('mouseup', (e) => { mouse(e, false); if (this.active && e.button > 2) e.preventDefault(); });
    addEventListener('contextmenu', (e) => { if (this.active || e.target === el) e.preventDefault(); });
    addEventListener('mousemove', (e) => {
      if (!this.active || !(this.drag || document.pointerLockElement === el)) return;
      if (Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return; // some browsers report a jump when capture starts
      this.moves.push({ t: e.timeStamp / 1000, x: e.movementX, y: e.movementY });
    });
  }
  // What the on-screen controls press, by what it does. They also turn you.
  press(id, on, t) { this.line.push({ t, code: codeOf(id), on }); }
  aim(x, y, t) { this.moves.push({ t, x, y }); }
  clear() { this.down = new Set(); this.taps = []; this.line.length = this.moves.length = 0; this.jumpPressed = this.slashTap = this.slashFresh = false; this.lift = 0; }
  // Held keys that count from the first moment when play starts.
  resume() { const hold = [...Object.keys(MOVES), 'stop', 'giants'].map(codeOf); for (const k of this.held) if (hold.includes(plain(k))) this.down.add(plain(k)); }
  // How far the mouse moved up to a moment, taken once. `ahead` is what's left after that, for the picture.
  turn(at = Infinity) { let x = 0, y = 0; while (this.moves.length && this.moves[0].t <= at) { const m = this.moves.shift(); x += m.x; y += m.y; } return [x, y]; }
  ahead() { let x = 0, y = 0; for (const m of this.moves) { x += m.x; y += m.y; } return [x, y]; }
  apply({ code, on }) {
    if (on === 'up') { for (const id in MOVES) if (code === codeOf(id) && this.down.has(code)) this.taps.push(MOVES[id].toUpperCase()); if (code === codeOf('slash') && this.slashFresh && this.down.has(code)) this.slashTap = true; this.down.delete(code); return; }
    this.down.add(code); if (on === 'again') return;
    if (code === codeOf('jump')) this.jumpPressed = true;
    if (code === codeOf('slash')) this.slashFresh = true;
    if (code === codeOf('burstDown')) this.lift = -1; // counts even if it's let go before the next step
    for (const id in MOVES) if (code === codeOf(id)) this.taps.push(MOVES[id]);
  }
  // What the player is asking for at a step's moment. Presses count once. Hooks reel unless `stop` is held.
  read(look, eye, at = Infinity) {
    while (this.line.length && this.line[0].t <= at) this.apply(this.line.shift());
    const k = (id) => this.down.has(codeOf(id)), stop = k('stop');
    const i = { x: k('right') - k('left'), y: k('forward') - k('back'), stop, reel: !stop, jumpPressed: this.jumpPressed, hooks: [k('hookL'), k('hookR')], lock: k('giants'), snap: this.snap, vertical: this.lift || -k('burstDown'), taps: this.taps, slash: k('slash'), slashTap: this.slashTap, look, eye };
    this.jumpPressed = false; this.slashTap = false; this.slashFresh = false; this.taps = []; this.lift = 0; return i;
  }
}
