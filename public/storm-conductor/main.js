import * as THREE from 'three';
import { Game } from './game.js';
import { View } from './view.js';
import { Hud } from './hud.js';
import { Music } from './music.js';
import { XRInput, MouseInput } from './input.js';
import { clamp } from './sim.js';

const $ = id => document.getElementById(id), stage = $('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); stage.append(renderer.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, .05, 30), root = new THREE.Group(); root.scale.setScalar(.01); scene.add(root);
const input = new XRInput(root, scene), mouse = new MouseInput(renderer.domElement, cam, root), music = new Music();
const XR = { on: false, placed: false, table: null, look: 0, t: 0, mode: null };
const game = new Game(() => XR.on ? input.kind : 2), view = new View(root, scene), hud = new Hud(root);
try { game.best = +localStorage.stormBest || 0 } catch {}

const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,20,.42)'); g.addColorStop(1, 'rgba(0,0,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const m = new THREE.Mesh(new THREE.PlaneGeometry(92, 92), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = -11.8; m.renderOrder = -5; root.add(m); return m })();
const act = a => { if (a === 'open') game.mode === 'movement' ? game.open() : game.play(0); else if (a === 'skip') game.mode === 'movement' ? game.skip() : game.play(4); else game.restart(); hud.quiet = 0 };
$('again').onclick = () => { music.start(); act('restart') }; $('skip').onclick = () => { music.start(); act('skip') }; $('open').onclick = () => { music.start(); act('open') };
$('sound').onclick = () => { music.start(); music.mute(!music.muted); $('sound').textContent = music.muted ? 'Sound on' : 'Sound off' };
const sq = $('squeeze'); sq.onpointerdown = e => { e.preventDefault(); mouse.squeeze = true }; sq.onpointerup = sq.onpointercancel = sq.onpointerleave = () => mouse.squeeze = false; renderer.domElement.addEventListener('pointerdown', () => music.start());

function fit() { if (renderer.xr.isPresenting) return; const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = 36 * Math.max(1, Math.pow(1.35 / cam.aspect, .62)); cam.updateProjectionMatrix() } new ResizeObserver(fit).observe(stage); fit();
function aim() { const a = mouse.yaw, p = .56 + mouse.pitch, d = 1.2; cam.position.set(Math.sin(a) * Math.cos(p) * d, Math.sin(p) * d + .05, Math.cos(a) * Math.cos(p) * d); cam.lookAt(0, .075, 0) }

// ---- headset ----
const V = o => new THREE.Vector3(o.x, o.y, o.z), HOVER = .125;
function findTable(frame, ref, eye, fwd) { let best = null; for (const p of frame.detectedPlanes || []) { if (p.orientation && p.orientation !== 'horizontal') continue; const pose = frame.getPose(p.planeSpace, ref); if (!pose) continue; const named = /table|desk/.test(p.semanticLabel || ''), y = pose.transform.position.y; if (!named && (p.semanticLabel || y < .45 || y > 1.15) || y > eye.y - .2) continue;
    const M = new THREE.Matrix4().fromArray(pose.transform.matrix), xs = p.polygon.map(q => q.x), zs = p.polygon.map(q => q.z), want = eye.clone().addScaledVector(fwd, .58).applyMatrix4(M.clone().invert()), cl = (v, a, m) => { const lo = Math.min(...a) + m, hi = Math.max(...a) - m; return lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi) }; const at = new THREE.Vector3(cl(want.x, xs, .28), 0, cl(want.z, zs, .28)).applyMatrix4(M), d = Math.hypot(at.x - eye.x, at.z - eye.z) - (named ? 1 : 0); if (d < 1.3 && (!best || d < best.d)) best = { d, at } } return best }
function place(frame, ref) { const vp = frame.getViewerPose(ref); if (!vp) return; const eye = V(vp.transform.position), o = vp.transform.orientation, fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(o.x, o.y, o.z, o.w)); fwd.y = 0; if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1); fwd.normalize(); const put = (x, y, z) => { root.position.set(x, y, z); root.rotation.set(0, Math.atan2(eye.x - x, eye.z - z), 0) };
  if (!XR.placed) { const c = eye.clone().addScaledVector(fwd, .58); put(c.x, Math.max(.5, eye.y - .42), c.z); XR.placed = true } if (!XR.table && !input.moved && XR.t < 12 && XR.t - XR.look > .5) { XR.look = XR.t; const b = findTable(frame, ref, eye, fwd); if (b) { XR.table = b; const near = Math.hypot(b.at.x - eye.x, b.at.z - eye.z); if (near < .5) { b.at.x = eye.x + fwd.x * .5; b.at.z = eye.z + fwd.z * .5 } put(b.at.x, b.at.y + HOVER, b.at.z) } } XR.eye = eye }
