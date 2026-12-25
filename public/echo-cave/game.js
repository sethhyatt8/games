import * as THREE from 'three';
import * as Cave from './cave.js';
import { U, mat, emit, blip, flow, hush, loud, soft, reach, IVORY, RED, DRIP } from './look.js';
import { Listener } from './listener.js';
import * as Sound from './sound.js';
const { air, floorAt } = Cave, play = Sound.play, $ = i => document.getElementById(i), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), UP = V(0, 1, 0);

/* ── stage ── */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight); renderer.setClearColor(0);
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); document.body.prepend(renderer.domElement); const canvas = renderer.domElement;
const scene = new THREE.Scene(), rig = new THREE.Group(), camera = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, .05, 90); camera.rotation.order = 'YXZ'; rig.add(camera); scene.add(rig);
addEventListener('resize', () => { if (renderer.xr.isPresenting) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

/* ── the cave ── */
const rock = mat(0); {
  const g = Cave.build(), P = new THREE.BufferAttribute(g.pos, 3), N = new THREE.BufferAttribute(g.nor, 3);
  for (const t of g.tiles) { const b = new THREE.BufferGeometry(); b.setAttribute('position', P); b.setAttribute('normal', N); b.setIndex(new THREE.BufferAttribute(new Uint32Array(t), 1)); const box = new THREE.Box3(), v = V(); for (const i of t) box.expandByPoint(v.fromArray(g.pos, i * 3)); b.boundingBox = box; b.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); scene.add(new THREE.Mesh(b, rock)); }
}
let seed = 7; const sr = (a = 0, b = 1) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; };
{ // stalactites and stalagmites
  const g = new THREE.CylinderGeometry(.03, 1, 1, 9, 9), p = g.attributes.position; g.translate(0, .5, 0); for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = Math.pow(1 - y, .55) / Math.max(1 - y * .97, .03) * (1 + .13 * Cave.noise(y * 7, p.getX(i) * 3, p.getZ(i) * 3)) * .8; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals();
  const M = []; const add = (x, y, z, r, h, down) => M.push(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(down ? Math.PI : 0, sr(0, 6), sr(-.07, .07))), V(r, h, r)));
  for (let i = 0; i < 9000 && M.length < 330; i++) { const x = sr(-28, 42), z = sr(-57, 4), c = Cave.cellAt(x, z); if (!Cave.open[c]) continue; const y = floorAt(x, z); let t = y + 1; while (air(x, t, z) > 0 && t < 7.9) t += .2; const h = t - y; if (h < 2.7 || Cave.noise(x * .35, 5, z * .35) < -.05) continue;
    const L = Math.min(sr(.25, 1) ** 1.6 * (h - 2.1), 3.2); add(x, t + .15, z, .07 + L * .075, L + .2, true); const wall = air(x, y + 1, z); if (wall < 1.1 && sr() < .6 && Math.hypot(x - Cave.LAKE.x, z - Cave.LAKE.z) > 7) add(x, y - .12, z, sr(.09, .2), sr(.25, 1.1), false); }
  const m = new THREE.InstancedMesh(g, rock, M.length); M.forEach((o, i) => m.setMatrixAt(i, o)); m.computeBoundingSphere(); scene.add(m);
}
{ const w = new THREE.Mesh(new THREE.CircleGeometry(8.6, 40).rotateX(-Math.PI / 2), mat(1)); w.position.set(Cave.LAKE.x, Cave.LAKE.y, Cave.LAKE.z); scene.add(w); }
const inWater = p => Math.hypot(p.x - Cave.LAKE.x, p.z - Cave.LAKE.z) < 8.5 && floorAt(p.x, p.z) < Cave.LAKE.y - .04;

/* waterfall: always murmuring, so always faintly there. Nothing you do beside it can be heard. */
const fallPos = V(Cave.FALL.x, floorAt(Cave.FALL.x, Cave.FALL.z), Cave.FALL.z), nearFall = p => Math.hypot(p.x - fallPos.x, p.z - fallPos.z) < 6.2, streaks = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: U.uTime },
  vertexShader: `uniform float uTime; varying float vT; varying vec2 vU; void main(){ vec3 b=vec3(instanceMatrix[3]); float s=instanceMatrix[0][0], ph=fract(uTime*(.62+s*.25)+s*7.31); vT=ph; vU=uv; float y=b.y-ph*ph*7.6; vec4 v=viewMatrix*vec4(b.x,y+position.y*(.3+ph*.9),b.z,1.); v.x+=position.x*.02; gl_Position=projectionMatrix*v; }`,
  fragmentShader: `varying float vT; varying vec2 vU; void main(){ float a=(1.-abs(vU.x*2.-1.))*sin(vU.y*3.14159); gl_FragColor=vec4(vec3(.26,.5,.62)*a*.75*smoothstep(0.,.12,vT),1.); }` });
{ const n = 260, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), streaks, n); for (let i = 0; i < n; i++) { const a = sr(0, 6.28), r = sr() * .75; m.setMatrixAt(i, new THREE.Matrix4().makeScale(sr(.2, 1), 1, 1).setPosition(fallPos.x + Math.cos(a) * r * 1.3, fallPos.y + 7.2, fallPos.z + Math.sin(a) * r * .6)); } m.frustumCulled = false; scene.add(m); }

