// Storm Conductor: the island and its weather, as plain numbers. No drawing and no three.js here, so it runs in Node for tests.
// Units are centimetres on the tabletop. x is right, y is up from sea level, z is toward the player.

export const SEA = 34, ALT = 19, HARBOUR = { x: 7.2, z: 18.2 }, LIGHT = { x: 23, z: 4, top: 12.5 }, MILL = { x: -9.5, z: 9.5, top: 9 };
export const FIELD = { x: 9.5, z: -1.5, w: 9, d: 7 }, VILLAGE = { x: 1, z: 9 }, PEAK = { x: -5, z: -9 };
export const SUN_DIR = [-.2, .95, .16];                        // toward the sun; cloud shadows fall the other way
const N = 32, HALF = 36, CELL = 2 * HALF / N;

export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) };
const mix = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) };
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1 }

export function height(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  let edge = 19 + 1.5 * Math.sin(a * 3 + 1) + 1 * Math.sin(a * 5 + .4) + noise(x * .35, z * .35) * .8;
  edge -= 5 * Math.exp(-(((a - 1.2) / .22) ** 2));                // the harbour bay
  const t = (edge - r) / edge;
  let h = t > 0 ? 1.9 * smooth(0, .16, t) + .5 * noise(x * .22 + 4, z * .22) * smooth(.1, .3, t) : t * 14;
  const d = Math.hypot(x - PEAK.x, (z - PEAK.z) * 1.1);
  if (t > 0) h += smooth(0, .2, t) * (10.5 * Math.exp(-((d / 5.2) ** 2)) * (1 + .16 * noise(x * .5, z * .5)) + 1.1 * Math.exp(-((d / 9) ** 2)) * noise(x * .8, z * .8));
  const flat = (cx, cz, rad, y) => { const k = 1 - smooth(rad * .7, rad * 1.25, Math.hypot(x - cx, z - cz)); if (t > 0) h = mix(h, y, k) };
  flat(FIELD.x, FIELD.z, 7, 1.7); flat(VILLAGE.x, VILLAGE.z, 5.5, 1.5); flat(MILL.x, MILL.z, 2.4, 2.5);
  const l = Math.hypot(x - LIGHT.x, z - LIGHT.z); h = Math.max(h, 2.3 - l * .28 - Math.max(0, l - 2.6) * 2.2 + .3 * noise(x, z));
  return Math.max(h, -6);
}

// ---- wind: a small fluid, so gusts curl, meet and spill the way air does ----
export class Wind {
  constructor() { this.n = N; for (const k of ['u', 'v', 'a', 'b', 'p', 'd']) this[k] = new Float32Array(N * N) }
  idx(x, z) { return clamp(Math.floor((x + HALF) / CELL), 0, N - 1) + N * clamp(Math.floor((z + HALF) / CELL), 0, N - 1) }
  at(x, z, F = this.u, G = this.v) {
    const gx = clamp((x + HALF) / CELL - .5, 0, N - 1.001), gz = clamp((z + HALF) / CELL - .5, 0, N - 1.001), i = gx | 0, j = gz | 0, s = gx - i, t = gz - j, k = i + j * N;
    const L = q => (q[k] * (1 - s) + q[k + 1] * s) * (1 - t) + (q[k + N] * (1 - s) + q[k + N + 1] * s) * t; return [L(F), L(G)] }
  blow(x, z, vx, vz, k, rad = 5) {                               // pull the air near (x,z) toward a velocity
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const dx = (i + .5) * CELL - HALF - x, dz = (j + .5) * CELL - HALF - z, q = (dx * dx + dz * dz) / (rad * rad); if (q > 5) continue; const w = k * Math.exp(-q), c = i + j * N; this.u[c] += (vx - this.u[c]) * w; this.v[c] += (vz - this.v[c]) * w } }
  step(dt) {
    const { u, v, a, b, p, d } = this, damp = Math.exp(-.55 * dt);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = i + j * N, x = (i + .5) * CELL - HALF, z = (j + .5) * CELL - HALF, q = this.at(x - u[c] * dt * .6, z - v[c] * dt * .6); a[c] = q[0] * damp; b[c] = q[1] * damp }
    u.set(a); v.set(b);
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const c = i + j * N; d[c] = (u[c + 1] - u[c - 1] + v[c + N] - v[c - N]) * .5; p[c] *= .8 }
    for (let k = 0; k < 14; k++) for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const c = i + j * N; p[c] = (p[c - 1] + p[c + 1] + p[c - N] + p[c + N] - d[c]) * .25 }
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const c = i + j * N; u[c] -= (p[c + 1] - p[c - 1]) * .5; v[c] -= (p[c + N] - p[c - N]) * .5 }
  }
}

