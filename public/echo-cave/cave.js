// The cave itself: its shape, its mesh, and how sound travels through it. No rendering here.
export const X0 = -30, Z0 = -58, X1 = 44, Z1 = 27, Y0 = -8, Y1 = 8, CELL = .5;
export const W = (X1 - X0) / CELL, H = (Z1 - Z0) / CELL;
const S = .4, NX = Math.round((X1 - X0) / S) + 1, NY = Math.round((Y1 - Y0) / S) + 1, NZ = Math.round((Z1 - Z0) / S) + 1;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295 * 2 - 1; };
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v),
    L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
}

/* ── The map. No passage crosses above another, so sound can be traced on the floor plan. ── */
const rooms = [ // x, z, floor, half-width, half-depth, height
  [0, 0, 0, 4.6, 4.6, 4], [-1, -17, -1, 5.2, 4.8, 5], [16, -29, -2.5, 8.5, 7.5, 7], [-17, -32, -3, 9.2, 8.2, 5.4],
  [30, -13, -3.5, 6, 6, 8.5], [30, -46, -5, 7, 6.2, 5], [4, -49, -6, 7, 6.2, 9]];
const T = (r, ...p) => ({ r, p });
const tunnels = [
  T(1.6, [0, 0, 0], [1, -.3, -7], [-1, -.8, -12], [-1, -1, -17]),
  T(1.7, [-1, -1, -17], [6, -1.4, -19], [10, -2.1, -24], [16, -2.5, -29]),
  T(1.6, [-1, -1, -17], [-7, -1.8, -21], [-11, -2.6, -25], [-17, -3, -32]),
  T(1.7, [16, -2.5, -29], [23.5, -2.6, -24.5], [27, -3.2, -19], [30, -3.5, -13]),
  T(1.7, [16, -2.5, -29], [22, -3.2, -35.5], [27, -4.4, -40], [30, -5, -46]),
  T(1.35, [30, -3.5, -13], [37, -3.6, -20], [39.5, -4, -30], [36.5, -4.7, -39], [30, -5, -46]),
  T(1.6, [16, -2.5, -29], [12.5, -3.8, -38], [9, -5.2, -43], [4, -6, -49]),
  T(1.5, [-17, -3, -32], [-15, -3.7, -42], [-8, -5, -47.5], [4, -6, -49]),
  T(1.5, [4, -6, -49], [12, -6, -53], [19, -5.6, -53.5], [24, -5.2, -50], [30, -5, -46]),
  T(1.75, [0, 0, 0], [0, .1, 6], [2.5, .8, 12], [0, 1.6, 19], [-1, 2.2, 28])];
const segs = tunnels.flatMap(t => t.p.slice(1).map((b, i) => ({ a: t.p[i], b, r: t.r })));
export const pillars = [[12.5, -26.5, .8], [18.5, -32, 1], [20.5, -26, .7], [-3, -14.7, .55], [28, -48.2, .7], [32.5, -43.6, .65],
  [0, -47, .35], [1.2, -45.8, .28], [7.6, -46.6, .4], [8.4, -48.4, .3], [6.8, -52.6, .36], [-.6, -49.6, .3], [-20, -27.6, .6]];
export const LAKE = { x: -16.5, z: -32.5, r: 6.6, y: -3.12 }, FALL = { x: 32.8, z: -14.5 }, GATE_Z = 4.7;

// distance in plan to every primitive, and the blended floor height
function column(x, z) {
  const near = []; let sw = 0, sy = 0;
  const add = (d, y, make) => { const w = Math.exp(-1.7 * Math.max(d, -2.5)); sw += w; sy += w * y; if (d < 2.4) near.push(make()); };
  for (const r of rooms) { const d = (Math.hypot((x - r[0]) / r[3], (z - r[1]) / r[4]) - 1) * Math.min(r[3], r[4]); if (d < 9) add(d, r[2], () => ({ r })); }
  for (const s of segs) {
    const { a, b, r } = s, dx = b[0] - a[0], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz), 0, 1);
    const p = Math.hypot(x - a[0] - dx * t, z - a[2] - dz * t), y = a[1] + (b[1] - a[1]) * t; if (p - r < 9) add(p - r, y, () => ({ p, y, w: r }));
  }
  if (!near.length) return null;
  let y = sy / sw - .6 * sm(LAKE.r + .6, LAKE.r - 1.6, Math.hypot(x - LAKE.x, z - LAKE.z)); y += noise(x * .6, 3, z * .6) * .09;
  return { near, y };
}
function rock(c, x, y, z) { // positive in the open air
  let d = 9;
  for (const n of c.near) {
    let e; if (n.r) { const [cx, cz, cy, rx, rz, h] = n.r, ry = h * .68, px = x - cx, py = y - cy - h * .32, pz = z - cz,
      k = Math.hypot(px / rx, py / ry, pz / rz), q = Math.hypot(px / rx / rx, py / ry / ry, pz / rz / rz); e = k < .01 ? -ry : k * (k - 1) / q; }
    else e = Math.hypot(n.p, (y - n.y - 1.05) / 1.12) - n.w;
    const k = 1, h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * .25;
  }
  d += noise(x * .38, y * .38, z * .38) * .5 + noise(x * 1.05, y * 1.05, z * 1.05) * .2;
  let air = -d;
  for (const [px, pz, r] of pillars) { const q = Math.hypot(x - px, z - pz); if (q < 3) { const f = (y - c.y - 2) / 2.4; air = Math.min(air, q - r * (1 + .55 * f * f) + noise(x * 1.6, y * 1.1, z * 1.6) * .1); } }
  const fl = y - c.y, k = .35, h = Math.max(k - Math.abs(air - fl), 0) / k;
  return Math.min(air, fl) - h * h * k * .25;
}

