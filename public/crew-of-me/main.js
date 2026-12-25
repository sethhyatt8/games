import * as THREE from 'three';
import { LEVELS, Sim, TICK, BEAT, FRAME, TOP, MOUTH, padFrame, handleAt, rot } from './sim.js';
import { crewFor, handQuat, writeFrame } from './bots.js';
import { C, CREW, V, buildWorld, Things, Machine, Worker, Clock, Board, Sparks, glove, label, starGeo, glow, BW, BH, BS } from './scene.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const TAIL = 150, WATCH = { p: [0, 0, -3.05], a: 180 };      // where you stand to watch the crew afterwards
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.xr.enabled = true; renderer.xr.setFoveation(.5);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, 1, .04, 200), rig = new THREE.Group(); rig.add(camera); scene.add(rig);
const world = buildWorld(scene), snd = new Sound(), things = new Things(scene), sparks = new Sparks(scene), clock = new Clock(scene), board = new Board(scene);
const flying = new THREE.Mesh(starGeo(.085, .04), glow); flying.visible = false; scene.add(flying);
const veil = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0x0b2027, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false })); veil.renderOrder = 99; camera.add(veil);
const resize = () => { if (renderer.xr.isPresenting) return; renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 88 : 72; camera.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();

/* ── saved progress ── */
let best = {}; try { best = JSON.parse(localStorage.getItem('crew-of-me') || '{}'); } catch {}
const save = () => { try { localStorage.setItem('crew-of-me', JSON.stringify(best)); } catch {} };

/* ── state ── */
const G = { mode: 'title', phase: 'demo', li: 0, pad: 0, tracks: [], logs: [], takes: 0, sim: null, machine: null, crew: [], marks: [], t: 0, acc: 0, note: null, rec: null, recLog: null, solo: false, win: null };
const live = { ok: false, head: { p: V(0, 1.6, 0), q: new THREE.Quaternion() }, hands: [0, 1].map(() => ({ on: false, p: V(), q: new THREE.Quaternion(), grip: false, tip: V(), ray: null, tz: 1, lp: V(), lq: new THREE.Quaternion() })) };
let gloves = [], halos = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(.07, .006, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, depthTest: false })); m.visible = false; m.renderOrder = 7; scene.add(m); return m; });
const beams = [0, 1].map(() => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6 })); l.visible = false; scene.add(l); return l; });
const level = () => LEVELS[G.li], isXR = () => renderer.xr.isPresenting;
const spotFrame = () => G.phase === 'replay' ? { a: Math.PI, o: WATCH.p } : (f => ({ a: f.a, o: f.o }))(padFrame(level().pads[G.pad].a));
const stand = (p) => { const f = spotFrame(); return V(...p).applyAxisAngle(V(0, 1, 0), f.a).add(V(...f.o)); };

function load(i) {
  G.li = i; G.machine?.dispose(); G.crew.forEach(c => c?.dispose()); G.machine = new Machine(scene, level()); G.crew = level().pads.map((d, k) => new Worker(scene, k, d.a));
  G.tracks = level().pads.map(() => null); G.logs = level().pads.map(() => new Map()); G.takes = 0; G.marks = []; G.note = null; G.win = null; G.pad = 0; reset(); world.lightStars(LEVELS.map((_, k) => !!best[k]));
}
function reset() { G.sim = new Sim(level()); G.t = 0; G.acc = 0; flying.visible = false; clock.g.visible = true; clock.g.scale.setScalar(.88); }
function setPad(p) { G.pad = p; gloves.forEach(g => scene.remove(g)); gloves = [0, 1].map(s => { const g = glove(CREW[p].c, s); scene.add(g); return g; }); G.machine.tags.forEach((t, i) => t.visible = i === p); mouse.reset(); place(); }
let fading = 0, onDark = null;
function fade(fn) { if (onDark) { const f = onDark; onDark = null; f(); } fading = 1; onDark = fn; }

/* ── where the player stands. Facing is set once a shift, so changing station never spins the real room. ── */
let calib = null, wantCalib = false;
function place() {
  const f = spotFrame();
  if (isXR()) { if (calib) { const m = new THREE.Matrix4().compose(V(...f.o), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), f.a), V(1, 1, 1)).multiply(calib); m.decompose(rig.position, rig.quaternion, rig.scale); rig.updateMatrixWorld(true); } else wantCalib = true; }
}
function placeBoard() { const [p, turn] = G.phase === 'replay' ? [[-.72, 1.42, -.68], .72] : G.phase === 'run' || G.phase === 'count' ? [[-.7, 1.4, -.34], 1.02] : [[-.53, 1.42, -.52], .74]; board.g.position.copy(stand(p)); board.g.rotation.y = spotFrame().a + turn; }
function calibrate(p, q) { const d = V(0, 0, -1).applyQuaternion(q), yaw = Math.atan2(-d.x, -d.z); calib = new THREE.Matrix4().makeRotationY(-yaw).multiply(new THREE.Matrix4().makeTranslation(-p.x, clamp(1.6 - p.y, -.4, 1), -p.z)); wantCalib = false; place(); }