export const newHand = () => ({ on: false, x: 0, y: 60, z: 0, vx: 0, vy: 0, vz: 0, nx: 0, ny: 1, nz: 0, open: false, pinch: false, fist: 0, wand: false, cloud: null, pull: null, gust: 0, grace: 0, was: false });
export const radius = c => 4.9 * Math.cbrt(Math.max(c.water, .06));
const MAXW = 3.2;

export class World {
  constructor(seed = 7) {
    this.rand = rng(seed); this.t = 0; this.wind = new Wind(); this.hands = [newHand(), newHand()]; this.clouds = []; this.nextId = 1;
    this.wet = new Float32Array(N * N); this.rain = new Float32Array(N * N); this.events = []; this.night = 0; this.nightTo = 0; this.lamp = 0; this.mill = 0; this.boats = []; this.balloon = null; this.cyclone = null; this.fog = 0;
    this.plant(); this.sow(.0);
  }
  emit(type, data = {}) { this.events.push({ type, ...data }) }
  plant() {
    const r = rng(11), F = this.flam = [];
    const put = (x, z, s) => { if (height(x, z) < .8 || height(x, z) > 6.5 || F.some(f => Math.hypot(f.x - x, f.z - z) < 1.15)) return; F.push({ kind: 'tree', x, z, y: height(x, z), s, heat: 0, fuel: 1, state: 'ok', grow: 1, wet: 0 }) };
    for (let i = 0; i < 900 && F.length < 78; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 7; put(-13 + Math.cos(a) * d * .75, 0 + Math.sin(a) * d, .75 + r() * .6) }
    for (const [x, z] of [[5, -9], [6.6, -10.6], [3.6, -12], [-1.5, -1], [.2, -2.3], [16, 5.5], [14.4, 7], [-4.6, 14], [2.4, 2.6], [8, -12.4]]) put(x, z, .7 + r() * .5);
    for (const [x, z, a] of [[-2.8, 7, .3], [.3, 5.9, -.1], [3.6, 6.8, -.4], [-3.2, 10.6, .9], [4.8, 10, -1], [-.6, 12.3, 3], [.8, 9, .2]]) F.push({ kind: 'house', x, z, y: height(x, z), a, s: 1, heat: 0, fuel: 1, state: 'ok', grow: 1, wet: 0, torn: 0 });
  }
  get trees() { return this.flam.filter(f => f.kind === 'tree') } get houses() { return this.flam.filter(f => f.kind === 'house') }
  sow(g = 0) { const r = rng(5); this.crop = []; for (let j = 0; j < 11; j++) for (let i = 0; i < 16; i++) { const x = FIELD.x + (i / 15 - .5) * FIELD.w + (r() - .5) * .3, z = FIELD.z + (j / 10 - .5) * FIELD.d + (r() - .5) * .2; this.crop.push({ x, z, y: height(x, z), g, water: 0 }) } }
  get cropDone() { return this.crop.reduce((s, c) => s + c.g, 0) / this.crop.length }
  get cropWater() { return this.crop.reduce((s, c) => s + Math.min(1, c.water / .6), 0) / this.crop.length }