const grid = new Float32Array(NX * NY * NZ).fill(-1), floors = new Float32Array(W * H).fill(-99);
export const open = new Uint8Array(W * H), wide = new Uint8Array(W * H);
export const cellX = i => X0 + (i % W + .5) * CELL, cellZ = i => Z0 + ((i / W | 0) + .5) * CELL;
export const cellAt = (x, z) => clamp(Math.floor((x - X0) / CELL), 0, W - 1) + W * clamp(Math.floor((z - Z0) / CELL), 0, H - 1);

export function air(x, y, z) { // clearance from the rock at any point, read back from the same grid the mesh is made of
  const a = clamp((x - X0) / S, 0, NX - 1.001), b = clamp((y - Y0) / S, 0, NY - 1.001), c = clamp((z - Z0) / S, 0, NZ - 1.001);
  const i = a | 0, j = b | 0, k = c | 0, f = a - i, g = b - j, h = c - k, n = i + NX * (j + NY * k), A = NX, B = NX * NY;
  const l = (p, q, t) => p + (q - p) * t;
  return l(l(l(grid[n], grid[n + 1], f), l(grid[n + A], grid[n + A + 1], f), g), l(l(grid[n + B], grid[n + B + 1], f), l(grid[n + A + B], grid[n + A + B + 1], f), g), h);
}
export function normal(x, y, z, o = [0, 0, 0]) {
  const e = .22; o[0] = air(x + e, y, z) - air(x - e, y, z); o[1] = air(x, y + e, z) - air(x, y - e, z); o[2] = air(x, y, z + e) - air(x, y, z - e);
  const l = Math.hypot(...o) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return o;
}
export function floorAt(x, z) {
  const a = clamp((x - X0) / CELL - .5, 0, W - 1.001), b = clamp((z - Z0) / CELL - .5, 0, H - 1.001), i = a | 0, j = b | 0, f = a - i, g = b - j;
  let s = 0, w = 0; for (const [p, q, t] of [[0, 0, (1 - f) * (1 - g)], [1, 0, f * (1 - g)], [0, 1, (1 - f) * g], [1, 1, f * g]]) { const v = floors[i + p + W * (j + q)]; if (v > -90) { s += v * t; w += t; } }
  return w > .001 ? s / w : 0;
}

export function build() {
  for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
    const x = X0 + i * S, z = Z0 + k * S, c = column(x, z); if (!c) continue;
    for (let j = 0; j < NY; j++) { const y = Y0 + j * S; if (y > c.y - 1) grid[i + NX * (j + NY * k)] = clamp(rock(c, x, y, z), -1, 3); }
  }
  for (let i = 0; i < W * H; i++) {
    const x = cellX(i), z = cellZ(i), c = column(x, z); if (!c) continue; floors[i] = c.y;
    const a = Math.max(air(x, c.y + 1, z), air(x, c.y + .7, z)); open[i] = a > .12 ? 1 : 0; wide[i] = a > .5 && Math.hypot(x - 30, z + 13) > 7 ? 1 : 0;
  }
  setGate(false); return mesh();
}
const outside = []; // cells of the way out, shut off until the stone moves
export function setGate(isOpen) {
  if (!outside.length) for (let i = 0; i < W * H; i++) if (cellZ(i) > GATE_Z - .3 && open[i]) outside.push([i, wide[i]]);
  for (const [i, w] of outside) { open[i] = isOpen ? 1 : 0; wide[i] = isOpen && cellZ(i) < 13 ? w : 0; }
}

