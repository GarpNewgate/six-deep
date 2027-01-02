// Zombies: up to four of you in a building full of shut doors. Hits and kills are points, points open doors and buy better guns, and every round there are more of them.
// There is a way out, too: deadstory.js. All numbers and words are in deaddata.js.
import { labs, asMade, level, step as rank9, LADDER } from './rnd.js'; import { drop, lift, downs } from './downs.js'; import { clamp, dist2, wrap } from './util.js'; import { rough } from './cqc.js'; import { cargo, helped } from './recruits.js'; import { SOLID } from './world.js'; import { WEAPONS, HEROES, HERO, resolveGun } from './data.js'; import { ARMS, blank } from './survival.js'; import { Ghoul, Keys, Golg, live } from './deadfoe.js';
import { SEATS, BLEED, LIFT, CASH0, REST, NEAR, PLANKS, SPAWNGUN, LOCKER, FORGE, PAY, ROUND, HOUNDS, WALLPAY, POOL, PERK, UPS, KEYS, LOCKED, STEP, RUSH, rush } from './deaddata.js';
import * as story from './deadstory.js'; import { think, fend, care } from './deadbots.js';
const up = s => s.alive && !s.down, seats = m => m.soldiers.filter(s => s.seat && !s.off);
export const roomOf = (m, o) => { for (const z of m.map.zones) if (o.x > z.x0 && o.x < z.x1 && o.z > z.z0 && o.z < z.z1 && o.y > z.y - .7 && o.y < z.y + z.h) return z.id; let b = '', bd = 3; for (const z of m.map.zones) if (o.x > z.x0 && o.x < z.x1 && o.z > z.z0 && o.z < z.z1) { const d = Math.max(z.y - o.y, o.y - z.y - z.h); if (d < bd) { bd = d; b = z.id; } } return b; };
export const zombies = {
  id: 'zombies', name: 'Zombies', short: 'DEAD', desc: 'Four of you, a police station, and everybody who used to work there. Points open doors and buy guns. The rounds never stop, unless you find the way out.', brief: 'Points open doors. Doors lead down. Down is the way out.',
  limit: 1e9, time: 1e7, delay: 0, coop: true, dead: true, noStreaks: true, rescue: 'revive', LIFT, BLEED, belt: true, solo: true,
  speed() { return 1; }, canRespawn() { return false; }, benched(m, s) { return s.id >= m.seats; }, pickupAll() { }, open() { return false; }, objectives() { return []; }, foesLeft(m) { return m.dead.left + m.dogs.filter(d => d.g).length; },
  roster(o) { const L = o.squads[0].members.slice(0, SEATS).map((d, i) => [0, d, i]); while (L.length < SEATS) L.push([0, blank('Rook', 'delta'), L.length]); return L; },

  init(m) {
    m.rs = 'live'; m.roundT = 0; m.tags = []; m.drops = []; m.stores = []; m.queue = []; m.seats = clamp(m.o.seats ?? SEATS, 1, SEATS); m.wave = 0; m.phase = 'fight'; m.phaseT = 0; m.horde = { hear() { }, felled: b => this.felled(m, b), cap: 32 };
    const M = m.map, Z = m.dead = { round: 0, rest: true, t: m.preT + 6, left: 0, next: 0, crew: m.seats, planks: M.gates.map(g => g.kind === 'win' ? PLANKS : 0), busy: M.gates.map(() => 0), at: new Map(), flow: new Map(), ep: 0, ups: [], upN: 0, one: -1, pay: -1, power: false, done: {}, talk: [], talkT: 0, keys: null, boss: null, lead: null, locker: { i: 0, n: 0, st: '' }, ride: null, side: 'A', fell: 0, buys: 0, coin: new Set(), bell: false };
    Z.doors = M.doors.map(d => ({ ...d, open: false, shut: 0, box: M.world.boxes.filter(b => b.tag === 'door:' + d.id) })); for (const d of Z.doors) if (d.id === 'carA') d.open = true; this.doors(m); Z.locker.i = m.rng.int(0, 1); Z.locker.life = m.rng.int(4, 8);
    // which rooms a door joins, for finding the way
    for (const d of Z.doors) { const a = d.axis === 'z' ? [.9, 0] : [0, .9]; d.rooms = [roomOf(m, { x: d.x - a[0], y: d.y, z: d.z - a[1] }), roomOf(m, { x: d.x + a[0], y: d.y, z: d.z + a[1] })]; }
    m.gateNode = M.gates.map(g => m.nav.nodeAt(g.x + g.fx * (g.kind === 'win' ? .8 : 0), g.y, g.z + g.fz * (g.kind === 'win' ? .8 : 0)));
    for (const s of m.soldiers) { s.seat = true; s.foe = false; s.off = s.id >= m.seats; s.cash = CASH0; s.belt = {}; s.tasks = []; s.down = null; s.self = 0; s.kind = null; s.can = null; s.useP = 0; s.got = new Set(); s.hero = m.o.heroes && Object.hasOwn(HEROES, s.def.hero || '') ? s.def.hero : null; s.ninja = s.hero === 'blade'; s.cqc = !!s.hero; s.wv = {}; s.stock = null; if (s.off) { s.bot = null; s.human = false; } else this.kit(m, s); } m.close = m.soldiers.some(s => s.hero && !s.off);
  },
  base: s => new Set(['steady', ...(s.hero ? HERO(s.hero).perks : [])]),
  kit(m, s) { s.got = new Set(); s.baseHp = 100; s.basePerks = this.base(s); s.lo = { ...blank('', 'delta').loadout, primary: SPAWNGUN, lethal: 'frag', tactical: 'none', gcamo: s.def.loadout?.gcamo || 'black', gcamo2: s.def.loadout?.gcamo || 'black', arms: [ARMS(SPAWNGUN)] }; if (s.hero) { const H = HERO(s.hero); s.lo = { ...s.lo, hero: s.hero, primary: H.primary, lethal: H.lethal, tactical: H.tactical, arms: [ARMS(H.primary, H.att), ...(H.secondary ? [ARMS(H.secondary, H.att2)] : [])] }; } s.resetGuns(); },
  spawned(m, s) { s.down = null; s.life = 0; s.nLethal = s.ninja ? 5 : s.lo.lethal === 'none' ? 0 : 2; s.wasDown = false; },
  // all of you together in the yard. Later: next to somebody who is still standing
  comeIn(m, s, first) {
    const P = m.map.spots; if (first) return P['starta' + s.id]; const n = m.nav, q = live(m).find(q => q !== s && q.human) || live(m).find(q => q !== s); if (!q) return P.starta0; const me = n.nodeAt(q.x, q.y, q.z); let b = null, bv = 1e9;
    for (let t = 0; t < n.m; t++) { const d = dist2(n.tx[t], n.tz[t], q.x, q.z); if (d < 2 || d > 14 || Math.abs(n.ty_[t] - q.y) > 1 || !n.joined(n.t[t], me)) continue; let v = d; for (const z of m.dogs) if (dist2(z.x, z.z, n.tx[t], n.tz[t]) < 5) v += 12; if (v < bv) { bv = v; b = t; } } return b === null ? { x: q.x, y: q.y, z: q.z, yaw: q.yaw } : { x: n.tx[b], y: n.ty_[b], z: n.tz[b], yaw: Math.atan2(n.tx[b] - q.x, n.tz[b] - q.z) };
  },

  // ---------- doors ----------
  doors(m) { const Z = m.dead, L = []; for (const d of Z.doors) { const shut = !d.open || d.shut > 0; for (const b of d.box) b.flags = shut ? d.kind === 'bars' ? SOLID : 7 : 0; if (shut) L.push({ x: d.x, y: d.y, z: d.z, hx: d.axis === 'x' ? d.w / 2 : .1, hz: d.axis === 'x' ? .1 : d.w / 2, h: d.h }); } m.nav.doors(L); Z.ep++; Z.at.clear(); for (const s of m.soldiers) if (s.bot) s.bot.wayT = 0; },
  openDoor(m, id, by) { const d = m.dead.doors.find(d => d.id === id); if (!d || d.open) return; d.open = true; d.at = m.time; this.doors(m); m.ev('door', d, by || null, 'open'); },
  // the porter locks one behind him. Run into it and it gives
  lockUp(m, d) { if (m.soldiers.some(s => s.alive && dist2(s.x, s.z, d.x, d.z) < .9 && Math.abs(s.y - d.y) < 2)) return; d.shut = KEYS.lock; this.doors(m); m.ev('door', d, null, 'lock'); },
  slam(m, dt) { const Z = m.dead; for (const d of Z.doors) { if (!(d.shut > 0)) continue; d.shut -= dt; const s = m.soldiers.find(s => up(s) && Math.abs(s.y - d.y) < 1.2 && dist2(s.x, s.z, d.x, d.z) < (s.bot ? 1.7 : 1.25) && (s.bot || s.sprinting && ((d.x - s.x) * -Math.sin(s.yaw) + (d.z - s.z) * -Math.cos(s.yaw)) > .3)); if (s || d.shut <= 0) { d.shut = 0; this.doors(m); m.ev('door', d, s || null, s ? 'burst' : 'open'); if (s) s.hurtT = Math.min(s.hurtT, m.time - 1); } } },

  // ---------- rounds ----------
  begin(m) {
    const Z = m.dead; Z.round++; m.wave = m.score[0] = Z.round; Z.rest = false; Z.hounds = Z.round % HOUNDS === 0 && !Z.boss; Z.left = Z.hounds ? 3 + Z.crew * 3 + Math.floor(Z.round / 4) : ROUND.count(Z.round, Z.crew); Z.next = m.time + 1; Z.upN = 0; if (Z.bell && Z.round >= RUSH) { Z.bell = false; m.ev('bell9', null, 'done'); }
    for (const s of seats(m)) { if (!s.alive) { this.kit(m, s); m.respawn(s); } if (s.lo.lethal !== 'none') s.nLethal = Math.min(4, s.nLethal + 2); if (labs(s)) this.refit(m, s); } m.ev('round9', Z.round, Z.hounds ? 'hounds' : 'start'); if (Z.round >= KEYS.first && Z.power && !Z.keys && Z.side === 'A') this.porter(m, m.map.spots.keys);
  },
  end(m) { const Z = m.dead; Z.rest = true; Z.t = m.time + REST; m.ev('round9', Z.round, 'clear'); for (const s of seats(m)) if (s.alive) { m.award(s, 50 + Z.round * 10, 'Round survived'); } if (Z.hounds && Z.last) this.up(m, 'ammo', Z.last); },
  porter(m, p) { const Z = m.dead; if (Z.keys) return; Z.keys = new Keys(m, p); m.dogs.push(Z.keys); m.ev('keys', Z.keys, 'here'); },
  // somewhere they can get at you from, and rather not right in front of you
  gate(m) {
    const L = live(m), M = m.map.gates, n = m.nav, Z = m.dead; if (!L.length) return null; const s = m.rng.pick(L), me = n.nodeAt(s.x, s.y, s.z), C = []; M.forEach((g, i) => { if (Z.hounds && g.kind === 'win' || !n.joined(m.gateNode[i], me)) return; const d = dist2(g.x, g.z, s.x, s.z) + Math.abs(g.y - s.y) * 3; if (d < 3.5 && g.kind === 'hole' || Z.gated?.[i] > m.time) return; if (m.dogs.filter(q => q.g === g && !q.inn).length > 1) return; C.push([d + (d < 7 ? 8 : 0), g, i]); }); if (!C.length) return null; C.sort((a, b) => a[0] - b[0]); const N = C.filter(c => c[0] < NEAR), P = N.length ? N.slice(0, 6) : C.slice(0, 2), c = m.rng.pick(P); (Z.gated ||= {})[c[2]] = m.time + 1.2; return c[1];
  },
  waves(m) {
    const Z = m.dead, now = m.time; if (Z.ride) return; if (Z.rest) { if (now > Z.t) this.begin(m); return; } const on = m.dogs.filter(d => d.g).length, endless = Z.boss || Z.brew > 0; if (endless && Z.left < 4) Z.left = 4;
    if (Z.left > 0 && now > Z.next && on < (Z.boss ? 4 + Z.crew : ROUND.top(rush(Z), Z.crew))) { const g = this.gate(m); Z.next = now + (g ? ROUND.gap(rush(Z)) * (Z.hounds ? 1.6 : 1) * (.55 + 1.1 / (Z.crew + 1)) : .5); if (g) { const b = new Ghoul(m, Z.hounds ? 'hound' : 'dead', g); m.dogs.push(b); Z.left--; m.ev('gate', g, b); } } if (Z.left <= 0 && !on && !endless) this.end(m);
  },

  // ---------- points ----------
  // ring for dinner, and ring again when it was a bad idea. The ones already here hear it too
  ring(m, s) { const Z = m.dead; Z.bell = !Z.bell; for (const d of m.dogs) if (d.bk === 'dead') d.sp = ROUND.pace(rush(Z), d.seed % 100 / 100 * (Z.bell ? .9 : 1)); m.ev('bell9', s, Z.bell ? 'on' : 'off'); },
  // Knuckle Mocha: everybody in front of you takes it, and whoever is still alive gets up three metres further back
  punch(m, s) {
    if (!s.got?.has('fist') || s.g.sword) return false; let n = 0; for (const d of m.dogs.slice()) { if (!d.bk || d.friend || d.hp <= 0 || d.gone || Math.abs(d.y - s.y) > 1.5 || dist2(d.x, d.z, s.x, s.z) > 2.5 + d.K.r || Math.abs(wrap(Math.atan2(s.x - d.x, s.z - d.z) - s.yaw)) > 1) continue; n++; m.hitDog(d, s, (d.K.boss ? 260 : 420) * rough(m, s), n > 1, 'punch', [d.x, d.y + (d.chest || 1), d.z]); } if (n) { m.ev('stab', s, null); m.ev('thud', { x: s.x - Math.sin(s.yaw), y: s.y + 1, z: s.z - Math.cos(s.yaw) }, 'palm'); } return n > 0;
  },
  // who was hit by a fist, a foot or a blade of somebody who drank it
  fling(m, o, s) { if (o.K.boss || o.inn === false || !(o.bk === 'dead' || o.bk === 'hound')) return; const x = o.x - s.x, z = o.z - s.z, l = Math.hypot(x, z) || 1; o.fl = [x / l * 8, z / l * 8]; if (o.hp > 0 && o.st !== 'over') { o.nap(1.1); o.slide = { x: x / l * 8, z: z / l * 8, t: .36 }; } },
  // somebody always drops a few coins at a drinks machine. Lie down in front of one and they are yours: each machine once a match, whoever is first
  coins(m) { const Z = m.dead; for (const s of seats(m)) { if (s.stance !== 2 || s.down || !s.alive) continue; for (const q of m.map.perks) if (!Z.coin.has(q) && dist2(q.x, q.z, s.x, s.z) < 1.7 && Math.abs(q.y - s.y) < 1) { Z.coin.add(q); this.earn(m, s, PAY.coin); m.ev('coin9', s, q.id, m.dead.pay > m.time ? PAY.coin * 2 : PAY.coin); } } },
  earn(m, s, n) { if (!s?.seat) return; s.cash += m.dead.pay > m.time ? n * 2 : n; },
  onBeast(m, o, s, dead, part, quiet) {
    if (!s?.seat || !o.g || s.team === o.team) return; if (s.got?.has('fist') && (part === 'punch' || s.cq && ['hit', 'slash', 'spin', 'flip', 'xpalm', 'throw', 'finish', 'hook'].includes(s.cq.k))) this.fling(m, o, s); const Z = m.dead, k = m.time + ':' + s.id; if (o.paid !== k) { o.paid = k; this.earn(m, s, PAY.hit); } if (!dead) return; Z.last = { x: o.x, y: Math.max(o.y, o.g.y), z: o.z }; const knife = s.meleeT > .2; this.earn(m, s, knife ? PAY.knife : part === 'head' ? PAY.head : PAY.body); s.st.kills++; if (part === 'head') s.st.heads++;
    if (o.inn && Z.upN < 3 && !Z.hounds && m.rng.chance(.028 + Z.dry * .0012)) { Z.dry = 0; Z.upN++; this.up(m, null, o); } else Z.dry = (Z.dry || 0) + 1;
  },
  felled(m, b) { const Z = m.dead; if (!b.bk.startsWith('golg')) return; Z.boss = null; m.ev('golg', b, 'dead'); for (const s of seats(m)) this.earn(m, s, PAY.boss); this.wipe(m); story.finish(m, 'boss'); },
  wipe(m, s) { for (const d of m.dogs.slice()) if (d.g && d.hp > 0) { d.g.y = d.g.y; m.hitBeast(d, null, 1e6, false); } },
  // Golgotcha takes the coat off
  opens(m, b) { const g = m.dead.boss = new Golg(m, 2, { x: b.x, y: b.y, z: b.z, yaw: b.yaw }); m.dogs.push(g); m.ev('golg', g, 'open'); story.say(m, 'open'); },
  up(m, k, at) { const Z = m.dead; if (!k) { const L = ['ammo', 'one', 'pay', 'sweep', 'planks'].filter(q => q !== Z.upK); k = m.rng.pick(L); } Z.upK = k; const o = { k, x: at.x, y: m.world.floor(at.x, at.y + .4, at.z), z: at.z, t: m.time }; Z.ups.push(o); m.ev('up9', o, null, 'here'); },
  take(m, s, o) {
    const Z = m.dead, S = seats(m); Z.ups.splice(Z.ups.indexOf(o), 1); m.ev('up9', o, s, 'got'); if (UPS[o.k].t) Z[o.k] = m.time + UPS[o.k].t; if (o.k === 'ammo') for (const q of S) { for (const G of [...q.guns, ...(q.kept?.guns || [])]) { G.spare = G.g.spare; } if (up(q)) q.nLethal = 4; } if (o.k === 'sweep') { this.wipe(m); for (const q of S) this.earn(m, q, PAY.sweep); } if (o.k === 'planks') { m.map.gates.forEach((g, i) => { if (g.kind === 'win') Z.planks[i] = PLANKS; }); for (const q of S) this.earn(m, q, PAY.planks); }
  },
  onKill(m, v) { v.down = null; v.kept = null; const i = m.tags.findIndex(g => g.owner === v); if (i >= 0) m.tags.splice(i, 1); },

  // ---------- going down ----------
  fall(m, v, a, kind) { if (v.down || !v.seat) return false; v.st.deaths++; m.dead.fell++; v.got.clear(); v.baseHp = 100; v.basePerks = this.base(v); drop(m, v, a, kind, { t: BLEED, gun: true, self: false }); return true; },
  lift(m, v, by) { lift(m, v, by); this.after(m, v); },
  after(m, v) { v.wasDown = false; v.perks = new Set(v.basePerks); v.updateSpeed(); this.arm(m, v, v.lo.arms, v.cur); v.hp = v.maxHp * .75; },

  // ---------- guns ----------
  arm(m, s, arms, cur) {
    const old = s.guns; cur = clamp(cur ?? s.cur, 0, arms.length - 1); s.lo = { ...s.lo, arms, primary: arms[0].id, att: arms[0].att, hand: cur, gcamo: arms[0].up ? 'gold' : s.def.loadout?.gcamo || 'black', gcamo2: arms[1]?.up ? 'gold' : s.def.loadout?.gcamo || 'black' }; s.guns = arms.map(a => { const G = s.mk(a.id, a.att), o = old.find(o => o.g.id === a.id), g = G.g = { ...G.g }; if (a.up) { g.dmg = g.dmg.map(d => d * 2.3); g.mag = g.mag < 3 ? g.mag * 2 : Math.ceil(g.mag * 1.5); g.spare = Math.ceil(g.spare * 1.6); g.name += ' X'; G.up = true; } if (s.got.has('twitch') && g.rpm) { g.rpm *= 1.33; g.interval = 60 / g.rpm; g.dmg = g.dmg.map(d => d * 1.12); } G.mag = g.mag; G.spare = g.spare; if (o && !!o.up === !!a.up) { G.mag = Math.min(g.mag, o.mag); G.spare = Math.min(g.spare, o.spare); } return G; });
    s.cur = cur; s.reloadT = 0; s.burstLeft = 0; s.raiseT = Math.max(s.raiseT, s.g.swap); s.ads = 0; m.ev('arm', s);
  },
  give(m, s, id, upd) { const W = labs(s) ? asMade(s, id, WEAPONS[id]) : { id, att: [] }; id = W.id; const L = s.lo.arms.map(a => ({ ...a })), a = { ...ARMS(id, W.att), up: !!upd }, i = L.findIndex(q => q.id === id); if (i >= 0) { L[i] = a; this.arm(m, s, L, i); } else if (L.length > 1) { const k = s.hero === 'commander' ? 0 : s.hero ? 1 : s.cur; /* his Mk 22 stays, a new gun takes the place of the rifle */ L[k] = a; this.arm(m, s, L, k); } else { L.push(a); this.arm(m, s, L, 1); } },
  // the workshop sends the better one over between two rounds
  refit(m, s) { let on = false; const L = s.lo.arms.map(a => { const A = LADDER[a.id] && asMade(s, a.id, WEAPONS[a.id]); if (!A || A.att.join() === a.att.join()) return a; on = true; return { ...a, att: A.att }; }); if (on) { const C = s.cur; this.arm(m, s, L, C); m.ev('pickup', s, 'rd', level(s)); } },
  perk(m, s, k) { s.got.add(k); if (k === 'skin') { s.baseHp = 230; } if (k === 'hands') s.basePerks.add('hands'); if (k === 'legs') { s.basePerks.add('fleet'); s.basePerks.add('endurance'); } s.perks = new Set(s.basePerks); s.updateSpeed(); if (k === 'skin') s.hp = s.maxHp; this.arm(m, s, s.lo.arms, s.cur); },

  // ---------- what is within reach ----------
  // { id, t: what the button says, pay, hold: seconds, no: why it cannot be, go() }
  offer(m, s) {
    const Z = m.dead, M = m.map, L = [], wish = s.bot?.goal?.zuse, add = (o, r, q) => { const d = dist2(o.x, o.z, s.x, s.z); if (d < r && Math.abs(o.y - s.y) < 1.5) { const v = q(), f = ((o.x - s.x) * -Math.sin(s.yaw) + (o.z - s.z) * -Math.cos(s.yaw)) / (d + .1); if (v) L.push([d + (v.no ? 1.5 : 0) + (v.far || 0) - (s.bot ? v.id === wish ? 9 : 0 : f * 1.1), v]); } }, price = (n, v) => ({ pay: n, no: s.cash < n ? 'Not enough points' : '', ...v });
    for (const d of Z.doors) if (!d.open) add(d, 2.1, () => { if (d.id === 'cell') return null; if (!d.by) return price(d.pay, { id: 'door:' + d.id, t: d.kind === 'planks' ? 'Clear the way' : 'Open', hold: .35, go: () => { s.cash -= d.pay; Z.buys++; this.openDoor(m, d.id, s); } }); const [w, why] = LOCKED[d.id]; if (!why || d.id === 'lock' || d.id === 'lair') return why ? { id: d.id, t: why, no: 'x' } : null; return Z.done[w] ? { id: 'door:' + d.id, t: 'Unlock', hold: .6, go: () => this.openDoor(m, d.id, s) } : { id: d.id, t: why, no: 'x' }; });
    for (const q of M.perks) add(q, 1.7, () => { const P = PERK[q.id]; if (!Z.power) return { id: 'perk', t: `${P.name}. Needs power`, no: 'x' }; if (s.got.has(q.id)) return null; return price(P.pay, { id: 'perk:' + q.id, t: `${P.name}. ${P.line}`, hold: .4, go: () => { s.cash -= P.pay; this.perk(m, s, q.id); m.ev('perk9', s, q.id); } }); });
    if (s.hero !== 'xeno') for (const q of M.racks) add(q, 1.5, () => { const id9 = labs(s) ? asMade(s, q.id, WEAPONS[q.id]).id : q.id, have = s.lo.arms.findIndex(a => a.id === id9), full = WALLPAY[q.id] * (Z.done.moss ? .7 : 1), pay = Math.round((have >= 0 ? s.lo.arms[have].up ? 2500 : full / 2 : full) / 10) * 10, G = s.guns[have]; if (have >= 0 && G && G.spare >= G.g.spare) return { id: 'rack', t: `${WEAPONS[id9].name}. Full`, no: 'x' }; return price(pay, { id: 'rack:' + q.id, t: have >= 0 ? `Rounds for the ${WEAPONS[id9].name}` : WEAPONS[id9].name, hold: .3, go: () => { s.cash -= pay; if (have >= 0) { G.spare = G.g.spare; G.mag = G.g.mag; m.ev('pickup', s, 'ammo', G.g.spare, id9); if (G.alt) { G.alt.mag = G.alt.g.mag; G.alt.spare = G.alt.g.spare; } } else this.give(m, s, q.id); m.ev('bought9', s, id9); } }); });
    const B = Z.locker, bx = M.lockers[B.i]; if (bx && !B.gone && s.hero !== 'xeno') add(bx, 2, () => { if (B.st === 'spin') return null; if (B.st === 'out') return B.by === s || m.time > B.t + 7 ? { id: 'locker', t: `Take the ${WEAPONS[B.id].name}`, hold: .25, far: -1, go: () => { this.give(m, s, B.id); B.st = ''; m.ev('locker', bx, s, 'took'); this.moveOn(m); } } : null; return price(LOCKER, { id: 'locker', t: 'Evidence locker. Something at random', hold: .4, go: () => { s.cash -= LOCKER; B.st = 'spin'; B.t = m.time; B.by = s; B.n++; const P = POOL.filter(g => !s.lo.arms.some(a => a.id === g) && (!s.bot || g !== 'blaster' && g !== 'musket' && g !== 'mk32')); B.id = m.rng.pick(P); if (labs(s)) { B.id = asMade(s, B.id, WEAPONS[B.id]).id; if (s.lo.arms.some(a => a.id === B.id)) B.id = asMade(s, m.rng.pick(P), WEAPONS[B.id]).id; } m.ev('locker', bx, s, 'spin'); } }); });
    if (M.spots.bell && s.human && Z.round < RUSH) add(M.spots.bell, 1.7, () => ({ id: 'bell', t: Z.bell ? 'The dinner bell. Call it off' : `The dinner bell. They all come running until round ${RUSH}`, hold: .5, go: () => this.ring(m, s) }));
    if (M.spots.forge) add(M.spots.forge, 1.7, () => { const a = s.lo.arms[s.cur], w = WEAPONS[a?.id], pay = FORGE * (Z.done.moss ? .8 : 1); if (!w || a.up) return { id: 'forge', t: 'The press. This gun is already upgraded', no: 'x' }; return price(pay, { id: 'forge', t: `${w.hands ? s.hero === 'xeno' ? 'The press. Upgrade your pistol and your fists' : 'The press. Make your fists hit harder' : `The press. Upgrade the ${w.name}`}`, hold: .6, go: () => { s.cash -= pay; const L = s.lo.arms.map(q => ({ ...q })); L[s.cur].up = true; this.arm(m, s, L, s.cur); m.ev('forge', s, a.id); } }); });
    M.gates.forEach((g, i) => { if (g.kind === 'win' && Z.planks[i] < PLANKS) add({ x: g.x + g.fx * .6, y: g.y, z: g.z + g.fz * .6 }, 1.25, () => ({ id: 'plank:' + i, t: 'Repair the window', hold: .75, far: .6, again: true, go: () => { if (Z.busy[i] > m.time) return; Z.planks[i]++; if ((s.wood = s.woodR === Z.round ? s.wood + 1 : 1) <= 12 + Z.round * 2) this.earn(m, s, PAY.plank); s.woodR = Z.round; m.ev('plank', g, 1, Z.planks[i]); } })); });
    story.offers(m, s, add); return L.length ? L.sort((a, b) => a[0] - b[0])[0][1] : null;
  },
  moveOn(m) { const Z = m.dead, B = Z.locker; if (B.n < B.life) return; B.n = 0; B.life = m.rng.int(4, 9); B.gone = m.time + 5; m.ev('locker', m.map.lockers[B.i], null, 'gone'); },
  hands(m, dt) {
    const Z = m.dead; for (const s of seats(m)) {
      if (!up(s)) { s.can = null; s.useP = 0; continue; } if ((m.tickD + s.id) % 5 === 0 || s.useK) { const o = this.offer(m, s); if (o?.id !== s.can?.id) { s.useP = 0; } s.can = o; } const o = s.can, bot = s.bot, g = bot?.goal, want = bot ? !!g?.zuse && o && o.id === g.zuse && !s.sprinting : s.in.use && !s.planting; if (!want) { s.useP = 0; s.useK = false; continue; } if (!o || s.useK && !o.again) continue;
      if (o.no) { if (!s.useK) { s.useK = true; m.ev('nope', s, o.no === 'x' ? '' : o.no); } continue; } s.useP += dt; if (o.hold > .7) s.planting = true; if (s.useP < o.hold) continue; s.useP = 0; s.useK = true; o.go(); s.can = null; if (bot) { bot.zT = 0; if (!o.again) { bot.goal = null; bot.decT = 0; } }
    }
  },
  tend(m) { const Z = m.dead, B = Z.locker, now = m.time; if (B.st === 'spin' && now > B.t + 3.2) { B.st = 'out'; B.t = now; m.ev('locker', m.map.lockers[B.i], B.by, 'out'); } if (B.st === 'out' && now > B.t + 12) { B.st = ''; this.moveOn(m); } if (B.gone && now > B.gone) { B.gone = 0; let i = B.i; const L = m.map.lockers.length; while (i === B.i) i = m.rng.int(0, L - 1); B.i = i; m.ev('locker', m.map.lockers[i], null, 'here'); } for (const o of Z.ups.slice()) { if (now - o.t > 28) { Z.ups.splice(Z.ups.indexOf(o), 1); continue; } const s = m.soldiers.find(s => up(s) && dist2(s.x, s.z, o.x, o.z) < 1.15 && Math.abs(s.y - o.y) < 1.4); if (s) this.take(m, s, o); } },

  step(m, dt) {
    const Z = m.dead, S = seats(m); m.tickD = (m.tickD || 0) + 1; for (const s of m.soldiers) s.planting = false; this.slam(m, dt); this.hands(m, dt); if (Z.coin.size < m.map.perks.length) this.coins(m); cargo(m); for (const s of S) if (s.down) s.wasDown = true; downs(m, dt, S, { lift: LIFT, self: 1e9, fast: s => s.got?.has('aid') ? 2 : 1, gone: v => { v.down = null; v.hp = 0; v.st.deaths--; v.kept = null; m.kill(v, null, 'bled', {}); } }); for (const s of S) if (s.wasDown && !s.down && s.alive) this.after(m, s);
    this.tend(m); story.step(m, dt); this.waves(m); if (!S.some(up) && !S.some(s => s.down && helped(m, s)) && !(Z.keys?.friend && !Z.keys.down && m.time > Z.keys.pull - 20 && S.some(s => s.down))) { m.lost = true; m.finish(); m.winner = -1; }
  },
  won(m) { m.won = true; m.finish(); m.winner = 0; },
  goal(m, b) { return think(m, b); }, fend, care, belts() { },
};