/* singing stones */
const NOTES = [293.66, 349.23, 392, 440, 523.25];
const stones = [[-4.4, -18.6, 0xffb340], [-22.6, -36.2, 0x36d6ff], [33.4, -9.6, 0x6dff8c], [34, -47.6, 0xff74d4], [2.2, -52.6, 0x9d80ff]].map(([x, z, col], i) => {
  const y = floorAt(x, z), g = new THREE.Group(), m = mat(2, { uCol: { value: new THREE.Color(col) }, uGlow: { value: 0 } }), geo = new THREE.CylinderGeometry(.62, 1, 1, 6, 1); geo.translate(0, .5, 0); const tip = new THREE.ConeGeometry(.62, .3, 6); tip.translate(0, 1.15, 0);
  for (let k = 0; k < 8; k++) { const o = new THREE.Group(); for (const q of [geo, tip]) { const f = q.toNonIndexed(); f.computeVertexNormals(); o.add(new THREE.Mesh(f, m)); } const a = k * 2.4, r = k ? .17 + .03 * k : 0, h = k ? sr(.35, .8) : 1.12; o.position.set(Math.cos(a) * r, -.08, Math.sin(a) * r); o.rotation.set(Math.sin(a) * r * 1.5, sr(0, 3), -Math.cos(a) * r * 1.5); o.scale.set(k ? .1 : .15, h, k ? .1 : .15); g.add(o); }
  g.position.set(x, y, z); scene.add(g); return { i, g, m, p: V(x, y + .6, z), color: new THREE.Color(col), note: NOTES[i], awake: false, glow: 0, ring: 0, quiet: 0 };
});

/* the stone across the way out */
const gate = new THREE.Group(), gateMat = mat(4); { const d = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.65, .75, 40, 3), gateMat); d.rotation.x = Math.PI / 2; gate.add(d); const rim = new THREE.Mesh(new THREE.TorusGeometry(1.45, .1, 8, 40), gateMat); rim.position.z = -.4; gate.add(rim); }
const seals = stones.map((s, i) => { const a = Math.PI / 2 + (i - 2) * -.62, m = mat(2, { uCol: { value: s.color }, uGlow: { value: .03 } }), o = new THREE.Mesh(new THREE.OctahedronGeometry(.17), m); o.position.set(-Math.cos(a) * 1.45, Math.sin(a) * 1.45, -.46); gate.add(o); return m; }); gate.position.set(0, floorAt(0, 4) + 1.35, Cave.GATE_Z); gateMat.uniforms.uC.value.set(0, gate.position.y); scene.add(gate);

