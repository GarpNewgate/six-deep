// The match: owns soldiers, bullets, equipment, streaks, spawns, scoring and what each squad can see on radar.
import { witTick } from './wits.js'; import { pals } from './pal.js'; import { seat9, seats, duel } from './seats.js'; import { track, habit } from './habits.js'; import { drop9 } from './supply.js'; import { Tram } from './tram.js'; import { Rocket } from './rocket.js';
import { clamp, dist2, Rng, DEG, lerp, wrap } from './util.js';
import { MATS, SIGHT, BULLET, SOLID } from './world.js';
import { Soldier, hitSoldier, HEIGHT, LOW } from './soldier.js'; import { run as closeRun, free as letGo } from './cqc.js';
import { MODES } from './modes.js'; import { rival, arrived } from './rival.js'; import { fell, tend } from './fiend.js'; import { tick as heroTick, bounce, flying, PHASE } from './heroes.js'; import { muster, clear, carry, step as recruits, sedate, doze, asleep, rouse, lifts, flop } from './recruits.js'; import { passes, untouched } from './xeno.js'; import { struck, settled } from './clash.js'; import { BARE } from './villains.js';
import { streaksOf, DIFFICULTY } from './data.js'; import { Adapt } from './adapt.js'; import { StreakOps, GEAR, drive } from './streaks.js';
import { surfaceAt } from '../maps/build.js';
import { Bot, Intel } from './bots.js';
import { Dog } from './dog.js'; import { blast } from './stalkers.js'; import { BigIntel, around } from './big.js';

