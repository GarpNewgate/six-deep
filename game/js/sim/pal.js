// Alligator's dog. He is simply there: heels, goes for whoever comes too close, and his nose puts everybody around him on the map. He never dies. When it gets too much for him the balloon takes him home, and a while later he is back.
import { dist2, wrap, clamp } from './util.js'; import { SIGHT } from './world.js'; import { Dog } from './dog.js'; import { asleep } from './recruits.js';
export const PAL = { hp: 170, back: 40, nose: 20, see: 13, near: 5, bite: 30, big: 18, dead: 130, every: 1.7, far: 42 };
export const handler = s => s.hero === 'alligator';
const up = s => s.alive && !s.down, prey = (m, d) => m.horde ? [...m.soldiers, ...m.dogs.filter(o => o.bk && !o.friend && !o.gone && !o.idle && o.hp > 0 && o.inn !== false && o.st !== 'zzz')] : m.soldiers;
// keeps quiet as long as the one he belongs to does
const hush = o => o.stance > 0 && o.match.time - (o.lastShotT ?? -99) > 2.5;
export class Pal extends Dog {
  constructor(m, o) { super(m, o); this.pal = true; this.hp = PAL.hp; this.nose = 0; }
  // back to his side: he knows the short cuts
  heel() { const o = this.owner, w = this.m.world; for (const a of [-1.5, 1.5, -.9, .9, 2.6, 3.7]) { const x = o.x - Math.sin(o.yaw + a) * 1.2, z = o.z - Math.cos(o.yaw + a) * 1.2, y = w.floor(x, o.y + .4, z, .15, .5); if (Math.abs(y - o.y) < .5 && w.free(x, y + .05, z, .25, .7) && w.clear(o.x, o.y + .6, o.z, x, y + .6, z, 1)) { Object.assign(this, { x, y, z }); break; } } this.path = this.target = null; this.lost9 = 0; }
  // his place is beside and a little ahead, on the side he is on already, never between him and whoever looks over his shoulder
  place() { const o = this.owner, n = this.m.nav, c = Math.sin(o.yaw), s = Math.cos(o.yaw), side = (this.x - o.x) * s - (this.z - o.z) * c; for (const k of side < 0 ? [-1.5, 1.5] : [1.5, -1.5]) { const x = o.x + s * k - c * .7, z = o.z - c * k - s * .7, t = n.nodeAt(x, o.y, z); if (t >= 0 && Math.abs(n.y[t] - o.y) < .6 && dist2(n.x[t], n.z[t], x, z) < 1 && this.m.world.clear(o.x, o.y + .7, o.z, n.x[t], n.y[t] + .7, n.z[t], 1)) return t; } return n.nodeAt(o.x, o.y, o.z); }
  home() { this.owner.palT = this.m.time + PAL.back; this.m.ev('palup', this); return false; }
  step(dt) {
    const m = this.m, o = this.owner, n = m.nav, now = m.time; this.t += dt; if (this.hp <= 0) { o.palT = now + PAL.back; return false; } if (o.hero !== 'alligator' || o.gone) return this.home();
    this.think -= dt; this.bite -= dt; this.growl -= dt; if (now - (this.hitT || -9) > 6) this.hp = Math.min(PAL.hp, this.hp + dt * 12); if (!up(o) && !this.target) { if ((this.lost = (this.lost || 0) + dt) > 5) return this.home(); } else if (up(o)) this.lost = 0;
    if (up(o)) { const d = dist2(o.x, o.z, this.x, this.z); if (d > PAL.far || d > 6 && !this.path && !this.target) { if ((this.lost9 = (this.lost9 || 0) + dt) > 2.5) this.heel(); } else this.lost9 = 0; }
    if (now > this.nose) { this.nose = now + 1.2; for (const s of m.soldiers) if (up(s) && s.team !== this.team && !s.perks.has('cold') && dist2(s.x, s.z, this.x, this.z) < PAL.nose && Math.abs(s.y - this.y) < 9) { m.ping(s); if (this.growl <= 0) { this.growl = 7; m.ev('growl', this); } } }
    let gx, gz, gy, sp = 0; const still = hush(o) && up(o);
    if (this.think <= 0) {
      this.think = .32; let b = null, bd = 1e9; if (!m.frozen) for (const s of prey(m, this)) { if (s.team === this.team || (s.bk ? false : !up(s) || asleep(s) || s.cloak > .5 || s.cq?.k === 'held' || s.cq?.k === 'thrown')) continue; const d = dist2(s.x, s.z, this.x, this.z) + Math.abs(s.y - this.y) * 2; if (d > (still ? PAL.near : PAL.see) || d >= bd || up(o) && dist2(s.x, s.z, o.x, o.z) > 24) continue; if (d < 3 || m.world.clear(this.x, this.y + .7, this.z, s.x, s.y + 1, s.z, SIGHT)) { bd = d; b = s; } }
      if (b && b !== this.target) { m.ev('bark', this); this.react = now + .35; } this.target = b; const g = b || (up(o) ? o : null); const t = b ? n.nodeAt(g.x, g.y, g.z) : g ? this.place() : -1; if (g && (b || dist2(n.x[t], n.z[t], this.x, this.z) > (this.speed > 1 ? .6 : 1.5))) { this.path = n.path(n.nodeAt(this.x, this.y, this.z), t, null, 0, 0, 6000); this.pi = 1; } else this.path = null;
    }
    const T = this.target; if (this.path && this.pi < this.path.length && !(T && now < this.react)) { const k = this.path[this.pi]; gx = n.x[k]; gz = n.z[k]; gy = n.y[k]; if (dist2(gx, gz, this.x, this.z) < .45) this.pi++; sp = T ? 8.4 : clamp(dist2(o.x, o.z, this.x, this.z) * 1.6, 2.5, 8.6); }
    if (T && (T.bk ? T.hp > 0 : up(T))) { const d = dist2(T.x, T.z, this.x, this.z), r = T.bk ? T.K?.r || 0 : 0; if (d < 2.3 + r && Math.abs(T.y - this.y) < 1.2) { gx = T.x; gz = T.z; gy = T.y; sp = d > .9 + r ? 7 : 0; if (d < 1.25 + r && this.bite <= 0 && now > this.react) { this.bite = PAL.every; m.ev('bite', this, T); const at = { dx: (T.x - this.x) / (d || 1), dz: (T.z - this.z) / (d || 1), x: T.x, y: T.y + .9, z: T.z }; if (T.bk) m.hitDog(T, o, PAL.dead, true); else m.damage(T, o, T.hero || T.kind || T.g?.shield ? PAL.big : PAL.bite, 'dog', at); } } }
    this.speed += (sp - this.speed) * Math.min(1, dt * 8);
    if (gx !== undefined) { const dx = gx - this.x, dz = gz - this.z, d = Math.hypot(dx, dz) || 1, w = Math.atan2(-dx, -dz); this.yaw = wrap(this.yaw + clamp(wrap(w - this.yaw), -dt * 9, dt * 9)); const q = Math.min(d, this.speed * dt); this.x += dx / d * q; this.z += dz / d * q; const f = m.world.floor(this.x, Math.max(this.y, gy), this.z, .15, .3); this.y += (Math.max(f, gy > this.y + .6 ? gy : f) - this.y) * Math.min(1, dt * 12); } else { this.speed *= 1 - Math.min(1, dt * 6); if (!T && up(o) && this.speed < .5) this.yaw = wrap(this.yaw + clamp(wrap(o.yaw - this.yaw), -dt * 3, dt * 3)); }
    this.phase += this.speed * dt; return true;
  }
}
// everybody who has one gets him back once it is time
export function pals(m) { if (m.o.guest || m.mode.id === 'boogey') return; for (const s of m.soldiers) if (handler(s) && up(s) && !s.ride && m.time >= (s.palT || 0) && !m.dogs.some(d => d.pal && d.owner === s)) { const d = new Pal(m, s); d.heel(); m.dogs.push(d); } }
