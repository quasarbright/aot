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
    this.wind = loop('lowpass', 160, 0.6); this.gas = loop('highpass', 7000, 0.4);
    // The winch: bright noise chopped by gear teeth, over a lower hum of the drum. Both speed up with you.
    this.winch = loop('bandpass', 4800, 1.2); this.drum = loop('bandpass', 900, 7); this.teeth = c.createOscillator(); this.teeth.type = 'sawtooth'; this.teeth.frequency.value = 34; const chop = c.createGain(), cut = c.createGain(); chop.gain.value = 0.6; cut.gain.value = 0.5; this.winch.g.disconnect(); this.winch.g.connect(chop).connect(this.out); this.teeth.connect(cut).connect(chop.gain); this.teeth.start();
    this.cable = [null, null];
  }
  setVolume(v) { this.volume = v; if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
  pause() { if (this.ctx) this.ctx.suspend(); }
  hush() { if (this.ctx) for (const l of [this.wind, this.gas, this.winch, this.drum]) l.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); }
  // A burst of filtered noise that sweeps from one pitch to another.
  puff({ from, to = from, time, gain, q = 1, type = 'bandpass', at = 0, attack = 0.004 }) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(from, t); b.frequency.exponentialRampToValueAtTime(to, t + time);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(gain * 0.04, t + time); g.gain.linearRampToValueAtTime(0, t + time + 0.04); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + time + 0.05);
  }
  tone({ from, to = from, time, gain, type = 'sine', at = 0 }) { const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + time); o.connect(g).connect(this.out); o.start(t); o.stop(t + time + 0.02); }
  // Cable running over a toothed drum: bright noise, chopped faster or slower as it goes. Returns its volume so it can be cut short.
  whir({ from, to, teeth, time, gain, attack = 0.01, side }) {
    const c = this.ctx, t = c.currentTime, n = c.createBufferSource(), b = c.createBiquadFilter(), chop = c.createGain(), o = c.createOscillator(), d = c.createGain(), g = c.createGain(), stop = c.createGain(), pan = c.createStereoPanner();
    n.buffer = this.noise; b.type = 'bandpass'; b.Q.value = 1.3; b.frequency.setValueAtTime(from, t); b.frequency.exponentialRampToValueAtTime(to, t + time); o.type = 'sawtooth'; o.frequency.setValueAtTime(teeth[0], t); o.frequency.exponentialRampToValueAtTime(teeth[1], t + time); d.gain.value = 0.55; chop.gain.value = 0.55; o.connect(d).connect(chop.gain);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(attack > time / 2 ? gain * 0.6 : gain * 0.12, t + time); g.gain.linearRampToValueAtTime(0.0001, t + time + 0.04);
    pan.pan.value = side ? 0.35 : -0.35; n.connect(b).connect(chop).connect(g).connect(stop).connect(pan).connect(this.out); n.start(t, Math.random()); o.start(t); n.stop(t + time + 0.06); o.stop(t + time + 0.06); return stop.gain;
  }
  // Struck metal: a few tones that don't agree with each other, dying fast.
  clink({ pitch, time, gain, at = 0 }) { for (const [k, v, l] of [[1, 1, 1], [1.53, 0.7, 0.7], [2.41, 0.5, 0.45], [3.87, 0.3, 0.3]]) this.tone({ from: pitch * k, time: time * l, gain: gain * v, at }); }
  cutCable(side) { const g = this.cable[side || 0]; if (g) { g.setTargetAtTime(0, this.ctx.currentTime, 0.02); this.cable[side || 0] = null; } }
  play(e, player) {
    if (!this.ctx) return;
    const far = (p, reach) => (p ? clampv(1 - p.distanceTo(player.pos) / reach) ** 2 : 1), r = 0.94 + Math.random() * 0.12;
    switch (e.type) {
      // Hooks: a gas pop and a snap of metal, the cable running out until it bites, the bite, and the cable whipping back into its box.
      case 'fire': this.cutCable(e.side); this.puff({ from: 5200 * r, to: 2600, time: 0.07, gain: 2.175, q: 0.7, attack: 0.002 }); this.clink({ pitch: 1250 * r, time: 0.09, gain: 0.29 }); this.puff({ from: 7500, to: 6000, time: 0.3, gain: 0.58, type: 'highpass', q: 0.5 }); this.cable[e.side || 0] = this.whir({ from: 4000 * r, to: 6200 * r, teeth: [150, 70], time: 0.6, gain: 1.45, side: e.side }); break;
      case 'attach': { const v = 0.4 + 0.6 * far(e.point, 90); this.cutCable(e.side); if (e.titan) { this.puff({ from: 1500 * r, to: 320, time: 0.13, gain: 2.688 * v, q: 0.9 }); this.tone({ from: 170, to: 80, time: 0.12, gain: 1.176 * v }); this.clink({ pitch: 900 * r, time: 0.07, gain: 0.202 * v }); } else { this.puff({ from: 3600 * r, to: 1700, time: 0.05, gain: 2.856 * v, q: 0.8, attack: 0.002 }); this.clink({ pitch: 1720 * r, time: 0.24, gain: 0.403 * v }); this.tone({ from: 210, to: 95, time: 0.08, gain: 1.075 * v, type: 'triangle' }); this.puff({ from: 2400, to: 1200, time: 0.16, gain: 0.47 * v, at: 0.04 }); } break; }
      case 'release': this.cutCable(e.side); this.whir({ from: 3400 * r, to: 5600 * r, teeth: [60, 170], time: 0.36, gain: 1.218, attack: 0.3, side: e.side }); this.clink({ pitch: 980 * r, time: 0.08, gain: 0.261, at: 0.37 }); this.puff({ from: 2600, to: 1300, time: 0.05, gain: 1.16, q: 0.9, at: 0.37, attack: 0.002 }); break;
      case 'burst': this.puff({ from: 6000, to: 8500, time: 0.44, gain: 0.938, q: 0.5, attack: 0.07 }); this.puff({ from: 500, to: 260, time: 0.22, gain: 0.625, q: 0.8 }); break;
      case 'ready': this.puff({ from: 3200, to: 4600, time: 0.2, gain: 0.48, q: 3, attack: 0.09 }); this.clink({ pitch: 2300 * r, time: 0.2, gain: 0.105, at: 0.1 }); break;
      case 'slash': this.puff({ from: 1300 * r, to: 520, time: 0.19, gain: 2.7, q: 1.1, attack: 0.07 }); this.puff({ from: 5200, to: 3200, time: 0.15, gain: 0.288, q: 0.8, attack: 0.06 }); break;
      case 'kill': this.puff({ from: 2600, to: 420, time: 0.2, gain: 2.4, q: 0.7 }); this.tone({ from: 150, to: 46, time: 0.42, gain: 1.52 }); this.puff({ from: 900, to: 260, time: 0.55, gain: 0.88, q: 0.8, at: 0.09, attack: 0.03 }); this.clink({ pitch: 2050 * r, time: 0.7, gain: 0.112, at: 0.02 }); break;
      case 'knee': case 'eyes': case 'evade': case 'escape': this.puff({ from: 2300 * r, to: 480, time: 0.18, gain: 1.995, q: 0.8 }); this.tone({ from: 180, to: 70, time: 0.2, gain: 0.95 }); this.clink({ pitch: 1900 * r, time: 0.32, gain: 0.114, at: 0.01 }); break;
      case 'miss': this.puff({ from: 800, to: 500, time: 0.09, gain: 0.625, q: 3 }); break;
      case 'nohook': this.tone({ from: 240, to: 170, time: 0.05, gain: 0.256, type: 'square' }); break;
      case 'noburst': case 'noslash': this.puff({ from: 900, to: 500, time: 0.08, gain: 0.6, q: 2 }); break;
      case 'jump': this.puff({ from: 500, to: 900, time: 0.09, gain: 0.42 }); break;
      case 'land': this.puff({ from: 420, to: 140, time: 0.13, gain: Math.min(3, 0.4 + e.fall * 0.08), q: 0.7 }); break;
      case 'bump': this.puff({ from: 300, to: 120, time: 0.16, gain: 2, q: 0.8 }); break;
      case 'walljump': this.puff({ from: 600, to: 300, time: 0.1, gain: 0.875 }); break;
      case 'step': { const v = far(e.titan.pos, 75) * (e.heavy ? 1 : 0.55); if (v > 0.01) { this.tone({ from: 86 * r, to: 34, time: 0.55, gain: 1.1 * v }); this.puff({ from: 320, to: 90, time: 0.3, gain: 0.9 * v, q: 0.6 }); this.puff({ from: 240, to: 150, time: 0.9, gain: 0.25 * v, q: 0.6, at: 0.1, attack: 0.08 }); } break; }
      case 'attack': { const v = far(e.titan.pos, 45); if (e.kind === 'bite') { if (v > 0.01) { this.puff({ from: 240, to: 620, time: 0.5, gain: 0.85 * v, q: 1.4, attack: 0.35 }); this.tone({ from: 340, to: 120, time: 0.09, gain: 0.85 * v, type: 'triangle', at: 0.6 }); this.puff({ from: 2100, to: 700, time: 0.07, gain: 1.02 * v, q: 1.5, at: 0.6 }); } break; } if (v > 0.01) this.puff({ from: 160, to: 420, time: 0.42, gain: 0.935 * v, q: 1.2, attack: 0.18 }); break; }
      case 'grabbed': this.tone({ from: 120, to: 48, time: 0.4, gain: 1.26 }); this.puff({ from: 1300, to: 220, time: 0.22, gain: 1.54, q: 0.7 }); this.puff({ from: 420, to: 260, time: 0.5, gain: 0.49, q: 1.5, at: 0.12, attack: 0.1 }); break;
      case 'dead': this.puff({ from: 900, to: 90, time: 0.6, gain: 0.9, q: 0.7 }); this.tone({ from: 120, to: 38, time: 0.7, gain: 0.6 }); break;
    }
  }
  // The steady sounds follow what the player is doing.
  update(p, dead) {
    if (!this.ctx) return; const t = this.ctx.currentTime, set = (n, v, k = 0.06) => n.setTargetAtTime(v, t, k), s = dead ? 0 : clampv((p.speed - 9) / 42);
    const fast = clampv((p.speed - 20) / 40), reel = !dead && p.gas && p.hooked;
    set(this.wind.g.gain, 0.5 * s ** 1.3, 0.12); set(this.wind.b.frequency, 170 + 620 * fast, 0.12); set(this.gas.g.gain, dead || !p.gas ? 0 : 0.07); set(this.gas.b.frequency, 6200 + 2200 * fast);
    // Reeling: gear teeth, faster above 20 meters a second. It stops the moment you let go.
    set(this.winch.g.gain, reel ? 0.13 : 0, 0.025); set(this.winch.b.frequency, 4200 + 1900 * fast); set(this.teeth.frequency, 30 + 30 * fast); set(this.drum.g.gain, reel ? 0.09 : 0, 0.03); set(this.drum.b.frequency, 620 + 520 * fast);
  }
}