/* ── the shift ── */
function enter(i) { G.phase = 'ready'; load(i); calib = null; setPad(0); board.g.visible = true; snd.on(); }
function startShift(solo) { if (G.phase !== 'ready') return; reset(); G.phase = 'count'; G.solo = solo; G.t = -3 * BEAT; G.rec = solo ? null : new Float32Array((G.sim.end + TAIL) * FRAME); G.recLog = new Map(); G.note = null; snd.bell(); }
function stopShift() { if (G.phase !== 'run' && G.phase !== 'count') return; G.note = 'Stopped. That try was not kept.'; rewind(); }
function rewind() { G.back = { from: Math.max(G.t, 1), k: 1 }; G.phase = 'rewind'; snd.rewind(); }
function frames(t) { return G.tracks.map((k, i) => (i === G.pad && !G.solo && G.phase === 'run') ? null : k && (o => k.subarray(o, o + FRAME))(Math.min(t, k.length / FRAME - 1) * FRAME)); }
function liveFrame() { return writeFrame(G.rec.subarray(G.t * FRAME, (G.t + 1) * FRAME), live.head.p.toArray(), live.head.q.toArray(), live.hands.map(h => ({ p: h.on ? (h.was2 ? h.lp.clone().lerp(h.p, G.k) : h.p).toArray() : [0, -5, 0], q: (h.was2 ? h.lq.clone().slerp(h.q, G.k) : h.q).toArray(), grip: h.on && h.grip }))); }

function tick() {
  const S = G.sim;
  if (G.phase === 'count') { if (G.t % BEAT === 0) snd.count(G.t === -BEAT); if (++G.t >= 0) { G.t = 0; G.phase = 'run'; } return; }
  const fr = frames(G.t); if (G.phase === 'run' && !G.solo) fr[G.pad] = liveFrame();
  S.step(fr);
  for (const g of S.got) { const k = G.t * 2 + g.h, me = G.phase === 'run' && !G.solo && g.pad === G.pad; if (me) G.recLog.set(k, g.what); else { const was = G.logs[g.pad]?.get(k); if (was && was !== g.what && was !== 'iou') G.crew[g.pad].huh(); else if (g.what === 'iou') G.crew[g.pad].huh(); } }
  S.events.forEach(react); snd.beat(G.t, S.pads.map(p => !!fr[p.i])); G.t++;
  if (G.phase === 'run' || G.phase === 'replay' || G.phase === 'demo') {
    if (S.won && G.t >= S.won + TAIL - 2) return G.phase === 'run' ? finish() : loopAgain();
    if (!S.won && G.t >= S.end) return G.phase === 'run' ? missed() : loopAgain();
  }
}
function loopAgain() { if (G.phase === 'demo') { const i = (G.li + 1) % LEVELS.length; load(G.demo ? i : 6); G.demo = true; demoCrew(); } else reset(); }
function demoCrew() { G.phase = 'demo'; G.tracks = crewFor(G.li).map(b => b.track(level().beats * BEAT + TAIL)); G.machine.tags.forEach(t => t.visible = false); }
function keep() { if (G.solo) return; G.tracks[G.pad] = G.rec.slice(0, Math.max(1, G.t) * FRAME); G.logs[G.pad] = G.recLog; G.takes++; }
function missed() {
  const S = G.sim, n = level().need; keep(); G.marks = S.marks; const left = G.tracks.findIndex(t => !t);
  if (left < 0) { const paid = debts(-1); G.note = paid.length ? `Not launched. Nobody delivered ${paid[0].text} by beat ${paid[0].beat}.` : S.stars < n.stars ? `Not launched. The kiln got ${S.stars} of ${n.stars}. Pick someone and redo their part.` : 'Not launched. The kiln was ready, but the keys never turned together.'; }
  G.next = left; snd.miss(); rewind();
}
function finish() {
  keep(); G.marks = G.sim.marks; const beat = G.sim.won / BEAT, old = best[G.li]; G.win = { beat, takes: G.takes, record: !old || beat < old.beat };
  best[G.li] = { beat: Math.min(beat, old?.beat ?? 99), takes: Math.min(G.takes, old?.takes ?? 99) }; save(); world.lightStars(LEVELS.map((_, k) => !!best[k]));
  fade(() => { G.phase = 'replay'; reset(); place(); });
}
/** Things a past self took on credit that nobody has delivered yet. */
function debts(skip) { const where = { hammer: 'the hammer to the hook', shaped: 'ore to the anvil', glazed: 'a hammered star to the glaze pot' }; return G.marks.filter(m => m.type === 'iou' && m.pad !== skip && G.tracks[m.pad]).map(m => ({ text: where[m.kind], beat: Math.floor(m.tick / BEAT), who: CREW[m.pad].name })); }

