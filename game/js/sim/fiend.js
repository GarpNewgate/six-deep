// The ones who only come for the White Blade: soldiers who leap from roof to roof, and Alucard.
// Alucard cannot be shot or cut to death. At nothing he drops, heals and gets up again, unless somebody takes hold of him while he is down.
import { Grunt } from './grunt.js'; import { begin, open, guarded, up, medal, turnOver, SNAKES, facing as turned } from './cqc.js'; import { hop } from './leap.js'; import { clamp, dist2, wrap } from './util.js'; import { BULLET } from './world.js'; import { EYE } from './soldier.js';
export const MEND = 7, CUT = 58, PIN = 2.4; const SPEED = 12.5;
export class Fiend extends Grunt {
  reset() { super.reset(); this.nx = 0; this.high = false; this.side = 1; this.after = null; }
  get duel() { return true; } // the one with the sword comes first
  onHurt(a) {
    const s = this.s, now = this.m.time; if (!a || a === s || a.team === s.team || !a.g) return; if ((a.seat || !s.foe) && this.r.chance(a.hero ? .6 : .2)) this.prey = a;
    if (a.g.sword && !s.cq && now > (this.dgT || 0) && this.r.chance(.4) && dist2(a.x, a.z, s.x, s.z) < 3.5) { this.dgT = now + 2.5; if (hop(this, a, 6, 14, this.r.chance(.5))) { this.high = s.cq.y1 > a.y + 1; this.nx = now + s.cq.d + .3; } }
  }
  // a blade against his knife: from the front he turns it aside, and answers
  parry(a) { const s = this.s, now = this.m.time; if (s.cq && s.cq.k !== 'lunge' || now < (this.paT || 0) || turned(s, a.x, a.z) < .3 || !this.r.chance(.5)) return false; this.paT = now + .8; this.prey = a; this.nx = now + this.r.range(.1, .35); this.after = a; return true; }
  step(dt) {
    const s = this.s, m = this.m, now = m.time, i = s.in, r = this.r, q = s.cq; i.fire = i.ads = i.jump = i.reload = i.swap = i.alt = i.melee = i.use = i.slide = i.hold = i.rest = i.sprint = i.lethal = i.tactical = false; i.mx = i.mz = 0; i.want = 0; if (m.frozen) return; s.stunT = s.flashT = 0;
    if (q) { this.path = null; if (q.k === 'lunge') this.lunge(q); else if (q.k === 'cast') this.cast(q); return; } this.look(dt); const c = this.c, p = this.prey; if (!p || !c) return; const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || .01, see = c.vis;
    this.aimAt(Math.atan2(-dx, -dz), 0, dt, 1.3); const flat = Math.abs(p.y - s.y) < .7; if (this.after && see && flat && d < 4) { this.after = null; this.nx = now; return this.cutAt(p); }
    if (now > this.nx && s.grounded) {
      const R = r.next(), rage = 1 - clamp((s.falls || 0) * .12, 0, .4); this.nx = now + r.range(.7, 1.3) * rage; if (this.high) { this.high = false; if (see && R < .6) return this.throwAt(p, 1); if (hop(this, p, 1.2, 3, false)) { this.after = p; return; } }
      if (see && flat && d < 9 && R < (now < (this.shyT || 0) ? .25 : .62)) return this.cutAt(p); if (see && d > 3 && R < .84) return this.throwAt(p, r.chance(.4) ? 2 : 1); if (hop(this, p, 7, 17, true)) { this.high = s.cq.y1 > p.y + 1; this.nx = now + s.cq.d + .7; return; } if (see && flat && d < 9) return this.cutAt(p);
    }
    // in between: round and round, just out of reach
    if (see && d < 13) { if (r.chance(dt * .5)) this.side *= -1; const k = d < 5 ? -.7 : d > 8 ? .7 : 0, x = -dz / d * this.side + dx / d * k, z = dx / d * this.side + dz / d * k; if (this.nav.straight(s.x, s.y, s.z, s.x + x, s.y, s.z + z)) this.moveDir(x, z, 1); else this.side *= -1; this.path = null; return; }
    if (!this.path && now > (this.reT || 0)) { this.reT = now + .6; const n = this.nav, a = n.nodeAt(p.x, p.y, p.z); if (a < 0 || !this.go(a, 0)) { const t = this.nearSpot(p.x, p.y, p.z, 6); if (t >= 0) this.go(n.t[t], 0); } } if (this.path && this.follow(dt, 1, true)) this.path = null; this.unstick(dt);
  }
  // a bot with the same training does it too, not every time
  caught(o) { const now = this.m.time; if (!o.bot || !SNAKES.has(o.hero) || o.cq && o.cq.k !== 'hit' || now < (o.ctrT || 0) || turned(o, this.s.x, this.s.z) < -.2) return false; o.ctrT = now + 2.5; return this.r.chance(.22 + .4 * (o.bot.k?.sense ?? .5)); }
  cutAt(p) { const s = this.s, x = p.x - s.x, z = p.z - s.z, l = Math.hypot(x, z) || 1; s.yaw = Math.atan2(-x, -z); begin(this.m, s, 'lunge', p, { d: .34 + clamp(l + .8, 1.5, 9) / SPEED, x: x / l, z: z / l, n: 1 + (this.id + (this.nn = (this.nn || 0) + 1)) % 2 }); }
  throwAt(p, n) { const s = this.s; s.yaw = Math.atan2(s.x - p.x, s.z - p.z); begin(this.m, s, 'cast', p, { d: .62, n }); }
  lunge(q) {
    const s = this.s, m = this.m, t = m.time - q.st; if (q.done || t < .2) return; for (const o of m.soldiers) if (o.team !== s.team && up(o) && dist2(o.x, o.z, s.x, s.z) < 1.35 && Math.abs(o.y - s.y) < 1.2) {
      q.done = true; const x = o.x - s.x, z = o.z - s.z, l = Math.hypot(x, z) || 1; if (o.cq?.ct && o.cq.o === s || this.caught(o)) { turnOver(m, o, s); return; } if (guarded(s, o)) { m.ev('clang', { x: o.x - x / l * .3, y: o.y + 1.1, z: o.z - z / l * .3, v: o }, s); begin(m, s, 'stun', o, { d: 1.25, x: -x / l, z: -z / l }); medal(m, o, 'Parried', 50); open(m, o); return; }
      m.damage(o, s, CUT, 'fang', { dx: x / l, dz: z / l, x: o.x, y: o.y + 1.1, z: o.z }); return; }
  }
  // three at the chest, or one into the shadow of whoever stands still
  cast(q) {
    const s = this.s, m = this.m, o = q.o; if (q.done || m.time - q.st < .3) return; q.done = true; const shade = q.n === 2, y0 = s.y + 1.45, tx = o.x + (shade ? 0 : o.vx * .25), tz = o.z + (shade ? 0 : o.vz * .25), ty = shade ? m.world.floor(o.x, o.y + .3, o.z) - .1 : o.y + o.eye * .74, V = shade ? 20 : 27, a = Math.atan2(s.x - tx, s.z - tz), h = Math.hypot(tx - s.x, tz - s.z) || .1, T = h / V;
    for (const k of shade ? [0] : [-1, 0, 1]) { const b = a + k * .07 + this.r.gauss() * .012, it = m.mkItem(s, 'knife', s.x - Math.sin(b) * .5, y0, s.z - Math.cos(b) * .5, -Math.sin(b) * V, (ty - y0) / T + 2 * T, -Math.cos(b) * V, 3); it.shade = shade; m.items.push(it); } m.ev('throw', s, 'knife');
  }
}
export const isBoss = v => v?.kind === 'alucard';
export const alucard = m => m.soldiers.find(s => s.alive && isBoss(s)) || null;
// at nothing: he drops, and starts to heal
export function fell(m, v, a) { if (v.cq?.k === 'feed') return false; v.falls = (v.falls || 0) + 1; v.hp = 1; v.dmgBy.clear(); v.in.want = 0; begin(m, v, 'feed', a && a !== v ? a : v, { d: v.foe ? MEND + Math.min(5, (v.falls - 1) * 1.5) : 5 }); m.ev('boss', v, 'down'); if (a && a !== v && (a.seat || !v.foe)) medal(m, a, 'Brought down', 100); return true; }
// once per step: the healing, and the knives in the shadows
export function tend(m, s, now) { const q = s.cq; if (q?.k !== 'feed') return; const t = now - q.st; s.hp = 1 + (s.maxHp * .7 - 1) * clamp(t / q.d, 0, 1); if (t < q.d) return; s.cq = null; s.spawnT = now - .1; m.ev('boss', s, 'up'); if (s.bot) { s.bot.nx = now + .8; const p = s.bot.prey; if (p) hop(s.bot, p, 7, 17, true); } }
export function shade(m, o) { for (const v of m.soldiers) if (v.team !== o.team && up(v) && v.grounded && !v.cq && dist2(v.x, v.z, o.x, o.z) < 1.15 && Math.abs(v.y - o.y) < 1) { v.pinT = m.time + PIN; m.ev('boss', v, 'pin'); } }
