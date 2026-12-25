// Scripted hands. They make the crew you see on the title screen, and they prove in the tests
// that every shift can be finished by separate people who never see each other.
import { LEVELS, Sim, padFrame, handleAt, FRAME, BEAT, MOUTH, TOP } from './sim.js';

const ease = x => x * x * (3 - 2 * x), mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const ax = (i, a) => { const q = [0, 0, 0, Math.cos(a / 2)]; q[i] = Math.sin(a / 2); return q; };
/** A hand turned to pad angle a, with its thumb side tipped: 0 straight up, 1 level with the bench. */
export const handQuat = (a, tilt) => mul(ax(1, a), ax(0, Math.PI / 2 * (1 - tilt)));
export function writeFrame(f, head, hq, hands) { f.set(head, 0); f.set(hq, 3); hands.forEach((h, i) => { f.set(h.p, 7 + i * 8); f.set(h.q, 10 + i * 8); f[14 + i * 8] = h.grip ? 1 : 0; }); return f; }

class Hand {
  constructor(bot, side) { this.b = bot; this.t = 0; this.home = [side * .24, TOP + .1, -.2]; this.k = [{ t: 0, p: this.home, g: 0, tilt: .45, lin: 0 }]; }
  get last() { return this.k[this.k.length - 1]; }
  key(p, beats, o = {}) { const l = this.last; this.t += beats; this.k.push({ t: this.t, p, g: o.g ?? l.g, tilt: o.tilt ?? l.tilt, lin: o.lin || 0 }); return this; }
  go(p, beats = 1, o) { return this.key(p, beats, o); }
  until(beat) { if (beat > this.t) this.key(this.last.p, beat - this.t); return this; }
  grip(g = 1) { return this.key(this.last.p, .1, { g }); }
  rest(beats = 1) { return this.key(this.home, beats, { g: 0, tilt: .45 }); }
  at(kind, v = 0) { return handleAt(this.b.def.parts.find(p => p.kind === kind), v); }
  take(kind, beats = 1) { const p = this.at(kind); this.go([p[0], p[1] + .13, p[2] + .04], beats * .7).go(p, beats * .3); return this.grip().go([p[0], p[1] + .16, p[2] + .08], .5); }
  pull(kind, beats = .7) { for (let i = 1; i <= 5; i++) this.key(this.at(kind, i / 5), beats / 5, { lin: 1 }); return this; }
  /** Swing toward a point in the room and let go on the way. */
  toss(world) {
    const t = this.b.f.in(world), a = [this.last.p[0] * .6, TOP + .3, -.12], d = [t[0] - a[0], 0, t[2] - a[2]], l = Math.hypot(d[0], d[2]), u = [d[0] / l, .5, d[2] / l], on = s => a.map((x, i) => x + u[i] * s);
    return this.go(a, .6, { tilt: .2 }).key(on(.2), .22, { lin: 1 }).key(on(.23), .04, { lin: 1, g: 0 }).key(on(.36), .2, { lin: 1 }).rest(.8);
  }
  strike(n = 3) { const a = this.at('anvil'), up = [a[0], a[1] + .3, a[2] + .16], dn = [a[0], a[1] + .02, a[2] + .2]; for (let i = 0; i < n; i++) this.go(up, .55, { tilt: .2 }).go(dn, .25, { tilt: 1, lin: 1 }).go(dn, .1); return this.go(up, .5, { tilt: .3 }); }
  hang() { const p = this.at('rest'); return this.go([p[0], p[1] + .12, p[2]], .6).go(p, .3).go(p, .3).grip(0).rest(.8); }
  pump(n) { this.go(this.at('pump'), 1).grip(); for (let i = 0; i < n; i++) this.go(this.at('pump', 1), .5).go(this.at('pump', 0), .5); return this; }
  sample(beat) {
    let i = 1; while (i < this.k.length - 1 && this.k[i].t < beat) i++;
    const a = this.k[i - 1], b = this.k[i] || a; if (beat >= b.t) return { p: b.p, g: b.g, tilt: b.tilt };
    let x = (beat - a.t) / (b.t - a.t); if (!b.lin) x = ease(x);
    return { p: a.p.map((v, j) => v + (b.p[j] - v) * x), g: a.g, tilt: a.tilt + (b.tilt - a.tilt) * x };
  }
}
export class Bot {
  constructor(level, pad) { this.level = level; this.pad = pad; this.def = level.pads[pad]; this.f = padFrame(this.def.a); this.l = new Hand(this, -1); this.r = new Hand(this, 1); }
  spot(pad, kind) { const d = this.level.pads[pad]; return padFrame(d.a).out(handleAt(d.parts.find(p => p.kind === kind), 0)); }
  track(ticks = this.level.beats * BEAT) {
    const out = new Float32Array(ticks * FRAME); let look = [0, TOP, -.4];
    for (let t = 0; t < ticks; t++) {
      const b = t / BEAT, hs = [this.l.sample(b), this.r.sample(b)], m = hs.map(h => Math.hypot(h.p[0], h.p[2])), k = m[1] >= m[0] ? 1 : 0;
      look = look.map((x, i) => x + (hs[k].p[i] - x) * .04);
      const yaw = Math.atan2(-look[0], .55) * .7, bob = Math.sin(b * Math.PI * 2) * .008;
      const head = this.f.out([look[0] * .25, 1.58 + bob, -.02 + look[2] * .1]);
      writeFrame(out.subarray(t * FRAME, (t + 1) * FRAME), head, mul(ax(1, this.f.a + yaw), ax(0, -.32)), hs.map(h => ({ p: this.f.out(h.p), q: handQuat(this.f.a, h.tilt), grip: h.g })));
    }
    return out;
  }
}
/** One worked answer for each shift, written the way two people would agree it: by the beat. */
export const SCRIPTS = [
  l => [0, 1].map(i => { const b = new Bot(l, i), h = i ? b.l : b.r; h.go(h.at('key'), 1.5).grip().until(7.2).pull('key', .8).until(9).grip(0).rest(); return b; }),
  l => { const a = new Bot(l, 0), b = new Bot(l, 1); a.r.go(a.r.at('lid'), 1.5).grip().pull('lid').until(16).grip(0).rest(); b.r.until(2.5); for (let i = 0; i < 3; i++) b.r.take('crate').toss(MOUTH); return [a, b]; },
  l => { const [a, b, c] = [0, 1, 2].map(i => new Bot(l, i)); a.r.until(1).take('crate').toss(a.spot(1, 'anvil')); b.r.until(1).take('rest').until(6).strike(3).hang(); b.l.until(11).take('anvil').toss(MOUTH); c.l.until(8).go(c.l.at('lid'), 1).grip().pull('lid').until(20).grip(0).rest(); return [a, b, c]; },
  l => { const a = new Bot(l, 0), b = new Bot(l, 1); a.l.until(1).take('crate').toss(a.spot(1, 'anvil')); a.r.until(18).take('glaze').toss(MOUTH); b.r.until(1).take('rest').until(6).strike(3).hang(); b.l.until(11).take('anvil').toss(b.spot(0, 'glaze')); return [a, b]; },
  l => { const [a, b, c] = [0, 1, 2].map(i => new Bot(l, i)); for (const [x, p, k] of [[a, a.l, a.r], [c, c.r, c.l]]) { p.pump(20); k.until(12).go(k.at('key'), 1).grip().until(16.2).pull('key', .8).until(19).grip(0).rest(); } b.l.go(b.l.at('lid'), 1).grip().pull('lid').until(12).grip(0).rest(); b.r.until(3).take('crate').toss(MOUTH).take('crate').toss(MOUTH); return [a, b, c]; },
  l => { const [a, b, c] = [0, 1, 2].map(i => new Bot(l, i));
    a.r.take('rest').until(4).strike(3).toss(a.spot(2, 'rest')); a.l.take('crate').go(a.l.at('anvil'), .6).go(a.l.at('anvil'), .3).grip(0).rest(.6).until(8.5).take('anvil').toss(a.spot(1, 'glaze'));
    b.r.until(14).take('glaze').toss(MOUTH).until(27).take('glaze').toss(MOUTH);
    c.r.until(9).take('crate').go(c.r.at('anvil'), .6).go(c.r.at('anvil'), .3).grip(0).rest(.6); c.l.until(13).take('rest').until(16).strike(3).hang(); c.r.until(21).take('anvil').toss(c.spot(1, 'glaze')); return [a, b, c]; },
  l => { const [a, b, c, d] = [0, 1, 2, 3].map(i => new Bot(l, i)); a.l.until(1).take('crate').toss(a.spot(1, 'anvil')); a.r.until(18).take('glaze').toss(MOUTH); b.r.until(1).take('rest').until(6).strike(3).hang(); b.l.until(11).take('anvil').toss(b.spot(0, 'glaze'));
    c.l.until(15).go(c.l.at('lid'), 1).grip().pull('lid').until(24).grip(0).rest(); d.r.until(14).pump(18); for (const x of [c.r, d.l]) x.until(25).go(x.at('key'), 1).grip().until(29.2).pull('key', .8).until(32).grip(0).rest(); return [a, b, c, d]; },
];
export const crewFor = i => SCRIPTS[i](LEVELS[i]);
/** Run a shift with some of its tracks. Returns the finished machine and everything that happened. */
export function play(i, tracks, ticks) { const s = new Sim(LEVELS[i]), log = []; for (let t = 0; t < (ticks || s.end); t++) { s.step(tracks.map(k => k && k.subarray(t * FRAME, (t + 1) * FRAME))); for (const e of s.events) log.push({ t, ...e }); } return { sim: s, log }; }
