// A friend's side of a match. Our own soldier runs right here, so it feels like solo. Everyone else is drawn from what the host sends, a moment behind.
import { HZ, packS, dec, PART, Track, Clock } from './wire.js'; import { Match } from '../sim/match.js'; import { loadout, kit, scrub, int, num, words, own } from './gate.js'; import { STREAKS, WEAPONS, PERKS } from '../sim/data.js'; import { damp, wrap, dist2 } from '../sim/util.js'; import { GUNT } from '../sim/streaks.js'; import { OWN, impactAt } from './host.js';
const KNOWN = new Set(['shot', 'trace', 'step', 'jump', 'land', 'slide', 'mantle', 'stance', 'reload', 'swap', 'alt', 'melee', 'windup', 'throw', 'stab', 'scrape', 'contact', 'chat', 'called', 'say', 'boom', 'bounce', 'stick', 'trip', 'sensor', 'smoke', 'jet', 'heloshot', 'helodown', 'helogone', 'bark', 'growl', 'bite', 'round', 'newround', 'over', 'lastalive', 'overtime', 'last', 'pulse', 'medal', 'bomb', 'red', 'flag', 'tag', 'who', 'vip', 'out', 'gearshot', 'gearout', 'gearsee', 'crate', 'emp', 'nuke', 'nukeboom', 'zap', 'ctf', 'hq']);
const MINE = new Set(['spawn', 'kill', 'hit', 'score', 'medal', 'streak', 'perk', 'pickup', 'armor', 'blinded', 'lo', 'revive']);

export class GuestMatch extends Match {
  constructor(o) { super({ ...o, guest: true }); this.byId = new Map(); this.out = []; this.wait = []; this.tracks = this.soldiers.map(s => new Track(s, this)); this.clock = new Clock(); this.lives = 0; for (const s of this.soldiers) { s.net = null; s.alive = false; } }
  thing(v) { return this.byId.get(v.n); }
  // what our own soldier does shows at once here, and goes to the host with the next message
  ev(type, a, b, c, d) { super.ev(type, a, b, c, d); if (!this.out || a !== this.human || !OWN.has(type)) return; const S = this.out, h = this.human, r = v => Math.round(v * 1000) / 1000; switch (type) { case 'trace': S.push(['trace', r(b), r(c), r(d)]); break; case 'reload': S.push(['reload', h.reloadEmpty ? 1 : 0]); break; case 'swap': S.push(['swap', h.cur]); break; case 'stab': S.push(['stab', b.id]); break; case 'land': S.push(['land', r(b)]); break; case 'throw': break; case 'windup': S.push(['windup', b]); break; default: S.push([type]); } }
  damage(v, a, d, kind, o = {}) {
    const h = this.human; if (!v.alive || this.over || !this.out) return; if (v === h) { if (!a && kind === 'fall') this.out.push(['fall', Math.round(d)]); return; } if (a !== h || v.team === h.team || this.time - v.spawnT < .5) return; const r = q => q === undefined ? undefined : Math.round(q * 100) / 100; v.hp -= Math.max(0, d - Math.min(v.armor || 0, d * .75)); const dead = v.hp <= 0; if (dead) v.guess = this.time;
    this.events.push({ type: 'hit', a: h, b: v, c: o.part || kind, d: { d, x: o.x, y: o.y, z: o.z, dead, wall: o.wall }, t: this.time }); this.out.push(['hit', v.id, r(d), { part: o.part, kind, dist: r(o.dist), wall: o.wall ? 1 : undefined, gun: o.g?.id, dx: r(o.dx), dz: r(o.dz), x: r(o.x), y: r(o.y), z: r(o.z) }]);
  }
  hitHelo(o, s, d) { if (s !== this.human) return; this.events.push({ type: 'hit', a: s, b: o, c: 'helo', t: this.time }); this.out.push(['thing', o.nid, 'helo', Math.round(d)]); }
  hitDog(o, s, d) { if (s !== this.human) return; this.events.push({ type: 'hit', a: s, b: o, c: 'dog', t: this.time }); this.out.push(['thing', o.nid, 'dog', Math.round(d)]); } hitBody(g, s, d) { if (s !== this.human) return; this.events.push({ type: 'hit', a: s, b: g, c: 'body', t: this.time }); this.out.push(['body', g.owner.id, Math.round(d)]); } duty(no) { this.out.push(['duty', no ? 1 : 0]); } hitItem(o, s) { if (s === this.human) this.out.push(['thing', o.nid, 'item']); }
  hitGear(o, s, d) { if (s !== this.human) return; this.events.push({ type: 'hit', a: s, b: o, c: 'gear', t: this.time }); this.out.push(['thing', o.nid, 'gear', Math.round(d)]); } toss(s) { if (s === this.human) this.out.push(['toss']); } unride(s, quit) { if (s === this.human && s.ride) { this.quitR = s.ride; s.ride = s.ctl = null; if (quit) this.out.push(['unride']); } }
  mkItem(s, kind, ...v) { return { kind, v }; }
  throwItem(s, kind, held, cook) { this.lob(() => super.throwItem(s, kind, held, cook)); } launch(s, g) { this.lob(() => super.launch(s, g)); }
  lob(f) { const I = this.items; this.items = []; f(); const r = v => Math.round(v * 1000) / 1000; for (const o of this.items) this.out.push(['throw', o.kind, o.v.map(r)]); this.items = I; }
  order(s, o) { this.orders[s.team] = { ...o, by: s }; this.out.push(['order', o]); }
  useStreak(s, i = s.ready.length - 1, at) { const k = s.ready[i], ok = this.canStreak(s, k, at); if (ok !== true) return ok; s.ready.splice(i, 1); this.out.push(['streak', k, at && { x: at.x, z: at.z }]); return true; }
  newClass(lo) { lo = loadout(lo); this.human.nextLo = null; if (this.frozen && this.human.alive && this.vip?.who !== this.human) this.human.setLoadout(lo); this.out.push(['class', lo]); }

