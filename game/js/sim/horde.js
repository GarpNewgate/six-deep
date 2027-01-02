// The dead, and worse. They belong to nobody and go for everybody. They live in the same list as the war dogs, so everything that hits a dog hits them.
// Nobody ever sees one arrive: they come from round the corner, near people, and are gone again once everyone has moved on.
import { shrug } from './xeno.js'; import { clamp, dist2, wrap, lerp, smooth } from './util.js'; import { SIGHT, STEP } from './world.js'; import { arc } from './leap.js';
// spots: what a round can hit, as [part, ahead, up, radius]. low: the same once the legs are gone. pay: score
export const KIND = {
  dead: { name: 'Zombie', hp: 105, dmg: 30, every: 1.2, wind: .42, reach: 1.15, see: 24, pay: 20, h: 1.7, r: .28, spots: [['head', .1, 1.56, .17], ['chest', .04, 1.24, .28], ['chest', 0, .94, .24], ['legs', 0, .55, .2], ['legs', 0, .22, .19]], low: [['head', .72, .42, .18], ['chest', .42, .28, .27], ['chest', -.1, .2, .25]] },
  hound: { name: 'Infected hound', hp: 70, dmg: 24, every: 1.1, wind: .2, reach: 1.25, see: 30, pay: 40, h: .8, r: .25, sp: 7.4, spots: [['head', .5, .68, .17], ['chest', .1, .5, .32], ['chest', -.28, .48, .26]] },
  lurker: { name: 'Lurker', hp: 340, dmg: 36, every: .85, wind: .28, reach: 1.7, see: 34, pay: 120, h: 1.3, r: .34, sp: 5.4, spots: [['head', .62, .82, .2], ['chest', .22, .78, .34], ['chest', -.3, .66, .32], ['legs', .3, .3, .24], ['legs', -.3, .28, .24]] },
  hauler: { name: 'Hauler', hp: 1900, dmg: 90, every: 1.9, wind: .7, reach: 2.1, see: 38, pay: 400, h: 2.4, r: .52, sp: 1.9, spots: [['head', .3, 2.16, .2], ['tank', -.52, 1.72, .34], ['chest', .06, 1.74, .5], ['chest', 0, 1.24, .46], ['legs', 0, .72, .32], ['legs', 0, .3, .3]] },
};
export const KINDS = Object.keys(KIND), STATES = ['', 'hit', 'leap', 'roar', 'rush', 'stun', 'stag', 'zzz', 'wake', 'over'];
// a round against one of the round parts of a body
const ball = (ox, oy, oz, dx, dy, dz, x, y, z, r) => { const px = x - ox, py = y - oy, pz = z - oz, t = px * dx + py * dy + pz * dz; if (t < 0) return -1; const q = px * px + py * py + pz * pz - t * t; return q > r * r ? -1 : Math.max(0, t - Math.sqrt(r * r - q)); };
export class Beast {
  constructor(m, k, p) {
    const K = KIND[k], r = m.rng; this.m = m; this.bk = k; this.team = -1; this.owner = null; this.x = p.x; this.y = p.y; this.z = p.z; this.yaw = p.yaw || 0; this.hp = K.hp; this.t = 0; this.phase = 0; this.speed = 0; this.bite = 0; this.think = r.next() * .5; this.path = null; this.pi = 0; this.target = null; this.st = ''; this.sT = 0; this.legs = 0; this.low = false; this.seed = p.seed ?? r.int(0, 9999); this.ear = null; this.owe = 0; this.to = null; this.moan = r.range(1, 7); this.leapT = 0; this.part = 'chest';
    // most of them shuffle, some walk, a few run
    const q = this.seed % 100 / 100; this.sp = k !== 'dead' ? K.sp : q < .4 ? .95 + q : q < .76 ? 1.7 + (q - .4) * 2 : 4.4 + (q - .76) * 2;
  }
  get kind() { return this.bk; } get K() { return KIND[this.bk]; } get alive() { return this.hp > 0; } get eye() { return this.low ? .42 : this.K.h * .93; } get eyeY() { return this.y + this.eye; } get prone() { return this.low || this.bk === 'hound' ? 1 : 0; } get stance() { return 0; }
  get vx() { return -Math.sin(this.yaw) * this.speed; } get vz() { return -Math.cos(this.yaw) * this.speed; } get chest() { return this.low ? .3 : this.K.spots[1][2]; }
  // where a round meets it, or -1. What it met is kept in part
  ray(ox, oy, oz, dx, dy, dz, max) {
    const px = this.x - ox, pz = this.z - oz, k = px * dx + pz * dz + (this.y + 1 - oy) * dy; const W = this.K.boss === 3 ? 7 : 2.5; if (k < -W || k > max + W) return -1; const cx = ox + dx * k - this.x, cz = oz + dz * k - this.z; if (cx * cx + cz * cz > (W > 3 ? 60 : 6)) return -1;
    const s = -Math.sin(this.yaw), c = -Math.cos(this.yaw); let b = -1; for (const [part, f, u, r, w = 0] of this.low || this.st === 'zzz' && this.K.low ? this.K.low : this.K.spots) { const t = ball(ox, oy, oz, dx, dy, dz, this.x + s * f - c * w, this.y + u, this.z + c * f + s * w, r); if (t >= 0 && t < max && (b < 0 || t < b)) { b = t; this.part = part; } } return b;
  }
  // how far a blast is from the nearest part of it
  gap(x, y, z) { const s = -Math.sin(this.yaw), c = -Math.cos(this.yaw); let b = 99; for (const [, f, u, r, w = 0] of this.low ? this.K.low : this.K.spots) b = Math.min(b, Math.hypot(this.x + s * f - c * w - x, this.y + u - y, this.z + c * f + s * w - z) - r); return Math.max(0, b); }
  // out cold for t seconds
  nap(t) { this.st = 'zzz'; this.sT = 0; this.zd = t; this.zAt = 0; this.path = this.to = this.target = this.slide = null; this.speed = 0; }
  // d: damage before it is worked out where it went. Returns how much it took
  hurt(d, part, from) {
    if (part === 'head') d *= this.bk === 'dead' ? 3.2 : this.bk === 'hauler' ? 1.6 : 2; else if (part === 'tank') d *= 2; else if (part === 'legs') d *= .75; this.hp -= d; this.hurtBy = from; if (from && !this.target && from.alive) { this.ear = { x: from.x, y: from.y, z: from.z }; this.think = Math.min(this.think, .15); }
    if (this.st === 'zzz') { if (d > 8) this.sT = Math.max(this.sT, this.zd || 0); return d; }
    if (this.bk === 'dead') { if (part === 'legs' && !this.low && (this.legs += d) > 58 && this.hp > 0) { this.low = true; this.sp = .8; this.st = ''; } else if (d > 45 && this.st !== 'stag' && this.st !== 'over') { this.st = 'stag'; this.sT = 0; } } else if (this.bk === 'lurker' && d > 120 && this.st !== 'leap' && this.st !== 'over') { this.st = 'stag'; this.sT = 0; } return d;
  }
  // what is worth going for: whoever is in sight, or so close that it hears them breathe
  look() {
    const m = this.m, K = this.K; let b = null, bd = 1e9; for (const s of m.soldiers) { if (!s.alive || s.down || s.cloak > .5) continue; const dx = s.x - this.x, dz = s.z - this.z, d = Math.hypot(dx, dz) + Math.abs(s.y - this.y) * 1.5; if (d > K.see) continue; const v = d - (s === this.target ? 5 : 0) + (s === this.hurtBy ? -4 : 0); if (v > bd) continue; if (d > 4 && !m.world.clear(this.x, this.eyeY, this.z, s.x, s.y + s.eye * .8, s.z, SIGHT)) continue; bd = v; b = s; }
    return b;
  }
  way(x, y, z) { const m = this.m, n = m.nav; if (n.straight(this.x, this.y, this.z, x, y, z)) { this.path = null; this.to = { x, y, z }; return true; } const k = n.shy; n.shy = this.bk === 'lurker' ? 0 : 90; const p = n.path(n.nodeAt(this.x, this.y, this.z), n.nodeAt(x, y, z), null, 0, 0, 5000); n.shy = k; this.to = null; this.path = p; this.pi = 1; return !!p; }
  roam() { const m = this.m, n = m.nav, t = n.tacAt(this.x, this.y, this.z), A = n.adj[t]; if (!A?.length) return; let q = m.rng.pick(A); for (let i = 0; i < 3 && n.adj[q].length; i++) q = m.rng.pick(n.adj[q]); if (!m.joins(q) || n.hi[q] && this.bk !== 'lurker') return; this.way(n.tx[q], n.ty_[q], n.tz[q]); }
  step(dt) {
    const m = this.m; if (this.hp <= 0) return false; if (this.gone) return false; this.owe += dt; if (this.far && (m.tickN + this.seed) % 3) return true; dt = Math.min(.1, this.owe); this.owe = 0;
    const K = this.K, now = m.time, T0 = this.target; this.t += dt; this.think -= dt; this.bite -= dt; this.sT += dt; if ((this.moan -= dt) <= 0) { this.moan = m.rng.range(5, 13); m.ev('moan', this); }
    if (T0 && (!T0.alive || T0.down)) this.target = null; let gx, gy, gz, sp = 0; const T = this.target, d = T ? dist2(T.x, T.z, this.x, this.z) : 99, dy = T ? Math.abs(T.y - this.y) : 9;
    if (this.zAt && now > this.zAt && this.st !== 'leap' && this.st !== 'over' && this.st !== 'rush') { this.nap(this.K.h > 2 ? 6 : 15); m.ev('moan', this); }
    if (this.st === 'zzz' || this.st === 'wake') { this.speed = 0; const L = this.slide; if (L) { const x = this.x, z = this.z; this.x += L.x * dt; this.z += L.z * dt; m.world.push(this, .25, 1, .4); this.y = Math.max(this.y - 4 * dt, m.world.floor(this.x, this.y + .3, this.z, .15, .3)); if ((L.t -= dt) <= 0) { this.slide = null; m.ev('bslam', this, 0); } } if (this.st === 'zzz' ? this.sT >= (this.zd || 1) : this.sT > .8) { this.st = this.st === 'zzz' ? 'wake' : ''; this.sT = 0; this.think = 0; this.dz = 0; } return true; }
    if (this.st === 'over') { const q = this.jump, k = Math.min(1, this.sT / q.d); if (this.bk !== 'dead') { this.x = q.a.x + (q.b.x - q.a.x) * k; this.z = q.a.z + (q.b.z - q.a.z) * k; const h = q.top + .06 - (q.a.y + q.b.y) / 2; this.y = q.a.y + (q.b.y - q.a.y) * k + h * Math.pow(4 * k * (1 - k), .7); if (k >= 1) { this.y = q.b.y; this.st = ''; this.speed = this.sp * .7; } return true; } const e = k < .3 ? .22 * smooth(k / .3) : k < .7 ? .22 + .56 * (k - .3) / .4 : .78 + .22 * smooth((k - .7) / .3); this.x = q.a.x + (q.b.x - q.a.x) * e; this.z = q.a.z + (q.b.z - q.a.z) * e; const up = smooth(clamp((k - .05) / .3, 0, 1)), dn = smooth(clamp((k - .66) / .3, 0, 1)); this.y = lerp(lerp(q.a.y, q.top, up), q.b.y, dn); if (k >= 1) { this.y = q.b.y; this.st = ''; this.speed = .6; } return true; }
    if (this.st === 'leap') { const q = this.jump, k = Math.min(1, this.sT / q.d); this.x = q.a.x + (q.b.x - q.a.x) * k; this.z = q.a.z + (q.b.z - q.a.z) * k; this.y = q.a.y + (q.b.y - q.a.y) * k + q.h * 4 * k * (1 - k); if (k < 1) return true; this.y = q.b.y; this.st = ''; this.path = this.to = null; this.think = .1; if (q.on) { m.ev('bslam', this, 0); if (d < 1.7 && dy < 1.3) { this.claw(T, 44); this.bite = .7; } } return true; }
    if (this.st === 'rush') return this.rush(dt);
    if (this.st) { const L = { hit: this.K.wind + .4, roar: 1.05, stun: 2, stag: .4 }[this.st]; if (this.st === 'hit' && !this.did && this.sT >= K.wind) { this.did = true; if (T && d < K.reach + .35 && dy < 1.3 && this.near(T)) { if (this.bk === 'hauler') this.sweep(); else this.claw(T, K.dmg); } } if (T && this.st !== 'stun') this.turn(Math.atan2(this.x - T.x, this.z - T.z), dt * (this.bk === 'hauler' ? 2.4 : 5)); this.speed *= Math.exp(-7 * dt); if (this.sT >= L) { const was = this.st; this.st = ''; if (was === 'roar') { this.st = 'rush'; this.sT = 0; this.did = new Set(); } } if (this.st || this.speed < .1) return true; }
    if (this.think <= 0) {
      this.think = m.rng.range(.45, .8) * (this.far ? 1.8 : 1); const b = this.target = this.look(); if (b && b !== T0 && this.bk !== 'dead') m.ev('snarl', this);
      if (b) this.way(b.x, b.y, b.z); else if (this.ear) { const e = this.ear; if (dist2(e.x, e.z, this.x, this.z) < 3 || !this.way(e.x, e.y, e.z)) this.ear = null; } else if (!this.to && !(this.path && this.pi < this.path.length) && m.rng.chance(.5)) this.roam();
      if (b && this.bk === 'lurker' && now > this.leapT && this.spring(b)) return true; if (b && this.bk === 'hauler' && now > this.leapT && d > 5 && d < 20 && dy < 1 && m.nav.straight(this.x, this.y, this.z, b.x, b.y, b.z)) { this.leapT = now + m.rng.range(7, 12); this.st = 'roar'; this.sT = 0; m.ev('roar', this); return true; }
    }
    if (T && d < 2.6 && dy < 1.3 && this.near(T)) { gx = T.x; gy = T.y; gz = T.z; sp = d > K.reach * .75 ? this.sp : 0; if (d < K.reach && this.bite <= 0 && Math.abs(wrap(Math.atan2(this.x - T.x, this.z - T.z) - this.yaw)) < .7) { this.bite = K.every; this.st = 'hit'; this.sT = 0; this.did = false; m.ev('claw', this); return true; } }
    else if (this.to) { ({ x: gx, y: gy, z: gz } = this.to); sp = this.sp; if (dist2(gx, gz, this.x, this.z) < .4) { this.to = null; sp = 0; } }
    else if (this.path && this.pi < this.path.length) { const n = this.path[this.pi], N = m.nav; gx = N.x[n]; gy = N.y[n]; gz = N.z[n]; sp = this.sp; if (dist2(gx, gz, this.x, this.z) < .4) this.pi++; }
    if (!T && !this.ear) sp = Math.min(sp, this.bk === 'dead' ? 1.1 : 2.4); this.speed += (sp - this.speed) * Math.min(1, dt * (this.bk === 'dead' ? 3 : 6)); if (gx !== undefined) this.go(gx, gy, gz, dt); this.apart(dt); this.phase += this.speed * dt; return true;
  }
  near() { return true; }
  turn(w, k) { this.yaw = wrap(this.yaw + clamp(wrap(w - this.yaw), -k, k)); }
  // Something between the knee and the chest is in the way: over it, not through it. The dead drag themselves across on their belly, the quick ones hop
  over(ux, uz, far) {
    const w = this.m.world, y = this.y, in9 = (x, z) => { let h = 0; for (const b of w.gather(x, z, .05)) { if (!(b.flags & 1) || b.sloped || b.y0 > y + .9 || b.top < y + .42) continue; const px = x - b.x, pz = z - b.z; if (Math.abs(px * b.c - pz * b.s) < b.hx + .02 && Math.abs(px * b.s + pz * b.c) < b.hz + .02) h = Math.max(h, b.top); } return h; };
    const R = this.K.r * .8 + (this.bk === 'dead' ? .12 : .5); let top = in9(this.x + ux * R, this.z + uz * R); if (!top || top > y + 1.55 || far < R) return false;
    for (let s = R + .25; s < R + 2.6; s += .15) { const x = this.x + ux * s, z = this.z + uz * s, h = in9(x, z); if (h) { if (h > y + 1.55) return false; top = Math.max(top, h); continue; } const X = x + ux * R * .8, Z = z + uz * R * .8; if (in9(X, Z)) continue; const f = w.floor(X, top + .1, Z, .1, .3); if (f < y - 1.6 || f > top - .25 || !w.free(X, f + .45, Z, .15, .8)) return false; const q = this.bk === 'dead' ? 1.15 : this.bk === 'hauler' ? .85 : .5; this.jump = { a: { x: this.x, y, z: this.z }, b: { x: X, y: f, z: Z }, top: top + .02, d: q + s * .08, on: false }; this.st = 'over'; this.sT = 0; this.speed = 0; this.yaw = Math.atan2(-ux, -uz); return true; }
    return false;
  }
  go(gx, gy, gz, dt) {
    { const X = gx - this.x, Z = gz - this.z, D = Math.hypot(X, Z); if (!this.K.boss && D > .3 && this.speed > .2 && this.over(X / D, Z / D, this.target ? D : D + 2)) return; }
    const m = this.m, dx = gx - this.x, dz = gz - this.z, d = Math.hypot(dx, dz) || 1; if (d > .05) this.turn(Math.atan2(-dx, -dz), dt * (this.bk === 'dead' ? 3.2 : this.bk === 'hauler' ? 2.2 : 8)); const v = Math.min(d, this.speed * dt); this.x += dx / d * v; this.z += dz / d * v;
    const f = m.world.floor(this.x, Math.max(this.y, gy), this.z, .15, .3), up = gy > this.y + .6 ? gy : f; this.y += (Math.max(f, up) - this.y) * Math.min(1, dt * (up > this.y + .6 ? 3.5 : 12));
  }
  // nobody stands inside anybody else, or in a wall because of it
  apart(dt) { const L = this.m.dogs, K = this.K; let x = 0, z = 0; for (const o of L) { if (o === this || !o.bk || Math.abs(o.y - this.y) > 1.4) continue; const dx = this.x - o.x, dz = this.z - o.z, R = K.r + o.K.r + .1, q = dx * dx + dz * dz; if (q >= R * R) continue; const d = Math.sqrt(q) || .01, k = (R - d) / d * (o.K.r > K.r ? 1 : .5); x += dx * k; z += dz * k; } if (!x && !z) return; const k = Math.min(1, dt * 6); this.x += x * k; this.z += z * k; this.m.world.push(this, K.r * .8, K.h, STEP); }
  claw(T, d, kind = this.bk) { const m = this.m; if (T.hero === 'xeno' && shrug(m, T, this)) return true; const l = dist2(T.x, T.z, this.x, this.z) || 1; m.ev('bitten', this, T); m.damage(T, null, d, kind, { dx: (T.x - this.x) / l, dz: (T.z - this.z) / l, x: T.x, y: T.y + T.eye * .75, z: T.z }); T.hitFromX = this.x; T.hitFromZ = this.z; T.hitDirT = m.time; if (T.bot) T.bot.alert = T.bot.alert || { x: this.x, y: this.y, z: this.z, t: m.time, w: 1, d: 2, kind: 'step' }; }
  // both arms, at everybody in front
  sweep() { const m = this.m, s = -Math.sin(this.yaw), c = -Math.cos(this.yaw); m.ev('bslam', this, 1); for (const o of m.soldiers) { if (!o.alive || Math.abs(o.y - this.y) > 1.6) continue; const x = o.x - this.x, z = o.z - this.z, d = Math.hypot(x, z) || .1; if (d < this.K.reach + .5 && (x * s + z * c) / d > .15) this.claw(o, this.K.dmg); } }
  // head down, straight on, until something stops it. What stops it hurts
  rush(dt) {
    const m = this.m, w = m.world; this.speed += (7.2 - this.speed) * Math.min(1, dt * 5); if (this.target && this.sT < .5) this.turn(Math.atan2(this.x - this.target.x, this.z - this.target.z), dt * 1.6); const s = -Math.sin(this.yaw), c = -Math.cos(this.yaw), x0 = this.x, z0 = this.z, v = this.speed * dt; this.x += s * v; this.z += c * v; const hit = w.push(this, .5, 2.1, STEP), f = w.floor(this.x, this.y, this.z, .2, .4), drop = this.y - f > 1.2; if (drop) { this.x = x0; this.z = z0; } else this.y += (f - this.y) * Math.min(1, dt * 12); this.phase += this.speed * dt; const got = (this.x - x0) * s + (this.z - z0) * c;
    for (const o of m.soldiers) if (o.alive && !this.did.has(o) && Math.abs(o.y - this.y) < 1.6 && dist2(o.x, o.z, this.x + s * .4, this.z + c * .4) < 1.25) { this.did.add(o); this.claw(o, 105); }
    if (hit && got < v * .4 && this.speed > 3) { m.ev('bslam', this, 1); this.st = 'stun'; this.sT = 0; this.speed = 0; } else if (this.sT > 2.4 || drop) { this.st = ''; this.think = 0; } this.path = this.to = null; return true;
  }
  // onto somebody from where it is, or away from them to somewhere high to come again
  spring(b) {
    const m = this.m, n = m.nav, w = m.world, d = dist2(b.x, b.z, this.x, this.z), away = this.hits > 1 || this.hp < 120 && m.rng.chance(.5), at = (q, on) => { const e = dist2(q.x, q.z, this.x, this.z), h = Math.max(1.1, (q.y - this.y) * .5 + 1.1); if (!arc(w, this, q, h)) return false; this.jump = { a: { x: this.x, y: this.y, z: this.z }, b: q, d: .3 + e * .045 + Math.max(0, q.y - this.y) * .03, h, on }; this.st = 'leap'; this.sT = 0; this.yaw = Math.atan2(this.x - q.x, this.z - q.z); this.speed = 0; m.ev('leap', this); return true; };
    if (!away) { if (d < 3.2 || d > 13 || !m.world.clear(this.x, this.eyeY, this.z, b.x, b.y + 1, b.z, SIGHT)) return false; const k = (d - .9) / d, x = this.x + (b.x + b.vx * .35 - this.x) * k, z = this.z + (b.z + b.vz * .35 - this.z) * k, y = w.floor(x, b.y + .3, z, .2, .3); if (Math.abs(y - b.y) > 1.2 || !w.free(x, y + .1, z, .3, 1.1) || !at({ x, y, z }, true)) return false; this.hits = (this.hits || 0) + 1; this.leapT = m.time + m.rng.range(2.6, 4.6); return true; }
    for (let i = 0; i < 24; i++) { const t = m.rng.int(0, n.m - 1), x = n.tx[t], y = n.ty_[t], z = n.tz[t], e = dist2(x, z, this.x, this.z); if (e < 5 || e > 14 || y - this.y > 6 || !m.joins(t) || dist2(x, z, b.x, b.z) < 7) continue; if (at({ x, y: w.floor(x, y + .3, z), z }, false)) { this.hits = 0; this.leapT = m.time + m.rng.range(1.2, 2.4); return true; } } this.hits = 0; return false;
  }
}
