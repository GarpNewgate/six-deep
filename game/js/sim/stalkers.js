// The two who walk Possum City besides the one in the square. Mister Keys does his rounds in the police station and locks people in with him. Golgotcha keeps to the tunnels, out of sight, and calls for help in voices that are not its own.
import { clamp, dist2 } from './util.js'; import { SIGHT, SOLID } from './world.js'; import { Beast, KIND } from './horde.js'; import './deadfoe.js'; import { KEYS } from './deaddata.js'; import { size9, reward } from './invidia.js';
// how much they take in the war, in the largest one
Object.assign(KIND.keys, { war: 6000 }); Object.assign(KIND.golg1, { war: 6000 }); Object.assign(KIND.golg2, { war: 8000, tix: 12 });
export const LOCK = { turn: 1.1, every: 30, give: 16, keep: 90, mend: 20 }, BACK = 170;
const flat = (d, s) => d.axis === 'x' ? [s.x - d.x, s.z - d.z] : [s.z - d.z, s.x - d.x]; // along the door, and through it

// ---------- the doors. 0 open, 1 locked, 2 off its hinges. Everybody online keeps these
// use: false where nobody has keys. The map may still hold what the last match left shut
export function doorset(m, use = true) { const D = m.map.doors; if (!D) return; for (const b of m.world.boxes) if (b.tag?.startsWith?.('door:')) b.flags = 0; if (use) m.locks = D.map(d => ({ ...d, st: 0, t: 0, hits: 0, box: m.world.boxes.filter(b => b.tag === 'door:' + d.id) }));}
export function turn(d, st) { d.st = st; d.hits = 0; for (const b of d.box) b.flags = st === 1 ? d.kind === 'bars' ? SOLID : 7 : 0; }
const at = (d, s, n, w = .8) => { if (Math.abs(s.y - d.y) > 1.3) return false; const [a, b] = flat(d, s); return Math.abs(a) < w && Math.abs(b) < n; };
export function burst(m, d, by) { if (d.st !== 1) return; turn(d, 2); d.t = m.time; m.ev('door', d, by || null, 'burst'); }
// run into one and it gives. Somebody who is not run by a person needs a moment to think of that
export function slam(m, dt) {
  for (const d of m.locks) {
    if (d.st !== 1) continue; if (m.time - d.t > LOCK.keep) { turn(d, 0); m.ev('door', d, null, 'open'); continue; }
    for (const s of m.soldiers) { if (!s.alive || s.down || !at(d, s, 1.3, .95)) continue; const [, n] = flat(d, s), f = -(d.axis === 'x' ? -Math.cos(s.yaw) : -Math.sin(s.yaw)) * Math.sign(n); if (s.sprinting && f > .35 && Math.abs(n) < 1.15) { burst(m, d, s); break; } if (s.bot && s.bot.path && Math.abs(n) < .8 && (s.shove = (s.shove || 0) + dt) > .45 + (s.id % 5) * .14) { s.shove = 0; burst(m, d, s); break; } }
    if (d.st !== 1) continue;
    // the dead have no keys. They beat on it until it breaks
    let any = false; for (const b of m.dogs) { if (!b.bk || b.K.boss || !at(d, b, .5, .95)) continue; const [, n] = flat(d, b), q = (n < 0 ? -1 : 1) * .5; if (d.axis === 'x') b.z = d.z + q; else b.x = d.x + q; any = true; d.hits += dt * (b.bk === 'hauler' ? 6 : 1); } if (any && (d.bang = (d.bang || 0) - dt) < 0) { d.bang = 1.1; m.ev('door', d, null, 'bang'); } if (d.hits > 9) burst(m, d, null);
  }
}
export function blast(m, x, y, z, r) { for (const d of m.locks) if (d.st === 1 && Math.hypot(d.x - x, d.y + 1 - y, d.z - z) < r * .6) burst(m, d, null); }

