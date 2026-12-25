// All sound is made here, on the shift's own beat. Every self you add brings an instrument.
import { BEAT, TICK } from './sim.js';
const N = m => 440 * 2 ** ((m - 69) / 12), BARS = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]];
const TUNE = [76, 0, 72, 74, 76, 0, 79, 0, 77, 0, 72, 0, 69, 72, 0, 0, 79, 0, 76, 0, 72, 74, 76, 0, 74, 0, 71, 0, 67, 71, 74, 0];
export class Sound {
  on() { try { if (!this.ac) { const a = this.ac = new (window.AudioContext || window.webkitAudioContext)(); this.out = a.createGain(); const c = a.createDynamicsCompressor(); this.out.connect(c); c.connect(a.destination); const n = this.noise = a.createBuffer(1, a.sampleRate, a.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } this.out.gain.value = .5; this.ac.resume(); } catch { this.ac = null; } }
  off() { if (this.ac) this.out.gain.value = 0; }
  listen(p, cam) { this.ear = p; this.cam = cam; }
  dest(at) { if (!at || !this.ear) return this.out; const x = at[0] - this.ear.x, y = at[1] - this.ear.y, z = at[2] - this.ear.z, e = this.cam.matrixWorld.elements, d = Math.hypot(x, y, z) || 1, p = this.ac.createStereoPanner(), g = this.ac.createGain(); p.pan.value = (x * e[0] + y * e[1] + z * e[2]) / d * .7; g.gain.value = 1 / (.6 + d * .4); p.connect(g); g.connect(this.out); return p; }
  tone(f, dur, { type = 'sine', vol = .2, to = f, delay = 0, at, a = .004 } = {}) { if (!this.ac) return; const t = this.ac.currentTime + delay, o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(this.dest(at)); o.start(t); o.stop(t + dur + .02); }
  hiss(dur, f, { vol = .2, q = 1, to = f, delay = 0, at, type = 'bandpass' } = {}) { if (!this.ac) return; const t = this.ac.currentTime + delay, s = this.ac.createBufferSource(), b = this.ac.createBiquadFilter(), g = this.ac.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b); b.connect(g); g.connect(this.dest(at)); s.start(t, Math.random() * .5); s.stop(t + dur + .02); }
  beat(tick, who) {
    if (!this.ac || tick % (BEAT / 2)) return; const e = tick / (BEAT / 2), b = e >> 1, bar = BARS[(b >> 2) % 4], on = e % 2 === 0;
    if (on) this.tone(b % 4 ? 1100 : 1650, .04, { type: 'square', vol: .035 });
    if (who[0] && (e % 8 === 0 || e % 8 === 3 || e % 8 === 6)) this.tone(N(bar[0]), .42, { type: 'triangle', vol: .3 });
    if (who[1]) { this.hiss(.05, 7000, { vol: on ? .05 : .09, type: 'highpass' }); if (e % 8 === 4) this.hiss(.14, 1700, { vol: .16 }); if (e % 8 === 0) this.tone(110, .16, { to: 45, vol: .35 }); }
    if (who[2]) { const m = TUNE[e % 32]; if (m) { this.tone(N(m), .5, { vol: .13 }); this.tone(N(m) * 4, .08, { vol: .04 }); } }
    if (who[3] && !on) for (const m of bar.slice(1)) this.tone(N(m), .13, { type: 'sawtooth', vol: .03 });
  }
  count(last) { this.tone(last ? 1320 : 880, .12, { type: 'triangle', vol: .3 }); }
  bell() { for (const [f, v] of [[1, .25], [2.4, .12], [3.8, .07]]) this.tone(620 * f, 1.3 / f, { vol: v }); }
  rewind() { this.tone(1400, .8, { type: 'sawtooth', to: 120, vol: .05 }); this.hiss(.8, 3000, { to: 300, vol: .1 }); }
  miss() { this.tone(330, .25, { type: 'triangle', vol: .2 }); this.tone(262, .45, { type: 'triangle', vol: .2, delay: .22 }); }
  play(type, e, at) {
    const s = this; ({ strike: () => { s.tone(900 + e.n * 220, .35, { type: 'triangle', vol: .3, at }); s.tone(2700 + e.n * 300, .2, { vol: .12, at }); s.hiss(.05, 4000, { vol: .3, at }); }, tap: () => s.tone(e.iou ? 500 : 800, .07, { type: 'triangle', vol: .1, at }), made: () => [0, 4, 7].forEach((n, i) => s.tone(N(76 + n), .5, { vol: .13, delay: .06 * i, at })), glazed: () => [0, 7, 12].forEach((n, i) => s.tone(N(79 + n), .5, { vol: .1, delay: .05 * i, at })),
      grab: () => s.tone(e.iou ? 300 : 420, .07, { vol: .14, to: 600, at }), catch: () => { s.hiss(.05, 1200, { vol: .3, at }); s.tone(520, .1, { to: 780, vol: .18, at }); }, throw: () => s.hiss(.25, 500, { to: 1800, vol: .14, at }), put: () => s.tone(220, .08, { to: 120, type: 'triangle', vol: .2, at }), land: () => { s.tone(260, .12, { to: 120, type: 'triangle', vol: .3, at }); s.hiss(.05, 900, { vol: .2, at }); },
      iou: () => { s.tone(740, .12, { vol: .1, at }); s.tone(554, .2, { vol: .1, delay: .1, at }); }, paid: () => { s.tone(554, .1, { vol: .15, at }); s.tone(1108, .3, { vol: .15, delay: .08, at }); }, key: () => { s.tone(150, .18, { type: 'square', to: 80, vol: .16, at }); s.tone(1400, .06, { type: 'square', vol: .07, at }); }, hold: () => s.hiss(.03, 2500, { vol: .15, at }), pump: () => s.hiss(.35, 350, { to: 900, vol: .4, at }),
      lidopen: () => s.tone(180, .25, { type: 'triangle', to: 320, vol: .2, at }), lidshut: () => { s.tone(120, .2, { type: 'square', to: 60, vol: .14, at }); s.tone(900, .25, { vol: .06, at }); }, bonk: () => { s.tone(420, .3, { type: 'triangle', to: 400, vol: .3, at }); s.tone(1130, .3, { vol: .1, at }); }, spit: () => { s.tone(120, .3, { type: 'sawtooth', to: 260, vol: .14, at }); s.hiss(.2, 600, { vol: .25, at }); }, fed: () => { s.hiss(.5, 400, { to: 1500, vol: .3, at }); s.tone(N(69), .4, { vol: .16, at }); }, smash: () => s.hiss(.2, 2600, { to: 900, vol: .25, at }), drop: () => s.tone(300, .12, { type: 'square', to: 160, vol: .08, at }),
      notready: () => { s.tone(140, .3, { type: 'sawtooth', vol: .12 }); s.tone(133, .3, { type: 'sawtooth', vol: .12 }); }, press: () => s.tone(500, .07, { type: 'triangle', to: 800, vol: .2 }), five: () => { s.hiss(.07, 1800, { vol: .8, at }); [0, 4, 7, 12].forEach((n, i) => s.tone(N(72 + n), .4, { vol: .13, delay: .05 * i })); },
      launch: () => { s.hiss(2.2, 200, { to: 2400, vol: .5 }); s.tone(70, 1.5, { type: 'sawtooth', to: 600, vol: .14 }); [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => s.tone(N(69 + n - 9), .9, { type: 'triangle', vol: .14, delay: .35 + .09 * i })); } })[type]?.();
  }
}
