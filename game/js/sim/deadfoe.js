// The dead of the Zombies mode, the porter who locks doors, and the thing on the freight floor.
import { clamp, dist2, wrap } from './util.js'; import { SIGHT, STEP } from './world.js'; import { Beast, KIND, KINDS, STATES } from './horde.js'; import { ROUND, rush, KEYS, GOLG, PAY } from './deaddata.js'; import { cloaked } from './heroes.js';
Object.assign(KIND, {
  keys: { name: 'Mister Keys', boss: 4, hp: KEYS.hp, dmg: KEYS.dmg, every: KEYS.every, wind: KEYS.wind, reach: KEYS.reach, see: 99, pay: 500, h: 2.3, r: .38, sp: KEYS.walk, spots: [['head', .06, 2.12, .2], ['chest', .02, 1.68, .36], ['chest', 0, 1.24, .32], ['legs', 0, .76, .32], ['legs', 0, .3, .28]] },
  golg1: { name: 'Golgotcha', boss: 4, hp: GOLG.coat, dmg: GOLG.dmg, every: 1.9, wind: .85, reach: 2.6, see: 99, pay: 1000, h: 2.3, r: .42, sp: 2.5, spots: [['head', .1, 2.05, .24], ['chest', .04, 1.62, .42], ['chest', 0, 1.12, .4], ['legs', 0, .64, .36], ['legs', 0, .26, .32]] },
  golg2: { name: 'Golgotcha', boss: 4, hp: GOLG.open, dmg: GOLG.bite, every: 1.5, wind: .5, reach: 2.5, see: 99, pay: 1500, h: 1.5, r: .6, sp: 4.1, spots: [['head', .85, 1.05, .3], ['heart', .25, 1.0, .42], ['chest', -.35, .9, .46], ['legs', -.1, .4, .5]] },
}); for (const k of ['keys', 'golg1', 'golg2']) if (!KINDS.includes(k)) KINDS.push(k); for (const s of ['tear', 'climb', 'dig', 'kneel', 'rise', 'lock']) if (!STATES.includes(s)) STATES.push(s);
const nodeOf = (m, o) => { const Z = m.dead, q = Z.at.get(o); if (q && m.time - q[1] < .5) return q[0]; const n = m.nav.nodeAt(o.x, o.y, o.z); Z.at.set(o, [n, m.time]); return n; };
// One flow per living player: from everywhere in the building, which way is it to them? Twenty of the dead read it instead of each looking for their own way
let back = null;
function flow(m, s) {
  const Z = m.dead, N = m.nav, n0 = nodeOf(m, s); let F = Z.flow.get(s); if (F && (F.n0 === n0 && F.ep === Z.ep || m.time - F.t < (F.ep === Z.ep ? .45 : .1) || Z.flowT === m.tickD)) return F; if (n0 < 0) return F; Z.flowT = m.tickD;
  if (back?.N !== N) { const c = new Int32Array(N.n + 1); for (let e = 0; e < N.lo[N.n]; e++) if (N.ty[e] < 4) c[N.to[e] + 1]++; for (let i = 0; i < N.n; i++) c[i + 1] += c[i]; const at = c.slice(), fr = new Int32Array(c[N.n]), ed = new Int32Array(c[N.n]); for (let n = 0; n < N.n; n++) for (let e = N.lo[n]; e < N.lo[n + 1]; e++) if (N.ty[e] < 4) { const k = at[N.to[e]]++; fr[k] = n; ed[k] = e; } back = { N, c, fr, ed, q: Array.from({ length: 64 }, () => []) }; }
  if (!F) { F = { d: new Float32Array(N.n), nx: new Int32Array(N.n) }; Z.flow.set(s, F); } F.t = m.time; F.n0 = n0; F.ep = Z.ep; F.x = s.x; F.y = s.y; F.z = s.z; const { c, fr, ed, q } = back, { d, nx } = F, { shut, shutE: sh2, co, clr } = N; d.fill(1e9); d[n0] = 0; nx[n0] = -1; q[0].push(n0); let left = 1;
  for (let k = 0; left > 0; k++) { const Q = q[k & 63]; for (let i = 0; i < Q.length; i++) { const n = Q[i]; left--; const g = d[n]; if ((g * 4 | 0) < k) continue; for (let a = c[n]; a < c[n + 1]; a++) { const f = fr[a], e = ed[a]; if (shut && (shut[f] || sh2[e])) continue; const v = g + Math.min(9, co[e] * (clr[f] === 0 ? 1.6 : 1)); if (v < d[f] - 1e-3) { d[f] = v; nx[f] = n; q[(v * 4 | 0) & 63].push(f); left++; } } } Q.length = 0; } return F;
}
// the closest one it can get to, by foot. Everybody here always knows where you are
function prey(b, L) { const m = b.m, n = m.nav, me = n.nodeAt(b.x, b.y, b.z); let r = null, rd = 1e8; for (const s of L) { const F = s.bk ? null : flow(m, s), d = (F ? F.d[me] : n.joined(me, nodeOf(m, s)) ? dist2(s.x, s.z, b.x, b.z) : 1e9) - (s === b.target ? 3 : 0); if (d < rd) { rd = d; r = s; } } return r; }
function follow(b, x, y, z) { const m = b.m, n = m.nav; if (n.straight(b.x, b.y, b.z, x, y, z)) { b.path = null; b.to = { x, y, z }; return true; } const T = b.target, F = T && !T.bk && x === T.x && z === T.z ? m.dead.flow.get(T) : null; if (!F) { const k = n.shy; n.shy = 90; const p = n.path(n.nodeAt(b.x, b.y, b.z), n.nodeAt(x, y, z), null, 0, 0, 26000); n.shy = k; b.to = null; b.path = p; b.pi = 1; return !!p; } let c = n.nodeAt(b.x, b.y, b.z); if (F.d[c] > 1e8) return false; const P = [c]; for (let i = 0; i < 26 && (c = F.nx[c]) >= 0; i++) P.push(c); b.to = null; b.path = P; b.pi = 1; return P.length > 1; }
export const live = m => m.soldiers.filter(s => s.alive && !s.down && !(s.cloak > .5));