function react(e) {
  const at = e.at || MOUTH, me = e.pad === G.pad && G.phase === 'run', c = e.pad >= 0 ? CREW[e.pad].c : C.cream; snd.play(e.type, e, at); if (me) buzz(e);
  if (e.type === 'strike') sparks.burst(at, ['#ffd36a', '#fff3c4', '#ff8a3c'], 18, 1.8); if (e.type === 'made') sparks.burst(at, ['#ffe9a8', c], 26, 2); if (e.type === 'tap' && e.iou) sparks.burst(at, '#ffffff', 5, .8);
  if (e.type === 'smash') sparks.burst(at, ['#6b5a78', '#b9a5c9', '#ffd36a'], 14, 1.4); if (e.type === 'fed') sparks.burst(at, ['#ff9a3c', '#ffe9a8'], 22, 2.2); if (e.type === 'spit' || e.type === 'bonk') sparks.burst(at, C.cream, 8, 1);
  if (e.type === 'glazed') sparks.burst(at, '#fff0b8', 16, 1.2); if (e.type === 'key') sparks.burst(at, c, 12, 1.2); if (e.type === 'five') sparks.burst(at, ['#fff', '#ffd36a', '#e8503a', '#3f7ff0'], 34, 2.2, 1.3); if (e.type === 'pump') sparks.burst([0, 1.15, 0], '#ff9a3c', 5, .9); if (e.type === 'paid') sparks.burst(at, ['#fff', c], 20, 1.3);
  if (e.type === 'notready') G.flashNote = { text: e.why, t: 100 };
  if (e.type === 'launch') { flying.visible = true; flying.t = 0; sparks.burst(MOUTH, ['#fff3c4', '#ffb24a', '#e8503a', '#3f7ff0', '#3fbf8d'], 90, 3.4, 1.5); }
}
function buzz(e) { const a = { strike: [.9, 60], key: [.8, 70], grab: [.35, 25], catch: [.6, 40], hold: [.4, 30], pump: [.5, 40], five: [1, 90], iou: [.25, 60], made: [1, 90] }[e.type]; if (!a || !isXR()) return; const h = live.hands.reduce((x, y) => V(...e.at).distanceTo(x.p) < V(...e.at).distanceTo(y.p) ? x : y); h.pad?.hapticActuators?.[0]?.pulse?.(...a)?.catch?.(() => {}); }

