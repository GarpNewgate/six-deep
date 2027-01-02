// The host's side of a match. This device runs the whole game; friends steer their own soldier on theirs and tell us where they are and what they hit.
import { MEDS, patch } from '../sim/recruits.js'; import { HZ, packS, packE, dec, PART, Track, Clock } from './wire.js'; import { Bot } from '../sim/bots.js'; import { plain } from '../sim/rival.js'; import { loadout, scrub } from './gate.js'; import { WEAPONS, heroOf } from '../sim/data.js'; import { clamp } from '../sim/util.js'; import { asked, rounds } from './coop.js'; import { Army, wish } from './army.js'; import { act, ASKS } from '../sim/cqc.js';
const QUIET = new Set(['impact', 'sweep', 'reloaded', 'dry', 'chat', 'arm', 'raise']); export const OWN = new Set(['shot', 'trace', 'rico', 'patch', 'step', 'jump', 'land', 'slide', 'mantle', 'stance', 'reload', 'swap', 'alt', 'melee', 'windup', 'throw', 'stab', 'scrape']);
const N = v => typeof v === 'number' && isFinite(v), I = (v, n) => Number.isInteger(v) && v >= 0 && v < n, opt = v => N(v) ? clamp(v, -999, 999) : undefined, MELEE = 135, PARTS = ['head', 'chest', 'legs'], THROWN = new Set(['frag', 'sticky', 'mine', 'knife', 'flash', 'stun', 'smoke', 'sensor', 'trophy', 'nade40', 'stick40', 'rocket']);

class Puppet { // stands in for a friend's soldier in our match
  constructor(net, s, peer) { Object.assign(this, { net, s, peer }); this.track = new Track(s, net.m); this.clock = new Clock(); this.hold = 0; this.budget = 0; }
  holding() { return this.hold && this.net.m.time - this.s.deathT < (this.net.m.big ? 120 : 9); }
  step(dt) { const s = this.s, m = this.net.m, P = s.planting; this.budget = Math.min(900, this.budget + dt * 900); this.track.at(this.clock.tick(dt, performance.now() / 1000), dt, true); s.planting = P; const Q = m.rules; if (m.time - s.hurtT > (s.perks.has('medic') ? 2.8 : 4.8) * (Q?.regenWait || 1) && s.hp < s.maxHp && !s.down) s.hp = Math.min(s.maxHp, s.hp + dt * 70 * (Q?.regen || 1)); }
}
export class HostNet {
  constructor(room) { this.room = room; this.role = 'host'; this.live = false; this.acc = 0; this.q = []; this.was = {}; this.lo = []; this.pings = new Set(); this.loaded = new Set(); this.gone = new Map(); this.sayT = 0; this.big = 0; }
  attach(m) {
    this.m = m; for (const s of m.soldiers) { s.lives = 1; if (s.peer) s.net = new Puppet(this, s, s.peer); this.lo.push(s.lo); if (m.big && s.net) { s.alive = false; s.deathT = m.time; s.respawnAt = m.time + .01; s.dep = null; s.net.hold = 1; } } if (m.big) this.army = new Army(m);
    const p = m.ping; m.ping = s => { p.call(m, s); this.pings.add(s); }; const sp = m.ev; m.ev = (type, a, b, c, d) => { if (type === 'spawn') { a.lives = (a.lives || 0) + 1; a.net?.track.cut(1e9); } sp.call(m, type, a, b, c, d); };
  }
  pup(peer) { return this.m?.soldiers.find(s => s.net?.peer === peer)?.net; }
  // everyone is ready, or we have waited long enough
  again() { this.room.link.send(this.full()); }
  go() { if (this.live) return; this.live = true; this.room.link.send(this.full()); for (const s of this.m.soldiers) if (s.net && !this.loaded.has(s.peer)) this.leave(s.peer); }
  full() { const m = this.m, o = { m: 'go', T: Math.round(m.time * 1000), S: m.soldiers.map(packS), L: m.soldiers.map(s => [s.team, s.lives, s.human ? 1 : 0, (s.was || m.big) && (s.was || s.lo === s.def.loadout || JSON.stringify(s.lo) === JSON.stringify(s.def.loadout)) ? 0 : s.lo, ...(m.mode.coop ? [s.kind, s.boss ? s.boss.id : -1, s.cur] : [])]) }; for (const k in PART) { const v = this.army ? this.army.full(k, PART[k]) : PART[k].put(m); if (v !== null) o[k] = v; } return o; }
  join(peer) { // back after a drop, or done loading
    this.loaded.add(peer); this.gone.delete(peer); if (!this.live || !this.m) return; const s = this.m.soldiers.find(q => q.peer === peer); if (!s) return; if (!s.net) { s.human = true; s.bot = null; s.planting = false; s.net = new Puppet(this, s, peer); this.who(s); this.room.note?.(`${s.name} is ${s.fresh ? 'in' : 'back'}`); s.fresh = false; } const f = () => { if (this.live && this.m) this.room.link.send(this.full(), peer); }; this.room.soon ? this.room.soon('join' + peer, 4000, f) : f();
  }
  who(s) { this.q.push([['who', 0, '~' + s.id, s.human ? 1 : 0], this.m.time]); }
  // a bot takes over, and gives the seat back if they return
  leave(peer) { const m = this.m, s = m?.soldiers.find(q => q.peer === peer && q.net); if (!s) return; s.net = null; s.human = false; s.mantle = null; s.throwing = null; s.vy = 0; s.kp = s.ky = s.rp = s.ry = 0; for (const k in s.in) s.in[k] = typeof s.in[k] === 'boolean' ? false : 0; s.in.want = s.stance; if (s.alive) s.y = m.world.floor(s.x, s.y + .3, s.z); const k = this.room.c.skill?.[s.team]; s.bot = new Bot(m, s, typeof k === 'number' ? k : .55); s.bot.onSpawn(); this.who(s); this.room.note?.(`A bot is playing for ${s.name}`); }
  // a person takes over this soldier: their name now, their guns at once if nothing has started, else from their next life
  dress(s, who) { if (s.was) plain(this.m, s); s.def = who; s.name = who.name; s.fresh = true; if (this.m.mode.bonus || this.m.mode.coop) { if (this.m.mode.enter) this.m.mode.enter(this.m, s); return; } if (this.m.frozen || !s.alive) { s.setLoadout(who.loadout); s.nextLo = null; } else s.nextLo = who.loadout; }
  lost(peer) { this.gone.set(peer, performance.now()); }