class Stalker extends Beast {
  constructor(m, k, p) { super(m, k, p); this.maxHp = this.hp = size9(m, this.K); this.by = new Map(); this.moan = 1e9; this.hitT = -99; this.war = true; }
  get down() { return this.st === 'kneel' || this.st === 'rise'; } get idle() { return this.down; }
  // who is in its part of the city
  folk() { return this.m.soldiers.filter(s => s.alive && !s.down && !(s.cloak > .5) && this.inn(s.x, s.y, s.z)); }
  clear(T) { return this.m.world.clear(this.x, this.y + 1.15, this.z, T.x, T.y + Math.min(1.15, T.eye), T.z, SOLID); }
  way(x, y, z) { const n = this.m.nav; if (Math.abs(y - this.y) < 1.2 && n.straight(this.x, this.y, this.z, x, y, z)) { this.path = null; this.to = { x, y, z }; return true; } const k = n.shy; n.shy = 90; const p = n.path(n.nodeAt(this.x, this.y, this.z), n.nodeAt(x, y, z), null, 0, 0, 26000); n.shy = k; this.to = null; this.path = null; if (!p || p.some(q => !this.inn(n.x[q], n.y[q], n.z[q]))) return false; this.path = p; this.pi = 1; return true; }
  note(from, d) { this.hitT = this.m.time; if (from) { this.hurtBy = from; this.by.set(from, (this.by.get(from) || 0) + d); } }
  roam() { }
  spots() { const m = this.m, n = m.nav, L = []; for (let t = 0; t < n.m; t++) if (this.inn(n.tx[t], n.ty_[t], n.tz[t]) && n.adj[t].length && m.joins(t) && n.clr[n.t[t]] > 0) L.push(t); return L; }
  // nobody is near through a wall, however few steps away
  near(T) { return this.clear(T); }
}