/* ── the notice board ── */
function boardData() {
  const L = level(), P = L.pads[G.pad], n = L.need;
  if (G.phase === 'run' || G.phase === 'count') return { small: true, blocks: G.flashNote?.t > 0 ? [{ text: G.flashNote.text, bold: true, size: 40, bg: C.red, color: '#fff' }] : [], buttons: [{ id: 'stop', label: G.holding ? 'Keep holding…' : 'Hold to stop', w: 330 }] };
  if (G.phase === 'rewind') return { kicker: `Shift ${G.li + 1} of ${LEVELS.length}`, title: 'Winding back', blocks: [{ text: G.note || 'You did that. Now do the next part.' }] };
  if (G.phase === 'replay') { const last = G.li === LEVELS.length - 1, all = LEVELS.every((_, i) => best[i]);
    return { kicker: `Shift ${G.li + 1} of ${LEVELS.length}`, title: last && all ? 'The Dipper is lit' : 'Star launched', blocks: [{ text: `That was you, ${['', 'once', 'twice', 'three times', 'four times'][L.pads.length]}. Watch the crew.` }, { text: `Launched on beat ${G.win.beat.toFixed(1)} in ${G.win.takes} takes.`, bold: true }, { text: G.win.record ? 'Your fastest crew yet.' : `Your fastest is beat ${best[G.li].beat.toFixed(1)}.` }], buttons: [last ? { id: 'title', label: 'Pick a shift', main: true } : { id: 'next', label: 'Next shift', main: true }, { id: 'again', label: 'Same shift, new crew' }] }; }
  if (G.phase === 'pick') return { title: 'Pick a shift', buttons: LEVELS.map((l, i) => ({ id: 'lv' + i, label: `${i + 1}  ${l.name}${best[i] ? '  ★' : ''}`, main: i === G.li })) };
  const have = G.tracks.filter(Boolean).length, owe = debts(G.pad), blocks = [];
  if (G.note) blocks.push({ text: G.note, bold: true, bg: C.ink, color: C.cream, size: 30 }); else if (!have) blocks.push({ text: L.text, size: 31 });
  blocks.push({ text: `You are ${CREW[G.pad].name}. ${P.job}.`, bold: true, size: 36, bg: CREW[G.pad].c, color: G.pad === 1 || G.pad === 0 ? '#fff' : C.ink });
  if (owe.length) blocks.push({ text: `${owe[0].who} is counting on you: get ${owe[0].text} before beat ${owe[0].beat}${owe[1] ? `, and ${owe[1].text === owe[0].text ? 'another' : owe[1].text} before beat ${owe[1].beat}` : ''}.`, bold: true, size: 35, color: C.red });
  else if (G.tracks[G.pad]) blocks.push({ text: 'You have already done this one. Doing it again replaces that take.', size: 33 }); else if (have < 2) blocks.push({ text: L.tip, size: 33 });
  const w = (660 - 12 * (L.pads.length - 1)) / L.pads.length;
  return { kicker: `Shift ${G.li + 1} of ${LEVELS.length}   ·   ${L.beats} beats`, title: have && G.note ? '' : L.name, blocks, buttons: [{ id: 'go', label: G.tracks[G.pad] ? 'Redo this part' : 'Start the shift', main: true }, ...L.pads.map((_, i) => ({ id: 'pad' + i, label: (i === G.pad ? '● ' : '') + CREW[i].name + (G.tracks[i] ? ' ✓' : ''), color: CREW[i].c, ink: i > 1 ? C.ink : '#fff', w })), { id: 'watch', label: have ? 'Watch so far' : 'Face forward', w: 324 }, { id: 'pick', label: 'All shifts', w: 324 }] };
}
function press(id) {
  snd.play('press'); if (id === 'go') startShift(false); else if (id === 'watch') G.tracks.some(Boolean) ? startShift(true) : (calib = null, wantCalib = true); else if (id === 'pick' || id === 'title') { if (G.phase === 'replay') { G.pad = 0; fade(() => { enter(G.li); G.phase = 'pick'; }); } else G.phase = 'pick'; }
  else if (id === 'next') fade(() => enter(G.li + 1)); else if (id === 'again') fade(() => enter(G.li)); else if (id.startsWith('lv')) fade(() => enter(+id.slice(2))); else if (id.startsWith('pad')) { const p = +id.slice(3); if (p !== G.pad) fade(() => setPad(p)); }
}
let hover = null, pokeCool = 0;
function boardInput(dt) {
  hover = null; pokeCool -= dt; let stopHeld = false; board.g.updateMatrixWorld(true); const canRay = G.phase !== 'run' && G.phase !== 'count';
  live.hands.forEach((h, i) => {
    beams[i].visible = false; if (!h.on) return; const l = board.g.worldToLocal(h.tip.clone()), b = board.hit(l.x, l.y);
    if (b && l.z < .1 && l.z > -.06) { hover = b.id; if (l.z < .015) { if (b.id === 'stop') stopHeld = true; else if (h.tz >= .015 && pokeCool <= 0) { pokeCool = .5; press(b.id); } } h.tz = l.z; return; } h.tz = l.z;
    if (h.ray && canRay) { const o = board.g.worldToLocal(h.ray.o.clone()), d = board.g.worldToLocal(h.ray.o.clone().add(h.ray.d)).sub(o); if (d.z < -.1 && o.z > .02) { const k = -o.z / d.z, b = board.hit(o.x + d.x * k, o.y + d.y * k); if (k < 3 && Math.abs(o.x + d.x * k) < .3 && Math.abs(o.y + d.y * k) < .37) { beams[i].visible = isXR(); beams[i].position.copy(h.ray.o); beams[i].quaternion.setFromUnitVectors(V(0, 0, -1), h.ray.d); beams[i].scale.setScalar(k); if (b) { hover = b.id; if (h.sel && !h.was && pokeCool <= 0) { pokeCool = .5; press(b.id); } } } } }
  });
  live.hands.forEach(h => h.was = h.sel); if (mouse.stop || live.bHeld) stopHeld = true;
  G.holding = stopHeld ? (G.holding || 0) + dt : 0; if (G.holding > .7) { G.holding = 0; stopShift(); }
}

