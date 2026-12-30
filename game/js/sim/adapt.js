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
  constructor(m, team) { this.m = m; this.team = team; this.log = []; this.plan = null; this.swaps = 0; }
  // a squad with people in it keeps the classes its people gave it
  get own() { return !this.m.soldiers.some(s => s.team === this.team && (s.human || s.net)); }
  onKill(v, a, kind, o) {
    const m = this.m, now = m.time; if (!a || a === v || a.team === v.team || m.mode.coop || m.mode.bonus || m.big) return; const keep = m.mode.rounds ? 260 : 110; this.log.push({ a, v, t: now, x: a.x, y: a.y, z: a.z, d: kind === 'gun' ? o?.dist ?? dist2(a.x, a.z, v.x, v.z) : null, cls: o?.g?.cls, gun: kind === 'gun' }); while (this.log.length && now - this.log[0].t > keep) this.log.shift();
    this.read(a); this.change(v);
  }
  // what is this one doing to us?
  read(a) {
    const m = this.m, now = m.time, L = this.log.filter(e => e.a === a && e.gun), need = m.mode.rounds ? 2 : 3; if (L.length < need) return; const w = L.slice(-4), last = w[w.length - 1], D = w.map(e => e.d).sort((p, q) => p - q)[w.length >> 1]; let far = 0; for (const p of w) for (const q of w) far = Math.max(far, dist2(p.x, p.z, q.x, q.z));
    const how = w.length >= need && far < 12 && last.t - w[0].t > (m.mode.rounds ? 5 : 8) ? 'camp' : D > 25 || LONG.includes(last.cls) && D > 16 ? 'long' : D < 8.5 && w.length > 2 ? 'rush' : L.length > need + 1 ? 'good' : null; if (!how) return;
    const P = this.plan, score = L.length + (how === 'camp' ? 2 : 0); if (P && P.who !== a && now - P.t < 45 && P.score >= score) return; if (!P || P.who !== a || P.how !== how) { this.plan = { who: a, how, n: 0 }; } Object.assign(this.plan, { t: now, x: last.x, y: last.y, z: last.z, score, tac: m.nav.tacAt(last.x, last.y, last.z) });
  }
  live() { const P = this.plan, now = this.m.time; return P && now - P.t < (this.m.mode.rounds ? 200 : 80) ? P : null; }
  change(v) {
    const b = v.bot, m = this.m; if (!b || v.locked || !this.own) return; const P = this.live(), s = b.k.sense; b.T0 ||= b.T;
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
// A bot deciding what to do next: go and dig him out
export function hunt(b) {
  const m = b.m, s = b.s, A = m.adapt?.[s.team], P = A?.live(), now = m.time, r = b.r; if (!P || P.how === 'rush' || !P.who.alive || now - P.t > 50 || now < (b.huntT || 0) || !(b.role || b.T.aggr > .5 && b.k.sense > .4 && r.chance(P.who.life > 5 ? .5 : .25))) return false; b.huntT = now + r.range(5, 12) * (P.who.life > 5 ? .6 : 1); const n = b.nav, d = dist2(s.x, s.z, P.x, P.z), it = m.intel[s.team];
  if (d > 9 && d < 30 && now > b.nadeT && r.chance(.75) && b.planNade(P.x, P.y, P.z)) return true;
  if (b.role?.long || !b.role && s.g.cls === 'Sniper') { // somewhere with a view of it, a long way off, and not in the open
    let at = -1, bv = -1e9; for (const t of n.visList[P.tac]) { const e = dist2(n.tx[t], n.tz[t], P.x, P.z); if (e < 16) continue; const v = Math.min(e, 45) * .03 - n.expo[t] * 1.6 - dist2(n.tx[t], n.tz[t], s.x, s.z) / 40 + r.next() * .5; if (v > bv) { bv = v; at = t; } } if (at < 0 || !b.go(n.t[at], 1.6)) return false; b.goal = { kind: 'post', until: now + r.range(16, 26), post: true, open: true, look: P, st: r.chance(.6) ? 1 : 0 }; return true;
  }
  if (!b.go(n.nodeAt(P.x, P.y, P.z), 3.4)) return false; b.goal = { kind: 'flank', until: now + 16 }; return true;
}
