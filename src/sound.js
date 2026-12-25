import { V } from './math.js';
// Sounds are made here from noise and simple tones, except the hooks, which layer short real recordings
// (audio/CREDITS.md). If those don't load, the made parts still play.
const CLIPS = ['air', 'blast', 'snap', 'thump', 'hammer', 'line', 'drag', 'clank', 'clonk', 'latch'];
// How the hook shot sounds: 'airy', 'heavy' or 'both'. All three are on the sound board.
const SHOT = 'both';
const clampv = (x) => Math.max(0, Math.min(1, x));
export class Sound {
  constructor(volume = 0.7) { this.volume = volume; this.ctx = null; this.clips = {}; this.files = typeof fetch === 'function' && typeof window !== 'undefined' ? CLIPS.map((n) => [n, fetch(new URL(`../audio/${n}.wav`, import.meta.url)).then((q) => (q.ok ? q.arrayBuffer() : null)).catch(() => null)]) : []; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.out = c.createGain(); this.out.gain.value = this.volume; const comp = c.createDynamicsCompressor(); this.out.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(0, Math.random()); return { b, g }; };
    this.wind = loop('lowpass', 160, 0.6); this.gas = loop('bandpass', 2600, 0.5);
    // Reeling: rushing air over the low rumble of the drum, and a real reel running, which speeds up with you.
    this.rush = loop('bandpass', 1500, 0.4); this.drum = loop('lowpass', 210, 0.8);
    this.reel = c.createGain(); this.reel.gain.value = 0; this.reelTone = c.createBiquadFilter(); this.reelTone.type = 'lowpass'; this.reelTone.frequency.value = 3200; this.reelTone.connect(this.reel).connect(this.out);
    this.ready = Promise.all(this.files.map(async ([n, f]) => { const data = await f; if (data) try { this.clips[n] = await c.decodeAudioData(data.slice(0)); } catch { /* the made parts still play */ } })).then(() => { if (!this.clips.drag) return; const q = this.reelRun = c.createBufferSource(); q.buffer = this.clips.drag; q.loop = true; q.connect(this.reelTone); q.start(); });
    this.cable = [null, null];
  }
  setVolume(v) { this.volume = v; if (this.ctx) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }
  pause() { if (this.ctx) this.ctx.suspend(); }
  hush() { if (this.ctx) for (const l of [this.wind, this.gas, this.rush, this.drum, { g: this.reel }]) l.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); }
  // A burst of filtered noise that sweeps from one pitch to another.
  puff({ from, to = from, time, gain, q = 1, type = 'bandpass', at = 0, attack = 0.004 }) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(from, t); b.frequency.exponentialRampToValueAtTime(to, t + time);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(gain * 0.04, t + time); g.gain.linearRampToValueAtTime(0, t + time + 0.04); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + time + 0.05);
  }
  // Part of a recording. `low` cuts what's above it, `high` what's below. `into` lets a cable's sound be cut short.
  clip(name, { gain, rate = 1, at = 0, from = 0, time = 9, attack = 0.001, low = 16000, high = 20, into = this.out }) {
    const buf = this.clips[name]; if (!buf) return; const c = this.ctx, t = c.currentTime + at, len = Math.min(time, (buf.duration - from) / rate), s = c.createBufferSource(), l = c.createBiquadFilter(), h = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; s.playbackRate.value = rate; l.type = 'lowpass'; l.frequency.value = low; h.type = 'highpass'; h.frequency.value = high; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.setValueAtTime(gain, t + Math.max(attack, len * 0.35)); g.gain.linearRampToValueAtTime(0.0001, t + len);
    s.connect(l).connect(h).connect(g).connect(into); s.start(t, from); s.stop(t + len + 0.02);
  }
  // Where a cable's own sound goes, off to its side. Kept so the bite can cut it short.
  run(side) { const c = this.ctx, stop = c.createGain(), pan = c.createStereoPanner(); pan.pan.value = side ? 0.35 : -0.35; stop.connect(pan).connect(this.out); this.cable[side || 0] = stop.gain; return stop; }
  // The shot: the bang and the air at once, then the cable rushing out under the hiss.
  shoot(kind, side, r) {
    // When both hooks fire at once the second is half as loud. The airy shot is evened out with the others.
    const now = this.ctx.currentTime, pair = now - (this.shotAt ?? -9) < 0.06, loud = 1.6 * (kind === 'airy' ? 0.85 : 1) * (pair ? 0.5 : 1); this.shotAt = now;
    const into = this.run(side), c = (name, o) => this.clip(name, { ...o, gain: o.gain * loud });
    if (kind === 'airy') {
      c('snap', { gain: 0.5, rate: 0.9 * r }); c('thump', { gain: 1, rate: 0.9 * r }); c('air', { gain: 1, rate: 0.85 * r, from: 0.1 }); c('blast', { gain: 0.3, rate: 0.62 * r, from: 0.03, low: 5200 });
      c('air', { gain: 0.3, rate: 0.55 * r, at: 0.1, attack: 0.08, into }); this.puff({ from: 420, to: 160, time: 0.28, gain: 1.4, q: 0.5, type: 'lowpass', attack: 0.002 });
    } else if (kind === 'heavy') {
      c('snap', { gain: 1.3, rate: 0.7 * r, low: 5000 }); c('thump', { gain: 2, rate: 0.72 * r }); c('clank', { gain: 0.4, rate: 0.85 * r, from: 0.08 }); c('hammer', { gain: 0.4, rate: 0.8 * r, at: 0.03, time: 0.3, low: 3800 });
      c('drag', { gain: 0.5, rate: 0.75 * r, at: 0.05, from: 0.3, time: 0.62, low: 3600, into }); this.puff({ from: 260, to: 90, time: 0.3, gain: 2, q: 0.6, type: 'lowpass', attack: 0.002 });
    } else {
      c('snap', { gain: 1, rate: 0.8 * r, low: 6500 }); c('thump', { gain: 1.6, rate: 0.8 * r }); c('air', { gain: 0.8, rate: 0.8 * r, from: 0.11 }); c('clank', { gain: 0.2, rate: 1.05 * r, from: 0.08 });
      c('line', { gain: 0.28, rate: 0.5 * r, at: 0.05, time: 0.62, attack: 0.05, low: 4800, into }); c('hammer', { gain: 0.18, rate: 0.7 * r, at: 0.05, low: 2200, into }); this.puff({ from: 320, to: 110, time: 0.3, gain: 1.8, q: 0.6, type: 'lowpass', attack: 0.002 });
    }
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
      case 'fire': this.cutCable(e.side); if (e.shot !== 'old') { this.shoot(e.shot || SHOT, e.side, r); break; } this.puff({ from: 5200 * r, to: 2600, time: 0.07, gain: 2.175, q: 0.7, attack: 0.002 }); this.clink({ pitch: 1250 * r, time: 0.09, gain: 0.29 }); this.puff({ from: 7500, to: 6000, time: 0.3, gain: 0.58, type: 'highpass', q: 0.5 }); this.cable[e.side || 0] = this.whir({ from: 4000 * r, to: 6200 * r, teeth: [150, 70], time: 0.6, gain: 1.45, side: e.side }); break;
      case 'attach': { const v = 0.4 + 0.6 * far(e.point, 90); this.cutCable(e.side); if (e.titan) { this.puff({ from: 1500 * r, to: 320, time: 0.13, gain: 2.688 * v, q: 0.9 }); this.tone({ from: 170, to: 80, time: 0.12, gain: 1.176 * v }); this.clip('clonk', { gain: 0.35 * v, rate: 0.6 * r, low: 2500 }); } else { this.clip('clonk', { gain: 1.4 * v, rate: 0.72 * r }); this.clip('clank', { gain: 0.45 * v, rate: 0.8 * r, from: 0.1, time: 0.3 }); this.clip('thump', { gain: 0.6 * v, rate: 0.75 * r }); this.puff({ from: 1900 * r, to: 700, time: 0.12, gain: 1.3 * v, q: 0.6, attack: 0.002 }); this.puff({ from: 900, to: 400, time: 0.22, gain: 0.35 * v, at: 0.05, q: 0.6 }); } break; }
      case 'release': { this.cutCable(e.side); const into = this.run(e.side); this.clip('snap', { gain: 0.3, rate: 0.7 * r, low: 3500 }); this.clip('line', { gain: 0.32, rate: 0.55 * r, time: 0.36, attack: 0.1, low: 4600, into }); this.puff({ from: 700, to: 1300, time: 0.34, gain: 0.35, q: 0.5, attack: 0.2 }); this.clip('latch', { gain: 0.5, rate: 1.1 * r, at: 0.33 }); this.clip('clonk', { gain: 0.3, rate: 0.8 * r, at: 0.34 }); break; }
      case 'burst': this.puff({ from: 2500, to: 4300, time: 0.44, gain: 1.1, q: 0.5, attack: 0.07 }); this.puff({ from: 500, to: 260, time: 0.22, gain: 0.625, q: 0.8 }); break;
      case 'ready': this.puff({ from: 3200, to: 4600, time: 0.2, gain: 0.48, q: 3, attack: 0.09 }); this.clink({ pitch: 2300 * r, time: 0.2, gain: 0.105, at: 0.1 }); break;
      case 'slash': this.puff({ from: 1300 * r, to: 520, time: 0.19, gain: 2.7, q: 1.1, attack: 0.07 }); this.puff({ from: 5200, to: 3200, time: 0.15, gain: 0.288, q: 0.8, attack: 0.06 }); break;
      case 'kill': this.puff({ from: 2600, to: 420, time: 0.2, gain: 2.4, q: 0.7 }); this.tone({ from: 150, to: 46, time: 0.42, gain: 1.52 }); this.puff({ from: 900, to: 260, time: 0.55, gain: 0.88, q: 0.8, at: 0.09, attack: 0.03 }); this.clink({ pitch: 2050 * r, time: 0.7, gain: 0.112, at: 0.02 }); break;
      case 'knee': case 'eyes': case 'evade': case 'escape': this.puff({ from: 2300 * r, to: 480, time: 0.18, gain: 1.995, q: 0.8 }); this.tone({ from: 180, to: 70, time: 0.2, gain: 0.95 }); this.clink({ pitch: 1900 * r, time: 0.32, gain: 0.114, at: 0.01 }); break;
      case 'miss': this.puff({ from: 800, to: 500, time: 0.12, gain: 2.6, q: 2 }); break;
      case 'nohook': this.tone({ from: 240, to: 170, time: 0.07, gain: 0.5, type: 'triangle' }); this.puff({ from: 700, to: 400, time: 0.05, gain: 1.6, q: 1.5 }); break;
      case 'noburst': case 'noslash': this.puff({ from: 900, to: 500, time: 0.1, gain: 2.6, q: 1.5 }); break;
      case 'jump': this.puff({ from: 500, to: 900, time: 0.12, gain: 1.8 }); break;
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
    set(this.wind.g.gain, 0.5 * s ** 1.3, 0.12); set(this.wind.b.frequency, 170 + 620 * fast, 0.12); set(this.gas.g.gain, dead || !p.gas ? 0 : 0.1); set(this.gas.b.frequency, 2300 + 900 * fast);
    // It stops the moment you let go.
    set(this.reel.gain, reel ? 0.17 + 0.13 * fast : 0, 0.025); set(this.reelTone.frequency, 2600 + 2600 * fast); if (this.reelRun) set(this.reelRun.playbackRate, 0.62 + 0.6 * fast, 0.1);
    set(this.rush.g.gain, reel ? 0.07 + 0.07 * fast : 0, 0.03); set(this.rush.b.frequency, 1300 + 1300 * fast); set(this.drum.g.gain, reel ? 0.24 + 0.14 * fast : 0, 0.03); set(this.drum.b.frequency, 180 + 120 * fast);
  }
}

