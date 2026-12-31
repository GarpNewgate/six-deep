// The three who come for heroes besides Alucard. All of them are bots with one idea of a fight and one hole in it.
// The General: blocks from the front, three cuts, then open for a moment. Volt: bullets hardly bother him while he is charged, and he spends the charge on every bolt. The Medium: keeps away and gets into your head, and cannot stand hands.
import { Fiend } from './fiend.js'; import { begin, cut, up, helpless, free } from './cqc.js'; import { hop } from './leap.js'; import { clamp, dist2, wrap } from './util.js'; import { BULLET } from './world.js';
export const VILLAINS = ['alucard', 'general', 'volt', 'medium'], isVillain = s => VILLAINS.includes(s?.kind), HEX = 2.4;
class Foe extends Fiend {
  begin9(dt) { const s = this.s, i = s.in; i.fire = i.ads = i.jump = i.reload = i.swap = i.alt = i.melee = i.use = i.slide = i.hold = i.rest = i.sprint = i.lethal = i.tactical = false; i.mx = i.mz = 0; i.want = 0; s.stunT = s.flashT = 0; if (this.m.frozen) return null; this.look(dt); const p = this.prey, c = this.c; if (!p || !c) return null; const x = p.x - s.x, z = p.z - s.z, d = Math.hypot(x, z) || .01; return { p, c, x, z, d, see: c.vis, flat: Math.abs(p.y - s.y) < 1 }; }
  parry() { return false; }
  // the straight way if there is one, the long way if not
  hunt9(o, dt, fast) { const s = this.s, now = this.m.time, n = this.nav; if (o.see && o.flat && n.straight(s.x, s.y, s.z, o.p.x, s.y, o.p.z)) { this.path = null; this.moveDir(o.x, o.z, 1); if (fast) s.in.sprint = true; return; } if (!this.path || now > (this.reT || 0)) { this.reT = now + .7; const a = n.nodeAt(o.p.x, o.p.y, o.p.z); if (a < 0 || !this.go(a, 0)) { const t = this.nearSpot(o.p.x, o.p.y, o.p.z, 6); if (t >= 0) this.go(n.t[t], 0); } } if (this.path && this.follow(dt, 1, true)) this.path = null; this.unstick(dt); }
  // he cannot be there on foot, or not soon: jump
  over9(o) { const now = this.m.time; if (now > (this.hiT || 0) && (!o.flat || o.d > 22)) { this.hiT = now + this.r.range(2.5, 4); return hop(this, o.p, 1.5, 9, false); } return false; }
  ring9(o, lo, hi) { const s = this.s, k = o.d < lo ? -.9 : o.d > hi ? .9 : 0, x = -o.z / o.d * this.side + o.x / o.d * k, z = o.x / o.d * this.side + o.z / o.d * k; if (this.r.chance(.008)) this.side *= -1; if (this.nav.straight(s.x, s.y, s.z, s.x + x, s.y, s.z + z)) this.moveDir(x, z, 1); else this.side *= -1; this.path = null; }
}
export class General extends Foe {
  onHurt(a, d) { const s = this.s; super.onHurt(a, d); if (!s.shed && s.hp > 0 && s.hp < s.maxHp * .5) { s.shed = true; s.boost = 1.24; s.updateSpeed(); this.m.ev('boss', s, 'shed'); this.m.say(1 - s.team, 'general_shed'); this.nx = this.m.time + .5; } }
  step(dt) {
    const s = this.s, m = this.m, now = m.time, q = s.cq; if (q) { if (q.k === 'lunge') this.lunge(q); else if (q.k === 'slash' && this.co > 0 && now - q.st > .14 && !q.next) { const p = this.prey; q.next = [9, 9]; q.nd = p ? [p.x - s.x, p.z - s.z] : [0, 0]; this.co--; if (!this.co) this.tired = now + .5 + (s.shed ? .55 : 1.05); } s.in.fire = false; s.in.ads = false; return; }
    const o = this.begin9(dt); if (!o) return; this.aimAt(Math.atan2(-o.x, -o.z), 0, dt, 1.2); if (now < (this.tired || 0)) return; const i = s.in, r = this.r; i.ads = o.see && o.d < 24 && (s.shed ? now % 3 < 1.2 : now % 4 < 3); if (this.over9(o)) return;
    if (o.see && o.flat && now > this.nx) { if (o.d < 3.3) { this.co = r.chance(.8) ? 2 : 1; this.nx = now + r.range(1.5, 2.3) * (s.shed ? .7 : 1); i.ads = false; cut(m, s, 1, o.x, o.z); return; } if (o.d > 4 && o.d < 11 && now > (this.daT || 0)) { this.daT = now + r.range(3.5, 6) * (s.shed ? .65 : 1); this.nx = now + 1.3; this.cutAt(o.p); m.ev('boss', s, 'dash'); return; } } this.hunt9(o, dt, o.d > 12);
  }
}
export class Volt extends Foe {
  get duel() { return true; }
  step(dt) {
    const s = this.s, m = this.m, now = m.time, q = s.cq; if (!s.charged && now > (this.chT || 0) && !q) { s.charged = true; this.fuse = now + 5; m.ev('boss', s, 'charge'); } if (q) { if (q.k === 'cast') this.bolt(q); return; } const o = this.begin9(dt); if (!o) return; const r = this.r; this.aimAt(Math.atan2(-o.x, -o.z), 0, dt, .9); if (this.over9(o)) return;
    if (o.see && now > this.nx) { if (o.flat && o.d < 2) { begin(m, s, 'hit', o.p, { n: r.chance(.6) ? 3 : 2, d: .55 }); this.nx = now + r.range(.9, 1.5); return; } if (s.charged && o.d < 15 && o.d > 2.2 && now > (this.boT || 0)) { this.boT = now + 1.5; begin(m, s, 'cast', o.p, { d: 1.05, n: 3 }); return; } } this.hunt9(o, dt, o.d > 7);
  }
  // from one to the next, as long as they stand close together. Behind a wall, or far from your friends, it is over quickly
  bolt(q) {
    const s = this.s, m = this.m; if (q.done || m.time - q.st < .6) return; q.done = true; s.charged = false; this.chT = m.time + 3.2; this.nx = m.time + .9; m.ev('boss', s, 'spent'); let from = s, o = q.o, d = 40; const hit = new Set(); for (let k = 0; k < 4 && o; k++) { if (!up(o) || dist2(o.x, o.z, from.x, from.z) > (k ? 5.5 : 17) || !m.world.clear(from.x, from.y + 1.3, from.z, o.x, o.y + o.eye * .7, o.z, BULLET)) break; hit.add(o); m.ev('volt', from, o); const x = o.x - from.x, z = o.z - from.z, l = Math.hypot(x, z) || 1; m.damage(o, s, d, 'bolt', { dx: x / l, dz: z / l, x: o.x, y: o.y + 1.1, z: o.z }); if (up(o) && !(o.cq && helpless(o))) o.stunT = Math.max(o.stunT, .7); from = o; d *= .75; let b = null, bv = 5.5; for (const e of m.soldiers) if (e.team !== s.team && up(e) && !hit.has(e)) { const v = dist2(e.x, e.z, from.x, from.z); if (v < bv && Math.abs(e.y - from.y) < 2.5) { bv = v; b = e; } } o = b; }
  }
}
export class Medium extends Foe {
  onHurt(a, d) { const s = this.s, m = this.m; super.onHurt(a, d); this.lost = (this.lost || 0) + d; if (this.lost > s.maxHp * .27 && m.time > (this.vaT || 0) && s.hp > 0) this.gone = true; }
  vanish() { // somewhere else, not too far, and out of their view if there is such a place
    const s = this.s, m = this.m, n = this.nav, r = this.r, p = this.prey || s; let b = -1, bv = -1e9; for (let k = 0; k < 40; k++) { const t = r.int(0, n.m - 1), d = dist2(n.tx[t], n.tz[t], p.x, p.z); if (d < 9 || d > 24 || !m.joins(t)) continue; const v = -Math.abs(d - 14) * .1 + r.next() + (m.world.clear(p.x, p.eyeY, p.z, n.tx[t], n.ty_[t] + 1.4, n.tz[t], BULLET) ? 0 : 1.2) - Math.abs(n.ty_[t] - p.y) * .1; if (v > bv) { bv = v; b = t; } } if (b < 0) return false; free(m, s); s.cq = null; m.ev('boss', s, 'gone'); s.x = n.tx[b]; s.z = n.tz[b]; s.y = s.viewY = m.world.floor(s.x, n.ty_[b] + .4, s.z); s.vx = s.vy = s.vz = 0; s.grounded = true; s.arc = 0; this.lost = 0; this.vaT = m.time + 5; this.path = null; this.nx = m.time + 1; s.fadeT = m.time + .9; return true;
  }
  step(dt) {
    const s = this.s, m = this.m, now = m.time, q = s.cq; if (this.gone) { this.gone = false; if (this.vanish()) return; } if (q) { if (q.k === 'cast') q.n === 5 ? this.hex(q) : this.hurl(q); return; } const o = this.begin9(dt), r = this.r; if (!o) return; this.aimAt(Math.atan2(-o.x, -o.z), 0, dt, 1.2);
    if (o.see && now > this.nx) { if (now > (this.heT || 0) && o.d < 26) { this.heT = now + r.range(9, 13); begin(m, s, 'cast', o.p, { d: .8, n: 5 }); this.nx = now + 1; return; } if (o.d > 2.5) { this.nx = now + r.range(1.15, 1.7); begin(m, s, 'cast', o.p, { d: .75, n: 4 }); return; } if (now > (this.vaT || 0)) { this.gone = true; return; } }
    if (o.see && o.d < 20) this.ring9(o, 7, 13); else this.hunt9(o, dt, false);
  }
  hurl(q) { const s = this.s, m = this.m, o = q.o, n = m.time - q.st > .5 ? 2 : m.time - q.st > .32 ? 1 : 0; q.t9 ||= 0; if (q.t9 >= n) return; q.t9++; const e = q.t9 === 1 ? 1 : -1, x = s.x + Math.cos(s.yaw) * e * 1.1, z = s.z - Math.sin(s.yaw) * e * 1.1, y = s.y + 2, X = o.x + o.vx * .3 - x, Y = o.y + 1.1 - y, Z = o.z + o.vz * .3 - z, l = Math.hypot(X, Y, Z) || 1, it = m.mkItem(s, 'junk', x, y, z, X / l * 17, Y / l * 17, Z / l * 17, 2.5); it.at = o; m.items.push(it); m.ev('boss', s, 'hurl'); }
  // the next moments their eyes are not quite their own
  hex(q) { const s = this.s, m = this.m, o = q.o; if (q.done || m.time - q.st < .5) return; q.done = true; if (!up(o) || !m.world.clear(s.x, s.eyeY, s.z, o.x, o.eyeY - .1, o.z, BULLET)) return; hexed(m, o); m.ev('boss', o, 'hex'); }
}
export function hexed(m, o) { o.hexT = m.time + HEX * (o.perks.has('tacmask') ? .5 : 1); o.ads *= .3; }
export const BRAIN = { alucard: Fiend, general: General, volt: Volt, medium: Medium };
