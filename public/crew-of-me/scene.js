// Everything you see: the rooftop, the stations, the crew, the clock and the notice board.
import * as THREE from 'three';
import { TOP, BEAT, HOT, handleAt, padFrame, FRAME } from './sim.js';
export const C = { cream: '#f6e9d0', ink: '#14282e', red: '#e4472f', teal: '#1f6470', deep: '#123a44', wood: '#9a5b35', iron: '#3a4a52', stone: '#d9c9ae' };
export const CREW = [{ name: 'Red', c: '#e8503a' }, { name: 'Blue', c: '#3f7ff0' }, { name: 'Yellow', c: '#f2b52c' }, { name: 'Green', c: '#3fbf8d' }];
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
const DISPLAY = '"Dela Gothic One",system-ui,sans-serif', BODY = '"Familjen Grotesk",system-ui,sans-serif';

/* One merged, vertex-coloured mesh per thing keeps the headset's draw calls low. */
const flat = new THREE.MeshLambertMaterial({ vertexColors: true });
class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    g = g.index ? g.toNonIndexed() : g; const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? V(...s) : V(s, s, s));
    g.applyMatrix4(m); const c = new THREE.Color(color), a = g.attributes; for (const v of a.position.array) this.p.push(v); for (const v of a.normal.array) this.n.push(v); for (let i = 0; i < a.position.count; i++) this.c.push(c.r, c.g, c.b); return this;
  }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return g; }
  mesh(mat = flat) { return new THREE.Mesh(this.geo(), mat); }
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.round(n * .7)), tor = (r, t, a = TAU) => new THREE.TorusGeometry(r, t, 8, 28, a), lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
const shade = (c, k) => { const x = new THREE.Color(c); return k < 0 ? x.multiplyScalar(1 + k) : x.lerp(new THREE.Color('#fff'), k); };

