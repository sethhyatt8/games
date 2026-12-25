// The five movements, the wishes in them, and Open Sky. Plain logic, no drawing.
import { World, FIELD, VILLAGE, MILL, LIGHT, HARBOUR, height, clamp } from './sim.js';

const HINT = {
  fan: ['Hold your hand flat and fan it. The way your palm pushes, the wind goes.', 'Sweep the baton through the air to send the wind that way.', 'Drag quickly across the sea or sky to send the wind that way.'],
  lift: ['Pinch the sea and lift. A cloud comes up with your fingers.', 'Dip the baton in the sea, hold the trigger and lift. A cloud comes up with it.', 'Press and hold on the open sea. A cloud rises under your pointer.'],
  squeeze: ['Carry the cloud over the wheat, then close your whole fist to squeeze out the rain.', 'Carry the cloud over the wheat, then squeeze the grip to wring out the rain.', 'Drag the cloud over the wheat, then hold Space or Squeeze for rain.'],
  clear: ['The wheat has had its drink. Fan the clouds away and let the sun ripen it.', 'The wheat has had its drink. Sweep the clouds away and let the sun ripen it.', 'The wheat has had its drink. Move the clouds away and let the sun ripen it.'],
  douse: ['Fire on the hill! Lift clouds from the sea and squeeze them over it. Careful: wind spreads the flames.', 'Fire on the hill! Lift clouds from the sea and squeeze them over it. Careful: wind spreads the flames.', 'Fire on the hill! Raise clouds and squeeze them over it. Careful: wind spreads the flames.'],
  shake: ['Hold a cloud over the lighthouse and shake it until it crackles. Then make a fist.', 'Hold a cloud over the lighthouse and shake it until it crackles. Then squeeze the grip.', 'Drag a cloud over the lighthouse, wiggle it until it crackles, then squeeze.'],
  spin: ['Push against the way it turns, following the gold arrows. Use both hands.', 'Sweep against the way it turns, following the gold arrows. Use both batons.', 'Drag around the storm the way the gold arrows point.'],
  catch: ['It is tiny now. Pinch it, then close your fist around it.', 'It is tiny now. Hold the trigger on it, then squeeze the grip.', 'It is tiny now. Press on it, then squeeze.'],
};
export const PADS = [[FIELD.x - 9.5, FIELD.z + 2.5], [3.8, -13.5], [-13, 8.6]];
const WISH = {
  boat(g, x = -22, z = 21, kind = 0) { const w = g.world; w.boats = w.boats.filter(b => b.kind !== kind); const b = w.addBoat(x, z, kind); return { icon: 'boat', text: 'Blow the boat home to the pier.', lesson: 'fan', at: () => [b.x, 7.5, b.z], update() { this.progress = b.docked ? 1 : clamp(1 - Math.hypot(b.x - HARBOUR.x, b.z - HARBOUR.z) / 34, 0, .95); return b.docked > .6 }, end() { b.leave = true; b.away = !b.docked; if (b.away) w.boats = w.boats.filter(q => q !== b) } } },
  mill(g) { return { icon: 'mill', text: 'The miller needs wind. Keep the sails turning.', lesson: 'fan', at: () => [MILL.x, 11.5, MILL.z], update(dt) { if (g.world.mill > 2.6) this.progress = Math.min(1, this.progress + dt / 5); return this.progress >= 1 } } },
  field(g) { const w = g.world; w.sow(0); return { icon: 'wheat', text: 'The wheat is thirsty.', lesson: 'lift', at: () => [FIELD.x, 6.5, FIELD.z], update() { const wet = w.cropWater, shade = w.crop.reduce((s, c) => s + (c.sun < .5), 0) / w.crop.length; this.progress = clamp(w.cropDone / .85); this.lesson = wet > .55 && shade > .25 && !w.clouds.some(c => c.rain) ? 'clear' : wet > .55 || this.progress > .8 && !shade ? 'wait' : w.clouds.some(c => !c.born && c.water > .3) ? 'squeeze' : 'lift'; this.text = this.lesson === 'clear' ? 'Now it wants the sun.' : this.lesson === 'wait' ? 'Watch it grow.' : 'The wheat is thirsty.'; return this.progress >= 1 } } },
  fire(g, n = 3) { const w = g.world, T = w.trees.filter(t => t.state === 'ok').sort((a, b) => Math.hypot(a.x + 13, a.z - 2) - Math.hypot(b.x + 13, b.z - 2)); for (const t of T.slice(0, n)) { t.wet = 0; w.ignite(t); t.heat = .6 } let peak = n; const lost = () => w.trees.filter(t => t.state === 'burnt').length, lost0 = lost(); return { icon: 'fire', text: 'Smoke on the hill! Bring rain.', lesson: 'douse', at() { const f = w.flam.filter(t => t.state === 'fire'); if (f.length) this.p = [f.reduce((s, t) => s + t.x, 0) / f.length, 9, f.reduce((s, t) => s + t.z, 0) / f.length]; return this.p || [-13, 9, 0] }, update() { const b = w.burning; peak = Math.max(peak, b); this.progress = clamp(1 - b / peak); if (g.mode === 'open' && lost() - lost0 > 12) this.left = 0; return b === 0 && !(this.left <= 0) } } },
  lamp(g) { const w = g.world; w.lamp = 0; return { icon: 'bolt', text: 'The lighthouse is dark. Strike it with lightning.', lesson: 'shake', at: () => [LIGHT.x - 1, 16.5, LIGHT.z], update() { this.progress = Math.max(w.lamp > 0 ? 1 : 0, ...w.clouds.map(c => c.charge * .9)); return w.lamp > 0 } } },
  balloon(g, pad = 0) { const w = g.world, p = PADS[pad]; w.balloon = { x: p[0] > 0 ? -24 : 22, y: 26, z: 12, vx: 0, vz: 0, land: false }; g.pad = p; return { icon: 'balloon', text: 'Guide the balloon down to the gold ring.', lesson: 'fan', at: () => w.balloon ? [w.balloon.x, w.balloon.y + 8.5, w.balloon.z] : [p[0], 8, p[1]], update(dt) { const b = w.balloon, d = Math.hypot(b.x - p[0], b.z - p[1]); b.land = d < 3; this.progress = clamp(this.progress + (b.land ? dt / 2 : -dt)); return this.progress >= 1 }, end() { w.balloon = null; g.pad = null } } },
  sun(g) { const w = g.world; for (let i = 0; i < 3; i++) if (w.clouds.length < 6) w.addCloud(VILLAGE.x - 3 + i * 3.4, 21, VILLAGE.z - 1 + i % 2 * 3, .8); return { icon: 'sun', text: 'Washing day! Keep clouds off the village.', lesson: 'fan', at: () => [VILLAGE.x, 8, VILLAGE.z], update(dt) { let s = 0; for (const h of w.houses) s += w.shade(h.x, h.y, h.z); this.progress = clamp(this.progress + dt * (s / 7 < .2 ? 1 / 6 : -.1)); return this.progress >= 1 } } },
  cyclone(g) { const w = g.world; w.startCyclone(); return { icon: 'storm', text: 'A cyclone is coming for the village!', lesson: 'spin', at: () => w.cyclone ? [w.cyclone.x, w.cyclone.phase === 'tiny' ? 12 : 30 * w.cyclone.size, w.cyclone.z] : [0, 20, 0], update() { const c = w.cyclone; if (!c) return true; this.lesson = c.phase === 'tiny' ? 'catch' : 'spin'; this.text = c.phase === 'tiny' ? 'You have worn it out.' : c.phase === 'two' ? 'It has turned round! Push the other way.' : 'A cyclone is coming for the village!'; this.progress = c.phase === 'one' ? clamp((1 - c.spin) / .55) * .45 : c.phase === 'two' ? .45 + clamp((.85 - c.spin) / .75) * .45 : .9 + c.snuff * .1; return false } } },
};
export const MOVEMENTS = [
  { name: 'First Breath', sub: 'First movement', wishes: [g => WISH.boat(g), g => WISH.mill(g)] },
  { name: 'Rain for the Wheat', sub: 'Second movement', wishes: [g => WISH.field(g)] },
  { name: 'Smoke on the Hill', sub: 'Third movement', wishes: [g => WISH.fire(g, 3)] },
  { name: 'The Dark Lighthouse', sub: 'Fourth movement', night: 1, wishes: [g => WISH.lamp(g), g => WISH.boat(g, 2, -27, 1)] },
  { name: 'The Cyclone', sub: 'Last movement', wishes: [g => WISH.cyclone(g)] },
];
export class Game {
  constructor(kind = () => 2) { this.world = new World(); this.kind = kind; this.wishes = []; this.pad = null; this.best = 0; this.say = []; this.play(0) }
  clear() { const w = this.world; for (const q of this.wishes) q.end?.(); this.wishes = []; w.boats = []; w.balloon = null; w.cyclone = null; this.pad = null; for (const h of w.hands) w.drop(h); w.clouds = []; w.wet.fill(0); w.lamp = 0; for (const f of w.flam) Object.assign(f, { state: 'ok', heat: 0, fuel: 1, grow: 1, wet: 0 }, f.kind === 'house' ? { torn: 0 } : {}); w.wind.u.fill(0); w.wind.v.fill(0); this.after = 0 }
  play(i) { this.clear(); this.mode = 'movement'; this.i = clamp(i, 0, MOVEMENTS.length - 1); const m = MOVEMENTS[this.i]; this.at = 0; this.world.nightTo = m.night || 0; this.title = m.name; this.sub = m.sub; this.intro = 2.2; this.msg = '' }
  open() { this.clear(); this.mode = 'open'; this.title = 'Open Sky'; this.sub = 'Wishes granted: 0'; this.score = 0; this.missed = 0; this.next = 2; this.world.nightTo = 0; this.world.sow(1); this.intro = 0; this.msg = ''; this.rand = this.world.rand; this.day = 0 }
  restart() { this.mode === 'movement' ? this.play(this.i) : this.open() }
  skip() { if (this.mode === 'movement' && this.i < MOVEMENTS.length - 1) this.play(this.i + 1); else this.open() }
  add(q) { q.progress = 0; q.age = 0; this.wishes.push(q); return q }
  grant(q) { q.end?.(); this.wishes = this.wishes.filter(o => o !== q); this.world.emit('granted', { at: q.at(), icon: q.icon, x: 0 }) }
  get lesson() { return this.after || this.over ? null : this.wishes.length === 1 || this.mode === 'movement' ? this.wishes[0]?.lesson : null }
  get hint() { if (this.msg) return this.msg; const q = this.mode === 'open' ? this.wishes.slice().sort((a, b) => a.left - b.left)[0] : this.wishes[0]; if (!q) return ''; const l = HINT[q.lesson]?.[this.kind()] || ''; return this.mode === 'open' ? q.text : l ? q.text + '\n' + l : q.text }
  update(dt) {
    const w = this.world; w.step(dt); this.over = this.mode === 'over';
    for (const q of [...this.wishes]) { q.age += dt; if (q.update(dt)) this.grant(q) }
    if (this.mode === 'movement') {
      if (this.intro > 0) { this.intro -= dt; return }
      if (this.i === 4 && w.cyclone && w.houses.every(h => h.state === 'burnt')) { this.play(4); this.msg = 'The village blew down. They built it again. Try once more.'; this.intro = 4; return }
      if (this.msg && !this.after) this.msg = '';
      if (!this.wishes.length) { const m = MOVEMENTS[this.i]; if (this.at < m.wishes.length) this.add(m.wishes[this.at++](this)); else { if (!this.after) { this.after = this.i === 4 ? 11 : 5.5; w.emit('finish', { i: this.i }); w.nightTo = 0; this.msg = ['The boat is home and the bread is baking.', 'A golden field. The whole village will eat.', 'The fire is out. Rain on the burnt trees and they grow back.', 'The light is burning and the ship is safe.', 'The sky is calm. Bravo, conductor!'][this.i]; } else if ((this.after -= dt) <= 0) { this.after = 0; this.i < 4 ? this.play(this.i + 1) : this.open() } } }
    } else if (this.mode === 'open') {
      this.day += dt; const hard = clamp(this.day / 240); w.nightTo = this.day % 110 > 75 ? 1 : 0;
      for (const q of [...this.wishes]) { q.left -= dt / q.patience; if (q.left <= 0) { q.end?.(); this.wishes = this.wishes.filter(o => o !== q); this.missed++; w.emit('missed', {}) } }
      const granted = w.events.filter(e => e.type === 'granted').length; if (granted) { this.score += granted }
      this.sub = `Wishes granted: ${this.score}   Missed: ${this.missed} of 3`;
      if (this.missed >= 3) { this.mode = 'over'; for (const q of this.wishes) q.end?.(); this.wishes = []; this.best = Math.max(this.best, this.score); this.title = 'The song ends'; this.sub = `Wishes granted: ${this.score}   Best: ${this.best}`; this.msg = 'Press Start again for another evening.'; w.nightTo = 1; w.emit('over'); return }
      if ((this.next -= dt) <= 0 && this.wishes.length < (hard > .3 ? 3 : 2)) { const have = this.wishes.map(q => q.icon), night = w.nightTo > .5, can = ['boat', 'mill', 'balloon', 'fire', ...(night ? ['lamp', 'lamp'] : ['field', 'sun'])].filter(k => k !== this.last && !have.includes({ field: 'wheat', lamp: 'bolt' }[k] || k)); const k = can[Math.floor(this.rand() * can.length)]; this.last = k;
        const a = 1.9 + this.rand() * 3.6, q = this.add(k === 'boat' ? WISH.boat(this, Math.cos(a) * 27, Math.sin(a) * 27, Math.floor(this.rand() * 3)) : k === 'balloon' ? WISH.balloon(this, Math.floor(this.rand() * 3)) : k === 'fire' ? WISH.fire(this, 2) : WISH[k](this)); q.left = 1; q.patience = (k === 'field' ? 62 : 48) - 16 * hard; this.next = 15 - 7 * hard; w.emit('wish', {}) }
    }
  }
}
