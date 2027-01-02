// Survival: up to four of you against waves that keep getting worse. Kills pay money, and the money buys everything you carry.
// The rules follow the old co-op mode people know. All its numbers are in survdata.js.
import { drop, lift, downs } from './downs.js';
import { clamp, dist2, lerp } from './util.js'; import { BULLET } from './world.js'; import { WEAPONS, ATTACHMENTS, STREAKS, fits, clash } from './data.js'; import { Thing, GEAR } from './streaks.js'; import { Dog } from './dog.js'; import { Grunt } from './grunt.js';
import { fell, tend, isBoss, shade } from './fiend.js'; import { BRAIN, isVillain } from './villains.js'; import { drawn } from './rival.js'; import { HERO, HEROES } from './data.js'; import { ASSIST, SEATS, ALLIES, FOES, CREW, REST, BLEED, LIFT, SELF, TIER, START, KIND, BEAST, WAVES, WAVEPAY, TASKS, STORES, GUNPAY, GUNPRICE, AMMO, ATTPAY, ATTREST, GOODS, lookOf } from './survdata.js';

export { lookOf };
export const blank = (name, k) => ({ id: 0, name, temper: KIND[k].temper, look: lookOf(k), loadout: { primary: KIND[k].gun, att: [], secondary: null, att2: [], lethal: 'none', tactical: 'none', perks: [], wild: [], pack: 'assault', gcamo: 'black', gcamo2: 'black' }, rank: { l: 1, p: 0 } });
import { ARMS } from './arms.js'; import { helped } from './recruits.js'; import { labs, short, free9, again, gain, made, LADDER, KITLVL, level, step as rank9 } from './rnd.js'; export { ARMS }; const fixed = s => !!s.hero && s.hero !== 'alligator'; /* heroes keep to their own guns, all but him */
export const bornWith = s => s.hero && !s.ninja ? HERO(s.hero).perks : []; /* what a hero brings along stays when a perk is bought */
const crew = m => CREW[clamp(m.soldiers.filter(s => s.seat && !s.off).length, 1, SEATS) - 1];
// how much one of them takes: later waves and more of you make it more. A friend's game works it out the same way
export const tough = (m, k, foe) => { const K = KIND[k], c = crew(m); return Math.round(K.hp * (foe ? (K.boss ? 1 + Math.max(0, m.wave - 5) * .05 : 1 + Math.max(0, m.wave - 20) * .04) * (k === 'alucard' ? 1 + (c.boss - 1) * .4 : c[K.boss ? 'boss' : K.big ? 'big' : 'hp']) : 1)); }; /* Alucard is hard enough to hit as he is */
const up = s => s.alive && !s.down;
export const perksOf = s => new Set(s.big ? ['nerve', 'flak', 'tacmask'] : s.foe ? [] : ['nerve', 'steady', 'hands']);
export const priceOf = id => { const [k, v] = id.split(':'); return k === 'rd' ? LADDER[v] ? 0 : NaN : k === 'gun' ? WEAPONS[v] && !WEAPONS[v].hidden ? GUNPRICE[v] ?? GUNPAY[WEAPONS[v].cls] : NaN : k === 'att' ? ATTACHMENTS[v] && v !== 'none' ? ATTPAY[v] ?? ATTREST : NaN : id === 'ammo' ? AMMO : GOODS[id]?.pay ?? NaN; };
export const storeOf = id => id === 'ammo' || /^(gun|att|rd):/.test(id) ? 'guns' : GOODS[id]?.store;

