// War dog: heels to its owner, growls when someone is close, then goes for the throat.
import { dist2, wrap, clamp } from './util.js';
import { SIGHT, STEP } from './world.js';
export class Dog {
  constructor(m, o, at) { this.m = m; this.owner = o; this.team = o.team; this.x = o.x + Math.cos(o.yaw) * .9; this.z = o.z - Math.sin(o.yaw) * .9; this.y = m.world.floor(this.x, o.y + .4, this.z); this.yaw = o.yaw; this.hp = 130; this.t = 0; this.path = null; this.pi = 0; this.think = 0; this.speed = 0; this.target = null; this.bite = 0; this.phase = 0; this.growl = 0; if (at) { this.hunt = true; this.hp = 90; this.x = at.x + m.rng.range(-.5, .5); this.z = at.z + m.rng.range(-.5, .5); this.y = m.world.floor(this.x, (at.y || 0) + .5, this.z); this.think = m.rng.next(); } else if (!m.world.free(this.x, this.y, this.z, .25, .8)) { this.x = o.x; this.z = o.z; this.y = o.y; } }
  // aim help treats it like a very small soldier
  get alive() { return this.hp > 0; } get eye() { return .5; } get eyeY() { return this.y + .5; } get prone() { return 1; }
  step(dt) {
    const m = this.m, o = this.owner; this.t += dt; if (this.hp <= 0) { if (this.bomb) { const c = m.mkItem(o, 'c4', this.x, this.y + .2, this.z, 0, 0, 0, .7); c.stuck = c.live = true; m.items.push(c); m.ev('trip', c); } return false; } if (!this.keep && this.t > (this.hunt ? 45 : 90)) { m.ev('dogdown', this); return false; } this.think -= dt; this.bite -= dt; this.growl -= dt; if (!o.alive && !this.target && !this.hunt) { this.lost = (this.lost || 0) + dt; } 
    let gx, gz, gy, sp;
    if (this.think <= 0) {
      this.think = this.hunt ? .55 : .35; let b = null, bd = 15; for (const s of m.soldiers) if (s.alive && !s.down && s.team !== this.team && !s.perks.has('cold')) { const d = dist2(s.x, s.z, this.x, this.z) + Math.abs(s.y - this.y) * 2; if (d < bd && (d < 5 || m.world.clear(this.x, this.y + .7, this.z, s.x, s.y + 1, s.z, SIGHT))) { bd = d; b = s; } else if (d < 16 && this.growl <= 0) { this.growl = 3; m.ev('growl', this); } }
      if (b && b !== this.target) { m.ev('bark', this); this.react = m.time + .5; } this.target = b; let g = b || (o.alive ? o : null); if (this.hunt && !b) { let q = 1e9; g = null; for (const s of m.soldiers) if (s.alive && !s.down && s.team !== this.team) { const d = dist2(s.x, s.z, this.x, this.z) + (s.perks.has('cold') ? 25 : 0); if (d < q) { q = d; g = s; } } } if (g && (b || this.hunt || dist2(g.x, g.z, this.x, this.z) > 2.4)) { this.path = m.nav.path(m.nav.nodeAt(this.x, this.y, this.z), m.nav.nodeAt(g.x, g.y, g.z), null, 0, 0, 6000); this.pi = 1; } else this.path = null;
    }
    sp = 0; if (this.path && this.pi < this.path.length && !(this.target && m.time < this.react)) { const n = this.path[this.pi]; gx = m.nav.x[n]; gz = m.nav.z[n]; gy = m.nav.y[n]; if (dist2(gx, gz, this.x, this.z) < .45) this.pi++; sp = this.target ? 8.4 : this.hunt ? 7.6 : clamp(dist2(o.x, o.z, this.x, this.z) * 1.5, 3, 8); }
    if (this.target && this.target.alive) { const T = this.target, d = dist2(T.x, T.z, this.x, this.z); if (d < 2.2 && Math.abs(T.y - this.y) < 1.2) { gx = T.x; gz = T.z; gy = T.y; sp = 7; if (d < 1.2 && this.bite <= 0 && m.time > this.react) { this.bite = 1.1; m.ev('bite', this, T); if (this.keep) { o.x = this.x; o.z = this.z; } m.damage(T, o, this.keep ? 30 : this.hunt ? 65 : 130, 'dog', { dx: T.x - this.x, dz: T.z - this.z, x: T.x, y: T.y + 1, z: T.z }); this.target = null; sp = 0; } } }
    this.speed += (sp - this.speed) * Math.min(1, dt * 8);
    if (gx !== undefined) { const dx = gx - this.x, dz = gz - this.z, d = Math.hypot(dx, dz) || 1, w = Math.atan2(-dx, -dz); this.yaw = wrap(this.yaw + clamp(wrap(w - this.yaw), -dt * 9, dt * 9)); this.x += dx / d * Math.min(d, this.speed * dt); this.z += dz / d * Math.min(d, this.speed * dt); const f = m.world.floor(this.x, Math.max(this.y, gy), this.z, .15, .3); this.y += (Math.max(f, gy > this.y + .6 ? gy : f) - this.y) * Math.min(1, dt * 12); }
    else this.speed *= 1 - Math.min(1, dt * 6); this.phase += this.speed * dt; return (this.lost || 0) < 6;
  }
}