export class Ghoul extends Beast {
  constructor(m, k, g) {
    super(m, k, { x: g.x, y: g.y, z: g.z, yaw: g.yaw }); const Z = m.dead, n = Z.round, q = this.seed % 100 / 100; this.hp = k === 'hound' ? Math.round(60 + ROUND.hp(n) * .35) : ROUND.hp(n); this.dmg = k === 'hound' ? 26 : ROUND.dmg(n); if (k === 'dead') this.sp = ROUND.pace(rush(Z), Z.bell ? q * .9 : q); this.g = g; this.lost = 0; this.lag = 0; const wn = g.kind === 'win';
    this.st = wn ? 'tear' : 'dig'; this.sT = 0; if (wn) { this.x = g.x - g.fx * .85; this.z = g.z - g.fz * .85; this.rip = m.rng.range(.8, 1.8); } else this.y = g.y - 1.75; if (k === 'hound') { this.y = g.y; this.st = ''; }
  }
  way(x, y, z) { return follow(this, x, y, z); }
  get inn() { return this.st !== 'tear' && this.st !== 'climb' && this.st !== 'dig'; }
  look() { const F = this.m.dead.keys, L = live(this.m); if (F?.friend && !F.down && dist2(F.x, F.z, this.x, this.z) < 7) L.push(F); const b = prey(this, L.filter(s => !cloaked(s) || dist2(s.x, s.z, this.x, this.z) < 2)); this.lost = b ? 0 : this.lost + .6; return b; }
  hurt(d, part, from) { if (this.m.dead.one > this.m.time) d = 1e5; if (this.bk === 'dead' && from) d *= .82; return super.hurt(d, part, from); }
  claw(T) { if (T.bk) { T.take(this.dmg); this.m.ev('bitten', this, T); return; } return super.claw(T, this.dmg, 'dead'); }
  step(dt) {
    if (this.hp <= 0 || this.gone) return false; const m = this.m, g = this.g, Z = m.dead; if (this.inn) { const x = this.x, z = this.z, r = super.step(dt); if (this.speed > .5 && Math.hypot(this.x - x, this.z - z) < this.speed * dt * .15) this.lag += dt; else this.lag = Math.max(0, this.lag - dt); if (this.st !== 'over' && (this.lost > 6 || this.lag > 7)) { this.gone = true; Z.left++; } return r; }
    this.t += dt; this.sT += dt; if ((this.moan -= dt) <= 0) { this.moan = m.rng.range(4, 9); m.ev('moan', this); } this.speed = 0;
    if (this.st === 'dig') { const k = Math.min(1, this.sT / 1.7); this.y = g.y - 1.75 * (1 - k * k * (3 - 2 * k)); if (k >= 1) { this.y = g.y; this.st = ''; this.think = 0; } return true; }
    if (this.st === 'tear') {
      this.yaw = g.yaw; const n = Z.planks[g.n]; if (n <= 0) { if (Z.busy[g.n] > m.time) return true; Z.busy[g.n] = m.time + 1.1; this.st = 'climb'; this.sT = 0; return true; } this.rip -= dt; if (this.rip <= 0) { this.rip = m.rng.range(1.1, 2.1) * (Z.round > 6 ? .75 : 1); Z.planks[g.n]--; this.pull = this.t; m.ev('plank', g, -1, Z.planks[g.n]); } if ((this.bite -= dt) <= 0) for (const s of m.soldiers) if (s.alive && !s.down && dist2(s.x, s.z, g.x + g.fx * .5, g.z + g.fz * .5) < .85 && Math.abs(s.y - g.y) < 1) { this.bite = 1.6; m.ev('claw', this); this.claw(s); break; }
      return true;
    }
    const k = Math.min(1, this.sT / 1.25), f = -.85 + 1.75 * k; this.x = g.x + g.fx * f; this.z = g.z + g.fz * f; this.y = g.y + .82 * Math.sin(Math.min(1, k * 1.15) * Math.PI) * (k > .87 ? 0 : 1); this.yaw = g.yaw; if (k >= 1) { this.y = g.y; this.st = ''; this.think = 0; } return true;
  }
}