export const survival = {
  id: 'survival', name: 'Survival', short: 'SURV', desc: 'Up to four of you against endless waves. Kills pay, and the money buys guns, gear and support at three stores.',
  brief: 'Stay alive. Kills pay, and three stores sell everything you need.', limit: 1e9, time: 1e7, delay: 0, coop: true, noStreaks: true, rescue: 'revive', LIFT, belt: true, solo: true,
  speed(s) { return s.kind ? KIND[s.kind].pace : 1; }, canRespawn() { return false; }, benched(m, s) { return s.id >= m.seats; }, pickupAll() { },
  // four seats, six places for squads you call in, and the other side. Always in this order, so everybody online agrees who is who
  roster(o) { const L = o.squads[0].members.slice(0, SEATS).map((d, i) => [0, d, i]); while (L.length < SEATS) L.push([0, blank('Rook', 'delta'), L.length]); for (let i = 0; i < ALLIES; i++) L.push([0, blank(['Ash', 'Brick', 'Cole', 'Dane', 'Echo', 'Finch'][i], 'delta'), -1]); for (let i = 0; i < FOES; i++) L.push([1, blank('Militia', 'easy'), -1]); return L; },
  init(m) {
    m.rs = 'live'; m.roundT = 0; m.tags = []; m.drops = []; m.seats = clamp(m.o.seats ?? SEATS, 1, SEATS); m.tier = clamp(m.o.tier ?? TIER[m.map.id] ?? 0, 0, 3); m.wave = 0; m.phase = 'rest'; m.phaseT = m.preT + 12; m.queue = []; m.spawnAt = 0; m.took = {}; m.paid = {}; m.left0 = 0; m.stores = placeStores(m);
    for (const s of m.soldiers) { s.seat = s.id < SEATS; s.foe = s.team === 1; s.cash = 0; s.rd = 0; s.rdG = null; again(s); s.belt = {}; s.perkGot = null; s.heart = false; s.down = null; s.self = 0; s.tasks = []; s.wv = fresh(); s.kind = s.seat ? null : s.foe ? 'easy' : 'delta'; s.off = s.seat && s.id >= m.seats; if (!s.seat || s.off) { s.bot = null; s.human = false; } }
    for (const s of m.soldiers) { s.hero = s.seat && s.def.hero || null; s.ninja = s.hero === 'blade'; } for (const s of m.soldiers) s.cqc = !!s.seat && (s.hero ? true : m.o.fight ? m.o.fight === 'cqc' : !!s.def.cqc); m.close = m.soldiers.some(s => s.cqc);
    m.ghost = m.soldiers[m.soldiers.length - 1]; // owns the dogs and helicopters, and never sets foot on the map
    for (const s of m.soldiers) if (s.seat && !s.off) this.kit(m, s);
  },
  setup(m) { },
  // what this map hands you on the first day, and again every time you come back from the dead
  kit(m, s) { const K = START[m.tier]; s.belt = {}; s.ready.length = 0; s.perkGot = null; s.heart = false; s.updateSpeed(); s.lo = { ...blank('', 'delta').loadout, primary: K.guns[0], lethal: 'frag', tactical: 'flash', gcamo: s.def.loadout?.gcamo || 'black', arms: K.guns.map((g, i) => ARMS(g, i ? [] : K.att || [])) }; if (s.ninja) { s.lo.arms = [ARMS('katana'), ARMS('m1911', ['suppressor'])]; s.lo.primary = 'katana'; s.lo.lethal = 'knife'; } else if (s.hero) { const H = HERO(s.hero); s.lo = { ...s.lo, hero: s.hero, primary: H.primary, lethal: H.lethal, tactical: H.tactical, arms: [labs(s) && s.rdG && made(s.rdG, level(s)) || ARMS(H.primary, H.att), ...(H.secondary ? [ARMS(H.secondary, H.att2)] : [])] }; } s.basePerks = new Set(bornWith(s)); s.stock = { l: s.ninja ? 6 : s.lo.lethal === 'none' ? 0 : K.lethal, t: s.lo.tactical === 'none' ? 0 : s.hero ? 2 : K.tactical, armor: K.armor, self: K.self }; s.resetGuns(); },
  spawned(m, s) { s.down = null; s.life = 0; if (!s.seat) return; const k = s.stock; if (k) { s.nLethal = k.l; s.nTac = k.t; s.armor = k.armor; s.self = k.self; s.stock = null; } },

  // ---------- waves ----------
  plan(m, n) { const T = WAVES[m.tier], L = T.length, w = n <= L ? T[n - 1] : T[L - 4 + (n - L - 1) % 4], more = (n > L ? 1 + (n - L) * .12 : 1) * crew(m).n; return w.map(([k, c]) => [k, KIND[k]?.big || k === 'helo' ? c + (n > L ? Math.floor((n - L) / 6) : 0) : Math.max(1, Math.round(c * more))]); },
  // with the White Blade around, some of them leap, and every fifth wave Alucard comes instead of anything heavy
  hunt(m, P) { if (!m.soldiers.some(s => s.seat && s.hero && !s.off)) return P; const five = m.wave % 5 === 0, L = []; let n = 0; for (const [k, c] of P) { if (KIND[k]?.big || k === 'helo') { if (!five) L.push([k, c]); continue; } if (!['regular', 'hardened', 'veteran', 'elite', 'easy'].includes(k)) { L.push([k, c]); continue; } const q = m.wave < 3 ? 0 : Math.round(c * .3); n += q; L.push([k, Math.max(1, Math.round((c - q) * (five ? .6 : 1)))]); } if (n) L.push(['leaper', n]); if (five) L.push([m.vk ||= drawn(m.o), 1]); return L; },
  begin(m) {
    m.wave++; m.phase = 'fight'; m.phaseT = m.time; m.queue = []; m.spawnAt = m.time + 1.5; const P = this.hunt(m, this.plan(m, m.wave)), big = [], small = []; for (const [k, c] of P) for (let i = 0; i < c; i++) (KIND[k]?.big || KIND[k]?.boss || k === 'helo' ? big : small).push(k);
    m.rng.shuffle(small); const head = Math.min(4, small.length); m.queue = [...small.slice(0, head), ...big, ...small.slice(head)]; m.left0 = m.queue.length; m.tasks = m.rng.shuffle(Object.keys(TASKS)).slice(0, 2);
    for (const s of m.soldiers) if (s.seat) { s.wv = fresh(); s.wv.shots = s.st.shots; s.wv.hits = s.st.hits; s.tasks = m.tasks.map(id => ({ id, n: 0, did: 0 })); s.set = false; }
    m.ev('wave', m.wave, 'start', P.filter(q => q[0] !== 'easy' && q[0] !== 'regular').map(q => q[0]).join(' ')); m.say(0, big.some(k => KIND[k]?.boss) ? big.find(k => KIND[k]?.boss) : big.includes('helo') ? 'their_helo' : big.length ? 'jugg' : small.some(k => k.endsWith('dog')) ? 'their_dogs' : 'wave');
  },
  end(m) {
    m.phase = 'rest'; m.phaseT = m.time + REST; m.score[0] = m.wave; const len = m.time - m.wv0;
    for (const s of m.soldiers) if (s.seat && !s.off) {
      if (!s.alive) { this.kit(m, s); m.respawn(s); } else if (s.down) this.lift(m, s, null); const w = s.wv, shots = s.st.shots - w.shots, acc = shots ? (s.st.hits - w.hits) / shots : 0, B = [['Wave survived', WAVEPAY.clear + WAVEPAY.each * m.wave]];
      if (w.kills) B.push([`${w.kills} kills`, w.kills * 10]); if (w.hurt < 60 && w.kills) B.push(['Barely touched', WAVEPAY.clean]); if (len < 45 + m.wave * 6) B.push(['Fast work', WAVEPAY.quick]); if (acc > .35 && shots > 12) B.push(['Straight shooting', WAVEPAY.sharp]); let t = 0; for (const b of B) t += b[1]; again(s); if (!labs(s)) s.cash += t; m.award(s, 100 + m.wave * 10, 'Wave survived'); if (!labs(s)) m.ev('bonus', s, B.map(b => b.join('|')).join(';'), t); s.set = false;
      if (s.bot) { s.bot.goal = null; s.bot.path = null; s.bot.decT = 0; s.bot.shopT = m.time + m.rng.range(.5, 2.5); s.bot.done = false; }
    }
    m.ev('wave', m.wave, 'clear', ''); m.say(0, 'waveclear'); for (const k in STORES) if (STORES[k].wave === m.wave) { m.ev('store', k); m.say(0, 'store_' + k); } for (const o of m.items) if (o.team === 1) o.dead = true; for (const o of m.things) if (o.team === 1) o.gone = true;
  },
  open(m, k) { return m.wave > STORES[k].wave || m.wave === STORES[k].wave && m.phase === 'rest'; },
  foesLeft(m) { if (m.o.guest) return m.nLeft || 0; let n = m.queue.length + m.helos.filter(h => h.team === 1).length + m.dogs.filter(d => d.team === 1).length; for (const s of m.soldiers) if (s.foe && s.alive) n++; return n; },
  step(m, dt) {
    const S = m.soldiers.filter(s => s.seat && !s.off), now = m.time; for (const s of m.soldiers) s.planting = false; for (const s of S) if (s.alive && !s.down) this.around(m, s);
    this.downs(m, dt, S);
    if (m.phase === 'rest') { if (now >= m.phaseT || S.filter(s => s.alive).every(s => s.set || s.bot && s.bot.done) && S.some(s => s.set || !s.human)) { if (m.phaseT - now > 4) m.phaseT = now + 4; else if (now >= m.phaseT) { m.wv0 = now; this.begin(m); } } }
    else {
      const on = m.soldiers.filter(s => s.foe && s.alive), beasts = m.dogs.filter(d => d.team === 1); if (m.queue.length && now > m.spawnAt && on.length + beasts.length < crew(m).cap) { m.spawnAt = now + (on.length < 5 ? .35 : 1.1); this.send(m, m.queue[0]) && m.queue.shift(); }
      if (now > (m.scentT || 0)) { m.scentT = now + 2.5; for (const s of S) if (up(s)) m.intel[1].report(s, s.x + m.rng.gauss() * 3, s.y, s.z + m.rng.gauss() * 3, 0, 0, .7); for (const s of m.soldiers) if (s.ally && s.alive) m.intel[1].report(s, s.x, s.y, s.z, 0, 0, .5); if (!m.queue.length && on.length <= 3) for (const s of on) m.ping(s); }
      for (const s of on) this.special(m, s, now); if (!this.foesLeft(m)) this.end(m);
    }
    if (!S.some(up) && !S.some(s => s.down?.self || s.down && helped(m, s))) { m.winner = -1; m.lost = true; m.finish(); m.winner = -1; }
    for (let i = m.drops.length - 1; i >= 0; i--) if (now - m.drops[i].t > 45) m.drops.splice(i, 1); for (const h of m.helos) if (h.keep) { m.ghost.x = h.x; m.ghost.z = h.z; }
  },
  // out of sight and a fair way off, but not so far that you wait for them
  place(m, air) {
    const n = m.nav, S = m.soldiers.filter(s => s.team === 0 && s.alive), near = Math.min(22, Math.max(m.map.size.x, m.map.size.z) * .42); let b = null, bv = 1e9;
    for (let q = 0; q < 26; q++) { const p = m.rng.chance(.6) ? m.rng.pick(m.sp) : null, t = p ? p.tac : m.rng.int(0, n.m - 1); if (t < 0 || !n.adj[t].length || n.ty_[t] > 6) continue; const x = p ? p.x : n.tx[t], y = p ? p.y : n.ty_[t], z = p ? p.z : n.tz[t]; let d = 1e9, seen = 0; for (const s of S) { d = Math.min(d, dist2(s.x, s.z, x, z)); if (n.sees(s.tac ?? n.tacAt(s.x, s.y, s.z), t)) seen++; } if (!p && n.nodeAt(x, y, z) < 0 || !this.reach(m, t)) continue; let v = Math.abs(d - near * 1.35) + (d < near ? (near - d) * 8 : 0) + seen * 40 + m.rng.next() * 6 + (m.usedAt?.[t] > m.time - 3 ? 15 : 0); if (v < bv) { bv = v; b = { x, y, z, t }; } }
    if (b) (m.usedAt ||= {})[b.t] = m.time; return b;
  },
  reach(m, t) { return m.joins(t); },
  send(m, k) {
    if (k === 'helo') { const n = m.helos.filter(h => h.keep).length, h = { team: 1, owner: m.ghost, t: 0, a: m.rng.next() * 6.28, hp: Math.round(BEAST.helo.hp * crew(m).big), x: 0, y: 40, z: 0, yaw: 0, fire: 0, tgt: null, look: 0, gun: false, keep: true, lift: n * 4 }; m.flyHelo(h, 0); m.helos.push(h); m.ev('called', m.ghost, 'helo'); return true; }
    const p = this.place(m); if (!p) return false; if (k === 'dog' || k === 'bombdog') { const d = new Dog(m, m.ghost, p); d.hp = BEAST[k].hp; d.keep = true; d.bomb = !!BEAST[k].bomb; m.dogs.push(d); return true; }
    const s = m.soldiers.find(s => s.foe && !s.alive && s !== m.ghost && m.time - s.deathT > 2.5); if (!s) return false; this.raise(m, s, k, p, Math.random() * 0); return true;
  },
  // puts one of theirs, or one of the squad you called in, on the map
  raise(m, s, k, p, yaw = 0) {
    const K = KIND[k]; s.kind = k; s.name = K.name; s.big = !!K.big; s.def = { ...s.def, temper: K.temper, look: lookOf(k), name: K.name }; s.baseHp = tough(m, k, s.foe); s.basePerks = perksOf(s); s.lo = { ...blank('', k).loadout, arms: K.shield ? [ARMS('shield'), ARMS(K.gun)] : [ARMS(K.gun)] };
    s.spawn(p.x, m.world.floor(p.x, p.y + .5, p.z), p.z, yaw, m.time); s.hp = s.maxHp; s.spawnT = m.time - .3; s.mines = K.mines || 0; s.falls = 0; s.shed = s.charged = false; s.boost = 0; s.hops = !!(K.leap || K.boss); if (K.boss) { m.boss = s; m.ev('boss', s, 'here'); } s.actT = m.time + 5; s.bot = m.o.guest ? null : new (BRAIN[k] || Grunt)(m, s, K, clamp(K.aim + m.rng.gauss() * .05, .02, 1)); if (s.bot) s.bot.onSpawn(); m.ev('spawn', s); m.ev('raise', s, k);
  },
  special(m, s, now) {
    if (isVillain(s)) { tend(m, s, now); return; }
    const K = KIND[s.kind]; for (const G of s.guns) if (G.spare < G.g.mag) G.spare = G.g.mag; // they never run dry
    if (K.bomb && !s.lit) for (const q of m.soldiers) if (q.team === 0 && up(q) && dist2(q.x, q.z, s.x, s.z) < 2.3 && Math.abs(q.y - s.y) < 1.5) { s.lit = true; m.damage(s, s, 9999, 'c4'); return; }
    if (s.mines > 0 && now > s.actT && s.grounded && s.moving > .5) { s.actT = now + m.rng.range(6, 11); s.mines--; this.lay(m, s, 'mine', s.x, s.y, s.z); }
  },
  lay(m, s, kind, x, y, z) { const o = m.mkItem(s, kind, x, y + .06, z, 0, 0, 0, 999); Object.assign(o, { stuck: true, landed: true, nx: 0, ny: 1, nz: 0, arm: m.time + 1.2 }); m.items.push(o); m.ev('stick', o, null); return o; },

  // ---------- money ----------
  earn(m, s, n) { if (s?.seat) { if (!labs(s)) s.cash += n; } else if (s?.boss?.seat) s.boss.cash += Math.round(n / 2); },
  onKill(m, v, a, kind, o) {
    if (v.foe) {
      const K = KIND[v.kind]; v.lit = false; if (a && a !== v && a.team === 0) { this.earn(m, a, K.pay); for (const [p, d] of v.dmgBy) if (p !== a && p.seat && d > 15) p.cash += ASSIST; if (a.seat) this.count(m, a, v, kind, o || {}); }
      if (K.bomb) { const c = m.mkItem(v, 'c4', v.x, v.y + .1, v.z, 0, 0, 0, 1.4); c.stuck = true; c.live = true; m.items.push(c); m.ev('trip', c); } if (K.gas) { m.things.push(new Thing(m, v, 'gas', v.x, m.world.floor(v.x, v.y + .3, v.z), v.z)); m.ev('smoke', { x: v.x, y: v.y, z: v.z }); }
      if (K.boss) { m.ev('boss', v, 'dead'); m.boss = null; }
      if (!K.bomb && v.g && !v.g.shield && !v.g.blade) this.drop(m, v, v.gun);
    } else { v.down = null; if (v.seat) { this.dress(m, v, false); this.kit(m, v); m.say(0, 'mandown'); } else v.boss = null; const i = m.tags.findIndex(g => g.owner === v); if (i >= 0) m.tags.splice(i, 1); }
  },
  onDown(m, s, what) { const p = what === 'helo' ? BEAST.helo.pay : what === 'dog' ? BEAST.dog.pay : 0; if (p) { this.earn(m, s, p); if (s?.seat) s.wv.kills++; } },
  drop(m, v, G) { m.drops.push({ id: G.g.id, att: G.att.slice(), ammo: Math.max(G.g.mag, Math.round(G.g.spare * .3)), x: v.x + Math.cos(v.yaw) * .4, y: m.world.floor(v.x, v.y + .3, v.z), z: v.z - Math.sin(v.yaw) * .4, yaw: v.yaw + 1, t: m.time, n: m.dropN = (m.dropN || 0) + 1 }); while (m.drops.length > 14) m.drops.shift(); },
  // the little contracts. Finishing one pays, starts it over, and makes the next one worth more
  count(m, s, v, kind, o) {
    const now = m.time, w = s.wv; w.kills++; const add = (id, n) => { const t = s.tasks.find(t => t.id === id); if (!t) return; t.n = n ?? t.n + 1; if (t.n < TASKS[id].n) return; t.n = 0; t.did++; const pay = TASKS[id].pay * t.did; labs(s) ? s.rdP = Math.min(3, (s.rdP || 0) + 1) : s.cash += pay; m.award(s, 50, TASKS[id].name); m.ev('task', s, id, pay); return true; };
    if (now - (w.hurtT || -99) > 0) { w.streak++; if (add('streak', w.streak)) w.streak = 0; } w.near = (w.near || []).filter(t => now - t < 7); w.near.push(now); if (add('rampage', w.near.length)) w.near = []; w.same = (w.same || []).filter(t => now - t < .6); w.same.push(now); add('quad', w.same.length); if (o.head) { w.heads++; add('heads'); } if (kind === 'knife' || kind === 'cqc' || kind === 'katana') add('knife'); if (v.flashT > .3) add('flash');
  },
  onHurt(m, v, a, d) { if (v.seat && a && a !== v) { v.wv.hurt += d; v.wv.streak = 0; const t = v.tasks.find(t => t.id === 'streak'); if (t) t.n = 0; } },

  // ---------- going down ----------
  // true: they are on the floor with a pistol instead of dead
  fall(m, v, a, kind) { if (isBoss(v)) return fell(m, v, a); if (!v.seat || v.down) return false; v.st.deaths++; drop(m, v, a, kind, { t: BLEED, gun: true, self: v.self > 0 }); return true; },
  lift(m, v, by) { lift(m, v, by); },
  downs(m, dt, S) { downs(m, dt, S, { lift: LIFT, self: SELF, gone: v => { v.down = null; v.hp = 0; v.st.deaths--; v.kept = null; m.kill(v, null, 'bled', {}); } }); },

  // ---------- on the ground: stores, and guns they dropped ----------
  // the same without touching anything, for whoever plays on another device
  near(m, s) { for (const q of m.stores) if (dist2(q.x, q.z, s.x, s.z) < 2.1 && Math.abs(q.y - s.y) < 1.5) s.at = q.k; let bd = 1.5; for (const d of m.drops) { const e = dist2(d.x, d.z, s.x, s.z); if (e < bd && Math.abs(d.y - s.y) < 1.4 && !s.guns.some(G => G.g.id === d.id)) { bd = e; s.by = d; } } },
  around(m, s) {
    s.at = null; for (const q of m.stores) if (dist2(q.x, q.z, s.x, s.z) < 2.1 && Math.abs(q.y - s.y) < 1.5) s.at = q.k; const use = s.in.use && !s.usedT; s.usedT = s.in.use; let b = null, bd = 1.5; for (const d of m.drops) { const e = dist2(d.x, d.z, s.x, s.z); if (e > 1.5 || Math.abs(d.y - s.y) > 1.4) continue; const G = s.guns.find(G => G.g.id === d.id); if (G) { if (e < 1.1 && d.ammo > 0 && G.spare < G.g.spare) { const n = d.ammo; G.spare = Math.min(G.g.spare, G.spare + n); d.ammo = 0; m.drops.splice(m.drops.indexOf(d), 1); m.ev('pickup', s, 'ammo', n, d.id); return; } continue; } if (e < bd) { bd = e; b = d; } }
    s.by = b; if (b && use && !s.net && !s.at && !s.reviving && !m.tags.some(g => dist2(g.x, g.z, s.x, s.z) < 1.9)) this.take(m, s, b); if (fixed(s)) s.by = null;
  },
  take(m, s, d) { const i = m.drops.indexOf(d); if (i < 0 || fixed(s)) return; m.drops.splice(i, 1); const L = s.lo.arms.slice(), a = ARMS(d.id, d.att), full = L.length > 1; if (full) this.drop(m, s, s.gun); if (full) L[s.cur] = a; else L.push(a); this.arm(m, s, L, full ? s.cur : 1); s.gun.spare = Math.min(s.g.spare, d.ammo); m.ev('pickup', s, 'gun', d.ammo, d.id); },
  // new guns in hand, and the ones you keep hold on to their rounds
  arm(m, s, arms, cur) { const old = s.guns; cur = clamp(cur ?? s.cur, 0, arms.length - 1); s.lo = { ...s.lo, arms, primary: arms[0].id, att: arms[0].att, hand: cur }; s.guns = arms.map(a => { const G = s.mk(a.id, a.att), o = old.find(o => o.g.id === a.id); if (o) { G.mag = Math.min(G.g.mag, o.mag); G.spare = Math.min(G.g.spare, o.spare); } return G; }); s.cur = cur; s.reloadT = 0; s.burstLeft = 0; s.raiseT = Math.max(s.raiseT, s.g.swap); s.ads = 0; m.ev('arm', s); },
  // '' when it can be bought right now, otherwise what is wrong
  wrong(m, s, id) {
    const lab = labs(s), p = lab ? 0 : priceOf(id), k = storeOf(id); if (!(priceOf(id) >= 0) || !k || !lab && id.startsWith('rd:')) return 'Not for sale'; if (!up(s)) return 'You are down'; if (!this.open(m, k)) return `Opens after wave ${STORES[k].wave}`; if (s.at !== k) return 'Too far away'; const [t, v, n9] = id.split(':'), g = s.gun; if (lab) { const w = short(s, id); if (w) return w; if (t === 'rd') { const a = s.lo.arms.find(a => a.id === v); return a && a.att.join() === LADDER[v][+n9][1].join() ? 'You have it' : ''; } if (!free9(id) && !(s.rdP > 0)) return 'Next crate after the wave'; } if (fixed(s) && (t === 'gun' || t === 'att') || s.hero && (id === 'shield' || id === 'frag')) return s.ninja ? 'You carry the sword' : 'You have what you need'; if (s.ninja && id === 'ammo') return s.nLethal >= 6 && s.guns.every(G => G.spare >= G.g.spare) ? 'Full' : s.cash < p ? 'Not enough money' : '';
    if (t === 'gun') { if (s.lo.arms.some(a => a.id === v)) return 'You have it'; } else if (t === 'att') { const a = s.lo.arms[s.cur]; if (g.g.hands || g.g.shield || !fits(v, a.id)) return 'Does not fit'; if (a.att.includes(v)) return 'Fitted'; } else if (id === 'ammo' && lab) { if (s.guns.every(G => G.spare >= G.g.spare && G.mag >= G.g.mag) && s.guns.every(G => !G.alt || G.alt.spare >= G.alt.g.spare && G.alt.mag >= G.alt.g.mag) && !(s.lo.tactical === 'ration' && s.nTac < 3)) return 'Full'; } else if (id === 'ammo') { if (g.g.shield || g.spare >= g.g.spare && g.mag >= g.g.mag) return 'Full'; }
    else { const G = GOODS[id]; if (G.hero && !s.hero) return 'Not for you'; if (G.work && !m.mode.war || id === 'heart' && m.big) return 'Not for sale'; if (id === 'heart' && s.heart) return 'You have it'; if (G.belt && (s.belt[id] || 0) >= G.max || id === 'frag' && s.nLethal >= G.max || id === 'flash' && s.nTac >= G.max || id === 'armor' && s.armor >= 250 || id === 'self' && s.self > 0) return 'Full'; if (id === 'suit' && s.suit) return 'You wear it'; if (id === 'shield' && s.lo.arms.some(a => a.id === 'shield')) return 'You have it'; if (G.perk && s.perks.has(G.perk)) return 'You have it'; } return s.cash < p ? 'Not enough money' : '';
  },
  buy(m, s, id) {
    if (this.wrong(m, s, id)) return false; if (m.o.guest) { m.shop(id); return true; } const lab = labs(s); if (!lab) s.cash -= priceOf(id); else if (!free9(id)) s.rdP--; const [t, v, n9] = id.split(':'), L = s.lo.arms.map(a => ({ ...a, att: a.att.slice() })), put = a => { if (L.length > 1) { L[s.cur] = a; this.arm(m, s, L, s.cur); } else { L.push(a); this.arm(m, s, L, 1); } };
    if (t === 'rd') { const i = Math.max(0, L.findIndex(a => !WEAPONS[a.id].side)); L[i] = ARMS(v, LADDER[v][+n9][1].slice()); s.rdG = v; this.arm(m, s, L, i); } else if (t === 'gun') put(ARMS(v)); else if (t === 'att') { const a = L[s.cur]; a.att = a.att.filter(q => !clash(q, v)); a.att.push(v); this.arm(m, s, L, s.cur); } else if (id === 'ammo' && s.ninja) { s.nLethal = 6; for (const G of s.guns) { G.mag = G.g.mag; G.spare = G.g.spare; } } else if (id === 'ammo' && lab) { for (const G of s.guns) for (const g of [G, G.alt]) if (g) { g.mag = g.g.mag; g.spare = g.g.spare; } if (s.lo.tactical === 'ration') s.nTac = Math.max(s.nTac, 3); } else if (id === 'ammo') { const G = s.gun; G.mag = G.g.mag; G.spare = G.g.spare; if (G.alt) { G.alt.mag = G.alt.g.mag; G.alt.spare = G.alt.g.spare; } }
    else { const G = GOODS[id]; if (G.work) m.ev('perk', s, 'work'); else if (id === 'frag') s.nLethal = G.max; else if (id === 'flash') s.nTac = G.max; else if (id === 'armor') { s.armor = 250; m.ev('armor', s); } else if (id === 'self') s.self = 1; else if (id === 'suit') this.dress(m, s, true); else if (id === 'shield') put(ARMS('shield')); else if (id === 'heart') { s.heart = true; const h = s.maxHp; s.updateSpeed(); s.hp += s.maxHp - h; m.ev('perk', s, 'heart'); } else if (G.perk) { s.basePerks = new Set([...bornWith(s), G.perk]); s.perks = new Set(s.basePerks); s.perkGot = G.perk; this.arm(m, s, L, s.cur); s.updateSpeed(); m.ev('perk', s, G.perk); } else { s.belt[id] = Math.min(G.max, (s.belt[id] || 0) + G.n); if (!s.ready.includes(id)) s.ready.push(id); } }
    m.ev('bought', s, id); return true;
  },

  dress(m, s, on) { if (!!s.suit === !!on) return; s.suit = !!on; const h = s.hp / s.maxHp; s.updateSpeed(); s.hp = on ? s.maxHp : Math.max(1, h * s.maxHp); m.ev('suit', s, on ? 1 : 0); },

  // ---------- what hangs on your belt ----------
  can(m, s, k, at) { const no = w => { m.why = w; return false; }; if (k === 'det') return true; if (!(s.belt[k] > 0)) return false; if (k === 'strike' && !at) return 'aim'; if ((k === 'sentry' || k === 'nadegun') && !m.spotFor(s, 'sentry')) return no('No room here'); if ((k === 'delta' || k === 'guard') && m.soldiers.filter(q => q.team === 0 && !q.seat && !q.alive).length < 3) return no('Two squads are already here'); return true; },
  use(m, s, i, at) {
    const k = s.ready[i], ok = this.can(m, s, k, at); if (ok !== true) return ok; const fx = -Math.sin(s.aimYaw), fz = -Math.cos(s.aimYaw), used = () => { if (--s.belt[k] <= 0) { delete s.belt[k]; s.ready.splice(s.ready.indexOf(k), 1); } };
    if (k === 'det') { for (const o of m.items) if (o.kind === 'c4' && o.owner === s && !o.dead && !o.live) { o.t = .05 + m.rng.next() * .12; o.live = true; } s.ready.splice(i, 1); m.ev('det', s); return true; } used();
    if (k === 'claymore') { const p = m.spotFor(s, 'sentry') || s, o = this.lay(m, s, 'mine', p.x, m.world.floor(p.x, p.y + .3, p.z), p.z); o.yaw = s.yaw; } if (k === 'c4') { const o = m.mkItem(s, 'c4', s.x + fx * .3, s.eyeY - .1, s.z + fz * .3, fx * 9 * Math.cos(s.aimPitch), Math.sin(s.aimPitch) * 9 + 2, fz * 9 * Math.cos(s.aimPitch), 999); m.items.push(o); m.ev('throw', s, 'c4'); if (!s.ready.includes('det')) s.ready.splice(Math.min(i, s.ready.length), 0, 'det'); }
    if (k === 'rpg') { m.launch(s, { launch: 'rocket' }); m.noise(s, 60, 'shot'); s.rp += .05; } if (k === 'sentry' || k === 'nadegun') { const p = m.spotFor(s, 'sentry'); m.things.push(new Thing(m, s, k, p.x, p.y, p.z, s.yaw, { keep: true })); } if (k === 'missile') { const o = new Thing(m, s, 'missile', s.x * .5, 95, s.z * .5, s.yaw, { pitch: -1.4, v: 25 }); m.things.push(o); m.ride(s, o); } if (k === 'strike') { const yaw = m.rng.next() * 6.28; m.strikes.push({ kind: 'strike', team: s.team, owner: s, x: at.x, z: at.z, yaw, t: 0, n: 0 }); m.ev('jet', at.x, at.z, yaw, 'strike'); }
    if (k === 'delta' || k === 'guard') { const n = m.nav, c = n.tacAt(s.x, s.y, s.z), L = [c, ...n.adj[c]].filter(t => dist2(n.tx[t], n.tz[t], s.x, s.z) > .8); let j = 0; for (const q of m.soldiers) if (q.team === 0 && !q.seat && !q.alive && j < 3) { const t = L[j % Math.max(1, L.length)] ?? c; q.boss = s; q.ally = true; this.raise(m, q, k, { x: n.tx[t] + j * .1, y: n.ty_[t], z: n.tz[t] }, s.yaw); q.spawnT = m.time; j++; } }
    m.ev('called', s, k); if (k === 'missile' || k === 'strike') m.say(s.team, 'our_' + k); return true;
  },

  // ---------- how they think ----------
  objectives() { return []; },
  shade, enter(m, s) { s.hero = s.def.hero || null; s.ninja = s.hero === 'blade'; s.cqc = s.hero ? true : m.o.fight ? m.o.fight === 'cqc' : !!s.def.cqc; if (s.cqc) m.close = true; },
  charges(s) { return !!KIND[s.kind]?.charge; }, pain(a, kind, m) { if (a.foe && isVillain(a)) return (a.kind === 'alucard' ? kind === 'gun' || kind === 'knife' ? .38 : .66 : a.kind === 'volt' ? .36 : .6) * (CREW.indexOf(crew(m)) < 1 ? .65 : CREW.indexOf(crew(m)) < 2 ? .8 : 1); /* they have to last against all of you, so they must not take you apart meanwhile */ return kind === 'gun' || kind === 'knife' ? KIND[a.kind].hit : kind === 'c4' ? .45 : kind === 'frag' ? .6 : 1; },
  // a bot is asking where to go. true: it has been told
  goal(m, b) { const s = b.s; return s.seat ? shop(m, b) || stay(m, b, anchor(m, s), 9) : stay(m, b, s.boss?.alive ? s.boss : anchor(m, s), 7); },
  belts(m, b) { return belt(m, b); },
};
const fresh = () => ({ kills: 0, heads: 0, hurt: 0, streak: 0, shots: 0, hits: 0 });

