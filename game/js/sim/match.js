// The match: owns soldiers, bullets, equipment, streaks, spawns, scoring and what each squad can see on radar.
import { clamp, dist2, Rng, DEG, lerp } from './util.js';
import { MATS, SIGHT, BULLET, SOLID } from './world.js';
import { Soldier, hitSoldier, HEIGHT } from './soldier.js';
import { MODES } from './modes.js';
import { PACKAGES, STREAKS, DIFFICULTY } from './data.js';
import { surfaceAt } from '../maps/build.js';
import { Bot, Intel } from './bots.js';
import { Dog } from './dog.js';

const SOFT = .72; // how hard bullets hit: lower means longer fights
export class Match {
  // o.people: who is a real player, [{ team, i, peer }]. The one with peer === o.me sits at this screen; the others are driven over the network (see js/net).
  // o: { map, nav, mode, squads: [mine, theirs], human (index in squad 0 or -1), skill: [ours, theirs], seed, limit, time, pre }
  constructor(o) {
    this.o = o; this.map = o.map; this.world = o.map.world; this.nav = o.nav; this.rng = new Rng(o.seed || 1); this.mode = MODES[o.mode]; this.time = 0; this.events = []; this.over = false; this.score = [0, 0];
    this.limit = o.limit || this.mode.limit; this.preLen = o.pre ?? 5; this.preT = this.preLen; this.endT = this.preT + (o.time || this.mode.time); this.items = []; this.smokes = []; this.dogs = []; this.helos = []; this.strikes = []; this.packs = []; this.tags = []; this.flags = []; this.first = true; this.lead = -1;
    this.radar = [0, 1].map(() => ({ satcom: 0, sweep: 0, jam: 0, next: 0 })); this.orders = [null, null];
    this.soldiers = []; for (const t of [0, 1]) o.squads[t].members.slice(0, 6).forEach((d, i) => { const p = o.people?.find(q => q.team === t && q.i === i), s = new Soldier(this, this.soldiers.length, t, d, o.people ? !!p : t === 0 && i === o.human); s.peer = p ? p.peer : null; this.soldiers.push(s); });
    for (const s of this.soldiers) { s.pingT = -99; s.px = s.pz = 0; }
    this.human = this.soldiers.find(s => s.human && (!o.people || s.peer === o.me)) || null;
    // spots a squad may start a round on: never one the other side can see from its own
    this.safe = [0, 1].map(k => { const see = this.map.spawns[k].map(p => this.map.spawns[1 - k].filter(q => this.world.clear(p.x, p.y + 1.6, p.z, q.x, q.y + 1.5, q.z)).length), o = see.map((n, i) => [n, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, Math.max(6, see.filter(n => !n).length)).map(q => q[1]).sort((a, b) => a - b); return o.map(i => this.map.spawns[k][i]); });
    this.sp = [...this.map.spawns[0], ...this.map.spawns[1], ...this.map.neutral].map(s => ({ ...s, tac: this.nav.tacAt(s.x, s.y, s.z), used: -99, bad: -99 }));
    this.intel = [new Intel(this, 0), new Intel(this, 1)];
    const roll = [0, 1].map(t => { const l = this.rng.shuffle([.1, .27, .44, .6, .76, .92]), e = (o.edge?.[t] || 0) + this.rng.gauss() * .035; return l.map(v => v + this.rng.range(-.07, .07) + e); }); // mixed: both sides draw from the same spread
    for (const s of this.soldiers) if (!s.human && !o.guest) { const k = o.skill?.[s.team] ?? 'mixed'; s.bot = new Bot(this, s, clamp(k === 'mixed' ? roll[s.team].pop() ?? .5 : k + this.rng.gauss() * .06, .02, 1)); }
    this.mode.init(this); this.resetRound(true);
  }
  ev(type, a, b, c, d) { this.events.push({ type, a, b, c, d, t: this.time }); }
  say(team, key) { this.ev('say', team, key); }
  preT0() { return Math.max(this.preT, this.roundT || 0); }
  get frozen() { return this.time < this.preT || this.over; }
  get left() { return Math.max(0, this.mode.rounds ? (this.bomb?.state === 'armed' ? this.bomb.t : this.roundEnd - Math.max(this.time, this.preT)) : this.endT - Math.max(this.time, this.preT)); }
  order(s, o) { this.orders[s.team] = { ...o, by: s }; for (const q of this.mates(s)) if (q.bot) { q.bot.decT = 0; if (q.bot.goal) q.bot.goal.until = 0; } }
  mates(s) { return this.soldiers.filter(o => o.team === s.team && o !== s && o.alive); }

  resetRound(first) {
    this.preT = this.time + this.preLen; this.items.length = 0; this.smokes.length = 0; this.dogs.length = 0; this.strikes.length = 0; this.helos.length = 0; const used = [0, 0];
    const flip = this.mode.rounds ? this.attack : 0; if (this.mode.setup) this.mode.setup(this); // in round modes the attackers always come from the west
    for (const s of this.soldiers) { const side = this.mode.id === 'boogey' ? s.team : this.mode.rounds ? (s.team === flip ? 0 : 1) : s.team, l = this.mode.rounds && this.mode.id !== 'boogey' ? this.safe[side] : this.map.spawns[side], p = l[(used[s.team]++) % l.length]; s.spawn(p.x, this.world.floor(p.x, p.y + .5, p.z), p.z, p.yaw, this.time); if (s.bot) s.bot.onSpawn(); this.ev('spawn', s); }
    for (const i of this.intel) i.reset(); if (!first) this.ev('newround');
  }

  step(dt) {
    if (this.over) { this.time += dt; return; }
    this.time += dt; this.heavy = 0; if (!this.frozen) this.mode.step(this, dt);
    for (const i of this.intel) i.step(dt);
    for (const s of this.soldiers) { if (s.alive) { if (s.net) s.net.step(dt); else { if (s.bot) s.bot.step(dt); s.step(dt); } } else if (this.mode.canRespawn(this) && this.time >= s.respawnAt && s.respawnAt > 0 && !(s === this.human && this.holdRespawn) && !s.net?.holding()) this.respawn(s); }
    this.stepItems(dt); for (let i = this.dogs.length - 1; i >= 0; i--) if (!this.dogs[i].step(dt)) this.dogs.splice(i, 1); this.stepAir(dt); this.stepRadar();
    if (!this.frozen && !this.mode.rounds) { const a = this.score[0], b = this.score[1], ld = a > b ? 0 : b > a ? 1 : -1; if (ld !== this.lead && ld >= 0 && Math.max(a, b) > this.limit * .1) { if (this.lead >= -1) { this.say(ld, 'lead'); this.say(1 - ld, 'behind'); } this.lead = ld; } }
    if (this.score[0] >= this.limit || this.score[1] >= this.limit || (!this.mode.rounds && this.time >= this.endT)) this.finish();
  }
  finish() { this.over = true; const [a, b] = this.score; this.winner = a > b ? 0 : b > a ? 1 : -1; this.ev('over', this.winner); }
  addScore(t, n) { this.score[t] = Math.min(this.limit, this.score[t] + n); }
  award(s, n, label) { s.st.score += n; this.ev('score', s, n, label); }

  // ---------- spawning ----------
  respawn(s) {
    let best = null, bs = -1e9; const foes = this.soldiers.filter(o => o.alive && o.team !== s.team), pals = this.mates(s);
    for (const p of this.sp) {
      let v = p.team === s.team ? 6 : p.team < 0 ? 2 : -4; if (this.time - p.used < 2.5) v -= 30; if (this.time - p.bad < 6) v -= 14;
      for (const f of foes) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < 9) v -= 120; else if (d < 24) v -= (24 - d) * 2.2; const ft = f.tac ?? this.nav.tacAt(f.x, f.y, f.z); if (d < 55 && this.nav.sees(ft, p.tac)) v -= d < 30 ? 46 : 26; }
      for (const f of pals) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < 26) v += (26 - d) * .5; }
      for (const f of this.flags) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < 20) v += f.owner === s.team ? (20 - d) * .8 : f.owner >= 0 ? -(20 - d) * .8 : 0; }
      for (const h of this.items) if (h.kind === 'mine' && h.team !== s.team && dist2(h.x, h.z, p.x, p.z) < 4) v -= 20;
      v += this.rng.next() * 5; if (v > bs) { bs = v; best = p; }
    }
    best.used = this.time; s.spawn(best.x, this.world.floor(best.x, best.y + .5, best.z), best.z, best.yaw, this.time); if (s.bot) s.bot.onSpawn(); this.ev('spawn', s);
  }
  revive(s, at) { if (s.alive) return; if (at) { s.spawn(at.x, this.world.floor(at.x, at.y + .5, at.z), at.z, s.yaw, this.time); s.hp = s.maxHp * .6; if (s.bot) s.bot.onSpawn(); this.ev('spawn', s); } else this.respawn(s); this.ev('revive', s); }

  // ---------- bullets ----------
  shotStart(s, g) {
    this.noise(s, g.quiet ? 17 : 62, g.quiet ? 'quiet' : 'shot'); if (!g.quiet) this.ping(s); s.muzzleT = this.time;
  }
  bullet(s, g, yaw, pitch) {
    const cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp, w = this.world; let ox = s.x, oy = s.eyeY, oz = s.z, gone = 0, mul = 1, end = 150;
    for (let pass = 0; pass < 4; pass++) {
      const h = w.ray(ox, oy, oz, dx, dy, dz, 150 - gone, BULLET), wt = h ? h.t : 150 - gone, wb = h ? h.box : null, wx = h && h.exit, nx = h && h.nx, ny = h && h.ny, nz = h && h.nz;
      let v = null, vt = wt, part = '';
      for (const o of this.soldiers) if (o.alive && o.team !== s.team) { const q = hitSoldier(o, ox, oy, oz, dx, dy, dz, vt); if (q) { v = o; vt = q.t; part = q.part; } }
      let dog = null; for (const o of this.dogs) if (o.team !== s.team && o.hp > 0) { const t = near(ox, oy, oz, dx, dy, dz, o.x, o.y + .5, o.z, .42); if (t >= 0 && t < vt) { dog = o; v = null; vt = t; } }
      let it = null; for (const o of this.items) if ((o.kind === 'mine' || o.kind === 'sensor') && o.team !== s.team && o.stuck) { const t = near(ox, oy, oz, dx, dy, dz, o.x, o.y + .08, o.z, .2); if (t >= 0 && t < vt) { it = o; v = null; dog = null; vt = t; } }
      for (const o of this.helos) if (o.team !== s.team && o.hp > 0) { const t = near(ox, oy, oz, dx, dy, dz, o.x, o.y, o.z, 2.2); if (t >= 0 && t < vt) { this.hitHelo(o, s, g.dmg[0] * (g.pellets ? .4 : 1)); this.ev('trace', s, vt + gone, yaw, pitch); return; } }
      let tg = null; if (this.mode.finish) for (const o of this.tags) if (o.body && o.team !== s.team && this.time - o.t > .8) { const t = near(ox, oy, oz, dx, dy, dz, o.x, o.y + .25, o.z, .42); if (t >= 0 && t < vt) { tg = o; v = dog = it = null; vt = t; } }
      const D = gone + vt; if (tg) { this.hitBody(tg, s, lerp(g.dmg[0], g.dmg[1], .3) * (g.cls === 'Sniper' || g.pellets ? 1 : SOFT)); this.ev('trace', s, D, yaw, pitch); return; }
      if (v) { const k = clamp((D - g.range[0]) / (g.range[1] - g.range[0]), 0, 1); let d = lerp(g.dmg[0], g.dmg[1], k) * mul * (g.cls === 'Sniper' || g.pellets ? 1 : SOFT) * (part === 'head' ? (g.pellets ? 1 : g.headMul || 1.4) : part === 'chest' ? (g.chestMul || 1) : g.cls === 'Sniper' ? .85 : .95); s.st.hits++; this.damage(v, s, d, 'gun', { part, dist: D, wall: mul < 1, g, dx, dz, x: ox + dx * vt, y: oy + dy * vt, z: oz + dz * vt }); this.ev('trace', s, D, yaw, pitch); return; }
      if (dog) { this.hitDog(dog, s, lerp(g.dmg[0], g.dmg[1], .3)); this.ev('trace', s, D, yaw, pitch); return; }
      if (it) { this.hitItem(it, s); this.ev('trace', s, D, yaw, pitch); return; }
      if (!h) { this.ev('trace', s, 150, yaw, pitch); return; }
      const px = ox + dx * wt, py = oy + dy * wt, pz = oz + dz * wt, mat = wb ? wb.mat : surfaceAt(w, px, 0, pz); this.ev('impact', { x: px, y: py, z: pz, nx, ny, nz, mat }, s); end = D;
      if (!wb) break; const thick = Math.max(.02, wx - wt), loss = thick * (MATS[mat]?.pen ?? 200) / (g.pen * 40); mul *= 1 - loss; if (mul < .18) break;
      ox = px + dx * (thick + .01); oy = py + dy * (thick + .01); oz = pz + dz * (thick + .01); gone = D + thick + .01; if (gone > 120) break; this.ev('impact', { x: ox, y: oy, z: oz, nx: -nx, ny: -ny, nz: -nz, mat, exit: true }, s);
    }
    this.ev('trace', s, end, yaw, pitch);
  }

  hitHelo(o, s, d) { o.hp -= d; this.ev('hit', s, o, 'helo'); if (o.hp <= 0) { this.award(s, 300, 'Gunship down'); this.ev('helodown', o, s); this.say(s.team, 'helodown'); } }
  hitDog(o, s, d, quiet) { o.hp -= d; o.hurtBy = s; if (!quiet) this.ev('hit', s, o, 'dog'); if (o.hp <= 0) { this.award(s, 100, 'Dog down'); this.ev('dogdown', o); } }
  // somebody who is down can be finished off, so nobody picks them up
  hitBody(g, s, d) { if (!this.tags.includes(g)) return; g.hp = (g.hp ?? 100) - d; this.ev('hit', s, g, 'body'); if (g.hp <= 0) { this.tags.splice(this.tags.indexOf(g), 1); this.award(s, 50, 'Finished'); this.ev('tag', s, g, 1); } }
  hitItem(o, s) { if (o.dead) return; o.dead = true; if (o.kind === 'mine') this.explode('mine', o.x, o.y + .2, o.z, s); this.award(s, 25, 'Equipment destroyed'); }

  // ---------- damage ----------
  damage(v, a, d, kind, o = {}) {
    if (!v.alive || (a && a !== v && a.team === v.team) || this.over) return; if (this.time - v.spawnT < .6 && a) return;
    if (['frag', 'sticky', 'mine', 'strike', 'redline', 'nade40', 'stick40', 'rocket'].includes(kind) && (v.perks.has('flak') || v.perks.has('heavy'))) d *= .5; if (kind === 'knife' || kind === 'throwknife' || o.g?.smoky && !o.wall) d = Math.max(d, v.maxHp); // a knife or a musket ball still ends it
    if (v.armor > 0) { const q = Math.min(v.armor, d * .75); v.armor -= q; d -= q; } v.hp -= d; v.hurtT = this.time; if (a && a !== v) { v.dmgBy.set(a, (v.dmgBy.get(a) || 0) + d); v.hitFromX = a.x; v.hitFromZ = a.z; v.hitDirT = this.time; }
    if (kind === 'gun') { const f = v.perks.has('nerve') ? .3 : 1; v.rp += this.rng.range(.3, 1.3) * f * DEG * (v.ads > .5 ? 1 : .6); v.ry += this.rng.range(-.9, .9) * f * DEG; }
    this.ev('hit', a, v, o.part || kind, { d, x: o.x, y: o.y, z: o.z, dead: v.hp <= 0, wall: o.wall }); if (v.bot && a && a !== v) v.bot.onHurt(a, d); if (v.hp <= 0) this.kill(v, a, kind, o);
  }
  kill(v, a, kind, o) {
    v.alive = false; v.hp = 0; v.st.deaths++; v.deathT = this.time; v.respawnAt = this.time + this.mode.delay + (v.human ? 0 : this.rng.range(.2, 1.4)); v.killer = a; v.killKind = kind; v.killWith = o.g ? o.g.name : kind; v.planting = false; v.st.best = Math.max(v.st.best, v.life); const now = this.time;
    if (v.throwing && v.throwing.kind === 'frag' && v.throwing.cook > .1) this.items.push(this.mkItem(v, 'frag', v.x, v.y + 1, v.z, 0, 1, 0, 3.5 - v.throwing.cook)); v.throwing = null;
    this.ev('kill', v, a, kind, { head: o.part === 'head', wall: o.wall, dist: o.dist, gun: o.g?.id, dx: o.dx || 0, dz: o.dz || 0, part: o.part });
    if (a && a !== v) {
      a.st.kills++; a.life++; if (o.part === 'head') a.st.heads++; let label = 'Kill', n = 100; this.award(a, n, label); const medal = (t, p) => { this.award(a, p, t); this.ev('medal', a, t); };
      if (this.first) { this.first = false; medal('First blood', 100); } if (o.part === 'head') medal('Headshot', 25); if (o.wall) medal('Through the wall', 50); if (o.dist > 38 && kind === 'gun') medal('Longshot', 50); if (a.lastKiller === v) { medal('Payback', 25); a.lastKiller = null; } if (a.alive && a.hp < 25) medal('Close call', 25); if (v.life >= 5) medal('Shut down', 50);
      if (!a.alive) medal('From the grave', 50); for (const [p] of v.dmgBy) if (p !== a && p.team === a.team && v.recentHit === p) medal('Saved a friend', 25);
      a.multi = now - a.multiT < 4.5 ? a.multi + 1 : 1; a.multiT = now; if (a.multi > 1) medal(['', '', 'Double kill', 'Triple kill', 'Fury kill', 'Frenzy kill'][Math.min(5, a.multi)], 50 * a.multi); if ([5, 10, 15, 20].includes(a.life)) { medal(a.life + ' in a row', 100); }
      for (const [p, d] of v.dmgBy) if (p !== a && p.team === a.team && d > 18) { p.st.assists++; this.award(p, clamp(Math.round(d), 20, 75), 'Assist'); } v.lastKiller = a; if (!['dog', 'helo', 'strike'].includes(kind)) this.streakTick(a, true);
      if (this.packs.length < 24) this.packs.push({ x: v.x, y: this.world.floor(v.x, v.y + .3, v.z), z: v.z, t: now });
    }
    v.life = 0; if (v.bot) v.bot.onDeath(); for (const s of this.soldiers) if (s.bot && s.alive) s.bot.onKillSeen(v, a); this.intel[1 - v.team].onKill(v); this.mode.onKill(this, v, a); for (const p of this.sp) if (dist2(p.x, p.z, v.x, v.z) < 10) p.bad = now;
  }
  meleeTarget(s) { let b = null, bd = 2.7; const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw); for (const o of this.soldiers) if (o.alive && o.team !== s.team && Math.abs(o.y - s.y) < 1.5) { const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz); if (d < bd && (dx * fx + dz * fz) / d > .8 && this.world.clear(s.x, s.eyeY, s.z, o.x, o.y + o.eye * .7, o.z, BULLET)) { bd = d; b = o; } } return b; }
  melee(s) {
    const t = this.meleeTarget(s); if (t) { this.damage(t, s, 135, 'knife', { dx: t.x - s.x, dz: t.z - s.z, x: t.x, y: t.y + 1.1, z: t.z }); this.ev('stab', s, t); return; }
    for (const d of this.dogs) if (d.team !== s.team && dist2(d.x, d.z, s.x, s.z) < 2) this.hitDog(d, s, 999, true);
    const cp = Math.cos(s.pitch), h = this.world.ray(s.x, s.eyeY, s.z, -Math.sin(s.yaw) * cp, Math.sin(s.pitch), -Math.cos(s.yaw) * cp, 1.5, BULLET); if (h) this.ev('scrape', s);
  }

  // ---------- noise ----------
  footstep(s) { const soft = s.perks.has('soft') ? .28 : 1, r = (s.sprinting ? 17 : s.stance ? 3.5 : 10.5) * soft; this.ev('step', s, soft); this.noise(s, r, 'step'); }
  noise(s, r, kind) {
    for (const o of this.soldiers) if (o.bot && o.alive && o.team !== s.team) { const ear = kind === 'step' || kind === 'land' || kind === 'slide' || kind === 'reload' || kind === 'mantle' ? (o.perks.has('ear') ? 1.7 : 1) : 1, dx = o.x - s.x, dz = o.z - s.z, dy = (o.y - s.y) * 1.6, d2 = dx * dx + dz * dz + dy * dy, R = r * ear; if (d2 < R * R) o.bot.hear(s, Math.sqrt(d2), R, kind); }
  }

  // ---------- radar ----------
  ping(s) { s.pingT = this.time; s.px = s.x; s.pz = s.z; s.py = s.y; }
  stepRadar() { const now = this.time; for (const t of [0, 1]) { const r = this.radar[t]; if (now < r.satcom && now > r.next) { r.next = now + 3; for (const s of this.soldiers) if (s.alive && s.team !== t && !s.perks.has('low')) this.ping(s); this.ev('sweep', t); } if (now < r.sweep) for (const s of this.soldiers) if (s.alive && s.team !== t) { s.pingT = now; s.px = s.x; s.pz = s.z; s.py = s.y; } } }
  jammed(t) { return this.time < this.radar[t].jam; }
  onRadar(s, t) { return !this.jammed(t) && this.time - s.pingT < 2.4; }

  // ---------- equipment ----------
  mkItem(s, kind, x, y, z, vx, vy, vz, fuse) { return { kind, owner: s, team: s.team, x, y, z, vx, vy, vz, t: fuse, age: 0, stuck: false, on: null, rot: this.rng.next() * 6, bn: 0 }; }
  static speed(kind) { return { frag: 17.5, sticky: 17.5, flash: 18, stun: 18, smoke: 16, knife: 34, mine: 4.5, sensor: 13 }[kind]; }
  throwItem(s, kind, held, cook) {
    const p = clamp(s.aimPitch + (kind === 'knife' ? .012 : kind === 'mine' ? -.1 : .13), -1.4, 1.4), v = held ? Match.speed(kind) : .1, cp = Math.cos(p), y = s.aimYaw; const fx = -Math.sin(y), fz = -Math.cos(y);
    let x = s.x + fx * .35, z = s.z + fz * .35; if (this.world.ray(s.x, s.eyeY, s.z, fx, 0, fz, .45, BULLET)) { x = s.x; z = s.z; }
    this.items.push(this.mkItem(s, kind, x, s.eyeY - .05, z, fx * cp * v + s.vx * .35, Math.sin(p) * v + (s.grounded ? 0 : s.vy * .4), fz * cp * v + s.vz * .35, { frag: 3.5 - cook, flash: 1.15, stun: 1.05, smoke: 1.3, sticky: 2.0, mine: 999, knife: 12, sensor: 20 }[kind])); this.ev('throw', s, kind);
  }
  launch(s, g) { // grenade launchers and rockets are thrown items with their own flight
    const k = g.launch, v = { nade40: 42, stick40: 38, rocket: 52 }[k], cp = Math.cos(s.aimPitch), fx = -Math.sin(s.aimYaw) * cp, fy = Math.sin(s.aimPitch), fz = -Math.cos(s.aimYaw) * cp; this.items.push(this.mkItem(s, k, s.x + fx * .4, s.eyeY - .06 + fy * .4, s.z + fz * .4, fx * v, fy * v + (k === 'rocket' ? 0 : 1.2), fz * v, k === 'stick40' ? 9 : 6)); this.ev('throw', s, k);
  }
  stepItems(dt) {
    const w = this.world;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const o = this.items[i]; o.age += dt; o.t -= dt; if (o.dead) { this.items.splice(i, 1); continue; }
      if (!o.stuck) {
        o.vy -= (o.kind === 'rocket' ? 0 : o.kind === 'knife' ? 4 : 13) * dt; const shell = o.kind === 'rocket' || o.kind === 'nade40'; if (shell) for (const q of this.helos) if (q.team !== o.team && q.hp > 0 && Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z) < 3.2) { q.hp -= o.kind === 'rocket' ? 1000 : 400; o.t = 0; if (q.hp <= 0) { this.award(o.owner, 300, 'Gunship down'); this.ev('helodown', q, o.owner); this.say(o.team, 'helodown'); } } const v = Math.hypot(o.vx, o.vy, o.vz); let left = v * dt, g = 0; o.rot += dt * 9;
        while (left > 1e-4 && g++ < 4) {
          const s = Math.hypot(o.vx, o.vy, o.vz); if (s < .05) break; const dx = o.vx / s, dy = o.vy / s, dz = o.vz / s; let body = null;
          if (o.kind === 'knife' || o.kind === 'sticky' || o.kind === 'stick40' || shell) for (const q of this.soldiers) if (q.alive && q.team !== o.team) { const h = hitSoldier(q, o.x, o.y, o.z, dx, dy, dz, left + .1); if (h) { body = q; break; } }
          if (body && shell) { o.t = 0; break; } if (body && o.kind === 'knife') { this.damage(body, o.owner, 160, 'throwknife', { dx, dz, x: o.x, y: o.y, z: o.z }); o.stuck = true; o.x = body.x; o.z = body.z; o.y = w.floor(body.x, body.y + .3, body.z); o.landed = true; break; } if (body) { o.stuck = true; o.on = body; o.ox = o.x - body.x; o.oy = Math.max(.3, o.y - body.y); o.oz = o.z - body.z; if (o.kind === 'stick40') o.t = 1.5; this.ev('stick', o, body); break; }
          const h = w.ray(o.x, o.y, o.z, dx, dy, dz, left + .06, BULLET); if (!h || h.t > left + .05) { o.x += dx * left; o.y += dy * left; o.z += dz * left; break; }
          const t = Math.max(0, h.t - .06); o.x += dx * t; o.y += dy * t; o.z += dz * t; left -= t;
          if (shell) { o.t = 0; o.x += h.nx * .1; o.y += h.ny * .1; o.z += h.nz * .1; break; } if (o.kind === 'stick40') o.t = Math.min(o.t, 1.5); if (o.kind === 'sticky' || o.kind === 'stick40' || o.kind === 'knife' || o.kind === 'sensor' || (o.kind === 'mine' && h.ny > .5)) { o.stuck = true; o.landed = true; o.nx = h.nx; o.ny = h.ny; o.nz = h.nz; this.ev('stick', o, null); if (o.kind === 'mine') o.arm = this.time + .9; break; }
          const d = o.vx * h.nx + o.vy * h.ny + o.vz * h.nz, e = h.ny > .5 ? 1.38 : 1.5; o.vx -= e * d * h.nx; o.vy -= e * d * h.ny; o.vz -= e * d * h.nz; const f = h.ny > .5 ? .78 : .85; o.vx *= f; o.vz *= f; if (h.ny > .5 && Math.abs(o.vy) < 1.1) { o.vy = 0; if (Math.hypot(o.vx, o.vz) < .5) o.stuck = true; } if (Math.abs(d) > 1.5) this.ev('bounce', o); o.bn++;
        }
      } else if (o.on) { if (o.on.alive) { o.x = o.on.x + o.ox; o.y = o.on.y + o.oy; o.z = o.on.z + o.oz; } else { o.on = null; o.y = w.floor(o.x, o.y, o.z) + .05; } }
      const k = o.kind;
      if (k === 'mine') { if (o.stuck && this.time > o.arm) { for (const s of this.soldiers) if (s.alive && s.team !== o.team && Math.abs(s.y - o.y) < 1.6 && dist2(s.x, s.z, o.x, o.z) < 2.1 && w.clear(o.x, o.y + .3, o.z, s.x, s.y + .7, s.z, BULLET)) { if (!o.trip) { o.trip = this.time + .3; this.ev('trip', o); } } if (o.trip && this.time > o.trip) { this.explode('mine', o.x, o.y + .25, o.z, o.owner); o.dead = true; } } }
      else if (k === 'knife') { if (o.stuck && o.age > .4) for (const s of this.soldiers) if (s === o.owner && s.alive && dist2(s.x, s.z, o.x, o.z) < 1.2 && Math.abs(s.y - o.y) < 1.6) { s.nLethal++; o.dead = true; this.ev('pickup', s, 'knife'); } if (o.t < 0) o.dead = true; }
      else if (k === 'sensor') { if (o.stuck && this.time > (o.nextP || 0)) { o.nextP = this.time + 1.4; for (const s of this.soldiers) if (s.alive && s.team !== o.team && dist2(s.x, s.z, o.x, o.z) < 11) this.ping(s); this.ev('sensor', o); } if (o.t < 0) o.dead = true; }
      else if (o.t <= 0) { o.dead = true; if (k === 'frag' || k === 'sticky' || k === 'stick40' || k === 'nade40' || k === 'rocket') this.explode(k, o.x, o.y + .1, o.z, o.owner); else if (k === 'smoke') { this.smokes.push({ x: o.x, y: o.y, z: o.z, t: 0, r: 0 }); this.ev('smoke', o); } else this.blind(k, o); }
      if (o.dead) this.items.splice(i, 1);
    }
    this.stepSmoke(dt);
    for (let i = this.packs.length - 1; i >= 0; i--) { const p = this.packs[i]; if (this.time - p.t > 25) { this.packs.splice(i, 1); continue; } for (const s of this.soldiers) if (s.alive && s.perks.has('scav') && this.time - p.t > .3 && dist2(s.x, s.z, p.x, p.z) < 1.1 && Math.abs(s.y - p.y) < 1.4) { for (const G of s.guns) G.spare = Math.min(G.g.spare, G.spare + G.g.mag); this.packs.splice(i, 1); this.ev('pickup', s, 'ammo'); break; } }
  }
  stepSmoke(dt) { for (let i = this.smokes.length - 1; i >= 0; i--) { const s = this.smokes[i]; s.t += dt; s.r = s.t < 1.4 ? 3.9 * Math.sqrt(s.t / 1.4) : s.t > 9 ? 3.9 * Math.max(0, 1 - (s.t - 9) / 2) : 3.9; if (s.t > 11) this.smokes.splice(i, 1); } }
  smokeBlocks(ax, ay, az, bx, by, bz) { for (const s of this.smokes) { if (s.r < 1.5) continue; const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz, t = clamp(((s.x - ax) * dx + (s.y + 1.2 - ay) * dy + (s.z - az) * dz) / l2, 0, 1), x = ax + dx * t - s.x, y = ay + dy * t - s.y - 1.2, z = az + dz * t - s.z; if (x * x + y * y + z * z < s.r * s.r * .72) return true; } return false; }
  explode(kind, x, y, z, owner, R, dmg) {
    R = R || { frag: 6.4, sticky: 5.6, mine: 4.6, strike: 7, redline: 4.5, nade40: 4.8, stick40: 5, rocket: 6 }[kind] || 6; dmg = dmg || { frag: 165, sticky: 170, mine: 160, strike: 240, redline: 140, nade40: 150, stick40: 150, rocket: 190 }[kind] || 150; this.ev('boom', kind, x, y, z);
    for (const s of this.soldiers) {
      if (!s.alive) continue; const cy = s.y + s.eye * .6, d = Math.hypot(s.x - x, cy - y, s.z - z); if (d > R) continue; if (owner && s.team === owner.team && s !== owner) continue; if (kind === 'redline' && s === owner) continue;
      const a = this.world.clear(x, y + .15, z, s.x, cy, s.z, BULLET), b = this.world.clear(x, y + .15, z, s.x, s.eyeY, s.z, BULLET); if (!a && !b) continue; let k = d < 1.6 ? 1 : 1 - (d - 1.6) / (R - 1.6) * .82; if (!a || !b) k *= .6; const l = Math.max(.3, d); this.damage(s, owner, dmg * k * (s === owner ? .8 : 1), kind, { dx: (s.x - x) / l, dz: (s.z - z) / l, x: s.x, y: cy, z: s.z });
    }
    if (this.mode.finish && owner) for (const g of this.tags.slice()) if (g.body && g.team !== owner.team && this.time - g.t > .8 && Math.hypot(g.x - x, g.y - y, g.z - z) < R * .7) this.hitBody(g, owner, dmg);
    for (const d of this.dogs) if (Math.hypot(d.x - x, d.y - y, d.z - z) < R * .7 && (!owner || d.team !== owner.team)) d.hp = 0; for (const o of this.items) if ((o.kind === 'mine' || o.kind === 'sensor') && o.stuck && !o.dead && Math.hypot(o.x - x, o.y - y, o.z - z) < R * .6 && (!owner || o.team !== owner.team)) o.dead = true;
  }
  blind(kind, o) {
    this.ev('boom', kind, o.x, o.y, o.z); const R = kind === 'flash' ? 15 : 6.5;
    for (const s of this.soldiers) { if (!s.alive || (s.team === o.team && s !== o.owner)) continue; const d = Math.hypot(s.x - o.x, s.eyeY - o.y, s.z - o.z); if (d > R || !this.world.clear(o.x, o.y + .2, o.z, s.x, s.eyeY, s.z, SIGHT)) continue; const m = s.perks.has('tacmask') ? .35 : 1;
      if (kind === 'flash') { const f = ((o.x - s.x) * -Math.sin(s.yaw) + (o.z - s.z) * -Math.cos(s.yaw)) / Math.max(.1, d); const k = (f > .4 ? 1 : f > -.2 ? .55 : .22) * (1 - d / R * .6); s.flashT = Math.max(s.flashT, 3.4 * k * m); if (3.4 * k * m > .8 && s !== o.owner) this.award(o.owner, 25, 'Flashed'); } else { s.stunT = Math.max(s.stunT, 3.6 * (1 - d / R * .4) * m); if (s !== o.owner) this.award(o.owner, 25, 'Stunned'); } this.ev('blinded', s, s.flashT, s.stunT); if (s.bot) s.bot.onBlind(kind); }
  }

  // ---------- streaks ----------
  streakTick(s, kill) { if (this.mode.bonus || this.mode.noStreaks) return;
    const P = PACKAGES[s.lo.pack]; const hl = s.perks.has('hardline') ? 1 : 0; let n;
    if (s.lo.pack === 'support') { n = ++s.supportCount; } else { if (!kill) return; n = s.life; }
    for (const [k, c] of P.streaks) if (n === Math.max(1, c - hl)) { if (k === 'perk') { const p = s.streakPerk(); if (p) this.ev('perk', s, p); } else if (k === 'allperks') { while (s.streakPerk()); this.ev('perk', s, 'all'); this.say(s.team, 'allperks'); } else { s.ready.push(k); this.ev('streak', s, k); } }
    if (s.lo.pack === 'support' && n >= P.streaks[P.streaks.length - 1][1] - hl) s.supportCount = 0;
  }
  useStreak(s, idx = s.ready.length - 1, at) {
    const k = s.ready[idx]; if (!k || !s.alive || this.frozen) return false; const now = this.time, t = s.team, r = this.radar[t];
    if (k === 'strike' && !at) return 'aim'; if (k === 'helo' && this.helos.length) return false; if (k === 'dog' && this.dogs.some(d => d.owner === s)) return false; s.ready.splice(idx, 1);
    if (k === 'satcom') { r.satcom = Math.max(now, r.satcom) + 25; r.next = now; } if (k === 'sweep') r.sweep = now + 20; if (k === 'jammer') this.radar[1 - t].jam = now + 30; if (k === 'vests') for (const q of this.soldiers) if (q.team === t && q.alive) { q.armor = 75; this.ev('armor', q); }
    if (k === 'mic') { const o = this.mkItem(s, 'sensor', s.x - Math.sin(s.yaw) * .5, s.y + .06, s.z - Math.cos(s.yaw) * .5, 0, 0, 0, 80); Object.assign(o, { stuck: true, landed: true, nx: 0, ny: 1, nz: 0 }); this.items.push(o); this.ev('stick', o, null); }
    if (k === 'dog') this.dogs.push(new Dog(this, s)); if (k === 'helo') this.helos.push({ team: t, owner: s, t: 0, a: this.rng.next() * 6.28, hp: 950, x: 0, y: 40, z: 0, yaw: 0, fire: 0, tgt: null, look: 0 }); if (k === 'strike') { const yaw = this.rng.next() * 6.28; this.strikes.push({ team: t, owner: s, x: at.x, z: at.z, yaw, t: 0, n: 0 }); this.ev('jet', at.x, at.z, yaw); }
    this.award(s, 50, STREAKS[k].name); this.ev('called', s, k); this.say(t, 'our_' + k); this.say(1 - t, 'their_' + k); return true;
  }
  stepAir(dt) {
    for (let i = this.strikes.length - 1; i >= 0; i--) { const s = this.strikes[i]; s.t += dt; while (s.n < 8 && s.t > 2 + s.n * .16) { const d = (s.n - 3.5) * 3.2, x = s.x - Math.sin(s.yaw) * d + this.rng.range(-1.5, 1.5), z = s.z - Math.cos(s.yaw) * d + this.rng.range(-1.5, 1.5), h = this.world.ray(x, 30, z, 0, -1, 0, 31, BULLET); this.explode('strike', x, (h ? 30 - h.t : 0) + .3, z, s.owner); s.n++; } if (s.n >= 8) this.strikes.splice(i, 1); }
    for (let i = this.helos.length - 1; i >= 0; i--) {
      const h = this.helos[i]; h.t += dt; if (h.t > 42 || h.hp <= 0) { this.ev('helogone', h); this.helos.splice(i, 1); continue; } h.a += dt * .16; const R = 24, tx = Math.cos(h.a) * R, tz = Math.sin(h.a) * R * .7, out = h.t < 3 ? (3 - h.t) * 25 : h.t > 38 ? (h.t - 38) * 20 : 0; h.x = tx * (1 + out / R); h.z = tz * (1 + out / R); h.y = 19 + Math.sin(h.t) * .6 + out * .5; h.yaw = Math.atan2(h.x, h.z); h.look -= dt;
      if (h.look <= 0) { h.look = .6; h.tgt = null; let bd = 1e9; for (const s of this.soldiers) if (s.alive && s.team !== h.team && !s.perks.has('cold')) { const d = dist2(h.x, h.z, s.x, s.z); if (d < bd && this.world.clear(h.x, h.y - 1, h.z, s.x, s.y + 1.2, s.z, SIGHT)) { bd = d; h.tgt = s; } } if (h.tgt) h.burst = h.tgt === h.last ? .7 : (h.last = h.tgt, 0); }
      if (h.tgt && h.tgt.alive && h.burst > 0 && h.t > 4 && h.t < 38) { h.fire -= dt; while (h.fire <= 0) { h.fire += .1; const s = h.tgt; if (this.world.clear(h.x, h.y - 1, h.z, s.x, s.y + 1, s.z, BULLET)) { const hit = this.rng.chance(.26); this.ev('heloshot', h, { x: s.x + (hit ? 0 : this.rng.range(-1.4, 1.4)), y: s.y + (hit ? 1 : 0), z: s.z + (hit ? 0 : this.rng.range(-1.4, 1.4)) }); if (hit) this.damage(s, h.owner, 24, 'helo', { dx: 0, dz: 0, x: s.x, y: s.y + 1, z: s.z }); } } }
    }
  }
}
function near(ox, oy, oz, dx, dy, dz, x, y, z, r) { const a = x - ox, b = y - oy, c = z - oz, t = a * dx + b * dy + c * dz; if (t < 0) return -1; const q = a * a + b * b + c * c - t * t; return q < r * r ? t - Math.sqrt(r * r - q) : -1; }