/* ── headset input: either real hands or controllers, both give one grab point and a grip ── */
const M = new THREE.Matrix4(), one = V(1, 1, 1), toWorld = pose => { const { position: p, orientation: q } = pose.transform; return M.compose(V(p.x, p.y, p.z), new THREE.Quaternion(q.x, q.y, q.z, q.w), one).premultiply(rig.matrixWorld).clone(); };
let stick = 0, aWas = false;
function readXR(frame) {
  const ref = renderer.xr.getReferenceSpace(), vp = ref && frame.getViewerPose(ref); if (!vp) { live.ok = false; return; }
  const p = vp.transform.position, o = vp.transform.orientation; if (wantCalib) calibrate(V(p.x, p.y, p.z), new THREE.Quaternion(o.x, o.y, o.z, o.w));
  live.ok = true; toWorld(vp).decompose(live.head.p, live.head.q, V()); live.bHeld = false; const seen = [false, false]; let sx = 0, a = false;
  for (const s of frame.session.inputSources) {
    const i = s.handedness === 'left' ? 0 : s.handedness === 'right' ? 1 : -1; if (i < 0) continue; const h = live.hands[i];
    if (s.hand) {
      const J = n => { const q = s.hand.get(n), j = q && frame.getJointPose(q, ref); return j ? V().setFromMatrixPosition(toWorld(j)) : null; };
      const w = J('wrist'), ip = J('index-finger-phalanx-proximal'), pp = J('pinky-finger-phalanx-proximal'), mp = J('middle-finger-phalanx-proximal'), it = J('index-finger-tip'), tt = J('thumb-tip'), mt = J('middle-finger-tip'), rt = J('ring-finger-tip'); if (!w || !ip || !pp || !mp || !it || !tt || !mt || !rt) continue;
      const z = pp.clone().sub(ip).normalize(), y = w.clone().sub(mp); y.addScaledVector(z, -y.dot(z)).normalize(); h.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
      const pinch = it.distanceTo(tt), fist = (mt.distanceTo(w) + rt.distanceTo(w)) / 2 / mp.distanceTo(w); h.grip = h.grip ? pinch < .05 || fist < 1.35 : pinch < .022 || fist < 1.1; h.sel = h.grip;
      h.p.copy(mp).lerp(it.clone().add(tt).multiplyScalar(.5), .5); h.tip.copy(it); h.pad = null;
    } else {
      const g = s.gripSpace && frame.getPose(s.gripSpace, ref); if (!g) continue; toWorld(g).decompose(h.p, h.q, V()); const b = s.gamepad?.buttons || []; h.sel = !!b[0]?.pressed; h.grip = b[0]?.value > (h.grip ? .25 : .5) || b[1]?.value > (h.grip ? .25 : .5); h.pad = s.gamepad; h.tip.copy(V(0, -.09, -.02).applyQuaternion(h.q).add(h.p));
      const ax = s.gamepad?.axes || []; if (Math.abs(ax[2] || 0) > .6) sx = Math.sign(ax[2]); if (b[4]?.pressed) a = true; if (b[5]?.pressed) live.bHeld = true;
    }
    const r = frame.getPose(s.targetRaySpace, ref); if (r) { const m = toWorld(r); h.ray = { o: V().setFromMatrixPosition(m), d: V(0, 0, -1).transformDirection(m) }; } else h.ray = null; h.on = seen[i] = true;
  }
  live.hands.forEach((h, i) => { if (!seen[i]) { h.on = false; h.grip = h.sel = false; } });
  if (G.phase === 'ready') { if (sx && !stick) press('pad' + (G.pad + sx + level().pads.length) % level().pads.length); if (a && !aWas) startShift(false); } stick = sx; aWas = a;
}

