// Somebody going home by balloon: it fills above them, the line goes tight, and up they go until they are out of sight or the roof is in the way.
import { T, geometry } from './gfx.js'; import { Mesh } from './geo.js'; import { gunMat } from './soldiers.js'; import { clamp } from '../sim/util.js'; import { SOLID } from '../sim/world.js';
let bag = null, line = null;
const shapes = () => { if (bag) return; let m = new Mesh(); m.mat('carpet', '#c9b98c', .5); m.loft([[-.62, .05, .05, 0, 0, 2], [-.45, .2, .2, 0, 0, 2], [-.15, .44, .44, 0, 0, 2], [.14, .52, .52, 0, 0, 2], [.4, .42, .42, 0, 0, 2], [.56, .22, .22, 0, 0, 2], [.61, .03, .03, 0, 0, 2]], 18); m.mat('panel', '#8e3b22'); m.loft([[.02, .512, .512, 0, 0, 2], [.1, .524, .524, 0, 0, 2]], 18, 0); m.mat('panel', '#3b3a34'); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .4; m.rod([Math.cos(a) * .3, -.3, Math.sin(a) * .3], [0, -.95, 0], .008, 5); } bag = geometry(m); m = new Mesh(); m.mat('panel', '#3b3a34'); m.cyl(0, 0, 0, .009, 1, 6); line = geometry(m); };
export const TAUT = .5, OFF = .62;
export class Lift {
  constructor(scene) { shapes(); this.scene = scene; this.t = -1; this.b = new T.Mesh(bag, gunMat({}, { uAmb: { value: null }, uRim: { value: .3 } })); this.l = new T.Mesh(line, this.b.material); for (const o of [this.b, this.l]) { o.frustumCulled = false; o.visible = false; scene.add(o); } }
  start(p, w, amb) { this.t = 0; this.p = { ...p, vx: 0, vy: 0, vz: 0, shot: 9, melee: 0, throwing: null, reload: 0, ads: 0, sprint: false, cq: { k: 'floor', t: 1, d: 9, n: 4, x: 0, z: 0, c: 0, on: 0 } }; this.y0 = p.y; const h = w.ray(p.x, p.y + .4, p.z, 0, 1, 0, 40, SOLID), r = h?.t ?? (typeof h === 'number' ? h : 99); this.top = Math.max(1.1, r - 1.2); this.b.material.uniforms.uAmb.value = amb; }
  // true while there is still something to see
  step(dt, B, world) {
    if (this.t < 0) return false; const t = this.t += dt, p = this.p, u = Math.max(0, t - OFF), h = Math.min(this.top, u * u * 11 + u * .6), s = clamp(t / TAUT, .02, 1), bump = t > TAUT && t < OFF ? Math.sin((t - TAUT) / (OFF - TAUT) * 3.14) * .1 : 0, by = this.y0 + Math.min(this.top + 1.1, .9 + 1.9 * Math.min(1, t / TAUT) + bump + h); p.y = this.y0 + h + (t > TAUT ? Math.min(.25, (t - TAUT) * 1.2) : 0); const end = this.top < 9 ? OFF + Math.sqrt(this.top / 11) : OFF + 1.35, f = clamp((t - end + .25) / .3, 0, 1);
    if (this.cue && t > OFF) { this.cue(); this.cue = null; } B.pose(p, dt, null); B.light(this.L, p.x, p.y + .5, p.z); B.fade(f * .97); const k = .35 + .65 * s, J = B.J.hip; this.b.visible = this.l.visible = f < .98; this.b.position.set(p.x, by, p.z); this.b.scale.set(k * s ** .5, k, k * s ** .5); this.b.material.uniforms.uFade.value = f * .97; const a = by - .95 * k, b = Math.min(a - .05, J.y + .1); this.l.position.set(p.x, (a + b) / 2, p.z); this.l.scale.set(1, a - b, 1); if (f >= 1) { this.stop(); return false; } return true;
  }
  stop() { this.t = -1; this.b.visible = this.l.visible = false; }
  drop() { this.stop(); this.scene.remove(this.b, this.l); }
}
