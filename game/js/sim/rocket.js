// A rocket on its pad that leaves in the middle of the match. When it goes depends on nothing but the clock of the match, so everybody in an online match sees the same without a word being sent.
import { SOLID, BULLET, SIGHT } from './world.js';
export const CALL = 22, BURN = 3.2, GONE = 19; // siren this long before the engines, engines this long before it moves, out of sight after that
export class Rocket {
  constructor(m) { const R = m.map.rocket; this.m = m; Object.assign(this, { x: R.x, z: R.z, y: R.y, r: R.r, h: R.h, at: R.at }); const t = Math.PI / 4; this.boxes = [[R.r * 1.5, 0, 8.4], [R.r, 8.4, R.h]].flatMap(([r, a, b]) => [0, t].map(q => ({ x: R.x, z: R.z, a, b, y0: 0, y1: 0, y1b: 0, top: 0, hx: r * .83, hz: r * .83, yaw: q, c: Math.cos(q), s: Math.sin(q), mat: 'metal', flags: SOLID | BULLET | SIGHT, stamp: 0, id: -1, th: 0, sloped: false, tag: 'rocket' }))); this.lift = 0; this.set(); }
  // the map itself starts with it in place, so nobody's way leads through it
  static stand(map) { new Rocket({ map, world: map.world, time: -99, o: {} }); return map; }
  get u() { return this.m.time - this.at; }
  high(u) { const q = Math.max(0, u - BURN); return 1.1 * q * q * (1 + q * .12); }
  set() { const w = this.m.world, l = this.lift; if (this.u > GONE) { w.movers = null; w.mov = null; this.gone = true; return; } this.gone = false; for (const b of this.boxes) { b.y0 = this.y + l + b.a; b.y1 = b.y1b = b.top = this.y + l + b.b; } w.movers = this.boxes; const n = w.mov ||= {}, r = this.r * 1.5 + .1; n.x0 = this.x - r; n.x1 = this.x + r; n.z0 = this.z - r; n.z1 = this.z + r; n.y0 = this.y + l; n.y1 = this.y + l + this.h; }
  // how bad it is to be here while the engines run: 2 is death, 1 burns. early: seconds to look ahead
  heat(x, y, z, early = 0) {
    const u = this.u; if (u + early < 0 || u > BURN + 4.2) return 0; const dx = Math.abs(x - this.x), dz = Math.abs(z - this.z), d = Math.hypot(dx, dz);
    if (y < 2.9) return dx < 2.95 && dz < 9.2 ? 2 : dx < 3.6 && dz < 14.5 ? 1 : dx < 12 && dz < 1.5 ? 1 : 0; return d < 4.3 ? 2 : d < 6.6 ? 1 : 0;
  }
  step() {
    const m = this.m, u = this.u, was = this.lift; if (this.gone && u > GONE) return; this.lift = this.high(u); if (this.lift !== was || u > GONE || this.gone) this.set(); if (m.o.guest || u < 0 || u > BURN + 4.2) return;
    for (const s of m.soldiers) if (s.alive && m.time > (s.burnT || 0)) { const h = this.heat(s.x, s.y, s.z); if (!h) continue; s.burnT = m.time + .25; m.damage(s, null, h > 1 ? 400 : 14, 'liftoff', { x: s.x, y: s.y + .6, z: s.z }); }
    for (const d of m.dogs) if (d.hp > 0) { const h = this.heat(d.x, d.y, d.z); if (h > 1) d.bk ? m.hitBeast(d, null, 200, false, 'chest') : m.hitDog(d, null, 900); }
  }
}