// one store near each flag: a quiet corner with a wall behind it
export function placeStores(m) {
  const n = m.nav, w = m.world, out = [], used = []; ['guns', 'gear', 'air'].forEach((k, i) => { const f = m.map.flags[[1, 0, 2][i]]; let b = null, bv = 1e9;
    for (let t = 0; t < n.m; t++) { const x = n.tx[t], y = n.ty_[t], z = n.tz[t], d = dist2(x, z, f.x, f.z); if (d > 22 || y > 1.5 || n.adj[t].length < 3 || !survival.reach(m, t)) continue; let wd = 9, wa = 0; for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, h = w.ray(x, y + .6, z, -Math.sin(a), 0, -Math.cos(a), 2.6, BULLET), h2 = w.ray(x, y + 1.2, z, -Math.sin(a), 0, -Math.cos(a), 2.6, BULLET); if (h && h2 && q % 2 === 0 && h.t < wd) { wd = h.t; wa = a; } } if (wd > 2.5) continue; const q = wd - .5, px = x - Math.sin(wa) * q, pz = z - Math.cos(wa) * q; if (!w.free(px, y + .05, pz, .42, 1.2) || Math.abs(w.floor(px, y + .4, pz, .2) - y) > .12) continue; const v = n.expo[t] * 14 + d * .35 + used.reduce((a, u) => a + (dist2(u.x, u.z, px, pz) < 14 ? 40 : 0), 0); if (v < bv) { bv = v; b = { k, x: px, y: w.floor(px, y + .4, pz, .2), z: pz, yaw: wa + Math.PI, tac: t }; } }
    b ||= { k, x: f.x, y: w.floor(f.x, (f.y || 0) + .5, f.z), z: f.z, yaw: 0, tac: n.tacAt(f.x, f.y || 0, f.z) }; used.push(b); out.push(b); }); return out;
}
const anchor = (m, s) => { const L = m.soldiers.filter(q => q.seat && up(q)); return L.find(q => q.human) || L.find(q => q !== s && !q.bot?.goal?.shop) || L[0] || s; };
// a helicopter overhead and hardly anybody on the ground: go where the sky is open and bring it down
function skyward(m, b) {
  const s = b.s, N = m.nav, now = m.time, h = m.helos.find(o => o.keep && o.hp > 0); if (!h || m.queue.length || survival.foesLeft(m) - m.helos.length > 2 || b.wr?.o === h) return false; let bt = -1, bv = 1e9; const sees = (x, y, z) => { let n = 0; for (let a = 0; a < 6.2; a += .785) if (m.world.clear(x, y + 1.6, z, Math.cos(a) * 24, h.y, Math.sin(a) * 17, 2)) n++; return n; };
  for (let i = 0; i < 40; i++) { const t = b.r.next() * N.m | 0, x = N.tx[t], y = N.ty_[t], z = N.tz[t], open = m.world.ceiling(x, y + 1.9, z) > 50 ? sees(x, y, z) : 0, d = dist2(x, z, s.x, s.z) - open * 9 + b.r.next() * 6; if (open > 2 && d < bv) { bv = d; bt = t; } }
  if (bt < 0 || !b.go(N.t[bt], .4)) return false; b.goal = { kind: 'post', until: now + b.r.range(12, 18), post: true, open: true, st: 0 }; return true;
}
// your side: hold ground near the others, and go looking when only a few are left
function stay(m, b, who, R) {
  const s = b.s, now = m.time; if (m.phase === 'fight' && m.helos.length && skyward(m, b)) return true; if (m.phase === 'fight' && !m.queue.length && survival.foesLeft(m) <= 3 && s.seat && b.r.chance(.6)) return false; const x = who === s ? s.x : who.x, y = who === s ? s.y : who.y, z = who === s ? s.z : who.z; let t = b.nearSpot(x, y, z, R); if (t < 0) t = b.nearSpot(x, y, z, R * 2); if (t < 0 || !b.go(m.nav.t[t], .5)) return false; b.goal = { kind: 'post', until: now + b.r.range(5, 11), post: true, open: true, st: b.r.chance(.5) ? 1 : 0, gone: () => who !== s && who.alive && dist2(who.x, who.z, s.x, s.z) > R * 2.2 }; return true;
}