/* ── mouse input: one hand follows the pointer, the other stays where you left it ── */
const mouse = {
  x: 0, y: 0, down: false, active: 1, seq: null, stop: false, ray: new THREE.Raycaster(),
  reset() { this.seq = null; this.frozen = [null, null]; live.hands.forEach((h, i) => { h.grip = false; h.p.copy(stand([i ? .26 : -.26, TOP + .12, -.22])); }); this.down = false; },
  scr(p) { const v = V(...p).project(camera); return v.z > 1 ? [1e5, 1e5] : [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, near(p) { const s = this.scr(p); return Math.hypot(s[0] - this.x, s[1] - this.y); },
  swap() { const h = live.hands[this.active], s = G.sim?.pads[G.pad]?.hands[this.active]; if (!s?.held && !s?.part) h.grip = false; this.active ^= 1; this.seq = null; this.down = false; $('swap').textContent = `Use ${this.active ? 'left' : 'right'} hand (Space)`; },
  onPlane(z) { const f = spotFrame(), n = V(0, 0, 1).applyAxisAngle(V(0, 1, 0), f.a), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, stand([0, 0, z])), out = V(); if (!this.ray.ray.intersectPlane(pl, out)) return null; const pf = G.sim.pads[G.pad].f, l = pf.in(out.toArray()); return pf.out([clamp(l[0], -.6, .6), clamp(l[1], .8, 1.95), l[2]]); },
  update(dt) {
    const replay = G.phase === 'replay', head = stand([0, replay ? 1.85 : 1.78, replay ? .35 : .62]), nx = this.x / innerWidth * 2 - 1, ny = this.y / innerHeight * 2 - 1, f = spotFrame(), wide = camera.aspect < 1;
    this.yaw = (this.yaw || 0) + ((this.down ? this.yaw || 0 : (nx < -.35 ? (nx + .35) * .7 : nx > .5 ? (nx - .5) * .4 : 0)) - (this.yaw || 0)) * Math.min(1, dt * 5);
    rig.position.set(0, 0, 0); rig.quaternion.identity(); camera.position.copy(head); camera.rotation.set(replay ? -.12 : -.3, f.a - this.yaw + (wide ? 0 : .09), 0, 'YXZ'); rig.updateMatrixWorld(true);
    live.ok = true; live.head.p.copy(stand([0, 1.6, 0])); live.head.q.setFromEuler(new THREE.Euler(-.3, f.a - nx * .5, 0, 'YXZ')); this.ray.setFromCamera(new THREE.Vector2(nx, -ny), camera);
    const o = this.ray.ray.origin, d = this.ray.ray.direction; live.hands.forEach((h, i) => { h.on = !replay; h.ray = null; h.sel = false; h.q.set(...handQuat(f.a, h.tilt ?? .45)); h.tip.set(0, -9, 0); }); const a = live.hands[this.active]; a.ray = { o, d }; a.sel = this.click; this.click = false;
    if (replay || !G.sim) return; const S = G.sim, sh = S.pads[G.pad].hands[this.active], run = G.phase === 'run';
    const idle = live.hands[this.active ^ 1], ih = S.pads[G.pad].hands[this.active ^ 1]; if (run && ih.part?.kind === 'pump') { idle.p.set(...S.pads[G.pad].f.out(handleAt(ih.part, .5 - .5 * Math.cos(G.t / BEAT * Math.PI * 2)))); }
    if (this.seq) { // a short scripted move: a throw, a gentle put-down, or a hammer blow
      const q = this.seq; q.t += dt * TICK; const k = Math.min(1, q.t / q.n); a.p.lerpVectors(q.a, q.b, q.ease ? Math.sin(k * Math.PI / 2) : k); a.tilt = q.tilt ? q.tilt[0] + (q.tilt[1] - q.tilt[0]) * k : a.tilt; if (q.let && q.t >= q.let) { a.grip = false; q.let = 0; } if (k === 1) this.seq = q.then?.() || null; return;
    }
    const go = p => p && a.p.lerp(V(...p), Math.min(1, dt * 26));
    if (sh.part) { let bv = 0, bd = 1e9; for (let i = 0; i <= 40; i++) { const e = this.near(S.pads[G.pad].f.out(handleAt(sh.part, i / 40))); if (e < bd) { bd = e; bv = i / 40; } } go(S.pads[G.pad].f.out(handleAt(sh.part, bv))); }
    else if (sh.held) {
      const ham = sh.held.kind === 'hammer', an = S.pads[G.pad].parts.find(p => p.kind === 'anvil'); a.tilt = .45;
      if (ham && an && this.near(an.home) < 60) { const f2 = S.pads[G.pad].f, l = f2.in(an.home), up = V(...f2.out([l[0], l[1] + .3, l[2] + .17])), dn = V(...f2.out([l[0], l[1] + .02, l[2] + .2])); a.tilt = .3; this.seq = { t: 0, n: 13, a: a.p.clone(), b: up, tilt: [.45, .25], ease: 1, then: () => ({ t: 0, n: 8, a: up, b: dn, tilt: [.25, 1], then: () => ({ t: 0, n: 7, a: dn, b: dn }) }) }; return; }
      go(this.onPlane(ham ? -.3 : -.4));
    } else {
      let bt = null, bd = 80; for (const o of S.objs) if (!o.iou && !o.hand && V(...o.p).distanceTo(live.head.p) < 1.15) { const e = this.near(o.p) - 8; if (e < bd) { bd = e; bt = o.p; } }
      for (const p of S.pads[G.pad].parts) { const at = S.pads[G.pad].f.out(handleAt(p, p.v)), e = this.near(at); if (e < bd && !p.by) { bd = e; bt = at; } } go(bt || this.onPlane(-.34)); this.over = !!bt; }
  },
  press() { this.down = true; this.click = true; const a = live.hands[this.active]; if (hover === 'stop') { this.stop = true; return; } if (G.phase === 'run' || G.phase === 'count') { a.grip = true; } },
  release() {
    this.down = this.stop = false; const a = live.hands[this.active], S = G.sim, h = S?.pads[G.pad]?.hands[this.active], o = h?.held; if (!o || G.phase !== 'run') { a.grip = false; return; }
    const f = S.pads[G.pad].f, rel = () => { if (G.sim === S) this.seq = { t: 0, n: 8, a: a.p.clone(), b: a.p.clone(), let: 5 }; }; let bt = null, bd = 95; if (this.seq) this.seq = null;
    for (const p of S.parts) { const mineOk = p.pad === G.pad && (p.kind === 'rest' ? o.kind === 'hammer' : p.kind === 'anvil' ? o.kind === 'raw' || o.kind === 'shaped' : p.kind === 'glaze' && o.kind !== 'raw' && o.kind !== 'hammer'); if (mineOk) { const e = this.near(p.home); if (e < bd) { bd = e; bt = { own: p.home }; } } }
    for (const t of S.targets(o, G.pad)) { const e = this.near(t) - 20; if (e < bd) { bd = e; bt = { far: t }; } }
    if (bt?.own) { const b = V(...bt.own); this.seq = { t: 0, n: 8, a: a.p.clone(), b, ease: 1, then: () => (rel(), this.seq) }; }
    else if (bt) { const from = V(...f.out([clamp(f.in(a.p.toArray())[0], -.3, .3), TOP + .3, -.16])), d = V(...bt.far).sub(from).setY(0).normalize().add(V(0, .4, 0)); this.seq = { t: 0, n: 8, a: a.p.clone(), b: from, ease: 1, then: () => ({ t: 0, n: 10, a: from, b: from.clone().addScaledVector(d, .4), let: 6 }) }; }
    else rel();
  },
};
$('c').addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
$('c').addEventListener('pointerdown', e => { mouse.x = e.clientX; mouse.y = e.clientY; if (G.mode !== 'mouse') return; if (e.button === 2) return mouse.swap(); if (e.button) return; $('c').setPointerCapture(e.pointerId); if (e.pointerType !== 'mouse') { mouse.update(.1); boardInput(0); } mouse.press(); });
for (const t of ['pointerup', 'pointercancel']) $('c').addEventListener(t, e => { if (G.mode === 'mouse' && e.button !== 2) mouse.release(); });
$('c').addEventListener('contextmenu', e => e.preventDefault()); $('swap').onclick = () => { mouse.swap(); $('swap').blur(); };
addEventListener('keydown', e => { if (G.mode !== 'mouse') return; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) mouse.swap(); } if (e.code === 'Enter' && !e.repeat) press(G.phase === 'replay' ? (G.li < LEVELS.length - 1 ? 'next' : 'title') : 'go'); if (e.code === 'Escape') stopShift(); });

