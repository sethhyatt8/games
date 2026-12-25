// Crew of Me: the machine itself. No graphics and no clock in here.
// The whole foundry is a pure function of what every pair of hands does on every tick, so a
// past self's recorded hands really do the work again, and can fail if you change the past.

export const TICK = 60, BEAT = 36;                    // 36 ticks a beat = 100 beats a minute
export const PAD_R = 1.25, TOP = .96, REACH = 1.15;
export const MOUTH = [0, 1.2, 0], HOT = .7;
export const FRAME = 23;                              // head p3 q4, then per hand p3 q4 grip1
const GRAV = 9.8, DT = 1 / TICK;

/* ── levels ── */
const P = (kind, x, z = -.42) => ({ kind, x, z });
export const LEVELS = [
  { name: 'Two Keys', beats: 14, loaded: 1, need: { stars: 1, stage: 'raw', keys: true },
    text: 'The star is loaded. Both keys have to turn together, and you are the only one who came in. Turn one key now. Then go and be the other person.',
    tip: 'Pick a beat, such as 8, and turn on it both times.',
    pads: [{ a: -42, job: 'Turn the key', parts: [P('key', .26)] }, { a: 42, job: 'Turn the key', parts: [P('key', -.26)] }] },
  { name: 'Hold the Lid', beats: 18, need: { stars: 3, stage: 'raw' },
    text: 'The kiln wants three lumps of ore. Its lid only stays open while somebody holds the lever.',
    tip: 'Throw overhand or underhand. A fair throw finds the kiln.',
    pads: [{ a: -42, job: 'Hold the lid open', parts: [P('lid', .26)] }, { a: 42, job: 'Throw in three lumps', parts: [P('crate', .26)] }] },
  { name: 'Rough Work', beats: 24, need: { stars: 1, stage: 'shaped' },
    text: 'Raw ore will not do. One of you throws it, one hammers it into a star, one minds the lid.',
    tip: 'Three good hits make a star. The coloured marks on the clock show when each of you did things.',
    pads: [{ a: -78, job: 'Throw ore to the anvil', parts: [P('crate', .24)] }, { a: 0, job: 'Hammer it, then into the kiln', parts: [P('rest', .27), P('anvil', -.12)] }, { a: 78, job: 'Hold the lid open', parts: [P('lid', -.26)] }] },
  { name: 'I Owe Me', beats: 26, need: { stars: 1, stage: 'glazed' },
    text: 'Ore goes over to be hammered, and the star comes back to be glazed. Whoever goes first needs something that is not there yet.',
    tip: 'Reach into the empty pot anyway. You get an IOU: act it out now, and deliver the real thing later.',
    pads: [{ a: -44, job: 'Throw ore. Later, glazed star into the kiln', parts: [P('crate', -.27), P('glaze', .24)] }, { a: 44, job: 'Hammer it, then throw it to the glaze pot', parts: [P('rest', .27), P('anvil', -.12)] }] },
  { name: 'Keep It Hot', beats: 24, gain: .08, need: { stars: 2, stage: 'raw', keys: true, heat: true },
    text: 'One pair of bellows cannot get the kiln past the black line on the clock. Two can, if neither of you stops before the keys turn.',
    tip: 'One hand pumps on the beat, the other hand waits on the key.',
    pads: [{ a: -78, job: 'Pump, and turn your key', parts: [P('pump', -.26), P('key', .26)] }, { a: 0, job: 'Hold the lid, throw in two lumps', parts: [P('lid', -.27), P('crate', .27)] }, { a: 78, job: 'Pump, and turn your key', parts: [P('pump', .26), P('key', -.26)] }] },
  { name: 'One Hammer', beats: 36, need: { stars: 2, stage: 'glazed' },
    text: 'Two anvils, two stars, one hammer. It has to cross the room, and somebody has to glaze.',
    tip: 'You can throw the hammer. The empty hook gives an IOU too.',
    pads: [{ a: -78, job: 'Make a star, then pass the hammer', parts: [P('crate', -.33), P('anvil', 0, -.5), P('rest', .33)], hammer: true }, { a: 0, job: 'Glaze both stars and drop them in', parts: [P('glaze', 0)] }, { a: 78, job: 'Catch the hammer, make a star', parts: [P('rest', -.33), P('anvil', 0, -.5), P('crate', .33)], hammer: false }] },
  { name: 'Full Crew', beats: 40, gain: .16, need: { stars: 1, stage: 'glazed', keys: true, heat: true },
    text: 'The last star of the Dipper takes everything the foundry has, and all four of you.',
    tip: 'Ore, hammer, glaze, kiln, heat, keys. Agree the beats with yourself first.',
    pads: [{ a: -111, job: 'Throw ore. Later, glaze and into the kiln', parts: [P('crate', -.27), P('glaze', .24)] }, { a: -37, job: 'Hammer it, then throw it to the glaze pot', parts: [P('rest', .27), P('anvil', -.12)] }, { a: 37, job: 'Hold the lid, then turn your key', parts: [P('lid', -.27), P('key', .27)] }, { a: 111, job: 'Pump, and turn your key', parts: [P('pump', .26), P('key', -.26)] }] },
];
const IOU = { anvil: 'shaped', glaze: 'glazed', rest: 'hammer' };

