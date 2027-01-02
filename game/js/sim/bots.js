// Bot brains. A bot is a player with a controller: it sees through a view cone, hears footsteps, remembers, guesses, reacts late,
// and moves its aim with limited speed and shaky hands. It never reads an enemy's position it could not know.
import { wits, ready, patience } from './wits.js'; import { help9 } from './seats.js'; import { labs } from './rnd.js'; import { mind9, grab9 } from './supply.js'; import { MEDS, tail, asleep, spared } from './recruits.js';
import { leaves } from './clash.js'; import { clamp, dist2, wrap, DEG, lerp, PI } from './util.js';
import { SIGHT, BULLET, SOLID } from './world.js'; import { up } from './downs.js';
import { WALK, CLIMB, VAULT, DROP, LEAP, HIGH } from './nav.js';
import { TEMPERS, PACKAGES } from './data.js';
import { GEAR, AIMED, RIDES } from './streaks.js';
import { HEIGHT, EYE } from './soldier.js';
import { coarse } from './big.js'; import { stepHider, stepKiller } from './stalk.js'; import { hunt, sneak } from './adapt.js'; import { brain } from './cqc.js';

// ------------------------------------------------------------------------------------------------
// What one squad believes. Each enemy is a cloud of probability over the map: it spreads as time passes, vanishes where we look and see
// nobody, and snaps tight when someone is seen, heard or pinged on radar.
export class Intel {
  constructor(m, team) {
    this.m = m; this.team = team; this.nav = m.nav; const M = this.nav.m; this.M = M; this.occ = new Float32Array(M); this.danger = new Float32Array(M); this.tmp = new Float32Array(M); this.seenT = new Float32Array(M).fill(-99); this.P = new Map(); this.known = new Map(); this.t = team * .1; this.t2 = 0; this.claims = new Map(); this.calls = [];
  }
  reset() { this.P.clear(); this.known.clear(); this.calls.length = 0; for (const e of this.m.soldiers) if (e.team !== this.team) { const p = new Float32Array(this.M); this.spawnMass(p, e, true); this.P.set(e, p); } this.occ.fill(0); this.danger.fill(0); this.seenT.fill(-99); this.sum(); }
  spawnMass(p, e, start) { // where would they have come back in? Players know the spawns and that people spawn away from us.
    p.fill(0); let tot = 0; const m = this.m, us = m.soldiers.filter(s => s.team === this.team && s.alive);
    const side = m.mode.id === 'boogey' ? e.team : m.mode.rounds ? (e.team === m.attack ? 0 : 1) : e.team;
    for (const s of m.sp || []) { let v = start ? (s.team === side ? 1 : 0) : s.team < 0 ? .5 : s.team === (m.home || [0, 1])[e.team] ? 1 : .25; if (!start) for (const u of us) { const d = dist2(u.x, u.z, s.x, s.z); if (d < 22) v *= d / 40; } p[s.tac] += v; tot += v; } if (tot > 0) for (let i = 0; i < p.length; i++) p[i] /= tot;
  }
  report(e, x, y, z, vx = 0, vz = 0, tight = 1) {
    const p = this.P.get(e); if (!p || !e.alive) return; const n = this.nav, t = n.tacAt(x, y, z); if (tight >= 1) p.fill(0); else for (let i = 0; i < p.length; i++) p[i] *= 1 - tight; p[t] += tight * .5; const a = n.adj[t]; for (const j of a) p[j] += tight * .5 / a.length; this.known.set(e, { x, y, z, vx, vz, t: this.m.time, tac: t });
  }
  heard(x, y, z, conf) { // a sound without a name: give it to whoever most plausibly made it
    let b = null, bv = -1; const n = this.nav, t = n.tacAt(x, y, z); for (const [e, p] of this.P) { if (!e.alive) continue; const k = this.known.get(e); if (k && this.m.time - k.t < .6) continue; let v = p[t]; for (const j of n.adj[t]) v += p[j]; if (v > bv) { bv = v; b = e; } } if (b) this.report(b, x, y, z, 0, 0, conf);
  }
  onKill(v) { const p = this.P.get(v); if (p) { p.fill(0); } this.known.delete(v); if (this.m.mode.canRespawn(this.m, v)) this.calls.push({ t: this.m.time + this.m.mode.delay + .8, spawn: v }); }
  callout(by, e) { this.calls.push({ t: this.m.time + this.m.rng.range(.5, 1.1), e, by, x: e.x + this.m.rng.gauss() * 1.2, y: e.y, z: e.z + this.m.rng.gauss() * 1.2, vx: e.vx, vz: e.vz }); }
  sum() { this.occ.fill(0); for (const [e, p] of this.P) if (e.alive || p.some) for (let i = 0; i < this.M; i++) this.occ[i] += p[i]; }
  step(dt) {
    this.t -= dt; const m = this.m, n = this.nav, now = m.time; for (const s of m.soldiers) if (s.team === this.team && s.alive && !(s.tacT > now)) { s.tac = n.tacAt(s.x, s.y, s.z); s.tacT = now + .15; }
    if (this.t > 0) return; this.t = .2;
    for (let i = this.calls.length - 1; i >= 0; i--) { const c = this.calls[i]; if (now < c.t) continue; this.calls.splice(i, 1); if (c.spawn) { const p = this.P.get(c.spawn); if (p) this.spawnMass(p, c.spawn, false); } else if (c.e.alive) { const k = this.known.get(c.e); if (!k || k.t < now - .4) this.report(c.e, c.x, c.y, c.z, c.vx, c.vz, .85); } }
    for (const e of m.soldiers) if (e.team !== this.team && e.alive && m.onRadar(e, this.team) && now - e.pingT < .25) this.report(e, e.px, e.py ?? e.y, e.pz, 0, 0, .8);
    const us = m.soldiers.filter(s => s.team === this.team && s.alive), rush = now - m.preT < 9 ? .62 : .36; if (m.frozen) { this.sum(); return; }
    for (const [e, p] of this.P) {
      if (!e.alive) continue; const q = this.tmp; q.fill(0); const move = m.mode.id === 'boogey' ? (now < m.holdT ? .6 : .05) : rush;
      for (let i = 0; i < this.M; i++) { const v = p[i]; if (v < 1e-5) continue; const a = n.adj[i]; if (!a.length) { q[i] += v; continue; } q[i] += v * (1 - move); let w = 0; let nx = 0, nz = 0, bd = 1e9; for (const u of us) { const d = dist2(u.x, u.z, n.tx[i], n.tz[i]); if (d < bd) { bd = d; nx = u.x - n.tx[i]; nz = u.z - n.tz[i]; } } const l = Math.hypot(nx, nz) || 1; for (const j of a) { const g = 1.15 + ((n.tx[j] - n.tx[i]) * nx + (n.tz[j] - n.tz[i]) * nz) / l * .4; W[j] = Math.max(.1, g); w += W[j]; } for (const j of a) q[j] += v * move * W[j] / w; }
      p.set(q);
    }
    // looking somewhere and seeing nobody clears it
    for (const u of us) { if (u.flashT > .3) continue; const t = u.tac; const fx = -Math.sin(u.yaw), fz = -Math.cos(u.yaw), cone = u.ads > .5 && u.g.zoom < 40 ? .97 : .7; for (const j of n.visList[t]) { const dx = n.tx[j] - u.x, dz = n.tz[j] - u.z, d = Math.hypot(dx, dz); if (d > 60 || (d > 1.5 && (dx * fx + dz * fz) / d < cone)) continue; if (m.smokes.length && m.smokeBlocks(u.x, u.eyeY, u.z, n.tx[j], n.ty_[j] + 1.2, n.tz[j])) continue; this.seenT[j] = now; const c = d < 18 ? .25 : d < 35 ? .5 : .75; for (const [e, p] of this.P) { const k = this.known.get(e); if (k && now - k.t < .5) continue; p[j] *= c; } } }
    for (const [e, p] of this.P) { if (!e.alive) continue; let s = 0; for (let i = 0; i < this.M; i++) s += p[i]; if (s < .03) { s = 0; for (let i = 0; i < this.M; i++) { p[i] = now - this.seenT[i] > 2 ? 1 : .02; s += p[i]; } } for (let i = 0; i < this.M; i++) p[i] /= s; }
    this.sum(); this.t2++; if (this.t2 % 2 === 0) { const D = this.danger; for (let i = 0; i < this.M; i++) { let v = 0; const l = n.visList[i]; for (let k = 0; k < l.length; k++) { const j = l[k], o = this.occ[j]; if (o > .004) { const d = Math.hypot(n.tx[i] - n.tx[j], n.tz[i] - n.tz[j]); v += o * (d < 11 ? 1 : 121 / (d * d)); } } D[i] = v; } }
    for (const h of m.soldiers) if (h.human && h.team === this.team && h.alive) for (const e of m.soldiers) if (e.team !== this.team && e.alive && !(e.calledT > now)) { const dx = e.x - h.x, dz = e.z - h.z, d = Math.hypot(dx, dz); if (d < 60 && (dx * -Math.sin(h.yaw) + dz * -Math.cos(h.yaw)) / d > .85 && m.world.clear(h.x, h.eyeY, h.z, e.x, e.y + 1.2, e.z)) { e.calledT = now + 1; this.callout(h, e); } }
  }
}
const W = new Float32Array(4096);

// ------------------------------------------------------------------------------------------------
const LANE = 2.4, LANES = [-.3, .3, 0, -.17, .17]; // a share of the map's width off the middle
const WORK = new Set(['cap', 'grab', 'def', 'escort', 'extract', 'plant', 'defuse', 'tag']);
export class Bot {
  constructor(m, s, skill) {
    this.m = m; this.s = s; this.nav = m.nav; this.r = m.rng; this.T = TEMPERS[s.def.temper] || TEMPERS.slayer; this.wary = m.mode.norespawn || m.mode.coop && !s.foe; if (this.wary) { const T = this.T; this.T = { ...T, aggr: T.aggr * .55, camp: Math.min(.9, T.camp * .75 + .3), team: Math.min(1, T.team + .25), nade: T.nade * 1.3 }; } this.id = s.id; const k = this.skill = skill, j = () => clamp(k + m.rng.gauss() * .09, 0, 1), a = j(), b = j(), c = j();
    this.abc = [a, b, c, j()]; this.edge(0);
    this.con = new Map(); this.reset();
  }
  reset() {
    if (this.up) this.edge(0); this.now9 = null; this.moodT = 0; this.shut = false; this.con.clear(); this.path = null; this.pi = 0; this.goal = null; this.trade = null; this.tgt = null; this.gaze = { yaw: this.s.yaw || 0, pitch: 0, t: 0 }; this.vy = this.vp = 0; this.nx = this.ny = 0; this.decT = 0; this.seeT = this.r.next() * .06; this.man = null; this.manT = 0; this.alert = null; this.nade = null; this.nadeT = this.m.time + this.r.range(2, 9); this.stuck = 0; this.lx = this.s.x; this.lz = this.s.z; this.stT = 0; this.seed = this.r.int(1, 1e6); this.holdUntil = 0; this.press = 0; this.burst = 0; this.pause = 0; this.cover = null; this.lookT = 0; this.steerT = 0; this.sx = this.s.x; this.sz = this.s.z; this.visited = []; this.streakT = this.m.time + this.r.range(.6, 2.6); this.exam = 0; this.recent = 0; this.mineT = 0; this.jukeT = 0; this.stalk = null; this.wantCrouch = 0; this.dropped = false;
  }
  onSpawn() { this.reset(); this.gaze.yaw = this.s.yaw; }
  onDeath() { const it = this.m.intel[this.s.team]; const c = this.tgt; if (this.s.killer && this.s.killer !== this.s && this.s.killer.team !== this.s.team && this.s.killKind === 'gun') it.callout(this.s, this.s.killer); this.tgt = null; it.claims.delete(this.id); }

  // ---------- senses ----------
  hear(src, d, R, kind) {
    const m = this.m, now = m.time; if (this.s.flashT > 1.5 && kind !== 'shot') return; const err = d * lerp(.3, .1, this.k.sense); if (this.hT && now - this.hT < .15) return; this.hT = now;
    if ((kind === 'shot' || kind === 'quiet') && d > (m.big ? 80 : 60)) return; const x = src.x + this.r.gauss() * err * .6, z = src.z + this.r.gauss() * err * .6, loud = 1 - d / R; const a = this.alert;
    if (this.r.next() > .35 + loud + this.k.sense * .5) return; m.intel[this.s.team].heard(x, src.y, z, kind === 'step' ? .5 : .65);
    const w = (kind === 'step' ? 1.3 : kind === 'shot' ? .8 : 1) * (1.2 - Math.min(1, d / 40)); if (!a || now - a.t > 1.2 || w >= a.w * .8) this.alert = { x, y: src.y, z, t: now, w, d, kind };
  }
  onHurt(a, d) {
    const now = this.m.time, c = this.con.get(a); this.recent = now; if (c && c.vis) return; const dx = a.x - this.s.x, dz = a.z - this.s.z, D = Math.hypot(dx, dz), an = Math.atan2(-dx, -dz) + this.r.gauss() * lerp(.3, .08, this.k.sense) * (D > 30 ? .5 : 1), q = D < 25 ? Math.min(D, 18) : D * this.r.range(.85, 1.1); if (D > 25) this.farFire(a, D, an, true);
    this.alert = { x: this.s.x - Math.sin(an) * q, y: a.y, z: this.s.z - Math.cos(an) * q, t: now, w: 3, d: q, kind: 'hurt', hot: now + this.k.react * 1.1 }; if (!this.tgt || !this.con.get(this.tgt)?.vis) { this.decT = Math.min(this.decT, this.k.react); this.jukeT = now + .9; }
  }
  // a round went past, close enough to hear it crack. Two of those, or one that hits, and it is clear roughly where they come from
  crack(a, off) {
    const s = this.s, now = this.m.time, c = this.con.get(a); if (c && c.vis || s.flashT > 1) return; const D = dist2(a.x, a.z, s.x, s.z); this.crN = now - (this.crT || -9) < 3 ? (this.crN || 0) + 1 : 1; this.crT = now; if (this.crN < 2 && !this.r.chance(.25 + this.k.sense * .4) || D < 12) return;
    const an = Math.atan2(s.x - a.x, s.z - a.z) + this.r.gauss() * lerp(.3, .1, this.k.sense) / Math.min(3, this.crN), q = D * this.r.range(.8, 1.15); if (!this.alert || now - this.alert.t > .8) this.alert = { x: s.x - Math.sin(an) * q, y: a.y, z: s.z - Math.cos(an) * q, t: now, w: 2, d: q, kind: 'hurt', hot: now + this.k.react * 1.3 }; if (D > 25) this.farFire(a, D, an, false);
  }
  // shot at from far away. Get out of their view first, tell the others where it came from, and then answer from there: with a gun that reaches, or by staying off that line
  farFire(a, D, an, hit) {
    const s = this.s, m = this.m, now = m.time, it = m.intel[s.team], q = D * this.r.range(.9, 1.08); if (now < (this.farT || 0)) return; this.farT = now + (hit ? 1.2 : 2.5) + this.r.next(); const x = s.x - Math.sin(an) * q, z = s.z - Math.cos(an) * q; it.report(a, x, a.y, z, 0, 0, .55); if (hit) it.callout(s, a);
    this.far = { e: a, x, y: a.y, z, t: now, D }; if (this.man?.k === 'cover' || this.nade || s.planting || this.goal?.save) return; if ((hit || this.crN > 2) && this.toCover({ x, y: a.y, z }, 5)) { this.man = { k: 'cover', side: 1 }; this.manT = now + 3; this.goal = { kind: 'hold', until: now + 3 + this.r.range(.5, 2.5), look: this.far, st: s.g.range[1] > D * .7 ? 0 : 1 }; } else this.jukeT = now + 1;
  }
  onBlind() { this.manT = 0; }
  onKillSeen(v, a) { if (a && a.alive && v.team === this.s.team && a.team !== v.team) { const d = dist2(v.x, v.z, this.s.x, this.s.z), er = lerp(5, 2, this.k.sense); if (d < 32 && this.r.chance(.3 + this.T.team * .4 + this.T.aggr * .3)) this.trade = { e: a, x: a.x + this.r.gauss() * er, y: a.y, z: a.z + this.r.gauss() * er, t: this.m.time + this.k.react + this.r.range(.2, .7), v }; } if (v === this.tgt) { this.tgt = null; this.con.delete(v); this.decT = this.r.range(.1, .35); this.man = null; } else this.con.delete(v); if (a && v.team === this.s.team && a.team !== v.team && dist2(v.x, v.z, this.s.x, this.s.z) < 18 && this.r.chance(this.T.team + .3)) { this.alert = { x: v.x, y: v.y, z: v.z, t: this.m.time, w: 1, d: 12, kind: 'mate' }; } }