// ---------- a squadmate with money ----------
// what this one would like next, best first
export function wants(m, s) {
  if (labs(s)) { // the workshop: the best that is ready, then whatever keeps everybody standing
    const l = level(s), at9 = s.at, T = s.bot?.T || {}, B = k => s.belt[k] || 0, L = [], put = (id, v) => { const k = storeOf(id); if (!survival.open(m, k)) return; s.at = k; if (!survival.wrong(m, s, id)) L.push({ id, v, p: 0, k }); }, cur = s.lo.arms.find(a => LADDER[a.id]);
    let g = s.rdG; if (!g || l > (s.rdL || 0)) { const O = Object.keys(LADDER).filter(q => rank9(q, l) >= 0), love = WEAPONS[s.def.loadout?.primary]?.cls, C = O.filter(q => WEAPONS[q].cls === love); g = C.length && m.rng.chance(.5) ? C[m.rng.int(0, C.length - 1)] : ['m60', 'fal', 'm16', 'rk47'].find(q => O.includes(q)) || 'm16'; s.rdL = l; s.rdW = g; } g = s.rdW || g; const i = rank9(g, l); if (i >= 0 && !(cur?.id === g && cur.att.join() === LADDER[g][i][1].join())) put(`rd:${g}:${i}`, 9); if (s.guns.some(G => G.spare < G.g.spare * .5)) put('ammo', 10);
    if (!s.self) put('self', 8.5); if (s.armor < 90) put('armor', s.armor < 1 ? 8 : 6); if (!s.heart) put('heart', 7); if (!s.perkGot) for (const p of ['steady', 'quickdraw', 'stalk']) put(p, 5); for (const [k, v] of [['delta', 5.5], ['sentry', 5 + (T.camp || 0) * 2], ['missile', 4.5], ['guard', 4.4], ['strike', 4.2], ['claymore', 3.5], ['rpg', 3.2]]) if (!B(k)) put(k, v); s.at = at9; return L.sort((a, b) => b.v - a.v);
  }
  const L = [], D = s.def.loadout || {}, bar = m.o.bar || (() => true), have = s.lo.arms, pri = have.findIndex(a => !WEAPONS[a.id].side && a.id !== 'shield'), love = WEAPONS[D.primary] && !WEAPONS[D.primary].hidden && bar('gun:' + D.primary) ? D.primary : null, slow = love && ['Sniper', 'Shotgun'].includes(WEAPONS[love].cls), add = (id, v) => { if (bar(id, have[pri]?.id) && survival.open(m, storeOf(id))) L.push({ id, v, p: priceOf(id), k: storeOf(id) }); }, T = s.bot?.T || {};
  if (pri < 0) { if (love) add('gun:' + love, slow || priceOf('gun:' + love) > 3000 ? 6 : 10); for (const g of ['vector', 'fp6', 'bizon']) add('gun:' + g, 9); } else { const a = have[pri], G = s.guns[pri]; if (love && a.id !== love) add('gun:' + love, slow ? 3 : 6); if (G && G.spare < G.g.spare * .4) add('ammo', G.spare < G.g.mag ? 12 : 8); for (const t of D.primary === a.id ? D.att || [] : ['reddot', 'grip']) if (fits(t, a.id) && !a.att.includes(t)) add('att:' + t, 4); }
  if (!s.self) add('self', pri < 0 ? 5 : 8.5); if (s.armor < 90) add('armor', pri < 0 ? 4 : s.armor < 1 ? 8 : 6); const B = k => s.belt[k] || 0; if (!s.suit && m.wave > 5) add('suit', 5.8); if (s.hero && !s.heart) add('heart', 6.2); if (!B('sentry')) add('sentry', 5 + (T.camp || 0) * 2); if (!B('claymore')) add('claymore', 3.5 + (T.camp || 0) * 2); if (!B('delta')) add('delta', 5.5); if (!B('missile')) add('missile', 4.5); if (!B('strike')) add('strike', 4.2); if (!B('guard')) add('guard', 4.4); if (!B('rpg') && m.wave > 4) add('rpg', 5.2); if (!B('nadegun') && (T.camp || 0) > .4) add('nadegun', 4.6); if (s.nLethal < 1) add('frag', 4); if (s.nTac < 1) add('flash', 2.5); if (!B('c4') && (T.nade || 0) > .5) add('c4', 3);
  if (!s.perkGot) for (const p of ['hands', 'steady', 'quickdraw', 'stalk', 'endurance']) add(p, D.perks?.includes(p) ? 4.8 : 3.4); return L.filter(w => { const at = s.at; s.at = w.k; const cash = s.cash; s.cash = 1e9; const bad = survival.wrong(m, s, w.id); s.at = at; s.cash = cash; return !bad; }).sort((a, b) => b.v - a.v);
}
function shop(m, b) {
  const s = b.s, now = m.time; if (m.phase !== 'rest' || b.done) return false; if (now < (b.shopT || 0)) return false; const left = m.phaseT - now, W = wants(m, s), top = W[0], can = W.filter(w => w.p <= s.cash);
  // worth waiting for the better thing, when one more wave pays for it
  let w = can[0]; if (w && top && top !== w && top.v - w.v > 2.4 && top.p - s.cash < 1500 && w.id !== 'ammo') w = null; if (!w || left < 5) { b.done = true; return false; } const S = m.stores.find(q => q.k === w.k);
  if (s.at === w.k) { if (w.id === 'ammo' || w.id.startsWith('att:')) { const i = s.lo.arms.findIndex(a => !WEAPONS[a.id].side && a.id !== 'shield'); if (i >= 0 && i !== s.cur) { s.cur = i; s.raiseT = s.g.swap; } } else if (w.id.startsWith('gun:') && s.lo.arms.length > 1) { const i = s.lo.arms.findIndex(a => WEAPONS[a.id].side || a.id !== s.def.loadout?.primary); if (i >= 0) s.cur = i; } if (!survival.buy(m, s, w.id)) b.nope = (b.nope || 0) + 1; else b.nope = 0; if (b.nope > 4) { b.done = true; b.nope = 0; return false; } b.shopT = now + b.r.range(.7, 1.6); b.goal = { kind: 'hold', shop: true, until: b.shopT, st: 0 }; b.path = null; return true; }
  if (!b.go(m.nav.nodeAt(S.x + -Math.sin(S.yaw) * 1.1, S.y, S.z + -Math.cos(S.yaw) * 1.1), .1)) { b.done = true; return false; } b.goal = { kind: 'chase', shop: true, until: now + 14, gone: () => s.at === w.k }; return true;
}
// when to reach for the belt. Called all the time, also in the middle of a fight
function belt(m, b) {
  const s = b.s, now = m.time; if (!s.ready.length || now < (b.beltT || 0) || !up(s) || s.ride || b.nade || s.planting) return; b.beltT = now + (b.goal?.nest ? .1 : .3); const has = k => s.ready.indexOf(k), c = b.tgt && b.con.get(b.tgt), foes = m.soldiers.filter(q => q.foe && q.alive), near = foes.filter(q => dist2(q.x, q.z, s.x, s.z) < 16).length, big = foes.some(q => q.big), fight = m.phase === 'fight', go = k => { if (m.useStreak(s, has(k)) === true) { b.beltT = now + b.r.range(1.5, 4); return true; } };
  if (has('rpg') >= 0 && c && c.vis && c.e.big && b.want < .06 && dist2(c.x, c.z, s.x, s.z) > 8 && go('rpg')) return; if (has('rpg') >= 0 && b.wr && m.helos.includes(b.wr.o) && b.wrE < .05 && go('rpg')) return;
  if (has('det') >= 0 && m.items.some(o => o.kind === 'c4' && o.owner === s && o.stuck && dist2(o.x, o.z, s.x, s.z) > 5 && foes.some(q => dist2(q.x, q.z, o.x, o.z) < 3.2)) && go('det')) return; const calm = !(c && c.vis) && now - s.hurtT > 2; if (!calm) return;
  if (fight && (big || foes.length > 7 || m.tags.length) && (has('delta') >= 0 && go('delta') || has('guard') >= 0 && go('guard'))) return; if (has('sentry') >= 0 && (!fight || near < 4) && m.wave > 2 && !b.goal?.shop && b.nest() && go('sentry')) return; if (has('nadegun') >= 0 && !b.goal?.shop && !b.goal?.save && b.nest() && go('nadegun')) return; if (has('claymore') >= 0 && !b.path && b.r.chance(.25) && m.items.filter(o => o.owner === s && o.kind === 'mine').length < 5 && !m.items.some(o => o.kind === 'mine' && o.team === 0 && dist2(o.x, o.z, s.x, s.z) < 2.5) && go('claymore')) return; if (has('c4') >= 0 && has('det') < 0 && !b.path && fight && near && b.r.chance(.3) && go('c4')) return;
  if (fight && has('missile') >= 0 && !b.path && near < 3 && (big || foes.length > 4) && go('missile')) return; if (fight && has('strike') >= 0 && (big || foes.length > 5)) { let bq = null, bv = 1; for (const q of foes) { if (m.world.ceiling(q.x, q.y + 1.9, q.z) < 50 || dist2(q.x, q.z, s.x, s.z) < 11) continue; const v = foes.filter(o => dist2(o.x, o.z, q.x, q.z) < 9).length + (q.big ? 3 : 0); if (v > bv) { bv = v; bq = q; } } if (bq && m.useStreak(s, has('strike'), { x: bq.x, z: bq.z }) === true) b.beltT = now + 5; }
}
