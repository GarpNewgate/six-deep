// Invidia. Shut in under the yellow gates, slow, and he does not stop. Put him down and he gets up as something worse, twice. The third time is for good.
import { clamp, dist2, wrap } from './util.js'; import { SIGHT, STEP } from './world.js'; import { Beast, KIND, KINDS, STATES } from './horde.js';
const side = (p, u, r, w, f = 0) => [[p, f, u, r, -w], [p, f, u, r, w]];
Object.assign(KIND, {
  inv1: { name: 'Invidia', boss: 1, hp: 15000, dmg: 95, reach: 2.4, see: 99, pay: 300, h: 2.4, r: .45, walk: 1.6, run: 4, far: 7, tix: 15, spots: [['head', .05, 2.22, .2], ['chest', .02, 1.8, .36], ['chest', 0, 1.35, .33], ['legs', 0, .8, .34], ['legs', 0, .3, .3]] },
  inv2: { name: 'Invidia', boss: 2, hp: 19000, dmg: 60, reach: 5.6, see: 99, pay: 400, h: 2.5, r: .45, walk: 1.7, run: 4.4, far: 8, tix: 20, spots: [['head', .05, 2.28, .2], ['chest', .02, 1.85, .36], ['chest', 0, 1.4, .33], ...side('legs', .85, .17, .13), ...side('legs', .3, .17, .13)] },
  inv3: { name: 'Invidia', boss: 3, hp: 32000, dmg: 110, reach: 6.4, see: 99, pay: 800, h: 7.5, r: 1.2, walk: 2.2, run: 3.9, far: 9, tix: 35, spots: [['heart', .62, 5.55, .46], ['chest', 0, 5.5, .95], ['head', .1, 7.05, .55], ['chest', 0, 4.5, .8], ...side('chest', 5.2, .42, .95), ...side('legs', 3.9, .36, .85), ...side('legs', 3.3, .46, .43), ...side('legs', 2.2, .42, .43), ...side('legs', 1.1, .4, .43), ...side('legs', .3, .4, .43)] },
}); KINDS.push('inv1', 'inv2', 'inv3'); STATES.push('grab', 'lashR', 'lashL', 'tree', 'sweep', 'stomp', 'kneel', 'rise');
// when the blow lands, how long the move is, how far ahead, how wide (angle, or a circle), how hard
export const BLOW = {
  grab: { at: .95, len: 2.2, far: 2.6, arc: .8, d: 95, one: true }, lashR: { at: .95, len: 2.2, far: 6, arc: .7, d: 70 }, lashL: { at: .95, len: 2.2, far: 6, arc: .7, d: 70 },
  tree: { at: 1.5, len: 3.23, ahead: 4.6, r: 2.9, d: 170 }, sweep: { at: 1.5, len: 3.23, far: 7, arc: 1.25, d: 95 }, stomp: { at: 1.5, len: 3.23, ahead: 1, r: 4.4, d: 110 }, kneel: { len: 2.6 }, rise: { len: 1.7 },
};
const SCALE = { 64: 1, 32: .7, 16: .45 };
export const size9 = (m, K) => Math.round((K.war || K.hp) * (SCALE[m.o.size] || .5));
export class Invidia extends Beast {
  constructor(m, n, p) { super(m, 'inv' + n, p); this.n = n; this.maxHp = this.hp = size9(m, this.K); this.by = new Map(); this.heat = new Map(); this.burst = 0; this.st = n > 1 ? 'rise' : ''; this.A = m.map.arena; this.cool = 1; this.think = 0; }
  get eye() { return this.K.h * .93; }
  hurt(d, part, from) {
    if (part === 'head') d *= 1.6; else if (part === 'heart') d *= 2.4; else if (part === 'legs') d *= .7; if (this.st === 'rise') d *= .3; d = Math.min(d, this.maxHp * .06); this.hp -= d; if (from) { this.by.set(from, (this.by.get(from) || 0) + d); this.heat.set(from, (this.heat.get(from) || 0) + d); }
    this.burst += d; if (this.burst > this.maxHp * .13 && this.st !== 'kneel' && this.st !== 'rise' && this.m.time > (this.kneelT || 0)) { this.st = 'kneel'; this.sT = 0; this.kneelT = this.m.time + 14; this.burst = 0; this.m.ev('snarl', this); } return d;
  }
  inside(s, by = 0) { const A = this.A; return Math.abs(s.x - A.x) < A.hx - by && Math.abs(s.z - A.z) < A.hz - by && Math.abs(s.y - A.y) < 3.5; }
  look() { let b = null, bv = 1e9; for (const s of this.m.soldiers) { if (!s.alive || s.down || s.cloak > .5 || !this.inside(s, -1.2)) continue; const v = dist2(s.x, s.z, this.x, this.z) - Math.min(22, (this.heat.get(s) || 0) / this.maxHp * 260) - (s === this.target ? 3 : 0); if (v < bv) { bv = v; b = s; } } return b; }
  step(dt) {
    if (this.hp <= 0 || this.gone) return false; const m = this.m, K = this.K, n = this.n, A = this.A; this.t += dt; this.sT += dt; this.cool -= dt; this.think -= dt; this.burst *= Math.exp(-dt * .55); if ((this.moan -= dt) <= 0) { this.moan = m.rng.range(5, 9); m.ev('moan', this); }
    if (this.think <= 0) { this.think = .5; for (const [s, v] of this.heat) this.heat.set(s, v * .9); this.target = this.look(); const T = this.target; if (T) this.way(T.x, T.y, T.z); else if (!this.to && !(this.path && this.pi < this.path.length)) { const x = A.x + m.rng.range(-.7, .7) * A.hx, z = A.z + m.rng.range(-.7, .7) * A.hz; if (m.world.free(x, A.y + .1, z, K.r, 2)) this.way(x, A.y, z); } }
    const T = this.target, d = T ? dist2(T.x, T.z, this.x, this.z) : 99, off = T ? wrap(Math.atan2(this.x - T.x, this.z - T.z) - this.yaw) : 0; if (this.st) {
      const B = BLOW[this.st]; if (B.d && this.sT < B.at) { if (T) this.turn(this.yaw + off, dt * (n === 3 ? .9 : 1.9)); if (this.st === 'grab' && d > 1.3 && this.sT > .4) this.shift(4.2 * dt); } this.speed *= Math.exp(-6 * dt); if (B.d && !this.did && this.sT >= B.at) { this.did = true; this.blow(B); } if (this.sT >= B.len) { this.st = ''; this.cool = n === 3 ? 1 : .7; } return true;
    }
    if (T && this.cool <= 0 && Math.abs(off) < .75 && Math.abs(T.y - this.y) < 3) { const r = m.rng, k = n === 1 ? d < 3.6 && 'grab' : n === 2 ? d < 5.6 && (r.chance(.5) ? 'lashR' : 'lashL') : d < 3.4 ? 'stomp' : d < 7 && (r.chance(.5) ? 'tree' : 'sweep'); if (k) { this.st = k; this.sT = 0; this.did = false; m.ev('windup9', this); return true; } }
    let gx, gz, sp = T ? d > K.far || n < 3 && d > 3 ? K.run : K.walk : K.walk * .8; if (T && d < K.reach * .55) { this.turn(this.yaw + off, dt * 1.6); sp = 0; } else if (this.to) { gx = this.to.x; gz = this.to.z; if (dist2(gx, gz, this.x, this.z) < .5) { this.to = null; sp = 0; } } else if (this.path && this.pi < this.path.length) { const q = this.path[this.pi], N = m.nav; gx = N.x[q]; gz = N.z[q]; if (dist2(gx, gz, this.x, this.z) < (n === 3 ? 1.2 : .5)) this.pi++; } else sp = 0;
    this.speed += (sp - this.speed) * Math.min(1, dt * 3); if (gx !== undefined && sp) { this.turn(Math.atan2(this.x - gx, this.z - gz), dt * (n === 3 ? 1.3 : 2.4)); const e = Math.abs(wrap(Math.atan2(this.x - gx, this.z - gz) - this.yaw)); this.shift(this.speed * dt * clamp(1.3 - e, .1, 1)); } this.phase += this.speed * dt; return true;
  }
  shift(v) { const A = this.A, r = this.n === 3 ? .7 : .42; this.x += -Math.sin(this.yaw) * v; this.z += -Math.cos(this.yaw) * v; this.m.world.push(this, r, 2.2, this.n === 3 ? 1.1 : STEP); this.x = clamp(this.x, A.x - A.hx + 1.4, A.x + A.hx - 1.4); this.z = clamp(this.z, A.z - A.hz + 1.4, A.z + A.hz - 1.4); this.y += (this.m.world.floor(this.x, this.y, this.z, .2, .5) - this.y) * .2; }
  blow(B) {
    const m = this.m, s = -Math.sin(this.yaw), c = -Math.cos(this.yaw), px = this.x + s * (B.ahead || 0), pz = this.z + c * (B.ahead || 0); if (B.r) m.ev('bslam', { x: px, y: this.y, z: pz, k: 'inv3', team: -1, kind: 'inv3' }, 2); else m.ev('claw', this); let L = []; for (const o of m.soldiers) { if (!o.alive || Math.abs(o.y - this.y) > 2.6) continue; const x = o.x - px, z = o.z - pz, d = Math.hypot(x, z); if (B.r ? d > B.r : d > B.far || d > .8 && Math.acos(clamp((x * s + z * c) / d, -1, 1)) > B.arc) continue; if (!m.world.clear(this.x, this.y + 1.7, this.z, o.x, o.y + o.eye * .8, o.z, SIGHT) && d > 1.5) continue; L.push([d, o]); } if (B.one) L = L.sort((a, b) => a[0] - b[0]).slice(0, 1);
    for (const [d, o] of L) { if (this.claw(o, B.d * (B.r ? 1 - d / B.r * .45 : 1), 'invidia')) continue; o.vx += s * 3; o.vz += c * 3; }
  }
}
// who gets what when he goes down
export function reward(m, b) {
  const Q = new Map(), all = [...b.by.values()].reduce((a, v) => a + v, 0) || 1; for (const [s, v] of b.by) { const k = s.team * 1000 + s.sq; Q.set(k, (Q.get(k) || 0) + v); m.award(s, Math.round(clamp(v / all * b.K.pay * 6, 25, b.K.pay)), b.K.name); } let w = null; for (const [k, v] of Q) if (!w || v > w[1]) w = [k, v]; if (!w) return -1; const t = w[0] >= 1000 ? 1 : 0, n = b.K.tix; m.score[t] += n; return { t, n, sq: w[0] % 1000 };
}