/* ── the rooftop ── */
export const DIPPER = [[-1.5, .75], [-.95, .62], [-.55, .42], [-.1, .25], [-.02, -.25], [.68, -.32], [.8, .28]];
export function buildWorld(scene) {
  scene.add(new THREE.HemisphereLight(0xcfeaf0, 0x7a4a3a, 1.7)); const sun = new THREE.DirectionalLight(0xffd9b0, 1.9); sun.position.set(3, 5, 2.5); scene.add(sun);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { flash: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float flash;varying vec3 d;void main(){float h=normalize(d).y;vec3 a=vec3(.93,.55,.36),b=vec3(.36,.47,.45),c=vec3(.035,.16,.21),e=vec3(.012,.06,.1);
      vec3 k=mix(a,b,smoothstep(-.12,.13,h));k=mix(k,c,smoothstep(.08,.42,h));k=mix(k,e,smoothstep(.4,1.,h));k+=flash*vec3(.5,.42,.25)*(.4+.6*h);gl_FragColor=vec4(pow(k,vec3(1./1.25)),1.);}` }));
  scene.add(sky);
  const pts = []; for (let i = 0; i < 420; i++) { const y = .22 + Math.random() * .75, a = Math.random() * TAU, r = Math.sqrt(1 - y * y); pts.push(r * Math.cos(a) * 75, y * 75, r * Math.sin(a) * 75); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfe6e4, size: 1.6, sizeAttenuation: false, transparent: true, opacity: .55 })));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(7, 48), new THREE.MeshBasicMaterial({ color: 0xf7e3bd })); moon.position.set(22, 25, 58); moon.lookAt(0, 0, 0); scene.add(moon);
  // the roof itself: a terrace on top of a very tall chimney
  const k = new Kit(); k.add(cyl(3.4, 3.4, .18, 56), C.stone, 0, -.09, 0).add(cyl(3.5, 3.5, .1, 56), C.red, 0, -.16, 0);
  [[2.05, '#c8b391'], [1.98, C.stone], [.62, C.teal], [.56, C.deep]].forEach(([r, c], i) => k.add(cyl(r, r, .006, 48), c, 0, .003 + i * .002, 0));
  for (let i = 0; i < 5; i++) k.add(cyl(2.7 + i * .22, 2.92 + i * .22, 6, 40), i % 2 ? C.cream : C.red, 0, -3.2 - i * 6, 0);
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; k.add(cyl(.025, .025, .8, 6), C.cream, Math.sin(a) * 3.3, .4, Math.cos(a) * 3.3); }
  k.add(tor(3.3, .035), C.red, 0, .8, 0, Math.PI / 2).add(tor(3.3, .02), C.cream, 0, .45, 0, Math.PI / 2); scene.add(k.mesh());
  const far = new Kit(); for (let i = 0; i < 13; i++) { const a = i * 2.4 + .5, r = 17 + (i * 7) % 24, h = -7 + (i * 5) % 11, w = .9 + (i % 3) * .5; for (let j = 0; j < 4; j++) far.add(cyl(w * (1 + j * .07), w * (1.07 + j * .07), 3, 12), j % 2 ? '#8e6b5a' : ['#a8553e', '#3b6a70', '#b98b46'][i % 3], Math.sin(a) * r, h - 1.5 - j * 3, Math.cos(a) * r); } scene.add(far.mesh());
  const puff = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshLambertMaterial({ color: 0xf3cdb0, emissive: 0x7a4a3c, emissiveIntensity: .5 }), 150), o = new THREE.Object3D();
  for (let i = 0; i < 150; i++) { const a = i * 2.399, r = 7 + Math.sqrt(i) * 4.2; o.position.set(Math.sin(a) * r, -9.5 + Math.sin(i * 1.7) * 1.4, Math.cos(a) * r); const s = 2.6 + (i * 13 % 10) * .3; o.scale.set(s * 1.5, s * .55, s * 1.4); o.updateMatrix(); puff.setMatrixAt(i, o.matrix); } scene.add(puff);
  // the Dipper, filled in one star at a time
  const dip = new THREE.Group(), at = p => V(p[0] * 13, 27 + p[1] * 13, -58), stars = DIPPER.map(p => { const m = new THREE.Mesh(starGeo(1.5, .5), new THREE.MeshBasicMaterial({ color: 0xffe9b0 })); m.position.copy(at(p)); dip.add(m); return m; });
  dip.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([0, 1, 2, 3, 4, 5, 6, 3].map(i => at(DIPPER[i]))), new THREE.LineBasicMaterial({ color: 0xcfe6e4, transparent: true, opacity: .28 }))); scene.add(dip);
  return { sky, lightStars(done) { stars.forEach((m, i) => { m.material.color.set(done[i] ? 0xffe9a8 : 0x4d7a82); m.scale.setScalar(done[i] ? 1 : .35); }); } };
}
function starGeo(r, d) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? r * .52 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: r * .12, bevelThickness: d * .3, bevelSegments: 1 }).translate(0, 0, -d / 2); }

/* ── things you carry ── */
const lump = () => new THREE.DodecahedronGeometry(.062, 0);
const carry = {
  raw: () => { const k = new Kit().add(lump(), '#6b5a78'); for (let i = 0; i < 6; i++) k.add(new THREE.OctahedronGeometry(.017), '#ffd36a', Math.cos(i * 2.4) * .05, Math.sin(i * 1.7) * .045, Math.sin(i * 2.4) * .05); return k.geo(); },
  shaped: () => new Kit().add(starGeo(.075, .035), '#d9a25a').geo(), glazed: () => new Kit().add(starGeo(.075, .035), '#fff0b8').geo(),
  hammer: () => new Kit().add(cyl(.014, .016, .3, 10), C.wood, 0, 0, -.08, Math.PI / 2).add(cyl(.036, .036, .13, 14), C.iron, 0, 0, -.2).add(cyl(.039, .039, .02, 14), C.red, 0, .05, -.2).add(cyl(.039, .039, .02, 14), C.red, 0, -.05, -.2).geo() };
const GEO = Object.fromEntries(Object.entries(carry).map(([k, f]) => [k, f()]));
const glow = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffc24a, emissiveIntensity: .75 }), owed = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .32, depthWrite: false }), owedLine = new THREE.LineBasicMaterial({ color: 0xffffff });
export class Things {
  constructor(parent) { this.g = new THREE.Group(); parent.add(this.g); this.m = new Map(); }
  sync(objs, alpha, live) {
    const seen = new Set();
    for (const o of objs) {
      const key = o.kind + o.iou; let m = this.m.get(o.id); if (m && m.key !== key) { this.g.remove(m); m = null; }
      if (!m) { m = o.iou ? new THREE.Mesh(GEO[o.kind], owed) : new THREE.Mesh(GEO[o.kind], o.kind === 'glazed' ? glow : flat); if (o.iou) { m.add(new THREE.LineSegments(new THREE.EdgesGeometry(GEO[o.kind], 40), owedLine)); const t = label('IOU', '#fff', C.ink, .05); t.position.set(0, .12, 0); m.add(t); } m.key = key; this.m.set(o.id, m); this.g.add(m); }
      seen.add(o.id); const l = o.hand && live(o.hand);
      if (l) { m.position.copy(l.p); m.quaternion.copy(l.q); }
      else { m.position.set(...o.prev).lerp(V(...o.p), alpha); m.quaternion.set(...o.q); if (o.dock) { if (o.dock.kind === 'rest') m.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)); else if (o.kind !== 'raw') m.quaternion.setFromEuler(new THREE.Euler(o.dock.kind === 'glaze' ? 0 : Math.PI / 2, o.id, 0)); if (o.kind === 'raw' && o.hits) m.scale.set(1 + o.hits * .12, 1 - o.hits * .2, 1 + o.hits * .12); } else if (!o.hand && o.kind !== 'hammer') m.rotateOnWorldAxis(V(.6, .8, 0), o.age * .15); }
    }
    for (const [id, m] of this.m) if (!seen.has(id)) { this.g.remove(m); this.m.delete(id); }
  }
}
function canvasTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, g: c.getContext('2d'), t }; }
/** A small tag that always faces the player. */
export function label(text, bg, fg, h = .06) {
  const { c, g } = canvasTex(8, 8); const font = `700 54px ${BODY}`; g.font = font; const w = Math.ceil(g.measureText(text).width) + 48; c.width = w; c.height = 80; g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, 80, 14); g.fill(); g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 43);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(h * w / 80, h, 1); s.renderOrder = 8; return s;
}

/* ── the machine ── */
const LABEL = { key: 'Key', lid: 'Lid lever', pump: 'Bellows', crate: 'Ore', anvil: 'Anvil', glaze: 'Glaze pot', rest: 'Hammer hook' };
export class Machine {
  constructor(parent, level) {
    this.g = new THREE.Group(); parent.add(this.g); this.level = level; this.moving = new Map(); this.tags = [];
    const k = new Kit(); // the kiln
    k.add(lathe([[.0, .1], [.3, .12], [.4, .35], [.42, .6], [.36, .88], [.27, 1.06], [.25, 1.16], [.27, 1.18], [.2, 1.18], [.19, 1.0], [0, .95]]), C.teal).add(lathe([[.425, .5], [.44, .53], [.44, .62], [.425, .65]]), C.red).add(tor(.235, .035), C.cream, 0, 1.18, 0, Math.PI / 2);
    for (let i = 0; i < 3; i++) k.add(cyl(.035, .05, .2, 10), C.iron, Math.sin(i * 2.1) * .27, .08, Math.cos(i * 2.1) * .27);
    for (let i = 0; i < 16; i++) k.add(ball(.014, 8), C.cream, Math.sin(i / 16 * TAU) * .443, .575, Math.cos(i / 16 * TAU) * .443);
    this.kiln = k.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xd63a00, emissiveIntensity: 0 })); this.g.add(this.kiln);
    this.fire = new THREE.Mesh(new THREE.CircleGeometry(.2, 28), new THREE.MeshBasicMaterial({ color: 0xff9a3c })); this.fire.rotation.x = -Math.PI / 2; this.fire.position.y = 1.1; this.g.add(this.fire);
    this.lid = new THREE.Group(); this.lid.position.set(0, 1.21, -.24); this.lid.add(new Kit().add(lathe([[0, .07], [.08, .065], [.2, .03], [.25, 0], [0, 0]]), C.cream, 0, 0, .24).add(ball(.03), C.red, 0, .09, .24).mesh()); this.g.add(this.lid);
    this.pads = level.pads.map((d, i) => {
      const f = padFrame(d.a), g = new THREE.Group(), col = CREW[i].c; g.position.set(...f.o); g.rotation.y = f.a; this.g.add(g);
      const k = new Kit().add(box(1, .05, .42), C.cream, 0, TOP - .025, -.43).add(box(.98, .07, .4), col, 0, TOP - .085, -.43).add(box(.9, .74, .3), C.deep, 0, .5, -.45).add(box(.94, .1, .34), C.ink, 0, .06, -.45);
      for (let j = -2; j <= 2; j++) k.add(cyl(.008, .008, .6, 6), C.teal, j * .17, .5, -.297);
      k.add(cyl(.46, .46, .012, 36), col, 0, .012, 0).add(cyl(.4, .4, .012, 36), C.cream, 0, .016, 0);
      for (const p of d.parts) this.part(k, g, p, `${i}${p.kind}`);
      g.add(k.mesh()); const tags = new THREE.Group(); g.add(tags); this.tags.push(tags);
      for (const p of d.parts) { const t = label(LABEL[p.kind], C.ink, C.cream, .042), h = handleAt(p, 0); t.position.set(p.x, h[1] + .13, h[2]); tags.add(t); }
      return g;
    });
  }
  part(k, g, p, id) {
    const x = p.x, z = p.z, mv = (m, px, py, pz) => { m.position.set(px, py, pz); g.add(m); this.moving.set(id, m); return m; };
    if (p.kind === 'key') { k.add(box(.07, .3, .05), C.teal, x, TOP + .12, z - .06).add(cyl(.06, .06, .05, 20), C.iron, x, TOP + .24, z - .05, Math.PI / 2); mv(new Kit().add(cyl(.018, .018, .06, 10), C.iron, 0, 0, 0, Math.PI / 2).add(tor(.055, .018), C.red, .1, 0, .02).add(tor(.055, .018), C.red, -.1, 0, .02).add(ball(.03), C.cream, 0, 0, .02).mesh(), x, TOP + .24, z - .02); }
    if (p.kind === 'lid') { k.add(box(.12, .05, .16), C.iron, x, TOP + .02, z).add(cyl(.04, .04, .13, 16), C.teal, x, TOP + .03, z, 0, 0, Math.PI / 2); mv(new Kit().add(cyl(.013, .017, .24, 10), C.cream, 0, .13, 0).add(ball(.036), C.red, 0, .26, 0).mesh(), x, TOP + .02, z); }
    if (p.kind === 'pump') { k.add(box(.2, .03, .2), C.wood, x, TOP + .015, z); mv(new Kit().add(box(.2, .02, .18), C.wood, 0, -.04, 0).add(cyl(.013, .013, .05, 10), C.iron, 0, -.02, 0).add(cyl(.017, .017, .17, 12), C.red, 0, 0, 0, 0, 0, Math.PI / 2).mesh(), x, TOP + .36, z); const b = new Kit(); for (let i = 0; i < 6; i++) b.add(box(i % 2 ? .19 : .16, 1 / 6, i % 2 ? .17 : .14), i % 2 ? '#b0432f' : '#7d2f24', 0, (i + .5) / 6, 0); const m = b.mesh(); m.position.set(x, TOP + .03, z); g.add(m); this.moving.set(id + 'b', m); }
    if (p.kind === 'crate') { for (const s of [-1, 1]) k.add(box(.25, .11, .015), C.wood, x, TOP + .055, z + s * .11).add(box(.015, .11, .23), '#83492a', x + s * .12, TOP + .055, z); for (let i = 0; i < 6; i++) k.add(lump(), i % 2 ? '#6b5a78' : '#5c4d6b', x + (i % 3 - 1) * .07, TOP + .07 + (i % 2) * .02, z + (i < 3 ? -.045 : .05), i, i * 2); }
    if (p.kind === 'anvil') k.add(box(.18, .03, .13), C.iron, x, TOP + .015, z).add(box(.08, .05, .08), C.iron, x, TOP + .05, z).add(box(.2, .04, .12), '#536670', x, TOP + .09, z).add(new THREE.ConeGeometry(.05, .1, 14), '#536670', x - .15, TOP + .09, z, 0, 0, Math.PI / 2);
    if (p.kind === 'glaze') k.add(lathe([[.05, 0], [.1, .02], [.12, .07], [.105, .115], [.115, .12], [.09, .12], [.09, .08]]), C.red, x, TOP, z).add(cyl(.092, .092, .01, 24), '#ffe9a8', x, TOP + .09, z);
    if (p.kind === 'rest') k.add(box(.12, .02, .1), C.iron, x, TOP + .01, z).add(cyl(.01, .01, .16, 8), C.iron, x + .05, TOP + .09, z).add(cyl(.01, .01, .16, 8), C.iron, x - .05, TOP + .09, z).add(cyl(.008, .008, .1, 8), C.red, x, TOP + .16, z, 0, 0, Math.PI / 2);
  }
  sync(sim, alpha, live) {
    for (const p of sim.parts) {
      const id = `${p.pad}${p.kind}`, m = this.moving.get(id); if (!m) continue; const v = lerp(p.pv ?? p.v, p.v, alpha);
      if (p.kind === 'key') m.rotation.z = -Math.sign(p.x) * v * Math.PI / 2;
      if (p.kind === 'lid') m.rotation.x = (90 - (100 - 80 * v)) * Math.PI / 180;
      if (p.kind === 'pump') { m.position.y = TOP + .1 + (1 - v) * .26; this.moving.get(id + 'b').scale.y = .04 + (1 - v) * .26; }
    }
    this.lid.rotation.x = -(sim.hasLid ? sim.lid : 1) * 1.9; const h = sim.heat; this.kiln.material.emissiveIntensity = h * .42; this.fire.material.color.setRGB(1, .3 + h * .55, .1 + h * .5);
  }
  dispose() { this.g.parent.remove(this.g); this.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
}

/* ── the crew ── */
export function glove(col, side) {
  const g = new THREE.Group(), s = side ? 1 : -1, c = shade(col, .35), cuff = shade(col, -.2);
  const base = () => new Kit().add(ball(.047), c, 0, 0, 0, 0, 0, 0, [.62, 1, .95]).add(cyl(.036, .042, .045, 14), cuff, 0, .062, 0);
  const open = base(), shut = base();
  for (let i = 0; i < 4; i++) { const z = -.03 + i * .02; open.add(new THREE.CapsuleGeometry(.0115, .045, 3, 8), c, -s * .004, -.066 + Math.abs(i - 1.2) * .006, z); shut.add(new THREE.CapsuleGeometry(.0125, .026, 3, 8), c, -s * .026, -.03, z, 0, 0, Math.PI / 2); }
  open.add(new THREE.CapsuleGeometry(.0125, .035, 3, 8), c, -s * .012, -.02, -.055, -.9); shut.add(new THREE.CapsuleGeometry(.0125, .03, 3, 8), c, -s * .032, -.018, -.044, -.2, 0, 1);
  const a = open.mesh(), b = shut.mesh(); g.add(a, b); g.set = v => { a.visible = !v; b.visible = v; }; g.set(false); return g;
}
const HATS = [
  (k, c) => k.add(new THREE.SphereGeometry(.135, 18, 8, 0, TAU, 0, Math.PI / 2), c, 0, .035, 0).add(cyl(.17, .17, .014, 24), c, 0, .04, -.02).add(box(.035, .03, .15), shade(c, .4), 0, .165, 0),
  (k, c) => { k.add(cyl(.115, .11, .1, 20), c, 0, .1, 0); for (let i = 0; i < 6; i++) k.add(ball(.065, 10), shade(c, .35), Math.sin(i) * .075, .19, Math.cos(i) * .075); },
  (k, c) => k.add(cyl(.12, .13, .1, 20), c, 0, .09, 0).add(cyl(.135, .135, .02, 20), shade(c, -.3), 0, .055, 0).add(cyl(.1, .1, .015, 20), shade(c, -.3), 0, .055, -.075, .15),
  (k, c) => k.add(cyl(.105, .1, .2, 20), c, 0, .16, 0).add(cyl(.18, .18, .014, 24), c, 0, .06, 0).add(cyl(.106, .106, .035, 20), shade(c, .5), 0, .085, 0)];
const limb = new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, .5, 0), UP = V(0, 1, 0);
function bone(m, a, b) { m.position.copy(a); const d = b.clone().sub(a), l = d.length() || 1e-4; m.scale.set(m.r, l, m.r); m.quaternion.setFromUnitVectors(UP, d.divideScalar(l)); }
export class Worker {
  constructor(parent, i, angle) {
    this.g = new THREE.Group(); parent.add(this.g); this.f = padFrame(angle); this.angle = this.f.a; const c = CREW[i].c, dark = shade(c, -.32), mat = col => new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: .16 }), skin = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: c, emissiveIntensity: .14 });
    const h = new Kit().add(ball(.115, 18), shade(c, .45), 0, 0, 0, 0, 0, 0, [.95, 1.08, .98]).add(ball(.024, 10), shade(c, .15), 0, -.015, -.118); for (const s of [-1, 1]) h.add(ball(.017, 10), '#10191c', s * .042, .02, -.101, 0, 0, 0, [.8, 1.3, .6]).add(ball(.026, 8), shade(c, .35), s * .108, 0, 0); h.add(box(.07, .016, .02), dark, 0, -.055, -.1); HATS[i](h, c); this.head = h.mesh(skin);
    this.body = new Kit().add(lathe([[0, 0], [.13, 0], [.165, .1], [.17, .28], [.15, .43], [.07, .5], [.05, .54], [0, .54]], 20), c, 0, 0, 0, 0, 0, 0, [1.12, 1, .82]).add(box(.17, .15, .02), dark, 0, .3, -.135).add(box(.02, .22, .02), dark, .07, .41, -.115, -.35).add(box(.02, .22, .02), dark, -.07, .41, -.115, -.35).mesh(skin);
    this.hands = [glove(c, 0), glove(c, 1)]; const L = (col, r) => { const m = new THREE.Mesh(limb, mat(col)); m.r = r; return m; };
    this.arms = [0, 1].map(() => [L(c, .043), L(shade(c, .12), .037)]); this.legs = [0, 1].map(() => L(dark, .065)); this.boots = [0, 1].map(s => { const m = new Kit().add(box(.1, .08, .2), C.ink, 0, .06, -.03).add(ball(.05), C.ink, 0, .06, -.12).mesh(); const p = this.f.out([s ? .1 : -.1, 0, .05]); m.position.set(...p); m.rotation.y = this.angle + (s ? -.15 : .15); return m; });
    this.g.add(this.head, this.body, ...this.hands, ...this.arms.flat(), ...this.legs, ...this.boots); this.bubble = label('?!', '#fff', C.red, .12); this.bubble.visible = false; this.g.add(this.bubble); this.bub = 0;
  }
  huh() { this.bub = 90; }
  pose(track, t) {
    const n = track.length / FRAME, a = Math.min(Math.floor(t), n - 1), b = Math.min(a + 1, n - 1), k = t - Math.floor(t), A = a * FRAME, B = b * FRAME, T = track;
    const v = o => V(lerp(T[A + o], T[B + o], k), lerp(T[A + o + 1], T[B + o + 1], k), lerp(T[A + o + 2], T[B + o + 2], k)), q = o => new THREE.Quaternion(T[A + o], T[A + o + 1], T[A + o + 2], T[A + o + 3]).slerp(new THREE.Quaternion(T[B + o], T[B + o + 1], T[B + o + 2], T[B + o + 3]), k);
    const hp = v(0), hq = q(3); this.head.position.copy(hp); this.head.quaternion.copy(hq);
    const fw = V(0, 0, -1).applyQuaternion(hq), hy = Math.atan2(-fw.x, -fw.z), dy = Math.atan2(Math.sin(hy - this.angle), Math.cos(hy - this.angle)), yaw = this.angle + dy * .45, neck = hp.clone().add(V(0, -.15, .02).applyQuaternion(hq)), o = this.f.o, hip = V(lerp(o[0], hp.x, .55), Math.max(.35, neck.y - .56), lerp(o[2], hp.z, .55));
    const up = neck.clone().sub(hip), l = up.length(); this.body.position.copy(hip); this.body.quaternion.setFromUnitVectors(UP, up.normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw)); this.body.scale.set(1, l / .54, 1);
    const side = V(Math.cos(yaw), 0, -Math.sin(yaw));
    for (const s of [0, 1]) {
      const m = s ? 1 : -1, h = v(7 + s * 8), hqq = q(10 + s * 8), glove = this.hands[s]; glove.position.copy(h); glove.quaternion.copy(hqq); glove.set(T[A + 14 + s * 8] > .5);
      const sh = neck.clone().addScaledVector(side, m * .165).add(V(0, -.07, 0)), w = h.clone().add(V(0, .07, 0).applyQuaternion(hqq)), d = w.clone().sub(sh), D = d.length(), L = Math.max(.27, D / 2 + .002), bend = Math.sqrt(Math.max(0, L * L - D * D / 4)), dir = d.divideScalar(D || 1), pole = V(0, -1, 0).addScaledVector(side, m * .5); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const el = sh.clone().lerp(w, .5).addScaledVector(pole, bend); bone(this.arms[s][0], sh, el); bone(this.arms[s][1], el, w); bone(this.legs[s], this.boots[s].position.clone().add(V(0, .1, 0)), hip.clone().addScaledVector(side, m * .07).add(V(0, .05, 0)));
    }
    this.bubble.visible = this.bub-- > 0; this.bubble.position.copy(hp).add(V(0, .42, 0));
  }
  dispose() { this.g.parent.remove(this.g); }
}

/* ── the clock over the kiln: the plan you are making with yourself ── */
const MARK = { key: 'key', throw: 'dot', made: 'star', glazed: 'star', iou: 'owe', lidopen: 'on', lidshut: 'off' };
export class Clock {
  constructor(parent) { this.x = canvasTex(1024, 1024); this.g = new THREE.Group(); this.g.position.set(0, 1.95, 0); this.g.scale.setScalar(.88); parent.add(this.g); const m = map => new THREE.MeshBasicMaterial({ map, transparent: true }); this.face = new THREE.Mesh(new THREE.CircleGeometry(.42, 64), m(this.x.t)); this.g.add(this.face); const back = new THREE.Mesh(new THREE.CircleGeometry(.44, 48), new THREE.MeshLambertMaterial({ color: C.red, side: THREE.DoubleSide })); back.position.z = -.012; this.g.add(back);
    this.hand = new THREE.Group(); const n = new THREE.Mesh(new THREE.PlaneGeometry(.01, .2), new THREE.MeshBasicMaterial({ color: C.red })); n.position.set(0, .3, .006); const tip = new THREE.Mesh(new THREE.CircleGeometry(.014, 16), n.material); tip.position.set(0, .405, .007); this.hand.add(n, tip); this.g.add(this.hand); this.key = ''; }
  turn(frac) { this.hand.rotation.z = -frac * TAU; }
  draw(s) { // {beats,beat,big,lanes:[{color,marks}],stars,need,heat,keys}
    const key = JSON.stringify([s.big, s.sub, s.stars, s.heat && Math.round(s.heat * 25), s.lanes.map(l => l.marks.length + '/' + (l.marks.at(-1)?.tick || 0)), s.beats]); if (key === this.key) return; this.key = key;
    const { g, t } = this.x, R = 512; g.clearRect(0, 0, 1024, 1024); g.save(); g.translate(R, R); g.fillStyle = C.cream; g.beginPath(); g.arc(0, 0, 510, 0, TAU); g.fill();
    const at = (tick, r) => { const a = tick / (s.beats * BEAT) * TAU - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r, a]; };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let b = 0; b < s.beats; b++) { const major = b % 4 === 0, [x, y] = at(b * BEAT, 470); g.fillStyle = C.ink; if (major || s.beats < 20 && b % 2 === 0) { g.font = `700 ${major ? 48 : 36}px ${BODY}`; g.fillText(b || s.beats, x, y); } else { g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); } }
    s.lanes.forEach((L, i) => {
      const r = 412 - i * 42; g.lineWidth = 34; g.strokeStyle = L.on ? L.color + '40' : '#14282e14'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); let open = null; g.strokeStyle = g.fillStyle = L.color;
      for (const m of [...L.marks, { type: 'lidshut', tick: s.beats * BEAT }]) { const k = MARK[m.type]; if (k === 'on') open = m.tick; if (k === 'off' && open !== null) { g.lineWidth = 14; g.beginPath(); g.arc(0, 0, r, at(open, 1)[2], at(m.tick, 1)[2]); g.stroke(); open = null; } }
      for (const m of L.marks) { const k = MARK[m.type], [x, y, a] = at(m.tick, r); g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); g.beginPath();
        if (k === 'dot') { g.arc(0, 0, 13, 0, TAU); m.iou ? (g.lineWidth = 5, g.stroke()) : g.fill(); } if (k === 'key') { g.rect(-8, -21, 16, 42); g.fill(); } if (k === 'star') { for (let j = 0; j < 10; j++) { const q = j * Math.PI / 5, z = j % 2 ? 9 : 20; g.lineTo(Math.sin(q) * z, -Math.cos(q) * z); } g.fill(); }
        if (k === 'owe') { g.moveTo(0, -20); g.lineTo(20, 0); g.lineTo(0, 20); g.lineTo(-20, 0); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 7; g.stroke(); } g.restore(); } });
    g.fillStyle = C.ink; g.font = `400 ${String(s.big).length > 3 ? 74 : 150}px ${DISPLAY}`; g.fillText(s.big, 0, -46); g.font = `700 50px ${BODY}`; g.fillText(s.sub, 0, 48);
    let y = 104; if (s.heat !== null) { g.fillStyle = '#14282e22'; g.fillRect(-130, y - 16, 260, 32); g.fillStyle = s.heat >= HOT ? C.red : '#e39a4a'; g.fillRect(-130, y - 16, 260 * s.heat, 32); g.fillStyle = C.ink; g.fillRect(-130 + 260 * HOT - 3, y - 25, 7, 50); g.font = `700 42px ${BODY}`; g.fillText("heat", 0, y + 50); }
    g.restore(); t.needsUpdate = true;
  }
}

/* ── the notice board: what to do, and the buttons ── */
export const BW = 720, BH = 900, BS = .56 / BW;
export class Board {
  constructor(parent) { this.x = canvasTex(BW, BH); this.g = new THREE.Group(); parent.add(this.g); this.m = new THREE.Mesh(new THREE.PlaneGeometry(BW * BS, BH * BS), new THREE.MeshBasicMaterial({ map: this.x.t, transparent: true })); const b = new Kit().add(box(BW * BS + .03, BH * BS + .03, .02), C.red, 0, 0, -.013).mesh(); this.back = b; this.g.add(this.m, b); this.buttons = []; this.key = ''; }
  /** d: {kicker, title, blocks:[{text,size,color,bold,gap,bg}], buttons:[{id,label,main,color,w}], small} */
  draw(d, hover) {
    const key = JSON.stringify([d, hover]); if (key === this.key) return; this.key = key; const { g, t } = this.x; g.clearRect(0, 0, BW, BH); this.back.visible = !d.small; if (!d.small) { g.fillStyle = C.cream; g.fillRect(0, 0, BW, BH); }
    const wrap = (text, w) => { const out = []; let l = ''; for (const x of text.split(' ')) { const n = l ? l + ' ' + x : x; if (g.measureText(n).width > w && l) { out.push(l); l = x; } else l = n; } out.push(l); return out; };
    let y = 40; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillStyle = C.ink;
    if (d.kicker) { g.font = `700 30px ${BODY}`; g.fillText(d.kicker, 40, y); y += 42; } if (d.title) { g.fillStyle = C.red; g.font = `400 60px ${DISPLAY}`; for (const l of wrap(d.title, 640)) { g.fillText(l, 40, y); y += 68; } y += 10; }
    for (const b of d.blocks || []) { const s = b.size || 32; g.font = `${b.bold ? 700 : 500} ${s}px ${BODY}`; const ls = wrap(b.text, b.bg ? 600 : 640), h = ls.length * s * 1.25; if (b.bg) { g.fillStyle = b.bg; g.beginPath(); g.roundRect(30, y, 660, h + 26, 10); g.fill(); y += 15; } g.fillStyle = b.color || C.ink; for (const l of ls) { g.fillText(l, b.bg ? 54 : 40, y); y += s * 1.25; } y += (b.bg ? 11 : 0) + (b.gap ?? 18); }
    this.over = y; this.buttons = []; let x = 30, by = BH - 30, row = [], rows = [[]]; for (const b of d.buttons || []) { const w = b.w || 660; if (x + w > BW - 20) { rows.push([]); x = 30; } rows.at(-1).push({ ...b, x, w }); x += w + 12; }
    for (const r of rows.reverse()) { by -= 84; for (const b of r) { const on = hover === b.id; b.y = by; b.h = 74; this.buttons.push(b); g.beginPath(); g.roundRect(b.x, by, b.w, 74, 10); g.fillStyle = b.color || (b.main ? C.red : C.cream); g.fill(); g.lineWidth = on ? 9 : 4; g.strokeStyle = on ? '#fff' : b.main ? C.red : C.ink; g.stroke(); if (on) { g.lineWidth = 4; g.strokeStyle = C.ink; g.stroke(); } g.fillStyle = b.color || b.main ? (b.ink || '#fff') : C.ink; g.font = `700 34px ${BODY}`; const lw = g.measureText(b.label).width; if (lw > b.w - 20) g.font = `700 ${Math.floor(34 * (b.w - 20) / lw)}px ${BODY}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(b.label, b.x + b.w / 2, by + 39); } by -= 8; }
    this.top = by; t.needsUpdate = true;
  }
  hit(lx, ly, pad = 6) { const x = lx / BS + BW / 2, y = BH / 2 - ly / BS; return this.buttons.find(b => x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad) || null; }
}
/* ── sparks ── */
export class Sparks {
  constructor(parent, n = 220) { this.n = n; this.i = 0; this.s = Array.from({ length: n }, () => ({ l: 0 })); this.m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.012), new THREE.MeshBasicMaterial(), n); this.m.frustumCulled = false; this.o = new THREE.Object3D(); for (let i = 0; i < n; i++) this.m.setColorAt(i, new THREE.Color()); parent.add(this.m); }
  burst(at, color, n = 14, speed = 1.6, big = 1) { for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % this.n, a = Math.random() * TAU, u = Math.random(); this.s[i] = { p: V(...at), v: V(Math.cos(a) * speed * u, speed * (.4 + Math.random()), Math.sin(a) * speed * u), l: 1, big }; this.m.setColorAt(i, new THREE.Color(Array.isArray(color) ? color[k % color.length] : color)); } this.m.instanceColor.needsUpdate = true; }
  tick(dt) { this.s.forEach((s, i) => { if (s.l > 0) { s.l -= dt * 1.3; s.v.y -= 4 * dt; s.p.addScaledVector(s.v, dt); this.o.position.copy(s.p); } this.o.scale.setScalar(s.l > 0 ? s.l * s.big : 0); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); }); this.m.instanceMatrix.needsUpdate = true; }
}
export { starGeo, glow };