  see(dt) {
    const s = this.s, m = this.m, w = m.world, now = m.time, blind = s.flashT > .55, half = (s.ads > .6 ? Math.max(12, s.g.zoom * .72) : 43) * DEG, ey = s.eyeY, thermal = s.g.sight === 'thermal' && s.ads > .6, boo = m.mode.id === 'boogey', big = m.big, st = s.tac ?? 0, F = this.far && now - this.far.t < 8 ? this.far.e : null; this.seeN = (this.seeN || 0) + 1;
    for (const e of big ? m.side[1 - s.team] : m.soldiers) {
      if (e.team === s.team) continue; let c = this.con.get(e); if (!e.alive || e.down && (!e.down.hp || e.g.hands)) { if (c) this.con.delete(e); continue; } if (big && leaves(m, s, e)) { if (c) this.con.delete(e); continue; }
      if (big && !c && e !== F && (Math.abs(e.x - s.x) > 120 || (this.seeN + e.id & 3) && e.tac !== undefined && !m.nav.sees(st, e.tac) && dist2(e.x, e.z, s.x, s.z) > 5)) continue; const dx = e.x - s.x, dz = e.z - s.z, d = Math.hypot(dx, dz), dy = e.y + e.eye * .7 - ey, ang = Math.abs(wrap(Math.atan2(-dx, -dz) - s.yaw)), pa = Math.abs(Math.atan2(dy, d) - s.pitch); let vis = 0; if (e.cloak > .5 && d > 4) { const c = this.con.get(e); if (c) { c.vis = false; c.acc = 0; } continue; } const hf = boo ? (d < 5 ? 2.6 : d < 16 ? 1.45 : 1.05) : half;
      const lim = e === F ? 200 : big ? now - e.lastShotT < 1.5 && !e.g.quiet ? 130 : 105 : 85; if (big && d > 26 && !blind && d < lim && ang < hf && pa < hf * .75) { if (w.clear(s.x, ey, s.z, e.x, e.y + e.eye * (e.prone > .5 ? 1 : .72), e.z)) vis = e.prone > .5 ? .6 : 1; else if (e.prone < .5 && (this.seeN & 1 || c?.vis) && w.clear(s.x, ey, s.z, e.x, e.y + e.eye + .02, e.z)) vis = .4; if (vis && m.smokes.length && m.smokeBlocks(s.x, ey, s.z, e.x, e.y + e.eye, e.z)) vis = 0; } else if (!blind && d < lim && (ang < hf || d < 1.3) && pa < hf * .75) {
        const px = dz / d * .2, pz = -dx / d * .2, H = e.y + e.eye; if (w.clear(s.x, ey, s.z, e.x, H + .02, e.z)) vis += .4; if (e.prone < .5 && w.clear(s.x, ey, s.z, e.x + px, e.y + e.eye * .7, e.z + pz)) vis += .3; if (e.prone < .5 && w.clear(s.x, ey, s.z, e.x - px, e.y + e.eye * .62, e.z - pz)) vis += .3; if (e.prone >= .5 && vis) vis = .6;
        if (vis && !thermal && m.smokes.length && m.smokeBlocks(s.x, ey, s.z, e.x, H, e.z)) vis = 0;
      }
      if (!c) { if (!vis) continue; c = { e, acc: 0, vis: false, firstT: 0, seenT: -9, x: e.x, y: e.y, z: e.z, vx: 0, vz: 0, dealt: 0, frac: 0, hx: 0 }; this.con.set(e, c); }
      if (vis) {
        const mv = Math.hypot(e.vx, e.vz), expect = m.intel[s.team].occ[e.tac ?? 0] > .12 || (this.alert && now - this.alert.t < 2 && dist2(this.alert.x, this.alert.z, e.x, e.z) < 7);
        let rate = lerp(4.5, 12, this.k.sense) * Math.pow(vis, .7) / (1 + Math.pow(ang / (19 * DEG), 2) * .8) * clamp(26 / (d + 6), .16, 2.2) * (mv > 3 ? 1.5 : mv > .8 ? 1.1 : .75) * (e.stance === 2 ? .45 : e.stance ? .8 : 1) * (e.torch ? 1.6 : 1) * (now - e.lastShotT < .3 && !e.g.quiet ? 3 : 1) * (expect ? 2.2 : 1) * (thermal && !e.perks.has('cold') ? 2.5 : 1) * (s.moving > 6 ? .6 : s.moving > 3 ? .85 : 1); if (now - c.seenT < 2.5) rate *= 3; if (d > 25 && e === F) rate *= clamp(d / 11, 3, 14); if (boo) rate *= d < 7 ? 5 : 2.2;
        c.acc = Math.min(1.4, c.acc + rate * dt); if (c.acc >= 1) { if (!c.vis) { c.vis = true; c.firstT = now - c.seenT < 1.2 ? now - this.k.react * .55 : now; if (now - c.seenT > .6) { c.x = e.x; c.y = e.y; c.z = e.z; c.vx = e.vx * .4; c.vz = e.vz * .4; } if (now - (c.callT || -9) > 2) { c.callT = now; m.intel[s.team].callout(s, e); if (this.r.chance(.3)) m.ev('contact', s, e); } } c.seenT = now; c.frac = vis; m.intel[s.team].report(e, e.x, e.y, e.z, e.vx, e.vz, 1); } else c.frac = vis;
      } else { c.acc = Math.max(0, c.acc - dt * 1.6); if (c.vis) { c.vis = false; c.lostT = now; } if (now - c.seenT > 14) this.con.delete(e); c.frac = 0; }
    }
  }
  track(dt) { // our picture of a visible target follows the real one with a delay, so sudden direction changes throw us off
    for (const c of this.con.values()) { if (c.vis) { const e = c.e, k = 1 - Math.exp(-dt / this.k.lag), kv = 1 - Math.exp(-dt / (this.k.lag * 1.7)); c.vx += (e.vx - c.vx) * kv; c.vz += (e.vz - c.vz) * kv; c.x += c.vx * dt; c.z += c.vz * dt; c.x += (e.x - c.x) * k * .75; c.z += (e.z - c.z) * k * .75; c.y += (e.y - c.y) * k; c.eye = c.eye === undefined ? e.eye : c.eye + (e.eye - c.eye) * k; } else if (this.m.time - c.seenT < .15) { c.x += c.vx * dt * .8; c.z += c.vz * dt * .8; } }
  }
  pickTarget() {
    const s = this.s, now = this.m.time; let b = null, bs = -1e9; for (const c of this.con.values()) { const age = now - c.seenT; if (!c.vis && age > 5 || c.e.cq?.k === 'hands' && c.e.cq.o !== s && now - c.e.cq.t1 < .5 || asleep(c.e) && spared(this.m, s, c.e)) continue; const d = dist2(c.x, c.z, s.x, s.z), an = Math.abs(wrap(Math.atan2(s.x - c.x, s.z - c.z) - s.yaw)); let v = -d * .06 - an * 1.1 + (c.vis ? 6 : -age * 1.2) + Math.min(80, c.dealt) * .025 + (c.e === this.tgt ? 1.3 : 0) + (c.e.gd9 > now ? 2.2 : 0) + c.frac; if (now - c.e.lastShotT < .6) v += .8; if (v > bs) { bs = v; b = c; } } return b;
  }

  // ---------- main ----------
  step(dt) {
    { const G = this.s.gun, c = this.tgt && this.con.get(this.tgt); this.flipIt = false; const U = G.g.under || G.alt?.g.under; if (U && this.m.time > (this.altT || 0)) { /* a launcher under the barrel: for two in one place, for somebody behind cover, for anything heavy */ const on = !!G.g.under, n = on ? G.mag + G.spare : G.alt.mag + G.alt.spare, d = c && this.m.time - c.seenT < 2.5 ? dist2(c.x, c.z, this.s.x, this.s.z) : -1, good = n > 0 && d > 8 && d < 34 && (!c.vis || c.e.big || this.m.soldiers.some(e => e !== c.e && e.alive && e.team !== this.s.team && dist2(e.x, e.z, c.x, c.z) < 4)); if (on ? !good || G.mag < 1 : good && G.alt.mag > 0 && this.r.chance(.12)) { this.altT = this.m.time + (on ? 5 : 1.2); this.flipIt = true; } } else if (!U && G.alt && this.m.time > (this.altT || 0)) { const d = c && this.m.time - c.seenT < 3 ? dist2(c.x, c.z, this.s.x, this.s.z) : -1, far = G.g.cls === 'Sniper'; if ((d > 36 && !far) || (far && ((d > 0 && d < 17 && !c.vis) || (d < 0 && this.T.camp < .5)))) { this.altT = this.m.time + 6; this.flipIt = true; } } }
    const s = this.s, m = this.m, now = m.time, i = s.in; if (s.down) return this.floored(dt); if (m.close && brain(this, dt)) return; i.fire = i.ads = i.jump = i.reload = i.swap = i.alt = i.melee = i.use = i.slide = i.hold = i.rest = false; if (this.flipIt) i.alt = true; i.mx = i.mz = 0; i.sprint = false; if (!this.nade) i.lethal = i.tactical = false;
    this.seeT -= dt; if (this.seeT <= 0) { const every = m.big ? s.far ? .15 : .09 : .066; this.see(every - this.seeT); this.seeT = every; } this.track(dt);
    if (m.mode.id === 'boogey') { (s.team === 1 ? stepKiller : stepHider)(this, dt); this.unstick(dt); return; }
    if (m.frozen) { if (!this.goal) this.chooseGoal(); this.gazeAlong(dt); this.aimAt(this.gaze.yaw, 0, dt, .35); return; }
    if (s.cheatOn) help9(this); this.decT -= dt; const c = this.pickTarget(); this.tgt = c ? c.e : null;
    if (this.nade) { this.doNade(dt); this.unstick(dt); return; }
    const hot = c && (c.vis || now - c.seenT < .5); if (m.mode.fend?.(m, this, dt)) { this.gunCare(c, dt); return; } if (m.mode.finish || m.mode.coop) { if (!this.goal?.save && m.tags.length && now > (this.saveT || 0)) this.volunteer(c, 9, false, true); if (this.goal?.save && this.goal.obj.ref.live && this.dash(c, dt)) { this.gunCare(c, dt); this.unstick(dt); return; } } if (m.tram && this.trolley(c, hot, dt)) { this.gunCare(c, dt); return; } const pack = m.dogs.length && (m.mode.coop && !s.foe || m.horde); if (pack && s.meleeT <= 0 && m.dogs.some(d => d.team !== s.team && dist2(d.x, d.z, s.x, s.z) < 1.8 && Math.abs(d.y - s.y) < 1.2 && (!d.bk || Math.abs(wrap(Math.atan2(s.x - d.x, s.z - d.z) - s.yaw)) < .7)) && this.r.chance(dt * (3 + this.k.moves * 6))) { i.melee = true; return; } if (pack && m.dogs.some(d => d.team !== s.team && dist2(d.x, d.z, s.x, s.z) < (m.horde ? hot ? 2.6 : d.bk === 'dead' ? 5.5 : 14 : hot ? 7 : 12)) && this.wreck(dt)) { this.gunCare(c, dt); if (!i.mx && !i.mz && this.wr) this.moveDir(s.x - this.wr.o.x, s.z - this.wr.o.z, 1); return; }
    if (!hot && m.things.length) grab9(this); if (!hot && labs(s)) mind9(this);
    if (hot && this.nerve(c, dt)) return;
    if (hot) this.fight(c, dt); else { if (this.man && this.man.k !== 'cover') this.man = null; if (this.decT <= 0 && !m.heavy) { this.decT = this.r.range(.18, .32); this.think(c); } this.travel(c, dt); if (!(c && now - c.seenT < 1.5) && !this.goal?.save) this.finish(dt) || this.wreck(dt); }
    this.shun(dt); this.gunCare(c, dt); this.streaks(); this.unstick(dt);
  }
  // the bomb lies there: whoever is nearest and has his hands free goes and gets it, now
  pickup(c, age, hurt) {
    const m = this.m, s = this.s, b = m.bomb, now = m.time, g = this.goal; if (!b || b.state !== 'dropped' || m.big || m.rs !== 'live' || now < (this.pkT || 0) || g?.obj?.kind === 'grab' || g?.save || hurt && this.k.sense > .3 || c && age < 1 || this.last() || !ready(this)) return false; this.pkT = now + this.r.range(.35, .7); const o = m.objectives(s.team).find(q => q.kind === 'grab'); if (!o) return false; if (m.mode.rescue === 'revive' && m.tags.some(t => t.team === s.team && dist2(t.x, t.z, s.x, s.z) < 24 && !m.mates(s).some(p => p !== s && p.alive && p.bot?.goal?.save && p.bot.goal.obj.ref === t))) return false; /* somebody down nearby comes first */
    const d = dist2(b.x, b.z, s.x, s.z), it = m.intel[s.team]; for (const p of m.mates(s)) if (p !== s && p.alive && !p.down && p.bot && (p.bot.goal?.obj?.kind === 'grab' || !p.bot.goal?.save && dist2(b.x, b.z, p.x, p.z) < d - .5 && p.hp > p.maxHp * .5 && !p.bot.tgt)) return false; if ((it.danger[m.nav.tacAt(b.x, b.y, b.z)] || 0) > .9 && now - m.preT0() < 30 && this.k.sense > .6) return false;
    if (!this.go(m.nav.nodeAt(b.x, b.y, b.z), .6)) return false; it.claims.set(this.id, o); this.goal = { kind: 'obj', obj: o, v: 7, until: now + 16, gone: () => m.bomb?.state !== 'dropped' }; return true;
  }
  // the bomb is on him and it is time: somebody far off does not stop him from running on, and a plant or defuse that is nearly through gets finished under fire
  nerve(c, dt) {
    const m = this.m, s = this.s, b = m.bomb, o = this.goal?.obj, now = m.time; if (!b || m.big || !['plant', 'defuse'].includes(o?.kind) || o.kind === 'plant' && b.by !== s) return false; const d = dist2(c.x, c.z, s.x, s.z), D = dist2(o.x, o.z, s.x, s.z), mine = b.who === s ? b.prog : 0, left = (1 - mine) * (o.kind === 'plant' ? 4.5 : 6), pals = m.mates(s).some(p => p !== s && p.alive && dist2(p.x, p.z, s.x, s.z) < 14);
    if (D < 2.3) { if (!(left < 1.7 || d > 14 && left < 3.4 || pals && now - s.hurtT > .8 && d > 7)) return false; s.in.want = 1; s.in.use = true; s.in.mx = s.in.mz = 0; this.goal.until = now + 2; this.man = null; return true; }
    if (!this.path || d < (D < 12 ? 9 : 15) || now - s.hurtT < 1 || s.hp < s.maxHp * .5 || !this.commit()) return false; this.man = null; this.travel(c, dt); this.unstick(dt); return true;
  }
  // the tram: off the rails when it comes, aboard when it goes the squad's way or when you ride it
  trolley(c, hot, dt) {
    const m = this.m, s = this.s, t = m.tram, i = s.in, q = t.now; if (!q) return false; const Q = s.sqo, W = Q?.ride9; if (Q?.to && !W && s === Q.men.find(p => p.alive) && m.time > (Q.askT || 0)) { Q.askT = m.time + 2; if (!hot && !Q.men.some(p => p.human || p.net) && m.time - s.hurtT > 6) Q.ride9 = t.plan(s, Q.to); } if (W && (m.time > W.until || !Q.to)) Q.ride9 = null;
    if (!t.aboard(s) && Math.abs(s.z - t.z) < 4) { const w = t.soon(s); if (w < 2.6 || t.v > .2 && Math.abs(s.x - t.x) < 8 && Math.abs(s.z - t.z) < 2.5 && Math.abs(s.y - t.y) < 1) { this.moveDir(0, s.z < t.z ? -1 : 1, 1); i.want = 0; return true; } }
    if (W && !hot && !t.aboard(s) && !this.goal?.save && !(q.left && Math.abs(t.x - W.x) < 1) && dist2(s.x, s.z, W.x, t.z + 4) < 95) { const X = W.x + (s.id % 4 - 1.5) * 2.2, Z = t.z + 2.7 + s.id % 2 * .8; if (dist2(s.x, s.z, X, Z) > 2.2) { if (this.ridT !== W || !this.path) { this.ridT = W; if (!this.go(this.nav.nodeAt(X, t.y, Z), .3)) { this.ridT = null; if (!m.heavy) Q.ride9 = null; return false; } } this.goal = { kind: 'hold', until: m.time + 5 }; this.travel(c, dt); this.unstick(dt); } else { this.path = null; i.want = 1; if (!this.wreck(dt)) this.aimAt(Math.PI + Math.sin(m.time * .4 + s.id * 2) * 1.6, 0, dt, .5); } return true; }
    if (Math.abs(s.z - t.z) > 34 || s.y < t.y - 1.5) return false; const on = t.aboard(s), to = s.sqo?.to, you = s.sqo?.men.find(p => p !== s && (p.human || p.net) && p.alive && t.inside(p)); if (!q.left && !on || s.big || m.close && s.cq) return false;
    const door = (x => x < t.x ? t.x - 3.5 : t.x + 3.5)(s.x), nearer = to && Math.abs(to.x - q.next) < Math.abs(to.x - t.x) - 60;
    if (!on) {
      if (hot || this.goal?.save || this.flagman?.() || s.z < t.z + 1.4 || Math.abs(s.y - t.y) > .6 || m.tags.some(g => g.team === s.team && dist2(g.x, g.z, s.x, s.z) < 8)) return false; const d = dist2(s.x, s.z, door, t.z + 2.3); if (d > Math.min(you ? 34 : 30, (q.left - 1.2) * 5.2) || !you && !nearer || m.soldiers.filter(p => p.alive && t.aboard(p)).length > 9) return false; if (d > 1.2 && !this.nav.straight(s.x, s.y, s.z, door, t.y, t.z + 2.6)) return false;
      i.want = 0; this.path = null; if (Math.abs(s.x - door) > .3 && s.z < t.z + 2.6) this.moveDir(door - s.x, t.z + 2.4 - s.z, 1); else if (s.z > t.z + 2.6) this.moveDir(door - s.x, t.z + 2.2 - s.z, 1); else this.moveDir((door - s.x) * 2, -1, .8); this.gaze.yaw = Math.atan2(s.x - door, s.z - t.z); this.lookT = .15; return true;
    }
    this.path = null; this.goal = null; i.want = 0; if (you) this.rode = m.time; const off = q.left > .8 && q.left < 9.6 && (you ? false : m.time - (this.rode ?? -99) < 12 || !nearer); if (hot) this.fight(c, dt); else if (!this.wreck(dt)) { const a = (s.z > t.z - .3 ? Math.PI : 0) + Math.sin(m.time * .5 + s.id) * .7; this.aimAt(a, 0, dt, .5); } i.mx = i.mz = 0; i.sprint = i.jump = i.slide = false;
    if (off) { if (Math.abs(s.x - door) > .3 && s.z < t.z + .9) this.moveDir(door - s.x, t.z + .45 - s.z, .8); else this.moveDir((door - s.x) * 2, 1, 1); return true; }
    if (s.z > t.z + .9 && s.y < t.y + 2) { this.moveDir((door - s.x) * 2, -1, .9); return true; } const p = t.spot(s.id), X = p.x - s.x, Z = p.z - s.z; if (Math.hypot(X, Z) > .35) this.moveDir(X, Z, Math.min(1, Math.hypot(X, Z))); return true;
  }
  // the big one in the square: nobody stands within his reach for long. Back off, a little to one side, and keep shooting
  shun(dt) {
    const s = this.s; let b = null, n = 1e9; if (this.m.horde) for (const d of this.m.dogs) if (d.K?.boss && d.hp > 0 && d.team !== s.team && !d.idle && Math.abs(d.y - s.y) < 3) { const q = dist2(d.x, d.z, s.x, s.z); if (q < n) { n = q; b = d; } } if (!b || s.mantle) return; const d = dist2(b.x, b.z, s.x, s.z), R = b.K.reach * (b.K.boss === 1 ? 1.6 : 1.1) + 1.5; if (d > R + (b.target === s ? 2.5 : 0)) return; const e = Math.max(.1, d), t = this.wary9 ||= this.r.chance(.5) ? 1 : -1, x = (s.x - b.x) / e, z = (s.z - b.z) / e, i = s.in; let gx = x * .9 - z * t * .45, gz = z * .9 + x * t * .45; const w = this.m.world, free = (x, z) => w.free(s.x + x * 1.3, s.y + .5, s.z + z * 1.3, .34, 1.2);
    if (!free(gx, gz)) { this.wary9 = -t; [gx, gz] = [[z * t, -x * t], [-z * t, x * t]].find(q => free(...q)) || [x, z]; } this.moveDir(gx, gz, 1); i.use = false; if (i.want) i.want = 0; if (b.st && d < b.K.reach + 1) { this.gaze.yaw = Math.atan2(-gx, -gz); this.lookT = .15; i.sprint = Math.abs(wrap(Math.atan2(-gx, -gz) - s.yaw)) < .7; }
  }

