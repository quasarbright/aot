import { V } from './math.js';
// Every sound is made here from noise and simple tones. Nothing is loaded.
const clampv = (x) => Math.max(0, Math.min(1, x));
export class Sound {
  constructor(volume = 0.7) { this.volume = volume; this.ctx = null; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.out = c.createGain(); this.out.gain.value = this.volume; const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(0, Math.random()); return { b, g }; };
    this.wind = loop('bandpass', 400, 0.5); this.gas = loop('highpass', 2600, 0.4); this.winch = loop('bandpass', 1500, 9);
  }
  setVolume(v) { this.volume = v; if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
  pause() { if (this.ctx) this.ctx.suspend(); }
  hush() { if (this.ctx) for (const l of [this.wind, this.gas, this.winch]) l.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); }
  // A burst of filtered noise that sweeps from one pitch to another.
  puff({ from, to = from, time, gain, q = 1, type = 'bandpass', at = 0, attack = 0.004 }) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(from, t); b.frequency.exponentialRampToValueAtTime(to, t + time);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + time); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + time + 0.02);
  }
  tone({ from, to = from, time, gain, type = 'sine', at = 0 }) { const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + time); o.connect(g).connect(this.out); o.start(t); o.stop(t + time + 0.02); }
  play(e, player) {
    if (!this.ctx) return;
    const far = (p, reach) => (p ? clampv(1 - p.distanceTo(player.pos) / reach) ** 2 : 1), r = 0.94 + Math.random() * 0.12;
    switch (e.type) {
      case 'fire': this.puff({ from: 3200 * r, to: 900, time: 0.09, gain: 0.35, q: 1.5 }); this.tone({ from: 760 * r, to: 260, time: 0.07, gain: 0.08, type: 'triangle' }); break;
      case 'attach': { const v = 0.35 + 0.65 * far(e.point, 90); this.tone({ from: 420 * r, to: 170, time: 0.07, gain: 0.34 * v, type: 'triangle' }); this.puff({ from: e.titan ? 700 : 2400, to: 500, time: 0.06, gain: 0.4 * v, q: 2 }); break; }
      case 'release': this.puff({ from: 1300 * r, to: 2600, time: 0.07, gain: 0.1, q: 2 }); break;
      case 'burst': this.puff({ from: 900, to: 3800, time: 0.4, gain: 0.55, q: 0.7, attack: 0.02 }); break;
      case 'ready': this.puff({ from: 4200, to: 6500, time: 0.12, gain: 0.12, q: 5, attack: 0.03 }); break;
      case 'slash': this.puff({ from: 1500 * r, to: 5200, time: 0.17, gain: 0.55, q: 1.6, attack: 0.03 }); break;
      case 'kill': this.puff({ from: 1900, to: 260, time: 0.3, gain: 0.95, q: 0.8 }); this.tone({ from: 190, to: 62, time: 0.3, gain: 0.55, type: 'triangle' }); this.puff({ from: 5200, to: 2400, time: 0.5, gain: 0.22, q: 3, at: 0.02 }); break;
      case 'knee': case 'eyes': case 'evade': case 'escape': this.puff({ from: 1700, to: 400, time: 0.18, gain: 0.6, q: 1 }); break;
      case 'miss': this.puff({ from: 800, to: 500, time: 0.09, gain: 0.25, q: 3 }); break;
      case 'nohook': this.tone({ from: 240, to: 170, time: 0.05, gain: 0.16, type: 'square' }); break;
      case 'noburst': case 'noslash': this.puff({ from: 900, to: 500, time: 0.08, gain: 0.2, q: 2 }); break;
      case 'jump': this.puff({ from: 500, to: 900, time: 0.09, gain: 0.14 }); break;
      case 'land': this.puff({ from: 420, to: 140, time: 0.13, gain: Math.min(0.6, 0.1 + e.fall * 0.018), q: 0.7 }); break;
      case 'bump': this.puff({ from: 300, to: 120, time: 0.16, gain: 0.5, q: 0.8 }); break;
      case 'walljump': this.puff({ from: 600, to: 300, time: 0.1, gain: 0.25 }); break;
      case 'step': { const v = far(e.titan.pos, 75) * (e.heavy ? 1 : 0.55); if (v > 0.01) { this.tone({ from: 92 * r, to: 46, time: 0.24, gain: 0.6 * v }); this.puff({ from: 260, to: 110, time: 0.16, gain: 0.5 * v, q: 0.8 }); } break; }
      case 'attack': { const v = far(e.titan.pos, 45); if (e.kind === 'bite') { if (v > 0.01) { this.puff({ from: 240, to: 620, time: 0.5, gain: 0.5 * v, q: 1.4, attack: 0.35 }); this.tone({ from: 340, to: 120, time: 0.09, gain: 0.5 * v, type: 'triangle', at: 0.6 }); this.puff({ from: 2100, to: 700, time: 0.07, gain: 0.6 * v, q: 1.5, at: 0.6 }); } break; } if (v > 0.01) this.puff({ from: 160, to: 420, time: 0.42, gain: 0.55 * v, q: 1.2, attack: 0.18 }); break; }
      case 'grabbed': this.tone({ from: 130, to: 70, time: 0.35, gain: 0.55, type: 'triangle' }); this.puff({ from: 700, to: 200, time: 0.25, gain: 0.6 }); break;
      case 'dead': this.puff({ from: 900, to: 90, time: 0.6, gain: 0.9, q: 0.7 }); this.tone({ from: 120, to: 38, time: 0.7, gain: 0.6 }); break;
    }
  }
  // The steady sounds follow what the player is doing.
  update(p, dead) {
    if (!this.ctx) return; const t = this.ctx.currentTime, set = (n, v, k = 0.06) => n.setTargetAtTime(v, t, k), s = dead ? 0 : clampv((p.speed - 9) / 42);
    set(this.wind.g.gain, 0.34 * s ** 1.4, 0.12); set(this.wind.b.frequency, 320 + 900 * s, 0.12); set(this.gas.g.gain, dead ? 0 : p.gas ? 0.055 : 0); set(this.winch.g.gain, !dead && p.gas && p.hooked ? 0.09 : 0); set(this.winch.b.frequency, 700 + 22 * p.speed);
  }
}