// One entry per sound, for the sound board: what it is and the event that plays it.
const at = (x = 0, z = -8) => ({ pos: V(x, 0, z), forward: V(0, 0, -1) }), here = () => V(0, 0, -6);
export const BOARD = [
  ['Hook Shot 1: Airy', { type: 'fire', side: 0, shot: 'airy' }], ['Hook Shot 2: Heavy', { type: 'fire', side: 0, shot: 'heavy' }], ['Hook Shot 3: In Between, in the Game Now', { type: 'fire', side: 0, shot: 'both' }], ['Old Hook Shot', { type: 'fire', side: 0, shot: 'old' }],
  ['Left Hook Fires', { type: 'fire', side: 0 }], ['Right Hook Fires', { type: 'fire', side: 1 }], ['Hook Bites a Wall', { type: 'attach', side: 0, point: here() }], ['Hook Bites a Titan', { type: 'attach', point: here(), titan: at() }], ['Hook Lets Go', { type: 'release' }], ['Hook Out of Reach', { type: 'nohook' }],
  ['Burst', { type: 'burst' }], ['Burst Is Empty', { type: 'noburst' }], ['Blades Ready', { type: 'ready' }], ['Slash', { type: 'slash' }], ['Slash on the Ground', { type: 'noslash' }], ['Kill', { type: 'kill' }], ['Heel Cut', { type: 'knee' }], ['Eyes Cut', { type: 'eyes' }], ['Hand Cut', { type: 'evade' }], ['Break Free', { type: 'escape' }], ['Miss', { type: 'miss' }],
  ['Jump', { type: 'jump' }], ['Soft Landing', { type: 'land', fall: 4 }], ['Hard Landing', { type: 'land', fall: 30 }], ['Hit a Titan', { type: 'bump' }], ['Wall Jump', { type: 'walljump' }],
  ['Titan Step, Near', { type: 'step', titan: at() }], ['Titan Step, Far', { type: 'step', titan: at(0, -45) }], ['Titan Falls', { type: 'step', titan: at(), heavy: true }], ['Titan Reaches', { type: 'attack', kind: 'grab', titan: at() }], ['Titan Bites', { type: 'attack', kind: 'bite', titan: at() }], ['Grabbed', { type: 'grabbed' }], ['Death', { type: 'dead' }],
];