// One entry per sound, for the sound board: what it is and the event that plays it.
const at = (x = 0, z = -8) => ({ pos: V(x, 0, z), forward: V(0, 0, -1) }), here = () => V(0, 0, -6);
export const BOARD = [
  ['Left Hook Fires', { type: 'fire', side: 0 }], ['Right Hook Fires', { type: 'fire', side: 1 }], ['Hook Bites a Wall', { type: 'attach', side: 0, point: here() }], ['Hook Bites a Titan', { type: 'attach', point: here(), titan: at() }], ['Hook Lets Go', { type: 'release' }], ['Hook Out of Reach', { type: 'nohook' }],
  ['Burst', { type: 'burst' }], ['Burst Is Empty', { type: 'noburst' }], ['Blades Ready', { type: 'ready' }], ['Slash', { type: 'slash' }], ['Slash on the Ground', { type: 'noslash' }], ['Kill', { type: 'kill' }], ['Heel Cut', { type: 'knee' }], ['Eyes Cut', { type: 'eyes' }], ['Hand Cut', { type: 'evade' }], ['Break Free', { type: 'escape' }], ['Miss', { type: 'miss' }],
  ['Jump', { type: 'jump' }], ['Soft Landing', { type: 'land', fall: 4 }], ['Hard Landing', { type: 'land', fall: 30 }], ['Hit a Titan', { type: 'bump' }], ['Wall Jump', { type: 'walljump' }],
  ['Titan Step, Near', { type: 'step', titan: at() }], ['Titan Step, Far', { type: 'step', titan: at(0, -45) }], ['Titan Falls', { type: 'step', titan: at(), heavy: true }], ['Titan Reaches', { type: 'attack', kind: 'grab', titan: at() }], ['Titan Bites', { type: 'attack', kind: 'bite', titan: at() }], ['Grabbed', { type: 'grabbed' }], ['Death', { type: 'dead' }],
];
