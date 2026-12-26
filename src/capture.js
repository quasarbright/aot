// Holding the mouse for the game. There's one way in, always with the same options: asking for raw movement one time and
// not the next would switch the computer's mouse acceleration on and off, and the same hand movement would turn her differently.
const AGAIN = 200, TRIES = 9, SLOW = 1000; // ms between asks, how many (a browser says no for about a second after Esc), and how long to wait for one answer

export class Capture {
  constructor(el, { doc = document, later = (f, ms) => setTimeout(f, ms), clicked = () => navigator.userActivation?.isActive !== false } = {}) { Object.assign(this, { el, doc, later, clicked, raw: true, ever: false, ask: 0 }); doc.addEventListener('pointerlockchange', () => { if (this.held && !this.waiting) doc.exitPointerLock(); else if (this.held) this.ever = true; }); }
  get held() { return this.doc.pointerLockElement === this.el; }
  // Nobody wants it any more: another screen came up while it was asking.
  cancel() { this.ask++; this.waiting = false; }
  // 'held', 'refused' (a click is needed), 'never' (this browser doesn't do it at all) or 'cancelled'.
  async take() {
    if (this.held) { this.waiting = true; return 'held'; } const mine = ++this.ask, gone = () => mine !== this.ask; this.waiting = true;
    for (let n = 1; ; n++) {
      const no = await this.once(); if (gone()) return 'cancelled'; if (this.held) return 'held';
      if (no === 'raw') { this.raw = false; continue; } // it can't, now or later
      if (n >= TRIES || this.ever && !this.clicked()) { this.waiting = false; return this.ever ? 'refused' : 'never'; }
      await new Promise((ok) => this.later(ok, AGAIN)); if (gone()) return 'cancelled';
    }
  }
  once() {
    return new Promise((done) => {
      const end = (v) => { for (const t of ['pointerlockchange', 'pointerlockerror']) this.doc.removeEventListener(t, heard); done(v); }, heard = () => end(null), no = (e) => end(this.raw && e && e.name === 'NotSupportedError' ? 'raw' : 'no');
      for (const t of ['pointerlockchange', 'pointerlockerror']) this.doc.addEventListener(t, heard); this.later(() => end('no'), SLOW);
      try { const r = this.el.requestPointerLock(this.raw ? { unadjustedMovement: true } : undefined); if (r && r.catch) r.catch(no); } catch (e) { no(e); }
    });
  }
}