/* ── small vector kit ── */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function rot(q, v) { const [x, y, z, w] = q, [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; }
export function padFrame(a) {
  const t = a * Math.PI / 180, s = Math.sin(t), c = Math.cos(t), o = [s * PAD_R, 0, c * PAD_R];
  return { a: t, o, out: p => [o[0] + p[0] * c + p[2] * s, p[1], o[2] - p[0] * s + p[2] * c], in: p => { const x = p[0] - o[0], z = p[2] - o[2]; return [x * c - z * s, p[1], x * s + z * c]; } };
}
/** Where a part's handle is, in its pad's own frame, when it is moved by v (0 to 1). */
export function handleAt(part, v) {
  const x = part.x, z = part.z;
  if (part.kind === 'key') { const s = Math.sign(x), f = v * Math.PI / 2; return [x + s * .13 * Math.cos(f), TOP + .24 - .13 * Math.sin(f), z - .02]; }
  if (part.kind === 'lid') { const f = (100 - 80 * v) * Math.PI / 180; return [x, TOP + .02 + .26 * Math.sin(f), z + .26 * Math.cos(f)]; }
  if (part.kind === 'pump') return [x, TOP + .1 + (1 - v) * .26, z];
  if (part.kind === 'crate') return [x, TOP + .08, z];
  return [x, TOP + (part.kind === 'rest' ? .09 : .13), z];
}
function trackHandle(part, p) {
  if (part.kind === 'key') return clamp(Math.atan2(TOP + .24 - p[1], Math.sign(part.x) * (p[0] - part.x)) / (Math.PI / 2));
  if (part.kind === 'lid') return clamp((100 - Math.atan2(p[1] - TOP - .02, p[2] - part.z) * 180 / Math.PI) / 80);
  return clamp(1 - (p[1] - TOP - .1) / .26);
}

export class Sim {
  constructor(level) {
    this.level = level; this.tick = 0; this.end = level.beats * BEAT; this.objs = []; this.nextId = 1;
    this.heat = 0; this.stars = level.loaded || 0; this.lid = 0; this.hasLid = false; this.won = 0; this.events = []; this.marks = [];
    this.pads = level.pads.map((d, i) => {
      const f = padFrame(d.a);
      const parts = d.parts.map((p, j) => ({ ...p, pad: i, id: i * 10 + j, v: 0, by: null, last: -999, armed: true, obj: null, hits: 0 }));
      for (const p of parts) { p.home = f.out(handleAt(p, 0)); if (p.kind === 'lid') this.hasLid = true; }
      return { i, f, parts, hands: [0, 1].map(h => ({ h, pad: i, grip: false, on: false, p: [0, 0, 0], q: [0, 0, 0, 1], hist: [], held: null, part: null })) };
    });
    this.parts = this.pads.flatMap(p => p.parts);
    if (!this.hasLid) this.lid = 1;
    const hooks = this.parts.filter(p => p.kind === 'rest'), hook = hooks.find(p => level.pads[p.pad].hammer) || hooks[0];
    if (hook) this.dock(this.spawn('hammer', hook.home), hook);
  }
  emit(type, pad, at, extra) { this.events.push({ type, pad, at: at && [...at], ...extra }); if (/^(key|throw|made|iou|lidopen|lidshut|glazed|pump)$/.test(type)) this.marks.push({ type, pad, tick: this.tick, ...extra }); }
  spawn(kind, p) { const o = { id: this.nextId++, kind, p: [...p], prev: [...p], q: [0, 0, 0, 1], v: [0, 0, 0], hand: null, dock: null, iou: false, age: 0, hits: 0, shut: 0 }; this.objs.push(o); return o; }
  remove(o) { if (o.dock) o.dock.obj = null; if (o.hand) o.hand.held = null; o.dock = o.hand = null; o.gone = true; }
  accepts(d, o) { return !d.obj && !o.iou && (d.kind === 'rest' ? o.kind === 'hammer' : d.kind === 'anvil' ? o.kind === 'raw' || o.kind === 'shaped' : d.kind === 'glaze' && (o.kind === 'shaped' || o.kind === 'glazed')); }
  dock(o, d) { o.dock = d; d.obj = o; o.v = [0, 0, 0]; o.p = [...d.home]; o.q = [0, 0, 0, 1]; o.age = 0; }
  toHand(o, h) { if (o.dock) { o.dock.obj = null; o.dock = null; } if (o.hand) o.hand.held = null; o.hand = h; h.held = o; o.age = 0; }

  /** What a hand would take hold of from here. Also used to light things up for the player. */
  reachable(h) {
    let best = null, bd = 1; const pad = this.pads[h.pad];
    const offer = (d, r, c) => { d /= r; if (d < bd) { bd = d; best = c; } };
    for (const o of this.objs) if (!o.iou && o.hand !== h) offer(dist(h.p, o.p) + (o.hand ? .03 : 0), o.kind === 'hammer' ? .18 : .15, { obj: o });
    for (const p of pad.parts) {
      if (p.kind === 'key' || p.kind === 'lid' || p.kind === 'pump') { if (!p.by) offer(dist(h.p, pad.f.out(handleAt(p, p.v))), .15, { part: p }); }
      else if (p.kind === 'crate') offer(dist(h.p, p.home) + .02, .2, { crate: p });
      else if (!p.obj) offer(dist(h.p, p.home) + .03, .17, { iou: p });
    }
    return best;
  }
  grab(h) {
    const c = this.reachable(h); if (!c) return null;
    if (c.part) { c.part.by = h; h.part = c.part; this.emit('hold', h.pad, h.p, { kind: c.part.kind }); return c.part.kind; }
    let o = c.obj;
    if (c.crate) { if (this.objs.filter(o => o.kind === 'raw').length > 7) return null; o = this.spawn('raw', h.p); }
    if (c.iou) { o = this.spawn(IOU[c.iou.kind], h.p); o.iou = true; o.owed = c.iou; this.emit('iou', h.pad, h.p, { kind: o.kind }); }
    this.toHand(o, h); this.emit('grab', h.pad, h.p, { kind: o.kind, iou: o.iou });
    return o.iou ? 'iou' : o.kind;
  }
  /** Which places this object may be thrown to. */
  targets(o, pad) {
    const n = this.level.need, r = [];
    for (const p of this.parts) if (p.pad !== pad && ((o.kind === 'hammer' && p.kind === 'rest') || (o.kind === 'raw' && n.stage !== 'raw' && p.kind === 'anvil') || (o.kind === 'shaped' && n.stage === 'glazed' && p.kind === 'glaze'))) r.push(p.home);
    if (o.kind !== 'hammer' && (o.kind === n.stage || !r.length)) r.push(MOUTH);
    return r;
  }
  release(h) {
    if (h.part) { h.part.by = null; h.part = null; }
    const o = h.held; if (!o) return; h.held = null; o.hand = null; o.age = 0;
    const a = h.hist[0], n = h.hist.length - 1, v = n > 0 ? sub(h.p, a).map(x => x * TICK / n) : [0, 0, 0], s = Math.hypot(v[0], v[2]);
    if (len(v) < 1.1) { const d = this.parts.find(d => this.accepts(d, o) && dist(d.home, o.p) < .2); if (d) { this.dock(o, d); this.emit('put', h.pad, o.p, { kind: o.kind }); return; } }
    o.v = v.map(x => x * 1.1);
    if (s > .6) { // a fair throw finds its mark
      let best = null, ba = .6;
      for (const t of this.targets(o, h.pad)) { const d = sub(t, o.p), l = Math.hypot(d[0], d[2]), c = Math.acos(clamp((d[0] * v[0] + d[2] * v[2]) / (l * s), -1, 1)); if (l > .15 && c < ba) { ba = c; best = t; } }
      if (best) { const d = sub(best, o.p), T = clamp(Math.hypot(d[0], d[2]) / 3, .4, .85); o.v = [d[0] / T, d[1] / T + GRAV * T / 2, d[2] / T]; o.aim = best; }
    }
    if (len(v) > .6) this.emit('throw', h.pad, o.p, { kind: o.kind, iou: o.iou });
  }

  /** frames[i] is a Float32Array(FRAME) for the self at pad i, or null when nobody is there. */
  step(frames) {
    this.events = [];
    for (const o of this.objs) { o.prev = [...o.p]; o.pq = o.q; }
    for (const p of this.parts) p.pv = p.v;
    const got = [];
    for (const pad of this.pads) {
      const fr = frames[pad.i];
      for (const h of pad.hands) {
        const k = 7 + h.h * 8; h.on = !!fr;
        if (!fr) continue;
        h.p = [fr[k], fr[k + 1], fr[k + 2]]; h.q = [fr[k + 3], fr[k + 4], fr[k + 5], fr[k + 6]];
        h.hist.push(h.p); if (h.hist.length > 5) h.hist.shift();
        const near = Math.hypot(h.p[0] - pad.f.o[0], h.p[2] - pad.f.o[2]) < REACH, g = fr[k + 7] > .5 && near;
        if (g && !h.grip) got.push({ pad: pad.i, h: h.h, what: this.grab(h) });
        else if (!g && h.grip) this.release(h);
        else if (g && !h.held && !h.part) { const o = this.objs.find(o => !o.hand && !o.dock && !o.iou && o.age > 6 && dist(o.p, h.p) < .16); if (o) { this.toHand(o, h); this.emit('catch', pad.i, h.p, { kind: o.kind }); } }
        h.grip = g;
      }
    }
    this.got = got;
    for (const p of this.parts) this.stepPart(p);
    for (const o of this.objs) this.stepObj(o);
    this.fives();
    this.objs = this.objs.filter(o => !o.gone);
    if (this.hasLid) { const v = Math.max(...this.parts.filter(p => p.kind === 'lid').map(p => p.v)), was = this.lid > .5; this.lid += clamp((v > .6 ? 1 : 0) - this.lid, -.09, .09); if (was !== this.lid > .5) this.emit(was ? 'lidshut' : 'lidopen', this.parts.find(p => p.kind === 'lid').pad, MOUTH); }
    this.heat = clamp(this.heat * (1 - .3 * DT));
    const n = this.level.need;
    if (!this.won && !n.keys && this.ready()) this.launch();
    this.tick++;
  }
  ready() { const n = this.level.need; return this.stars >= n.stars && (!n.heat || this.heat >= HOT); }
  launch() { this.won = this.tick; this.emit('launch', -1, MOUTH); }
  stepPart(p) {
    const pad = this.pads[p.pad];
    if (p.kind === 'glaze' && p.obj && p.obj.kind === 'shaped' && ++p.obj.age > 30) { p.obj.kind = 'glazed'; this.emit('glazed', p.pad, p.home); }
    if (p.kind !== 'key' && p.kind !== 'lid' && p.kind !== 'pump') return;
    if (p.by) {
      const l = pad.f.in(p.by.p); p.v += clamp(trackHandle(p, l) - p.v, -.2, .2);
      if (dist(l, handleAt(p, p.v)) > .32) { p.by.part = null; p.by = null; }
    } else p.v = Math.max(0, p.v - (p.kind === 'pump' ? .6 : 3) * DT);
    if (p.kind === 'pump') {
      if (p.v < .3) p.armed = true;
      if (p.armed && p.v > .8 && this.tick - p.last >= 24) { p.armed = false; p.last = this.tick; this.heat = clamp(this.heat + (this.level.gain || .1)); this.emit('pump', p.pad, p.home); }
    }
    if (p.kind === 'key') {
      if (p.v < .35) p.armed = true;
      if (p.armed && p.v > .85) {
        p.armed = false; p.last = this.tick; this.emit('key', p.pad, p.home);
        const keys = this.parts.filter(k => k.kind === 'key'), together = keys.every(k => this.tick - k.last <= 30);
        if (together && !this.won) this.ready() ? this.launch() : this.emit('notready', p.pad, MOUTH, { why: this.stars < this.level.need.stars ? 'Not enough in the kiln' : 'Not hot enough' });
      }
    }
  }
  stepObj(o) {
    if (o.gone) return;
    if (o.hand) {
      const h = o.hand; o.p = [...h.p]; o.q = h.q; o.age++;
      // An IOU is paid if the real thing turns up within a moment of being reached for.
      if (o.iou && o.owed && o.age < 50) { const r = o.owed.obj; if (r && r.kind === o.kind) { this.remove(o); this.toHand(r, h); r.p = [...h.p]; this.emit('paid', h.pad, h.p); return; } }
      if (o.kind === 'hammer') this.hammer(o, h);
      return;
    }
    if (o.dock) return;
    o.age++; o.v[1] -= GRAV * DT; o.p = [o.p[0] + o.v[0] * DT, o.p[1] + o.v[1] * DT + GRAV * DT * DT / 2, o.p[2] + o.v[2] * DT];
    if (o.kind === 'hammer') { const a = o.age * .3, s = Math.hypot(o.v[0], o.v[2]) || 1; o.q = [o.v[2] / s * Math.sin(a / 2), 0, -o.v[0] / s * Math.sin(a / 2), Math.cos(a / 2)]; }
    if (o.iou) { if (o.age > 40 || o.p[1] < .05) o.gone = true; return; }
    const falling = o.v[1] < 0;
    if (falling) for (const d of this.parts) if (this.accepts(d, o) && dist(d.home, o.p) < .15) { this.dock(o, d); this.emit('land', d.pad, o.p, { kind: o.kind }); return; }
    if (falling && Math.hypot(o.p[0], o.p[2]) < .24 && Math.abs(o.p[1] - MOUTH[1]) < .09 && !o.out) {
      if (this.lid < .5) { o.out = true; o.v = [o.v[0] * .6 + .3, 1.7, o.v[2] * .6 + .5]; this.emit('bonk', -1, o.p); }
      else if (o.kind !== this.level.need.stage) { o.out = true; o.v = [o.v[0] * .5 + .4, 3.4, o.v[2] * .5 + .8]; this.emit('spit', -1, o.p, { kind: o.kind }); }
      else { this.remove(o); this.stars++; this.emit('fed', -1, MOUTH, { kind: o.kind }); return; }
    }
    if (o.p[1] < .07) {
      if (o.kind === 'hammer') { const d = this.parts.find(d => d.kind === 'rest' && !d.obj); this.emit('drop', -1, o.p, { kind: o.kind }); if (o.v[1] < -1) { o.p[1] = .07; o.v = [o.v[0] * .4, -o.v[1] * .35, o.v[2] * .4]; } else { o.p[1] = .07; o.v = [0, 0, 0]; if (o.age > 90 && d) this.dock(o, this.parts.find(d => d.kind === 'rest' && !d.obj && this.level.pads[d.pad].hammer) || d); } }
      else { this.emit('smash', -1, o.p, { kind: o.kind }); this.remove(o); }
    }
  }
  hammer(o, h) {
    const head = rot(o.q, [0, 0, -.2]).map((x, i) => x + o.p[i]), vy = o.head ? (head[1] - o.head[1]) * TICK : 0; o.head = head;
    let hit = null; for (const a of this.pads[h.pad].parts) if (a.kind === 'anvil' && Math.hypot(head[0] - a.home[0], head[2] - a.home[2]) < .19) hit = a;
    if (!hit) return; const up = head[1] - hit.home[1];
    if (up > .13) o.cocked = true;
    if (o.cocked && up < .09 && vy < -.35) {
      o.cocked = false; const s = hit.obj;
      if (o.iou || !s || s.kind !== 'raw') { this.emit('tap', h.pad, hit.home, { iou: o.iou }); return; }
      s.hits++; hit.hits++; this.emit('strike', h.pad, hit.home, { n: s.hits });
      if (s.hits >= 3) { s.kind = 'shaped'; this.emit('made', h.pad, hit.home); }
    }
  }
  fives() {
    if (this.tick < (this.nextFive || 0)) return;
    const hs = this.pads.flatMap(p => p.hands.filter(h => h.on && !h.grip && h.hist.length > 4));
    for (const a of hs) for (const b of hs) if (a.pad < b.pad && dist(a.p, b.p) < .14 && len(sub(sub(a.p, a.hist[0]), sub(b.p, b.hist[0]))) * TICK / 4 > .8) { this.nextFive = this.tick + 40; this.emit('five', a.pad, a.p); return; }
  }
}