/* ── drawing ── */
const lv = h => h.pad === G.pad && G.phase === 'run' && !G.solo ? live.hands[h.h] : null;
let last = 0, demoA = 0;
function draw(now, frame) {
  const dt = crew.dt || Math.min(.1, (now - last) / 1000 || .016); last = now; if (crew.freeze) return; G.flashNote && G.flashNote.t--;
  if (fading > 0) { fading -= dt * 4; if (fading <= .5 && onDark) { const f = onDark; onDark = null; f(); } } veil.material.opacity = clamp(1 - Math.abs(fading * 2 - 1), 0, 1) * 1.0; veil.visible = fading > 0;
  if (isXR()) frame && readXR(frame); else if (G.mode === 'mouse') mouse.update(dt); else { demoA += dt * .05; const a = 3.05 + Math.sin(demoA) * .5, wide = camera.aspect > 1; rig.position.set(0, 0, 0); rig.quaternion.identity(); camera.position.set(Math.sin(a) * 3.3, 2.05, Math.cos(a) * 3.3); camera.lookAt(0, 1.28, 0); camera.rotateY(wide ? .24 : 0); if (!wide) camera.rotateX(-.3); live.hands.forEach(h => h.on = false); }
  if (G.phase === 'rewind') { G.back.k -= dt * 1.25; G.t = Math.max(0, Math.round(G.back.from * G.back.k)); if (G.back.k <= 0) { reset(); G.phase = 'ready'; const to = G.next; if (to >= 0 && !G.tracks[to]) fade(() => setPad(to)); G.next = -1; } }
  else if (G.phase !== 'ready' && G.phase !== 'pick' && !(isXR() && renderer.xr.getSession().visibilityState !== 'visible')) { const was = G.acc, span = dt * TICK; G.acc += span; let n = 0; while (G.acc >= 1 && n++ < 12) { G.acc--; G.k = clamp((n - was) / span, 0, 1); const ph = G.phase; tick(); if (G.phase !== ph && ph !== 'count') break; } if (G.acc > 1) G.acc = 0; }
  live.hands.forEach(h => { h.lp.copy(h.p); h.lq.copy(h.q); h.was2 = h.on; });
  const S = G.sim, al = clamp(G.acc, 0, 1), rew = G.phase === 'rewind';
  G.machine.sync(S, al, lv); things.sync(rew ? [] : S.objs, al, lv);
  G.crew.forEach((c, i) => { const mine = i === G.pad && !G.solo && /ready|count|run|rewind|pick/.test(G.phase), t = G.tracks[i]; c.g.visible = !!t && !mine; if (c.g.visible) c.pose(t, G.phase === 'ready' || G.phase === 'count' || G.phase === 'pick' ? 0 : Math.max(0, G.t - 1 + (rew ? 0 : al))); });
  const inPlay = /ready|count|run|rewind|pick/.test(G.phase) && G.mode !== 'title';
  gloves.forEach((g, i) => { const h = live.hands[i]; g.visible = h.on && inPlay; if (g.visible) { g.position.copy(h.p); g.quaternion.copy(h.q); g.set(h.grip); } });
  halos.forEach((m, i) => { m.visible = false; if (!inPlay || rew || !live.hands[i].on) return; const sh = S.pads[G.pad].hands[i]; if (sh.held || sh.part) return; const pr = S.reachable({ pad: G.pad, p: live.hands[i].p.toArray() }); if (!pr) return; const p = pr.obj?.p || (pr.part ? S.pads[G.pad].f.out(handleAt(pr.part, pr.part.v)) : (pr.crate || pr.iou).home); m.visible = true; m.position.set(...p); m.quaternion.copy(camera.getWorldQuaternion(new THREE.Quaternion())); m.material.color.set(pr.iou ? 0xffd36a : 0xffffff); m.scale.setScalar(1 + .06 * Math.sin(now / 160)); });
  board.g.visible = G.mode !== 'title'; if (board.g.visible) { placeBoard(); boardInput(dt); board.draw(boardData(), hover); }
  const cw = camera.getWorldPosition(V()); clock.g.rotation.y = Math.atan2(cw.x, cw.z); const L = level(), total = L.beats * BEAT, liveMarks = /run|replay|demo/.test(G.phase) ? S.marks : [];
  const lanes = L.pads.map((_, i) => { const mine = i === G.pad && G.phase === 'run' && !G.solo; return { color: CREW[i].c, on: !!G.tracks[i] || mine, marks: (mine || G.phase === 'demo' ? liveMarks : G.tracks[i] ? G.marks : []).filter(m => m.pad === i) }; });
  clock.draw({ beats: L.beats, lanes, stars: S.stars, big: G.phase === 'count' ? Math.ceil(-G.t / BEAT) || 1 : G.phase === 'ready' || G.phase === 'pick' ? 'Ready' : S.won ? 'Up!' : Math.floor(G.t / BEAT), sub: L.need.stars > 0 && !L.loaded ? `${S.stars} of ${L.need.stars} in the kiln` : 'Star loaded', heat: L.need.heat ? S.heat : null }); clock.turn(clamp(G.t, 0, total) / total);
  if (flying.visible) { flying.t += dt; const t = flying.t; flying.position.set(0, 1.2 + t * t * 5, 0); flying.rotation.y = t * 7; flying.scale.setScalar(1 + t * 1.5); clock.g.scale.setScalar(Math.max(.001, .88 - t * 4)); if (Math.random() < .7) sparks.burst(flying.position.toArray(), ['#fff3c4', '#ffb24a'], 2, .5); world.sky.material.uniforms.flash.value = Math.max(0, .5 - Math.abs(t - .9) * .5); if (t > 2.6) flying.visible = false; } else world.sky.material.uniforms.flash.value = 0;
  if (G.phase === 'ready' && G.machine.tags[G.pad]) G.machine.tags[G.pad].visible = true; else G.machine.tags.forEach((t, i) => t.visible = G.phase === 'count' && i === G.pad);
  sparks.tick(dt); snd.listen(cw, camera); renderer.render(scene, camera); crew.after?.();
}

