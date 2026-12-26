// The menus' sounds: one as you move onto an item, one as you choose it. It has its own sound output, because the game's is stopped while paused.
import { Sound } from '../src/sound.js';

export class MenuSound {
  constructor(volume) { this.sound = new Sound(volume, true); this.due = 0; }
  setVolume(v) { this.sound.setVolume(v); }
  // Browsers stay silent until the first click or key on a page, so moving the mouse before that makes no sound.
  play(step) {
    if (this.off || !this.sound.ctx && navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    clearTimeout(this.due); const go = () => this.sound.play({ type: 'menu', step }); this.sound.start(); if (!this.sound.ctx) return;
    if (step === 'move') this.due = setTimeout(go, 50); else this.sound.ready.then(go); // the hook takes a moment to get there
  }
}