// One entry per sound, for the sound board: what it is and the event that plays it.
const at = (x = 0, z = -8) => ({ pos: V(x, 0, z), forward: V(0, 0, -1) }), here = () => V(0, 0, -6);
export const BOARD = [
  ['Hook Fires', { type: 'fire' }], ['Hook Bites a Wall', { type: 'attach', point: here() }], ['Hook Bites a Titan', { type: 'attach', point: here(), titan: at() }], ['Hook Lets Go', { type: 'release' }], ['Hook Out of Reach', { type: 'nohook' }],
  ['Burst', { type: 'burst' }], ['Burst Is Empty', { type: 'noburst' }], ['Blades Ready', { type: 'ready' }], ['Slash', { type: 'slash' }], ['Slash on the Ground', { type: 'noslash' }], ['Kill', { type: 'kill' }], ['Heel Cut', { type: 'knee' }], ['Eyes Cut', { type: 'eyes' }], ['Hand Cut', { type: 'evade' }], ['Break Free', { type: 'escape' }], ['Miss', { type: 'miss' }],
  ['Jump', { type: 'jump' }], ['Soft Landing', { type: 'land', fall: 4 }], ['Hard Landing', { type: 'land', fall: 30 }], ['Hit a Titan', { type: 'bump' }], ['Wall Jump', { type: 'walljump' }],
  ['Titan Step, Near', { type: 'step', titan: at() }], ['Titan Step, Far', { type: 'step', titan: at(0, -45) }], ['Titan Falls', { type: 'step', titan: at(), heavy: true }], ['Titan Reaches', { type: 'attack', kind: 'grab', titan: at() }], ['Titan Bites', { type: 'attack', kind: 'bite', titan: at() }], ['Grabbed', { type: 'grabbed' }], ['Death', { type: 'dead' }],
];