async function enter() { music.start(); $('xr').disabled = true; note(''); try { const s = await navigator.xr.requestSession(XR.mode, { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'plane-detection'] }); Object.assign(XR, { on: true, placed: false, table: null, look: -1, t: 0 }); input.moved = false; const ar = XR.mode === 'immersive-ar'; input.maskMat.colorWrite = !ar; scene.background = ar ? null : new THREE.Color(0x9fc3dd); for (const h of game.world.hands) game.world.drop(h);
    s.addEventListener('end', () => { XR.on = false; input.hide(); root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); scene.background = null; for (const h of game.world.hands) { game.world.drop(h); h.on = false } $('xr').disabled = false; setTimeout(fit, 60) }); s.addEventListener('visibilitychange', () => { if (s.visibilityState === 'hidden') music.c?.suspend(); else music.c?.resume() }); renderer.xr.setFoveation?.(.6); await renderer.xr.setSession(s); renderer.xr.getReferenceSpace()?.addEventListener?.('reset', () => { XR.placed = false; XR.table = null; XR.t = 0; XR.look = -1; input.moved = false }) } catch (e) { XR.on = false; $('xr').disabled = false; note('The headset did not start: ' + (e?.message || e) + '. Allow hand tracking and spatial data, then try again.') } }
const note = s => $('note').textContent = s; $('xr').onclick = enter;
(async () => { const ok = async m => { try { return await navigator.xr.isSessionSupported(m) } catch { return false } }; if (navigator.xr) XR.mode = await ok('immersive-ar') ? 'immersive-ar' : await ok('immersive-vr') ? 'immersive-vr' : null; $('xr').hidden = !XR.mode })();

// ---- the loop ----
const eye = new THREE.Vector3(); let last = 0, shown = '', auto = true, sun = 1;
function advance(dt) {
  const w = game.world; game.update(dt);
  for (const e of w.events) { view.event(e); music.event(e); if (e.type === 'over') try { localStorage.stormBest = game.best } catch {} } w.events.length = 0;
  let gust = 0, x = 0; for (const h of w.hands) if (h.on && h.gust > gust) { gust = h.gust; x = h.x } let ws = 0; for (const [a, b] of [[0, 0], [14, 10], [-14, 10], [14, -10], [-14, -10]]) ws += Math.hypot(...w.wind.at(a, b)) / 5; const rain = Math.max(0, ...w.clouds.map(c => c.rain)); sun += ((1 - w.night) * (w.cyclone ? .2 : 1) - sun) * Math.min(1, dt);
  music.update({ gust, wind: clamp(ws / 40), rain, night: w.night, storm: w.cyclone && w.cyclone.phase !== 'tiny' ? w.cyclone.spin : 0, fire: w.burning, sun, x: gust ? x : w.clouds.find(c => c.rain)?.x || 0 }) }
function draw(dt) { eye.setFromMatrixPosition((XR.on ? renderer.xr.getCamera() : cam).matrixWorld); root.updateMatrixWorld(); root.worldToLocal(eye); const w = game.world; view.target.visible = !!game.pad; if (game.pad) { view.target.position.set(game.pad[0], 2.6, game.pad[1]); view.target.scale.setScalar(1 + .12 * Math.sin(w.t * 5)) } view.preview = !XR.on; view.update(w, dt, eye); hud.update(game, w.t, dt, XR.on); blob.visible = true; renderer.render(scene, cam);
  if (!XR.on) { const [a, b] = [game.title + '|' + game.sub, game.hint]; if (a + b !== shown) { shown = a + b; $('title').textContent = game.title; $('sub').textContent = game.sub; $('hint').textContent = b; $('skip').textContent = game.mode === 'movement' ? 'Next' : 'Finale'; $('open').textContent = game.mode === 'movement' ? 'Open Sky' : 'Songs' } stage.style.setProperty('--night', w.night.toFixed(2)); stage.style.setProperty('--storm', w.cyclone && w.cyclone.phase !== 'tiny' ? 1 : 0) } }
function frame(now, xf) { const dt = window.storm?.fixed || Math.min(.04, (now - last) / 1000 || .016); last = now; if (!auto) return;
  if (xf && renderer.xr.isPresenting) { const ref = renderer.xr.getReferenceSpace(); XR.t += dt; place(xf, ref); root.updateMatrixWorld(); const tips = input.read(xf, ref, game.world.hands, dt, hud); hud.press(tips, dt, act); input.buzz(game.world.hands) } else { aim(); cam.updateMatrixWorld(); mouse.update(game.world, dt) }
  advance(dt); draw(dt) }
renderer.setAnimationLoop(frame);
window.storm = { THREE, game, view, hud, input, mouse, music, root, cam, renderer, XR, manual(v) { auto = !v }, tick(n = 1, dt = 1 / 60, show = true) { for (let i = 0; i < n; i++) { aim(); cam.updateMatrixWorld(); if (!this.hold) mouse.update(game.world, dt); advance(dt); if (i < n - 1) view.update(game.world, dt, eye) } if (show) draw(dt) } };