  take(peer, o) {
    o = scrub(o); if (!o || typeof o !== 'object') return;
    let u = this.pup(peer); if (!u && this.live && this.loaded.has(peer)) { this.join(peer); u = this.pup(peer); } if (!u || !this.live || !N(o.t) || !I(o.c, 1e6)) return; const now = performance.now() / 1000, s = u.s; u.clock.got(o.t / 1000, now); u.hold = o.h === 1; u.seen = now; this.gone.delete(peer); if (Array.isArray(o.s) && o.s.length === 13 && o.s.every(N) && o.c === s.lives && s.alive) { const w = this.m.world, a = o.s; a[0] = clamp(a[0], w.minX * 100, w.maxX * 100); a[2] = clamp(a[2], w.minZ * 100, w.maxZ * 100); a[1] = clamp(a[1], -500, 6000); for (const i of [6, 10, 11]) a[i] = clamp(a[i], 0, 200); for (const i of [7, 8, 9]) a[i] = clamp(a[i], -400, 400); a[3] = Math.round(a[3]) % 6284; a[4] = clamp(a[4], -1571, 1571); a[5] = Math.round(a[5]) & 524287; if ((a[5] >> 12) > 65) a[5] &= 4095; if ((a[5] >> 8 & 3) > 2) a[5] &= ~768; if (!I(a[12], 8) || !s.guns[a[12] >> 1]) a[12] = 0; u.track.push(o.t / 1000, a); }
    if (o.a && this.m.mode.coop) rounds(s, o.a);
    if (s.ride && s.ctl && Array.isArray(o.k) && o.k.length === 5 && o.k.every(N)) { const [x, y, yaw, pitch, f] = o.k; Object.assign(s.ctl, { x: clamp(x, -1, 1), y: clamp(y, -1, 1), yaw: yaw % 6.2832, pitch: clamp(pitch, -1.56, 1), fire: f === 1 }); }
    if (Array.isArray(o.e)) for (const e of o.e.slice(0, 80)) if (Array.isArray(e)) try { this.event(u, s, e); } catch (x) { console.warn('net event', e?.[0], x); }
  }
  event(u, s, e) {
    const m = this.m, [k, a, b, c, d] = e, n0 = m.events.length, echo = (...v) => { m.ev(...v); }; switch (k) {
      case 'shot': s.st.shots++; m.shotStart(s, s.g); s.lastShotT = m.time; s.left = a === 1; s[s.left ? 'shL' : 'shR'] = m.time; echo('shot', s, a === 1 ? 1 : 0); break;
      case 'trace': if (N(a) && N(b) && N(c) && a > 0 && a < 500) { echo('trace', s, a, b, c); this.mark(m, s, a, b, c); } break;
      case 'hit': { const v = I(a, m.soldiers.length) && m.soldiers[a]; if (!v || !N(b) || !s.guns.length || m.time - s.deathT < 1e9 && !s.alive && m.time - s.deathT > 1.2) break; const x = c && typeof c === 'object' ? c : {}, G = s.guns.flatMap(q => q.alt ? [q.g, q.alt.g] : [q.g]).find(g => g.id === x.gun) || s.g, dmg = clamp(b, 0, x.kind === 'knife' ? MELEE : 260); if (u.budget < dmg) break; u.budget -= dmg; if (x.kind !== 'knife') s.st.hits++; m.damage(v, s, dmg, x.kind === 'knife' ? 'knife' : 'gun', { part: x.kind === 'knife' || !PARTS.includes(x.part) ? undefined : x.part, dist: opt(x.dist), wall: !!x.wall, g: x.kind === 'knife' ? undefined : G, dx: clamp(opt(x.dx) || 0, -1, 1), dz: clamp(opt(x.dz) || 0, -1, 1), x: opt(x.x), y: opt(x.y), z: opt(x.z) }); break; }
      case 'rico': if (s.hero === 'bobcat' && Array.isArray(a) && a.length === 6 && a.every(N)) echo('rico', s, { x: a[0], y: a[1], z: a[2], X: a[3], Y: a[4], Z: a[5] }); break;
      case 'fall': if (N(a)) m.damage(s, null, clamp(a, 0, 400), 'fall'); break;
      case 'thing': { const t = (b === 'dog' ? m.dogs : b === 'helo' ? m.helos : b === 'gear' ? m.things : m.items).find(q => q.nid === a); if (!t || t.team === s.team) break; if (b === 'dog' && t.bk) { const q = N(c) ? clamp(c, 0, 260) : 0; if (u.budget < q || Math.hypot(t.x - s.x, t.z - s.z) > 260) break; u.budget -= q; m.hitDog(t, s, q, true, ['head', 'chest', 'legs', 'tank', 'heart'][d] || 'chest'); } else if (b === 'dog') m.hitDog(t, s, N(c) ? clamp(c, 0, 999) : 0, true); else if (b === 'helo') m.hitHelo(t, s, N(c) ? clamp(c, 0, 200) : 0); else if (b === 'gear') { const d = N(c) ? clamp(c, 0, 260) : 0; if (!(t.hp > 0) || u.budget < d) break; u.budget -= d; m.hitGear(t, s, d); } else m.hitItem(t, s); break; }
      case 'toss': if (s.alive) m.toss(s); break; case 'unride': m.unride(s, true); break;
      case 'body': { const g = m.mode.finish && I(a, m.soldiers.length) && m.tags.find(t => t.body && t.owner === m.soldiers[a]); if (!g || g.team === s.team || !N(b) || !s.alive || m.time - g.t < .6) break; const d = clamp(b, 0, 260); if (u.budget < d) break; u.budget -= d; m.hitBody(g, s, d); break; }
      case 'duty': s.def = { ...s.def, novip: a === 1 }; break;
      case 'throw': { if (!THROWN.has(a) || !Array.isArray(b)) break; const [x, y, z, vx, vy, vz, f] = b; if (![x, y, z, vx, vy, vz, f].every(N) || m.frozen || Math.hypot(x - s.x, z - s.z) > 6) break; const it = m.mkItem(s, a, x, y, z, vx, vy, vz, clamp(f, 0, 999)); if (m.items.filter(q => q.owner === s).length > 14) break; if (m.mode.coop) { if (a === 'frag') { if (s.nLethal < 1) break; s.nLethal--; } if (a === 'flash') { if (s.nTac < 1) break; s.nTac--; } } m.items.push(it); s.throwing = null; echo('throw', s, a); break; }
      case 'patch': if (typeof a !== 'string' || !Object.hasOwn(MEDS, a) || s.lo.tactical !== a || !(s.nTac > 0) || !s.alive || s.down || m.time - (s.paT ?? -9) < MEDS[a].at) break; s.paT = m.time; s.nTac--; patch(m, s, a); echo('patch', s, a); break;
      case 'windup': if (!THROWN.has(a) && !(a === 'stim' || a === 'ration')) break; s.throwing = { kind: a, t: 0, cook: 0 }; echo('windup', s, a); break;
      case 'step': m.footstep(s); break; case 'jump': case 'stance': case 'scrape': echo(k, s); break; case 'land': echo('land', s, +a || 0); m.noise(s, 6 + (+a || 0), 'land'); break; case 'slide': echo('slide', s); m.noise(s, 12, 'slide'); break; case 'mantle': echo('mantle', s); m.noise(s, 9, 'mantle'); break;
      case 'reload': s.reloadEmpty = !!a; s.reloadLen = s.reloadT = s.g.reload[a ? 1 : 0]; echo('reload', s); m.noise(s, 8, 'reload'); break; case 'swap': if (I(a, s.guns.length)) s.cur = a; s.raiseT = s.g.swap; s.reloadT = 0; echo('swap', s); break; case 'alt': if (s.gun.alt) s.flip(s.gun); s.raiseT = .85; echo('alt', s); break;
      case 'melee': s.meleeT = .68; s.reloadT = 0; echo('melee', s); break; case 'stab': if (I(a, m.soldiers.length)) echo('stab', s, m.soldiers[a]); break;
      case 'cq': if (ASKS.includes(a) && N(b) && N(c) && s.cqc) act(m, s, a, clamp(b, -1, 1), clamp(c, -1, 1)); break;
      case 'streak': { const i = s.ready.lastIndexOf(a); if (i >= 0) m.useStreak(s, i, b && N(b.x) && N(b.z) ? { x: b.x, z: b.z } : undefined); break; }
      case 'up': case 'med': case 'kit': case 'dep': case 'gad': wish(m, s, k, a, b, c); break; case 'shop': case 'ready': case 'grab': asked(m, s, k, a); break;
      case 'class': if (heroOf(a) && (!m.o.blades || heroOf(a) === 'xeno' && !m.o.xeno)) break; if (a && !m.mode.bonus && !m.mode.coop) { s.nextLo = loadout(a); if (m.frozen && s.alive) { s.setLoadout(s.nextLo); s.nextLo = null; } } break;
      case 'order': if (a && N(a.x) && N(a.z)) m.order(s, { kind: a.kind === 'push' ? 'push' : 'follow', x: a.x, y: opt(a.y) || 0, z: a.z, until: m.time + 23 }); break;
    }
    for (let i = n0; i < m.events.length; i++) { const v = m.events[i]; if ((OWN.has(v.type) || v.type === 'gad' || v.type === 'hit' && v.c !== 'helo') && v.a === s) v.skip = u.peer; }
  }
  // where a friend's bullet landed, for the dust and the sound
  mark(m, s, D, yaw, pitch) { const cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp; const i = impactAt(m, s.x, s.eyeY, s.z, dx, dy, dz, D); if (i) m.ev('impact', i, s); }