// ---------- Mister Keys ----------
export class Porter extends Stalker {
  constructor(m, p) { super(m, 'keys', p); this.A = m.map.station; this.ring = 0; this.lockT = m.time + 8; this.job = null; this.tacs = null; }
  get eye() { return 2.1; }
  inn(x, y, z) { const A = this.A; return x > A.x0 && x < A.x1 && z > A.z0 && z < A.z1 && y > A.y0 && y < A.y1; }
  hurt(d, part, from) {
    if (this.down) return 0; if (part === 'head') d *= 1.7; else if (part === 'legs') d *= .75; if (this.st === 'lock' && !this.did) this.sT = Math.min(this.sT, .25); this.hp -= d; this.note(from, d); if (this.hp > 0) return d; this.hp = 1; this.st = 'kneel'; this.sT = 0; this.path = this.to = this.target = this.job = null; this.speed = 0; const m = this.m, all = [...this.by.values()].reduce((a, v) => a + v, 0) || 1; for (const [s, v] of this.by) m.award(s, Math.round(clamp(v / all * 400, 25, 250)), 'Mister Keys'); m.ev('keys', this, 'down', from || null); this.by.clear(); return d;
  }
  look() { const shy = this.m.time > this.lockT; let b = null, bd = 1e9; for (const s of this.folk()) { const d = dist2(s.x, s.z, this.x, this.z) + Math.abs(s.y - this.y) * 5 - (s === this.target ? 3 : 0) - (shy && this.room(s) ? 14 : 0) /* somebody who walked into an office */ - (s === this.hurtBy && this.m.time - this.hitT < 4 ? 4 : 0); if (d < bd) { bd = d; b = s; } } if (b && !this.target && this.m.time - (this.sawT ?? -99) > 12) { this.sawT = this.m.time; this.m.ev('keys', this, 'here'); } return b; }
  roam() { this.tacs ||= this.spots(); if (!this.tacs.length) return; const n = this.m.nav; for (let i = 0; i < 4; i++) { const t = this.m.rng.pick(this.tacs); if (dist2(n.tx[t], n.tz[t], this.x, this.z) > 9 && this.way(n.tx[t], n.ty_[t], n.tz[t])) return; } }
  room(s) { return this.m.map.rooms.find(R => s.x > R.x0 && s.x < R.x1 && s.z > R.z0 && s.z < R.z1 && s.y > R.y - .6 && s.y < R.y + 2.6); }
  doors(R) { return R.doors.map(i => this.m.locks.find(d => d.id === i)); }
  // where he stands to turn a key, on the inside
  stand(d, R) { const s = d.axis === 'x' ? Math.sign((R.z0 + R.z1) / 2 - d.z) : Math.sign((R.x0 + R.x1) / 2 - d.x); return d.axis === 'x' ? { x: d.x, y: d.y, z: d.z + s * .85 } : { x: d.x + s * .85, y: d.y, z: d.z }; }
  key(d, st, then) { this.st = 'lock'; this.sT = 0; this.did = false; this.yaw = Math.atan2(this.x - d.x, this.z - d.z); this.path = this.to = null; this.speed = 0; this.turning = { d, st, then }; }
  quit(open) { const J = this.job; this.job = null; this.lockT = this.m.time + LOCK.every; this.path = this.to = null; if (open && J) for (const d of J.done) if (d.st === 1) { turn(d, 0); this.m.ev('door', d, null, 'open'); } }
  lock(dt) {
    const m = this.m, now = m.time, J = this.job, L = this.folk().filter(s => this.room(s) === J.R); if (!L.length || now > J.t) { this.quit(true); return false; }
    const d = J.L[0]; if (!d) { this.quit(false); return false; } const p = this.stand(d, J.R), q = dist2(p.x, p.z, this.x, this.z); if (q > .3) { if (!this.to && !this.path || now > J.way) { J.way = now + .8; if (!this.way(p.x, p.y, p.z)) { this.quit(true); return false; } } this.tread(2.4, dt); return true; }
    this.speed = 0; this.turn(Math.atan2(this.x - d.x, this.z - d.z), dt * 5); if (m.soldiers.some(s => s.alive && at(d, s, .75, 1))) return true; this.key(d, 1, () => { J.done.push(d); J.L.shift(); if (!J.L.length) this.quit(false); }); return true;
  }
  tread(v, dt) { let g = this.to; const N = this.m.nav; if (!g && this.path && this.pi < this.path.length) { const n = this.path[this.pi]; g = { x: N.x[n], y: N.y[n], z: N.z[n] }; if (dist2(g.x, g.z, this.x, this.z) < .4) this.pi++; } if (!g) return; this.speed += (v - this.speed) * Math.min(1, dt * 5); this.go(g.x, g.y, g.z, dt); this.phase += this.speed * dt; }
  step(dt) {
    if (this.gone) return false; const m = this.m, now = m.time, K = this.K, x = this.x, z = this.z;
    if (this.st === 'kneel' || this.st === 'rise') { this.t += dt; this.sT += dt; if (this.st === 'kneel' && this.sT > KEYS.down) { this.st = 'rise'; this.sT = 0; this.hp = this.maxHp; m.ev('keys', this, 'up'); } else if (this.st === 'rise' && this.sT > 1.9) { this.st = ''; this.think = 0; this.lockT = now + 6; } return true; }
    if (this.st === 'lock') { const q = this.turning; this.t += dt; this.sT += dt; this.speed = 0; if (this.sT > LOCK.turn && !this.did) { this.did = true; if (q.st !== 1 || q.d.st === 0 && !m.soldiers.some(s => s.alive && at(q.d, s, .6, 1))) { turn(q.d, q.st); q.d.t = now; m.ev('door', q.d, null, q.st ? 'lock' : 'open'); q.then?.(); } } if (this.sT > LOCK.turn + .8) { this.st = ''; this.think = 0; } return true; }
    const T = this.target, d = T ? dist2(T.x, T.z, x, z) : 99; this.sp = T ? KEYS.walk * (d > 9 ? 1.25 : 1) * (this.hp < this.maxHp / 2 ? 1.18 : 1) : 1.5;
    for (const o of m.locks) {
      if (Math.abs(o.y - this.y) > 1.3 || dist2(o.x, o.z, x, z) > 2.6) continue; if (o.st === 2 && now - o.t > LOCK.mend && !this.job) { turn(o, 0); m.ev('door', o, null, 'mend'); }
      // he has the keys. A locked door is nothing to him, unless there is somebody in here with him
      if (o.st === 1 && !this.st && !this.job && (this.to || this.path) && at(o, this, 1)) { const R = T && this.room(T); if (R && R === this.room(this) && R.doors.includes(o.id)) continue; this.key(o, 0); return true; }
    }
    if (this.job && !this.st) { this.t += dt; if (this.lock(dt)) { this.jingle(x, z); return true; } }
    if (T && !this.st && !this.job && now > this.lockT) { this.lockT = now + 1; const R = this.room(T); if (R && R === this.room(this)) { const L = this.doors(R); if (L.every(d => d.st < 2) && L.some(d => !d.st)) { this.job = { R, L: L.filter(d => !d.st).sort((a, b) => dist2(a.x, a.z, x, z) - dist2(b.x, b.z, x, z)), done: [], t: now + LOCK.give, way: 0 }; this.path = this.to = null; } } }
    const r = super.step(dt); this.jingle(x, z); return r;
  }
  jingle(x, z) { this.ring += Math.hypot(this.x - x, this.z - z); if (this.ring > .78) { this.ring = 0; this.m.ev('keys', this, 'step'); } }
}