// Mister Keys. He was the night porter, he still does his rounds, and he locks up behind you
export class Keys extends Beast {
  constructor(m, p) { super(m, 'keys', p); this.bk = 'keys'; const n = m.dead.crew; this.maxHp = this.hp = Math.round(KEYS.hp * (.7 + .3 * n) * (1 + Math.max(0, m.dead.round - 5) * .12)); this.sp = KEYS.walk; this.friend = false; this.pull = 0; this.lockT = m.time + 12; this.ring = 0; this.moan = 1e9; }
  way(x, y, z) { return follow(this, x, y, z); }
  get down() { return this.st === 'kneel'; } get idle() { return this.st === 'kneel' || this.friend; } get cloak() { return 0; } get eye() { return 2.1; }
  hurt(d, part, from) { if (this.friend || this.st === 'kneel' || this.st === 'rise') return 0; if (part === 'head') d *= 1.7; if (this.m.dead.one > this.m.time) d *= 2; this.hp -= d; if (this.hp <= 0) { this.hp = 1; this.kneel(from); } return d; }
  // only the dead can hurt him now
  take(d) { if (this.st === 'kneel' || this.st === 'rise') return; this.hp -= d; if (this.hp <= 0) { this.hp = 1; this.kneel(null); } }
  kneel(by) { const m = this.m; this.st = 'kneel'; this.sT = 0; this.path = this.to = this.target = null; this.speed = 0; m.ev('keys', this, 'down'); if (by && !this.friend) for (const s of m.soldiers) if (s.seat && s.alive) m.mode.earn(m, s, PAY.boss / 4); }
  cured() { this.friend = true; this.team = 0; this.st = 'rise'; this.sT = 0; this.hp = this.maxHp = 900; this.pull = this.m.time; this.sp = 2.5; }
  look() {
    const m = this.m; if (!this.friend) return prey(this, live(m)); const D = this.save(); if (D) { this.ear = { x: D.x, y: D.y, z: D.z }; return null; }
    let b = null, bd = 5.5; for (const d of m.dogs) { if (!d.bk || d === this || d.team === 0 || d.hp <= 0 || d.inn === false) continue; const e = dist2(d.x, d.z, this.x, this.z) - (d.K.boss ? 14 : 0); if (e < bd && Math.abs(d.y - this.y) < 1.5) { bd = e; b = d; } } if (b) return b;
    const G = m.dead.lead; if (G) { const L = live(m), near = L.some(s => dist2(s.x, s.z, this.x, this.z) < 11); this.ear = near ? { ...G } : null; if (!near) this.path = this.to = null; return null; }
    const L = live(m), h = L.find(s => s.human) || L[0]; this.ear = h && dist2(h.x, h.z, this.x, this.z) > 3.4 ? { x: h.x, y: h.y, z: h.z } : null; if (!this.ear) this.path = this.to = null; return null;
  }
  save() { const m = this.m; if (m.time < this.pull) return null; const me = m.nav.nodeAt(this.x, this.y, this.z); let b = null, bd = 26; for (const s of m.soldiers) if (s.alive && s.down) { const d = dist2(s.x, s.z, this.x, this.z); if (d < bd && m.nav.joined(me, nodeOf(m, s))) { bd = d; b = s; } } return b; }
  roam() { }
  claw(T) { const m = this.m; if (T.bk) { m.ev('bitten', this, T); m.hitBeast(T, null, T.K.boss ? 260 : 700 + ROUND.hp(m.dead.round) * .5, false, 'chest'); return; } return super.claw(T, KEYS.dmg, 'keys'); }
  step(dt) {
    if (this.gone) return false; const m = this.m, now = m.time, Z = m.dead;
    if (this.st === 'kneel') { this.t += dt; this.sT += dt; if (this.sT > (this.friend ? 14 : KEYS.down)) { this.st = 'rise'; this.sT = 0; this.hp = this.maxHp; m.ev('keys', this, 'up'); } return true; } if (this.st === 'rise') { this.t += dt; this.sT += dt; if (this.sT > 1.9) { this.st = ''; this.think = 0; } return true; }
    if (this.st === 'lock') { this.t += dt; this.sT += dt; this.speed = 0; if (this.sT > 1.6 && !this.did) { this.did = true; this.lock?.(); } if (this.sT > 2.6) { this.st = ''; this.think = 0; } return true; }
    const x = this.x, z = this.z, r = super.step(dt); this.ring += Math.hypot(this.x - x, this.z - z); if (this.ring > .78) { this.ring = 0; m.ev('keys', this, 'step'); }
    if (this.friend) { const D = this.save(); if (D && dist2(D.x, D.z, this.x, this.z) < 1.9 && Math.abs(D.y - this.y) < 1.4) { this.pull = now + KEYS.again; this.st = 'lock'; this.sT = .6; this.did = true; this.path = this.to = null; m.mode.lift(m, D, null); m.ev('keys', this, 'pull', D); } }
    else if (now > this.lockT && !this.st) { this.lockT = now + 1; const L = live(m); for (const d of Z.doors) if (d.open && !d.by && !d.shut && dist2(d.x, d.z, this.x, this.z) < 1.9 && Math.abs(d.y - this.y) < 1 && L.some(s => dist2(s.x, s.z, this.x, this.z) < 8)) { this.lockT = now + 45; this.st = 'lock'; this.sT = 0; this.did = false; this.yaw = Math.atan2(this.x - d.x, this.z - d.z); this.lock = () => m.mode.lockUp(m, d); break; } } return r;
  }
}

