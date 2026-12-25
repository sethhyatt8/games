// The thing in the dark. It has no eyes: it goes to what it heard, and it calls out to feel for anything moving.
import * as THREE from 'three';
import { air, floorAt, wide, Field, cellAt } from './cave.js';
import { mat, emit, blip, RED } from './look.js';
import { play } from './sound.js';
const HAUNTS = [[16, -29], [10.5, -23.5], [21, -31], [29, -45], [26, -41], [5, -51], [11, -41], [-15, -39.5], [-10, -24], [-24, -31], [-9, -46.5], [38.5, -29], [25, -23], [17, -53], [-1, -18]];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), a = V(), b = V(), c = V(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V();
export class Listener {
  constructor(scene) {
    this.pos = V(16, 0, -29); this.dir = 0; this.speed = 0; this.path = new Field(); this.goal = null; this.state = 'asleep'; this.t = 0; this.click = 6; this.open = 1; this.y = 0; this.nerve = 0; this.stuck = 0;
    this.group = new THREE.Group(); scene.add(this.group); this.skin = mat(3); this.petal = mat(3, { uCol: { value: new THREE.Color(1, .09, .03) } }); this.petal.side = THREE.DoubleSide;
    this.group.visible = false;
    const seg = new THREE.CylinderGeometry(.35, 1, 1, 6, 4); seg.translate(0, .5, 0); this.limbs = new THREE.InstancedMesh(seg, this.skin, 18);
    this.body = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), this.skin, 8);
    const pg = new THREE.PlaneGeometry(1, 1, 6, 8), p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) + .5, u = p.getX(i) * 2, w = Math.sin(Math.PI * Math.min(1, v * .86 + .1)) * .23; p.setXYZ(i, u * w, v * .74, u * u * .1 - v * v * .16); } pg.computeVertexNormals();
    this.petals = new THREE.InstancedMesh(pg, this.petal, 7);
    for (const o of [this.limbs, this.body, this.petals]) { o.frustumCulled = false; this.group.add(o); }
    this.legs = Array.from({ length: 6 }, (_, i) => ({ i, side: i % 2 ? 1 : -1, along: .62 - (i >> 1) * .6, foot: V(), from: V(), to: V(), k: 1 })); this.warp(16, -29);
  }
  warp(x, z) { this.pos.set(x, floorAt(x, z), z); this.y = this.pos.y + 1.1; this.goal = null; for (const l of this.legs) { this.reach(l, l.foot); l.k = 1; } this.trail = Array.from({ length: 5 }, (_, i) => V(x - Math.sin(this.dir) * i * .3, this.y, z - Math.cos(this.dir) * i * .3)); }
  go(x, z, state, speed) { this.path.run(x, z, 1e3, wide); if (this.path.at(this.pos.x, this.pos.z) > 900) return false; this.goal = { x, z }; if (state) this.state = state; this.want = speed; this.stuck = 0; return true; }
  reach(l, out) { // where this foot would like to be: feel outwards until there is rock
    const cs = Math.cos(this.dir), sn = Math.sin(this.dir), dx = l.side * 1.3, dz = l.along * 1.7, x = dx * cs + dz * sn, z = -dx * sn + dz * cs; out.set(this.pos.x, this.y, this.pos.z);
    a.set(x, -.95, z).normalize(); for (let d = 0; d < 1.75; d += .12) { if (air(out.x + a.x * d, out.y + a.y * d, out.z + a.z * d) < .06) { return out.addScaledVector(a, d); } } out.addScaledVector(a, 1.75); out.y = floorAt(out.x, out.z); return out;
  }
  // a sound got here. Louder and nearer wins.
  hear(p, d, g) { if (this.state === 'asleep' || this.state === 'hold') return; if (this.state === 'hunt' && d > 16) return; const was = this.state; if (this.go(p.x, p.z, 'seek', 2.15)) { if (was !== 'seek' && was !== 'hunt') play('perk', this.head(), 1, null); this.nerve = 0; } }
  hunt(p) { if (this.state === 'asleep' || this.state === 'hold') return; const fresh = this.state !== 'hunt'; if (!this.go(p.x, p.z, 'hunt', 2.45 + .1 * this.level)) return; this.t = 0; if (fresh) { play('hunt', this.head(), 1, null); this.click = 1.7; } }
  head() { return { x: this.pos.x + Math.sin(this.dir) * .75, y: this.y + .1, z: this.pos.z + Math.cos(this.dir) * .75 }; }
  roam(player) { const far = HAUNTS.filter(h => { const d = Math.hypot(h[0] - player.x, h[1] - player.z), e = Math.hypot(h[0] - this.pos.x, h[1] - this.pos.z); return d > 5 && e > 6 && (this.level > 1 || h[1] < -20); }).sort((u, v) => Math.hypot(u[0] - player.x, u[1] - player.z) - Math.hypot(v[0] - player.x, v[1] - player.z)); const h = far[Math.random() < .65 ? 0 : Math.random() * far.length | 0]; if (!h || !this.go(h[0], h[1], 'roam', 1.15)) this.go(16, -29, 'roam', 1.15); }
  call(R = 15) { const h = this.head(); const e = emit(h, { R, amp: .95, color: RED, speed: 7.5, kind: 'call', fade: .5 }); play('click', h, 1, e.f); return e; }
  update(dt, player, level) {
    this.level = level; if (this.state === 'asleep') return; this.t += dt; const P = this.pos;
    if (this.goal) {
      const i = cellAt(P.x, P.z), f = this.path, near = Math.hypot(this.goal.x - P.x, this.goal.z - P.z), tx = f.sd[i] > 0 && f.g[i] < 900 ? f.sx[i] : this.goal.x, tz = f.sd[i] > 0 && f.g[i] < 900 ? f.sz[i] : this.goal.z;
      const want = Math.atan2(tx - P.x, tz - P.z); let d = want - this.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); this.dir += Math.max(-1, Math.min(1, d * 5 * dt / Math.max(dt * 4, .05))) * 4 * dt;
      this.speed += ((Math.abs(d) > 1.2 ? .35 : 1) * this.want - this.speed) * Math.min(1, dt * 4); const step = Math.min(this.speed * dt, near); const ox = P.x, oz = P.z; P.x += Math.sin(this.dir) * step; P.z += Math.cos(this.dir) * step;
      const g = air(P.x, P.y + 1, P.z); if (g < .55) { const e = .25, nx = air(P.x + e, P.y + 1, P.z) - air(P.x - e, P.y + 1, P.z), nz = air(P.x, P.y + 1, P.z + e) - air(P.x, P.y + 1, P.z - e), l = Math.hypot(nx, nz) || 1; P.x += nx / l * (.55 - g); P.z += nz / l * (.55 - g); }
      this.stuck = Math.hypot(P.x - ox, P.z - oz) < this.want * dt * .3 ? this.stuck + dt : Math.max(0, this.stuck - dt);
      if (near < .7 || this.stuck > 2.5) { const was = this.state; this.goal = null; this.stuck = 0; if (was !== 'hold') this.state = 'listen'; this.t = 0; this.wait = was === 'roam' ? 1.5 + Math.random() * 2 : 4.2; this.click = was === 'roam' ? .8 : 2; }
    } else { this.speed *= Math.exp(-dt * 6); if (this.state === 'listen' && this.t > this.wait) this.roam(player); }
    if (this.state === 'hunt' && this.t > 7) this.state = 'seek';
    if (this.state !== 'hold') { this.click -= dt; if (this.click < 0) { const hot = this.state === 'hunt'; this.call(hot ? 9 : 15); this.click = hot ? 2.1 : this.state === 'listen' ? 3 : 7.5 - level * .5 + Math.random() * 2; } }
    P.y = floorAt(P.x, P.z); this.y += (P.y + (this.state === 'hunt' ? .95 : 1.12) + Math.sin(this.t * 1.7) * .03 - this.y) * Math.min(1, dt * 5);
    this.open += ((this.state === 'hunt' ? .12 : this.state === 'listen' ? 1.15 : .7) - this.open) * Math.min(1, dt * 4); this.petal.uniforms.uGlow.value += ((this.state === 'hunt' ? .5 : this.state === 'seek' ? .1 : .025) - this.petal.uniforms.uGlow.value) * Math.min(1, dt * 3);
    for (const l of this.legs) {
      if (l.k < 1) { l.k = Math.min(1, l.k + dt / (this.state === 'hunt' ? .11 : .19)); l.foot.lerpVectors(l.from, l.to, l.k); l.foot.y += Math.sin(l.k * Math.PI) * .28; if (l.k === 1) { const d = Math.hypot(l.foot.x - player.x, l.foot.z - player.z); if (d < 16) { play('tick', l.foot, this.state === 'hunt' ? 1 : .6); if (d < 13) blip(l.foot, { R: .95, amp: .55, color: RED }); } } continue; }
      this.reach(l, b); const busy = this.legs.some(o => o !== l && o.k < 1 && (o.side === l.side || o.i >> 1 === l.i >> 1)); if (!busy && l.foot.distanceTo(b) > .52) { l.from.copy(l.foot); l.to.copy(b).addScaledVector(c.set(Math.sin(this.dir), 0, Math.cos(this.dir)), Math.min(.4, this.speed * .16)); if (air(l.to.x, l.to.y + .1, l.to.z) < 0) l.to.copy(b); l.k = 0; }
    }
    this.pose(dt);
  }
  bone(i, from, to, r0) { a.subVectors(to, from); const L = a.length() || .01; q.setFromUnitVectors(UP, a.multiplyScalar(1 / L)); this.limbs.setMatrixAt(i, m.compose(from, q, s.set(r0, L, r0))); }
  pose(dt) {
    const f = V(Math.sin(this.dir), 0, Math.cos(this.dir)), r = V(f.z, 0, -f.x), T = this.trail; T[0].set(this.pos.x, this.y, this.pos.z).addScaledVector(f, .35);
    for (let i = 1; i < 5; i++) { a.subVectors(T[i], T[i - 1]); a.y += (this.y - T[i].y) * .2; const L = a.length(); T[i].copy(T[i - 1]).addScaledVector(a, .3 / (L || 1)); }
    q.setFromAxisAngle(UP, this.dir); [.25, .34, .32, .25, .16].forEach((k, i) => this.body.setMatrixAt(i, m.compose(T[i], q, s.set(k * 1.05, k * .9, k * 1.35)))); this.body.setMatrixAt(5, m.compose(a.copy(T[0]).addScaledVector(f, .24).addScaledVector(UP, .08), q, s.set(.12, .13, .2))); this.body.setMatrixAt(6, m.compose(a.addScaledVector(f, .16), q, s.set(.15, .15, .15))); this.body.setMatrixAt(7, m.makeScale(0, 0, 0));
    const hp = V().copy(a), fq = new THREE.Quaternion().setFromAxisAngle(UP, this.dir), k = new THREE.Quaternion(), t = new THREE.Quaternion(); for (let i = 0; i < 7; i++) { k.setFromAxisAngle(c.set(0, 0, 1), i / 7 * Math.PI * 2 + Math.sin(this.t * .9) * .06); t.setFromAxisAngle(c.set(1, 0, 0), Math.PI / 2 - this.open * (1.05 + .1 * Math.sin(this.t * 2.3 + i * 2))); this.petals.setMatrixAt(i, m.compose(hp, q.copy(fq).multiply(k).multiply(t), s.set(1.35, 1.35, 1.35))); }
    for (const l of this.legs) { const hip = V().copy(T[Math.min(3, l.i >> 1)]).addScaledVector(r, l.side * .16), L1 = 1.08, L2 = 1.3; a.subVectors(l.foot, hip); const d = Math.min(a.length(), L1 + L2 - .02); a.normalize(); const foot = V().copy(hip).addScaledVector(a, d), x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x)); const u = V().copy(UP).addScaledVector(r, l.side * .35); u.addScaledVector(a, -u.dot(a)).normalize(); const knee = V().copy(hip).addScaledVector(a, x).addScaledVector(u, h);
      this.bone(l.i * 3, hip, knee, .07); this.bone(l.i * 3 + 1, knee, foot, .045); this.bone(l.i * 3 + 2, knee, V().copy(knee).addScaledVector(u, .16), .03); }
    this.limbs.instanceMatrix.needsUpdate = this.body.instanceMatrix.needsUpdate = this.petals.instanceMatrix.needsUpdate = true;
  }
}
