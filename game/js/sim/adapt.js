// A squad that keeps losing to the same trick stops walking into it. They compare notes on who is killing them, from where and with what, and
// a few of them change class when they come back. They only know what a person would: the place each killer was standing when somebody died to him.
import { TEMPERS, WEAPONS, PERKS, randomLoadout, fixLoadout } from './data.js'; import { dist2, clamp } from './util.js';
const LONG = ['Sniper', 'Marksman'];
// who comes back as what. Each answer needs only a few people, the rest keep playing their game
const ANSWER = {
  camp: [{ t: 'marksman', cls: LONG, tac: 'smoke' }, { t: 'flanker', cls: ['SMG', 'Assault'], let: 'frag', tac: 'flash', perk: 'soft' }, { t: 'slayer', cls: ['Assault'], let: 'frag', tac: 'stun' }],
  long: [{ t: 'marksman', cls: LONG, perk: 'nerve' }, { t: 'flanker', cls: ['SMG', 'Assault'], let: 'frag', tac: 'smoke', perk: 'soft' }, { t: 'flanker', cls: ['SMG'], tac: 'smoke' }],
  rush: [{ t: 'anchor', cls: ['Shotgun', 'LMG'], let: 'mine', perk: 'ear' }, { t: 'anchor', cls: ['Assault', 'LMG'], tac: 'stun' }],
  good: [{ t: 'marksman', cls: LONG }, { t: 'flanker', cls: ['SMG', 'Assault'], tac: 'flash' }],
};
export class Adapt {
  constructor(m, team) { this.m = m; this.team = team; this.log = []; this.plan = null; this.swaps = 0; this.trust = (m.map.lanes || []).map(() => 1); this.burn = this.trust.map(() => -999); this.runs = 0; }
  // a squad with people in it keeps the classes its people gave it
  get own() { return !this.m.soldiers.some(s => s.team === this.team && (s.human || s.net)); }
  onKill(v, a, kind, o) {
    const m = this.m, now = m.time; if (!a || a === v || a.team === v.team || m.mode.coop || m.mode.bonus || m.big) return; const keep = m.mode.rounds ? 260 : 110; this.log.push({ a, v, t: now, x: a.x, y: a.y, z: a.z, d: kind === 'gun' ? o?.dist ?? dist2(a.x, a.z, v.x, v.z) : null, cls: o?.g?.cls, gun: kind === 'gun' }); while (this.log.length && now - this.log[0].t > keep) this.log.shift();
    this.lanes(v, a); this.read(a); this.change(v);
  }
  // the way round: it is worth more to those it works for, and less to those who die on it. Whoever got shot in the back from there remembers
  lanes(v, a) {
    const L = this.m.map.lanes, now = this.m.time; if (!L?.length) return; const g = v.bot?.goal; if (g?.kind === 'sneak') this.trust[g.lane] = Math.max(.08, this.trust[g.lane] * .6); const q = a.bot?.ran, A = this.m.adapt[a.team];
    L.forEach((p, i) => { if (q?.i === i && now - q.t < 16 || (a.human || a.net) && off(p, a.x, a.z) < 3) { this.burn[i] = now; if (q?.i === i) A.trust[i] = Math.min(1.7, A.trust[i] * 1.3); } });
  }
  // what is this one doing to us?
  read(a) {
    const m = this.m, now = m.time, L = this.log.filter(e => e.a === a && e.gun), need = m.mode.rounds ? 2 : 3; if (L.length < need) return; const w = L.slice(-4), last = w[w.length - 1], D = w.map(e => e.d).sort((p, q) => p - q)[w.length >> 1]; let far = 0; for (const p of w) for (const q of w) far = Math.max(far, dist2(p.x, p.z, q.x, q.z));
    const how = w.length >= need && far < 12 && last.t - w[0].t > (m.mode.rounds ? 5 : 8) ? 'camp' : D > 25 || LONG.includes(last.cls) && D > 16 ? 'long' : D < 8.5 && w.length > 2 ? 'rush' : L.length > need + 1 ? 'good' : null; if (!how) return;
    const P = this.plan, score = L.length + (how === 'camp' ? 2 : 0); if (P && P.who !== a && now - P.t < 45 && P.score >= score) return; if (!P || P.who !== a || P.how !== how) { this.plan = { who: a, how, n: 0 }; } Object.assign(this.plan, { t: now, x: last.x, y: last.y, z: last.z, score, tac: m.nav.tacAt(last.x, last.y, last.z) });
  }
  live() { const P = this.plan, now = this.m.time; return P && now - P.t < (this.m.mode.rounds ? 200 : 80) ? P : null; }
  change(v) {
    const b = v.bot, m = this.m; if (!b || v.locked || !this.own) return; const P = this.live(), s = b.k.sense; b.T0 ||= b.base;
    if (!P) { if (b.role) { b.role = null; b.T = b.T0; v.nextLo = v.def.loadout; } return; } if (b.role && b.role.plan === P) return; const A = ANSWER[P.how], on = m.soldiers.filter(q => q.team === this.team && q.bot?.role?.plan === P).length;
    if (on >= A.length || !m.rng.chance(clamp(s * 1.15 - .1 + Math.max(0, P.who.life - 4) * .06, .05, .97))) { if (b.role) { b.role = null; b.T = b.T0; v.nextLo = v.def.loadout; } return; } const taken = m.soldiers.filter(q => q.team === this.team && q.bot?.role?.plan === P).map(q => q.bot.role.i), i = A.findIndex((_, k) => !taken.includes(k)), R = A[i];
    b.role = { plan: P, i, long: R.t === 'marksman' }; this.swaps++; const T = TEMPERS[R.t]; b.T = b.wary ? { ...T, aggr: T.aggr * .55, camp: Math.min(.9, T.camp * .75 + .3), team: Math.min(1, T.team + .25), nade: T.nade * 1.3 } : T; v.nextLo = this.kit(R, v);
  }
  kit(R, v) {
    const r = this.m.rng; let lo = null; for (let k = 0; k < 24; k++) { lo = randomLoadout(r, R.t); if (R.cls.includes(WEAPONS[lo.primary].cls) && lo.primary !== 'musket') break; } if (WEAPONS[lo.primary].cls === 'Melee' || !R.cls.includes(WEAPONS[lo.primary].cls)) lo.primary = R.cls.includes('Shotgun') ? 'bulldog' : R.cls.includes('SMG') ? 'mtar' : 'ak12';
    if (R.let) lo.lethal = R.let; if (R.tac) lo.tactical = R.tac; if (R.perk && !lo.perks.includes(R.perk)) { const t = PERKS[R.perk].tier; lo.perks = [R.perk, ...lo.perks.filter(p => PERKS[p].tier !== t)]; } lo.gcamo = v.def.loadout.gcamo; lo.streaks = v.def.loadout.streaks; lo.pack = v.def.loadout.pack; return fixLoadout(lo);
  }
  // back in the match: everybody remembers where he was
  spawned(s) { const P = this.live(), m = this.m; if (!s.bot || !P || !P.who.alive || P.how === 'rush' || !m.rng.chance(.3 + s.bot.k.sense * .6)) return; if (m.time - P.t < 25) m.intel[this.team].heard(P.x, P.y, P.z, .55); }
}
const off = (p, x, z) => { let b = 99; for (let i = 1; i < p.length; i++) { const u = p[i - 1], w = p[i], X = w.x - u.x, Z = w.z - u.z, t = clamp(((x - u.x) * X + (z - u.z) * Z) / (X * X + Z * Z), 0, 1); b = Math.min(b, dist2(x, z, u.x + X * t, u.z + Z * t)); } return b; };
// stay on the way round: everywhere else costs more
const sly = (b, p) => { const n = b.nav, it = b.m.intel[b.s.team], D = new Float32Array(n.m); for (let t = 0; t < n.m; t++) D[t] = off(p, n.tx[t], n.tz[t]) < 2.5 ? Math.min(2, it.danger[t]) * .5 : 1.6 + Math.min(4, it.danger[t]); return D; };
// A bot deciding what to do next: run the long way round and come out behind them. Flankers live for it, hotheads like it, and everybody stops once it gets them killed
export function sneak(b, was) {
  const m = b.m, s = b.s, L = m.map.lanes, A = m.adapt?.[s.team], now = m.time, r = b.r, T = b.T, n = b.nav; if (!L?.length || !A || m.mode.coop || m.mode.bonus || m.big || s.red > 0 || s.down) return false; const it = m.intel[s.team];
  if (was?.kind === 'sneak' && dist2(s.x, s.z, was.end.x, was.end.z) < 6) { // through. Now for their backs
    b.ran = { i: was.lane, t: now }; b.laneT = now + 25; A.trust[was.lane] = Math.min(1.7, A.trust[was.lane] * 1.1); let at = -1, bv = -1e9; for (let k = 0; k < 40; k++) { const t = r.int(0, n.m - 1), d = dist2(n.tx[t], n.tz[t], s.x, s.z); if (d < 7 || d > 26) continue; let v = 0; for (const j of n.visList[t]) v += it.occ[j]; v = v * 1.4 - n.expo[t] * .5 - d / 60 + r.next() * .25; if (v > bv) { bv = v; at = t; } }
    if (at >= 0 && b.go(n.t[at], 1.2)) { b.goal = { kind: 'flank', until: now + 16 }; return true; } return false;
  }
  if (was?.kind === 'sneak' && now < was.stop && s.alive && !b.exposed()) { const p = L[was.lane], e = n.nodeAt(was.end.x, s.y, was.end.z), a = n.nodeFrom(s.x, s.y, s.z), q = a >= 0 && e >= 0 && n.path(a, e, sly(b, p), b.seed, .2); if (q && b.go(e, 1)) { b.walk(q); b.goal = { ...was, until: now + 25 }; return true; } }
  const od = m.orders?.[s.team]; if (now < (b.laneT || 0) || od && now < od.until || b.urgent() || b.last()) return false; b.laneT = now + r.range(9, 16); let cx = 0, cz = 0, w = 0; for (let t = 0; t < n.m; t++) { const o = it.occ[t]; cx += n.tx[t] * o; cz += n.tz[t] * o; w += o; } if (w < .01) return false; cx /= w; cz /= w;
  for (let i = 0; i < L.length; i++) {
    const p = L[i], e0 = p[0], e1 = p[p.length - 1], back = dist2(s.x, s.z, e1.x, e1.z) < dist2(s.x, s.z, e0.x, e0.z), S = back ? e1 : e0, E = back ? e0 : e1, mates = m.soldiers.filter(q => q !== s && q.alive && q.team === s.team && q.bot?.goal);
    if (now - A.burn[i] < (m.mode.rounds ? 200 : 60) && (T.camp > .35 || T.flank > .7) && !mates.some(q => q.bot.goal.watch === i) && r.chance(.25)) { // they have been coming that way: somebody keeps an eye on it
      const W = p[back ? p.length - 2 : 1], tac = n.tacAt(W.x, s.y, W.z); let at = -1, bv = -1e9; for (const t of n.visList[tac]) { const d = dist2(n.tx[t], n.tz[t], W.x, W.z); if (d < 7 || d > 38) continue; const v = -n.expo[t] * 1.5 - dist2(n.tx[t], n.tz[t], s.x, s.z) / 18 + r.next() * .4; if (v > bv) { bv = v; at = t; } }
      if (at >= 0 && dist2(n.tx[at], n.tz[at], s.x, s.z) < 30 && b.go(n.t[at], 1)) { b.goal = { kind: 'post', until: now + r.range(12, 22), post: true, look: { x: W.x, y: n.ty_[tac], z: W.z }, watch: i, st: r.chance(.5) ? 1 : 0 }; b.laneT = now + 30; return true; }
    }
    const want = (T.flank > .7 ? .5 : T.aggr > .75 ? .3 : .06) * A.trust[i]; if (dist2(s.x, s.z, S.x, S.z) > 30 || dist2(cx, cz, E.x, E.z) > dist2(cx, cz, S.x, S.z) - 8 || mates.filter(q => q.bot.goal.lane === i).length > 1 || !r.chance(want)) continue;
    const a = n.nodeFrom(s.x, s.y, s.z), e = n.nodeAt(E.x, s.y, E.z); if (a < 0 || e < 0) continue; const M = p[p.length >> 1], q = n.path(a, e, sly(b, p), b.seed, .2); if (!q || !q.some(k => dist2(n.x[k], n.z[k], M.x, M.z) < 1.6)) continue;
    if (!b.go(e, 1)) continue; b.walk(q); A.runs++; b.goal = { kind: 'sneak', lane: i, end: E, until: now + 30, stop: now + 45 }; return true;
  }
  return false;
}
// A bot deciding what to do next: go and dig him out
export function hunt(b) {
  const m = b.m, s = b.s, A = m.adapt?.[s.team], P = A?.live(), now = m.time, r = b.r; if (!P || P.how === 'rush' || !P.who.alive || now - P.t > 50 || now < (b.huntT || 0) || !(b.role || b.T.aggr > .5 && b.k.sense > .4 && r.chance(P.who.life > 5 ? .5 : .25))) return false; b.huntT = now + r.range(5, 12) * (P.who.life > 5 ? .6 : 1); const n = b.nav, d = dist2(s.x, s.z, P.x, P.z), it = m.intel[s.team];
  if (d > 9 && d < 30 && now > b.nadeT && r.chance(.75) && b.planNade(P.x, P.y, P.z)) return true;
  if (b.role?.long || !b.role && s.g.cls === 'Sniper') { // somewhere with a view of it, a long way off, and not in the open
    let at = -1, bv = -1e9; for (const t of n.visList[P.tac]) { const e = dist2(n.tx[t], n.tz[t], P.x, P.z); if (e < 16) continue; const v = Math.min(e, 45) * .03 - n.expo[t] * 1.6 - dist2(n.tx[t], n.tz[t], s.x, s.z) / 40 + r.next() * .5; if (v > bv) { bv = v; at = t; } } if (at < 0 || !b.go(n.t[at], 1.6)) return false; b.goal = { kind: 'post', until: now + r.range(16, 26), post: true, open: true, look: P, st: r.chance(.6) ? 1 : 0 }; return true;
  }
  if (!b.go(n.nodeAt(P.x, P.y, P.z), 3.4)) return false; b.goal = { kind: 'flank', until: now + 16 }; return true;
}
