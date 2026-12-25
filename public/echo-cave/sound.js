// Every sound is made here from oscillators and noise. Positions are in the world; pass a field and it is heard from the last corner it came round.
import { Field, open, sees, cellAt } from './cave.js';
let ctx, dry, wet, master, noiseBuf; const ear = { x: 0, y: 0, z: 0 };
export const audio = { get on() { return !!ctx; }, muted: false };
export function start() {
  if (ctx) { ctx.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC();
  master = ctx.createGain(); master.gain.value = audio.muted ? 0 : .9; const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; master.connect(comp).connect(ctx.destination);
  dry = ctx.createGain(); dry.connect(master); wet = ctx.createGain(); wet.gain.value = .55;
  const n = ctx.sampleRate * 3.6 | 0, ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n, k = .55 - .47 * t; l += k * (Math.random() * 2 - 1 - l); d[i] = l * Math.pow(1 - t, 2.6) * (i < 900 ? i / 900 : 1); } for (const e of [.043, .071, .113, .167]) d[(e * (1 + c * .07)) * ctx.sampleRate | 0] += .5; }
  const conv = ctx.createConvolver(); conv.buffer = ir; wet.connect(conv).connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const lo = src(0, 'brown'), g = ctx.createGain(); g.gain.value = .05; lo.connect(g).connect(master); lo.start(); // the cave's own breath
}
export function mute(v) { audio.muted = v; if (ctx) master.gain.setTargetAtTime(v ? 0 : .9, ctx.currentTime, .05); }
export function pause(v) { if (ctx) v ? ctx.suspend() : ctx.resume(); }
export function listener(p, f, u) {
  ear.x = p.x; ear.y = p.y; ear.z = p.z; if (!ctx) return; const L = ctx.listener, t = ctx.currentTime + .02;
  if (L.positionX) { for (const [k, v] of [['positionX', p.x], ['positionY', p.y], ['positionZ', p.z], ['forwardX', f.x], ['forwardY', f.y], ['forwardZ', f.z], ['upX', u.x], ['upY', u.y], ['upZ', u.z]]) L[k].linearRampToValueAtTime(v, t); }
  else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
}
function src(off, kind) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; if (kind === 'brown') { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 90; s.connect(f); return { connect: a => f.connect(a), start: () => s.start() }; } return s; }
function place(pos, gain, send, field) { // returns the node to play into
  const g = ctx.createGain(); g.gain.value = gain; let p = pos, far = 0;
  if (pos && field) { const i = cellAt(ear.x, ear.z); if (field.g[i] < 900 && field.sd[i] > 0) { far = field.sd[i]; p = { x: field.sx[i], y: pos.y, z: field.sz[i] }; } }
  let out = g; const hidden = far > 0 || pos && !field && !sees(open, pos.x, pos.z, ear.x, ear.z, .8);
  if (hidden) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(450, 2600 - far * 90); g.connect(f); out = f; g.gain.value *= 1 / (1 + far * .07); }
  if (p) { const n = ctx.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = 1.6; n.rolloffFactor = .9; n.positionX ? (n.positionX.value = p.x, n.positionY.value = p.y, n.positionZ.value = p.z) : n.setPosition(p.x, p.y, p.z); out.connect(n).connect(dry); } else out.connect(dry);
  const s = ctx.createGain(), d = pos ? Math.hypot(pos.x - ear.x, pos.z - ear.z) : 0; s.gain.value = send / (1 + d * .06); out.connect(s).connect(wet); return g;
}
function tone(out, f, dur, vol, { type = 'sine', at = 0, to = f, attack = .003 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(1e-4, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .05);
}
function hiss(out, f, q, dur, vol, { at = 0, type = 'bandpass', to = f, attack = .002 } = {}) {
  const t = ctx.currentTime + at, s = src(), b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = type; b.frequency.setValueAtTime(f, t); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + dur); b.Q.value = q;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(1e-4, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 1.8); s.stop(t + dur + .05);
}
const R = (a, b) => a + Math.random() * (b - a);
const bank = {
  pebble(p, v, f) { const o = place(p, .25 + .6 * v, .5, f), k = R(1700, 2700); hiss(o, k, 3, .05, 1.2); tone(o, k * .8, .09, .5); tone(o, k * 1.9, .05, .25); tone(o, 210, .06, .4); },
  splash(p, v, f) { const o = place(p, .3 + .5 * v, .5, f); hiss(o, 900, .8, .35, .8, { to: 350 }); for (let i = 0; i < 4; i++) tone(o, R(400, 700), .09, .3, { at: .05 + i * R(.04, .08), to: R(900, 1500) }); },
  clap(p, v, f) { const o = place(p, 1, .9, f); for (const a of [0, .009, .017]) hiss(o, R(1000, 1500), 1.1, .07, 1.3, { at: a }); hiss(o, 1200, .7, .16, .5, { at: .02 }); },
  step(p, v) { const o = place(p, .1 + .22 * v, .25); hiss(o, 260, .8, .1, 1.1, { type: 'lowpass' }); hiss(o, R(1800, 3000), 1.5, .06, .28, { at: .02 }); },
  drip(p, v) { const o = place(p, .32, .9), k = R(700, 1250); tone(o, k, .09, .5, { to: k * 1.7 }); tone(o, k * 1.5, .06, .2, { at: .05, to: k * 2.3 }); },
  crystal(p, v, f, note) { const o = place(p, .25 + .55 * v, .9, f); for (const [m, a, d] of [[1, .5, 5.5], [2.01, .28, 4], [2.76, .2, 2.6], [5.4, .11, 1.3], [8.9, .05, .6]]) { tone(o, note * m, d, a); tone(o, note * m * 1.004, d * .8, a * .5); } hiss(o, 5000, 1, .03, .4); },
  answer(p, v, f, note) { const o = place(p, .16 * v + .03, 1); tone(o, note * 2, 2.2, .5, { attack: .12 }); tone(o, note * 4.02, 1.4, .16, { attack: .08 }); },
  click(p, v, f) { const o = place(p, .95, .8, f); let t = 0; for (let i = 0; i < 9; i++) { hiss(o, 1500 - i * 95, 5, .035, 1.5, { at: t }); tone(o, 340 - i * 18, .03, .5, { at: t, type: 'square' }); t += .075 - i * .0062; } },
  tick(p, v) { const o = place(p, .2 * v, .3); hiss(o, R(2200, 3400), 6, .03, 1.3); tone(o, R(140, 190), .03, .35); },
  perk(p, v, f) { const o = place(p, .5, .7, f); hiss(o, 300, 2, .8, .7, { to: 900, attack: .5 }); tone(o, 86, .9, .4, { to: 118, attack: .3, type: 'triangle' }); },
  hunt(p, v, f) { const o = place(p, 1, .9, f); for (const k of [1, 1.03, 1.51]) tone(o, 190 * k, 1.5, .22, { type: 'sawtooth', to: 74 * k, attack: .05 }); hiss(o, 2600, 1.2, 1.1, .5, { to: 500, attack: .04 }); },
  caught() { const o = place(null, .9, .8); tone(o, 120, 1.8, .8, { to: 26 }); hiss(o, 1400, .8, .7, .8, { to: 90 }); },
  unseen() { const o = place(null, .1, .6); tone(o, 146.8, 1.5, .5, { attack: .4 }); tone(o, 220, 1.5, .3, { attack: .5 }); },
  heart() { const o = place(null, .5, 0); tone(o, 62, .16, .9, { to: 38 }); tone(o, 54, .16, .7, { at: .2, to: 34 }); },
  rumble(p, v, f) { const o = place(p, 1, .8, f); hiss(o, 150, .8, 6.2, 2.4, { type: 'lowpass', attack: .5 }); for (let i = 0; i < 26; i++) hiss(o, R(300, 1400), 3, .1, R(.2, .8), { at: R(0, 5.6) }); },
  dawn() { const o = place(null, .28, .9); [146.8, 220, 293.7, 370, 440, 587.3].forEach((f, i) => tone(o, f, 9, .22, { at: i * .35, attack: 1.6, type: 'triangle' })); },
};
export function play(name, pos, vol = 1, field, extra) { if (ctx && ctx.state === 'running') bank[name](pos && { x: pos.x, y: pos.y, z: pos.z }, vol, field, extra); }
let fall; const ff = new Field();
export function waterfall(p) { if (!ctx) return; if (!fall) { const s = src(), b = ctx.createBiquadFilter(); b.type = 'lowpass'; const g = ctx.createGain(); g.gain.value = 0; s.connect(b).connect(g); const n = ctx.createPanner(); n.panningModel = 'HRTF'; n.rolloffFactor = 0; g.connect(n).connect(dry); s.start(); fall = { b, g, n }; ff.run(p.x, p.z); }
  const i = cellAt(ear.x, ear.z), d = Math.min(ff.g[i], 60), t = ctx.currentTime, q = ff.sd[i] > 0 ? { x: ff.sx[i], z: ff.sz[i] } : p; fall.g.gain.setTargetAtTime(d > 34 ? 0 : .5 / (1 + (d / 5) ** 2), t, .2); fall.b.frequency.setTargetAtTime(Math.max(250, 3600 - d * 170), t, .2);
  if (fall.n.positionX) { fall.n.positionX.setTargetAtTime(q.x, t, .2); fall.n.positionY.setTargetAtTime(p.y, t, .2); fall.n.positionZ.setTargetAtTime(q.z, t, .2); } }