  shade(x, y, z) {                                              // 0 in the open, 1 under a cloud
    let s = 0; for (const c of this.clouds) { const k = (c.y - y) / SUN_DIR[1], dx = x + SUN_DIR[0] * k - c.x, dz = z + SUN_DIR[2] * k - c.z, r = radius(c) * 1.05; s = Math.max(s, 1 - smooth(r * .75, r * 1.1, Math.hypot(dx, dz))) } return s }
  rainAt(x, z) { return this.wind.at(x, z, this.rain, this.wet)[0] }

  addCloud(x, y, z, water) { const c = { id: this.nextId++, x, y, z, vx: 0, vy: 0, vz: 0, water, charge: 0, held: null, squeeze: 0, age: 0, spent: 0, dir: null, thin: 0 }; this.clouds.push(c); return c }
  drop(h) { if (h.cloud) { h.cloud.held = null; h.cloud.dir = null; h.cloud.squeeze = 0 } h.cloud = null; h.pull = null; h.whirl = false }

  hand(h, dt) {
    const C = this.cyclone, sp = Math.hypot(h.vx, h.vy, h.vz); h.gust = 0;
    if (!h.on) { this.drop(h); h.was = false; return }
    const grip = h.pinch || h.fist > .55, press = grip && !h.was; h.was = grip;
    if (grip) h.grace = .18; else h.grace -= dt;
    if (press && !h.cloud && !h.whirl) {
      let best = null, bd = 1e9; for (const c of this.clouds) { if (c.held) continue; const d = Math.hypot(h.x - c.x, (h.y - c.y) * .9, h.z - c.z) - radius(c); if (d < 3.2 && d < bd) { bd = d; best = c } }
      if (C?.phase === 'tiny' && Math.hypot(h.x - C.x, h.z - C.z) < 5.5 && h.y < 16) { h.whirl = true; this.emit('catch') }
      else if (best) { h.cloud = best; best.held = h; best.dir = null; this.emit('grab', { x: h.x }) }
      else if (h.pinch && h.y > -4 && h.y < 7 && Math.hypot(h.x, h.z) < SEA + 3 && height(h.x, h.z) < 0) {
        if (this.clouds.length < 7) { h.pull = { x: h.x, z: h.z, y0: h.y, up: 0 }; this.emit('dip', { x: h.x }) } else this.emit('full') }
    }
    if (h.grace <= 0 && !grip) this.drop(h);
    if (h.pull) {
      const up = h.y - h.pull.y0; h.pull.up = Math.max(h.pull.up, up); this.pulling = 1;
      if (up > 1.5) { const c = h.cloud = this.addCloud(h.x, h.y, h.z, .06); c.held = h; c.born = h.pull; h.pull = null; this.emit('rise', { x: h.x }) }
    }
    const c = h.cloud;
    if (c) {
      if (c.born) { const g = clamp((h.y - c.born.y0) / 12); c.water = Math.max(c.water, .06 + 1.04 * g); if (g >= 1) { c.born = null; this.emit('born', { x: h.x }) } }
      const k = 1 - Math.exp(-16 * dt); c.x += (h.x - c.x) * k; c.y += (Math.max(h.y, 5) - c.y) * k; c.z += (h.z - c.z) * k; c.vx = h.vx * .3; c.vy = 0; c.vz = h.vz * .3;
      c.squeeze = c.born ? 0 : h.fist > .5 ? smooth(.45, .95, h.fist) : 0;
      if (!c.squeeze && sp > 32 && !c.born) {                          // shaking: every quick change of direction rubs the cloud
        const D = [h.vx / sp, h.vy / sp, h.vz / sp]; if (c.dir && D[0] * c.dir[0] + D[1] * c.dir[1] + D[2] * c.dir[2] < -.35) { if (c.charge < 1) { c.charge = Math.min(1, c.charge + .19); this.emit(c.charge >= 1 ? 'charged' : 'rub', { x: h.x, charge: c.charge }) } } c.dir = D }
      for (const o of this.clouds) if (o !== c && !c.born && !o.born && Math.hypot(o.x - c.x, o.y - c.y, o.z - c.z) < (radius(o) + radius(c)) * .55 && o.water + c.water <= MAXW + .3) {
        c.water = Math.min(MAXW, c.water + o.water); c.charge = Math.max(c.charge, o.charge); if (o.held) { o.held.cloud = null } o.gone = true; this.emit('merge', { x: c.x }) }
    }
    if (h.whirl && C) { C.x += (h.x - C.x) * .3; C.z += (h.z - C.z) * .3; if (h.fist > .55) { C.snuff += dt * 1.6; if (C.snuff >= 1) { this.emit('calm', { x: C.x, z: C.z }); this.cyclone = null; h.whirl = false } } }
    // Fanning: a flat hand moving the way its palm faces pushes air. Edge-on it slips through.
    if (h.open && !h.cloud && !h.pull && !h.whirl && h.y > 0 && h.y < 42 && Math.hypot(h.x, h.z) < 42) {
      const hs = Math.hypot(h.vx, h.vz), face = h.wand ? 1 : Math.abs(h.vx * h.nx + h.vy * h.ny + h.vz * h.nz) / (sp || 1), p = smooth(.35, .75, face) * smooth(14, 40, hs);
      if (p > .02) { const q = Math.min(1, 95 / hs); h.gust = p; this.wind.blow(h.x, h.z, h.vx * q, h.vz * q, p * Math.min(1, dt * 16), 5.2);
        if (C && C.phase !== 'tiny') { const rx = C.x - h.x, rz = C.z - h.z, r = Math.hypot(rx, rz); if (r < 17) {   // pushing against the turn wears a cyclone down
          const against = -C.dir * (rz * h.vx - rx * h.vz) * q / Math.max(r, 2.5); C.x += h.vx * q * p * dt * .05; C.z += h.vz * q * p * dt * .05;
          if (against > 0) { C.spin -= against * p * dt * .003; C.hurt = 1 } else C.spin = Math.min(1, C.spin - against * p * dt * .0008) } } }
    }
  }

