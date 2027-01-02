// What the big matches need to stay quick: a squad's picture of the enemy built from what was seen and heard lately, and long walks planned in two steps.
import { dist2, clamp } from './util.js';
export class BigIntel {
  constructor(m, team) { const M = m.nav.m; Object.assign(this, { m, team, nav: m.nav, M, occ: new Float32Array(M), danger: new Float32Array(M), press: new Float32Array(M), crowd: new Float32Array(M), seenT: new Float32Array(M).fill(-99), known: new Map(), claims: new Map(), calls: [], ears: [], t: team * .15 }); }
  reset() { this.known.clear(); this.calls.length = this.ears.length = 0; this.occ.fill(0); this.danger.fill(0); }
  report(e, x, y, z, vx = 0, vz = 0) { if (e.alive) this.known.set(e, { x, y, z, vx, vz, t: this.m.time, tac: this.nav.tacAt(x, y, z) }); }
  heard(x, y, z, conf) { const t = this.nav.tacAt(x, y, z), now = this.m.time, q = this.ears.find(q => q.tac === t); if (q) { q.t = now; q.w = Math.max(q.w, conf); return; } this.ears.push({ tac: t, t: now, w: conf }); if (this.ears.length > 40) this.ears.shift(); }
  onKill(v) { this.known.delete(v); }
  callout(by, e) { const g = this.m.rng; if (this.calls.length < 60) this.calls.push({ t: this.m.time + g.range(.5, 1.1), e, x: e.x + g.gauss() * 1.2, y: e.y, z: e.z + g.gauss() * 1.2, vx: e.vx, vz: e.vz }); }
  step(dt) {
    const m = this.m, n = this.nav, now = m.time, us = m.side[this.team]; for (const s of us) if (s.alive && !(s.tacT > now)) { s.tac = n.tacAt(s.x, s.y, s.z); s.tacT = now + .2 + (s.id & 3) * .01; } this.t -= dt; if (this.t > 0) return; this.t = .3;
    for (let i = this.calls.length - 1; i >= 0; i--) { const c = this.calls[i]; if (now < c.t) continue; this.calls.splice(i, 1); const k = this.known.get(c.e); if (c.e.alive && (!k || k.t < now - .5)) this.report(c.e, c.x, c.y, c.z, c.vx, c.vz); }
    for (const e of m.side[1 - this.team]) if (e.alive && now - e.pingT < .35 && m.onRadar(e, this.team)) this.report(e, e.px, e.py ?? e.y, e.pz);
    // a place we are looking at and nobody is there any more
    for (const [e, k] of this.known) { const age = now - k.t; if (!e.alive || age > 14) { this.known.delete(e); continue; } if (age > .8) for (const u of us) if (u.alive && u.tac !== undefined && dist2(u.x, u.z, k.x, k.z) < 34 && n.sees(u.tac, k.tac) && (k.x - u.x) * -Math.sin(u.yaw) + (k.z - u.z) * -Math.cos(u.yaw) > .7 * dist2(u.x, u.z, k.x, k.z)) { this.known.delete(e); break; } }
    for (let i = this.ears.length - 1; i >= 0; i--) if (now - this.ears[i].t > 7) this.ears.splice(i, 1);
    /* how full every place has been with our own people over the last few seconds */ const P = this.press, C = this.crowd; for (let i = 0; i < P.length; i++) P[i] *= .88; for (const s of us) if (s.alive && s.tac !== undefined) P[s.tac] += .12; for (let i = 0; i < P.length; i++) { let v = P[i]; for (const j of n.adj[i]) v += P[j] * .6; C[i] = v; }
    const O = this.occ, D = this.danger; O.fill(0); D.fill(0); const put = (t, w) => { const a = n.adj[t]; O[t] += w * .5; for (const j of a) O[j] += w * .5 / a.length; for (const i of n.visList[t]) { const dx = n.tx[i] - n.tx[t], dz = n.tz[i] - n.tz[t], q = dx * dx + dz * dz; D[i] += w * (q < 121 ? 1 : 121 / q); } };
    for (const k of this.known.values()) put(k.tac, Math.exp(-(now - k.t) / 6)); for (const k of this.ears) put(k.tac, k.w * .5 * Math.exp(-(now - k.t) / 3));
    for (const h of us) if (h.human && h.alive) for (const e of m.side[1 - this.team]) if (e.alive && !(e.calledT > now)) { const dx = e.x - h.x, dz = e.z - h.z, d = Math.hypot(dx, dz); if (d < 60 && (dx * -Math.sin(h.yaw) + dz * -Math.cos(h.yaw)) / d > .85 && m.world.clear(h.x, h.eyeY, h.z, e.x, e.y + 1.2, e.z)) { e.calledT = now + 1; this.callout(h, e); } }
  }
}
// the long way, from one landmark to the next
export function coarse(n, a, b, D, seed, noise = .7) {
  if (!n.cg) { n.cg = new Float32Array(n.m); n.cf = new Int32Array(n.m); n.cs = new Int32Array(n.m); n.cst = 0; n.adjC = n.adj.map((l, i) => l.map(j => { const y = Math.abs(n.ty_[i] - n.ty_[j]); return Math.hypot(n.tx[i] - n.tx[j], n.tz[i] - n.tz[j]) + (y > 1 ? 1.5 : 0); })); }
  const G = n.cg, F = n.cf, S = n.cs, st = n.cst += 2, h = [], K = [], tx = n.tx, tz = n.tz, H = i => Math.hypot(tx[i] - tx[b], tz[i] - tz[b]); let hn = 0;
  const push = (v, k) => { let i = hn++; while (i > 0) { const p = i - 1 >> 1; if (K[p] <= k) break; h[i] = h[p]; K[i] = K[p]; i = p; } h[i] = v; K[i] = k; }, pop = () => { const r = h[0], v = h[--hn], k = K[hn]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= hn) break; if (c + 1 < hn && K[c + 1] < K[c]) c++; if (K[c] >= k) break; h[i] = h[c]; K[i] = K[c]; i = c; } h[i] = v; K[i] = k; return r; };
  G[a] = 0; F[a] = -1; S[a] = st; push(a, H(a)); while (hn) {
    const v = pop(); if (v === b) { const o = []; for (let c = v; c >= 0; c = F[c]) o.push(c); return o.reverse(); } if (S[v] === st + 1) continue; S[v] = st + 1; const A = n.adj[v], C = n.adjC[v];
    for (let i = 0; i < A.length; i++) { const j = A[i]; if (S[j] === st + 1) continue; const g = G[v] + C[i] * (1 + D[j] + noise * ((Math.imul((j >> 3) + 77, 2654435761) ^ Math.imul(seed + 13, 1597334677)) >>> 8 & 1023) / 1023); if (S[j] !== st || g < G[j]) { G[j] = g; F[j] = v; S[j] = st; push(j, g + H(j)); } }
  } return null;
}
// the friends that matter to one soldier: his own squad and whoever is close
export function around(m, s) { const now = m.time; if (s.nearT > now && s.near) return s.near.filter(o => o.alive); s.nearT = now + .4 + (s.id & 7) * .03; return s.near = m.side[s.team].filter(o => o !== s && o.alive && (o.sq === s.sq || dist2(o.x, o.z, s.x, s.z) < 26)); }