// ---------- Golgotcha ----------
export class Caller extends Stalker {
  constructor(m, n, p, was) { super(m, 'golg' + n, p); this.n = n; this.U = m.map.under; this.had = was?.had || []; this.tacs = was?.tacs || null; this.cry = m.time + 4; this.hop = m.time + 3; this.mood = n > 1 ? 'close' : 'lurk'; this.moodT = m.time; this.planT = 0; this.goodT = m.time; this.alone = m.time; if (n > 1) { this.st = 'rise'; this.by = was.by; } }
  inn(x, y, z) { return y < this.U.y && z < this.U.z1; }
  hurt(d, part, from) { if (this.down) return 0; if (part === 'head') d *= 1.4; else if (part === 'heart') d *= 2; else if (part === 'legs') d *= .7; d = Math.min(d, this.maxHp * .05); this.hp -= d; this.note(from, d); if (this.n === 1 && this.mood === 'lurk') this.set('close'); if (this.hp <= 0 && this.n === 1) { this.hp = 1; this.st = 'kneel'; this.sT = 0; this.path = this.to = null; this.speed = 0; this.m.ev('golg', this, 'change'); } return d; }
  set(k) { this.mood = k; this.moodT = this.m.time; this.goodT = this.m.time; this.spot = null; this.ear = null; this.path = this.to = null; if (k === 'close') this.cry = this.m.time + 5; }
  // somebody on their own before somebody with friends
  pick() { const L = this.folk(); let b = null, bd = 1e9; for (const s of L) { let n = 0; for (const o of L) if (o !== s && o.team === s.team && dist2(o.x, o.z, s.x, s.z) < 9) n++; const d = dist2(s.x, s.z, this.x, this.z) + Math.min(4, n) * 9 - (s === this.prey ? 12 : 0) - (s === this.hurtBy && this.m.time - this.hitT < 6 ? 25 : 0); if (d < bd) { bd = d; b = s; } } return b; }
  look() { return this.mood === 'close' ? this.prey : null; }
  hide(s) { const m = this.m, n = m.nav, r = m.rng; this.tacs ||= this.spots(); for (let i = 0; i < 90; i++) { const t = r.pick(this.tacs), x = n.tx[t], z = n.tz[t], q = dist2(x, z, s.x, s.z); if (q < 11 || q > 27 || Math.abs(n.ty_[t] - s.y) > 3 || s.tac !== undefined && n.sees(s.tac, t) || m.world.clear(s.x, s.eyeY, s.z, x, n.ty_[t] + 1.7, z, SIGHT)) continue; if (this.way(x, n.ty_[t], z)) return { x, y: n.ty_[t], z, t: m.time + 26, wait: 0 }; } return null; }
  plan() {
    const m = this.m, now = m.time, P = this.prey = this.pick(); if (P) this.alone = now; if (!P) { if (this.mood === 'lurk' && !this.ear && m.rng.chance(.2)) { this.tacs ||= this.spots(); const n = m.nav, t = m.rng.pick(this.tacs); if (dist2(n.tx[t], n.tz[t], this.x, this.z) < 60) this.ear = { x: n.tx[t], y: n.ty_[t], z: n.tz[t] }; } return; }
    const d = dist2(P.x, P.z, this.x, this.z), same = Math.abs(P.y - this.y) < 2.2; if (this.mood === 'lurk') {
      if (this.told !== P) { this.told = P; if (d < 34) this.cry = Math.min(this.cry, now + .6); } if (d > 55 && now - this.moodT > 5 && !m.horde.seen(this.x, this.y, this.z)) { const p = m.horde.pair.place(this, 20, P); if (p) { Object.assign(this, p); this.set('lurk'); return; } this.moodT = now - 2; }
      // near enough, or tired of waiting
      if (same && d < 8.5 || d < 34 && now - this.moodT > 24 || this.spot && this.spot.wait && now > this.spot.wait) { this.set('close'); return; } if (!this.spot || now > this.spot.t || dist2(this.spot.x, this.spot.z, P.x, P.z) > 34) { const s = this.spot = d < 60 ? this.hide(P) : null; this.ear = s ? { x: s.x, y: s.y, z: s.z } : { x: P.x, y: P.y, z: P.z }; } else if (!this.spot.wait && dist2(this.spot.x, this.spot.z, this.x, this.z) < 3.2) { this.spot.wait = now + m.rng.range(7, 14); this.spot.t = this.spot.wait + 1; this.ear = null; this.path = this.to = null; this.cry = Math.min(this.cry, now + 1); }
    } else if (this.n === 1 && now - this.goodT > 17 && now - this.hitT > 5) this.set('lurk');
  }
  shout() {
    const m = this.m, r = m.rng, far = this.mood === 'lurk'; this.cry = m.time + (this.n > 1 ? r.range(2.5, 5) : far ? r.range(3.2, 8) : r.range(5, 9)); const L = [0, 1, 2, 3, 4, 5, 6, 7, ...this.had, ...this.had].filter(v => v !== this.last9), v = this.last9 = r.pick(L); m.ev('golg', this, 'cry', v); if (!far) return;
    // it may be somebody. It has been somebody before. Most of them only look
    for (const b of this.folk()) { if (!b.bot || b.bot.tgt || b.human) continue; const d = dist2(b.x, b.z, this.x, this.z); if (d > 24) continue; const k = b.bot.calls ||= {}, go = (k[this.moodT] ??= r.chance((b.kit === 'medic' ? .4 : .14) + b.bot.T.team * .15 - b.bot.k.sense * .1)); b.bot.alert = { x: this.x, y: this.y, z: this.z, t: m.time, w: 1.5, d, kind: 'voice', used: !go }; }
  }
  claw(T, d = this.K.dmg) { if (super.claw(T, d, this.bk)) return true; this.goodT = this.m.time; if (T.alive && !T.down) return; this.had = [T, ...this.had.filter(s => s !== T)].slice(0, 6); this.m.ev('golg', this, 'took', T); if (this.n === 1) this.later = true; }
  step(dt) {
    if (this.hp <= 0 || this.gone) return false; const m = this.m, now = m.time;
    if (this.st === 'kneel') { this.t += dt; this.sT += dt; if (this.sT > 1.1) { this.gone = true; m.horde.pair.opens(this); return false; } return true; } if (this.st === 'rise') { this.t += dt; this.sT += dt; if (this.sT > .9) { this.st = ''; this.think = 0; } return true; }
    if (this.later && !this.st) { this.later = false; this.set('lurk'); } if (now > this.planT) { this.planT = now + .4; this.plan(); } if (now - this.alone > 40 && this.n > 1 && !m.horde.seen(this.x, this.y, this.z)) { this.gone = true; m.horde.pair.lost(this); return false; }
    if (now > this.cry) { if (this.prey || m.rng.chance(.3)) this.shout(); else this.cry = now + 6; } const T = this.prey; this.sp = this.n > 1 ? 4.1 : this.mood === 'close' ? 2.35 : T ? (d => d < 16 ? 1.5 : d > 42 ? 4.4 : 2.3)(dist2(T.x, T.z, this.x, this.z)) : 2.3; // nobody is there to see it hurry
    if (this.mood === 'lurk' && this.spot?.wait && T && !this.st) this.turn(Math.atan2(this.x - T.x, this.z - T.z), dt * 2);
    if (this.n > 1 && !this.st && T && now > this.hop) { const d = dist2(T.x, T.z, this.x, this.z); if (d > 3 && d < 7.5 && Math.abs(T.y - this.y) < 1 && this.clear(T)) { this.hop = now + m.rng.range(2.4, 4.4); const k = (d - .6) / d, x = this.x + (T.x - this.x) * k, z = this.z + (T.z - this.z) * k, y = m.world.floor(x, this.y + .5, z, .2, .3); if (this.inn(x, y, z) && Math.abs(y - this.y) < 1 && m.world.free(x, y + .2, z, .5, 1.2)) { this.jump = { a: { x: this.x, y: this.y, z: this.z }, b: { x, y, z }, d: .5 + d * .035, h: .9, on: true }; this.st = 'leap'; this.sT = 0; this.yaw = Math.atan2(this.x - x, this.z - z); this.speed = 0; m.ev('golg', this, 'leap'); return true; } } }
    return super.step(dt);
  }
}