  bolt(c) {
    c.charge = 0; c.spent = .7; c.water = Math.max(.12, c.water - .25);
    const R = radius(c) + 4.5, T = [], add = (what, x, y, z, bonus = 0, ref) => { const d = Math.hypot(x - c.x, z - c.z); if (d < R) T.push({ what, x, y, z, ref, s: y + bonus - d * .55 }) };
    add('light', LIGHT.x, LIGHT.top, LIGHT.z, 5); add('mill', MILL.x, MILL.top, MILL.z); add('peak', PEAK.x, height(PEAK.x, PEAK.z), PEAK.z);
    for (const f of this.flam) if (f.state !== 'burnt') add(f.kind, f.x, f.y + (f.kind === 'tree' ? 3 * f.s : 3), f.z, 0, f);
    for (const b of this.boats) add('boat', b.x, 4.5, b.z, 0, b);
    if (this.cyclone) add('cyclone', this.cyclone.x, 8, this.cyclone.z, 3);
    if (this.balloon) add('balloon', this.balloon.x, this.balloon.y, this.balloon.z, -4);
    const g = T.sort((a, b) => b.s - a.s)[0] || { what: height(c.x, c.z) < 0 ? 'sea' : 'ground', x: c.x, y: Math.max(0, height(c.x, c.z)), z: c.z };
    this.strike(g, [c.x, c.y - radius(c) * .4, c.z]);
  }
  strike(g, from) {
    if (g.ref && (g.what === 'tree' || g.what === 'house') && g.ref.wet < .45) this.ignite(g.ref);
    if (g.what === 'light') this.lamp = 1; if (g.what === 'cyclone' && this.cyclone.phase !== 'tiny') { this.cyclone.spin -= .16; this.cyclone.hurt = 1 }
    if (g.what === 'boat') { g.ref.vz += 4 }
    this.emit('bolt', { what: g.what, from, to: [g.x, g.y, g.z], x: g.x });
  }
  ignite(f) { if (f.state === 'ok') { f.state = 'fire'; f.heat = .35; this.emit('ignite', { x: f.x, kind: f.kind }) } }
  get burning() { let n = 0; for (const f of this.flam) if (f.state === 'fire') n++; return n }