function mesh() { // surface nets, cut into tiles so the headset can skip what is behind you
  const id = new Int32Array(NX * NY * NZ).fill(-1), pos = [], nor = [], tiles = new Map(), A = NX, B = NX * NY;
  const cs = [0, 1, A, A + 1, B, B + 1, B + A, B + A + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], n = [0, 0, 0];
  for (let k = 0; k < NZ - 1; k++) for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const o = i + A * j + B * k; let m = 0; for (let c = 0; c < 8; c++) if (grid[o + cs[c]] > 0) m |= 1 << c; if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, q = 0;
    for (const [a, b] of E) if ((m >> a & 1) !== (m >> b & 1)) { const u = grid[o + cs[a]], v = grid[o + cs[b]], t = u / (u - v), L = s => (a >> s & 1) + ((b >> s & 1) - (a >> s & 1)) * t; x += L(0); y += L(1); z += L(2); q++; }
    x = X0 + (i + x / q) * S; y = Y0 + (j + y / q) * S; z = Z0 + (k + z / q) * S; id[o] = pos.length / 3; pos.push(x, y, z); normal(x, y, z, n); nor.push(...n);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; const key = Math.floor(pos[a * 3] / 13) + ',' + Math.floor(pos[a * 3 + 2] / 13); let t = tiles.get(key); if (!t) tiles.set(key, t = []); flip ? t.push(a, c, b, a, d, c) : t.push(a, b, c, a, c, d); };
  for (let k = 1; k < NZ - 1; k++) for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) {
    const o = i + A * j + B * k, s = grid[o] > 0;
    if (s !== grid[o + 1] > 0) quad(id[o - A - B], id[o - B], id[o], id[o - A], s);
    if (s !== grid[o + A] > 0) quad(id[o - 1 - B], id[o - 1], id[o], id[o - B], s);
    if (s !== grid[o + B] > 0) quad(id[o - 1 - A], id[o - A], id[o], id[o - 1], s);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), tiles: [...tiles.values()] };
}

/* ── How far sound has to travel to reach each spot. It bends round corners: every cell remembers the last corner it came past. ── */
export function sees(g, x0, z0, x1, z1, skip = 0) {
  const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), n = Math.ceil(l / .28);
  for (let i = 1; i < n; i++) { const t = i / n; if (t * l < skip) continue; if (!g[cellAt(x0 + dx * t, z0 + dz * t)]) return false; } return true;
}
export class Field {
  constructor() { const n = W * H; this.g = new Float32Array(n).fill(1e3); this.sx = new Float32Array(n); this.sz = new Float32Array(n); this.sd = new Float32Array(n); this.done = new Uint8Array(n); }
  run(x, z, max = 1e3, G = open) {
    const { g, sx, sz, sd, done } = this; g.fill(1e3); done.fill(0); this.x = x; this.z = z;
    const B = [], push = (i, d) => { const b = d * 4 | 0; (B[b] || (B[b] = [])).push(i); };
    const set = (i, d, a, b, c) => { g[i] = d; sx[i] = a; sz[i] = b; sd[i] = c; push(i, d); };
    let seeded = false; for (let r = 1; r < 8 && !seeded; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const px = x + a * CELL, pz = z + b * CELL, i = cellAt(px, pz); if (G[i] && !done[i]) { const d = Math.hypot(cellX(i) - x, cellZ(i) - z); if (d < g[i]) set(i, d, x, z, 0); seeded = true; } }
    let leaf = [];
    for (let b = 0; b < B.length; b++) { const q = B[b]; if (q) for (let m = 0; m < q.length; m++) {
      const c = q[m]; if (done[c]) continue; const cx = cellX(c), cz = cellZ(c), ci = c % W, cj = c / W | 0;
      if (sd[c] + Math.hypot(sx[c] - cx, sz[c] - cz) > .01 && !sees(G, sx[c], sz[c], cx, cz, sd[c] === 0 ? 1.1 : 0)) { // can't see that corner any more: turn at the best neighbour instead
        let best = 1e3, at = -1; for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) { const n = c + a + e * W; if (n === c || !done[n]) continue; const d = g[n] + Math.hypot(a, e) * CELL; if (d < best) { best = d; at = n; } }
        if (at >= 0) { g[c] = best; sx[c] = cellX(at); sz[c] = cellZ(at); sd[c] = g[at]; }
      }
      done[c] = 1; if (g[c] > max) continue;
      for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) {
        const i = ci + a, j = cj + e; if (i < 0 || j < 0 || i >= W || j >= H) continue; const n = i + j * W; if (done[n]) continue;
        const d = sd[c] + Math.hypot(sx[c] - cellX(n), sz[c] - cellZ(n)); if (d >= g[n] - 1e-4) continue;
        if (G[n]) set(n, d, sx[c], sz[c], sd[c]); else { if (g[n] > 999) leaf.push(n); g[n] = d; sx[n] = sx[c]; sz[n] = sz[c]; sd[n] = sd[c]; }
      }
    } }
    for (let r = 0; r < 4; r++) { const next = []; for (const c of leaf) { const ci = c % W, cj = c / W | 0; for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) { const i = ci + a, j = cj + e; if (i < 0 || j < 0 || i >= W || j >= H) continue; const n = i + j * W; if (G[n] || done[n]) continue; const d = sd[c] + Math.hypot(sx[c] - cellX(n), sz[c] - cellZ(n)); if (g[n] > 999) { next.push(n); g[n] = d; sx[n] = sx[c]; sz[n] = sz[c]; sd[n] = sd[c]; } } } leaf = next; } // carry it a little way into the walls so they light evenly
    return this;
  }
  at(x, z) { return this.g[cellAt(x, z)]; }
}
export const noiseFloor = floors;