  // once per frame, before the screen uses up the events
  tick(dt) {
    const m = this.m; if (!this.live) return; const G = this.army; for (const e of m.events) if (!QUIET.has(e.type) && (!G || G.wants(e))) { if (e.type === 'spawn') { this.cls(e.a); this.q.push([['spawn', 0, '~' + e.a.id, [...[e.a.x, e.a.y, e.a.z, e.a.yaw].map(v => Math.round(v * 1000) / 1000), ...(m.mode.coop ? [e.a.kind, e.a.boss ? e.a.boss.id : -1] : [])], e.a.team, e.a.lives], e.t]); } else { if (e.type === 'bonus') { if (!e.a.net) continue; this.q.push([{ ...e, b: e.b.split(';') }, e.t]); continue; } this.q.push([G && e.type === 'flag' ? { ...e, a: e.a.i } : e, e.t]); } }
    for (const s of m.soldiers) this.cls(s); this.chat(dt); for (const s of m.soldiers) if (s.net?.seen && !this.gone.has(s.peer) && performance.now() / 1000 - s.net.seen > 2.5) this.lost(s.peer); for (const [p, t] of this.gone) if (performance.now() - t > 3500) { this.gone.delete(p); this.leave(p); }
    this.acc += dt; if (this.acc < 1 / HZ) return; this.acc = Math.min(this.acc - 1 / HZ, 1 / HZ); this.n = (this.n || 0) + 1; const T = m.time, o = { T: Math.round(T * 1000) }; if (G) { G.n = this.n; o.Z = G.pick(packS, this.load || 0); if (this.n % 7 === 0 || m.over) { const v = G.score(); if (v.length) o.P = v; } } else o.S = m.soldiers.map(packS);
    if (this.q.length) { o.E = this.q.map(([e, t]) => Array.isArray(e) ? (e[1] = Math.round((T - t) * 1000), e) : packE(e, T, e.skip)); this.q.length = 0; } if (this.pings.size) { o.N = (G ? G.pings([...this.pings]) : [...this.pings]).map(s => [s.id, Math.round(s.px * 10) / 10, Math.round((s.py || 0) * 10) / 10, Math.round(s.pz * 10) / 10]); this.pings.clear(); }
    for (const k in PART) { if (PART[k].slow && this.n % 7 && !m.over) continue; const v = G ? G.trim(k, PART[k]) : PART[k].put(m); if (v === null) continue; const j = JSON.stringify(v); if (j !== this.was[k]) { this.was[k] = j; o[k] = v; } } const L = this.room.link, b0 = L.sent || 0; L.send(o); this.load = (this.load || 0) * .93 + ((L.sent || 0) - b0) * HZ * .07;
  }
  cls(s) { if (s.lo !== this.lo[s.id]) { this.lo[s.id] = s.lo; this.q.push([['lo', 0, '~' + s.id, s.lo, ...(s.lo.arms ? [s.lo.hand || 0] : [])], this.m.time]); } }
  // bots only exist here, so their call-outs have to be passed on
  chat(dt) { const m = this.m; this.sayT -= dt; if (this.sayT > 0 || m.frozen || m.mode.id === 'boogey') return; this.sayT = .4; for (const s of m.soldiers) if (s.bot && s.alive && (!this.army || s.sq === 0)) for (const c of s.bot.con.values()) if (c.vis && m.time - c.firstT < .5 && !c.told) { c.told = true; this.q.push([['chat', 0, '~' + s.id, 'contact'], m.time]); break; } }
}
import { BULLET } from '../sim/world.js'; import { surfaceAt } from '../maps/build.js';
export function impactAt(m, x, y, z, dx, dy, dz, D) { const h = m.world.ray(x, y, z, dx, dy, dz, D + .6, BULLET); if (!h || h.t < D - 1.5) return null; const px = x + dx * h.t, pz = z + dz * h.t; return { x: px, y: y + dy * h.t, z: pz, nx: h.nx, ny: h.ny, nz: h.nz, mat: h.box ? h.box.mat : surfaceAt(m.world, px, 0, pz) }; }
