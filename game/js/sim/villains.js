// The three who come for heroes besides Alucard. All of them are bots with one idea of a fight and one hole in it.
// The General: blocks from the front, three cuts, then open for a moment, rockets from afar. Volt: bullets hardly bother him while he is charged, and he spends the charge on every bolt; fists from close up. The Medium: keeps away and gets into your head, and cannot stand hands.
import { Fiend } from './fiend.js'; import { begin, cut, up, helpless, free, solid } from './cqc.js'; import { hop } from './leap.js'; import { clamp, dist2, wrap } from './util.js'; import { BULLET } from './world.js';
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
// The General. In his armour: a sword, a guard nobody shoots through, and two steel arms on his back that fire little rockets over his shoulders. Half way down he throws all of it off:
// whole again, a lot faster, but now everything hurts him nearly twice as much, and he can be thrown
export const BARE = 2.15;
export class General extends Foe {
  onHurt(a, d) { const s = this.s; super.onHurt(a, d); if (!s.shed && s.hp > 0 && s.hp < s.maxHp * .5) { s.shed = true; s.hp = s.maxHp; s.boost = 1.42; s.updateSpeed(); if (s.cq?.k === 'cast') s.cq = null; this.m.ev('boss', s, 'shed'); this.m.say(1 - s.team, 'general_shed'); this.nx = this.m.time + .45; this.tired = 0; } }
  step(dt) {
    const s = this.s, m = this.m, now = m.time, q = s.cq; if (q) { if (q.k === 'lunge') this.lunge(q); else if (q.k === 'cast') this.rockets(q, dt); else if (q.k === 'slash' && this.co > 0 && now - q.st > .14 && !q.next) { const p = this.prey; q.next = [9, 9]; q.nd = p ? [p.x - s.x, p.z - s.z] : [0, 0]; this.co--; if (!this.co) this.tired = now + .5 + (s.shed ? .5 : 1.05); } s.in.fire = false; s.in.ads = false; return; }
    const o = this.begin9(dt); if (!o) return; this.aimAt(Math.atan2(-o.x, -o.z), 0, dt, 1.2); if (now < (this.tired || 0)) return; const i = s.in, r = this.r; i.ads = o.see && o.d < 24 && (s.shed ? now % 3 < .9 : now % 4 < 3); if (this.over9(o)) return;
    if (o.see && now > this.nx) {
      if (o.flat && o.d < 3.3) { this.co = s.shed ? (r.chance(.8) ? 3 : 2) : r.chance(.8) ? 2 : 1; this.nx = now + r.range(2, 2.9) * (s.shed ? .65 : 1); i.ads = false; cut(m, s, 1, o.x, o.z); return; }
      if (!s.shed && o.d > 6 && o.d < 48 && now > (this.roT || 0)) { this.roT = now + r.range(4.5, 7); this.nx = now + 1.5; i.ads = false; begin(m, s, 'cast', o.p, { d: 1.35, n: 10 }); m.ev('boss', s, 'rear'); return; }
      if (o.flat && o.d > 4 && o.d < (s.shed ? 15 : 11) && now > (this.daT || 0)) { this.daT = now + r.range(3.5, 6) * (s.shed ? .5 : 1); this.nx = now + (s.shed ? .9 : 1.3); this.cutAt(o.p); m.ev('boss', s, 'dash'); return; } } this.hunt9(o, dt, s.shed || o.d > 12);
  }
  // four of them, left and right in turn. They follow a little, never round a corner, and they are slow enough to walk away from
  rockets(q, dt) {
    const s = this.s, m = this.m, t = m.time - q.st, o = q.o; if (up(o)) this.aimAt(Math.atan2(s.x - o.x, s.z - o.z), 0, dt, 1); const n = clamp(Math.floor((t - .55) / .15) + 1, 0, 4); q.t9 ||= 0; if (q.t9 >= n || s.shed) return; const e = q.t9++ & 1 ? 1 : -1, c = Math.cos(s.yaw), a = Math.sin(s.yaw), x = s.x + c * e * .62 - a * .3, z = s.z - a * e * .62 - c * .3, y = s.y + 2.05, j = this.r.range(-.9, .9), X = o.x + o.vx * .25 + c * j - x, Y = o.y + .7 - y, Z = o.z + o.vz * .25 - a * j - z, l = Math.hypot(X, Y, Z) || 1, V = 21;
    const it = m.mkItem(s, 'dart', x, y, z, X / l * V, Y / l * V + 1.5, Z / l * V, 3); it.at = o; m.items.push(it); m.ev('boss', s, 'dart'); m.noise(s, 50, 'boom');
  }
}
// Colonel Volt never needed a gun. From afar he holds cartridges between his fingers and lets the current set them off; from close up it is his fists, slow and heavy, with a wind-up you can see coming, and when they crowd him he puts both of them into the floor
const PUNCH = { 7: { at: .24, d: .46, R: 2.15, hit: 30 }, 8: { at: .26, d: .5, R: 2.2, hit: 34 }, 9: { at: .56, d: 1.15, R: 2.5, hit: 72, down: true }, 11: { at: .62, d: 1.3, R: 4.2, hit: 40, ring: true } };
export class Volt extends Foe {
  get duel() { return true; }
  step(dt) {
    const s = this.s, m = this.m, now = m.time, q = s.cq; if (!s.charged && now > (this.chT || 0) && !q) { s.charged = true; this.fuse = now + 5; m.ev('boss', s, 'charge'); } if (q) { if (q.k === 'cast') { if (q.n === 6) this.fingers(q, dt); else if (PUNCH[q.n]) this.punch(q, dt); else this.bolt(q); } return; } const o = this.begin9(dt); if (!o) return; const r = this.r; this.aimAt(Math.atan2(-o.x, -o.z), 0, dt, .9); if (now < (this.tired || 0)) return; if (this.over9(o)) return;
    if (o.see && now > this.nx) {
      if (now > (this.slT || 0) && m.soldiers.filter(e => e.team !== s.team && up(e) && Math.abs(e.y - s.y) < 1 && dist2(e.x, e.z, s.x, s.z) < 3.6).length > 1) { this.slT = now + r.range(5, 8); this.hit9(11, o.p); return; }
      if (o.flat && o.d < 2.9) { this.co = r.chance(.7) ? 2 : r.chance(.5) ? 1 : 0; this.hit9(this.co ? 7 : 9, o.p); return; }
      if (s.charged && o.d < 15 && now > (this.boT || 0) && r.chance(.5)) { this.boT = now + 3; begin(m, s, 'cast', o.p, { d: 1.05, n: 3 }); return; }
      if (o.d > 4 && o.d < 42 && now > (this.fiT || 0)) { this.fiT = now + r.range(1.6, 2.8); begin(m, s, 'cast', o.p, { d: 1.15, n: 6 }); m.ev('boss', s, 'load'); return; } } this.hunt9(o, dt, o.d > 7);
  }
  hit9(n, p) { const s = this.s, m = this.m, P = PUNCH[n], x = p.x - s.x, z = p.z - s.z, d = Math.hypot(x, z) || 1; begin(m, s, 'cast', p, { n, d: P.d, x: x / d, z: z / d, w: P.ring ? 0 : clamp((d - 1.05) / (P.at - .06), 0, 7) }); this.nx = this.m.time + P.d; m.ev('boss', s, P.ring || P.down ? 'wind' : 'jab'); }
  punch(q, dt) {
    const s = this.s, m = this.m, P = PUNCH[q.n], t = m.time - q.st, o = q.o; if (t < P.at * .7 && up(o)) this.aimAt(Math.atan2(s.x - o.x, s.z - o.z), 0, dt, 1.1);
    if (t >= P.at && !q.done) {
      q.done = true; m.noise(s, 14, 'step'); m.ev('boss', s, P.ring ? 'quake' : 'crack'); const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw); for (const e of m.soldiers) {
        if (!up(e) || e.team === s.team || Math.abs(e.y - s.y) > (P.ring ? .7 : 1.4)) continue; const x = e.x - s.x, z = e.z - s.z, d = Math.hypot(x, z) || .01; if (d > P.R || !P.ring && (x * fx + z * fz) / d < .55 || P.ring && !e.grounded || !m.world.clear(s.x, s.y + 1.2, s.z, e.x, e.y + .9, e.z, BULLET)) continue;
        if (!P.ring && !P.down && m.blocked(e, x / d, z / d)) { m.ev('clang', { x: e.x, y: e.y + 1.1, z: e.z, v: e }, s); continue; } const h = e.hp; m.ev('volt', s, e); m.damage(e, s, P.hit, 'shock', { dx: x / d, dz: z / d, x: e.x, y: e.y + 1.1, z: e.z }); if (!up(e) || e.hp === h) continue; if (P.ring) { e.stunT = Math.max(e.stunT, .9); continue; } if (solid(e)) continue; free(m, e); e.yaw = Math.atan2(-x, -z) + Math.PI; begin(m, e, P.down ? 'floor' : 'stun', s, { d: P.down ? .9 : .42, x: x / d, z: z / d, n: P.down ? 2 : 0 });
      } }
    if (t >= q.d - .04 && up(s)) { if (this.co > 0 && !P.ring) { this.co--; if (up(o) && dist2(o.x, o.z, s.x, s.z) < 3.6) { s.cq = null; this.hit9(this.co ? 8 : 9, o); return; } } this.co = 0; this.tired = m.time + (P.ring || P.down ? .75 : .2); this.nx = this.tired + this.r.range(.1, .4); }
  }
  // six cartridges, one after the other
  fingers(q, dt) {
    const s = this.s, m = this.m, t = m.time - q.st, o = q.o, r = this.r; if (!up(o)) return; this.aimAt(Math.atan2(s.x - o.x, s.z - o.z), 0, dt, 1); const n = clamp(Math.floor((t - .42) / .095) + 1, 0, 6); q.t9 ||= 0; if (q.t9 >= n) return; q.t9++; const d = dist2(o.x, o.z, s.x, s.z), see = m.world.clear(s.x, s.y + 1.5, s.z, o.x, o.y + o.eye * .7, o.z, BULLET), hit = see && r.chance(clamp(.82 - d * .013, .2, .75) * (o.moving > 5 ? .65 : 1)), x = o.x - s.x, z = o.z - s.z;
    m.ev('spit', s, { x: o.x + (hit ? 0 : r.range(-.8, .8)), y: o.y + o.eye * (hit ? .7 : r.range(.2, 1.25)), z: o.z + (hit ? 0 : r.range(-.8, .8)) }); if (q.t9 === 1) m.noise(s, 45, 'shot'); if (!hit) return; if (m.blocked(o, x / d, z / d)) { m.ev('clang', { x: o.x - x / d * .4, y: o.y + 1.2, z: o.z - z / d * .4, v: o }, s); return; } m.damage(o, s, 9, 'finger', { dx: x / d, dz: z / d, x: o.x, y: o.y + o.eye * .7, z: o.z });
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