// ---------- who is where, and when they come back
export class Pair {
  constructor(m, H) { this.m = m; this.H = H; this.keysT = m.time + 14; this.golgT = m.time + 20; this.keys = this.golg = null; }
  add(b) { this.m.dogs.push(b); return b; }
  // somewhere in its part of the city that nobody is looking at
  place(b, far, by) { const m = this.m, n = m.nav, L = b.spots(); let best = null, bd = -1; for (let i = 0; i < 60 && L.length; i++) { const t = m.rng.pick(L), x = n.tx[t], y = n.ty_[t], z = n.tz[t]; let q = 1e9; for (const s of m.soldiers) if (s.alive) q = Math.min(q, dist2(s.x, s.z, x, z)); if (q < far || by && dist2(by.x, by.z, x, z) > 46 || this.H.seen(x, y, z, t)) continue; const v = q > 70 ? 30 - q / 20 : q; if (v > bd) { bd = v; best = { x, y, z }; } } return best; }
  step(dt) {
    const m = this.m, now = m.time; slam(m, dt); if (m.frozen) return;
    if (!this.keys && now > this.keysT) { this.keysT = now + 4; const b = new Porter(m, { x: 0, y: 0, z: 0 }), p = this.place(b, 7); if (p) { Object.assign(b, p); this.keys = this.add(b); } }
    if (!this.golg && now > this.golgT) { this.golgT = now + 4; const b = new Caller(m, 1, { x: 0, y: 0, z: 0 }), p = this.place(b, 24); if (p) { Object.assign(b, p); b.had = this.had || []; this.golg = this.add(b); } }
  }
  opens(b) { const n = this.golg = this.add(new Caller(this.m, 2, b, b)); n.yaw = b.yaw; n.prey = b.prey; this.m.ev('golg', n, 'open'); }
  lost(b) { this.had = b.had; this.golg = null; this.golgT = this.m.time + 15; }
  felled(b) { const m = this.m, w = reward(m, b); m.ev('golg', b, 'dead', w.t ?? -1, w.n ? { n: w.n, sq: w.sq } : undefined); this.had = b.had; this.golg = null; this.golgT = m.time + BACK; }
}