// Golgotcha. It borrows the voices of the people it caught. First it wears a coat, then it opens
export class Golg extends Beast {
  constructor(m, n, p) { super(m, 'golg' + n, p); this.n = n; const Z = m.dead; this.maxHp = this.hp = Math.round(this.K.hp * (.55 + Z.crew * GOLG.per) * (1 + Math.max(0, Z.round - 10) * .08) * (Z.done.moss ? .85 : 1)); this.st = n > 1 ? 'rise' : ''; this.cry = m.time + 1; this.hop = m.time + 3; this.moan = 1e9; this.told = 0; }
  way(x, y, z) { return follow(this, x, y, z); }
  look() { const F = this.m.dead.keys, L = live(this.m); if (F?.friend && !F.down && dist2(F.x, F.z, this.x, this.z) < 5) L.push(F); return prey(this, L); }
  hurt(d, part, from) { if (this.st === 'kneel' || this.st === 'rise') return 0; if (part === 'head') d *= 1.4; else if (part === 'heart') d *= 2; else if (part === 'legs') d *= .7; if (this.m.dead.one > this.m.time) d *= 1.5; d = Math.min(d, this.maxHp * .05); this.hp -= d; if (this.hp <= 0 && this.n === 1) { this.hp = 1; this.st = 'kneel'; this.sT = 0; this.path = this.to = null; this.speed = 0; this.m.ev('golg', this, 'change'); } return d; }
  claw(T, d = this.K.dmg) { if (T.bk) { T.take(d * 2); this.m.ev('bitten', this, T); return; } return super.claw(T, d, 'golg'); }
  roam() { }
  step(dt) {
    if (this.hp <= 0 || this.gone) return false; const m = this.m, now = m.time; if (this.st === 'kneel' || this.st === 'rise') { this.t += dt; this.sT += dt; if (this.st === 'kneel' && this.sT > 1.1) { m.mode.opens(m, this); return false; } if (this.st === 'rise' && this.sT > .7) { this.st = ''; this.think = 0; } return true; }
    if (now > this.cry) { this.cry = now + (this.n > 1 ? m.rng.range(2.5, 5) : m.rng.range(3.5, 8)); m.ev('golg', this, 'cry'); }
    const T = this.target; if (this.n > 1 && !this.st && T && now > this.hop) { const d = dist2(T.x, T.z, this.x, this.z); if (d > 3 && d < 8.5 && Math.abs(T.y - this.y) < 1 && m.world.clear(this.x, this.y + .9, this.z, T.x, T.y + .9, T.z, SIGHT)) { this.hop = now + m.rng.range(2.4, 4.4); const k = (d - .6) / d, x = this.x + (T.x - this.x) * k, z = this.z + (T.z - this.z) * k; if (m.world.free(x, this.y + .2, z, .5, 1.2)) { this.jump = { a: { x: this.x, y: this.y, z: this.z }, b: { x, y: m.world.floor(x, this.y + .5, z, .2, .3), z }, d: .5 + d * .035, h: 1.1, on: true }; this.st = 'leap'; this.sT = 0; this.yaw = Math.atan2(this.x - x, this.z - z); this.speed = 0; m.ev('golg', this, 'leap'); return true; } } }
    return super.step(dt);
  }
}
