// The director: how many of the horde there are, where they turn up and when they leave, and the big one in the square.
import { dist2 } from './util.js'; import { STEP } from './world.js'; import { Beast } from './horde.js'; import { Invidia, reward } from './invidia.js'; import { Pair } from './stalkers.js';
const MIX = { 64: 60, 32: 42, 16: 28 };
export class Horde {
  constructor(m, o = {}) { this.m = m; this.cap = o.cap ?? Math.round((MIX[m.o.size] || 24) * (m.o.night ? 1.2 : 1)); this.next = m.time + (o.wait ?? 6); this.sweepT = 0; this.packT = m.time + 45; this.lurkT = m.time + 30; this.bigT = m.time + 60; this.lair = m.map.lair || []; const n = m.nav, G = this.G = new Map(); for (let t = 0; t < n.m; t++) if (m.joins(t) && n.adj[t].length) { const k = (n.tx[t] >> 4) + ',' + (n.tz[t] >> 4); if (!G.has(k)) G.set(k, []); G.get(k).push(t); } this.home = [0, 1].map(t => m.map.spawns[t][0]); if (m.map.arena && !o.alone) this.up = { n: 1, ...m.map.arena, t: 0 }; if (m.locks && !o.alone) this.pair = new Pair(m, this); }
  boss(n, p) { const b = this.inv = new Invidia(this.m, n, { x: p.x, y: p.y, z: p.z, yaw: p.yaw || 0, seed: n }); this.m.dogs.push(b); this.up = null; if (n > 1) this.m.ev('inv', 'up', n); return b; }
  // he is down. For now, or for good
  felled(b) { if (b.war) return this.pair.felled(b); const w = reward(this.m, b); this.m.ev('inv', b.n === 3 ? 'dead' : 'down', b.n, w.t ?? -1, w.n ? { n: w.n, sq: w.sq } : undefined); this.up = b.n < 3 ? { n: b.n + 1, x: b.x, y: b.y, z: b.z, yaw: b.yaw, t: this.m.time + 9 } : null; this.inv = null; }
  get L() { return this.m.dogs.filter(d => d.bk); }
  count(k) { let n = 0; for (const d of this.m.dogs) if (d.bk === k) n++; return n; }
  // out of everybody's sight, but not far. up: rather on a roof
  spot(s, lo, hi, up) {
    const m = this.m, n = m.nav, r = m.rng; for (let i = 0; i < 16; i++) {
      const a = r.range(0, 6.283), q = r.range(lo, hi), L = this.G.get((s.x + Math.cos(a) * q >> 4) + ',' + (s.z + Math.sin(a) * q >> 4)); if (!L) continue; const t = r.pick(L), x = n.tx[t], y = n.ty_[t], z = n.tz[t], d = dist2(x, z, s.x, s.z); if (d < lo || d > hi || Math.abs(y - s.y) > (up ? 9 : 5) || !!n.hi[t] !== !!up || n.clr[n.t[t]] < 1 || this.home.some(h => dist2(h.x, h.z, x, z) < 48)) continue;
      if (this.seen(x, y, z, t, lo)) continue; return { x, y, z, yaw: Math.atan2(x - s.x, z - s.z) };
    } return null;
  }
  seen(x, y, z, t, lo = 10) { const m = this.m, n = m.nav, w = m.world; for (const e of m.soldiers) { if (!e.alive) continue; const d = dist2(e.x, e.z, x, z); if (d < lo * .8 && Math.abs(e.y - y) < 4) return true; if (d > 90) continue; if (e.tac !== undefined && t !== undefined && n.sees(e.tac, t)) return true; if ((e.human || e.net) && (w.clear(e.x, e.eyeY, e.z, x, y + 1.6, z) || w.clear(e.x, e.eyeY, e.z, x, y + .5, z))) return true; } return false; }
  put(k, p) { const b = new Beast(this.m, k, p); this.m.dogs.push(b); return b; }
  hear(s, r) { for (const d of this.m.dogs) if (d.bk && !d.target && !d.war) { const q = dist2(d.x, d.z, s.x, s.z); if (q < r && (!d.ear || q < dist2(d.x, d.z, d.ear.x, d.ear.z))) d.ear = { x: s.x, y: s.y, z: s.z }; } }
  step(dt) {
    const m = this.m, now = m.time, r = m.rng; this.pair?.step(dt); if (this.up && now > this.up.t) this.boss(this.up.n, this.up); if (now > this.sweepT) {
      this.sweepT = now + .7; const H = m.soldiers.filter(s => s.alive && (s.human || s.net)); for (const d of m.dogs) { if (!d.bk || d.K.boss) continue; let a = 1e9, h = 1e9; for (const s of m.soldiers) if (s.alive) a = Math.min(a, dist2(s.x, s.z, d.x, d.z)); for (const s of H) h = Math.min(h, dist2(s.x, s.z, d.x, d.z)); d.far = h > 60; if (Math.hypot(d.x - (d.ox ?? 1e9), d.z - d.oz) > .6 || d.st) { d.ox = d.x; d.oz = d.z; d.oT = now; } const L = d.bk === 'dead' ? 46 : 70; if (now - d.oT > 9 && (d.path || d.to) && !this.seen(d.x, d.y, d.z)) d.gone = true; if (a > L && h > L + 15 && !this.seen(d.x, d.y, d.z)) d.gone = true; }
    }
    if (now < this.next || m.frozen) return; this.next = now + .16; const live = m.soldiers.filter(s => s.alive && !s.down && now - s.spawnT > 4), D = m.dogs.filter(d => d.bk); if (!live.length) return; D.splice(0, D.length, ...D.filter(d => !d.K.boss)); const P = live.filter(s => s.human || s.net), who = () => P.length && r.chance(.3) ? r.pick(P) : r.pick(live), room = this.cap - D.length;
    if (room > 0) { const s = who(), n = D.reduce((n, d) => n + (dist2(d.x, d.z, s.x, s.z) < 30 ? 1 : 0), 0); if (n < (s.human || s.net ? 9 : 5)) { const p = this.spot(s, 13, 36); if (p) { this.put('dead', p); if (r.chance(.4) && room > 1) { const q = this.spot(s, 13, 36); if (q) this.put('dead', q); } } } }
    if (now > this.packT) { this.packT = now + 6; if (this.count('hound') < 4) { const p = this.spot(who(), 20, 42); if (p) { this.packT = now + r.range(24, 42); for (let i = 0; i < 3; i++) { const a = i * 2.1, q = { ...p, x: p.x + Math.cos(a) * .7, z: p.z + Math.sin(a) * .7 }; m.world.push(q, .3, .8, STEP); this.put('hound', q); } } } }
    if (now > this.lurkT) { this.lurkT = now + 5; if (this.count('lurker') < (this.cap > 30 ? 4 : 2)) { const s = who(), p = this.spot(s, 14, 40, true) || this.spot(s, 16, 40); if (p) { this.lurkT = now + r.range(9, 18); this.put('lurker', p); } } }
    if (now > this.bigT) { this.bigT = now + 5; const L = this.lair[0], big = D.filter(d => d.bk === 'hauler'); if (L && !big.some(d => d.home)) { const s = live.filter(s => dist2(s.x, s.z, L.x, L.z) < 60).sort((a, b) => dist2(a.x, a.z, L.x, L.z) - dist2(b.x, b.z, L.x, L.z))[0], p = s && this.spot(L, 6, 34); if (p) { this.put('hauler', p).home = true; this.bigT = now + 80; return; } } if (big.length < (this.cap > 30 ? 2 : 1) && r.chance(.2)) { const p = this.spot(who(), 20, 42); if (p) { this.put('hauler', p); this.bigT = now + r.range(70, 110); } } }
  }
}