/* ── the title page ── */
let picked = Math.max(0, LEVELS.findIndex((_, i) => !best[i]));
function chips() { $('shifts').replaceChildren(...LEVELS.map((l, i) => { const b = document.createElement('button'); b.textContent = i + 1; b.setAttribute('aria-label', `Shift ${i + 1}: ${l.name}${best[i] ? ', done' : ''}`); b.setAttribute('aria-pressed', i === picked); b.className = best[i] ? 'done' : ''; b.onclick = () => { picked = i; chips(); }; return b; })); $('pick').textContent = `Shift ${picked + 1}: ${LEVELS[picked].name}`; }
function toTitle() { G.mode = 'title'; $('title').hidden = false; $('hud').hidden = true; gloves.forEach(g => g.visible = false); picked = Math.max(0, LEVELS.findIndex((_, i) => !best[i])); chips(); load(6); demoCrew(); G.demo = false; snd.off(); }
$('goMouse').onclick = () => { G.mode = 'mouse'; $('title').hidden = true; $('hud').hidden = false; enter(picked); };
$('quit').onclick = toTitle;
$('goXR').onclick = async () => { try { snd.on(); const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); renderer.xr.setReferenceSpaceType('local-floor'); await renderer.xr.setSession(s); G.mode = 'xr'; $('title').hidden = true; enter(picked); s.addEventListener('end', () => { toTitle(); resize(); camera.position.set(0, 0, 0); }); renderer.xr.getReferenceSpace()?.addEventListener?.('reset', () => { calib = null; wantCalib = true; }); } catch (e) { $('status').textContent = 'VR did not start: ' + e.message; } };

await Promise.race([Promise.all(['400 60px "Dela Gothic One"', '700 40px "Familjen Grotesk"', '500 40px "Familjen Grotesk"'].map(f => document.fonts.load(f))).catch(() => {}), new Promise(r => setTimeout(r, 3000))]);
window.crew = { G, live, mouse, scene, camera, rig, renderer, board, clock, THREE, press, enter, best, LEVELS, stand, draw, snd };
toTitle(); $('goMouse').disabled = false;
const vr = await navigator.xr?.isSessionSupported?.('immersive-vr').catch(() => false); $('goXR').disabled = !vr; $('status').textContent = vr ? 'Controllers or bare hands both work. Stand or sit with a little arm room.' : 'Open this page in the Quest 3 browser to play in VR. Here you can play with a mouse.';
renderer.setAnimationLoop(draw);