  // ---- from the host ----
  sync(o) { // the whole state: at the start, and again after a dropped connection
    const T = o.T / 1000; this.time = T; this.clock = new Clock(); this.clock.got(T, performance.now() / 1000); this.wait.length = 0; this.items = []; this.byId.clear(); o.L.forEach(([team, lives, human, lo], i) => { const s = this.soldiers[i], a = o.S[i]; s.team = team; s.human = !!human; s.locked = false; s.setLoadout(kit(lo)); this.tracks[i].b.length = 0; if (a) { const mine = s === this.human && s.alive && this.lives === lives; if (!mine) { s.spawn(a[0] / 100, a[1] / 100, a[2] / 100, a[3] / 1000, T - 9); s.pitch = 0; this.events.push({ type: 'spawn', a: s, t: T }); } s.hp = a[10]; if (s === this.human) this.lives = lives; else this.tracks[i].push(T, a); } else { s.alive = false; if (s === this.human) this.lives = lives; } }); for (const k in PART) if (o[k] !== undefined) PART[k].get(this, o[k]); this.ready = true;
  }
  // one piece of the match. If it makes no sense, what we had stays
  part(k, v) { try { PART[k].get(this, v); } catch (x) { console.warn('net part', k, x); } }
  take(o) {
    if (!this.ready || typeof o.T !== 'number' || !Array.isArray(o.S)) return; const T = o.T / 1000; o.S.length = Math.min(o.S.length, this.soldiers.length); for (let i = 0; i < o.S.length; i++) if (!Array.isArray(o.S[i]) || o.S[i].length !== 13 || o.S[i].some(v => typeof v !== 'number')) o.S[i] = 0; this.clock.got(T, performance.now() / 1000); o.S.forEach((a, i) => { if (!a) return; const s = this.soldiers[i]; if (s === this.human) { if (s.alive) { s.hp = a[10]; s.armor = a[11]; s.planting = !!(a[5] & 16); s.reviving = a[5] & 32 ? s.reviving || {} : null; } } else this.tracks[i].push(T, a); });
    for (const k in PART) if (o[k] !== undefined) this.part(k, o[k]); if (Array.isArray(o.N)) for (const n of o.N) { if (!Array.isArray(n)) continue; const [i, x, y, z] = n, s = this.soldiers[i]; if (!s) continue; s.pingT = this.time; s.px = x; s.py = y; s.pz = z; }
    if (Array.isArray(o.E)) for (const e of o.E) { if (!Array.isArray(e)) continue; const [type, ago, a, b, c, d, skip] = e; if (!KNOWN.has(type) && !MINE.has(type) || typeof ago !== 'number' || skip && skip === this.o.me) continue; const v = { type, t: T - ago / 1000, a: dec(a, this), b: dec(b, this), c: dec(c, this), d: dec(d, this) }; if (MINE.has(type) && (v.a === this.human || v.b === this.human)) this.apply(v); else this.wait.push(v); }
  }
  apply(e) { try { this.apply2(e); } catch (x) { console.warn('net event', e.type, x); } }
  apply2(e) {
    const h = this.human, a = e.a, now = this.time; let b = e.b; e.t0 = e.t; e.t = now; switch (e.type) {
      case 'score': e.b = int(b, 0, 1000); e.c = words(e.c, 24); break; case 'medal': e.b = words(b, 30); break; case 'streak': if (!own(STREAKS, b)) return; break; case 'called': if (!own(STREAKS, b)) return; break;
      case 'who': if (a !== h) a.human = !!b; return;
      case 'lo': b = e.b = kit(b); if (a !== h || JSON.stringify(a.lo) !== JSON.stringify(b)) { a.setLoadout(b); if (a === h) a.raiseT = Math.max(a.raiseT || 0, .5); } return;
      case 'spawn': { const [x, y, z, yaw] = b; a.team = e.c; a.spawn(x, y, z, yaw, now); if (a === h) this.lives = e.d; else this.tracks[a.id].cut(e.t0); e.b = e.c = e.d = undefined; break; }
      case 'kill': { a.alive = false; a.hp = 0; a.deathT = now; a.respawnAt = now + this.mode.delay; a.killer = b; a.killKind = e.c; a.killWith = e.c; a.planting = false; a.throwing = null; a.life = 0; { const D = e.d && typeof e.d === 'object' && !e.d.st ? e.d : {}; e.d = { ...D, dx: num(D.dx, -1, 1, 0), dz: num(D.dz, -1, 1, 0), gun: own(WEAPONS, D.gun), dist: D.dist === undefined ? undefined : num(D.dist, 0, 500) }; } if (b && b !== a) { b.life++; b.multi = now - b.multiT < 4.5 ? b.multi + 1 : 1; b.multiT = now; if (b === h && now - (a.guess ?? -9) > 1) this.events.push({ type: 'hit', a: h, b: a, c: e.d.part || e.c, d: { dead: true }, t: now }); } break; }
      case 'hit': if (b === h && h.alive) { h.hurtT = now; if (a && a !== h) { h.hitFromX = a.x; h.hitFromZ = a.z; h.hitDirT = now; } if (e.c !== 'fall') { const f = h.perks.has('nerve') ? .3 : 1, R = this.rng; h.rp += R.range(.3, 1.3) * f * .0175 * (h.ads > .5 ? 1 : .6); h.ry += R.range(-.9, .9) * f * .0175; } } break;
      case 'blinded': a.flashT = Math.max(a.flashT, b || 0); a.stunT = Math.max(a.stunT, e.c || 0); return;
      case 'perk': if (b !== 'all' && !own(PERKS, b)) return; if (b === 'all') while (a.streakPerk()); else a.addPerk(b); break;
      case 'pickup': if (b === 'knife') a.nLethal++; else if (b === 'full') for (const G of a.guns) { G.mag = G.g.mag; G.spare = G.g.spare; } else if (b === 'ammo') for (const G of a.guns) G.spare = Math.min(G.g.spare, G.spare + G.g.mag); break;
      case 'reload': a.reloadEmpty = !!a.g && a.gun.mag === 0; a.reloadLen = a.reloadT = a.g.reload[0]; break; case 'swap': a.raiseT = a.g.swap; a.reloadT = 0; break; case 'alt': a.raiseT = .85; break; case 'melee': a.meleeT = .68; a.reloadT = 0; break; case 'windup': a.throwing = { kind: b, t: 0, cook: 0 }; break; case 'throw': a.throwing = null; break;
      case 'shot': a.lastShotT = now; break; case 'trace': { const cp = Math.cos(e.d), i = impactAt(this, a.x, a.eyeY, a.z, -Math.sin(e.c) * cp, Math.sin(e.d), -Math.cos(e.c) * cp, b); if (i) this.events.push({ type: 'impact', a: i, b: a, t: now }); break; }
      case 'spawnall': break; case 'vip': if (b !== 'go' && b !== 'down') return; break;
      case 'ctf': if (!['take', 'drop', 'back', 'cap'].includes(b)) return; break; case 'hq': if (!['open', 'held', 'gone', 'dead'].includes(a)) return; break; case 'gearshot': case 'zap': if (!a || !b || ![b.x, b.y, b.z].every(v => typeof v === 'number')) return; break; case 'gearout': case 'gearsee': case 'crate': if (!a || typeof a.x !== 'number') return; break; case 'emp': case 'nuke': case 'nukeboom': if (!a?.st) return; break;
    } this.events.push(e);
  }
  step(dt) {
    if (!this.ready) return; this.time = Math.max(this.time, this.clock.tick(dt, performance.now() / 1000)); const T = this.time, W = this.wait, h = this.human; let i = 0; while (i < W.length && W[i].t <= T + .001) this.apply(W[i++]); if (i) W.splice(0, i);
    for (const s of this.soldiers) if (s !== h) this.tracks[s.id].at(T, dt); if (h?.alive) h.step(dt); if (h?.red > 0) h.red = Math.max(.1, h.red - dt);
    for (const o of this.items) { o.t = o.end - T; o.age += dt; o.rot += dt * 9; if (!o.stuck) { o.vy -= (o.kind === 'rocket' ? 0 : o.kind === 'knife' ? 4 : 13) * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const f = this.world.floor(o.x, o.y + .3, o.z, .05, .3); if (o.y < f + .05) { o.y = f + .05; o.vy = Math.abs(o.vy) * .4; } } } this.stepSmoke(dt);
    for (const o of this.things) { this.near(o, dt); o.pitch += ((o.tp || 0) - o.pitch) * Math.min(1, dt * 11); o.t += dt; } for (const f of this.flags) if (f.who) { f.x = f.who.x; f.y = f.who.y; f.z = f.who.z; }
    if (h) { const r = h.alive && (this.things.find(o => o.owner === h && (o.kind === 'car' || o.kind === 'missile')) || this.helos.find(o => o.gun && o.owner === h && o.hp > 0 && o.t < GUNT)) || null; if (r !== h.ride && r !== this.quitR) { h.ride = null; h.ctl = null; if (r) this.ride(h, r); } if (!r) this.quitR = h.ride = h.ctl = null; }
    for (const d of this.dogs) { this.near(d, dt); d.phase += d.speed * dt; d.t += dt; } for (const o of this.helos) { this.near(o, dt); o.t += dt; } if (this.bomb?.state === 'armed') this.bomb.t = Math.max(0, this.bomb.end - T); for (const t of [0, 1]) if (T < this.radar[t].sweep) for (const s of this.soldiers) if (s.alive && s.team !== t) { s.pingT = T; s.px = s.x; s.py = s.y; s.pz = s.z; }
  }
  near(o, dt) { const [x, y, z, w] = o.to, k = 1 - Math.exp(-11 * dt); o.x += (x - o.x) * k; o.y += (y - o.y) * k; o.z += (z - o.z) * k; o.yaw = wrap(o.yaw + wrap(w - o.yaw) * k); }
}

export class GuestNet {
  constructor(room) { this.room = room; this.role = 'guest'; this.live = false; this.acc = 0; }
  attach(m) { this.m = m; }
  dress(s, who) { s.def = { ...who, look: s.def.look }; s.name = who.name; }
  go(o) { this.m.sync(scrub(o)); this.live = true; }
  take(o) { this.last = performance.now(); o = scrub(o); if (this.m && o && typeof o === 'object') this.m.take(o); }
  get stale() { return this.live && !this.m.over && this.last && performance.now() - this.last > 1500; }
  tick(dt) { const m = this.m; if (!this.live) return; this.acc += dt; if (this.acc < 1 / HZ) return; this.acc = Math.min(this.acc - 1 / HZ, 1 / HZ); const o = { t: Math.round(performance.now()), c: m.lives, s: packS(m.human) }; if (m.holdRespawn) o.h = 1; { const c = m.human?.ctl; if (c) o.k = [c.x, c.y, c.yaw, c.pitch, c.fire ? 1 : 0].map(v => Math.round(v * 1000) / 1000); } if (m.out.length) { o.e = m.out.slice(0, 80); m.out.splice(0, 80); } this.room.link.send(o); }
}