/* outside */
const sky = new THREE.Mesh(new THREE.PlaneGeometry(150, 80), new THREE.ShaderMaterial({ uniforms: { uDay: U.uDay }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uDay; varying vec2 u; float r(float x,float s){return sin(x*7.+s)*.5+sin(x*17.+s*3.)*.24+sin(x*41.+s)*.08;}
 void main(){ float y=u.y, x=u.x*3.; vec3 c=mix(vec3(1.,.70,.42),vec3(.98,.86,.70),smoothstep(.42,.56,y)); c=mix(c,vec3(.45,.66,.86),smoothstep(.52,.95,y)); float d=length((u-vec2(.5,.53))*vec2(1.87,1.)); c+=vec3(1.,.8,.5)*(exp(-d*9.)*.7+smoothstep(.028,.022,d)); 
 for(int i=0;i<4;i++){ float f=float(i), h=.475-f*.05+r(x,f*2.3)*(.012+f*.006); c=mix(c,mix(vec3(.86,.62,.50),vec3(.13,.17,.17),f/3.),smoothstep(h+.0015,h-.0015,y)); } gl_FragColor=vec4(c*uDay,1.); }` })); sky.position.set(-1, 4, 62); sky.rotation.y = Math.PI; scene.add(sky); sky.visible = false;

/* drips: the cave's own small sounds. They mark the way and nothing minds them. */
const drips = [[.6, -5.5], [-1.4, -10.5], [1.6, -15.5], [-6.5, -20.6], [-11.3, -25.6], [5.2, -18.6], [10.6, -24.8], [13.8, -31.5], [21.7, -27], [27, -19.5], [22, -35.8], [28.6, -42.5], [12.2, -38.6], [6.2, -47], [-14.8, -41], [-8.5, -47.3], [19, -53.4], [38.8, -28], [-17, -30], [-14, -35], [2.2, 2.4]].map(([x, z]) => ({ p: V(x, Math.max(floorAt(x, z), Math.hypot(x - Cave.LAKE.x, z - Cave.LAKE.z) < 6 ? Cave.LAKE.y : -99), z), t: rnd(0, 5), every: rnd(3.2, 6.5) }));

/* ── hands ── */
const TIPS = 25, handGeo = new THREE.IcosahedronGeometry(1, 1), hands = [0, 1].map(i => { const m = new THREE.InstancedMesh(handGeo, new THREE.MeshBasicMaterial({ color: 0x5c4a34 }), TIPS + 5); m.frustumCulled = false; m.visible = false; m.instanceColor = null; rig.add(m); return { i, m, on: false, p: V(), l: V(), q: new THREE.Quaternion(), hist: [], speed: 0, down: false, was: false, holding: null, origin: null, glow: 0, kind: '' }; });
const gems = stones.map((s, i) => { const o = new THREE.Mesh(new THREE.OctahedronGeometry(.0085), new THREE.MeshBasicMaterial({ color: 0x16120d })); rig.add(o); o.visible = false; return o; });
const JOINTS = ['wrist', ...['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'].flatMap(f => (f === 'thumb' ? ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'] : ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']).map(k => f + '-' + k))];
const M4 = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), tv = V(), tw = V();
function gripPose(h, curl) { // an open or closing hand drawn round a controller
  const s = h.i ? -1 : 1; let n = 0; const put = (x, y, z, r) => h.m.setMatrixAt(n++, M4.compose(tv.set(x * s, y, z).applyQuaternion(h.q).add(h.l), Q0, tw.setScalar(r))); put(0, 0, .055, .014);
  for (let j = 0; j < 4; j++) put(.028 + .006 * j, .004 + j * .004, .03 - j * .024, .0095 - j * .0008); // thumb
  for (let f = 0; f < 4; f++) { let y = -.004, z = .02, a = .12; put((.021 - f * .0145), y, z, .009); const L = [.05, .032, .023, .018].map(v => v * (1 - Math.abs(f - 1) * .09)); for (let k = 0; k < 4; k++) { y -= Math.sin(a) * L[k]; z -= Math.cos(a) * L[k]; a += .28 + curl * .85; put(.021 - f * .0145, y, z, .0088 - k * .0009); } }
}
const pebbles = [], pebGeo = new THREE.IcosahedronGeometry(.028, 1); { const p = pebGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * .66); }
const newPebble = () => { const m = new THREE.Mesh(pebGeo, new THREE.MeshBasicMaterial({ color: 0xffd9a0 })); scene.add(m); return { m, p: m.position, v: V(), hits: 0, age: 0, rest: false }; };

/* ── words that float in front of you ── */
const pc = document.createElement('canvas'); pc.width = 1024; pc.height = 300; const px = pc.getContext('2d'), pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.24, .363), new THREE.MeshBasicMaterial({ map: pt, transparent: true, depthTest: false, depthWrite: false, opacity: 0 })); panel.renderOrder = 50; scene.add(panel); const say = { text: '', until: 0, a: 0, last: '' };
function words(text, secs = 6, color = '#ffdfae') { say.last = text; if (text === say.text) { say.until = G.time + secs; return; } say.text = text; say.until = G.time + secs; px.clearRect(0, 0, 1024, 300); px.font = '600 45px "Albert Sans",system-ui,sans-serif'; px.textAlign = 'center'; px.textBaseline = 'middle'; const lines = []; let l = ''; for (const w of text.split(' ')) { if (px.measureText(l + w).width > 940) { lines.push(l); l = ''; } l += w + ' '; } lines.push(l); px.shadowColor = '#000'; px.shadowBlur = color === '#2a1c0c' ? 0 : 16; px.fillStyle = color; lines.forEach((t, i) => { for (let k = 0; k < 2; k++) px.fillText(t.trim(), 512, 150 + (i - (lines.length - 1) / 2) * 60); }); pt.needsUpdate = true; }
const veil = new THREE.Mesh(new THREE.SphereGeometry(.25, 12, 8), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false })); veil.renderOrder = 40; camera.add(veil);

/* ── the game ── */
const beast = new Listener(scene), G = { phase: 'title', time: 0, clock: 0, woken: 0, last: null, pebbles: 0, caught: 0, tut: 0, walked: 0, gateK: 0, gateOpen: false, paused: false, wakeAt: 0, redSeen: 0, xr: false, mode: 'flat', calm: false, steps: false, fade: 1, fadeTo: 0, fadeCol: 0, fadeRate: 1.5 };
const me = { p: V(0, 1.6, 0), yaw: 0, loco: 0, motion: 0, vel: V(), stride: 0, head: [], moving: 0, turned: false, stepped: false, clapAt: 0, still: 0 }, keys = {}, flat = { yaw: 0, pitch: 0 };
function spawn(x, z, yaw = 0) { rig.position.set(0, 0, 0); rig.rotation.y = yaw; if (!G.xr) { flat.yaw = 0; flat.pitch = 0; camera.position.set(0, 1.62, 0); camera.rotation.set(0, 0, 0); } else { const v = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ').y; rig.rotation.y = yaw - v; } tv.copy(camera.position); tv.applyAxisAngle(UP, rig.rotation.y); rig.position.set(x - tv.x, floorAt(x, z), z - tv.z); rig.updateMatrixWorld(true); camera.getWorldPosition(me.p); me.head.length = 0; }
function begin() {
  hush(); for (const p of pebbles) scene.remove(p.m); pebbles.length = 0; for (const h of hands) h.holding = null; stones.forEach(s => { s.awake = false; s.glow = 0; }); gems.forEach(g => g.material.color.set(0x16120d)); seals.forEach(s => s.uniforms.uGlow.value = .03);
  Object.assign(G, { phase: 'play', time: 0, clock: 0, woken: 0, last: null, pebbles: 0, caught: 0, tut: 0, walked: 0, gateK: 0, gateOpen: false, wakeAt: 0, redSeen: 0, tutAt: 0, calm: $('calm').checked, steps: $('steps').checked, fade: 1, fadeTo: 0, fadeCol: 0, fadeRate: .5 });
  Cave.setGate(false); gate.position.x = 0; gateMat.uniforms.uC.value.x = 0; gate.rotation.z = 0; U.uDay.value = 0; sky.visible = false; beast.state = 'asleep'; beast.group.visible = false; beast.warp(16, -29); say.text = ''; say.until = 0; spawn(0, .6);
}
const TUT = { pad: ['Squeeze a trigger to pick up a pebble. Swing, and let go.', 'Clap your hands together, or press A.', 'Walk with the left stick. A gentle push is silent. Turn with the right.', 'Some stones sing back when sound finds them. Go and touch one.'],
  hand: ['Pinch with your right hand to pick up a pebble. Swing, and let go.', 'Clap your hands together.', 'Pinch with your left hand and push it the way you want to go. A small push is silent.', 'Some stones sing back when sound finds them. Go and touch one.'],
  flat: ['Click to throw a pebble.', 'Press Space to clap.', 'Walk with W A S D. Hold Shift to creep without a sound. Drag to look.', 'Some stones sing back when sound finds them. Walk up to one and press E.'] };

// anything you do that makes noise
function noise(p, R, amp, name, vol, hear, o = {}) { const e = emit(p, { R, amp, hear, ...o }); play(name, p, vol, e.f, o.note); return e; }
function clap(p) { if (G.time - me.clapAt < .45) return; me.clapAt = G.time; noise(p, 15, 1.15, 'clap', 1, 24); rumble(.6, 40); if (G.tut === 1) next(); if (G.woken === 5 && !G.gateOpen && Math.hypot(p.x, p.z - Cave.GATE_Z) < 4.5) openGate(); }
function rumble(v, ms, i = 2) { hands.forEach(h => { if (i === 2 || i === h.i) h.src?.gamepad?.hapticActuators?.[0]?.pulse?.(Math.min(1, v), ms); }); }
function next() { G.tut++; G.tutAt = G.time + 1.6; say.until = Math.min(say.until, G.time + .5); }
function toss(p, v) { const b = p; b.v.copy(v); b.hits = 0; b.age = 0; b.rest = false; b.free = true; pebbles.push(b); if (pebbles.length > 24) scene.remove(pebbles.shift().m); G.pebbles++; }
function touchStone(s) {
  if (s.awake) { if (G.time - s.ring > 2.5) { s.ring = G.time; s.glow = 1; noise(s.p, 14, .9, 'crystal', .5, 20, { color: s.color, note: s.note }); } return; }
  s.awake = true; s.ring = G.time; s.glow = 1.6; G.last = s; G.woken++; noise(s.p, 27, 1.7, 'crystal', 1, 60, { color: s.color, note: s.note, fade: .11, speed: 10 }); rumble(1, 400); gems[s.i].material.color.copy(s.color); seals[s.i].uniforms.uGlow.value = .75; if (G.tut < 4) G.tut = 4;
  if (G.woken === 1) { words('One note. Five open the way out.', 4); if (!G.calm) G.wakeAt = G.time + 5.5; } else if (G.woken === 5) words('Five notes. Go back to where you woke, and touch the round stone.', 10); else words(['', '', 'Two notes.', 'Three notes. It is getting better at this.', 'Four notes. One left.'][G.woken], 5);
}
function openGate() {
  G.gateOpen = true; G.phase = 'gate'; G.gateK = 0; Cave.setGate(true); sky.visible = true; stones.forEach((s, i) => setTimeout(() => play('crystal', gate.position, .6, null, s.note), i * 130)); const e = emit({ x: 0, y: 1.3, z: 3.6 }, { R: 30, amp: 1.5, hear: 200, fade: .12 }); play('rumble', gate.position, 1, null); rumble(1, 1500); words('Go.', 4);
  if (!G.calm) { if (Math.hypot(beast.pos.x, beast.pos.z) > 22) beast.warp(4.5, -18.6); beast.state = 'seek'; beast.go(0, 2, 'seek', 2.3); }
}
function catchMe() { if (G.phase === 'caught') return; G.phase = 'caught'; G.caught++; G.caughtAt = G.time; play('caught'); rumble(1, 600); G.fadeCol = 0x3a0300; G.fadeTo = 1; G.fadeRate = 4; }
function comeBack() { const s = G.last, open = G.gateOpen; let x = 0, z = .6, yaw = 0; if (s) { const f = new Cave.Field().run(0, 0), i = Cave.cellAt(s.p.x, s.p.z); let best = null, bd = 9; for (let a = 0; a < 6.28; a += .4) { const px = s.p.x + Math.cos(a) * 1.5, pz = s.p.z + Math.sin(a) * 1.5, c = air(px, floorAt(px, pz) + 1, pz); if (c > .5 && f.at(px, pz) < bd + 900 && (!best || c > best[2])) best = [px, pz, c]; } if (best && !open) { [x, z] = best; yaw = Math.atan2(x - s.p.x, z - s.p.z); } }
  hush(); spawn(x, z, open ? Math.PI : yaw); for (const h of hands) { if (h.holding) scene.remove(h.holding.m); h.holding = null; } let far = [16, -29], d = 0; for (const h of [[16, -29], [30, -45], [5, -50], [-15, -39.5], [-1, -17]]) { const k = Math.hypot(h[0] - x, h[1] - z); if (k > d && (open ? h[1] === -17 : 1)) { d = k; far = h; } } beast.warp(...far); beast.roam({ x, z }); beast.click = 9; if (open) beast.go(0, 6, 'seek', 2);
  G.phase = open ? 'gate' : 'play'; G.fadeCol = 0; G.fadeTo = 0; G.fadeRate = .6; words(open ? 'It found you. The way is still open.' : s ? 'It found you. You are back at the last stone you woke.' : 'It found you. Listen first, then move.', 5); }
function win() { G.phase = 'won'; G.wonAt = G.time; G.fadeCol = 0xfff1d8; G.fadeTo = 1; G.fadeRate = .5; play('dawn'); const m = Math.floor(G.clock / 60), s = Math.floor(G.clock % 60); G.result = `Out in ${m}:${String(s).padStart(2, '0')}. ${G.pebbles} ${G.pebbles === 1 ? 'pebble' : 'pebbles'} thrown. ${G.calm ? 'You had the cave to yourself.' : G.caught ? `Found ${G.caught} ${G.caught === 1 ? 'time' : 'times'}.` : 'It never found you.'}`; }

/* ── moving ── */
function collide(p) { for (let k = 0; k < 4; k++) { const f = floorAt(p.x, p.z); let a = 9, y = 0; for (const h of [.55, 1.1]) { const v = air(p.x, f + h, p.z); if (v < a) { a = v; y = f + h; } } if (a > .3) break; const e = .2, nx = air(p.x + e, y, p.z) - air(p.x - e, y, p.z), nz = air(p.x, y, p.z + e) - air(p.x, y, p.z - e), l = Math.hypot(nx, nz); if (l < 1e-4) break; p.x += nx / l * (.31 - a); p.z += nz / l * (.31 - a); } if (!G.gateOpen && p.z > 3.95) p.z = 3.95; }
function travel(dt) {
  camera.getWorldPosition(me.p); let x = 0, z = 0, turn = 0, frame = null; // x,z: wish in head space, length 0..1
  if (G.phase === 'play' || G.phase === 'gate') {
    if (!G.xr) { x = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); z = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0); const l = Math.hypot(x, z); if (l) { const k = (keys.ShiftLeft || keys.ShiftRight ? .42 : 1) / l; x *= k; z *= k; } flat.yaw += ((keys.ArrowLeft || keys.KeyQ ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * dt * 1.9; }
    for (const h of hands) if (h.on && h.src) { const ax = h.src.gamepad?.axes; if (h.kind === 'pad' && ax) { const sx = ax[2] || 0, sy = ax[3] || 0; if (h.i === 0) { if (Math.hypot(sx, sy) > .14) { x = sx; z = sy; } } else turn = sx; } else if (h.kind === 'hand' && h.i === 0 && h.origin) { const d = tv.subVectors(h.l, h.origin); d.y = 0; const l = d.length(); if (l > .025) { const k = Math.min(1, (l - .025) / .1) / l; x = d.x * k; z = d.z * k; frame = rig.rotation.y; } } }
  }
  if (Math.abs(turn) > .65 && !me.turned) { me.turned = true; const a = -Math.sign(turn) * Math.PI / 6, b = V(me.p.x, 0, me.p.z); rig.rotation.y += a; rig.position.sub(b).applyAxisAngle(UP, a).add(b); } else if (Math.abs(turn) < .35) me.turned = false;
  const l = Math.min(1, Math.hypot(x, z)); if (frame === null) { const e = camera.getWorldDirection(tv); frame = Math.atan2(-e.x, -e.z); if (Math.abs(e.y) > .95) frame = rig.rotation.y + camera.rotation.y; }
  let sp = l < .05 ? 0 : l < .62 ? .55 + l * .7 : 2.15; const a = Math.atan2(x, z) + frame, water = inWater(me.p); if (water) sp *= .72; const go = V(Math.sin(a) * sp, 0, Math.cos(a) * sp), was = me.p.clone(), q = me.p.clone();
  if (G.steps && G.xr) { go.multiplyScalar(0); if (l > .6 && !me.stepped) { me.stepped = true; const creep = Object.values(hands).some(h => h.src?.gamepad?.buttons[1]?.pressed && h.i === 0); for (let i = 0; i < (creep ? 3 : 6); i++) { q.x += Math.sin(a) * .2; q.z += Math.cos(a) * .2; collide(q); } G.fade = Math.max(G.fade, .85); if (!creep) footfall(q, 1); me.walkT = creep ? .1 : .45; } else if (l < .3) me.stepped = false; me.walkT = Math.max(0, (me.walkT || 0) - dt); me.loco = me.walkT > 0 ? 2 : 0; }
  else { me.vel.lerp(go, 1 - Math.exp(-dt * 12)); q.addScaledVector(me.vel, dt); me.loco = me.vel.length(); }
  collide(q); const dx = q.x - was.x, dz = q.z - was.z; rig.position.x += dx; rig.position.z += dz; me.p.x = q.x; me.p.z = q.z; const f = floorAt(q.x, q.z); rig.position.y += (f - rig.position.y) * Math.min(1, dt * 9); const d = Math.hypot(dx, dz); G.walked += d;
  me.stride += d; if (!(G.steps && G.xr) && me.stride > .74) { me.stride = 0; footfall(me.p, me.loco > 1.25 ? 1 : water ? .55 : .15); }
}
function footfall(p, v) { const q = { x: p.x, y: floorAt(p.x, p.z) + .02, z: p.z }, w = inWater(p); if (w) q.y = Cave.LAKE.y + .02; blip(q, { R: v > .9 ? 2.6 : 1.25, amp: v > .9 ? .5 : .2 }); play(w ? 'splash' : 'step', q, w ? .1 + .5 * v : v); const reachR = v > .9 ? (w ? 13 : 7) : w ? 5 : 0; if (reachR && !nearFall(p) && beastNear(p) < reachR) beast.state === 'hunt' ? beast.hunt(p) : beast.hear(p, 1); }
const beastNear = p => beast.state === 'asleep' ? 99 : Math.hypot(p.x - beast.pos.x, p.z - beast.pos.z);

function readHands(frame, dt) {
  const seen = [false, false]; let mode = 'flat';
  if (G.xr && frame) { const ref = renderer.xr.getReferenceSpace(); mode = G.mode === 'flat' ? 'pad' : G.mode;
    for (const s of frame.session.inputSources) { const i = s.handedness === 'left' ? 0 : s.handedness === 'right' ? 1 : -1; if (i < 0 || seen[i]) continue; const h = hands[i]; h.src = s; let ok = false;
      if (s.hand) { mode = 'hand'; const J = JOINTS.map(n => frame.getJointPose(s.hand.get(n), ref)); if (J[0] && J[10]) { ok = true; h.kind = 'hand'; const c = J[10].transform.position; h.pl = h.pl || V(); h.pl.copy(c); const a = J[4]?.transform.position, b = J[9]?.transform.position; if (a && b) { const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); h.down = h.was ? d < .034 : d < .02; h.next = V((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); } J.forEach((j, n) => { if (j) h.m.setMatrixAt(n, M4.compose(tv.copy(j.transform.position), Q0, tw.setScalar(Math.max(.0045, (j.radius || .009) * .72)))); }); h.palm = V(c.x, c.y, c.z); } }
      else if (s.gripSpace) { mode = 'pad'; const g = frame.getPose(s.gripSpace, ref); if (g) { ok = true; h.kind = 'pad'; h.next = V().copy(g.transform.position); h.palm = h.next.clone(); h.q.copy(g.transform.orientation); const b = s.gamepad?.buttons || []; const t = Math.max(b[0]?.value || 0, b[1]?.value || 0); h.down = h.was ? t > .35 : t > .6; h.curl = t; if (b[4]?.pressed && !h.a && i === 1) clap(hands[1].p); h.a = b[4]?.pressed; if (b[5]?.pressed && !h.b) say.until = G.time + 5; h.b = b[5]?.pressed; } }
      if (ok) { seen[i] = true; const jump = h.on && h.next.distanceTo(h.l) > .45; h.l.copy(h.next); if (h.kind === 'pad') gripPose(h, .3 + .7 * h.curl); if (!h.on || jump) h.hist.length = 0; h.hist.push({ t: G.time, p: h.l.clone(), palm: h.palm }); while (h.hist.length > 9) h.hist.shift(); h.p.copy(h.l).applyMatrix4(rig.matrixWorld); h.m.instanceMatrix.needsUpdate = true; } }
  }
  G.mode = G.xr ? mode : 'flat';
  for (const h of hands) {
    h.on = seen[h.i]; h.m.visible = h.on; if (!h.on) { h.speed = 0; if (h.holding && G.xr) { scene.remove(h.holding.m); h.holding = null; } h.was = h.down = false; h.origin = null; continue; }
    const a = h.hist[Math.max(0, h.hist.length - 6)], b = h.hist[h.hist.length - 1], T = b.t - a.t; h.v = T > 0 ? b.p.clone().sub(a.p).multiplyScalar(1 / T) : V(); h.speed = h.v.length(); const walk = h.kind === 'hand' && h.i === 0;
    if (h.down && !h.was) { if (walk) h.origin = h.l.clone(); else if (!h.holding && G.phase !== 'title') { h.holding = newPebble(); rumble(.25, 20, h.i); } }
    if (!h.down) { h.origin = null; if (h.holding) { const v = h.v.clone().multiplyScalar(1.45).applyAxisAngle(UP, rig.rotation.y).add(me.vel); toss(h.holding, v); h.holding = null; } }
    if (h.holding) { h.holding.p.copy(h.kind === 'pad' ? tv.set(0, -.01, -.045).applyQuaternion(h.q).add(h.l) : h.l).applyMatrix4(rig.matrixWorld); } h.was = h.down;
    h.glow += (Math.min(1, me.motion) - h.glow) * Math.min(1, dt * 8); const hot = G.redSeen > G.time; h.m.material.color.setRGB(hot ? .95 : .2 + .42 * h.glow, hot ? .12 : .15 + .3 * h.glow, hot ? .05 : .09 + .16 * h.glow);
  }
  const L = hands[0]; gems.forEach((g, i) => { g.visible = L.on; if (L.on) { const w = L.kind === 'pad' ? tv.set((i - 2) * .013, .018, .068).applyQuaternion(L.q).add(L.l) : tv.setFromMatrixPosition((L.m.getMatrixAt(0, M4), M4)).add(tw.set((i - 2) * .013, .026, 0)); g.position.copy(w); } });
  if (hands[0].on && hands[1].on) { const [a, b] = hands, d = a.palm.distanceTo(b.palm); if (me.apart !== undefined && a.hist.length > 4 && b.hist.length > 4) { const o = a.hist[a.hist.length - 5].palm.distanceTo(b.hist[b.hist.length - 5].palm), T = G.time - a.hist[a.hist.length - 5].t, close = (o - d) / Math.max(T, .01); const lim = a.kind === 'hand' ? .1 : .16; if (d < lim && me.armed && close > .55 && !a.holding && !b.holding) { me.armed = false; clap(tv.copy(a.p).add(b.p).multiplyScalar(.5).clone()); } if (d > lim + .07) me.armed = true; } me.apart = d; me.nearest = Math.min(me.nearest ?? 9, d); }
}

/* ── each step of the world ── */
function pebbleStep(b, dt) {
  b.age += dt; if (b.rest) return; const n = Math.max(1, Math.ceil(b.v.length() * dt / .09)), h = dt / n;
  for (let i = 0; i < n; i++) { b.v.y -= 9.8 * h; b.p.addScaledVector(b.v, h);
    for (const s of stones) if (Math.hypot(b.p.x - s.p.x, b.p.z - s.p.z) < .3 && Math.abs(b.p.y - s.p.y) < .75 && G.time - s.ring > .6) { s.ring = G.time; s.glow = Math.max(s.glow, .9); noise(s.p, 17, 1.1, 'crystal', .55, 30, { color: s.color, note: s.note }); b.v.x *= -.4; b.v.z *= -.4; if (G.tut === 0) next(); }
    if (!G.gateOpen && b.p.z > 4.15 && Math.hypot(b.p.x, b.p.y - gate.position.y) < 2.6) { b.p.z = 4.15; b.v.z = -Math.abs(b.v.z) * .45; impact(b, 5); }
    if (Math.hypot(b.p.x - Cave.LAKE.x, b.p.z - Cave.LAKE.z) < 8.5 && b.p.y < Cave.LAKE.y && floorAt(b.p.x, b.p.z) < Cave.LAKE.y - .05) { b.p.y = Cave.LAKE.y; impact(b, b.v.length(), true); b.rest = true; b.m.visible = false; b.age = 99; return; }
    if (air(b.p.x, b.p.y, b.p.z) < .03) { const N = tv.fromArray(Cave.normal(b.p.x, b.p.y, b.p.z)), vn = b.v.dot(N); let g = 0; while (air(b.p.x, b.p.y, b.p.z) < .03 && g++ < 12) b.p.addScaledVector(N, .025); if (vn < 0) { const sp = -vn; b.v.addScaledVector(N, -vn * 1.45); b.v.multiplyScalar(.8); if (sp > .9) impact(b, sp); else if (b.v.length() < .55) { b.rest = true; return; } } }
    if (b.p.y < -12 || b.age > 12) { b.rest = true; return; } }
}
function impact(b, sp, wet) { b.hits++; const k = Math.min(1, sp / 7); if (b.hits === 1) { noise(b.p, 6.5 + 9 * k, .75 + .5 * k, wet ? 'splash' : 'pebble', .45 + .55 * k, 9 + 13 * k); if (G.tut === 0) next(); } else if (b.hits < 7) { blip(b.p, { R: 1.2 + 2.6 * k, amp: .45 }); play(wet ? 'splash' : 'pebble', b.p, k * .6); if (k > .3 && !nearFall(b.p) && beastNear(b.p) < 6) beast.hear(b.p, 1); } }
function tick(dt) {
  G.time += dt; U.uTime.value += dt; const live = G.phase === 'play' || G.phase === 'gate'; if (live) G.clock += dt; travel(dt);
  // how much are you moving right now?
  me.head.push({ t: G.time, p: camera.position.clone() }); while (me.head.length > 12) me.head.shift(); const o = me.head[0], hv = me.head.length > 6 && G.xr ? camera.position.distanceTo(o.p) / Math.max(.05, G.time - o.t) : 0; const raw = Math.max(me.loco / .3, hv / .42, hands[0].speed / .75, hands[1].speed / .75); me.motion = Math.max(raw, me.motion - dt * 5); 
  flow(dt); for (const s of loud) if (s.on && s.kind !== 'title') waves(s);
  for (const b of pebbles) pebbleStep(b, dt); while (pebbles.length && pebbles[0].rest && pebbles[0].age > 14) scene.remove(pebbles.shift().m);
  for (const d of drips) if ((d.t -= dt) < 0) { d.t = d.every * rnd(.85, 1.15); if (Math.hypot(d.p.x - me.p.x, d.p.z - me.p.z) < 24) { blip(d.p, { R: 2.4, amp: .6, color: DRIP }); play('drip', d.p); } }
  if ((G.fallT = (G.fallT || 0) - dt) < 0) { G.fallT = .55; if (Math.hypot(me.p.x - fallPos.x, me.p.z - fallPos.z) < 24) blip({ x: fallPos.x + rnd(-.8, .8), y: fallPos.y + .1, z: fallPos.z + rnd(-.5, .5) }, { R: 4.6, amp: .34, color: DRIP }); }
  for (const s of stones) { s.glow = Math.max(s.awake ? .2 + .07 * Math.sin(G.time * 1.3 + s.i) : 0, s.glow - dt * (s.awake ? .28 : .6)); s.m.uniforms.uGlow.value = s.glow; if (s.awake && (s.quiet -= dt) < 0) { s.quiet = 6; blip(s.p, { R: 5.5, amp: .42, color: s.color }); if (Math.hypot(s.p.x - me.p.x, s.p.z - me.p.z) < 16) play('answer', s.p, .35, null, s.note / 2); }
    if (live) for (const h of hands) if (h.on && Math.hypot(h.p.x - s.p.x, h.p.z - s.p.z) < .36 && Math.abs(h.p.y - s.p.y) < .75) { if (!s.awake || h.speed > .5) touchStone(s); } }
  if (live) { if (G.woken === 5 && !G.gateOpen) for (const h of hands) if (h.on && h.p.z > 3.75 && Math.hypot(h.p.x, h.p.y - gate.position.y) < 2.4) openGate();
    if (G.tut < 4 && G.time > G.tutAt + (G.tut ? 0 : 2) && say.until < G.time) words(TUT[G.mode][G.tut], 9); if (G.tut === 2) { if (G.tutWalk === undefined) G.tutWalk = G.walked; if (G.walked - G.tutWalk > 5) { G.tutWalk = undefined; next(); } }
    if (G.wakeAt && G.time > G.wakeAt) { G.wakeAt = 0; beast.warp(6.2, -19); beast.state = 'hold'; beast.group.visible = true; beast.level = 1; beast.dir = -1.5; beast.call(22); G.after = G.time + 4.2; }
    if (G.after && G.time > G.after) { G.after = 0; words('Something answered. When the red sound comes, stop moving.', 8, '#ff7a5c'); beast.state = 'roam'; beast.go(16, -29, 'roam', 1.5); beast.click = 13; } }
  beast.update(dt, me.p, G.woken);
  if (live && beast.state !== 'asleep' && beast.state !== 'hold') { const d = beastNear(me.p); if (d < 1.15 && Math.abs(beast.pos.y - floorAt(me.p.x, me.p.z)) < 2 && me.motion > 1) catchMe(); if (d < 2.6 && me.motion > 1.6 && beast.state !== 'hunt') beast.hunt(me.p); const scare = beast.state === 'hunt' ? 14 : 5; if (d < scare && (G.beat = (G.beat || 0) - dt) < 0) { G.beat = .55 + d / scare * .7; play('heart', null, 1); rumble(.25 * (1 - d / scare) + .08, 60); } }
  if (G.gateOpen) { G.gateK = Math.min(1, G.gateK + dt / 5.5); const k = G.gateK * G.gateK * (3 - 2 * G.gateK); gate.position.x = -4.9 * k; gateMat.uniforms.uC.value.x = gate.position.x; gate.rotation.z = 4.9 * k / 2.6; U.uDay.value = k; if (G.phase === 'gate' && me.p.z > 22.5) win(); if (beast.pos.z > 11) { beast.goal = null; beast.state = 'hold'; beast.open += (1.2 - beast.open) * dt; } }
  if (G.phase === 'caught' && G.time - G.caughtAt > 1.9) comeBack();
  if (G.phase === 'won') { if (G.time - G.wonAt > 1.2 && G.time - G.wonAt < 60) words(G.result, 3, '#2a1c0c'); if (G.time - G.wonAt > 14) { if (G.xr) renderer.xr.getSession()?.end(); else toMenu(); } }
  if (G.phase === 'title') { rig.rotation.y += dt * .035; if ((G.demo = (G.demo ?? .4) - dt) < 0) { G.demo = 4.6; const a = rnd(0, 6.28); emit({ x: -1 + Math.cos(a) * 2.5, y: -.9, z: -17 + Math.sin(a) * 2.2 }, { R: 15, amp: 1.05, kind: 'title', color: Math.random() < .3 ? stones[Math.random() * 5 | 0].color : IVORY }); } }
}
function waves(s) { // the front of a loud sound arriving somewhere
  const pass = (key, d) => { if (s.hit.has(key) || d > s.front || d >= s.R) return false; s.hit.add(key); return true; };
  if (s.kind === 'call') { const d = reach(s, me.p); if (d - s.front < .5 && d < s.R && !s.hit.has('me')) { s.hit.add('me'); s.judge = G.time + .22; s.worst = 0; } if (s.judge) { s.worst = Math.max(s.worst, me.motion); if (G.time > s.judge) { s.judge = 0; if (G.phase === 'play' || G.phase === 'gate') { if (s.worst > 1 && !nearFall(me.p)) { G.redSeen = G.time + .8; rumble(.9, 200); beast.hunt(me.p); } else { play('unseen'); if (beast.state === 'hunt') beast.state = 'seek'; } } } } }
  else if (s.hear && !nearFall(s) && beast.state !== 'asleep') { const d = s.f.at(beast.pos.x, beast.pos.z); if (d < s.hear && !s.hit.has('beast') && (d < s.front || s.age > d / s.speed)) { s.hit.add('beast'); beast.hear(s, d); } }
  for (const c of stones) if (!c.awake && s.kind !== 'answer') { const d = reach(s, c.p); if (d > .8 && pass(c.i, d)) { c.glow = Math.max(c.glow, .75 * (1 - d / s.R) + .22); play('answer', c.p, 1 - .6 * d / s.R, null, c.note); } }
}
function show(dt) { // things that follow your eyes
  G.fade += Math.sign(G.fadeTo - G.fade) * Math.min(Math.abs(G.fadeTo - G.fade), dt * G.fadeRate * (G.fade > G.fadeTo && G.phase === 'play' && G.steps ? 4 : 1)); const inRock = G.phase !== 'title' && air(me.p.x, me.p.y, me.p.z) < .02 ? 1 : 0; veil.material.opacity = Math.max(G.fade, inRock); veil.material.color.set(G.fadeCol); veil.visible = veil.material.opacity > .002;
  const on = G.phase !== 'title' && G.time < say.until; say.a += ((on ? 1 : 0) - say.a) * Math.min(1, dt * 5); panel.material.opacity = say.a; panel.visible = say.a > .01; const d = camera.getWorldDirection(tv), y = Math.atan2(d.x, d.z); if (panel.yaw === undefined || !on && say.a < .02) panel.yaw = y; let e = y - panel.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); if (Math.abs(e) > .5 || panel.follow) { panel.follow = Math.abs(e) > .06; panel.yaw += e * Math.min(1, dt * 3.5); }
  const r = G.xr ? 1.7 : 1.5; camera.getWorldPosition(tw); panel.position.set(tw.x + Math.sin(panel.yaw) * r, tw.y - .34, tw.z + Math.cos(panel.yaw) * r); if (!G.xr) { panel.position.copy(tw).addScaledVector(d, r); panel.position.y -= .62; } panel.lookAt(tw);
}
let last = 0; function frame(now, f) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!G.xr && G.phase !== 'title') { camera.rotation.set(flat.pitch, flat.yaw, 0); }
  if (!G.paused) { rig.updateMatrixWorld(true); for (let i = 0; i < (G.warp || 1); i++) { readHands(f, dt); tick(dt); rig.updateMatrixWorld(true); G.each?.(dt); } show(dt); }
  camera.getWorldPosition(me.p); camera.getWorldDirection(tv); Sound.listener(me.p, tv, tw.set(0, 1, 0).applyQuaternion(camera.getWorldQuaternion(Q0.clone()))); if (G.phase !== 'title') Sound.waterfall(fallPos); else if (Sound.audio.on) Sound.mute(true);
  if (!G.dark) renderer.render(scene, camera);
}

/* ── coming and going ── */
function toMenu() { G.phase = 'title'; G.xr = false; hush(); beast.state = 'asleep'; beast.group.visible = false; U.uDay.value = 0; sky.visible = false; $('menu').hidden = false; camera.rotation.set(-.02, 0, 0); camera.position.set(0, 1.5, 0); rig.position.set(1.6, floorAt(1.6, -16.4), -16.4); rig.rotation.y = 1.1; G.fade = 1; G.fadeTo = 0; G.fadeCol = 0; G.fadeRate = .8; for (const g of gems) g.visible = false; }
function enter() { $('menu').hidden = true; Sound.start(); Sound.mute(false); document.activeElement?.blur(); }
$('flat').onclick = () => { enter(); G.xr = false; G.mode = 'flat'; begin(); };
$('vr').onclick = async () => {
  try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); enter(); G.xr = true; G.mode = 'pad'; me.settle = true;
    s.addEventListener('end', () => { G.paused = false; toMenu(); setTimeout(() => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }, 50); }); s.addEventListener('visibilitychange', () => { G.paused = s.visibilityState !== 'visible'; Sound.pause(G.paused); });
    await renderer.xr.setSession(s); renderer.xr.setFoveation(.6); s.requestAnimationFrame(() => s.requestAnimationFrame(() => s.requestAnimationFrame(begin)));
  } catch (e) { G.xr = false; $('how').textContent = 'The headset did not start: ' + e.message; }
};
const noXR = 'Open on a Quest 3 for VR'; if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then(ok => { $('vr').disabled = !ok; $('vr').textContent = ok ? 'Enter the cave in VR' : noXR; if (!ok) $('flat').classList.add('main'); }).catch(() => { $('vr').textContent = noXR; }); else { $('vr').textContent = noXR; $('flat').classList.add('main'); }
addEventListener('keydown', e => { if (G.phase === 'title' || G.xr) return; if (e.code === 'Escape') return toMenu(); if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = true; if (!live()) return; if (e.code === 'Space') { const d = camera.getWorldDirection(V()); clap(me.p.clone().addScaledVector(d, .3)); } if (e.code === 'KeyE') touchNear(); });
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); const live = () => G.phase === 'play' || G.phase === 'gate';
function touchNear() { const s = stones.find(s => Math.hypot(s.p.x - me.p.x, s.p.z - me.p.z) < 1.9); if (s) touchStone(s); else if (G.woken === 5 && !G.gateOpen && me.p.z > 1.6 && Math.abs(me.p.x) < 3) openGate(); }
let drag = null; canvas.addEventListener('pointerdown', e => { if (G.xr || !live()) return; drag = { x: e.clientX, y: e.clientY, m: 0 }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.m > 5) { flat.yaw += dx * .0042; flat.pitch = Math.max(-1.3, Math.min(1.3, flat.pitch + dy * .0042)); } });
canvas.addEventListener('pointerup', e => { if (drag && drag.m <= 5 && live()) { const d = V(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, .5).unproject(camera).sub(me.p).normalize(), b = newPebble(); b.p.copy(me.p).addScaledVector(d, .3); b.p.y -= .12; toss(b, d.multiplyScalar(9.5).add(V(0, 1.6, 0))); } drag = null; }); canvas.addEventListener('pointercancel', () => { drag = null; });
document.addEventListener('visibilitychange', () => { if (!G.xr) { G.paused = document.hidden; Sound.pause(document.hidden); } });
toMenu(); renderer.setAnimationLoop(frame); document.fonts?.load('600 45px "Albert Sans"');
window.echo = { G, me, beast, stones, hands, loud, soft, pebbles, Cave, rig, camera, renderer, scene, U, keys, flat, spawn, emit, touchStone, openGate, THREE, words, frame, say };