  addBoat(x, z, kind = 0) { const b = { x, z, vx: 0, vz: 0, h: 0, kind, docked: 0, full: 0 }; this.boats.push(b); return b }

  step(dt) {
    this.t += dt; this.pulling = 0; const W = this.wind, C = this.cyclone;
    for (const h of this.hands) this.hand(h, dt);
    this.clouds = this.clouds.filter(c => !c.gone);
    if (this.cyclone) this.stormStep(dt);
    W.step(dt);
    this.night += clamp(this.nightTo - this.night, -dt * .45, dt * .45);
    // clouds and rain
    this.rain.fill(0);
    for (const c of this.clouds) {
      c.age += dt; c.spent = Math.max(0, c.spent - dt); const R = radius(c);
      if (!c.held) { const w = W.at(c.x, c.z), k = 1 - Math.exp(-1.6 * dt); c.vx += (w[0] * .42 - c.vx) * k; c.vz += (w[1] * .42 - c.vz) * k; c.x += c.vx * dt; c.z += c.vz * dt; c.y += (ALT + Math.sin(this.t * .7 + c.id) * .5 - c.y) * (1 - Math.exp(-1.5 * dt)); c.squeeze = 0; if (c.charge < 1) c.charge = Math.max(0, c.charge - dt * .05);
        if (c.born) { c.born = null; if (c.water < .3) c.water -= .3 }
        for (const o of this.clouds) if (o !== c && !o.held) { const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz) || 1, m = (R + radius(o)) * .8 - d; if (m > 0) { c.x += dx / d * m * dt; c.z += dz / d * m * dt } } }
      const out = Math.hypot(c.x, c.z) - SEA - 1; if (out > 0 && !c.held) c.water -= dt * (.15 + out * .05);
      c.rain = 0;
      if (c.squeeze > .15) {
        if (c.charge >= 1 && c.squeeze > .5) this.bolt(c);
        else if (!c.spent) { c.rain = c.squeeze; c.water -= dt * (.1 + .24 * c.squeeze);
          for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const d = Math.hypot((i + .5) * CELL - HALF - c.x, (j + .5) * CELL - HALF - c.z); if (d < R * 1.35) this.rain[i + j * N] = Math.max(this.rain[i + j * N], c.rain * (1 - smooth(R * .8, R * 1.35, d))) } }
      }
      if (c.water <= .05) { c.gone = true; if (c.held) c.held.cloud = null; this.emit('vanish', { at: [c.x, c.y, c.z] }) }
    }
    this.clouds = this.clouds.filter(c => !c.gone);
    for (let k = 0; k < N * N; k++) this.wet[k] = clamp(this.wet[k] + dt * (this.rain[k] * .9 - .045), 0, 1);
    this.fires(dt);
    for (const c of this.crop) { const r = this.rainAt(c.x, c.z); c.water = clamp(c.water + dt * (r * .55 - .004), 0, 1); c.sun = 1 - this.shade(c.x, c.y, c.z); if (c.water > .22 && c.sun > .5 && r < .05 && this.night < .5) c.g = Math.min(1, c.g + dt * .16 * smooth(.2, .6, c.water)) }
    // mill, boats, balloon, lamp
    const mw = Math.hypot(...W.at(MILL.x, MILL.z)); this.mill += (mw * .16 - this.mill) * (1 - Math.exp(-(mw * .16 > this.mill ? 2.5 : .5) * dt));
    this.lamp = Math.max(0, this.lamp - dt / 90);
    for (const b of this.boats) this.sail(b, dt);
    this.boats = this.boats.filter(b => !(b.docked > 12 && b.leave));
    const B = this.balloon; if (B) { const w = W.at(B.x, B.z), k = 1 - Math.exp(-1.1 * dt); B.vx += (w[0] * .3 - B.vx) * k; B.vz += (w[1] * .3 - B.vz) * k; B.x += B.vx * dt; B.z += B.vz * dt; const r = Math.hypot(B.x, B.z); if (r > SEA - 2) { B.vx -= B.x / r * dt * 14; B.vz -= B.z / r * dt * 14 } const hi = B.land ? height(B.x, B.z) + 2.4 : 14 + Math.sin(this.t * .8); B.y += (hi - B.y) * (1 - Math.exp(-(B.land ? .9 : 1.5) * dt)) }
  }
  sail(b, dt) {
    if (b.docked) { b.docked += dt; const k = 1 - Math.exp(-1.6 * dt); b.x += (HARBOUR.x + (b.slot || 0) * 2.6 - b.x) * k; b.z += (HARBOUR.z - b.z) * k; b.vx = b.vz = 0; b.full *= .97; return }
    const w = this.wind.at(b.x, b.z), s = Math.hypot(...w); b.full += (clamp(s / 22) - b.full) * (1 - Math.exp(-5 * dt));
    const k = 1 - Math.exp(-1.3 * dt); b.vx += (w[0] * .3 - b.vx) * k; b.vz += (w[1] * .3 - b.vz) * k;
    const hx = HARBOUR.x - b.x, hz = HARBOUR.z - b.z, hd = Math.hypot(hx, hz); if (hd < 8 && !b.away) { b.vx += hx / hd * dt * 5; b.vz += hz / hd * dt * 5 }
    b.x += b.vx * dt; b.z += b.vz * dt;
    const e = .6, H = height(b.x, b.z); if (H > -1) { const gx = height(b.x + e, b.z) - height(b.x - e, b.z), gz = height(b.x, b.z + e) - height(b.x, b.z - e), g = Math.hypot(gx, gz) || 1; b.x -= gx / g * dt * 9; b.z -= gz / g * dt * 9; const into = (b.vx * gx + b.vz * gz) / g; if (into > 0) { b.vx -= gx / g * into * 1.2; b.vz -= gz / g * into * 1.2 } }
    const r = Math.hypot(b.x, b.z), lim = SEA - 3; if (r > lim) { b.x *= lim / r; b.z *= lim / r; const o = (b.vx * b.x + b.vz * b.z) / lim; if (o > 0) { b.vx -= b.x / lim * o; b.vz -= b.z / lim * o } }
    if (Math.hypot(b.vx, b.vz) > .5) { const a = Math.atan2(b.vx, b.vz); let d = a - b.h; d = Math.atan2(Math.sin(d), Math.cos(d)); b.h += d * (1 - Math.exp(-2.5 * dt)) }
    if (!b.away && hd < 3) { b.docked = .01; this.emit('dock', { x: b.x }) }
  }
  fires(dt) {
    const F = this.flam;
    for (const f of F) {
      const r = this.rainAt(f.x, f.z); f.wet = clamp(f.wet + dt * (r * .8 - (f.state === 'fire' ? .06 : .025)), 0, 1);
      if (f.state === 'fire') {
        f.heat = clamp(f.heat + dt * (.16 - r * 1.1), 0, 1); f.fuel -= dt * f.heat / (f.kind === 'tree' ? 24 : 38);
        if (f.heat <= 0) { f.state = 'ok'; f.wet = Math.max(f.wet, .6); this.emit('hiss', { at: [f.x, f.y + 2, f.z], x: f.x }) }
        else if (f.fuel <= 0) { f.state = 'burnt'; f.grow = 0; f.heat = 0; this.emit('burnt', { kind: f.kind, x: f.x }) }
        else if (f.heat > .5) { const w = this.wind.at(f.x, f.z); for (const o of F) if (o.state === 'ok' && o.fuel > .2 && o.wet < .35) { const dx = o.x - f.x, dz = o.z - f.z, d = Math.hypot(dx, dz); if (d < 3.4) { const push = 1 + clamp((w[0] * dx + w[1] * dz) / d / 14, -.9, 3); if (this.rand() < dt * .085 * push * (o.kind === 'house' ? .5 : 1)) this.ignite(o) } } }
      } else if (f.state === 'burnt') { if (!this.burning || f.wet > .3) f.grow += dt * (f.kind === 'house' ? .05 : f.wet > .15 ? .11 : .012); if (f.grow >= 1) { f.state = 'ok'; f.fuel = 1; f.grow = 1; f.torn = 0 } }
      else { f.fuel = Math.min(1, f.fuel + dt * .02) }
    }
  }
  startCyclone() { this.cyclone = { x: -25, z: -19, spin: 1, dir: 1, phase: 'one', hurt: 0, snuff: 0, zap: 9, size: 0 } }
  stormStep(dt) {
    const C = this.cyclone, W = this.wind; C.hurt = Math.max(0, C.hurt - dt * 2); C.size += ((C.phase === 'tiny' ? .3 : .55 + .45 * C.spin) - C.size) * (1 - Math.exp(-1.6 * dt));
    if (C.phase === 'tiny') { if (!this.hands.some(h => h.whirl)) { C.x += Math.cos(this.t * .7) * dt * 2.2; C.z += Math.sin(this.t * .9) * dt * 2.2; C.snuff = Math.max(0, C.snuff - dt) } }
    else {
      C.spin = Math.min(1, C.spin + dt * .008);
      const near = Math.hypot(C.x - VILLAGE.x, C.z - VILLAGE.z), tx = VILLAGE.x + Math.cos(this.t * .35) * 5, tz = VILLAGE.z + Math.sin(this.t * .35) * 4, d = Math.hypot(tx - C.x, tz - C.z) || 1, s = near > 10 ? 1.25 : .8; C.x += (tx - C.x) / d * s * dt; C.z += (tz - C.z) / d * s * dt;
      const r0 = Math.hypot(C.x, C.z); if (r0 > SEA - 3) { C.x *= (SEA - 3) / r0; C.z *= (SEA - 3) / r0 }
      if (C.spin < .45 && C.phase === 'one') { C.phase = 'two'; C.dir = -1; C.spin = .85; this.emit('flip', { x: C.x }) }
      if (C.spin < .1 && C.phase === 'two') { C.phase = 'tiny'; C.spin = .1; this.emit('tiny', { x: C.x }) }
      for (const f of this.flam) if (f.kind === 'house' && f.state === 'ok' && Math.hypot(f.x - C.x, f.z - C.z) < 5.5) { f.torn += dt * .13 * C.spin; if (f.torn >= 1) { f.state = 'burnt'; f.grow = 0; this.emit('roof', { at: [f.x, f.y + 2, f.z], x: f.x }) } }
      if ((C.zap -= dt) < 0) { C.zap = 11; const t = this.trees.filter(f => f.state === 'ok' && Math.hypot(f.x - C.x, f.z - C.z) < 15); if (t.length && this.burning < 3) { const f = t[Math.floor(this.rand() * t.length)]; this.strike({ what: 'tree', ref: f, x: f.x, y: f.y + 2, z: f.z }, [C.x, 24, C.z]) } }
    }
    const pw = C.phase === 'tiny' ? 5 : 42 * C.spin, R = C.phase === 'tiny' ? 4 : 8;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const dx = (i + .5) * CELL - HALF - C.x, dz = (j + .5) * CELL - HALF - C.z, r = Math.hypot(dx, dz); if (r > 20) continue; const q = r / R, f = q * Math.exp(1 - q) * pw, k = Math.min(1, dt * 5), c = i + j * N, s = 1 / (r || 1); this.wind.u[c] += ((-dz * C.dir - dx * .25) * s * f - this.wind.u[c]) * k * Math.min(1, f / 14); this.wind.v[c] += ((dx * C.dir - dz * .25) * s * f - this.wind.v[c]) * k * Math.min(1, f / 14) }
  }
}