const STREAKED = new Set(['dog', 'helo', 'strike', 'sentry', 'car', 'missile', 'napalm', 'fire', 'gunner', 'crate', 'nuke']); // kills by a streak do not count towards the next one
const SHOT = new Set(['frag', 'sticky', 'flash', 'stun', 'smoke', 'nade40', 'stick40', 'rocket']); // what a trophy system shoots down
const SOFT = .72; // how hard bullets hit: lower means longer fights
export class Match {
  // o.people: who is a real player, [{ team, i, peer }]. The one with peer === o.me sits at this screen; the others are driven over the network (see js/net).
  // o: { map, nav, mode, squads: [mine, theirs], human (index in squad 0 or -1), skill: [ours, theirs], seed, limit, time, pre }
  constructor(o) {
    this.o = o; this.close = !!o.blades || o.fight === 'cqc'; this.map = o.map; this.world = o.map.world; this.nav = o.nav; this.rng = new Rng(o.seed || 1); this.mode = MODES[o.mode]; this.time = 0; this.events = []; this.over = false; this.score = [0, 0];
    this.limit = o.limit || this.mode.limit; this.preLen = o.pre ?? 5; this.preT = this.preLen; this.endT = this.preT + (o.time || this.mode.time); this.items = []; this.smokes = []; this.dogs = []; this.helos = []; this.strikes = []; this.things = []; this.nuke = null; this.packs = []; this.tags = []; this.flags = []; this.first = true; this.lead = -1;
    if (this.map.tram) this.tram = new Tram(this); if (this.map.rocket) this.rocket = new Rocket(this);
    this.radar = [0, 1].map(() => ({ satcom: 0, sweep: 0, jam: 0, emp: 0, next: 0 })); this.orders = [null, null];
    this.soldiers = []; const R = this.mode.roster ? this.mode.roster(o) : [0, 1].flatMap(t => o.squads[t].members.slice(0, 6).map((d, i) => [t, d, i])); R.forEach(([t, d, i]) => { const p = o.people?.find(q => q.team === t && q.i === i), s = new Soldier(this, this.soldiers.length, t, d, o.people ? !!p : t === 0 && i === o.human); s.peer = p ? p.peer : null; this.soldiers.push(s); });
    for (const s of this.soldiers) { s.pingT = -99; s.px = s.pz = 0; } this.big = !!this.mode.big; this.rules = this.mode.rules || null; this.side = [0, 1].map(t => this.soldiers.filter(s => s.team === t)); this.tickN = 0;
    this.human = this.soldiers.find(s => s.human && (!o.people || s.peer === o.me)) || null;
    // spots a squad may start a round on: never one the other side can see from its own
    this.safe = [0, 1].map(k => { const see = this.map.spawns[k].map(p => this.map.spawns[1 - k].filter(q => this.world.clear(p.x, p.y + 1.6, p.z, q.x, q.y + 1.5, q.z)).length), o = see.map((n, i) => [n, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, Math.max(6, see.filter(n => !n).length)).map(q => q[1]).sort((a, b) => a - b); return o.map(i => this.map.spawns[k][i]); });
    this.sp = [...this.map.spawns[0], ...this.map.spawns[1], ...this.map.neutral].map(s => ({ ...s, tac: this.nav.tacAt(s.x, s.y, s.z), used: -99, bad: -99 }));
    { const I = this.big ? BigIntel : Intel; this.intel = [new I(this, 0), new I(this, 1)]; } this.adapt = [new Adapt(this, 0), new Adapt(this, 1)];
    const roll = [0, 1].map(t => { const l = this.rng.shuffle([.1, .27, .44, .6, .76, .92]), e = (o.edge?.[t] || 0) + this.rng.gauss() * .035; return l.map(v => v + this.rng.range(-.07, .07) + e); }); // mixed: both sides draw from the same spread
    for (const s of this.soldiers) if (!s.human && !o.guest && !this.mode.benched?.({ seats: 4 }, s)) { const k = o.skill?.[s.team] ?? 'mixed'; s.bot = new Bot(this, s, clamp(o.pub && o.pub !== 'flat' && s.def.sk !== undefined ? s.def.sk : k === 'mixed' ? roll[s.team].pop() ?? (this.big ? this.rng.range(.08, .94) : .5) : k + this.rng.gauss() * .06, .02, 1)); }
    this.mode.init(this); muster(this); if (o.pub) seat9(this); this.resetRound(true);
  }
  ev(type, a, b, c, d) { this.events.push({ type, a, b, c, d, t: this.time }); }
  say(team, key) { this.ev('say', team, key); }
  preT0() { return Math.max(this.preT, this.roundT || 0); }
  get frozen() { return this.time < this.preT || this.over; }
  get left() { return Math.max(0, this.mode.rounds ? (this.bomb?.state === 'armed' ? this.bomb.t : this.roundEnd - Math.max(this.time, this.preT)) : this.endT - Math.max(this.time, this.preT)); }
  order(s, o) { this.orders[s.team] = { ...o, by: s }; for (const q of this.mates(s)) if (q.bot) { q.bot.decT = 0; if (q.bot.goal) q.bot.goal.until = 0; } }
  // Survival: your own word goes before what they would do by themselves, but only as long as nobody needs picking up
  orderFor(s) { const o = this.orders[s.team]; return this.mode.coop && s.team === 0 && !s.down && o && this.time < o.until && o.by?.alive && !this.tags.some(t => t.live); }
  mates(s) { if (this.big) return around(this, s); return this.soldiers.filter(o => o.team === s.team && o !== s && o.alive && !o.down); }

  resetRound(first) {
    { const a = this.mode.rounds && this.mode.id !== 'boogey' && this.attack ? 1 : 0; this.home = [a, 1 - a]; this.push = [0, 0]; this.flipT = -99; this.looseT = [-99, -99]; }
    this.preT = this.time + this.preLen; this.items.length = 0; this.smokes.length = 0; this.dogs.length = 0; this.strikes.length = 0; this.helos.length = 0; this.things.length = 0; for (const s of this.soldiers) s.ride = s.ctl = null; const used = [0, 0];
    const flip = this.mode.rounds ? this.attack : 0; if (this.mode.setup) this.mode.setup(this); // in round modes the attackers always come from the west
    clear(this, first); rival(this); for (const s of this.soldiers) { if (s.extra || this.mode.benched?.(this, s)) continue; if (s.gone) { s.alive = false; continue; } const side = this.mode.id === 'boogey' ? s.team : this.mode.rounds ? (s.team === flip ? 0 : 1) : s.team, l = this.mode.rounds && this.mode.id !== 'boogey' ? this.safe[side] : this.map.spawns[side], p = this.mode.comeIn ? this.mode.comeIn(this, s, true) : l[(used[s.team]++) % l.length]; s.spawn(p.x, this.world.floor(p.x, p.y + .5, p.z), p.z, p.yaw, this.time); if (s.bot) s.bot.onSpawn(); this.mode.spawned?.(this, s); this.ev('spawn', s); if (s.kind) arrived(this, s); } carry(this);
    for (const i of this.intel) i.reset(); if (!first) this.ev('newround');
  }

  step(dt) {
    if (this.over) { this.time += dt; return; }
    this.time += dt; this.heavy = this.went = 0; this.tram?.step(dt); this.rocket?.step(dt); if (!this.frozen) this.mode.step(this, dt);  if (!this.o.guest) this.watch(dt);
    for (const i of this.intel) i.step(dt);
    if (this.big) this.crowd(dt); else for (const s of this.soldiers) { if (s.alive) { if (s.net) s.net.step(dt); else { if (s.bot) { if (s.ride) drive(s.bot, dt); else s.bot.step(dt); } s.step(dt); } } else if (!s.gone && this.mode.canRespawn(this, s) && this.time >= s.respawnAt && s.respawnAt > 0 && !(s === this.human && this.holdRespawn) && !s.held9 && !s.net?.holding()) this.respawn(s); }
    for (const s of this.soldiers) if (s.alive) track(s, this.time); if (this.pub) seats(this, dt); witTick(this, dt); recruits(this, dt); if (this.close) for (const s of this.soldiers) heroTick(this, s, dt); if (this.close && !this.mode.coop && !this.o.guest) for (const s of this.soldiers) if (s.kind && s.alive) tend(this, s, this.time); if (this.close) closeRun(this, dt); this.stepItems(dt); if (this.close) pals(this); for (let i = this.dogs.length - 1; i >= 0; i--) if (!this.dogs[i].step(dt)) this.dogs.splice(i, 1); this.stepAir(dt); this.stepThings(dt); this.stepRadar();
    if (!this.frozen && !this.mode.rounds && !this.mode.coop) { const a = this.score[0], b = this.score[1], ld = a > b ? 0 : b > a ? 1 : -1; if (ld !== this.lead && ld >= 0 && Math.max(a, b) > this.limit * .1) { if (this.lead >= -1) { this.say(ld, 'lead'); this.say(1 - ld, 'behind'); } this.lead = ld; } }
    if (this.score[0] >= this.limit || this.score[1] >= this.limit || (!this.mode.rounds && this.time >= this.endT)) this.finish();
  }
  // a big battle: people far from every player are worked out half as often, in turns
  crowd(dt) {
    const H = this.soldiers.filter(s => s.human || s.net), n = ++this.tickN; for (const s of this.soldiers) {
      if (!s.alive) { if (s.respawnAt > 0 && this.time >= s.respawnAt && !(s === this.human && this.holdRespawn) && !s.held9 && !s.net?.holding() && !s.gone && this.mode.canRespawn(this, s)) this.respawn(s); continue; } if (s.net) { s.net.step(dt); continue; }
      if ((n + s.id) % 32 === 0) s.far = !!s.bot && !H.some(h => dist2(h.x, h.z, s.x, s.z) < 48); let t = dt; if (s.far) { s.owed = (s.owed || 0) + dt; if ((n + s.id) & 1) continue; t = Math.min(.05, s.owed); s.owed = 0; } if (s.bot) s.bot.step(t); s.step(t);
    }
  }
  finish() { this.over = true; const [a, b] = this.score; this.winner = a > b ? 0 : b > a ? 1 : -1; this.ev('over', this.winner); }
  addScore(t, n) { this.score[t] = Math.min(this.limit, this.score[t] + n); }
  award(s, n, label) { s.st.score += n; this.ev('score', s, n, label); }

  // ---------- spawning ----------
  // Each squad has an end of the map to come back at. When that end is being camped, the two squads trade ends.
  // this.push: how badly each squad is pinned in its own spawn. It goes up when people die fresh out of it and while enemies stand in it, and it wears off.
  pressed(v, a) { if (!a || a.team === v.team || this.mode.rounds || this.mode.coop || this.big) return; const t = v.team, age = this.time - v.spawnT, near = this.sp.some(p => p.team === this.home[t] && dist2(p.x, p.z, v.x, v.z) < 13); this.push[t] += age < 4 ? 1 : age < 8 ? .6 : near && age < 20 ? .5 : 0; }
  watch(dt) {
    if (this.mode.rounds || this.mode.coop || this.big || this.frozen) return; const S = this.soldiers;
    for (const t of [0, 1]) { let n = 0; for (const f of S) if (f.alive && f.team !== t && this.sp.some(p => p.team === this.home[t] && dist2(p.x, p.z, f.x, f.z) < 11 && Math.abs(p.y - f.y) < 3)) n++; this.push[t] = Math.max(0, this.push[t] * Math.exp(-dt / 14) + (n > 1 ? Math.min(n, 4) * .09 * dt : n * .03 * dt)); if (this.push[t] < 2.8 || this.time - this.flipT < 18) continue; if (this.mode.sides) { if (this.time - this.looseT[t] > 20) { this.looseT[t] = this.time; this.push[t] = 0; } continue; } { let e = [0, 0]; for (const f of S) if (f.alive && f.team !== t) for (const k of [0, 1]) if (this.sp.some(p => p.team === k && dist2(p.x, p.z, f.x, f.z) < 24)) e[k]++; if (e[1 - this.home[t]] >= e[this.home[t]]) continue; } /* no use if they stand at the other end too */ this.home.reverse(); this.flipT = this.time; this.push[0] = this.push[1] = 0; this.flips = (this.flips || 0) + 1; break; }
  }
  // how good a place is to come back in, for this soldier, right now
  worth(s, p, foes, pals) {
    const now = this.time, own = p.team < 0 ? 0 : p.team === this.home[s.team] ? 1 : -1, fresh = clamp(1 - (now - this.flipT - 12) / 15, 0, 1), loose = now - this.looseT[s.team] < 20; let v = (own > 0 ? 6 : own < 0 ? -4 : 2) + own * 18 * fresh; if (now - p.used < 2.5) v -= 30; if (now - p.bad < 8) v -= 16;
    for (const f of foes) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < 9) v -= 120; else if (d < 24) v -= (24 - d) * 2.2; const ft = f.tac ?? this.nav.tacAt(f.x, f.y, f.z); if (this.world.clear(f.x, f.eyeY, f.z, p.x, p.y + 1.5, p.z)) v -= d < 35 ? 75 : d < 60 ? 55 : 40; else if (d < 60 && this.nav.sees(ft, p.tac)) v -= d < 30 ? 34 : 14; }
    let near = 0; for (const f of pals) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < 26) near += (26 - d) * .5; } v += Math.min(near, 22);
    if (this.mode.sides) v += own > 0 ? (loose ? 6 : 22) : own < 0 ? -22 : loose ? 14 : 4; for (const f of this.flags) { if (f.home) continue; const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < 20) v += f.owner === s.team ? (20 - d) * .8 : f.owner >= 0 ? -(20 - d) * .8 : 0; }
    for (const h of this.items) if (h.kind === 'mine' && h.team !== s.team && dist2(h.x, h.z, p.x, p.z) < 4) v -= 20; return v + this.rng.next() * 5;
  }
  respawn(s) {
    if (this.o.blades) rival(this, s);
    if (this.mode.comeIn) { const p = this.mode.comeIn(this, s); s.spawn(p.x, this.world.floor(p.x, p.y + .5, p.z), p.z, p.yaw, this.time); if (s.bot) s.bot.onSpawn(); this.mode.spawned?.(this, s); this.ev('spawn', s); if (s.kind) arrived(this, s); return; } let best = null, bs = -1e9; const foes = this.soldiers.filter(o => o.alive && o.team !== s.team), pals = this.mates(s), n = this.nav; for (const p of this.sp) { const v = this.worth(s, p, foes, pals); if (v > bs) { bs = v; best = p; } }
    // every proper spot is watched: come in anywhere quiet instead
    if (bs < -18 && !this.mode.coop && this.sp.length) for (let q = 0; q < 40; q++) { const t = this.rng.int(0, n.m - 1); if (!n.adj[t].length || n.ty_[t] > 6 || n.nodeAt(n.tx[t], n.ty_[t], n.tz[t]) < 0 || !this.joins(t)) continue; const p = { x: n.tx[t], y: n.ty_[t], z: n.tz[t], tac: t, team: -1, used: -99, bad: this.sp.some(q => this.time - q.bad < 8 && dist2(q.x, q.z, n.tx[t], n.tz[t]) < 10) ? this.time : -99, yaw: Math.atan2(n.tx[t], n.tz[t]) }, v = this.worth(s, p, foes, pals) - 6; if (v > bs) { bs = v; best = p; } }
    best.used = this.time; s.spawn(best.x, this.world.floor(best.x, best.y + .5, best.z), best.z, best.yaw, this.time); if (s.bot) { s.bot.onSpawn(); if (!s.kind) this.adapt[s.team].spawned(s); } this.mode.spawned?.(this, s); this.ev('spawn', s); if (s.kind && !this.mode.coop) arrived(this, s);
  }
  // only ground that is joined to the rest of the map
  joins(t) { if (!this.joined) { const n = this.nav, J = this.joined = new Uint8Array(n.m), q = [n.tacAt(this.map.spawns[0][0].x, this.map.spawns[0][0].y, this.map.spawns[0][0].z)]; J[q[0]] = 1; while (q.length) for (const b of n.adj[q.pop()]) if (!J[b]) { J[b] = 1; q.push(b); } } return this.joined[t]; }
  revive(s, at) { if (s.alive) return; if (at) { s.spawn(at.x, this.world.floor(at.x, at.y + .5, at.z), at.z, s.yaw, this.time); s.hp = s.maxHp * .6; if (s.bot) s.bot.onSpawn(); this.ev('spawn', s); } else this.respawn(s); this.ev('revive', s); }

  // ---------- bullets ----------
  shotStart(s, g) {
    this.noise(s, g.quiet ? 17 : 62, g.quiet ? 'quiet' : 'shot'); if (!g.quiet) this.ping(s); s.muzzleT = this.time;
  }
  bullet(s, g, yaw, pitch) {
    const cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp, w = this.world; let ox = s.x, oy = s.eyeY + (s.over || 0) - (!s.over && s.blockedAt(yaw, pitch) ? LOW : 0), oz = s.z, gone = 0, mul = 1, end = 150;
    for (let pass = 0; pass < 4; pass++) {
      const h = w.ray(ox, oy, oz, dx, dy, dz, 150 - gone, BULLET), wt = h ? h.t : 150 - gone, wb = h ? h.box : null, wx = h && h.exit, nx = h && h.nx, ny = h && h.ny, nz = h && h.nz;
      let v = null, vt = wt, part = '';
      for (const o of this.soldiers) if (o.alive && o.team !== s.team && !(o.down && !o.down.hp) && !(o.cq?.o === s && o.cq.k === 'held')) { const q = hitSoldier(o, ox, oy, oz, dx, dy, dz, vt); if (q && !(o.hero === 'xeno' && passes(this, o, s, g, dx, dz))) { v = o; vt = q.t; part = q.part; } }
      if (this.close) for (const o of this.soldiers) if (o.cq?.k === 'held' && o !== s && o.team === s.team) { const q = hitSoldier(o, ox, oy, oz, dx, dy, dz, vt); if (q) { this.shielded(o, s, g); this.ev('trace', s, gone + q.t, yaw, pitch); return; } } // somebody is being used as cover
      let dog = null; for (const o of this.dogs) if (o.team !== s.team && o.hp > 0) { const t = o.bk ? o.ray(ox, oy, oz, dx, dy, dz, vt) : near(ox, oy, oz, dx, dy, dz, o.x, o.y + .5, o.z, .42); if (t >= 0 && t < vt) { dog = o; v = null; vt = t; } }
      let it = null; for (const o of this.items) if ((o.kind === 'mine' || o.kind === 'sensor' || o.kind === 'trophy') && o.team !== s.team && o.stuck) { const t = near(ox, oy, oz, dx, dy, dz, o.x, o.y + .08, o.z, .2); if (t >= 0 && t < vt) { it = o; v = null; dog = null; vt = t; } }
      for (const o of this.helos) if (o.team !== s.team && o.hp > 0) { const t = near(ox, oy, oz, dx, dy, dz, o.x, o.y, o.z, 2.2); if (t >= 0 && t < vt) { this.hitHelo(o, s, g.dmg[0] * (g.pellets ? .4 : 1)); this.ev('trace', s, vt + gone, yaw, pitch); return; } }
      let tg = null; if (this.mode.finish) for (const o of this.tags) if (o.body && !o.live && o.team !== s.team && this.time - o.t > .8) { const t = near(ox, oy, oz, dx, dy, dz, o.x, o.y + .25, o.z, .42); if (t >= 0 && t < vt) { tg = o; v = dog = it = null; vt = t; } }
      let gr = null; for (const o of this.things) if (o.hp > 0 && o.team !== s.team && !o.gone) { const G = GEAR[o.kind], t = near(ox, oy, oz, dx, dy, dz, o.x, o.y + G.h * (G.c || .6), o.z, G.r); if (t >= 0 && t < vt) { gr = o; v = dog = it = tg = null; vt = t; } }
      const D = gone + vt; if (gr) { this.hitGear(gr, s, lerp(g.dmg[0], g.dmg[1], .3) * (g.pellets ? .5 : 1)); this.ev('trace', s, D, yaw, pitch); return; } if (tg) { this.hitBody(tg, s, lerp(g.dmg[0], g.dmg[1], .3) * (g.cls === 'Sniper' || g.pellets ? 1 : SOFT)); this.ev('trace', s, D, yaw, pitch); return; }
      if (v && this.blocked(v, dx, dz)) { this.ev('clang', { x: ox + dx * vt, y: oy + dy * vt, z: oz + dz * vt, v }, s); this.ev('trace', s, D, yaw, pitch); return; }
      if (v) { const k = clamp((D - g.range[0]) / (g.range[1] - g.range[0]), 0, 1); let d = lerp(g.dmg[0], g.dmg[1], k) * mul * (g.cls === 'Sniper' || g.pellets ? 1 : SOFT) * (part === 'head' ? (g.pellets ? 1 : g.headMul || 1.4) : part === 'chest' ? (g.chestMul || 1) : g.cls === 'Sniper' ? .85 : .95); s.st.hits++; this.damage(v, s, d, 'gun', { part, dist: D, wall: mul < 1, g, dx, dz, x: ox + dx * vt, y: oy + dy * vt, z: oz + dz * vt }); this.ev('trace', s, D, yaw, pitch); return; }
      if (dog?.bk && g.dart) { sedate(this, dog, s, dog.part, [ox + dx * vt, oy + dy * vt, oz + dz * vt]); this.ev('trace', s, D, yaw, pitch); return; } if (dog?.bk) { const k = clamp((D - g.range[0]) / (g.range[1] - g.range[0]), 0, 1); this.hitDog(dog, s, lerp(g.dmg[0], g.dmg[1], k) * (s.extra && this.dead ? 1 + this.dead.round * .14 : 1) * mul * (g.cls === 'Sniper' || g.pellets ? 1 : SOFT), false, dog.part, [ox + dx * vt, oy + dy * vt, oz + dz * vt]); this.ev('trace', s, D, yaw, pitch); return; } if (dog) { this.hitDog(dog, s, lerp(g.dmg[0], g.dmg[1], .3)); this.ev('trace', s, D, yaw, pitch); return; }
      if (it) { this.hitItem(it, s); this.ev('trace', s, D, yaw, pitch); return; }
      if (!h) { this.ev('trace', s, 150, yaw, pitch); return; }
      const px = ox + dx * wt, py = oy + dy * wt, pz = oz + dz * wt, mat = wb ? wb.mat : surfaceAt(w, px, 0, pz); this.ev('impact', { x: px, y: py, z: pz, nx, ny, nz, mat }, s); end = D;
      if (s.hero === 'bobcat' && nx !== undefined) { const b = bounce(this, s, px, py, pz, nx, ny, nz, dx, dy, dz); if (b) { this.ev('rico', s, { x: px, y: py, z: pz, X: b.x + b.dx * b.d, Y: b.y + b.dy * b.d, Z: b.z + b.dz * b.d }); if (b.o.bk) { this.hitDog(b.o, s, lerp(g.dmg[0], g.dmg[1], clamp((D + b.d - g.range[0]) / (g.range[1] - g.range[0]), 0, 1)) * SOFT * .72, false, 'chest', [b.x + b.dx * b.d, b.y + b.dy * b.d, b.z + b.dz * b.d]); break; } this.damage(b.o, s, lerp(g.dmg[0], g.dmg[1], clamp((D + b.d - g.range[0]) / (g.range[1] - g.range[0]), 0, 1)) * SOFT * .72, 'gun', { part: 'chest', dist: D + b.d, g, bank: true, dx: b.dx, dz: b.dz, x: b.x + b.dx * b.d, y: b.y + b.dy * b.d, z: b.z + b.dz * b.d }); s.st.hits++; break; } }
      if (!wb) break; const thick = Math.max(.02, wx - wt), loss = thick * (MATS[mat]?.pen ?? 200) / (g.pen * 26); mul *= (1 - loss) * (MATS[mat]?.pen < 30 ? .95 : .62); if (loss >= 1 || mul < .2) break;
      ox = px + dx * (thick + .01); oy = py + dy * (thick + .01); oz = pz + dz * (thick + .01); gone = D + thick + .01; if (gone > 120) break; this.ev('impact', { x: ox, y: oy, z: oz, nx: -nx, ny: -ny, nz: -nz, mat, exit: true }, s);
    }
    this.ev('trace', s, end, yaw, pitch);
  }
  // everybody the bullet nearly hit hears it go by
  crack(s, yaw, pitch, w = this.world) {
    if (s.g.quiet && s.g.cls !== 'Sniper') return; const cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp; for (const o of this.side[1 - s.team]) { if (!o.bot || !o.alive || o.down) continue; const x = o.x - s.x, y = o.y + o.eye * .7 - s.eyeY, z = o.z - s.z, t = x * dx + y * dy + z * dz; if (t < 14 || t > 170) continue; const q = Math.hypot(x - dx * t, y - dy * t, z - dz * t); if (q < 2.4 && w.clear(s.x, s.eyeY, s.z, s.x + dx * t, s.eyeY + dy * t, s.z + dz * t, BULLET)) o.bot.crack(s, q); }
  }

  hitHelo(o, s, d) { this.ev('hit', s, o, 'helo'); this.hurtHelo(o, s, d); }
  addDog(s, at) { this.dogs.push(new Dog(this, s, at)); }
  hitDog(o, s, d, quiet, part, at) { if (o.bk) return this.hitBeast(o, s, d, quiet, part, at); o.hp -= d; o.hurtBy = s; o.hitT = this.time; if (!quiet) s && this.ev('hit', s, o, 'dog'); if (o.hp <= 0) { if (s) { this.mode.onDown?.(this, s, 'dog'); this.award(s, 100, 'Dog down'); } this.ev(o.pal ? 'palup' : 'dogdown', o); } }
  // one of the horde. s: who did it, if anybody
  hitBeast(o, s, d, quiet, part = 'chest', at) {
    if (o.hp <= 0) return; o.hurt(d, part, s); const dead = o.hp <= 0; this.mode.onBeast?.(this, o, s, dead, part, quiet); if ((!quiet || dead) && s) this.ev('hit', s, o, part === 'head' ? 'head' : 'dog', { dead, ...(at ? { x: at[0], y: at[1], z: at[2] } : {}) }); if (!dead) return;
    const l = s ? Math.max(.1, dist2(o.x, o.z, s.x, s.z)) : 1; this.ev('beastdown', { k: o.bk, x: o.x, y: o.y, z: o.z, yaw: o.yaw, seed: o.seed, low: o.low ? 1 : 0, dx: s ? (o.x - s.x) / l : 0, dz: s ? (o.z - s.z) / l : 0, head: part === 'head' ? 1 : 0, lift: part === 'lift' ? 1 : 0, n: o.nid, ...(o.fl ? { fl: o.fl } : {}) }); if (o.K.boss) this.horde.felled(o); else if (s) { this.award(s, o.K.pay + (part === 'head' ? 10 : 0), o.K.name); s.st.beasts = (s.st.beasts || 0) + 1; }
  }
  // somebody who is down can be finished off, so nobody picks them up
  hitBody(g, s, d) { if (!this.tags.includes(g)) return; g.hp = (g.hp ?? 100) - d; this.ev('hit', s, g, 'body'); if (g.hp <= 0) { this.tags.splice(this.tags.indexOf(g), 1); this.award(s, 50, 'Finished'); this.ev('tag', s, g, 1); } }
  hitItem(o, s) { if (o.dead) return; o.dead = true; if (o.kind === 'mine') this.explode('mine', o.x, o.y + .2, o.z, s); this.award(s, 25, 'Equipment destroyed'); }

  // a riot shield stops what comes from the front while it is up, and what comes from behind while it hangs on your back
  blocked(v, dx, dz) { if (v.g.sword) return v.ads > .5 && !v.cq && dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw) > .4; if (!v.guns.some(G => G.g.shield)) return false; const f = dx * Math.sin(v.yaw) + dz * Math.cos(v.yaw); return v.g.shield ? f > .5 && !(v.meleeT > .2) : f < -.55; }

  // ---------- damage ----------
  // a knife that does not end it
  nick(v, a, d, kind, o) { this.damage(v, a, d, kind === 'fang' ? kind : 'blade', o); }
  damage(v, a, d, kind, o = {}) {
    if (!v.alive || (a && a !== v && a.team === v.team) || this.over) return; if (o.g?.dart && kind === 'gun') { if (v.hero !== 'xeno' || !untouched(this, v, a, kind)) doze(this, v, a, o.part); return; } if (v.raU > this.time && kind !== 'lift') d *= .8; if (kind !== 'lift' && (v.phT > this.time - PHASE && v.vOn || v.hero === 'xeno' && untouched(this, v, a, kind))) return; if (this.big) struck(this, v, a); if (v.kind === 'general' && v.shed) d *= BARE; if (a?.kind === 'general' && kind === 'katana') d *= v.ninja ? .4 : .5; if (v.kind === 'alucard' && !v.foe && a && !a.ninja && kind === 'gun') d *= .5; if (v.kind === 'volt' && (kind === 'gun' || kind === 'sentry')) d *= v.charged ? .5 : 1.2; else if (v.kind === 'medium' && (kind === 'cqc' || kind === 'katana')) d *= 1.7; else if (v.kind && v.kind !== 'alucard' && (kind === 'knife' || kind === 'throwknife') && ['general', 'volt', 'medium'].includes(v.kind)) { this.nick(v, a, 130, kind, o); return; } if (v.kind === 'alucard') { if (v.cq?.k === 'feed') { if (o.how !== 'finish' && kind !== 'knife') return; d = 1e4; } else if (kind === 'knife' || kind === 'throwknife') { this.nick(v, a, 130, kind, o); return; } else if ((kind === 'gun' || kind === 'sentry') && v.foe) d *= .5; } else if (a?.kind === 'alucard' && kind === 'throwknife') { this.nick(v, a, 34, 'fang', o); return; } const grit = v.hero && !v.kind && !v.baseHp && !this.mode.coop ? v.maxHp / 100 : 1; if (grit > 1 && a?.kind) d *= grit; if (v.hero === 'alligator' && v.cq && !v.kind && (kind === 'gun' || kind === 'sentry') && (v.cq.k === 'throw' || v.cq.k === 'hit' || v.cq.k === 'reach')) d *= .5; /* in the middle of it he is hard to hit */ /* the villains are made for heroes */ if (v.down) return this.finishOff(v, a, d, kind, o); if (a?.kind && v !== a && this.mode.pain) d *= this.mode.pain(a, kind, this); if (v.cq && !v.foe && this.close) d *= v.cq.k === 'hold' ? .75 : v.cq.o === a ? 1 : .5; if (this.time - v.spawnT < .6 && a) return;
    if (['frag', 'sticky', 'mine', 'strike', 'redline', 'nade40', 'stick40', 'rocket', 'car', 'c4', 'missile', 'napalm', 'gunner'].includes(kind) && (v.perks.has('flak') || v.perks.has('heavy') || v.suit)) d *= .5; if (v.big ? kind === 'throwknife' : kind === 'knife' || kind === 'throwknife' || o.g?.smoky && !o.wall) d = Math.max(d, grit > 1 && !a?.kind && !a?.hero ? 125 : v.maxHp); // a knife or a musket ball still ends it
    if (v.armor > 0) { const q = Math.min(v.armor, d * .75); v.armor -= q; d -= q; } v.hp -= d; v.hurtT = this.time; if (v.hp <= 0 && kind === 'cqc' && a && a !== v && !v.down && lifts(a) && o.how !== 'throat' && o.how !== 'finish') flop(this, v, a); else if (v.hp > 0 && asleep(v)) rouse(this, v); if (a && a !== v) { v.dmgBy.set(a, (v.dmgBy.get(a) || 0) + d); v.hitFromX = a.x; v.hitFromZ = a.z; v.hitDirT = this.time; }
    if (kind === 'gun') { const f = v.perks.has('nerve') ? .3 : 1; v.rp += this.rng.range(.3, 1.3) * f * DEG * (v.ads > .5 ? 1 : .6); v.ry += this.rng.range(-.9, .9) * f * DEG; }
    this.ev('hit', a, v, o.part || kind, { d, x: o.x, y: o.y, z: o.z, dead: v.hp <= 0, wall: o.wall }); if (v.bot && a && a !== v) v.bot.onHurt(a, d); this.mode.onHurt?.(this, v, a, d); if (v.hp <= 0 && !(v.kind === 'alucard' && !this.mode.coop && !v.falls && kind !== 'lift' && fell(this, v, a)) && !this.mode.fall?.(this, v, a, kind, o)) this.kill(v, a, kind, o);
  }
  // shot by their own side while somebody holds them up in front
  shielded(o, s, g) { const a = o.cq.o, d = lerp(g.dmg[0], g.dmg[1], .3) * (g.pellets ? 1 : SOFT) * .45; this.ev('hit', s, o, 'chest', { d, x: o.x, y: o.y + 1.2, z: o.z, dead: o.hp <= d }); o.hp -= d; if (o.hp <= 0) { o.cq = null; if (a.cq) a.cq = null; this.kill(o, a, 'cqc', {}); } }
  // somebody who is down. Where the mode lets you finish them, the one who put them there still gets the assist
  finishOff(v, a, d, kind, o) { const D = v.down; if (!D.hp || this.time - D.st < .5) return; if (a && a !== v) v.dmgBy.set(a, (v.dmgBy.get(a) || 0) + d); D.hp -= d; this.ev('hit', a, v, o.part || kind, { d, x: o.x, y: o.y, z: o.z, dead: D.hp <= 0, wall: o.wall }); if (D.hp <= 0) this.kill(v, a, kind, o); }
  kill(v, a, kind, o) {
    if (v.cq) letGo(this, v); if (v === this.boss && !this.mode.coop) { this.ev('boss', v, 'dead'); this.say(1 - v.team, 'villain_dead'); this.boss = null; }
    v.alive = false; v.hp = 0; v.st.deaths++; v.deathT = this.time; v.respawnAt = v.extra ? 0 : this.time + this.mode.delay + (v.human ? 0 : this.rng.range(.2, 1.4)); v.killer = a; v.killKind = kind; v.killWith = o.g ? o.g.name : kind; v.planting = false; v.st.best = Math.max(v.st.best, v.life); const now = this.time;
    if (v.throwing && v.throwing.kind === 'frag' && v.throwing.cook > .1) this.items.push(this.mkItem(v, 'frag', v.x, v.y + 1, v.z, 0, 1, 0, 3.5 - v.throwing.cook)); v.throwing = null;
    settled(this, v); const how = a && a !== v && a.team !== v.team ? habit(this, a, kind, o) : null; if (this.pub) duel(this, v, a); this.ev('kill', v, a, kind, { how, head: o.part === 'head', wall: o.wall, dist: o.dist, gun: o.g?.id, dx: o.dx || 0, dz: o.dz || 0, part: o.part });
    if (a && a !== v) {
      a.st.kills++; a.life++; if (o.part === 'head') a.st.heads++; let label = 'Kill', n = 100; this.award(a, n, label); const medal = (t, p) => { this.award(a, p, t); this.ev('medal', a, t); };
      if (this.first && !this.mode.coop) { this.first = false; medal('First blood', 100); } if (o.part === 'head') medal('Headshot', 25); if (o.wall) medal('Through the wall', 50); if (o.dist > 38 && kind === 'gun') medal('Longshot', 50); if (a.lastKiller === v) { medal('Payback', 25); a.lastKiller = null; } if (a.alive && a.hp < 25) medal('Close call', 25); if (v.life >= 5) medal('Shut down', 50);
      if (!a.alive) medal('From the grave', 50); for (const [p] of v.dmgBy) if (p !== a && p.team === a.team && v.recentHit === p) medal('Saved a friend', 25);
      a.multi = now - a.multiT < 4.5 ? a.multi + 1 : 1; a.multiT = now; if (a.multi > 1) medal(['', '', 'Double kill', 'Triple kill', 'Fury kill', 'Frenzy kill'][Math.min(5, a.multi)], 50 * a.multi); if ([5, 10, 15, 20].includes(a.life)) { medal(a.life + ' in a row', 100); }
      for (const [p, d] of v.dmgBy) if (p !== a && p.team === a.team && d > 18) { p.st.assists++; this.award(p, clamp(Math.round(d), 20, 75), 'Assist'); } v.lastKiller = a; if (!STREAKED.has(kind)) this.streakTick(a, true);
      if (this.packs.length < 24) this.packs.push({ x: v.x, y: this.world.floor(v.x, v.y + .3, v.z), z: v.z, t: now });
    }
    v.life = 0; v.streakN = 0; if (v.ride) this.unride(v); if (v.bot) v.bot.onDeath(); for (const s of this.soldiers) if (s.bot && s.alive) s.bot.onKillSeen(v, a); this.intel[1 - v.team].onKill(v); if (this.adapt && !this.guest) this.adapt[v.team].onKill(v, a, kind, o); if (!this.o.guest) this.pressed(v, a); this.mode.onKill(this, v, a, kind, o); if (a && a !== v && !this.o.guest && a.team !== v.team && a.perks?.has('hotmic') && v.def) { let b = null, bd = 26; for (const q of this.side[v.team]) if (q.alive && q !== v) { const d = dist2(q.x, q.z, v.x, v.z); if (d < bd) { bd = d; b = q; } } if (b && !b.perks.has('cold')) { this.ping(b); if (a.bot) this.intel[a.team].report(b, b.x, b.y, b.z); } this.ev('mic', v, a); } for (const p of this.sp) if (dist2(p.x, p.z, v.x, v.z) < 10) p.bad = now;
  }
  meleeTarget(s) { let b = null, bd = 2.7; const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw); for (const o of this.soldiers) if (o.alive && !(o.down && !o.down.hp) && o.team !== s.team && Math.abs(o.y - s.y) < 1.5) { const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz); if (d < bd && (dx * fx + dz * fz) / d > .8 && (this.world.clear(s.x, s.eyeY, s.z, o.x, o.y + o.eye * .7, o.z, BULLET) || d < 1.5 && this.world.clear(s.x, s.y + .4, s.z, o.x, o.y + .3, o.z, BULLET))) { bd = d; b = o; } } return b; }
  melee(s) {
    if (this.mode.punch?.(this, s)) return;
    const t = this.meleeTarget(s); if (t) { this.damage(t, s, 135, 'knife', { dx: t.x - s.x, dz: t.z - s.z, x: t.x, y: t.y + 1.1, z: t.z }); this.ev('stab', s, t); return; }
    for (const d of this.dogs) if (d.team !== s.team && dist2(d.x, d.z, s.x, s.z) < (d.bk ? 1.9 + d.K.r : 2)) { if (!d.bk) this.hitDog(d, s, 999, true); else if (Math.abs(d.y - s.y) < 1.5 && Math.abs(wrap(Math.atan2(s.x - d.x, s.z - d.z) - s.yaw)) < .8) { this.hitDog(d, s, 150); this.ev('stab', s, null); break; } } for (const o of this.things.slice()) if (o.hp > 0 && o.team !== s.team && dist2(o.x, o.z, s.x, s.z) < 1.9 && Math.abs(o.y - s.y) < 1.5) this.hitGear(o, s, 190, true);
    const cp = Math.cos(s.pitch), h = this.world.ray(s.x, s.eyeY, s.z, -Math.sin(s.yaw) * cp, Math.sin(s.pitch), -Math.cos(s.yaw) * cp, 1.5, BULLET); if (h) this.ev('scrape', s);
  }

  // ---------- noise ----------
  footstep(s) { const soft = (s.perks.has('soft') ? .28 : 1) * (s.tp && !s.stance && s.moving < 3 ? .5 : 1), r = (s.sprinting ? 17 : s.stance ? 3.5 : 10.5) * soft; this.ev('step', s, soft); this.noise(s, r, 'step'); }
  noise(s, r, kind) {
    if (this.horde && r > 12) this.horde.hear(s, Math.min(70, r));
    for (const o of this.soldiers) if (o.bot && o.alive && o.team !== s.team) { const ear = kind === 'step' || kind === 'land' || kind === 'slide' || kind === 'reload' || kind === 'mantle' ? (o.perks.has('ear') ? 1.7 : 1) : 1, dx = o.x - s.x, dz = o.z - s.z, dy = (o.y - s.y) * 1.6, d2 = dx * dx + dz * dz + dy * dy, R = r * ear; if (d2 < R * R) o.bot.hear(s, Math.sqrt(d2), R, kind); }
  }

  // ---------- radar ----------
  ping(s) { s.pingT = this.time; s.px = s.x; s.pz = s.z; s.py = s.y; }
  stepRadar() { const now = this.time; for (const s of this.soldiers) if (now < s.tellT && s.alive) this.ping(s); for (const t of [0, 1]) { const r = this.radar[t]; if (now < r.satcom && now > r.next) { r.next = now + 3; for (const s of this.soldiers) if (s.alive && s.team !== t && !s.perks.has('low')) this.ping(s); this.ev('sweep', t); } if (now < r.sweep) for (const s of this.soldiers) if (s.alive && s.team !== t) { s.pingT = now; s.px = s.x; s.pz = s.z; s.py = s.y; } } }
  jammed(t) { return this.time < this.radar[t].jam || this.time < this.radar[t].emp; }
  onRadar(s, t) { return !this.jammed(t) && this.time - s.pingT < 2.4; }

  // ---------- equipment ----------
  mkItem(s, kind, x, y, z, vx, vy, vz, fuse) { return { kind, owner: s, team: s.team, x, y, z, vx, vy, vz, t: fuse, age: 0, stuck: false, on: null, rot: this.rng.next() * 6, bn: 0 }; }
  static speed(kind) { return { frag: 17.5, sticky: 17.5, flash: 18, stun: 18, smoke: 16, knife: 34, mine: 4.5, trophy: 4.5, sensor: 13 }[kind]; }
  throwItem(s, kind, held, cook) {
    const p = clamp(s.aimPitch + (kind === 'knife' ? .012 : kind === 'mine' || kind === 'trophy' ? -.1 : .13), -1.4, 1.4), v = held ? Match.speed(kind) : .1, cp = Math.cos(p), y = s.aimYaw; const fx = -Math.sin(y), fz = -Math.cos(y);
    let x = s.x + fx * .35, z = s.z + fz * .35; if (this.world.ray(s.x, s.eyeY, s.z, fx, 0, fz, .45, BULLET)) { x = s.x; z = s.z; }
    this.items.push(this.mkItem(s, kind, x, s.eyeY - .05, z, fx * cp * v + s.vx * .35, Math.sin(p) * v + (s.grounded ? 0 : s.vy * .4), fz * cp * v + s.vz * .35, { frag: 3.5 - cook, flash: 1.15, stun: 1.05, smoke: 1.3, sticky: 2.0, mine: 999, knife: 12, sensor: 20, trophy: 90 }[kind])); this.ev('throw', s, kind);
  }
  // the swordsman's knives bend a little toward the chest of whoever they were thrown at
  seek(o, v, dt) { let b = o.tg; if (!b) { let q = .97; for (const e of this.soldiers) if (e.alive && !e.down && e.team !== o.team && !(e.cq?.k === 'held')) { const x = e.x - o.x, y = e.y + e.eye * .76 - o.y, z = e.z - o.z, d = Math.hypot(x, y, z) || 1, c = (x * o.vx + y * o.vy + z * o.vz) / d / (v || 1); if (d < 32 && c > q && this.world.clear(o.x, o.y, o.z, e.x, e.y + e.eye * .76, e.z, BULLET)) { q = c; b = e; } } o.tg = b || (o.tg = null); } if (!b?.alive) return; const x = b.x - o.x, y = b.y + b.eye * .76 - o.y, z = b.z - o.z, d = Math.hypot(x, y, z) || 1, k = 1 - Math.exp(-6 * dt); o.vx += (x / d * v - o.vx) * k; o.vy += (y / d * v - o.vy) * k; o.vz += (z / d * v - o.vz) * k; }
  launch(s, g) { // grenade launchers and rockets are thrown items with their own flight
    const k = g.launch, v = { nade40: 42, stick40: 38, rocket: 52 }[k], cp = Math.cos(s.aimPitch), fx = -Math.sin(s.aimYaw) * cp, fy = Math.sin(s.aimPitch), fz = -Math.cos(s.aimYaw) * cp; this.items.push(this.mkItem(s, k, s.x + fx * .4, s.eyeY - .06 + fy * .4, s.z + fz * .4, fx * v, fy * v + (k === 'rocket' ? 0 : 1.2), fz * v, k === 'stick40' ? 9 : 6)); this.ev('throw', s, k);
  }
  stepItems(dt) {
    const w = this.world;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const o = this.items[i]; o.age += dt; o.t -= dt; if (o.dead) { this.items.splice(i, 1); continue; } if (o.kind === 'fist' || o.kind === 'junk' || o.kind === 'dart') { flying(this, o, dt); if (o.dead) this.items.splice(i, 1); continue; }
      if (!o.stuck) {
        o.vy -= (o.kind === 'rocket' ? 0 : o.kind === 'knife' ? 4 : 13) * dt; const shell = o.kind === 'rocket' || o.kind === 'nade40'; if (shell) for (const q of this.helos) if (q.team !== o.team && q.hp > 0 && Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z) < 3.2) { this.hurtHelo(q, o.owner, o.kind === 'rocket' ? 1000 : 400); o.t = 0; } const v = Math.hypot(o.vx, o.vy, o.vz); let left = v * dt, g = 0; o.rot += dt * 9; if (o.kind === 'knife' && o.owner.ninja) this.seek(o, v, dt);
        while (left > 1e-4 && g++ < 4) {
          const s = Math.hypot(o.vx, o.vy, o.vz); if (s < .05) break; const dx = o.vx / s, dy = o.vy / s, dz = o.vz / s; let body = null;
          if (o.kind === 'knife' || o.kind === 'sticky' || o.kind === 'stick40' || shell) for (const q of this.soldiers) if (q.alive && q.team !== o.team) { const h = hitSoldier(q, o.x, o.y, o.z, dx, dy, dz, left + .1); if (h) { body = q; break; } } if (!body && this.horde && (o.kind === 'knife' || o.kind === 'sticky' || o.kind === 'stick40' || shell)) for (const q of this.dogs) if (q.bk && q.hp > 0) { const h = q.ray(o.x, o.y, o.z, dx, dy, dz, left + .1); if (h >= 0) { body = q; break; } }
          if (body && shell) { o.t = 0; break; } if (body?.bk && o.kind === 'knife') { this.hitDog(body, o.owner, 170, false, body.part, [o.x, o.y, o.z]); o.stuck = o.landed = true; o.y = w.floor(o.x, body.y + .3, o.z); break; } if (body && o.kind === 'knife' && o.team !== body.team && body.g.sword && this.blocked(body, dx, dz)) { this.ev('clang', { x: o.x, y: o.y, z: o.z, v: body }, o.owner); o.dead = true; break; } if (body && o.kind === 'knife') { const hd = o.y > body.y + body.eye - .13; this.damage(body, o.owner, body.foe && hd ? 420 : 160, 'throwknife', { part: hd ? 'head' : undefined, head: hd, dx, dz, x: o.x, y: o.y, z: o.z }); o.stuck = true; o.x = body.x; o.z = body.z; o.y = w.floor(body.x, body.y + .3, body.z); o.landed = true; break; } if (body) { o.stuck = true; o.on = body; o.ox = o.x - body.x; o.oy = Math.max(.3, o.y - body.y); o.oz = o.z - body.z; if (o.kind === 'stick40') o.t = 1.5; this.ev('stick', o, body); break; }
          const h = w.ray(o.x, o.y, o.z, dx, dy, dz, left + .06, BULLET); if (!h || h.t > left + .05) { o.x += dx * left; o.y += dy * left; o.z += dz * left; break; }
          const t = Math.max(0, h.t - .06); o.x += dx * t; o.y += dy * t; o.z += dz * t; left -= t;
          if (shell) { o.t = 0; o.x += h.nx * .1; o.y += h.ny * .1; o.z += h.nz * .1; break; } if (o.kind === 'stick40') o.t = Math.min(o.t, 1.5); if (o.kind === 'sticky' || o.kind === 'stick40' || o.kind === 'knife' || o.kind === 'sensor' || o.kind === 'c4' || ((o.kind === 'mine' || o.kind === 'trophy') && h.ny > .5)) { o.stuck = true; o.landed = true; o.nx = h.nx; o.ny = h.ny; o.nz = h.nz; this.ev('stick', o, null); if (o.shade) this.mode.shade?.(this, o); if (o.kind === 'mine') o.arm = this.time + .9; break; }
          const d = o.vx * h.nx + o.vy * h.ny + o.vz * h.nz, e = h.ny > .5 ? 1.38 : 1.5; o.vx -= e * d * h.nx; o.vy -= e * d * h.ny; o.vz -= e * d * h.nz; const f = h.ny > .5 ? .78 : .85; o.vx *= f; o.vz *= f; if (h.ny > .5 && Math.abs(o.vy) < 1.1) { o.vy = 0; if (Math.hypot(o.vx, o.vz) < .5) o.stuck = true; } if (Math.abs(d) > 1.5) this.ev('bounce', o); o.bn++;
        }
      } else if (o.on) { if (o.on.alive) { o.x = o.on.x + o.ox; o.y = o.on.y + o.oy; o.z = o.on.z + o.oz; } else { o.on = null; o.y = w.floor(o.x, o.y, o.z) + .05; } }
      const k = o.kind;
      if (k === 'mine') { if (o.stuck && this.time > o.arm) { for (const s of this.soldiers) if (s.alive && !s.down && s.team !== o.team && Math.abs(s.y - o.y) < 1.6 && dist2(s.x, s.z, o.x, o.z) < 2.1 && w.clear(o.x, o.y + .3, o.z, s.x, s.y + .7, s.z, BULLET)) { if (!o.trip) { o.trip = this.time + .3; this.ev('trip', o); } } if (this.horde && !o.trip) for (const s of this.dogs) if (s.bk && s.hp > 0 && Math.abs(s.y - o.y) < 1.6 && dist2(s.x, s.z, o.x, o.z) < 1.7) { o.trip = this.time + .3; this.ev('trip', o); break; } if (o.trip && this.time > o.trip) { this.explode('mine', o.x, o.y + .25, o.z, o.owner); o.dead = true; } } }
      else if (k === 'knife') { if (o.stuck && o.age > .4) for (const s of this.soldiers) if (s === o.owner && s.alive && dist2(s.x, s.z, o.x, o.z) < 1.2 && Math.abs(s.y - o.y) < 1.6) { s.nLethal++; o.dead = true; this.ev('pickup', s, 'knife'); } if (o.t < 0) o.dead = true; }
      else if (k === 'sensor') { if (o.stuck && this.time > (o.nextP || 0)) { o.nextP = this.time + 1.4; for (const s of this.soldiers) if (s.alive && s.team !== o.team && dist2(s.x, s.z, o.x, o.z) < 11) this.ping(s); this.ev('sensor', o); } if (o.t < 0) o.dead = true; }
      else if (k === 'trophy') { if (o.t < 0) o.dead = true; else if (o.stuck && o.age > 1) this.trophy(o); }
      else if (k === 'marker') { if (o.t < 0) o.dead = true; else if (!o.cal && o.age > 1 && (o.stuck || o.age > 3)) { o.cal = true; drop9(this, o); } }
      else if (o.t <= 0) { o.dead = true; if (k === 'frag' || k === 'sticky' || k === 'stick40' || k === 'nade40' || k === 'rocket' || k === 'c4') this.explode(k, o.x, o.y + .1, o.z, o.owner); else if (k === 'smoke') { this.smokes.push({ x: o.x, y: o.y, z: o.z, t: 0, r: 0 }); this.ev('smoke', o); } else this.blind(k, o); }
      if (o.dead) this.items.splice(i, 1);
    }
    this.stepSmoke(dt);
    for (let i = this.packs.length - 1; i >= 0; i--) { const p = this.packs[i]; if (this.time - p.t > 25) { this.packs.splice(i, 1); continue; } for (const s of this.soldiers) if (s.alive && s.perks.has('scav') && this.time - p.t > .3 && dist2(s.x, s.z, p.x, p.z) < 1.1 && Math.abs(s.y - p.y) < 1.4) { for (const G of s.guns) G.spare = Math.min(G.g.spare, G.spare + G.g.mag); this.packs.splice(i, 1); this.ev('pickup', s, 'ammo'); break; } }
  }
  // knocks down what is flying at it, twice, then it is spent
  trophy(o) { const y = o.y + .45, see = q => Math.hypot(q.x - o.x, q.y - y, q.z - o.z) < 7.5 && this.world.clear(o.x, y, o.z, q.x, q.y + .05, q.z, BULLET); let q = this.items.find(q => q.team !== o.team && !q.dead && !q.on && SHOT.has(q.kind) && q.t > 0 && see(q)); if (q) q.dead = true; else { q = this.things.find(q => q.kind === 'missile' && q.team !== o.team && !q.gone && Math.hypot(q.x - o.x, q.y - y, q.z - o.z) < 13); if (!q) return; q.gone = true; if (q.owner.ride === q) this.unride(q.owner); } o.used = (o.used || 0) + 1; this.award(o.owner, 50, 'Intercepted'); this.ev('zap', o, { x: q.x, y: q.y, z: q.z }); if (o.used > 1) o.dead = true; }
  stepSmoke(dt) { for (let i = this.smokes.length - 1; i >= 0; i--) { const s = this.smokes[i]; s.t += dt; s.r = s.t < 1.4 ? 3.9 * Math.sqrt(s.t / 1.4) : s.t > 9 ? 3.9 * Math.max(0, 1 - (s.t - 9) / 2) : 3.9; if (s.t > 11) this.smokes.splice(i, 1); } }
  smokeBlocks(ax, ay, az, bx, by, bz) { for (const s of this.smokes) { if (s.r < 1.5) continue; const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz, t = clamp(((s.x - ax) * dx + (s.y + 1.2 - ay) * dy + (s.z - az) * dz) / l2, 0, 1), x = ax + dx * t - s.x, y = ay + dy * t - s.y - 1.2, z = az + dz * t - s.z; if (x * x + y * y + z * z < s.r * s.r * .72) return true; } return false; }
  explode(kind, x, y, z, owner, R, dmg) {
    R = R || { frag: 6.4, sticky: 5.6, mine: 4.6, strike: 7, redline: 4.5, nade40: 4.8, stick40: 5, rocket: 6, car: 5.4, c4: 6.2, missile: 8.5, napalm: 4.4, gunner: 2.5 }[kind] || 6; dmg = dmg || { frag: 165, sticky: 170, mine: 160, strike: 240, redline: 140, nade40: 150, stick40: 150, rocket: 190, car: 220, c4: 230, missile: 280, napalm: 190, gunner: 62 }[kind] || 150; this.ev('boom', kind, x, y, z); if (this.horde) this.horde.hear({ x, y, z }, 70); if (this.locks && !this.o.guest) blast(this, x, y, z, R);
    for (const s of this.soldiers) {
      if (!s.alive) continue; const cy = s.y + s.eye * .6, d = Math.hypot(s.x - x, cy - y, s.z - z); if (d > R) continue; if (owner && s.team === owner.team && s !== owner) continue; if ((kind === 'redline' || kind === 'pop') && s === owner) continue;
      const a = this.world.clear(x, y + .15, z, s.x, cy, s.z, BULLET), b = this.world.clear(x, y + .15, z, s.x, s.eyeY, s.z, BULLET); if (!a && !b) continue; let k = d < 1.6 ? 1 : 1 - (d - 1.6) / (R - 1.6) * .82; if (!a || !b) k *= .6; const l = Math.max(.3, d); this.damage(s, owner, dmg * k * (s === owner ? this.mode.coop && kind === 'mine' ? .25 : .8 : 1), kind, { dx: (s.x - x) / l, dz: (s.z - z) / l, x: s.x, y: cy, z: s.z });
    }
    if (this.mode.finish && owner) for (const g of this.tags.slice()) if (g.body && !g.live && g.team !== owner.team && this.time - g.t > .8 && Math.hypot(g.x - x, g.y - y, g.z - z) < R * .7) this.hitBody(g, owner, dmg);
    if (owner) for (const o of this.things.slice()) if (o.hp > 0 && o.team !== owner.team) { const d = Math.hypot(o.x - x, o.y + .5 - y, o.z - z); if (d < R) this.hitGear(o, owner, dmg * 1.5 * (1 - d / R * .7), true); }
    for (const d of this.dogs) if (d.bk) { const q = d.gap(x, y, z); if (d.hp > 0 && q < R && this.world.clear(x, y + .15, z, d.x, d.y + d.chest, d.z, BULLET)) this.hitBeast(d, owner, dmg * 1.6 * (1 - Math.max(0, q - 1) / R * .8), owner ? false : true); } else if (Math.hypot(d.x - x, d.y - y, d.z - z) < R * .7 && (!owner || d.team !== owner.team)) { if (owner && d.hp > 0) this.hitDog(d, owner, 999, true); d.hp = 0; } for (const o of this.items) if ((o.kind === 'mine' || o.kind === 'sensor' || o.kind === 'trophy') && o.stuck && !o.dead && Math.hypot(o.x - x, o.y - y, o.z - z) < R * .6 && (!owner || o.team !== owner.team)) o.dead = true;
  }
  blind(kind, o) {
    this.ev('boom', kind, o.x, o.y, o.z); const R = kind === 'flash' ? 15 : 6.5;
    for (const s of this.soldiers) { if (!s.alive || (s.team === o.team && s !== o.owner)) continue; const d = Math.hypot(s.x - o.x, s.eyeY - o.y, s.z - o.z); if (d > R || !this.world.clear(o.x, o.y + .2, o.z, s.x, s.eyeY, s.z, SIGHT)) continue; const m = s.perks.has('tacmask') ? .35 : 1;
      if (kind === 'flash') { const f = ((o.x - s.x) * -Math.sin(s.yaw) + (o.z - s.z) * -Math.cos(s.yaw)) / Math.max(.1, d); const k = (f > .4 ? 1 : f > -.2 ? .55 : .22) * (1 - d / R * .6); s.flashT = Math.max(s.flashT, 3.4 * k * m); if (3.4 * k * m > .8 && s !== o.owner) this.award(o.owner, 25, 'Flashed'); } else { s.stunT = Math.max(s.stunT, 3.6 * (1 - d / R * .4) * m); if (s !== o.owner) this.award(o.owner, 25, 'Stunned'); } this.ev('blinded', s, s.flashT, s.stunT); if (s.bot) s.bot.onBlind(kind); }
  }

  // ---------- streaks ----------
  streakTick(s, kill) { if (this.mode.bonus || this.mode.noStreaks) return;
    const L = streaksOf(s.lo), hl = s.perks.has('hardline') ? 1 : 0; let n;
    if (s.lo.pack === 'support') { n = ++s.supportCount; } else { if (!kill) return; n = s.lo.pack === 'assault' ? s.streakN = (s.streakN || 0) + 1 : s.life; }
    for (const [k, c] of L) if (n === Math.max(1, c - hl)) { if (k === 'perk') { const p = s.streakPerk(); if (p) this.ev('perk', s, p); } else if (k === 'allperks') { while (s.streakPerk()); this.ev('perk', s, 'all'); this.say(s.team, 'allperks'); } else { s.ready.push(k); this.ev('streak', s, k); } }
    if (s.lo.pack === 'support' && n >= L[L.length - 1][1] - hl) s.supportCount = 0;
  }
}
Object.assign(Match.prototype, StreakOps);
function near(ox, oy, oz, dx, dy, dz, x, y, z, r) { const a = x - ox, b = y - oy, c = z - oz, t = a * dx + b * dy + c * dz; if (t < 0) return -1; const q = a * a + b * b + c * c - t * t; return q < r * r ? t - Math.sqrt(r * r - q) : -1; }