  // on the ground with a pistol: stay put and shoot what you can see
  floored(dt) { const s = this.s, i = s.in; i.fire = i.ads = i.use = i.reload = false; i.mx = i.mz = 0; i.want = 2; if (s.g.hands) return this.crawl(dt, null); this.seeT -= dt; if (this.seeT <= 0) { this.see(.066 - this.seeT); this.seeT = .066; } this.track(dt); const c = this.pickTarget(); this.tgt = c ? c.e : null; if (c && c.vis) { const d = this.aimTarget(c, dt); i.ads = d > 5; this.trigger(c, d, dt); } else { this.lookT -= dt; if (this.lookT <= 0) this.scan(false); this.aimAt(this.gaze.yaw, this.gaze.pitch, dt, .5); if (!s.reloadT) this.crawl(dt, this.gaze); } }
  // down: out of the line of fire first, then towards whoever could help. Hold still while somebody is lifting you
  crawl(dt, look) {
    const m = this.m, s = this.s, i = s.in, w = m.world, now = m.time; if (s.down.prog > 0) { this.crw = null; return; }
    if (now > (this.crT || 0)) {
      this.crT = now + .6; let pal = null, pd = 1e9; for (const q of m.mates(s)) if (!q.kind) { const d = dist2(q.x, q.z, s.x, s.z) - (q.bot?.goal?.save && q.bot.goal.obj?.ref.owner === s ? 40 : 0); if (d < pd) { pd = d; pal = q; } }
      const foes = m.soldiers.filter(e => up(e) && e.team !== s.team && dist2(e.x, e.z, s.x, s.z) < 40 && (now - (e.lastShotT || -9) < 2.5 || w.clear(s.x, s.eyeY, s.z, e.x, e.eyeY, e.z))).slice(0, 4), val = (x, z) => { let v = pal ? -dist2(pal.x, pal.z, x, z) * .25 : 0; for (const e of foes) if (w.clear(x, s.y + .5, z, e.x, e.eyeY, e.z)) v -= 3; return v; };
      let b = null, bv = val(s.x, s.z) + .12; if (!(pal && pd < 1.6)) for (let k = 0; k < 8; k++) { const a = k * PI / 4, dx = Math.cos(a), dz = Math.sin(a), h = w.ray(s.x, s.y + .45, s.z, dx, 0, dz, 2.4, SOLID), L = (h ? h.t : 2.4) - .5; if (L < .8 || Math.abs(w.floor(s.x + dx * L, s.y + .5, s.z + dz * L) - s.y) > .45) continue; const v = val(s.x + dx * L, s.z + dz * L); if (v > bv) { bv = v; b = [dx, dz]; } } this.crw = b; }
    const c = this.crw; if (!look) this.aimAt(c ? Math.atan2(-c[0], -c[1]) : s.yaw, -.1, dt, .5); if (!c) return; const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw); i.mx = c[0] * cs - c[1] * sn; i.mz = -c[0] * sn - c[1] * cs;
  }

  // ---------- aim ----------
  aimAt(yaw, pitch, dt, speed = 1, ff = 0, fp = 0) { if (this.faceT === this.m.time && this.m.mode.id === 'boogey') { yaw = this.faceY; speed = Math.max(speed, 1); }
    const s = this.s, k = this.k, st = s.stunT > 0 ? .35 : 1, zoom = s.ads > .5 ? lerp(1, clamp(s.g.zoom / 60, .35, 1), .55) : 1, max = k.turn * speed * st, acc = k.acc * Math.max(.4, speed) * st * dt; const ey = wrap(yaw - s.yaw), ep = pitch - s.pitch, g = k.gain * st;
    const wy = clamp(ey * g + ff, -max, max) * (Math.abs(ey) < .12 ? lerp(1, zoom, .5) : 1), wp = clamp(ep * g + fp, -max * .7, max * .7); this.vy += clamp(wy - this.vy, -acc, acc); this.vp += clamp(wp - this.vp, -acc, acc); s.yaw = wrap(s.yaw + this.vy * dt); s.pitch = clamp(s.pitch + this.vp * dt, -1.4, 1.4); return Math.hypot(ey, ep);
  }
  aimTarget(c, dt) {
    const s = this.s, k = this.k, g = s.g, d = Math.max(.6, dist2(c.x, c.z, s.x, s.z)), now = this.m.time, eye = c.eye ?? 1.6; if (c.headT === undefined || now > c.headT) { c.headT = now + this.r.range(.5, 1.4); c.aimHead = this.r.chance(k.head * (g.cls === 'Shotgun' ? .1 : g.cls === 'Sniper' ? .6 : 1)); }
    const onlyHead = c.frac > 0 && c.frac <= .45, h = c.e.prone > .5 ? .3 : onlyHead ? eye + .02 : c.aimHead ? eye : eye * .76;
    // slow drifting error, worse when hurt, moving, or tracking something quick across the view
    const lat = Math.abs((c.vx - s.vx) * Math.cos(s.yaw) - (c.vz - s.vz) * Math.sin(s.yaw)) / d, press = 1 + (s.hp * 100 / s.maxHp < 45 ? .3 * (1 - k.nerve) : 0) + Math.min(1.1, lat * 1.0) + (now - s.hurtT < .3 ? .4 * (1 - k.nerve * .6) : 0) + (s.moving > 2 ? .15 : 0), settle = Math.exp(-(now - c.firstT) * 1.25), std = k.noise * press * (.66 + settle * 2.3) * (s.ads > .8 ? .72 : 1.15) * (.55 + Math.min(1.1, 6 / d)) * (1 + Math.max(0, d - g.range[0]) * .07 * (g.cls === 'Sniper' || g.cls === 'Marksman' ? .3 : 1)), th = 3.4;
    this.nx += -this.nx * th * dt + std * Math.sqrt(2 * th * dt) * this.r.gauss(); this.ny += -this.ny * th * dt + std * .7 * Math.sqrt(2 * th * dt) * this.r.gauss();
    const yaw = Math.atan2(s.x - c.x, s.z - c.z), pitch = Math.atan2(c.y + h - s.eyeY, d), rc = k.recoil; this.want = Math.max(Math.abs(wrap(yaw - s.aimYaw)) * Math.cos(pitch), Math.abs(pitch - s.aimPitch) * .7); const ff = ((c.vx - s.vx) * -Math.cos(yaw) + (c.vz - s.vz) * Math.sin(yaw)) / d * lerp(.35, .95, k.sense); const kr = dt > 0 ? (s.kp - (this.kpl ?? s.kp)) / dt : 0; this.kpl = s.kp; this.kr = (this.kr || 0) + (kr - (this.kr || 0)) * Math.min(1, dt * 9); this.aimAt(yaw + this.nx - s.ky * rc, pitch + this.ny - s.kp * rc, dt, 1, ff, -this.kr * rc); return d;
  }
  trigger(c, d, dt) {
    const s = this.s, g = s.g, now = this.m.time, i = s.in, k = this.k; if (now - c.firstT < k.react) return false; const late = !c.vis; if (late && now - c.seenT > .1 + .06 * k.sense) return false;
    const size = (c.frac <= .45 && c.vis ? .14 : .26) / d, tol = size * (g.cls === 'Sniper' ? .8 : g.semi ? 1.05 : k.trigger) + (g.pellets ? .03 : 0) + (d < 5 ? .05 : 0); if (g.pellets && d > g.range[1] * 1.15) return false; if ((g.cls === 'Sniper' || (g.cls === 'Marksman' && d > 12)) && s.ads < .95 && d > 4) return false; if (d > 14 && s.ads < .8 && !g.pellets) return false;
    this.pause -= dt; if (this.pause > 0) return false; const on = this.want < tol || (this.burst > 0 && this.want < tol * 1.9); if (!on) { this.burst = Math.max(0, this.burst - dt * 3); return false; }
    if (now > (this.bkT || 0)) { this.bkT = now + .1; this.bk = s.blockedAt(); } if (this.bk) { if (s.stance) { i.want = Math.max(0, s.stance - 1); this.upT = now + 1.2; } else this.sideT = now + .5; return false; }
    if (g.semi || g.burst) { this.press -= dt; if (this.press <= 0 && s.fireT <= 0) { i.fire = true; this.press = 1 / k.click * this.r.range(.8, 1.35) + (d > 30 ? .08 : 0) + (g.burst ? .12 : 0); } return true; }
    i.fire = true; this.burst += dt; const far = d > g.range[0] * 1.15; if (far && this.burst > g.interval * (this.r.range(4, 8)) && k.sense > .35) { this.burst = 0; this.pause = this.r.range(.09, .2); } return true;
  }

  // ---------- fighting ----------
  // no gun in hand: get behind something, swing when they are close, or put the flag down and shoot
  fightFlag(c, dt) {
    const s = this.s, now = this.m.time, i = s.in, d = this.aimTarget(c, dt), seen = c.vis && now - c.firstT > this.k.react; if (d < 5) { this.moveDir(c.x - s.x, c.z - s.z, 1); if (d < 2.6 && this.want < .5 && s.meleeT <= 0) i.melee = true; this.path = null; return; }
    if (seen && this.k.sense > .35 && d < 28 && s.hp > s.maxHp * .5 && this.r.chance(dt * 1.1)) { i.swap = true; return; } if (!this.path || this.man?.k !== 'cover') { if (now > (this.flT || 0)) { this.flT = now + .8; if (this.toCover(c)) this.man = { k: 'cover', side: 1 }; } } if (this.path) this.follow(dt, 1, true); else this.moveDir(s.x - c.x, s.z - c.z, 1);
  }
  fight(c, dt) {
    if (this.flagman()) return this.fightFlag(c, dt);
    const s = this.s, m = this.m, now = m.time, g = s.g, i = s.in, k = this.k; if (s.flashT > .55) { this.blindMove(dt); if (this.r.chance(.02) && now - c.seenT < 1) i.fire = true; return; }
    const d = this.aimTarget(c, dt), G = s.gun, ideal = g.ideal; const aware = now - c.firstT > k.react * .8;
    // aim down sights unless it is a knife-range scramble
    const hip = g.cls === 'Shotgun' ? 5 : g.cls === 'SMG' ? 5.5 : g.cls === 'Sidearm' ? 4 : g.cls === 'LMG' ? 2.5 : 3.6; i.ads = aware && d > hip * (.7 + this.T.aggr * .5) && s.mantle === null; if (g.cls === 'Sniper' && d < 4) i.ads = false; i.hold = s.ads > .9;
    if (aware) this.trigger(c, d, dt);
    if (d < 2.3 && aware && s.meleeT <= 0 && s.raiseT <= .2 && (G.mag < 3 || this.r.chance(.05 + k.moves * .05)) && this.want < .5) i.melee = true;
    if (G.mag === 0 && s.guns.length > 1 && s.guns[s.cur ^ 1].mag > 0 && d < 26 && c.vis) { if (!this.swT || now > this.swT) { i.swap = true; this.swT = now + 1.2; } }
    if (this.lowT > now && s.stance === 2 && c.vis && d > 2.5) { i.want = 2; i.mx = i.mz = 0; i.ads = true; return; } /* straight from the dive into the sights, as long as there is something to shoot at */
    if (this.upT > now) i.want = 0; // movement choices
    if (s.mount) { const off = Math.abs(wrap(Math.atan2(s.x - c.x, s.z - c.z) - s.mount.yaw)); if (off < 1 && s.hp * 100 / s.maxHp > 45 && d > 6 && now - (c.vis ? now : c.seenT) < 2) { i.want = s.mount.st; i.ads = true; return; } }
    if (now > this.manT || !this.man) this.pickManeuver(c, d); const M = this.man; if (!M) return;
    if (M.k === 'cover') { if (this.follow(dt, 1, !c.vis || s.hp * 100 / s.maxHp < 30)) { this.man = null; this.manT = now + this.r.range(.7, 1.6); this.holdUntil = now + this.r.range(1.2, 3.2); this.holdAt = c.e; } return; }
    if (M.k === 'push') { if (this.path) this.follow(dt, 1, false); else this.moveDir(c.x - s.x, c.z - s.z, 1); return; }
    const fx = (c.x - s.x) / d, fz = (c.z - s.z) / d; let wx = -fz * M.side, wz = fx * M.side; const to = d > ideal * 1.5 ? .45 : d < ideal * .45 ? -.4 : 0; wx += fx * (to + (M.k === 'adv' ? .8 : M.k === 'back' ? -.9 : 0)); wz += fz * (to + (M.k === 'adv' ? .8 : M.k === 'back' ? -.9 : 0));
    if (M.k === 'plant' && !(this.sideT > now)) { i.want = this.upT > now ? 0 : M.st; if (d > 13 && this.k.sense > .3) this.brace(); return; } i.want = M.st || 0; if (M.k === 'jump' && !M.done && s.grounded) { i.jump = true; M.done = true; } if (M.k === 'slide' && !M.done && s.sprinting) { i.slide = true; M.done = true; }
    const l = Math.hypot(wx, wz) || 1; if (!this.nav.straight(s.x, s.y, s.z, s.x + wx / l * .8, s.y, s.z + wz / l * .8)) { if (!this.nav.straight(s.x, s.y, s.z, s.x - wx / l * .8, s.y, s.z - wz / l * .8)) return; M.side *= -1; wx = -wx; wz = -wz; } this.moveDir(wx, wz, 1);
  }
  pickManeuver(c, d) {
    if (this.s.foe && this.m.mode.charges?.(this.s)) { this.man = { k: 'push', side: 1 }; this.manT = this.m.time + .7; if (!this.nav.straight(this.s.x, this.s.y, this.s.z, c.x, c.y, c.z)) this.go(this.nav.nodeAt(c.x, c.y, c.z), 0); else this.path = null; return; }
    const s = this.s, m = this.m, now = m.time, k = this.k, r = this.r, g = s.g, T = this.T; const foes = [...this.con.values()].filter(q => q.vis || now - q.seenT < 1.5).length, losing = s.hp * 100 / s.maxHp < 42 && c.dealt < 60 || s.hp * 100 / s.maxHp < 28, dry = s.gun.mag === 0 && s.guns.every(q => q.mag === 0); const first = !this.man;
    if ((losing || dry || foes > 1 && s.hp * 100 / s.maxHp < 75) && r.chance(.3 + k.sense * .6 - (T.aggr > .85 ? .25 : 0)) && d > 3.5 && this.toCover(c)) { this.man = { k: 'cover', side: 1 }; this.manT = now + 2.6; return; }
    const o = []; const add = (kk, w, x) => o.push([w, { k: kk, side: r.chance(.5) ? 1 : -1, ...x }]); const far = d > g.range[1] * 1.35 && g.cls !== 'Sniper'; if (far && k.sense > .35 && r.chance(.55) && this.toCover(c, 5)) { this.man = { k: 'cover', side: 1 }; this.manT = now + 2.2; c.far = now; return; } const long = d > 30 || g.cls === 'Sniper' || (g.cls === 'LMG' && d > 14);
    add('strafe', long ? .5 : 1.5 * k.moves + .4); add('adv', d > g.ideal * 1.3 && !long ? T.aggr * 1.1 : .1 * T.aggr); add('back', d < g.ideal * .5 ? .5 : .08); add('plant', long ? 1.1 : .5 * (1 - k.moves) + .08, { st: long && r.chance(.35) ? 1 : 0 }); if (first && d < 24) { add('jump', k.moves * T.aggr * .5); add('drop', k.moves * .22, { st: r.chance(.45) ? 2 : 1 }); if (s.sprinting) add('slide', k.moves * .9, { st: 1 }); } else add('crouch', .22 * k.moves, { st: 1 });
    let t = 0; for (const q of o) t += q[0]; let q = r.next() * t; for (const [w, x] of o) { q -= w; if (q <= 0) { if (x.k === 'drop') x.k = 'plant'; if (this.man && x.k === 'strafe') x.side = -(this.man.side || 1); this.man = x; break; } } this.manT = now + (long ? r.range(.5, 1.3) : r.range(.24, .62) + (1 - k.moves) * .3);
  }
  blindMove(dt) { const s = this.s; if (!this.bl || this.m.time > this.bl.t) this.bl = { t: this.m.time + .5, a: s.yaw + PI + this.r.range(-1, 1) }; this.moveDir(-Math.sin(this.bl.a), -Math.cos(this.bl.a), 1); s.in.want = this.k.moves > .5 ? 1 : 0; }
  toCover(c, max = 6) { // nearest spot the threats cannot see, by walking distance
    const n = this.nav, st = this.s.tac ?? n.tacAt(this.s.x, this.s.y, this.s.z), th = [...this.con.values()].filter(q => q.vis || this.m.time - q.seenT < 3).map(q => n.tacAt(q.x, q.y, q.z)); if (c && !th.length) th.push(n.tacAt(c.x, c.y, c.z)); let best = -1, bv = 1e9; const seen = new Set([st]); let q = [st]; const cx = c ? c.x : this.s.x, cz = c ? c.z : this.s.z;
    for (let ring = 0; ring < max && q.length; ring++) { const nq = []; for (const a of q) for (const b of n.adj[a]) if (!seen.has(b)) { seen.add(b); nq.push(b); if (th.some(t => n.sees(t, b))) continue; const toward = dist2(n.tx[b], n.tz[b], cx, cz) < dist2(this.s.x, this.s.z, cx, cz) * .75 ? 3 : 0, v = dist2(n.tx[b], n.tz[b], this.s.x, this.s.z) + toward + this.r.next() + n.expo[b] * 2; if (v < bv) { bv = v; best = b; } } if (best >= 0 && ring > 0) break; q = nq; }
    if (best < 0) return false; return this.go(n.t[best], .6);
  }

  // ---------- thinking between fights ----------
  think(c) {
    const s = this.s, m = this.m, now = m.time, r = this.r, T = this.T, k = this.k, it = m.intel[s.team], g = s.gun; const age = c ? now - c.seenT : 99;
    this.mood(); if (this.shut && !this.goal?.obj && (this.goal?.kind === 'post' || this.goal?.kind === 'hold' && !(c && age < 2)) && this.goal.until > now + 1.5) this.goal.until = now + r.range(.3, 1.5); if (this.man && this.man.k === 'cover') return; const hurt = s.hp * 100 / s.maxHp < 55 && now - s.hurtT < 5;
    if (this.carrier() && !this.last() && this.commit() && !(hurt && k.sense > .3 && it.danger[s.tac] > .35)) { if (!this.goal || !(this.goal.obj?.kind === 'plant' || m.mode.carries && this.goal.obj?.kind === 'extract' && this.goal.obj.only === s) || now > this.goal.until || (!this.path && dist2(this.goal.obj.x, this.goal.obj.z, s.x, s.z) > 2.4)) this.chooseGoal(); return; }
    if (this.goal?.fetch && this.goal.obj.ref.by !== s && !(c && c.vis) && now > (this.tagT || 0) && m.tags.some(t => t.by === s && now - t.t > k.react && now - t.t < 4)) { const g = this.goal; this.goal = null; if (this.fetch(c, age, hurt)) return; this.goal = g; }
    if (this.pickup(c, age, hurt)) return;
    if (this.rescuing(c, age)) return;
    if (this.goal?.kind === 'sneak' && this.path && now < this.goal.until && !(c && c.vis) && !hurt && now - s.hurtT > 1.5) return; // on the way round: noise elsewhere is good news
    // someone slipped out of sight
    if (c && age < 5 && c.handled !== c.seenT && this.bound(dist2(c.x, c.z, s.x, s.z))) c.handled = c.seenT;
    if (c && age < 5 && c.handled !== c.seenT) {
      c.handled = c.seenT; const d = dist2(c.x, c.z, s.x, s.z), one = c.dealt > 55 ? .5 : 0, hold = T.camp * 1.1 + .25 + (hurt ? .3 : 0) + (s.g.cls === 'Sniper' ? .5 : 0), chase = T.aggr * .9 + one - (hurt ? .7 : 0) + (d < 12 ? .2 : 0), flank = T.flank * .8 + k.sense * .2 - (d < 8 ? .4 : 0); const nade = d > 7 && d < 30 && now > this.nadeT ? T.nade * (.45 + k.sense * .5) : 0;
      const p = [['nade', nade], ['hold', hold], ['chase', chase], ['flank', flank]].map(([a, b]) => [a, Math.max(0, b) * r.range(.55, 1.45)]).sort((a, b) => b[1] - a[1])[0][0];
      if (p === 'nade' && this.planNade(c.x, c.y, c.z)) return; if (hurt && k.sense > .4) { if (this.toCover(c)) { this.man = { k: 'cover', side: 1 }; this.manT = now + 3; return; } }
      if (p === 'chase' || p === 'nade') { if (this.go(this.nav.nodeAt(c.x + c.vx * .6, c.y, c.z + c.vz * .6), .15)) { this.goal = { kind: 'chase', until: now + 5 }; return; } } if (p === 'flank') { if (this.go(this.nav.nodeAt(c.x, c.y, c.z), 3.2)) { this.goal = { kind: 'flank', until: now + 9 }; return; } } this.path = null; this.goal = { kind: 'hold', until: now + r.range(1.4, 3.8) * (1 + T.camp) }; return;
    }
    if (hurt && this.goal?.kind !== 'heal' && k.sense > .3 && it.danger[s.tac] > .25 && !this.urgent()) { if (this.toCover(null, 5)) { this.goal = { kind: 'heal', until: now + 3.5 }; return; } }
    if (this.fetch(c, age, hurt)) return;
    if (this.avenge(c, age, hurt)) return;
    if (this.volunteer(c, age, hurt)) return;
    if (this.coverMate(c, age, hurt)) return;
    if (m.big && !(c && c.vis) && !this.urgent() && this.spread()) return;
    // a noise close by is worth checking
    const a = this.alert; if (a && !a.used && now - a.t < 1.5 && a.w > .75 && this.goal?.kind !== 'chase' && !this.urgent() && !(a.kind !== 'hurt' && this.bound(dist2(a.x, a.z, s.x, s.z)))) { a.used = true; const d = dist2(a.x, a.z, s.x, s.z); if (d < 20 && r.chance(.25 + T.aggr * .55) && a.kind !== 'hurt') { if (this.go(this.nav.nodeAt(a.x, a.y, a.z), .8)) { this.goal = { kind: 'check', until: now + 5 }; return; } } else if (d < 26) { if (a.kind === 'hurt' && k.sense > .35 && this.toCover({ x: a.x, y: a.y, z: a.z }, 5)) { this.goal = { kind: 'heal', until: now + 2 }; return; } this.path = null; this.goal = { kind: 'hold', until: now + r.range(.8, 2.2) }; return; } }
    if (now > this.nadeT && r.chance(.12 * T.nade) && !this.urgent()) { const t = this.nadeSpot(); if (t && this.planNade(t.x, t.y, t.z)) return; }
    if (!this.goal || now > this.goal.until || (this.goal.kind !== 'hold' && this.goal.kind !== 'post' && this.goal.kind !== 'heal' && !this.path) || this.goal.gone?.()) this.chooseGoal();
    else if (this.goal.obj && r.chance(.08)) { const b = this.bestObjective(); if (b && b.o.ref !== this.goal.obj.ref && b.v > this.goal.v * 1.6) this.chooseGoal(); }
  }
  // ---- playing it together ----
  // a friend just died close by: whoever is best placed goes for the one who did it, at most two of them, before he can reload or hide
  avenge(c, age, hurt) {
    const q = this.trade, m = this.m, s = this.s, now = m.time; if (!q || now < q.t) return false; this.trade = null; if (now - q.t > 2.5 || !q.e.alive || hurt || c && age < 1.5 || this.carrier() || this.urgent() || this.goal?.save) return false; const d = dist2(s.x, s.z, q.x, q.z); if (d > 48 || this.bound(d)) return false; let on = 0; for (const p of m.mates(s)) if (p !== s && p.alive && p.bot?.goal?.after === q.e) on++; if (on > 1) return false;
    if (s.g.cls === 'Sniper' && d > 14) { this.lookToward(q.x, q.y + 1.3, q.z); this.lookT = 1.2; return false; } if (!this.go(this.nav.nodeAt(q.x, q.y, q.z), .5 + this.k.sense * .5)) return false; m.intel[s.team].claims.delete(this.id); this.goal = { kind: 'chase', after: q.e, until: now + 5, gone: () => !q.e.alive }; return true;
  }
  // a friend is kneeling over somebody: one other person watches the way in. And a patient one leaves an enemy lying where he fell, and waits for his friends
  coverMate(c, age, hurt) {
    const m = this.m, s = this.s, now = m.time, T = this.T, r = this.r; if (!m.mode.rescue || m.rs !== 'live' || now < (this.covT || 0) || hurt || c && age < 2.5 || this.carrier() || this.urgent() || this.goal?.save || this.goal?.cov || ['plant', 'grab', 'defuse'].includes(this.goal?.obj?.kind)) return false; this.covT = now + r.range(.8, 1.4);
    const sit = (o, until, gone) => { const t = this.guardSpot(o); if (t < 0 || !this.go(this.nav.t[t], .7)) return false; this.goal = { kind: 'guard', cov: o.key, obj: o, v: 1.2, until, post: true, gone }; return true; };
    for (const p of m.mates(s)) { if (p === s || !p.alive || dist2(p.x, p.z, s.x, s.z) > 22) continue; const o = p.bot ? p.bot.goal?.save && p.bot.goal.obj.ref : p.reviving; if (!o || !(dist2(p.x, p.z, o.x, o.z) <= 7) || m.mates(s).some(q => q !== s && q.alive && q.bot?.goal?.cov === p)) continue; if (r.chance(.35 + T.team * .6)) return sit({ kind: 'escort', key: p, x: o.x, y: o.y, z: o.z, r: 7, ref: o }, now + 6, () => !p.alive || !m.tags.includes(o)); }
    if (m.mode.rescue === 'revive' && r.chance(T.camp * .5)) for (const g of m.tags) if (g.team !== s.team && now - g.t < 14 && dist2(g.x, g.z, s.x, s.z) < 26 && !m.mates(s).some(q => q !== s && q.alive && q.bot?.goal?.cov === g)) return sit({ kind: 'def', key: g, x: g.x, y: g.y, z: g.z, r: 14, ref: g }, now + r.range(6, 12), () => !m.tags.includes(g));
    return false;
  }
  // ---- dog tags ----
  // your own kill is yours to pick up, unless it is far away or somebody is watching it. Then a friend's kill nearby, and tags of your own side before they get them
  fetch(c, age, hurt) {
    const m = this.m, s = this.s, now = m.time, T = this.T, k = this.k, md = m.mode; if (!m.tags.length || md.finish || md.rescue === 'revive' || md.rounds && !md.rescue || md.rounds && m.rs !== 'live' || now < (this.tagT || 0) || this.goal?.fetch || this.goal?.save || c && c.vis || this.carrier() || this.flagman()) return false; this.tagT = now + this.r.range(.2, .45);
    if (['plant', 'defuse', 'grab'].includes(this.goal?.obj?.kind)) return false; const it = m.intel[s.team]; let b = null, bv = 1e9; const reach = (s.g.cls === 'Sniper' ? 16 : 25) + T.obj * 16 + T.aggr * 6;
    for (const t of m.tags) {
      if (md.rounds && t.team === s.team) continue; const d = dist2(s.x, s.z, t.x, t.z), mine = t.by === s, near = mine ? 1.25 : 1; if (d > reach * near || now - t.t < k.react) continue; if (hurt && d > 5) continue; if (c && age < (d < 7 ? .5 : 1.2)) continue;
      let taken = false; for (const [id, q] of it.claims) { const p = m.soldiers[id]; if (id !== this.id && q.ref === t && p.alive && p.bot?.goal?.fetch && dist2(p.x, p.z, t.x, t.z) < d + 4) taken = true; } if (taken) continue; if (!mine && t.by?.bot && t.by.team === s.team && t.by.alive && now - t.t < 3 && d > 6 && dist2(t.by.x, t.by.z, t.x, t.z) < 20) continue;
      const risk = it.danger[m.nav.tacAt(t.x, t.y, t.z)] || 0, nerve = .35 + T.aggr * .35 + T.obj * .45 + (now - t.t) * .04 + (d < 6 ? .4 : 0) + (mine ? .5 + T.aggr * .5 : 0) - (md.rounds ? .25 : 0); if (risk > nerve) { if (this.smokeFor(t, d)) return true; continue; } const v = d * (mine ? .4 : t.team === s.team && d > 8 ? 1.4 : 1) + (mine && now - t.t < 4 ? -6 : 0) + risk * 8 + Math.abs(t.y - s.y) * 2; if (v < bv) { bv = v; b = t; }
    }
    if (!b) return false; const o = { kind: 'tag', x: b.x, y: b.y, z: b.z, r: .8, w: 1.2, slots: 1, ref: b }; if (!this.go(this.nav.nodeAt(b.x, b.y, b.z), .4)) { this.tagT = now + 3; return false; } this.man = null; it.claims.set(this.id, o); this.goal = { kind: 'obj', fetch: true, obj: o, v: 5, until: now + 14 }; return true;
  }
  // ---- picking friends back up ----
  // already on the way: see it through, unless a fight starts or the body is a death trap
  rescuing(c, age) {
    const g = this.goal, o = g?.obj, s = this.s, m = this.m; if (!o || !g.save && !g.fetch) return false; if (!m.tags.includes(o.ref) || m.time > g.until) { this.goal = null; this.path = null; return false; } if (o.ref.live) { o.x = o.ref.x; o.y = o.ref.y; o.z = o.ref.z; } const d = dist2(s.x, s.z, o.x, o.z), near = d < 2.6; if (o.ref.live && (m.mode.finish || m.mode.coop)) return true; if (c && !near && d > 9 && age < 1.2 && c.handled !== c.seenT) return false; if (c) c.handled = c.seenT;
    if (!near && s.hp * 100 / s.maxHp < 45 && m.time - s.hurtT < 2) { this.goal = null; this.saveT = m.time + 3; m.intel[s.team].claims.delete(this.id); return false; } m.intel[s.team].claims.set(this.id, o); if (!this.path && d > 2.6) { if ((g.miss = (g.miss || 0) + 1) > 6 || !this.beside(o, .3)) { this.goal = null; this.saveT = m.time + 6; return false; } } return true;
  }
  // somebody is down. The closest free friend goes, sooner when it looks safe, sooner still when there are few left standing
  // the only one left, with friends on the ground: getting one of them up beats everything, the EMP included
  last() { const m = this.m, s = this.s; return !m.big && m.mode.rescue === 'revive' && m.rs === 'live' && m.bomb?.state !== 'armed' && m.tags.some(t => t.team === s.team) && !m.mates(s).length; }
  volunteer(c, age, hurt, now_) {
    const m = this.m, s = this.s, now = m.time, T = this.T, k = this.k, it = m.intel[s.team]; if (!m.mode.rescue || !m.tags.length || m.rs !== 'live' || now < (this.saveT || 0) || this.goal?.save) return false; const cry = m.big && m.tags.some(t => t.call && t.team === s.team && (t.owner.human || t.owner.net) && m.mode.saves(m, s, t)); if (hurt && !this.last() && !cry || c && age < (this.last() ? .9 : cry ? .5 : 1.6) && !m.tags.some(t => t.live && t.team === s.team && m.mode.coop)) return false; const last = this.last(); this.saveT = now + this.r.range(.25, .6); const g = this.goal?.obj; if (!last && (this.carrier() || g?.kind === 'defuse' || g?.kind === 'grab' && !(m.tags.some(t => t.team === s.team && dist2(t.x, t.z, s.x, s.z) < 9)))) return false; const M = m.mates(s).filter(p => p !== s && p.alive);
    const busy = m.mode.id === 'cyber' && m.bomb?.state === 'carried' && m.bomb.team === s.team && g?.kind === 'escort'; let b = null, bv = 1e9; for (const t of m.tags) { if (t.team !== s.team || m.big && !m.mode.saves(m, s, t)) continue; let taken = false; for (const [id, q] of it.claims) if (id !== this.id && q.ref === t && m.soldiers[id].alive && m.soldiers[id].bot?.goal?.save && !(t.live && dist2(m.soldiers[id].x, m.soldiers[id].z, t.x, t.z) > dist2(s.x, s.z, t.x, t.z) + 8)) taken = true; if (taken) continue; if (now_ && !(t.live && (t.owner.human || t.owner.net || m.mode.coop || m.mode.id === 'vip' && m.vip.who === t.owner))) continue; const d = dist2(s.x, s.z, t.x, t.z), wait = now - t.t, you = t.owner.human || t.owner.net || m.mode.id === 'vip' && m.vip.who === t.owner; if (d > (last ? 120 : busy && !you ? 12 : t.call ? 80 : 60) || wait < lerp(1.6, .7, k.sense)) continue; if (wait < (you ? 3 : 7) && M.some(p => p.bot && !p.bot.goal?.save && !p.bot.carrier() && dist2(p.x, p.z, t.x, t.z) < d - 5)) continue;
      const risk = it.danger[m.nav.tacAt(t.x, t.y, t.z)] || 0, nerve = .3 + T.aggr * .25 + T.obj * .35 + T.team * .35 + wait * .07 + (M.length < 3 ? .3 : 0) + (last ? wait * .03 - .25 : you ? t.call ? 1.5 : .8 : 0) + (t.live && m.mode.coop ? 1.5 + wait * .3 : 0); if (risk > nerve) { if (this.smokeFor(t, d)) return true; continue; } const v = d + risk * (last ? 26 : 14) - (you ? 26 : 0); if (v < bv) { bv = v; b = t; } }
    if (!b && last && !(c && c.vis)) { // too hot: stay out of sight near them until it cools down
      this.saveT = now + 1.2; if (this.goal?.lurk && now < this.goal.until) return true; const t = this.nearSpot(s.x, s.y, s.z, 11); if (t >= 0 && this.go(this.nav.t[t], 1.8)) { this.goal = { kind: 'post', lurk: true, until: now + 7, post: true, st: 1 }; return true; } }
    if (!b) return false; const o = { kind: b.body ? 'revive' : 'tag', x: b.x, y: b.y, z: b.z, r: .8, w: 1.2, slots: 1, ref: b }; if (!this.beside(b, last ? 1.8 : .45)) { this.saveT = now + 4; return false; } this.man = null; b.by2 = s; it.claims.set(this.id, o); this.goal = { kind: 'obj', save: true, obj: o, v: 9, until: now + (b.call ? 35 : 25) }; return true;
  }
  // somebody is bleeding out and this one is going for them: run, shoot whatever is in the way while running, and get them up under fire if there is no time to wait
  dash(c, dt) {
    const s = this.s, m = this.m, now = m.time, g = this.goal, t = g.obj.ref, v = t.owner, i = s.in; if (!m.tags.includes(t) || now > g.until || !v?.down || s.flashT > .8) { if (s.flashT <= .8) { this.goal = null; this.path = null; } return false; } const o = g.obj; o.x = t.x; o.y = t.y; o.z = t.z; m.intel[s.team].claims.set(this.id, o);
    const d = dist2(s.x, s.z, o.x, o.z), left = v.down.t - d / 4.6 - (m.mode.LIFT || 4), vis = c && c.vis, e = vis ? dist2(c.x, c.z, s.x, s.z) : 99; if (left > 9 && e < 9 && d > 3 && !(s.hp > s.maxHp * .7 && v.down.t < 20)) return false; if (left < -3 && d > 12) { this.goal = null; this.saveT = now + 8; return false; }
    this.man = null; const got = d < 2.5 && Math.abs(s.y - o.y) < 2.65 && inReach(m.world, s.x, s.y, s.z, o); g.by = got ? (g.by || 0) + dt : 0; { const L = got ? 0 : this.path ? this.path.length - this.pi + d * .2 : 500 + d; if (g.len === undefined || L < g.len - .5 || Math.abs(L - g.len) > 12) { g.len = L; g.go = now; } if (!got && now - g.go > 3.5) { this.goal = null; this.path = null; this.saveT = now + 6; m.intel[s.team].claims.delete(this.id); return false; } }
    if (got && (d < 1.5 || g.by > .5)) { i.want = 1; g.until = Math.max(g.until, now + 5); if (vis && e < 6 && left > 4 && !(v.down.prog > .4)) return false; i.use = true; if (vis) this.aimTarget(c, dt); else this.aimAt(this.gaze.yaw, this.gaze.pitch, dt, .6); return true; }
    if (!this.path || g.at && dist2(g.at.x, g.at.z, o.x, o.z) > 1.2) { if (now > (g.re || 0)) { g.re = now + .5; g.at = { x: o.x, z: o.z }; if (!this.beside(o, .2) && (g.miss = (g.miss || 0) + 1) > 6) { this.goal = null; this.saveT = now + 5; return false; } } }
    i.want = 0; const up_ = this.path && (this.types[this.pi] === CLIMB || this.types[this.pi] === VAULT || this.types[this.pi] > DROP || this.types[this.pi + 1] === CLIMB || this.types[this.pi + 1] > DROP), run = !vis || e > 16 || left < 3 || up_; this.gazeAlong(dt); if (this.path) { if (this.follow(dt, 1, run)) this.path = null; } else if (d > .2) this.moveDir(o.x - s.x, o.z - s.z, 1);
    if (vis && !run) { const q = this.aimTarget(c, dt); i.ads = q > 9; i.sprint = false; this.trigger(c, q, dt); } else this.aimAt(this.gaze.yaw, this.gaze.pitch, dt, .9); return true;
  }
  // the way to somebody who may be lying on a crate or a ledge: to them, or else to the closest place they can be reached from
  beside(o, care) {
    const n = this.nav, w = this.m.world, a = n.nodeAt(o.x, o.y, o.z); if (a >= 0 && Math.abs(n.y[a] - o.y) < .5 && this.go(a, care)) return true; const L = []; for (let r = .6; r < 2.5; r += .6) for (let k = 0; k < 10; k++) { const x = o.x + Math.cos(k * .628) * r, z = o.z + Math.sin(k * .628) * r; for (const y of [o.y, o.y - 1, o.y - 1.8, o.y - 2.5, o.y + 1]) { const q = n.nodeAt(x, y, z); if (q >= 0 && Math.abs(n.y[q] - o.y) < 2.65 && !L.some(e => e[1] === q) && inReach(w, n.x[q], n.y[q], n.z[q], o)) L.push([dist2(n.x[q], n.z[q], o.x, o.z) + Math.abs(n.y[q] - o.y) * .6, q]); } } L.sort((p, q) => p[0] - q[0]);
    for (const [, q] of L.slice(0, 5)) if (this.go(q, care)) return true; return false;
  }
  smokeFor(t, d) { const s = this.s; if (s.lo.tactical !== 'smoke' || !(s.nTac > 0) || d < 7 || d > 28 || this.k.sense < .3 || this.m.time < (this.smkT || 0)) return false; this.smkT = this.m.time + 5; return this.planNade(t.x, t.y, t.z, 'tactical'); }
  // hands, eyes and head. The last one standing against a crowd has nothing to lose: `up` is how far he rises above himself
  edge(up) { const [a, b, c] = this.abc.slice(0, 3).map(v => Math.min(1, v + up)), nerve = this.abc[3]; this.up = up; this.k = { react: lerp(.52, .26, a), turn: lerp(230, 620, b) * DEG, acc: lerp(1500, 6200, b) * DEG, gain: lerp(6.5, 14.5, b), noise: lerp(1.55, .26, a) * DEG, lag: lerp(.24, .085, a), recoil: lerp(.62, .97, b), head: lerp(.03, .26, a), sense: lerp(.25, 1, c), moves: lerp(.1, 1, c), trigger: lerp(2.6, 1.35, a), click: lerp(4, 7.8, b), nerve }; }
  // what somebody is like is a habit, not a rule: numbers, the clock, the score and how the last minute went all bend it, and everybody takes what is offered. `base` is the habit, T is what it is right now
  get T() { return this.now9 || this.base; } set T(v) { this.base = v; this.now9 = null; this.moodT = 0; }
  mood() {
    const m = this.m, s = this.s, now = m.time; if (now < (this.moodT || 0)) return; this.moodT = now + .6 + (this.id % 5) * .07; if (m.big || m.mode.coop || s.foe || s.extra || m.mode.id === 'boogey') return; const B = this.base, left = [0, 0]; for (const q of m.soldiers) if (q.alive && !q.down && !q.extra) left[q.team]++;
    const a = left[s.team], e = left[1 - s.team], one = !!m.mode.norespawn && m.rs !== 'over'; const alone = one && m.rs === 'live' && a === 1 && e > 2 && s.alive; if (alone !== !!this.up) this.edge(alone ? m.rng.chance(.14) ? .45 : .12 : 0); let p = 0; this.shut = one && e > 0 && a > 1 && (e === 1 || a >= e * 3); if (one && e > 0) p += clamp((a - e) * .16, -.3, .55); if (this.shut) p = Math.max(p, .7);
    if (!one && m.limit) { const d = (m.score[1 - s.team] - m.score[s.team]) / m.limit, late = Math.max(...m.score) / m.limit; p += clamp(d * 1.2, -.1, .3) * (.4 + late); } const form = s.life || 0; if (form > 2) p += Math.min(.2, form * .04); if (s.hp < s.maxHp * .4) p -= .25; p *= .75 + this.k.sense * .35;
    this.now9 = Math.abs(p) < .03 ? null : { ...B, aggr: clamp(B.aggr + p * .7, .05, 1), camp: clamp(B.camp - p * (p > 0 ? .95 : .5), .02, .9), flank: clamp(B.flank + (this.shut ? .25 : 0), 0, 1), team: clamp(B.team + Math.abs(p) * .3, 0, 1), obj: clamp(B.obj + (one ? 0 : Math.max(0, p) * .5), 0, 1) };
  }
  // hardly anybody left over there, and plenty of us: nobody sits in a corner now. They close in from all sides, on where he was last seen or where he most likely is, and one stays with the job
  close(B) {
    const m = this.m, s = this.s, n = this.nav, r = this.r, now = m.time, it = m.intel[s.team]; if (!this.shut || m.bomb?.state === 'armed' && m.bomb.team === s.team) return false; const o = B?.o; if (o && (o.only === s || ['defuse', 'grab', 'revive', 'tag'].includes(o.kind))) return false; if (o && o.kind === 'def' && !m.mates(s).some(p => p !== s && p.alive && p.bot?.goal?.obj?.kind === 'def')) return false;
    let x, y, z, got = 0; for (const [e, k] of it.known) if (e.alive && now - k.t < 9) { x = k.x; y = k.y; z = k.z; got = 1; } if (!got) { let bv = -1, bt = -1; for (let t = 0; t < n.m; t++) { let v = it.occ[t]; if (v < .002) continue; for (const p of m.mates(s)) if (p !== s && p.bot?.dest && dist2(p.bot.dest.x, p.bot.dest.z, n.tx[t], n.tz[t]) < 9) v *= .35; v = v * r.range(.6, 1.4) / (1 + dist2(s.x, s.z, n.tx[t], n.tz[t]) / 60); if (v > bv) { bv = v; bt = t; } } if (bt < 0) return false; x = n.tx[bt]; y = n.ty_[bt]; z = n.tz[bt]; }
    const far = s.g.cls === 'Sniper' || s.g.ideal > 24; let node = n.nodeAt(x, y, z); if (far && dist2(x, z, s.x, s.z) < 34) { const t = this.nearSpot(s.x + (x - s.x) * .35, s.y, s.z + (z - s.z) * .35, 9); if (t >= 0) node = n.t[t]; } it.claims.delete(this.id); if (!this.go(node, .9 + this.k.sense * .8)) return false; this.goal = { kind: 'chase', until: now + (got ? 4 : 9), shut: 1 }; return true;
  }
  // the match is decided at the objective, not by kills. Whoever has a job there keeps going, and shoots on the way: nobody drops it because somebody ran behind a wall
  bound(d = 99) { const g = this.goal, o = g?.obj, m = this.m; if (!o || m.mode.coop || m.big || !WORK.has(o.kind) || g.gone?.() || this.s.hp < this.s.maxHp * .3) return false; return d > (o.kind === 'def' || o.kind === 'escort' ? 14 : 7) || this.urgent(); }
  // how many of the squad are at work, and is that enough? One is always free to roam
  short() { const m = this.m, L = m.mode.crew; if (!L || m.big || this.s.red > 0) return false; let n = 0, all = 0; for (const p of m.mates(this.s)) { if (!p.alive || !p.bot) continue; all++; if (p !== this.s && p.bot.goal?.obj && WORK.has(p.bot.goal.obj.kind)) n++; } return n < Math.min(L, Math.max(1, all - 1)); }
  urgent() { const g = this.goal; return g && g.obj && ['plant', 'defuse', 'cap', 'tag', 'grab', 'revive', 'extract'].includes(g.obj.kind) && dist2(g.obj.x, g.obj.z, this.s.x, this.s.z) < 7; }
  carrier() { const m = this.m, b = m.bomb; return !!b && b.state === 'carried' && b.by === this.s || m.mode.id === 'vip' && m.vip.who === this.s || !!m.mode.carries && !m.mode.noguns && !!m.mode.holding(m, this.s); }
  flagman() { const m = this.m; return !!m.mode.noguns && !!m.mode.holding(m, this.s); } // has the flag, and no gun because of it
  commit() { const now = this.m.time; // time to plant: numbers are good, a friend is already there, or we have waited long enough
    const m = this.m, s = this.s, o = m.objectives(s.team).find(q => q.only === s); if (!o || m.mode.carries) return true; let a = 0, d = 0, near = 0; for (const q of m.soldiers) if (q.alive && !q.down) { if (q.team !== s.team) d++; else { a++; if (q !== s && dist2(q.x, q.z, o.x, o.z) < 17) near++; else if (q !== s && dist2(q.x, q.z, s.x, s.z) < 9) near += .5; } } const t = m.time - m.preT0(); if (patience(m, s)) return false; if (m.mode.id === 'vip') return near >= Math.min(2, a - 1) || d < 2 || a > d + 2 || t > 45; if (m.mode.id === 'cyber') return near >= 1 || a > d || a < 2 || d < 3 || now - (m.bomb.gotT || 0) > 8; return near > 0 || a > d + 1 || a < 3 || d < 3 || t > 24;
  }
  bestObjective() {
    const s = this.s, m = this.m, it = m.intel[s.team], list = m.objectives(s.team); let b = null, bv = -1; for (const o of list) { if (o.only && o.only !== s) continue; let n = 0; for (const [id, c] of it.claims) if (id !== this.id && c.ref === o.ref && m.soldiers[id].alive) n++; const d = dist2(o.x, o.z, s.x, s.z); let v = o.w * (.35 + this.T.obj * .9) * (n >= o.slots ? .3 : 1) / (1 + d / 38); if (o.kind === 'tag' || o.kind === 'revive') v = o.w * (d < 9 ? 1.5 : .8) * (n ? .25 : 1) / (1 + d / 14) * (.6 + this.T.obj * .5); if (o.kind === 'grab') { const hot = m.mode.id === 'cyber' ? it.danger[m.nav.tacAt(o.x, o.y, o.z)] || 0 : 0; v = o.w * (n >= o.slots ? .12 : n ? 1.1 : 1.5) / (1 + d / 70) / (1 + Math.max(0, hot - .4 - (m.time - m.preT0()) / 40) * 1.6 * this.k.sense); } if (o.only === s || o.kind === 'defuse') v *= 3; v *= this.r.range(.8, 1.2); if (v > bv) { bv = v; b = o; } } return b ? { o: b, v: bv } : null;
  }
  chooseGoal() {
    if (this.s.lead9 && !this.m.big && tail(this)) return;
    if (this.m.mode.goal) { this.m.intel[this.s.team].claims.delete(this.id); if ((!this.m.orderFor?.(this.s) || this.m.orders[this.s.team]?.kind === 'roam') && this.m.mode.goal(this.m, this)) return; }
    const s = this.s, m = this.m, n = this.nav, r = this.r, T = this.T, it = m.intel[s.team], now = m.time; const was = this.goal, onWay = this.path && was?.obj && this.pi < this.path.length - 3 && this.dest; it.claims.delete(this.id); if (!onWay) this.seed = r.chance(.5) ? r.int(1, 1e6) : this.seed;
    if (this.carrier()) { // let the others open the site, then go and do not stop
      const o = m.objectives(s.team).find(q => q.only === s); if (o) { if (!this.commit()) { const t = this.nearSpot(s.x + (o.x - s.x) * .22, s.y, s.z + (o.z - s.z) * .22, 7); if (t >= 0 && this.go(n.t[t], 1)) { this.goal = { kind: 'post', until: now + 2.5, post: true, st: 0 }; return; } } const a = r.next() * 6.28; let nd = n.nodeAt(o.x + Math.cos(a), o.y, o.z + Math.sin(a)); if (dist2(n.x[nd], n.z[nd], o.x, o.z) > 1.8) nd = n.nodeAt(o.x, o.y, o.z); it.claims.set(this.id, o); if (this.go(nd, 1)) { this.goal = { kind: 'obj', obj: o, v: 9, until: now + 30, gone: () => m.bomb ? m.bomb.state !== 'carried' : !m.objectives(s.team).some(q => q.only === s && q.ref === o.ref) }; return; } } }
    if (this.flagman()) { const own = m.map.flags[s.team ? 2 : 0], there = dist2(s.x, s.z, own.x, own.z) < 15, hot = it.danger[s.tac ?? 0] > .5, t = there && !hot ? this.nearSpot(s.x, s.y, s.z, 8) : this.nearSpot(own.x, own.y, own.z, 12); if (t >= 0 && this.go(n.t[t], 1.4)) { this.goal = { kind: 'post', until: now + r.range(7, 16), post: true, open: true, st: 1 }; return; } }
    if (wits(this)) return; if (sneak(this, was)) return;
    if (!this.last() && this.opening()) return;
    const B = this.bestObjective(); if (this.close(B)) return; const need = !!B && (this.T.obj > .9 && WORK.has(B.o.kind) && !m.big && !(s.red > 0) || this.short()); if (this.wary && !need && (this.lull || 0) < now && now > m.preT0() + 2.5 && !this.urgent() && !(B && (B.o.only === s || B.o.kind === 'defuse' || B.o.kind === 'revive')) && r.chance(.75 + T.camp * .4)) { this.lull = now + 9; const t = this.nearSpot(s.x, s.y, s.z, 7); if (t >= 0 && this.go(n.t[t], 1)) { this.goal = { kind: 'post', until: now + r.range(5, 13) * (.6 + T.camp), post: true, st: r.chance(.6) ? 1 : 0 }; return; } }
    let roam = (.42 + T.aggr * .25 - T.obj * .1) * (this.wary ? .72 : 1); if (m.mode.id === 'tdm' || m.mode.id === 'redline') roam = .8; if (s.red > 0 && s.red < 18) roam = 2;
    // the player's orders
    const od = m.orders[s.team]; if (od && od.kind !== 'roam' && now < od.until) { const h = od.by; const tx = od.kind === 'follow' && h?.alive ? h.x : od.x, ty = od.kind === 'follow' && h?.alive ? h.y : od.y, tz = od.kind === 'follow' && h?.alive ? h.z : od.z; const t = this.nearSpot(tx, ty, tz, od.kind === 'follow' ? 6 : 5); if (t >= 0 && this.go(n.t[t], .5)) { this.goal = { kind: 'order', until: now + (od.kind === 'follow' ? 3 : 6), post: od.kind !== 'follow' }; return; } }
    if (!(B && (B.o.only === s || ['defuse', 'grab', 'revive'].includes(B.o.kind))) && !this.urgent() && !need && !m.mode.coop && hunt(this)) return;
    if (B && (need || B.v > roam * r.range(.35, .9))) {
      const o = B.o; it.claims.set(this.id, o); if (onWay && was.obj.ref === o.ref && was.obj.kind === o.kind && dist2(this.dest.x, this.dest.z, o.x, o.z) < (o.kind === 'def' || o.kind === 'escort' ? o.r + 5 : Math.max(1, o.r))) { this.goal = { ...was, obj: o, v: B.v, until: now + (o.ref.st ? 3 : 10) }; return; } if (o.kind === 'def' || o.kind === 'escort') { const t = this.guardSpot(o); if (t >= 0 && this.go(n.t[t], .7)) { this.goal = { kind: 'guard', obj: o, v: B.v, until: now + (o.ref.st ? r.range(2.5, 5) : r.range(9, 18)), post: true, gone: () => !m.objectives(s.team).some(q => q.ref === o.ref && q.kind === o.kind) }; return; } }
      const a = r.next() * 6.28, q = o.r * .55 * Math.sqrt(r.next()); let nd = n.nodeAt(o.x + Math.cos(a) * q, o.y, o.z + Math.sin(a) * q); if (dist2(n.x[nd], n.z[nd], o.x, o.z) > o.r) nd = n.nodeAt(o.x, o.y, o.z); if (this.go(nd, o.kind === 'tag' || o.kind === 'revive' ? .25 : .7)) { this.goal = { kind: 'obj', obj: o, v: B.v, until: now + 22, gone: () => !m.objectives(s.team).some(z => z.ref === o.ref && z.kind === o.kind) }; return; }
    }
    // otherwise pick ground: spots that look onto where they probably are, suited to this gun and temper
    let best = -1, bv = -1e9; const ideal = s.g.ideal, close = T.aggr; const mates = m.mates(s);
    for (let q = 0; q < 34; q++) {
      const t = r.int(0, n.m - 1); if (n.ty_[t] > .3 && n.adj[t].length < 3) continue; const d = dist2(n.tx[t], n.tz[t], s.x, s.z); if (d < 6) continue; let v = 0, cov = 0; const l = n.visList[t]; for (let j = 0; j < l.length; j++) { const o = it.occ[l[j]]; if (o < .004) continue; const e = dist2(n.tx[l[j]], n.tz[l[j]], n.tx[t], n.tz[t]); v += o * Math.exp(-Math.pow((e - ideal) / (ideal * .7 + 5), 2)); if (!n.seesLow(l[j], t)) cov += o; }
      v = v * (.9 + close * .6) + cov * (.5 + T.camp) + it.occ[t] * close * 1.6; v -= n.expo[t] * (.55 + T.camp * .8 + this.k.sense * .4); v -= d / 58; if (n.hi[t]) v += (this.shyT > now || it.danger[t] > .3 ? -2 : 0) + T.flank * .3 + T.camp * .25 + (ideal > 24 ? .4 : 0) - .1; for (const p of mates) { const b = p.bot?.dest; const e = b ? dist2(b.x, b.z, n.tx[t], n.tz[t]) : dist2(p.x, p.z, n.tx[t], n.tz[t]); if (e < 7) v -= .5 * (1 - T.team * .6); else if (e < 16) v += T.team * .22; } for (const u of this.visited) if (dist2(u.x, u.z, n.tx[t], n.tz[t]) < 8) v -= .35; if (T.flank > .7) v += Math.abs(n.tz[t]) / m.map.size.z * .5; v += r.next() * .3; if (v > bv) { bv = v; best = t; }
    }
    if (best < 0) best = r.int(0, n.m - 1); this.visited.push({ x: n.tx[best], z: n.tz[best] }); if (this.visited.length > 4) this.visited.shift(); if (this.go(n.t[best], .35 + T.flank * 1.4 + this.k.sense * .5)) this.goal = { kind: 'roam', until: now + 20, post: true }; else this.goal = null;
  }
  // One life: nobody sensible sprints into the middle together. One goes for the prize, a hothead goes with him, and the rest take an angle on their own side first and let the other squad come
  opening() {
    const m = this.m, s = this.s, r = this.r, T = this.T, now = m.time, id = m.mode.id; if (!m.mode.rounds || !m.mode.norespawn || id === 'boogey') return false; if (this.opR !== m.round) { this.opR = m.round; this.opAt = m.preT0() + (id === 'cyber' ? 22 : 14) * r.range(.55, 1.35) * (.6 + T.camp * .8 - T.aggr * .25); this.home = { x: s.x, y: s.y, z: s.z }; }
    if (now > this.opAt) return false; const team = m.soldiers.filter(p => p.team === s.team && p.alive && p.bot), go = p => p.bot.T.aggr + p.bot.T.obj * .6 + p.id * .001, best = team.reduce((a, p) => go(p) > go(a) ? p : a, s); if (id === 'cyber' && best === s || T.aggr > .9 && r.chance(.5)) { this.opAt = 0; return false; }
    const f = m.map.flags[1], u = r.range(.22, .5), px = this.home.x + (f.x - this.home.x) * u + r.range(-7, 7), pz = this.home.z + (f.z - this.home.z) * u + r.range(-7, 7); const t = this.nearSpot(px, this.home.y, pz, 8); if (t < 0 || !this.go(this.nav.t[t], 1.2)) return false; this.goal = { kind: 'post', until: this.opAt, post: true, open: true, st: r.chance(.5) ? 1 : 0 }; return true;
  }
  nearSpot(x, y, z, R) { const n = this.nav, here = n.comp ? n.nodeFrom(this.s.x, this.s.y, this.s.z) : -1; let b = -1, bv = 1e9; for (let i = 0; i < n.m; i++) { const d = dist2(n.tx[i], n.tz[i], x, z); if (d > R || Math.abs(n.ty_[i] - y) > 2 || n.comp && !n.joined(n.t[i], here)) continue; let v = n.expo[i] * 6 + this.r.next() * 4 + (d < 1.5 ? 4 : 0); for (const p of this.m.mates(this.s)) if (p.bot?.dest && dist2(p.bot.dest.x, p.bot.dest.z, n.tx[i], n.tz[i]) < 2.5) v += 6; if (v < bv) { bv = v; b = i; } } return b; }
  // a place to put a gun that stands by itself: a wide view ahead, a wall behind it, and not in anybody's way. Go there, turn to face it, then it is ready to go down
  nest() {
    const s = this.s, n = this.nav, m = this.m, now = m.time, it = m.intel[s.team], C = 1.15; let N = this.nestAt;
    const view = (t, yaw) => { let v = 0; for (const j of n.visList[t]) { const dx = n.tx[j] - n.tx[t], dz = n.tz[j] - n.tz[t], d = Math.hypot(dx, dz); if (d < 2.5 || d > 32) continue; v += (Math.abs(wrap(Math.atan2(-dx, -dz) - yaw)) < C ? 1 : -.45) * (d > 7 ? 1 : .35) * (1 + Math.min(4, it.occ[j] * 12)); } return v; };
    if (!N || now > N.t) {
      const tries = (N?.tries || 0) + 1, t0 = s.tac ?? n.tacAt(s.x, s.y, s.z), w = m.world; let b = -1, by = 0, bv = 8; for (let t = 0; t < n.m; t++) { const d = dist2(n.tx[t], n.tz[t], s.x, s.z); if (d > 13 || Math.abs(n.ty_[t] - s.y) > 3 || !m.joins(t) || throat(m, t)) continue; for (let k = 0; k < 12; k++) { const a = k * PI / 6, x = n.tx[t] - Math.sin(a) * 1.2, z = n.tz[t] - Math.cos(a) * 1.2; let v = view(t, a) - d * .5; if (v <= bv || !w.free(x, w.floor(x, n.ty_[t] + .3, z, .2, .5), z, .45, 1.1) || !w.clear(n.tx[t], n.ty_[t] + 1, n.tz[t], x, n.ty_[t] + .7, z)) continue; if (m.things.some(o => (o.kind === 'sentry' || o.kind === 'nadegun') && o.team === s.team && dist2(o.x, o.z, x, z) < 9)) continue; bv = v; b = t; by = a; } }
      if (b < 0) { this.nestAt = { t: now + 6, none: 1, tries }; return false; } N = this.nestAt = { node: n.t[b], x: n.tx[b], z: n.tz[b], yaw: by, t: now + 14, tries }; if (dist2(N.x, N.z, s.x, s.z) > .7 && !this.go(N.node, 1)) { N.none = 1; return false; } this.goal = { kind: 'post', nest: true, st: 0, until: N.t };
    }
    if (N.none) return false; if (dist2(N.x, N.z, s.x, s.z) > .9) { if (!this.path && !this.go(N.node, 1)) N.t = 0; return false; } this.gaze.yaw = N.yaw; this.gaze.pitch = 0; this.lookT = .6; if (Math.abs(wrap(s.yaw - N.yaw)) > .2) return false; this.nestAt = null; return true;
  }
  // waiting is done beside a door, not in it
  clearDoor(g) { const s = this.s, n = this.nav, t = s.tac ?? -1; if (g.out || g.shop || g.nest || t < 0 || dist2(n.tx[t], n.tz[t], s.x, s.z) > 1.3 || !throat(this.m, t)) return false; g.out = true; let b = -1, bd = 7; const near = new Set(n.adj[t]); for (const a of n.adj[t]) for (const q of n.adj[a]) near.add(q); for (const j of near) { const d = dist2(n.tx[j], n.tz[j], s.x, s.z); if (d < bd && d > .8 && Math.abs(n.ty_[j] - s.y) < 1 && !throat(this.m, j)) { bd = d; b = j; } } return b >= 0 && this.go(n.t[b], .5); }
  // somebody of ours wants through
  makeWay(dx, dz, t = .8) { const s = this.s, w = this.m.world, ok = (x, z) => w.free(s.x + x * .7, s.y + .4, s.z + z * .7, .34, 1.2); const c = [[-dz, dx], [dz, -dx], [dx, dz], [dx - dz, dz + dx], [dx + dz, dz - dx]].find(q => ok(...q)) || [dx, dz]; this.way = { x: c[0], z: c[1], t: this.m.time + t }; }
  guardSpot(o) { // somewhere that sees the thing, has cover, and is not where a friend already sits
    const n = this.nav, it = this.m.intel[this.s.team], ot = n.tacAt(o.x, o.y, o.z); let b = -1, bv = -1e9; for (let i = 0; i < n.m; i++) { const d = dist2(n.tx[i], n.tz[i], o.x, o.z); if (d > o.r + 6) continue; let v = n.sees(i, ot) ? 1.2 : 0; v -= n.expo[i] * 1.3; v -= Math.abs(d - Math.min(o.r, this.s.g.ideal * .8)) * .05; let c = 0; for (const j of n.visList[i]) if (it.occ[j] > .01 && !n.seesLow(j, i)) c += it.occ[j]; v += Math.min(1, c) * .8; for (const p of this.m.mates(this.s)) { const e = p.bot?.dest || p; if (dist2(e.x, e.z, n.tx[i], n.tz[i]) < 4) v -= .9; } if (throat(this.m, i)) v -= 1.5; v += this.r.next() * .6; if (v > bv) { bv = v; b = i; } } return b;
  }
  go(node, care = .5) { if (this.m.big) return this.goFar(node, care); this.m.heavy = 1; const s = this.s, n = this.nav, a = n.nodeFrom(s.x, s.y, s.z), it = this.m.intel[s.team]; this.path = null; this.off = 0; this.st = 0; if (node < 0 || a < 0) return false; if (a === node) { this.path = [a]; } else { const D = DNG; const k = care * (.4 + this.k.sense) * (this.wary && this.m.mode.id !== 'boogey' ? 5 : 1); for (let i = 0; i < n.m; i++) D[i] = Math.min(4, it.danger[i]) * k; n.shy = this.bold(); this.path = n.path(a, node, D, this.seed, .9); n.shy = 0; } if (!this.path) return false; this.pi = Math.min(1, this.path.length - 1); this.types = this.path.map((p, i) => i ? n.linkType(this.path[i - 1], p) : WALK); this.steerT = 0; this.dest = { x: n.x[node], y: n.y[node], z: n.z[node] }; return true; }

  // big maps: the whole way in landmarks, and only the next stretch step by step
  goFar(node, care) {
    const m = this.m, n = this.nav, s = this.s, a = n.nodeFrom(s.x, s.y, s.z); if (++m.went > 2) m.heavy = 1; this.path = null; this.off = 0; this.st = 0; if (node < 0 || a < 0) return false; const F = { node, care, i: 0, list: null }; if (dist2(n.x[a], n.z[a], n.x[node], n.z[node]) > 24) { F.list = this.together(n.tac[a], n.tac[node]); if (!F.list) { this.fear(care); this.lanes(); F.list = coarse(n, n.tac[a], n.tac[node], DNG, this.seed); if (!F.list) return false; const q = s.sqo, f = q?.to; if (f && dist2(n.x[node], n.z[node], f.x, f.z) < f.r + 9) q.way = { list: F.list, t: m.time, f, seed: this.seed }; } } if (!this.leg(F, a)) return false; this.dest = { x: n.x[node], y: n.y[node], z: n.z[node] }; return true;
  }
  // one of the squad has already worked out the way to where we are all going: walk it with him
  together(a, b) {
    const n = this.nav, q = this.s.sqo, w = q?.way; if (!w || w.f !== q.to || this.m.time - w.t > 14 || dist2(n.tx[b], n.tz[b], w.f.x, w.f.z) > w.f.r + 9) return null; let i = -1, bd = 9; const L = w.list; for (let k = 0; k < L.length; k++) { const d = dist2(n.tx[L[k]], n.tz[L[k]], n.tx[a], n.tz[a]) + Math.abs(n.ty_[L[k]] - n.ty_[a]) * 3; if (d < bd) { bd = d; i = k; } } if (i < 0) return null;
    let e = L.length - 1; while (e > i && dist2(n.tx[L[e]], n.tz[L[e]], w.f.x, w.f.z) < 12) e--; this.seed = w.seed; this.m.shared = (this.m.shared || 0) + 1; return [...L.slice(i, e + 1), b];
  }
  // the ways the other squads are on already cost more, so that an army comes through every door and not in one long queue
  lanes() { const m = this.m, q = this.s.sqo, n = this.nav, D = DNG, W = this.m.lane9 ||= new Float32Array(n.m); W.fill(0); for (const p of m.squads) { if (p === q || p.team !== this.s.team || !p.way || m.time - p.way.t > 25) continue; for (const t of p.way.list) { W[t] += 1; for (const j of n.adj[t]) W[j] += .5; } } for (let i = 0; i < n.m; i++) if (W[i]) D[i] += Math.min(5, W[i] * .45); }
  fear(care) { const it = this.m.intel[this.s.team], k = care * (.4 + this.k.sense), D = DNG, C = it.crowd; for (let i = 0; i < this.nav.m; i++) D[i] = Math.min(4, it.danger[i]) * k; if (C) for (let i = 0; i < this.nav.m; i++) if (C[i] > 4) D[i] += Math.min(12, C[i] - 4) * .35;
    const q = this.m.big && this.s.sqo, W = q && this.m.map.size.z; if (W && q.lane === undefined) q.lane = q.men.some(p => p.human) ? null : LANES[this.m.squads.filter(p => p.team === q.team).indexOf(q) % 5]; /* every squad has its side of the map: two in five go round the outside */
    if (W && q.lane !== null) { const z0 = q.lane * W, tz = this.nav.tz; for (let i = 0; i < this.nav.m; i++) D[i] += Math.min(1, Math.max(0, Math.abs(tz[i] - z0) / W - .07) * 3.2) * LANE; } }
  // too many of us in one spot: whoever is not shooting finds himself another one close by, with a wall nearby and the enemy not looking in
  spread() {
    const m = this.m, s = this.s, n = this.nav, it = m.intel[s.team], C = it.crowd; if (!C || m.time < (this.sprT || 0) || !(C[s.tac] > 7)) return false; const f = s.sqo?.to; if (f && dist2(f.x, f.z, s.x, s.z) < f.r + 5 && (f.owner !== s.team || f.by === 1 - s.team)) return false; /* not off a flag we are taking */ this.sprT = m.time + this.r.range(6, 10); let b = -1, bv = C[s.tac] * .8 + 1; for (let k = 0, i = this.r.int(0, n.m - 1); k < n.m; k++, i = i + 1 === n.m ? 0 : i + 1) { const d = dist2(n.tx[i], n.tz[i], s.x, s.z); if (d > 17 || d < 5 || Math.abs(n.ty_[i] - s.y) > 2.6) continue; const v = C[i] + n.expo[i] * 3 + Math.min(3, it.danger[i]) * .8 + d * .12 + this.r.next() * 2.5; if (v < bv) { bv = v; b = i; } } if (b < 0 || !this.go(n.t[b], .8)) return false; C[b] += 1.5; this.goal = { kind: 'post', post: true, until: m.time + this.r.range(2, 4), big: 1 }; return true;
  }
  leg(F, a) {
    const n = this.nav, s = this.s; a ??= n.nodeFrom(s.x, s.y, s.z); let to = F.node, end = true; if (F.list) { const L = F.list; let g = 0, i = F.i; while (i < L.length - 1 && g < 26) { g += dist2(n.tx[L[i]], n.tz[L[i]], n.tx[L[i + 1]], n.tz[L[i + 1]]); i++; } if (i < L.length - 1) { to = n.t[L[i]]; end = false; } F.i = i; } this.fear(F.care);
    const p = a === to ? [a] : n.path(a, to, DNG, this.seed, .9, 12000); if (!p) return false; p.far = end ? null : F; this.path = p; this.pi = Math.min(1, p.length - 1); this.types = p.map((q, i) => i ? n.linkType(p[i - 1], q) : WALK); this.steerT = 0; this.st = 0; return true;
  }

  // ---------- travelling, holding, looking ----------
  travel(c, dt) {
    const s = this.s, m = this.m, now = m.time, i = s.in, it = m.intel[s.team], T = this.T, g = this.goal; i.want = 0;
    if (s.flashT > .8) { this.blindMove(dt); return; } for (const f of m.things) if (f.kind === 'fire' && dist2(f.x, f.z, s.x, s.z) < 3 && Math.abs(f.y - s.y) < 1.7) { this.moveDir(s.x - f.x + .01, s.z - f.z, 1); this.path = null; if (now > (this.fireT || 0)) { this.fireT = now + 1; this.goal = null; } return; }
    const one = this.wary, dg = it.danger[s.tac ?? 0], danger = one ? dg * 1.8 + (now > m.preT + 7 ? .12 : 0) : dg, hot = this.alert && now - this.alert.t < 2.2, calm = danger < .45 + T.aggr * .9 && !hot && now - (c ? c.seenT : -99) > 3; let moving = false, arrived = false;
    if (this.path) { const sprint = calm || (this.man && this.man.k === 'cover') || g?.kind === 'heal' || (T.aggr > .85 && now - s.hurtT > 1.5 && !(hot && this.alert.d < 12)) || s.red > 0; arrived = this.follow(dt, 1, sprint); moving = !arrived; if (arrived) { this.path = null; if (this.man) { this.man = null; if (g) g.until = Math.max(g.until, now + this.r.range(1, 2.5)); else this.goal = { kind: 'hold', until: now + this.r.range(1.2, 3) }; } else if (g?.post) this.settle(g); } }
    if (s.nTac > 0 && MEDS[s.lo.tactical] && s.hp < s.maxHp * .55 && !this.nade && !(c && c.vis) && now - s.hurtT > .3 && now > (this.medT || 0) && !s.throwing) { this.medT = now + 3; this.nade = { slot: 'tactical', yaw: s.yaw, pitch: s.pitch, t: 0, cook: 0 }; }
    if (g?.obj?.kind === 'cap' && !moving && s.lo.tactical === 'trophy' && s.nTac > 0 && now > this.mineT && !this.nade && !(c && c.vis)) { this.mineT = now + 12; this.nade = { slot: 'tactical', yaw: s.yaw, pitch: -.6, t: 0, cook: 0 }; }
    if (g?.obj?.crate && !moving) g.until = Math.max(g.until, now + .5);
    if (g?.obj && !moving) { const o = g.obj; if (o.kind === 'cap' && o.ref.owner !== s.team) { g.until = Math.max(g.until, now + 1); i.want = danger > .4 || this.k.sense > .5 ? 1 : 0; if (!this.path && dist2(s.x, s.z, o.x, o.z) > 2.9) this.go(this.nav.nodeAt(o.x, o.y, o.z), .4); } else if (o.kind === 'extract') { if (dist2(s.x, s.z, o.x, o.z) < 2.6) { i.want = 1; g.until = now + 2; } else if (!this.path && now > (this.nudgeT || 0)) { this.nudgeT = now + 1; this.go(this.nav.nodeAt(o.x, o.y, o.z), .3); } } else if (o.kind === 'plant' || o.kind === 'defuse') { i.want = 1; if (dist2(s.x, s.z, o.x, o.z) < 2.4) { const seen = c && c.vis; if (!seen) { i.use = true; g.until = now + 2; } } else if (!this.path && now > (this.nudgeT || 0)) { this.nudgeT = now + 1; this.go(this.nav.nodeAt(o.x, o.y, o.z), .3); } } }
    if (g?.obj && !this.path && (g.obj.kind === 'revive' || g.save || g.fetch)) { const o = g.obj, d = dist2(s.x, s.z, o.x, o.z); if (o.kind === 'revive' && d < 1.5) { i.want = 1; i.mx = i.mz = 0; if (!(c && c.vis)) { i.use = true; g.until = Math.max(g.until, now + 3); } } else if (d < 4 && d > .1) { this.moveDir((o.x - s.x) / d, (o.z - s.z) / d, 1); moving = true; } }
    if (g?.kind === 'post' || g?.kind === 'hold' || (g?.kind === 'guard' && !moving) || (g?.kind === 'heal' && !moving)) { i.want = g.st ?? (this.r.chance(.004) ? 1 : s.in.want); if (g.st === undefined) g.st = this.r.chance(.35 + T.camp * .4) ? 1 : 0; i.want = moving && (i.sprint || this.path && this.path.length - this.pi > 5) ? 0 : g.st; }
    if (!moving && (g?.kind === 'post' || g?.kind === 'hold' || g?.kind === 'guard') && !(c && c.vis)) this.clearDoor(g);
    // where to look
    this.lookT -= dt; const inPath = moving && s.sprinting; let sp = .5;
    if (this.alert && now - this.alert.t < 1.6 && now > (this.alert.hot || this.alert.t + this.k.react * .8) && !(inPath && this.alert.w < .9)) { const a = this.alert; if (this.lookT <= 0 || a.fresh !== a.t) { a.fresh = a.t; this.lookToward(a.x, a.y + 1.3, a.z); this.lookT = .35; } sp = a.kind === 'hurt' ? 1 : .8; if (a.kind !== 'mate' && a.d < 14) i.ads = !moving && this.T.aggr < .9; }
    else if (c && now - c.seenT < 5 && !(moving && s.sprinting)) { if (this.lookT <= 0) { this.lookToward(c.x, c.y + 1.35, c.z); this.lookT = .3; } i.ads = !moving || (now - c.seenT < 2.5 && s.g.cls !== 'Sniper'); sp = .8; }
    else if (moving && calm) this.gazeAlong(dt); else if (this.lookT <= 0) { if (g?.look && !moving && this.r.chance(g.lk ?? .65)) { this.lookToward(g.look.x, g.look.y + 1.3, g.look.z); this.lookT = this.r.range(.8, 2.2); } else this.scan(moving); }
    if (!moving && (g?.kind === 'post' || g?.kind === 'hold' || g?.kind === 'guard') && it.danger[s.tac ?? 0] > .1 && now > s.spawnT + 3) i.ads = i.ads || (this.k.sense > .3 && s.g.zoom < 60 && this.adsHold !== false);
    if (!moving && i.ads && !i.use) this.brace(); if (s.mount) { if (Math.abs(wrap(this.gaze.yaw - s.mount.yaw)) > 1.15) i.ads = false; else i.want = s.mount.st; }
    this.aimAt(this.gaze.yaw + (moving ? Math.sin(now * 1.3 + this.id) * .05 : Math.sin(now * .9 + this.id) * .025), this.gaze.pitch - s.kp * this.k.recoil, dt, sp);
  }
  brace() { const s = this.s, now = this.m.time; if (s.mount || s.ads < .7 || s.meleeT > 0 || now < (this.brT || 0)) return; this.brT = now + this.r.range(.8, 2); if (this.r.chance(.35 + this.k.sense * .5)) s.in.rest = s.in.melee = true; }
  settle(g) { // arrived somewhere worth holding, for as long as this temper has patience
    const now = this.m.time, T = this.T, s = this.s; if (g.kind === 'guard') { g.st = this.r.chance(.5) ? 1 : 0; } else if (g.open || g.lurk) { g.st = this.r.chance(.5) ? 1 : 0; } else { this.goal = { kind: 'post', until: now + this.r.range(1.2, 5) + T.camp * this.r.range(3, 16) * (this.m.mode.id === 'redline' && s.red > 0 ? .1 : 1), st: this.r.chance(.3 + T.camp * .4) ? 1 : 0 }; } this.adsHold = this.r.chance(.4 + T.camp * .5); this.lookT = 0;
    if ((s.lo.lethal === 'mine' && s.nLethal > 0 || (s.lo.tactical === 'sensor' || s.lo.tactical === 'trophy') && s.nTac > 0) && T.camp + T.obj > .55 && now > this.mineT) { this.mineT = now + 12; const back = s.yaw + PI + this.r.range(-.8, .8), k = s.lo.lethal === 'mine' && s.nLethal > 0 ? 'lethal' : 'tactical'; this.nade = { slot: k, yaw: back, pitch: k === 'lethal' ? -.5 : -.2, t: 0, cook: 0 }; }
  }
  lookToward(x, y, z) { // if a wall is in the way, watch the nearest place they could appear from instead
    const s = this.s, n = this.nav; if (!this.m.world.clear(s.x, s.eyeY, s.z, x, y, z)) { const t = s.tac ?? n.tacAt(s.x, s.y, s.z); let b = -1, bd = 1e9; for (const j of n.visList[t]) { const own = dist2(n.tx[j], n.tz[j], s.x, s.z); if (own < 1.5) continue; const d = dist2(n.tx[j], n.tz[j], x, z) + Math.abs(n.ty_[j] + 1.3 - y) * 2 + own * .12; if (d < bd) { bd = d; b = j; } } if (b >= 0) { x = n.tx[b]; y = n.ty_[b] + 1.4; z = n.tz[b]; } } this.setGaze(x, y, z);
  }
  setGaze(x, y, z) { const s = this.s, d = Math.max(.5, dist2(x, z, s.x, s.z)); this.gaze.yaw = Math.atan2(s.x - x, s.z - z); this.gaze.pitch = clamp(Math.atan2(y - s.eyeY, d), -.9, .9); }
  gazeAlong(dt) { const s = this.s, n = this.nav; if (!this.path || this.faceT === this.m.time) return; const q = this.path[Math.min(this.path.length - 1, this.pi + 9)]; if (dist2(n.x[q], n.z[q], s.x, s.z) > 1) { this.gaze.yaw = Math.atan2(s.x - n.x[q], s.z - n.z[q]); this.gaze.pitch = clamp(Math.atan2(n.y[q] - s.y, dist2(n.x[q], n.z[q], s.x, s.z)) * .6, -.5, .5); } }
  scan(moving) { // check the angles that matter: likely enemy spots, and corners about to open up
    const s = this.s, n = this.nav, it = this.m.intel[s.team], t = s.tac ?? n.tacAt(s.x, s.y, s.z); let ahead = t; if (moving && this.path) ahead = n.tac[this.path[Math.min(this.path.length - 1, this.pi + 5)]]; let b = -1, bv = 0; const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    for (const j of n.visList[ahead]) { const dx = n.tx[j] - s.x, dz = n.tz[j] - s.z, d = Math.hypot(dx, dz); if (d < 2.5) continue; const fresh = n.sees(t, j) ? 1 : 1.9, stale = Math.min(6, this.m.time - it.seenT[j]) * .1; let v = (it.occ[j] + .003) * fresh * (.5 + stale) * (d < 40 ? 1 : .5) * (1 + (dx * fx + dz * fz) / d * .35); v *= this.r.range(.6, 1.4); if (v > bv) { bv = v; b = j; } }
    if (b >= 0 && this.k.sense > .2) { if (n.sees(t, b)) this.setGaze(n.tx[b], n.ty_[b] + 1.42, n.tz[b]); else this.lookToward(n.tx[b], n.ty_[b] + 1.42, n.tz[b]); } else this.gazeAlong(0); this.lookT = moving ? this.r.range(.35, .8) : this.r.range(.7, 2.4);
  }

  // ---------- legs ----------
  // climbing onto a roof is slow, loud and in plain sight. With somebody around to shoot at it, no
  exposed() { const s = this.s, m = this.m, now = m.time; if (m.mode.id === 'boogey') return false; if (now - s.hurtT < 4) return true; for (const c of this.con.values()) if (c.e.alive && now - c.seenT < 3 && dist2(c.x, c.z, s.x, s.z) < 45) return true; return (m.intel[s.team].danger[s.tac ?? 0] || 0) > .45; }
  bold() { const T = this.T; return this.m.mode.id === 'boogey' ? 0 : this.shyT > this.m.time || this.carrier() ? 60 : Math.max(.5, 3 + T.team * 2 - T.flank * 3 - this.k.moves * 2); }
  walk(p) { const n = this.nav, e = p[p.length - 1]; this.path = p; this.pi = Math.min(1, p.length - 1); this.types = p.map((q, i) => i ? n.linkType(p[i - 1], q) : WALK); this.steerT = 0; this.dest = { x: n.x[e], y: n.y[e], z: n.z[e] }; }
  // wedged somewhere no route starts from, like the step on the end of a wagon: get off it, any open way will do
  hop() { const s = this.s, w = this.m.world, a0 = this.r.range(0, 6.28); let b = 0, bv = -1e9; for (let k = 0; k < 12; k++) { const a = a0 + k * PI / 6, x = Math.cos(a), z = Math.sin(a); let v = this.r.next(); for (const d of [.5, .9, 1.3]) v += w.free(s.x + x * d, s.y + .3, s.z + z * d, .3, 1.2) ? 1 : -1; if (v > bv) { bv = v; b = a; } } this.hopX = Math.cos(b); this.hopZ = Math.sin(b); this.hopT = this.m.time + .8; }
  leap(p, q) {
    const s = this.s, n = this.nav, a = p[this.pi - 1], i = s.in, dx = n.x[q] - n.x[a], dz = n.z[q] - n.z[a], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, al = (s.x - n.x[a]) * ux + (s.z - n.z[a]) * uz, want = Math.atan2(-dx, -dz), off = Math.abs(wrap(want - s.yaw)), v = s.vx * ux + s.vz * uz; this.gaze.yaw = this.faceY = want; this.gaze.pitch = -.1; this.lookT = .3; this.faceT = this.m.time; i.sprint = false; i.want = 0;
    if (s.grounded && s.y < Math.min(n.y[a], n.y[q]) - .7) { n.miss(a, q); this.path = null; return false; } // missed it
    if (s.grounded && Math.abs(s.y - n.y[q]) < .5 && al > l * .55) { this.types[this.pi] = WALK; this.steerT = 0; this.jp = false; return false; }
    if (s.grounded) { const lat = Math.abs((s.x - n.x[a]) * uz - (s.z - n.z[a]) * ux); if (off > .5 && al > -.2) { this.moveDir(n.x[a] - ux * .3 - s.x, n.z[a] - uz * .3 - s.z, .5); return false; } if (lat > .3 || al < -.6) { this.moveDir(n.x[a] - ux * .3 - s.x, n.z[a] - uz * .3 - s.z, 1); return false; } }
    this.moveDir(n.x[q] - s.x, n.z[q] - s.z, 1); const gone = this.m.world.floor(s.x + ux * .22, s.y, s.z + uz * .22, .2, .1) < s.y - .8; if (s.grounded ? al > .05 && v > 3.6 || gone : n.y[q] > s.y + .3 && !this.jp) i.jump = true; else i.jump = false; this.jp = i.jump; return false;
  }
  moveDir(wx, wz, k) { const s = this.s, l = Math.hypot(wx, wz); if (l < 1e-4) return; wx /= l; wz /= l; const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw); s.in.mz = (-sy * wx - cy * wz) * k; s.in.mx = (cy * wx - sy * wz) * k; }
  follow(dt, k, sprint) {
    const s = this.s, n = this.nav, p = this.path, i = s.in; if (!p) return true; if (s.mantle) return false; const now = this.m.time; if (this.hopT > now) { this.moveDir(this.hopX, this.hopZ, 1); i.jump = this.hopT - now > .6; return false; } if (p.far && p.length - this.pi < 12 && !this.m.heavy && s.grounded) { if (++this.m.went > 2) this.m.heavy = 1; if (!this.leg(p.far)) { this.path = null; return true; } return false; } { const u = this.st; if (u > this.pi && u < p.length && dist2(n.x[p[u]], n.z[p[u]], s.x, s.z) < .3 && Math.abs(n.y[p[u]] - s.y) < .7) { this.pi = Math.min(u + 1, p.length - 1); this.steerT = 0; } } // standing on the point we steered for
    while (this.pi < p.length - 1 && dist2(n.x[p[this.pi]], n.z[p[this.pi]], s.x, s.z) < .42 && Math.abs(n.y[p[this.pi]] - s.y) < .7) { this.pi++; this.steerT = 0; } const q = p[this.pi], ty = this.types[this.pi];
    if (this.pi >= p.length - 1 && dist2(n.x[q], n.z[q], s.x, s.z) < .45 && Math.abs(n.y[q] - s.y) < .8) return !p.far;
    let tx = n.x[q], tz = n.z[q];
    if (ty > DROP && s.grounded && this.exposed()) { this.shyT = now + 9; this.path = null; return false; } if (ty > WALK && ty !== DROP) { if (this.tryQ !== q) { this.tryQ = q; this.tryT = now; } const a = p[this.pi - 1]; if (now - this.tryT > 3.5 && now - this.tryT < 9 && ty !== VAULT || s.grounded && ty !== VAULT && s.y < n.y[a] - .7) { n.miss(a, q); this.tryQ = -1; this.path = null; return false; } } if (ty === LEAP) return this.leap(p, q);
    if (ty === CLIMB || ty === HIGH || ty === VAULT) { const a = p[this.pi - 1], dx = tx - n.x[a], dz = tz - n.z[a], want = Math.atan2(-dx, -dz); if (ty !== VAULT && s.y > n.y[q] - .3 && dist2(tx, tz, s.x, s.z) < .9 || ty === VAULT && ((s.x - n.x[a]) * dx + (s.z - n.z[a]) * dz) / (dx * dx + dz * dz) > .8) { this.pi = Math.min(p.length - 1, this.pi + 1); this.steerT = 0; } this.gaze.yaw = this.faceY = want; this.gaze.pitch = 0; this.lookT = .3; this.faceT = now; const off = Math.abs(wrap(want - s.yaw)); if (dist2(n.x[a], n.z[a], s.x, s.z) > .75 && off < 3) { const lat = Math.abs((s.x - n.x[a]) * dz - (s.z - n.z[a]) * dx) / Math.hypot(dx, dz); if (lat > .35) { this.moveDir(n.x[a] - s.x, n.z[a] - s.z, k); return false; } } this.moveDir(tx - s.x, tz - s.z, off < .6 ? 1 : .2); if (off < .45 && !this.jp) i.jump = true; this.jp = i.jump; return false; }
    this.jp = false; this.steerT -= dt;
    if (this.steerT <= 0 && s.grounded && !n.straight(s.x, s.y, s.z, n.x[q], n.y[q], n.z[q])) { // pushed or knocked off the route: pick it up where it can be reached, or plan again
      let k = -1; for (let a = Math.min(p.length - 1, this.pi + 5); a >= Math.max(0, this.pi - 8); a--) if (n.straight(s.x, s.y, s.z, n.x[p[a]], n.y[p[a]], n.z[p[a]])) { k = a; break; } if (k >= 0) { this.pi = k < this.pi ? Math.min(k + 1, p.length - 1) : k; if (k < this.pi) { this.steerT = .13; this.st = k; } this.off = 0; } else if ((this.off = (this.off || 0) + 1) > 3) { const end = p.far ? p.far.node : p[p.length - 1]; if (!this.go(end, .5)) return false; return false; }
    } else if (this.steerT <= 0) this.off = 0;
    if (this.steerT <= 0) { this.steerT = .13; let b = this.pi; if (!(this.tight > now)) for (let a = this.pi + 1; a < Math.min(p.length, this.pi + 16); a++) { if (this.types[a] !== WALK) break; if (n.straight(s.x, s.y, s.z, n.x[p[a]], n.y[p[a]], n.z[p[a]])) b = a; else if (a - b > 3) break; } this.st = b; if (b > this.pi && this.types[b] === WALK) this.pi = Math.max(this.pi, b - 1); }
    const u = p[Math.max(this.pi, this.st ?? this.pi)]; tx = n.x[u]; tz = n.z[u]; this.moveDir(tx - s.x, tz - s.z, k); this.pass(tx - s.x, tz - s.z);
    if (sprint && s.sprintLeft > .1) { const an = Math.abs(wrap(Math.atan2(s.x - tx, s.z - tz) - s.yaw)); i.sprint = an < .75; if (an > .5) { this.gaze.yaw = Math.atan2(s.x - tx, s.z - tz); this.lookT = .15; } if (s.sprinting && this.k.moves > .55 && s.slideCool < -4 && this.r.chance(dt * .16) && p.length - this.pi > 14) i.slide = true; } if (this.jukeT > now) { const a = Math.sin(now * 11 + this.id) * .7; i.mx = clamp(i.mx + a, -1, 1); } return false;
  }
  // two people in the same doorway: both keep to the right
  pass(dx, dz) { const s = this.s, l = Math.hypot(dx, dz); if (l < .3) return; dx /= l; dz /= l; for (const o of this.m.soldiers) if (o !== s && o.alive && Math.abs(o.y - s.y) < 1.2) { const x = o.x - s.x, z = o.z - s.z, f = x * dx + z * dz; if (f > .1 && f < 1 && Math.abs(x * dz - z * dx) < .55 && f < l) { this.moveDir(dx * .7 - dz * .8, dz * .7 + dx * .8, 1); return; } } }
  unstick(dt) {
    const s = this.s, i = s.in, W = this.way, now = this.m.time; if (W) { if (now < W.t && !s.planting && !s.mantle && !s.mount) { this.moveDir(W.x, W.z, 1); i.sprint = false; this.stT = 0; this.stuck = 0; this.lx = s.x; this.lz = s.z; return; } this.way = null; }
    if ((this.wayT = (this.wayT || 0) - dt) < 0 && Math.hypot(i.mx, i.mz) < .2 && !s.planting) { this.wayT = .15; for (const o of this.m.side[s.team]) if (o !== s && o.alive && Math.abs(o.y - s.y) < 1) { const x = s.x - o.x, z = s.z - o.z, d = Math.hypot(x, z), v = Math.hypot(o.vx, o.vz); if (d < 1.15 && v > .8 && (x * o.vx + z * o.vz) / (d * v + .01) > .75) { this.makeWay(o.vx / v, o.vz / v); break; } } }
    this.stT += dt; if (this.stT < .4) return; const moved = dist2(s.x, s.z, this.lx, this.lz), want = Math.hypot(i.mx, i.mz) > .4 && !s.mantle && !s.planting; this.lx = s.x; this.lz = s.z; this.stT = 0; if (want && moved < .22) this.stuck++; else this.stuck = Math.max(0, this.stuck - 1);
    if (want && moved < .22) { // is it one of us in the way? One of the two gives way, and if that is not enough they squeeze past each other
      const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), l = Math.hypot(i.mx, i.mz) || 1, dx = (cy * i.mx - sy * i.mz) / l, dz = (-sy * i.mx - cy * i.mz) / l;
      for (const o of this.m.side[s.team]) { if (o === s || !o.alive || Math.abs(o.y - s.y) > 1) continue; const x = o.x - s.x, z = o.z - s.z, d = Math.hypot(x, z); if (d > 1.1 || x * dx + z * dz < d * .3) continue; if (this.stuck > 1) s.slip = now + 1; if (o.bot && !o.planting) { if (Math.hypot(o.in.mx, o.in.mz) > .4 && s.id < o.id && this.stuck < 3) this.makeWay(-dx, -dz, .7); else o.bot.makeWay(dx, dz); } if (this.stuck > 2) this.stuck = 1; break; }
    }
    if (this.stuck === 1) { this.tight = this.m.time + .9; this.st = 0; this.steerT = 0; } // caught on a corner: no shortcuts for a moment
    if (this.stuck === 2) { i.jump = true; this.steerT = 0; } if (this.stuck >= 3) { this.stuck = 0; if (this.jam && dist2(this.jam.x, this.jam.z, s.x, s.z) < 1.6 || Math.abs(this.nav.y[this.nav.nodeAt(s.x, s.y, s.z)] - s.y) > .3) this.hop(); else this.jam = { x: s.x, z: s.z }; this.m.stuckCount = (this.m.stuckCount || 0) + 1; const n = this.nav, a = this.path && this.path[Math.min(this.pi, this.path.length - 1)]; if (a !== undefined && a !== null) { if (this.pi > 0 && [CLIMB, LEAP, HIGH].includes(this.types[this.pi])) n.miss(this.path[this.pi - 1], a); n.block[a] = 12; const nn = n; setClear(this.m, nn, a); } this.path = null; this.man = null; this.goal = null; this.seed = this.r.int(1, 1e6); this.decT = 0; }
  }

  // ---------- gun care ----------
  gunCare(c, dt) {
    if (this.m.mode.care) { this.m.mode.care(this.m, this, dt); return; }
    const s = this.s, G = s.gun, g = G.g, i = s.in, now = this.m.time, safe = !c || !c.vis && now - c.seenT > 1.1, k = this.k; if (s.reloadT > 0) return;
    if (safe && s.cur === 1 && !s.g.dart && s.guns[0].mag + s.guns[0].spare > 0 && now - (c ? c.seenT : -9) > 1.6 && s.raiseT <= 0) { i.swap = true; return; } const f = G.mag / g.mag, dn = this.m.intel[s.team].danger[s.tac ?? 0]; if (G.spare > 0 && safe && G.mag < g.mag && !(c && !c.vis && now - c.seenT < 2.2 && f > .35)) { if (f < .3 || (f < .55 && dn < .9) || (f < .8 && dn < .25) || (f < .75 && k.sense < .35 && this.r.chance(dt * 1.5))) i.reload = true; } if (G.mag + G.spare === 0 && s.guns.length > 1 && s.guns[s.cur ^ 1].mag + s.guns[s.cur ^ 1].spare > 0) i.swap = true;
  }
  // an enemy who is down can still be picked up: put a few more into them when nothing else is going on
  finish(dt) {
    const s = this.s, m = this.m, now = m.time; if (!m.mode.finish || !m.tags.length || s.reloadT > 0 || s.raiseT > 0 || s.gun.mag < 1 || s.g.launch || m.vip?.who === s || this.nade || s.planting) return false; if (now > (this.finT || 0)) { this.finT = now + .4; this.fin = null; let bd = 28 + this.k.sense * 14; for (const g of m.tags) if (g.body && g.team !== s.team && now - g.t > (g.live ? 1.6 : 1) && (!g.live || dist2(g.x, g.z, s.x, s.z) < 13 + this.k.sense * 6) && dist2(g.x, g.z, s.x, s.z) < bd && m.world.clear(s.x, s.eyeY, s.z, g.x, g.y + .3, g.z, BULLET) && m.world.clear(s.x, s.eyeY, s.z, g.x, g.y + .3, g.z)) { bd = dist2(g.x, g.z, s.x, s.z); this.fin = g; } this.finAt = this.fin ? this.finAt || now + this.k.react + .25 : 0; }
    const g = this.fin; if (!g || !m.tags.includes(g) || now < this.finAt) return false; const d = Math.max(.6, dist2(g.x, g.z, s.x, s.z)), e = this.aimAt(Math.atan2(s.x - g.x, s.z - g.z) - s.ky * .8, Math.atan2(g.y + (g.live ? .3 : .25) - s.eyeY, d) - s.kp * .8, dt, .8), i = s.in; i.ads = d > 5; i.sprint = false; this.press -= dt; if (e < .3 / d && (!i.ads || s.ads > .8)) { if (!(s.g.semi || s.g.burst || s.g.bolt)) i.fire = true; else if (this.press <= 0 && s.fireT <= 0) { i.fire = true; this.press = .22; } } return true;
  }
  // dogs, turrets, little cars and helicopters: shoot them when nobody is shooting back
  wreck(dt) {
    const s = this.s, m = this.m, now = m.time, k = this.k, g = s.g, G = s.gun; if (!(m.dogs.length || m.things.length || m.helos.length) || s.reloadT > 0 || s.raiseT > 0 || G.mag < 1 || g.launch || g.hands || g.blade || this.nade || s.planting || s.mantle || this.man?.k === 'cover' || this.flagman()) { this.wr = null; return false; }
    if (now > (this.wrT || 0)) {
      this.wrT = now + .35; let b = null, bv = 1e9; const try_ = (o, y, r, v) => { if (v < bv && m.world.clear(s.x, s.eyeY, s.z, o.x, y, o.z, BULLET)) { bv = v; b = { o, r, y: y - o.y }; } }, D = o => dist2(o.x, o.z, s.x, s.z);
      for (const o of m.dogs) { const q = o.team !== s.team ? D(o) : 99; if (q > (o.bk && o.bk !== 'dead' ? 34 : 17) || o.hp <= 0 || o.war && o.down || o.st === 'zzz') continue; if (!o.bk) try_(o, o.y + .45, .35, q - 30); else { const head = !o.low && k.sense + .15 * (o.bk === 'dead') > .5 && q < 14, S = (o.low ? o.K.low : o.K.spots)[head ? 0 : 1]; try_(o, o.y + S[2], S[3], q - 30 - (o.target === s ? 6 : 0) - (o.bk === 'dead' ? 0 : 5)); } } for (const o of m.things) if (o.team !== s.team && o.hp > 0 && !o.gone && D(o) < 24 + k.sense * 20) try_(o, o.y + GEAR[o.kind].h * (GEAR[o.kind].c || .6), GEAR[o.kind].r * .8, D(o) - (o.tgt === s ? 20 : 0));
      if (m.mode.coop ? !s.foe : G.mag + G.spare > g.mag * 1.4 && ['Assault', 'LMG', 'Marksman', 'Sniper', 'SMG'].includes(g.cls) && s.hp > s.maxHp * .6) for (const o of m.helos) if (o.team !== s.team && o.t > 3 && o.hp > 0) { const w = o.brave ||= {}; if (w[s.id] ?? (w[s.id] = this.r.chance(m.mode.coop ? 1 : (o.gun ? .4 : .2) + k.sense * .35 + this.T.team * .15))) try_(o, o.y, 1.5, 40); }
      if (b && (b.o !== this.wrO || now - this.wrS > 4)) this.wrAt = now + k.react + .12; if (b) { this.wrO = b.o; this.wrS = now; } this.wr = b;
    }
    const w = this.wr; if (!w || w.o.hp <= 0 || w.o.gone || w.o.war && w.o.down || now < this.wrAt) return false; const o = w.o, y = o.y + w.y, d = Math.max(.6, dist2(o.x, o.z, s.x, s.z)), e = this.wrE = this.aimAt(Math.atan2(s.x - o.x, s.z - o.z) - s.ky * .8, Math.atan2(y - s.eyeY, d) - s.kp * .8, dt, 1), i = s.in; i.sprint = false; i.ads = d > 6; this.lookT = .2; this.press -= dt;
    if (e < w.r / Math.hypot(d, y - s.eyeY) + .01 && (!i.ads || s.ads > .8)) { if (!(g.semi || g.burst || g.bolt)) i.fire = true; else if (this.press <= 0 && s.fireT <= 0) { i.fire = true; this.press = .2; } } return true;
  }
  streaks() {
    if (this.m.mode.belts) return this.m.mode.belts(this.m, this);
    const s = this.s, m = this.m, now = m.time; if (!s.ready.length || now < this.streakT || this.tgt && this.con.get(this.tgt)?.vis) return; this.streakT = now + this.r.range(1.5, 4); if (this.carrier() || this.flagman()) { if (!s.ready.some(k => !RIDES.has(k))) return; }
    for (let i = s.ready.length - 1; i >= 0; i--) { const k = s.ready[i], at = AIMED.has(k) ? this.strikeSpot() : null; if (AIMED.has(k) && !at || !this.wantStreak(k)) continue; if (m.useStreak(s, i, at || undefined) === true) return; }
  }
  // is this a good moment for it?
  wantStreak(k) {
    const s = this.s, m = this.m, now = m.time, it = m.intel[s.team], g = this.goal, danger = it.danger[s.tac ?? 0], calm = danger < .3 && !(this.alert && now - this.alert.t < 2.5) && now - s.hurtT > 4 && !this.urgent() && !this.carrier() && !this.goal?.save, sky = m.helos.some(h => h.team !== s.team);
    if (k === 'jammer') return !m.jammed(1 - s.team); if (k === 'satcom') return now >= m.radar[s.team].satcom; if (k === 'mic') return m.vip && (m.vip.at >= 0 || now - m.roundT > 60); if (k === 'sweep') return now >= m.radar[s.team].sweep;
    if (k === 'crate') return calm; if (k === 'sam') return sky || calm && now - (s.samT ||= now) > 25; if (k === 'sentry') { if (!calm || this.path && !g?.nest && !(g?.post || g?.kind === 'guard' || g?.obj?.kind === 'cap') && now - (s.senT ||= now) < 12) return false; const ok = this.nest(); if (!ok && this.nestAt && !this.nestAt.none) this.streakT = now + .12; if (ok) s.senT = 0; return ok; } if (RIDES.has(k)) return calm && !this.path || calm && danger < .12; return true;
  }
  strikeSpot() { const n = this.nav, m = this.m, it = m.intel[this.s.team]; let b = -1, bv = .4; for (let t = 0; t < n.m; t += 1) { if (it.occ[t] < .02) continue; let v = 0; for (let q = 0; q < n.m; q++) if (it.occ[q] > .02 && dist2(n.tx[q], n.tz[q], n.tx[t], n.tz[t]) < 7) v += it.occ[q]; if (m.world.ceiling(n.tx[t], n.ty_[t] + 1.9, n.tz[t]) < 50) v *= .35; if (v > bv) { bv = v; b = t; } } return b < 0 ? null : { x: n.tx[b], z: n.tz[b] }; }

  // ---------- grenades ----------
  nadeSpot() { const s = this.s, n = this.nav, it = this.m.intel[s.team]; let b = -1, bv = .28; for (let t = 0; t < n.m; t += 1) { if (it.occ[t] < .03) continue; const d = dist2(n.tx[t], n.tz[t], s.x, s.z); if (d < 9 || d > 30) continue; let v = it.occ[t]; for (const j of n.adj[t]) v += it.occ[j]; if (v > bv) { bv = v; b = t; } } return b < 0 ? null : { x: n.tx[b], y: n.ty_[b], z: n.tz[b] }; }
  planNade(x, y, z, only) {
    const s = this.s, m = this.m, r = this.r; this.nadeT = m.time + r.range(7, 18) - this.T.nade * 4; let slot = null, kind; const lk = s.nLethal > 0 && ['frag', 'sticky'].includes(s.lo.lethal), tk = s.nTac > 0 && ['flash', 'stun', 'smoke'].includes(s.lo.tactical); if (only !== 'tactical' && lk && (!tk || r.chance(.65))) { slot = 'lethal'; kind = s.lo.lethal; } else if (tk) { slot = 'tactical'; kind = s.lo.tactical; } if (!slot) return false; const err = lerp(2.6, .7, this.k.sense); x += r.gauss() * err; z += r.gauss() * err; for (const p of m.mates(s)) if (slot === 'tactical' && !only && dist2(p.x, p.z, x, z) < 5) return false;
    const v = { frag: 17.5, sticky: 17.5, flash: 18, stun: 18, smoke: 16 }[kind], dx = x - s.x, dz = z - s.z, D = Math.hypot(dx, dz), yaw = Math.atan2(-dx, -dz), fx = dx / D, fz = dz / D; if (D < 6) return false; const y0 = s.eyeY, w = m.world; let best = null;
    for (let p = -.1; p < 1.15; p += .09) { let px = s.x, py = y0, pz = s.z, vy = Math.sin(p) * v, vh = Math.cos(p) * v, t = 0, ok = true, bn = false; for (let q = 0; q < 26; q++) { const h = .09, nx = px + fx * vh * h, nz = pz + fz * vh * h, ny = py + vy * h - 6.5 * h * h; const ex = nx - px, ey = ny - py, ez = nz - pz, l = Math.hypot(ex, ey, ez), hit = w.ray(px, py, pz, ex / l, ey / l, ez / l, l, BULLET); if (hit) { px += ex * hit.t / l; py += ey * hit.t / l; pz += ez * hit.t / l; t += h * hit.t / l; bn = true; break; } vy -= 13 * h; px = nx; py = ny; pz = nz; t += h; } const e = dist2(px, pz, x, z) + Math.abs(py - y) * .5; if (dist2(px, pz, s.x, s.z) < 5) continue; if (!best || e < best.e) best = { e, p, t }; }
    if (!best || best.e > 3.4) return false; this.nade = { slot, yaw, pitch: best.p - .13, t: 0, cook: kind === 'frag' && this.k.sense > .5 ? clamp(3.5 - best.t - .7, 0, 2.1) : 0, kind }; return true;
  }
  doNade(dt) {
    const s = this.s, N = this.nade, i = s.in, c = this.tgt && this.con.get(this.tgt); N.t += dt; const e = this.aimAt(N.yaw + s.ky * 0, N.pitch, dt, .8); if (c && c.vis && !s.throwing && N.t < .8) { this.nade = null; return; } if (N.t > 5 || (N.gone && !s.throwing)) { i[N.slot] = false; this.nade = null; return; }
    if (!s.throwing && !N.gone) { if (e < .12 && s.raiseT < .1 && s.meleeT <= 0) { i[N.slot] = true; N.held = 0; N.gone = false; N.on = true; } if (N.on && N.t > 2.2 && !s.throwing) { i[N.slot] = false; this.nade = null; } } if (s.throwing) { N.held = (N.held || 0) + dt; i[N.slot] = N.held < .32 + N.cook || e > .06 && N.held < N.cook + .8; N.gone = !i[N.slot]; } i.want = 0;
  }
}
const DNG = new Float32Array(16384);
export const inReach = (w, x, y, z, v) => w.clear(x, y + 1.1, z, v.x, v.y + .45, v.z, SOLID) || Math.abs(v.y - y) < .7 && w.clear(x, y + 1.35, z, v.x, v.y + 1.35, v.z, SOLID) || v.y - y > .7 && v.y - y < 2.7 && w.clear(x, y + 1.1, z, x, v.y + .6, z, SOLID) && w.clear(x, v.y + .6, z, v.x, v.y + .5, v.z, SOLID); // can somebody standing here get their hands on somebody lying there, up on something as well
// a doorway, or any gap that one person fills: walls close by on two sides, a way through on the other two
export function throat(m, t) { const n = m.nav, C = n.thr ||= new Int8Array(n.m).fill(-1); if (C[t] >= 0) return C[t]; const x = n.tx[t], y = n.ty_[t] + 1, z = n.tz[t], D = a => m.world.ray(x, y, z, Math.cos(a), 0, Math.sin(a), 3, SOLID)?.t ?? 3; let r = 0; for (let k = 0; k < 4 && !r; k++) { const a = k * PI / 4; if (D(a) + D(a + PI) < 2.6 && Math.min(D(a + PI / 2), D(a - PI / 2)) > 1) r = 1; } return C[t] = r; }
function setClear(m, n, a) { (m.unblock ||= []).push([m.time + 6, a]); while (m.unblock.length && m.unblock[0][0] < m.time) n.block[m.unblock.shift()[1]] = 0; }
