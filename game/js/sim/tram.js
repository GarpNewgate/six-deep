// The tram. Where it is depends on nothing but the clock of the match, so everybody in an online match sees it in the same place without a word being sent.
import { clamp } from './util.js'; import { SOLID, BULLET, SIGHT } from './world.js';
export const TL = 14, TW = 2.6, SPEED = 9, ACC = 1.5, WAIT = 10; const H = TW / 2;
// [along, across, half length, half width, bottom, height, material, flags]. Doors at 3.5 either way on the open side (across > 0)
const G = SOLID | BULLET, A = G | SIGHT, SHAPE = [[0, 0, 7, H, .3, .3, 'metal', A], [0, -H + .06, 7, .06, .6, .9, 'sheet', A], [-5.6, H - .06, 1.4, .06, .6, .9, 'sheet', A], [0, H - .06, 2.8, .06, .6, .9, 'sheet', A], [5.6, H - .06, 1.4, .06, .6, .9, 'sheet', A], [-6.94, 0, .06, H - .12, .6, 1, 'sheet', A], [6.94, 0, .06, H - .12, .6, 1, 'sheet', A], [0, 0, 7, H, 3, .2, 'sheet', A], [-3.5, H + .28, .7, .25, 0, .3, 'metal', G], [3.5, H + .28, .7, .25, 0, .3, 'metal', G], [-4.6, 0, 1, .85, 0, .3, 'metal', A], [4.6, 0, 1, .85, 0, .3, 'metal', A], ...[-5.6, -.9, .9, 5.6].map(x => [x, -.8, .6, .25, .6, .44, 'wood', G])];
for (const q of [-6.9, -4.2, -2.8, 0, 2.8, 4.2, 6.9]) for (const s of [-1, 1]) SHAPE.push([q, s * (H - .06), .06, .06, .6, 2.4, 'metal', G]);
export { SHAPE };
export class Tram {
  constructor(m) {
    const L = this.L = m.map.tram; this.m = m; this.z = L.z; this.y = L.y; const S = L.stops, W = [...S, ...S.slice(1, -1).reverse()]; this.legs = []; let t = 0; W.forEach((a, i) => { const b = W[(i + 1) % W.length], d = Math.abs(b - a), up = SPEED / ACC, flat = Math.max(0, d - SPEED * up), T = flat / SPEED + up * 2; this.legs.push({ a, b, d, t, T, up, dir: Math.sign(b - a) }); t += WAIT + T; }); this.loop = t;
    this.boxes = SHAPE.map(([a, c, hx, hz, y, h, mat, flags]) => ({ x: 0, z: this.z + c, y0: this.y + y, y1: this.y + y + h, y1b: this.y + y + h, top: this.y + y + h, hx, hz, yaw: 0, c: 1, s: 0, mat, flags, stamp: 0, id: -1, th: 0, sloped: false, at: a, tag: 'tram' })); this.x = this.at(m.time).x; this.set();
  }
  at(t) { t = ((t + 4) % this.loop + this.loop) % this.loop; const l = this.legs.findLast(q => q.t <= t), k = t - l.t; if (k < WAIT) return { x: l.a, v: 0, dir: l.dir, left: WAIT - k, next: l.b, leg: l }; const u = k - WAIT, e = l.T - u, s = u < l.up ? ACC * u * u / 2 : e < l.up ? l.d - ACC * e * e / 2 : ACC * l.up * l.up / 2 + SPEED * (u - l.up); return { x: l.a + l.dir * s, v: Math.min(SPEED, ACC * u, ACC * e), dir: l.dir, left: 0, next: l.b, leg: l }; }
  set() { for (const b of this.boxes) b.x = this.x + b.at; const w = this.m.world; w.movers = this.boxes; const n = w.mov ||= {}; n.x0 = this.x - 7.1; n.x1 = this.x + 7.1; n.z0 = this.z - H - .1; n.z1 = this.z + H + .6; n.y0 = this.y; n.y1 = this.y + 3.3; }
  aboard(o) { return o.y > this.y + .22 && o.y < this.y + 4.4 && Math.abs(o.x - this.x) < 7.3 && o.z > this.z - H - .3 && o.z < this.z + H + .65; }
  inside(o) { return this.aboard(o) && o.y < this.y + 2; }
  step(dt) {
    const m = this.m, q = this.now = this.at(m.time), dx = q.x - this.x; this.v = q.v; this.dir = q.dir; if (Math.abs(dx) > 2.5) { this.x = q.x; this.set(); return; }
    if (dx) { for (const s of m.soldiers) if (s.alive && !s.net && (!m.o.guest || s === m.human) && this.aboard(s)) s.x += dx; for (const L of m.o.guest ? [] : [m.dogs, m.items, m.things]) for (const o of L) if (this.aboard(o)) { o.x += dx; if (o.sx !== undefined) o.sx += dx; } } this.x = q.x; this.set();
    const w = q.v > 0; if (w !== this.moving) { if (this.moving !== undefined) m.ev('tram', w ? 'go' : 'stop'); this.moving = w; }
    if (q.v > 3.5 && !m.o.guest) { // whoever stands on the rails
      const f = this.x + q.dir * 7, hit = o => o.y < this.y + .25 && o.y > this.y - 1 && Math.abs(o.z - this.z) < H + .15 && (o.x - f) * q.dir > -1.6 && (o.x - f) * q.dir < .45; for (const s of m.soldiers) if (s.alive && hit(s)) m.damage(s, null, 400, 'tram', { x: f, y: this.y + 1, z: this.z }); for (const d of m.dogs) if (d.hp > 0 && hit(d)) d.bk ? m.hitBeast(d, null, 900, false, 'chest') : m.hitDog(d, null, 900); }
  }
  // how long until it stands at this stop, about to go this way
  eta(x, dir) { const T = ((this.m.time + 4) % this.loop + this.loop) % this.loop; let b = 999; for (const l of this.legs) if (l.a === x && l.dir === dir) b = Math.min(b, ((l.t - T) % this.loop + this.loop) % this.loop); return b; }
  // worth waiting for? The stop, and until when
  plan(s, to) { let b = null, bv = 22; for (const x of this.L.stops) { const d = Math.hypot(s.x - x, s.z - this.z - 4), dir = Math.sign(to.x - x), e = this.eta(x, dir); if (d > 75 || Math.abs(to.x - x) < 130 || e < d / 5.2 - 4 || e > d / 5.2 + 16) continue; const v = d / 6 + (e - d / 5.2) * .5 - Math.abs(to.x - x) * .02; if (v < bv) { bv = v; b = { x, until: this.m.time + e + WAIT }; } } return b; }
  // seconds until it is here, for somebody on the rails. 99 when it is not coming
  soon(o) { if (Math.abs(o.z - this.z) > H + .7 || o.y > this.y + .25 || o.y < this.y - 1.5) return 99; const a = this.x + this.dir * 7, d = (o.x - a) * this.dir; if (d < -.5 || d > 40) return 99; return this.v > .5 ? d / this.v : this.now?.left < 1.2 && d < 8 ? 1.5 : 99; }
  // places to stand inside
  spot(i) { return { x: this.x + [-5.2, 5.2, -1.6, 1.6, -3.5, 3.5, 0, -6.2, 6.2, .8][i % 10], z: this.z + [.35, .35, .3, .3, -.1, -.1, .5, -.2, -.2, -.1][i % 10], y: this.y + .6 }; }
}
