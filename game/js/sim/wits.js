// What a squad makes of the bomb, and what the other squad makes of that. Every plan in here has an answer in here too:
//   it lies on the ground      they will come for it: two people look at it from different sides   |  they will be waiting: clear the spots that see it, or smoke it, and only then run
//   it is ticking              wait for them where the angles cross                                |  nobody runs in alone: gather, go together, smoke if there is some
//   show up at the wrong site  noise and two people over there, the bomb goes somewhere else       |  somebody always stays, and nobody leaves for noise alone unless he is new at this
// A person can do all of this to them, and gets all of it done to him.
import { dist2, clamp } from './util.js';
const R = { see: 27, near: 8, gather: 15, fake: .2 };
const list = m => m.sites?.length ? m.sites : [];
export const clever = m => !m.big && !m.mode.coop && m.mode.rounds && !!m.bomb && m.mode.id !== 'boogey';
const fresh = (m, t) => ({ t, round: m.round, drop: null, know: false, since: 0, went: 0, smoked: -99, go: false, heat: [0, 0], fake: null, watch: 0 });
const of = (m, t) => { const W = m.wit9 ||= [null, null]; if (!W[t] || W[t].round !== m.round) W[t] = fresh(m, t); return W[t]; };
const men = (m, t) => m.soldiers.filter(s => s.team === t && s.alive && !s.down && !s.gone);
// twice a second, for both sides
export function witTick(m, dt) {
  if (!clever(m) || m.rs !== 'live' || m.o.dumb === true) return; m.witT = (m.witT || 0) - dt; if (m.witT > 0) return; m.witT = .5; const b = m.bomb, now = m.time, S = list(m);
  for (const t of [0, 1]) {
    const W = of(m, t); if (m.o.dumb?.[t]) continue; const L = men(m, t), it = m.intel[t], wake = ok => { for (const s of L) { const B = s.bot, g = B?.goal; if (!B || g?.save || B.tgt || g?.obj && ['plant', 'defuse', 'revive', 'tag'].includes(g.obj.kind) || !ok(s, g)) continue; if (g) g.until = Math.min(g.until ?? now, now + m.rng.range(.1, .6)); B.decT = Math.min(B.decT, .3); } };
    if (b.state === 'dropped') { if (W.drop !== b.dropT) { W.drop = b.dropT; W.since = now; W.know = t === b.team || !!b.lostTo && b.lostTo.team === t; W.went = 0; if (W.know) wake(s => dist2(s.x, s.z, b.x, b.z) < 34); } if (!W.know && L.some(s => dist2(s.x, s.z, b.x, b.z) < 40 && m.world.clear(s.x, s.eyeY, s.z, b.x, b.y + .4, b.z))) { W.know = true; wake(s => dist2(s.x, s.z, b.x, b.z) < 34); } }
    if (b.state === 'armed') { if (W.armed !== b) { W.armed = b; W.go = false; W.since = now; wake(s => t !== b.team || dist2(s.x, s.z, b.x, b.z) > 26); } if (t !== b.team && !W.go) { const n = L.filter(s => dist2(s.x, s.z, b.x, b.z) < R.gather + 11).length, far = Math.min(...L.map(s => dist2(s.x, s.z, b.x, b.z)), 60), foe = men(m, 1 - t).length; if (!foe || n >= Math.min(L.length, 3) || b.t < 6 + 5.5 + far / 5 || now - W.since > 11 && n >= 2) { W.go = true; W.since = now; wake((s, g) => g?.wit === 'stage'); } } }
    if (S.length === 2) { W.heat = S.map(o => { let h = 0; for (const [e, k] of it.known) if (e.alive && now - k.t < 6 && dist2(k.x, k.z, o.x, o.z) < 20) h += b.state === 'carried' && b.by === e && k.t > now - 3 ? 2.5 : 1; return h; }); }
    /* the side with the bomb makes up its mind early in the round */
    if (b.state === 'carried' && t === m.attack && m.mode.id !== 'cyber' && !(m.o.part9 && !m.o.part9.includes('show')) && W.fake === null && S.length === 2) { const B = L.filter(s => s.bot && s !== b.by); W.fake = B.length >= 4 && m.rng.chance(R.fake) ? { i: m.siteBias < .5 ? 1 : 0, who: B.sort((p, q) => q.bot.T.aggr + q.bot.k.sense * .5 - p.bot.T.aggr - p.bot.k.sense * .5).slice(0, 2), end: now + m.rng.range(18, 26), loud: false } : 0; } if (W.fake && (b.state !== 'carried' || now > W.fake.end || W.fake.who.every(s => !s.alive))) { const F = W.fake; W.fake = 0; wake(s => F.who.includes(s)); }
  }
}
// the one who carries it lets the noise do its work first
export const patience = (m, s) => { const F = clever(m) && !m.o.dumb?.[s.team] && m.wit9?.[s.team]?.fake; return !!F && m.time < F.end && !(F.loud && m.time > F.loud + 7); };
// a place that looks at it. Not where somebody of ours already looks from, and best from another side
function angle(b, o, lo, hi, want = null) {
  const m = b.m, s = b.s, n = b.nav, it = m.intel[s.team], ot = n.tacAt(o.x, o.y, o.z), L = [], a0 = b.go && n.nodeFrom(s.x, s.y, s.z); for (const p of m.mates(s)) { const g = p.bot?.goal; const q = g?.wit && p.bot.dest || (p.human || p.net) && p; if (q) L.push([Math.atan2(q.x - o.x, q.z - o.z), q.x, q.z]); } let at = -1, bv = -1e9;
  for (const t of n.visList[ot]) { const d = dist2(n.tx[t], n.tz[t], o.x, o.z); if (d < lo || d > hi || n.comp && !n.joined(n.t[t], a0)) continue; let v = -n.expo[t] * 2.4 - Math.abs(d - Math.min(hi - 3, Math.max(lo + 3, s.g.ideal * .8))) * .03 - dist2(n.tx[t], n.tz[t], s.x, s.z) / 20 + (t === s.tac ? .8 : 0) + b.r.next() * .4; if (n.seesLow(ot, t)) v += .3; const a = Math.atan2(n.tx[t] - o.x, n.tz[t] - o.z); for (const [q, x, z] of L) { const e = Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))); v += e > .9 ? .35 : -.9 * (1 - e / .9); if (dist2(x, z, n.tx[t], n.tz[t]) < 4) v -= 1.5; } v -= Math.min(1.5, it.danger[t] || 0) * 1.2; if (want) v += want(t); if (v > bv) { bv = v; at = t; } }
  return at;
}
const sit = (b, t, wit, o, until, x = {}) => { if (b.m.o.part9 && !b.m.o.part9.includes(wit)) return false; if (t < 0 || !b.go(b.nav.t[t], 1)) return false; b.m.intel[b.s.team].claims.delete(b.id); b.goal = { kind: 'post', wit, look: { x: o.x, y: o.y, z: o.z }, lk: .22, post: true, open: true, st: b.r.chance(.6) ? 1 : 0, until: b.m.time + until, ...x }; return true; };
const doing = (b, w) => b.m.mates(b.s).filter(p => p !== b.s && p.bot?.goal?.wit === w).length;
// may somebody run for it yet? Somebody good at this waits for the spots around it to be cleared, as long as there is time
export function ready(b) {
  const m = b.m, s = b.s, B = m.bomb, now = m.time; if (!clever(m) || m.o.dumb === true || m.o.dumb?.[s.team] || m.mode.id === 'cyber' || m.o.part9 && !m.o.part9.includes('clear')) return true; const W = of(m, s.team), L = men(m, s.team).length, foe = men(m, 1 - s.team).length, left = m.roundEnd - now, wait = now - W.since; if (W.drop !== B.dropT) return true;
  if (L < 2 || !foe || foe === 1 && L > 2 || left < 32 || b.k.sense < .3 || wait > 4 + 4 * b.k.sense || now - W.smoked < 9 && now - W.smoked > 1.3) return true; const d = dist2(s.x, s.z, B.x, B.z); if (d > 7 && d < 28 && s.lo.tactical === 'smoke' && s.nTac > 0 && b.smokeFor(B, d)) { W.smoked = now + 1; return false; } return wait > 2.5 && doing(b, 'clear') > 0 && m.mates(s).some(p => p.bot?.goal?.wit === 'clear' && !p.bot.path && dist2(p.x, p.z, B.x, B.z) < R.see + 3);
}
// called when a bot looks for something to do. True: it has something
export function wits(b) {
  const m = b.m, s = b.s, r = b.r, now = m.time, B = m.bomb; if (!clever(m) || m.rs !== 'live' || m.o.dumb === true || m.o.dumb?.[s.team] || b.last() || s.red > 0 || m.orderFor?.(s)) return false; const W = of(m, s.team), sense = b.k.sense, L = men(m, s.team).length, S = list(m), hold = m.mode.id === 'cyber' ? null : s.team === m.attack;
  if (B.state === 'dropped' && W.know && hold !== null && r.chance(.55 + sense * .45)) { const gone = () => m.bomb?.state !== 'dropped', o = B;
    if (!hold) { /* let them come to it. One or two more than half the squad would leave the sites bare */ if (doing(b, 'watch') < (L > 3 ? 2 : 1) && dist2(s.x, s.z, o.x, o.z) < 34) return sit(b, angle(b, o, R.near, R.see), 'watch', o, r.range(9, 16), { gone }); return false; }
    /* ours: everybody but the runner takes the spots that could be looking at it, going by where we think they are */
    if (doing(b, 'clear') < (L > 4 ? 2 : 1) && dist2(s.x, s.z, o.x, o.z) < 34) { const it = m.intel[s.team], n = b.nav, ot = n.tacAt(o.x, o.y, o.z), hot = n.visList[ot].filter(t => it.occ[t] > .01), h9 = hot.reduce((a, t) => it.occ[t] > (it.occ[a] || 0) ? t : a, hot[0]); if (!hot.length || it.occ[h9] < .05) return false; /* nobody we know of looks at it: no show, just go */ return sit(b, angle(b, o, 5, R.see, t => { let v = 0; for (const h of hot) if (n.sees(t, h)) v += it.occ[h]; return Math.min(1.2, v * 1.2); }), 'clear', { x: n.tx[h9], y: n.ty_[h9], z: n.tz[h9] }, r.range(5, 8), { gone, lk: .5 }); } return false; }
  if (B.state === 'armed') { const o = B, gone = () => m.bomb?.state !== 'armed';
    if (s.team === B.team) { if (m.shutOut || !r.chance(.5 + sense * .5)) return false; return sit(b, angle(b, o, 6, B.t < 9 ? 20 : R.see), 'cross', o, r.range(8, 15), { gone }); }
    if (!W.go && dist2(s.x, s.z, o.x, o.z) > R.near && r.chance(.45 + sense * .55)) { const d = dist2(s.x, s.z, o.x, o.z), k = Math.min(1, R.gather / d), t = d < R.gather + 4 ? b.nearSpot(s.x, s.y, s.z, 6) : b.nearSpot(o.x + (s.x - o.x) * k, o.y, o.z + (s.z - o.z) * k, 8); return t >= 0 && sit(b, t, 'stage', o, 4, { gone: () => of(m, s.team).go || gone() }); }
    if (W.go && now - W.since < 5 && now - W.smoked > 9) { const d = dist2(s.x, s.z, o.x, o.z); if (d > 8 && b.smokeFor(o, d)) { W.smoked = now; return true; } } return false; }
  if (B.state !== 'carried' || S.length !== 2 || hold === null) return false;
  if (hold) { const F = W.fake; if (!F || !F.who.includes(s)) return false; const o = S[F.i], d = dist2(s.x, s.z, o.x, o.z); if (d < 24) { if (!F.loud) F.loud = now; if (now > b.nadeT && b.planNade(o.x + r.range(-3, 3), o.y, o.z + r.range(-3, 3))) return true; } return sit(b, angle(b, o, 9, 24), 'show', o, r.range(4, 7), { gone: () => !of(m, s.team).fake }); }
  /* ours to defend: when it gets loud over there, go and help, but never all of us */
  const i = dist2(s.x, s.z, S[0].x, S[0].z) < dist2(s.x, s.z, S[1].x, S[1].z) ? 0 : 1, j = 1 - i, need = sense > .55 ? 3 : 2, h = W.heat[j] - W.heat[i]; if (h < need) return false; const here = men(m, s.team).filter(p => p !== s && dist2(p.x, p.z, S[i].x, S[i].z) < dist2(p.x, p.z, S[j].x, S[j].z) && p.bot?.goal?.wit !== 'help' && !(p.bot?.dest && dist2(p.bot.dest.x, p.bot.dest.z, S[j].x, S[j].z) < 14)); if (!here.length || s.g.cls === 'Sniper' && here.length < 2) return false; return sit(b, angle(b, S[j], 6, 20), 'help', S[j], r.range(7, 12));
}
