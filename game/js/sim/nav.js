// Navigation built straight from the collision world, so bots can use every route a player can: stairs, vaults, climbs and drops.
// A fine grid gives paths. A coarser set of "tac" nodes carries what players carry in their heads: what sees what, and where cover is.
import { SOLID, SIGHT, STEP } from './world.js';
import { clamp } from './util.js';
export const CELLN = 0.5;
export const WALK = 0, CLIMB = 1, VAULT = 2, DROP = 3, LEAP = 4, HIGH = 5; // HIGH: jump first, then pull yourself up. LEAP: across a gap

const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];

export class Nav {
  constructor(world, seeds, data = null) { this.w = world; if (data && this.load(data)) return; this.build(seeds); this.ready(); this.buildTac(); }
  build(seeds) {
    const w = this.w; this.ox = w.minX + 3; this.oz = w.minZ + 3; this.nx = Math.round((w.maxX - 3 - this.ox) / CELLN); this.nz = Math.round((w.maxZ - 3 - this.oz) / CELLN);
    const X = [], Y = [], Z = [], cell = Array.from({ length: this.nx * this.nz }, () => []);
    const blocked = (x, y, z, r, h) => { const n = w.gather(x, z, r); for (const b of n) if (w.botAt(b, x, z, r) < y + h && w.topAt(b, x, z) > y + STEP && w.over(b, x, z, r)) return true; return false; };
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      const x = this.ox + (i + .5) * CELLN, z = this.oz + (j + .5) * CELLN; if (x < this.ox + .3 || z < this.oz + .3) continue;
      const tops = [0]; for (const b of w.gather(x, z, .2)) if (w.over(b, x, z, .2)) tops.push(w.topAt(b, x, z));
      tops.sort((a, b) => a - b); let last = -9;
      for (const t of tops) { if (t - last < .05) continue; if (Math.abs(w.floor(x, t, z, .2, .03) - t) > .04) continue; if (blocked(x, t, z, .35, 1.78)) continue; last = t; cell[j * this.nx + i].push(X.length); X.push(x); Y.push(t); Z.push(z); }
    }
    const N = X.length, links = Array.from({ length: N }, () => []);
    const at = (i, j, y, lo, hi) => { if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return -1; let best = -1, bd = 1e9; for (const n of cell[j * this.nx + i]) { const d = Y[n] - y; if (d >= lo && d <= hi && Math.abs(d) < bd) { bd = Math.abs(d); best = n; } } return best; };
    const D = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) for (const n of cell[j * this.nx + i]) {
      const y = Y[n];
      for (let d = 0; d < 8; d++) {
        const [a, b] = D[d], m = at(i + a, j + b, y, -STEP, STEP);
        if (m >= 0) { if (d > 3 && (at(i + a, j, y, -STEP, STEP) < 0 || at(i, j + b, y, -STEP, STEP) < 0)) continue; if (Math.abs(Y[m] - y) > .12) { const hi = Math.max(Y[m], y); if (w.ceiling(X[n], hi + .6, Z[n], .35) < hi + 1.82 || w.ceiling(X[m], hi + .6, Z[m], .35) < hi + 1.82) continue; } links[n].push([m, d > 3 ? .7071 : .5, WALK]); continue; }
        if (d > 3) continue;
        let done = false;
        for (let k = 1; k <= 2 && !done; k++) { const u = at(i + a * k, j + b * k, y, STEP, 1.85); if (u >= 0 && w.ceiling(X[n], y + 1, Z[n], .25) > Y[u] + 1.25 && w.clear(X[n], Y[u] + .6, Z[n], X[u], Y[u] + .6, Z[u], SOLID)) { links[n].push([u, 1.6 + (Y[u] - y) * 1.6, CLIMB]); done = true; } }
        if (!done && !w.big) for (let k = 1; k <= 2 && !done; k++) { const u = at(i + a * k, j + b * k, y, 1.85, 2.56); if (u >= 0 && w.ceiling(X[n], y + 1, Z[n], .25) > Y[u] + 1.25 && w.clear(X[n], Y[u] + .6, Z[n], X[u], Y[u] + .6, Z[u], SOLID)) { links[n].push([u, 3 + (Y[u] - y) * 1.6, HIGH]); break; } }
        for (let k = 1; k <= 3 && !done; k++) { const u = at(i + a * k, j + b * k, y, -4.6, -STEP); if (u >= 0) { if (w.clear(X[n], y + .7, Z[n], X[u], y + .7, Z[u], SOLID) && w.clear(X[n], y + 1.75, Z[n], X[u], y + 1.75, Z[u], SOLID) && !w.ray(X[u], y + .6, Z[u], 0, -1, 0, y + .5 - Y[u], SOLID)) { links[n].push([u, .6 * k + (y - Y[u]) * .5, DROP]); } done = true; } }
        if (!done) for (let k = 2; k <= 4; k++) {
          const u = at(i + a * k, j + b * k, y, -STEP, STEP); if (u < 0) continue; let top = 0; for (let q = 1; q < k * 2; q++) top = Math.max(top, w.floor(X[n] + a * q * .25, y, Z[n] + b * q * .25, .05, 1.5) - y);
          if (top > STEP && top < 1.35 && w.clear(X[n], y + top + .25, Z[n], X[u], y + top + .25, Z[u], SOLID) && w.clear(X[n], y + top + 1, Z[n], X[u], y + top + 1, Z[u], SOLID)) links[n].push([u, 2 + top * 1.2, VAULT]); break;
        }
      }
    }
    // across a gap with a running jump, or onto a ledge on the far side of it. Only where every speed somebody could have lands on something
    if (!w.big) { const air = (x, y, z) => w.free(x, y + .13, z, .3, 1.5), drops = (x, y, z) => w.floor(x, y, z, .2, .03) < y - 1;
      for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) for (const n of cell[j * this.nx + i]) { const y = Y[n]; if (y < .5) continue; let rim = false; for (let d = 0; d < 4 && !rim; d++) rim = drops(X[n] + D[d][0] * .75, y, Z[n] + D[d][1] * .75); if (!rim) continue; const near = new Map();
        for (let b = -8; b <= 8; b++) for (let a = -8; a <= 8; a++) { const l = Math.hypot(a, b) * CELLN; if (l < 1.2 || l > 4) continue; const s = Math.round(Math.atan2(b, a) / .7854), q = near.get(s); if (q && q[1] <= l) continue; const u = at(i + a, j + b, y, -2.6, 2.3); if (u < 0) continue; const dy = Y[u] - y, dx = (X[u] - X[n]) / l, dz = (Z[u] - Z[n]) / l; if (!drops(X[n] + dx * .8, y, Z[n] + dz * .8)) continue;
          const up = dy > .7, land = (v, g0) => { for (let t = 0; t < 1.2; t += .03) { const g = v * t + g0, h = y + 5.35 * t - 8 * t * t, x = X[n] + dx * g, z = Z[n] + dz * g; if (up && g > l - 1.05) return h > Y[u] - 1.7 && t > .15 ? 1 : 0; if (!up && t > .33 && h <= Y[u] + .02) return Math.abs(w.floor(x, Y[u] + .1, z, .2, .1) - Y[u]) < .3 && g > l - .7 && g < l + 2 ? 1 : 0; if (!air(x, h, z)) return 0; } return 0; };
          if (!land(3.6, .1) || !land(5.5, .4)) continue; if (up && dy < .9 && Math.abs(w.floor(X[u] + dx * 1.1, Y[u] + .1, Z[u] + dz * 1.1, .2, .1) - Y[u]) > .3) continue; if (up && (!(w.ceiling(X[u], Y[u] + .5, Z[u], .25) > Y[u] + 1.4) || !w.clear(X[u] - dx * 1.1, Y[u] + .6, Z[u] - dz * 1.1, X[u], Y[u] + .6, Z[u], SOLID))) continue; near.set(s, [u, l]); }
        for (const [u, l] of near.values()) if (!links[n].some(q => q[0] === u)) links[n].push([u, 2.5 + l + Math.max(0, Y[u] - y) * 1.6, LEAP]); } }
    // keep only what can be reached from the seeds and can get back
    const flood = (from, adj) => { const s = new Uint8Array(N), q = []; for (const n of from) if (n >= 0 && !s[n]) { s[n] = 1; q.push(n); } while (q.length) { const n = q.pop(); for (const l of adj[n]) if (!s[l[0]]) { s[l[0]] = 1; q.push(l[0]); } } return s; };
    const rev = Array.from({ length: N }, () => []); for (let n = 0; n < N; n++) for (const l of links[n]) rev[l[0]].push([n]);
    const find = (x, y, z) => at(Math.floor((x - this.ox) / CELLN), Math.floor((z - this.oz) / CELLN), y, -1, 1);
    this.badSeeds = seeds.filter(s => find(s.x, s.y || 0, s.z) < 0);
    const first = seeds.map(s => find(s.x, s.y || 0, s.z)).filter(n => n >= 0); const isles = (w.isles || []).map(s => find(s.x, s.y, s.z)).filter(n => n >= 0), over = (from, ...A) => { const L = A.map(a => flood([from], a)); return L[0].map((v, i) => v & L[1][i]); }, f = flood([first[0]], links), r = flood([first[0]], rev), map = new Int32Array(N).fill(-1); let c = 0;
    const soft = links.map(l => l.filter(q => q[2] < LEAP)), sr = Array.from({ length: N }, () => []); for (let n = 0; n < N; n++) for (const l of soft[n]) sr[l[0]].push([n]); const f0 = w.big ? f : flood([first[0]], soft), r0 = w.big ? r : flood([first[0]], sr), roof = []; for (const q of isles) { const A = over(q, links, rev), S = over(q, soft, sr); for (let n = 0; n < N; n++) { if (A[n]) f[n] = r[n] = 1; if (S[n]) f0[n] = r0[n] = 1; } } this.cutSeeds = seeds.filter(s => { const n = find(s.x, s.y || 0, s.z); return n >= 0 && !(f[n] && r[n]); });
    for (let n = 0; n < N; n++) if (f[n] && r[n]) { map[n] = c++; roof.push(f0[n] && r0[n] ? 0 : 1); } this.roof = Uint8Array.from(roof);
    this.n = c; this.x = new Float32Array(c); this.y = new Float32Array(c); this.z = new Float32Array(c); this.lo = new Int32Array(c + 1); const to = [], co = [], ty = [];
    for (let n = 0; n < N; n++) { const k = map[n]; if (k < 0) continue; this.x[k] = X[n]; this.y[k] = Y[n]; this.z[k] = Z[n]; this.lo[k] = to.length; for (const l of links[n]) if (map[l[0]] >= 0) { to.push(map[l[0]]); co.push(l[1]); ty.push(l[2]); } }
    this.lo[c] = to.length; this.to = Int32Array.from(to); this.co = Float32Array.from(co); this.ty = Uint8Array.from(ty);
    // places are numbered square by square, so where a square starts is all there is to know
    this.at = new Int32Array(cell.length + 1); let sum = 0; cell.forEach((l, i) => { this.at[i] = sum; for (const n of l) if (map[n] >= 0) sum++; }); this.at[cell.length] = sum;
  }
  // everything that follows from the grid itself
  ready() {
    const c = this.n;
    // clearance: steps to the nearest edge
    this.clr = new Uint8Array(c).fill(9); let q = []; for (let n = 0; n < c; n++) { let walk = 0; for (let e = this.lo[n]; e < this.lo[n + 1]; e++) if (this.ty[e] === WALK) walk++; if (walk < 8) { this.clr[n] = 0; q.push(n); } }
    for (let d = 1; d < 6; d++) { const nq = []; for (const n of q) for (let e = this.lo[n]; e < this.lo[n + 1]; e++) if (this.ty[e] === WALK && this.clr[this.to[e]] > d) { this.clr[this.to[e]] = d; nq.push(this.to[e]); } q = nq; }
    this.G = new Float32Array(c); this.F = new Int32Array(c); this.E = new Uint8Array(c); this.S = new Int32Array(c); this.stamp = 0; this.heap = new Int32Array(c * 4 + 16); this.hk = new Float32Array(c * 4 + 16);
    this.shy = 0; // what it is worth to somebody to stay off the roofs
    this.frail = 0; // and to keep their legs in one piece
    this.block = new Float32Array(c); // temporary extra cost where a bot got stuck
  }
  // doors that are shut right now. boxes: [{ x, y, z, hx, hz, h }] on the map. No route goes through them, and everything behind one counts as somewhere else
  doors(L) {
    const s = this.shut ||= new Uint8Array(this.n); s.fill(0); for (const d of L) { const i0 = Math.floor((d.x - d.hx - .4 - this.ox) / CELLN), i1 = Math.floor((d.x + d.hx + .4 - this.ox) / CELLN), j0 = Math.floor((d.z - d.hz - .4 - this.oz) / CELLN), j1 = Math.floor((d.z + d.hz + .4 - this.oz) / CELLN); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue; for (let n = this.at[j * this.nx + i], e = this.at[j * this.nx + i + 1]; n < e; n++) if (this.y[n] > d.y - .6 && this.y[n] < d.y + d.h && Math.abs(this.x[n] - d.x) < d.hx + .3 && Math.abs(this.z[n] - d.z) < d.hz + .3) s[n] = 1; } }
    // a jump, a climb or a drop can reach over the places right at a door
    const X = this.shutE ||= new Uint8Array(this.to.length); X.fill(0); for (const d of L) for (let n = 0; n < this.n; n++) { if (Math.abs(this.x[n] - d.x) > d.hx + 4.5 || Math.abs(this.z[n] - d.z) > d.hz + 4.5 || Math.abs(this.y[n] - d.y) > d.h + 1) continue; for (let e = this.lo[n]; e < this.lo[n + 1]; e++) { if (this.ty[e] === WALK) continue; const t = this.to[e], ax = this.x[n] - d.x, az = this.z[n] - d.z, bx = this.x[t] - d.x, bz = this.z[t] - d.z, thin = d.hx < d.hz, k = thin ? ax * bx < 0 && Math.abs(az + (bz - az) * ax / (ax - bx)) < d.hz + .3 : az * bz < 0 && Math.abs(ax + (bx - ax) * az / (az - bz)) < d.hx + .3; if (k) X[e] = 1; } }
    const C = this.comp ||= new Int32Array(this.n); C.fill(-1); if (!this.back) { const c = new Int32Array(this.n + 1); for (const t of this.to) c[t + 1]++; for (let i = 0; i < this.n; i++) c[i + 1] += c[i]; const at = c.slice(), b = []; for (let n = 0; n < this.n; n++) for (let e = this.lo[n]; e < this.lo[n + 1]; e++) b[at[this.to[e]]++] = [n, e]; this.back = [c, b]; } const [bl, bt] = this.back; let k = 0;
    for (let a = 0; a < this.n; a++) { if (C[a] >= 0 || s[a]) continue; const q = [a]; C[a] = k; while (q.length) { const n = q.pop(); for (let e = this.lo[n]; e < this.lo[n + 1]; e++) { const t = this.to[e]; if (C[t] < 0 && !s[t] && !X[e]) { C[t] = k; q.push(t); } } for (let e = bl[n]; e < bl[n + 1]; e++) { const t = bt[e][0]; if (C[t] < 0 && !s[t] && !X[bt[e][1]]) { C[t] = k; q.push(t); } } } k++; }
  }
  // can somebody at a get to b as the doors are now? Two places on the grid
  joined(a, b) { return a >= 0 && b >= 0 && (!this.comp || this.comp[a] === this.comp[b] && this.comp[a] >= 0 || this.shut[a] || this.shut[b]); }
  nodeAt(x, y, z) {
    const i = clamp(Math.floor((x - this.ox) / CELLN), 0, this.nx - 1), j = clamp(Math.floor((z - this.oz) / CELLN), 0, this.nz - 1); let best = -1, bd = 1e9;
    for (let r = 0; r < 7; r++) { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= this.nx || v >= this.nz) continue; for (let n = this.at[v * this.nx + u], n9 = this.at[v * this.nx + u + 1]; n < n9; n++) { const dy = Math.abs(this.y[n] - y), d = Math.hypot(this.x[n] - x, this.z[n] - z) + dy * (dy > .9 ? 3 : 1); if (d < bd) { bd = d; best = n; } } } if (best >= 0 && bd < (r + 1) * CELLN + .4) break; }
    return best;
  }
  // the nearest place on the grid that can really be walked to from here, not one behind a wall
  nodeFrom(x, y, z) {
    const i = clamp(Math.floor((x - this.ox) / CELLN), 0, this.nx - 1), j = clamp(Math.floor((z - this.oz) / CELLN), 0, this.nz - 1), c = []; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= this.nx || v >= this.nz) continue; for (let n = this.at[v * this.nx + u], n9 = this.at[v * this.nx + u + 1]; n < n9; n++) if (this.y[n] < y + STEP + .1 && this.y[n] > y - 3) c.push([Math.hypot(this.x[n] - x, this.z[n] - z) + Math.abs(this.y[n] - y) * .8, n]); }
    c.sort((a, b) => a[0] - b[0]); for (const [, n] of c) if (this.w.clear(x, y + .55, z, this.x[n], y + .55, this.z[n], SOLID)) return n; return this.nodeAt(x, y, z);
  }
  // A* with optional per-tac-node danger and a personal seed that makes each bot favour different routes.
  path(from, to, danger = null, seed = 0, noise = 0, limit = 26000) {
    if (from < 0 || to < 0 || !this.joined(from, to)) return null; const shut = this.shut, sh2 = this.shutE, { G, F, E, S, x, y, z, heap, hk, lo, to: T, co, ty, clr, tac, block } = this; const st = ++this.stamp; let hn = 0;
    const push = (n, k) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = n; hk[i] = k; };
    const pop = () => { const r = heap[0]; const n = heap[--hn], k = hk[hn]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= hn) break; if (c + 1 < hn && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; heap[i] = heap[c]; hk[i] = hk[c]; i = c; } heap[i] = n; hk[i] = k; return r; };
    const gx = x[to], gy = y[to], gz = z[to], hw = danger || noise ? 1.35 : 1, H = n => Math.hypot(x[n] - gx, (y[n] - gy) * .7, z[n] - gz) * hw;
    G[from] = 0; F[from] = -1; S[from] = st; push(from, H(from)); const closed = -st; let it = 0;
    while (hn > 0 && it++ < limit) {
      const n = pop(); if (n === to) { const out = []; let c = n; while (c >= 0) { out.push(c); c = F[c]; } out.reverse(); return out; }
      if (S[n] === closed) continue; S[n] = closed;
      for (let e = lo[n]; e < lo[n + 1]; e++) {
        const m = T[e]; if (S[m] === closed || shut && (shut[m] && m !== to || sh2[e])) continue; const t = tac[m]; let c = co[e] * (clr[m] === 0 ? 1.7 : clr[m] === 1 ? 1.15 : 1) + block[m]; if (ty[e] > 3) c += this.shy; else if (ty[e] === DROP && this.frail && y[n] - y[m] > 3.35) c += this.frail * 26 * (Math.sqrt(32 * (y[n] - y[m])) - 10.3);
        if (danger) c += co[e] * danger[t]; if (noise) c += co[e] * noise * (((Math.imul((t >> 2) + 77, 2654435761) ^ Math.imul(seed + 13, 1597334677)) >>> 8 & 1023) / 1023);
        const g = G[n] + c; if (S[m] !== st || g < G[m]) { G[m] = g; F[m] = n; E[m] = ty[e]; S[m] = st; push(m, g + H(m)); }
      }
    }
    return null;
  }
  // a climb or a jump that went wrong costs more from now on, for everybody: they saw it
  miss(a, b) { for (let e = this.lo[a]; e < this.lo[a + 1]; e++) if (this.to[e] === b) this.co[e] += this.ty[e] > 3 ? 40 : 9; }
  linkType(a, b) { for (let e = this.lo[a]; e < this.lo[a + 1]; e++) if (this.to[e] === b) return this.ty[e]; return WALK; }
  // Can someone walk straight from here to there without leaving the grid?
  straight(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), n = Math.ceil(d / .22); let y = ay;
    for (let k = 1; k <= n; k++) { const x = ax + dx * k / n, z = az + dz * k / n, i = Math.floor((x - this.ox) / CELLN), j = Math.floor((z - this.oz) / CELLN); if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return false; let ok = -1; for (let m = this.at[j * this.nx + i], m9 = this.at[j * this.nx + i + 1]; m < m9; m++) if (Math.abs(this.y[m] - y) <= STEP + .04) { ok = m; break; } if (ok < 0 || this.shut && this.shut[ok]) return false; y = this.y[ok]; if (this.clr[ok] === 0 && k < n && Math.abs(x - this.x[ok]) + Math.abs(z - this.z[ok]) > .12 && !this.w.free(x, y + STEP + .03, z, .3, 1.2)) return false; }
    return Math.abs(y - by) < .6;
  }

  buildTac() {
    const N = this.n, tac = this.tac = new Int32Array(N).fill(-1), T = this.t = [], gap = this.w.big ? this.w.maxX > 340 ? 4.6 : this.w.maxX > 140 ? 3.5 : 2.8 : 1.8, FAR = this.w.big ? 75 : 1e9, G = new Map(), key = (a, b) => a * 4096 + b;
    const order = [...Array(N).keys()].sort((a, b) => (this.clr[b] > 0) - (this.clr[a] > 0));
    for (const n of order) { const a = Math.floor(this.x[n] / gap), b = Math.floor(this.z[n] / gap); let ok = true; for (let i = -1; i < 2 && ok; i++) for (let j = -1; j < 2 && ok; j++) for (const m of G.get(key(a + i, b + j)) || []) if (Math.abs(this.y[m] - this.y[n]) < 1.2 && Math.hypot(this.x[m] - this.x[n], this.z[m] - this.z[n]) < gap) { ok = false; break; } if (!ok) continue; const k = key(a, b); if (!G.has(k)) G.set(k, []); G.get(k).push(n); tac[n] = T.length; T.push(n); }
    let q = T.slice(); while (q.length) { const nq = []; for (const n of q) for (let e = this.lo[n]; e < this.lo[n + 1]; e++) { const m = this.to[e]; if (tac[m] < 0 && this.ty[e] === WALK) { tac[m] = tac[n]; nq.push(m); } } q = nq; }
    for (let n = 0; n < N; n++) if (tac[n] < 0) { const a = Math.floor(this.x[n] / gap), b = Math.floor(this.z[n] / gap); let best = -1, bd = 1e9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const m of G.get(key(a + i, b + j)) || []) { const d = Math.hypot(this.x[m] - this.x[n], this.z[m] - this.z[n]) + Math.abs(this.y[m] - this.y[n]) * 2.5; if (d < bd) { bd = d; best = tac[m]; } } tac[n] = best < 0 || bd > gap ? this.nearTac(this.x[n], this.y[n], this.z[n]) : best; }
    this.spots(); this.look();
  }
  // the places themselves, and which of them lie next to each other
  spots() {
    const N = this.n, T = this.t, tac = this.tac, M = this.m = T.length; this.tx = new Float32Array(M); this.ty_ = new Float32Array(M); this.tz = new Float32Array(M); this.hi = new Uint8Array(M); T.forEach((n, i) => { this.hi[i] = this.roof[n]; this.tx[i] = this.x[n]; this.ty_[i] = this.y[n]; this.tz[i] = this.z[n]; });
    const adj = Array.from({ length: M }, () => new Set()); for (let n = 0; n < N; n++) for (let e = this.lo[n]; e < this.lo[n + 1]; e++) { const a = tac[n], b = tac[this.to[e]]; if (a !== b) adj[a].add(b); } this.adj = adj.map(s => [...s]);
  }
  // vis: standing sees standing. low: standing viewer still sees a crouched target. known: worked out before, see pack()
  look(known = null) {
    const M = this.m, FAR = this.w.big ? 75 : 1e9; const W = this.words = Math.ceil(M / 32); this.vis = new Uint32Array(M * W); this.low = new Uint32Array(M * W); this.expo = new Float32Array(M); this.visList = Array.from({ length: M }, () => []);
    const w = this.w, { tx, ty_: ty, tz } = this;
    const note = (a, b, ab, ba) => { this.vis[a * W + (b >> 5)] |= 1 << (b & 31); this.vis[b * W + (a >> 5)] |= 1 << (a & 31); this.visList[a].push(b); if (a !== b) this.visList[b].push(a); this.expo[a]++; this.expo[b]++; if (ab) this.low[a * W + (b >> 5)] |= 1 << (b & 31); if (ba) this.low[b * W + (a >> 5)] |= 1 << (a & 31); };
    if (known) known(note); else for (let a = 0; a < M; a++) for (let b = a; b < M; b++) {
      if (Math.abs(tx[a] - tx[b]) > FAR || Math.abs(tz[a] - tz[b]) > FAR) continue;
      if (a !== b && !w.clear(tx[a], ty[a] + 1.52, tz[a], tx[b], ty[b] + 1.52, tz[b])) continue; note(a, b, a === b || w.clear(tx[a], ty[a] + 1.52, tz[a], tx[b], ty[b] + .85, tz[b]), a === b || w.clear(tx[b], ty[b] + 1.52, tz[b], tx[a], ty[a] + .85, tz[a]));
    }
    this.lowE = new Float32Array(M); for (let b = 0; b < M; b++) if (this.hi[b]) { let c = 0; for (const a of this.visList[b]) if (!this.hi[a] && this.seesLow(a, b)) c++; this.lowE[b] = c; } // how many places on the ground still see somebody lying down up here
    let mx = 1; for (let a = 0; a < M; a++) mx = Math.max(mx, this.expo[a]); for (let a = 0; a < M; a++) { this.expo[a] /= mx; this.lowE[a] /= mx; }
  }
  // ---- worked out on our side, shipped as a file (tools/navbake.mjs), so a big map does not cost the player half a minute ----
  // what the map looks like, in ten sums. Sines and cosines end differently on every device, so close is good enough: moving one box by a centimetre is far more than that
  static print(w) { const o = new Float64Array(10); o[0] = w.boxes.length; w.boxes.forEach((b, i) => { const k = i % 97 + 1; [b.x, b.z, b.y0, b.y1, b.y1b, b.hx, b.hz, b.yaw, b.flags].forEach((v, q) => { o[q + 1] += v * k; }); }); return o; }
  pack() {
    const { n, m, x, y, z, lo, to, co, ty } = this, K = this.at.length - 1, cnt = new Uint8Array(K), walk = new Uint8Array(n), E = [], C = [], Y = []; for (let k = 0; k < K; k++) cnt[k] = this.at[k + 1] - this.at[k];
    for (let k = 0; k < K; k++) for (let a = this.at[k]; a < this.at[k + 1]; a++) for (let e = lo[a]; e < lo[a + 1]; e++) { if (ty[e] === WALK) { const i = k % this.nx, j = k / this.nx | 0, X = Math.floor((x[to[e]] - this.ox) / CELLN) - i, Z = Math.floor((z[to[e]] - this.oz) / CELLN) - j, d = STEPS.findIndex(q => q[0] === X && q[1] === Z); if (d >= 0 && this.beside(i, j, d, y[a]) === to[e]) { walk[a] |= 1 << d; continue; } } { E.push(a, to[e]); C.push(co[e]); Y.push(ty[e]); } }
    if (m > 16000) throw new Error('too many spots for this format'); const V = []; for (let a = 0; a < m; a++) { const L = this.visList[a].filter(b => b >= a).sort((p, q) => p - q); V.push(L.length); let c = a; for (const b of L) { V.push((b - c) << 2 | (this.seesLow(a, b) ? 1 : 0) | (this.seesLow(b, a) ? 2 : 0)); c = b; } }
    const U8 = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength), parts = [cnt, U8(y), walk, this.roof, U8(Int32Array.from(E)), U8(Float32Array.from(C)), Uint8Array.from(Y), U8(this.tac), U8(Int32Array.from(this.t)), U8(Uint16Array.from(V))], head = Int32Array.from([0x3256414e, parts.length, this.nx, this.nz, n, m, 0, 0, ...new Int32Array(Nav.print(this.w).buffer), ...parts.map(p => p.length)]), all = [U8(head), ...parts];
    const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of all) { out.set(p, o); o += p.length; } return out;
  }
  // false: made for another version of this map, so work it out here
  load(d) {
    const H = new Int32Array(d.slice(0, 32).buffer), F = new Float64Array(d.slice(32, 112).buffer), w = this.w; this.ox = w.minX + 3; this.oz = w.minZ + 3; this.nx = Math.round((w.maxX - 3 - this.ox) / CELLN); this.nz = Math.round((w.maxZ - 3 - this.oz) / CELLN);
    if (H[0] !== 0x3256414e || H[2] !== this.nx || H[3] !== this.nz || Nav.print(w).some((v, i) => Math.abs(v - F[i]) > .002)) return false; const n = this.n = H[4], m = this.m = H[5], L = new Int32Array(d.slice(112, 112 + H[1] * 4).buffer); let o = 112 + H[1] * 4; const [cnt, yy, walk, roof, ee, cc, tt, tac, tl, vv] = [...L].map(l => { const p = d.slice(o, o + l); o += l; return p; });
    const K = cnt.length, x = this.x = new Float32Array(n), z = this.z = new Float32Array(n), y = this.y = new Float32Array(yy.buffer), at = this.at = new Int32Array(K + 1); for (let k = 0, s = 0; k < K; k++) { at[k] = s; for (let c = cnt[k]; c--; s++) { x[s] = this.ox + (k % this.nx + .5) * CELLN; z[s] = this.oz + ((k / this.nx | 0) + .5) * CELLN; } at[k + 1] = s; }
    const E = new Int32Array(ee.buffer), C = new Float32Array(cc.buffer), lo = this.lo = new Int32Array(n + 1); let c = 0; for (let k = 0, e = 0; k < n; k++) { lo[k] = c; for (let q = walk[k]; q; q &= q - 1) c++; while (E[e * 2] === k) { e++; c++; } } lo[n] = c;
    const to = this.to = new Int32Array(c), co = this.co = new Float32Array(c), ty = this.ty = new Uint8Array(c); let p = 0, e = 0; for (let k = 0; k < K; k++) { const i = k % this.nx, j = k / this.nx | 0; for (let a = at[k]; a < at[k + 1]; a++) { for (let q = 0; q < 8; q++) if (walk[a] >> q & 1) { to[p] = this.beside(i, j, q, y[a]); co[p++] = q > 3 ? .7071 : .5; } while (E[e * 2] === a) { to[p] = E[e * 2 + 1]; co[p] = C[e]; ty[p++] = tt[e++]; } } }
    this.roof = roof; this.badSeeds = []; this.cutSeeds = []; this.ready(); this.tac = new Int32Array(tac.buffer); this.t = Array.from(new Int32Array(tl.buffer)); this.spots(); const V = new Uint16Array(vv.buffer);
    this.look(note => { let i = 0; for (let a = 0; a < m; a++) { let b = a; for (let k = V[i++]; k--;) { const q = V[i++]; b += q >> 2; note(a, b, q & 1, q & 2); } } }); return true;
  }
  beside(i, j, d, y) { i += STEPS[d][0]; j += STEPS[d][1]; if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return -1; let best = -1, bd = 1e9; for (let k = j * this.nx + i, n = this.at[k]; n < this.at[k + 1]; n++) { const q = Math.abs(this.y[n] - y); if (q <= STEP && q < bd) { bd = q; best = n; } } return best; }
  nearTac(x, y, z) { let b = 0, bd = 1e9; for (let i = 0; i < this.t.length; i++) { const n = this.t[i], d = Math.hypot(this.x[n] - x, this.z[n] - z) + Math.abs(this.y[n] - y) * 2.5; if (d < bd) { bd = d; b = i; } } return b; }
  tacAt(x, y, z) { const n = this.nodeAt(x, y, z); return n < 0 ? this.nearTac(x, y, z) : this.tac[n]; }
  sees(a, b) { return (this.vis[a * this.words + (b >> 5)] >>> (b & 31) & 1) === 1; }
  seesLow(a, b) { return (this.low[a * this.words + (b >> 5)] >>> (b & 31) & 1) === 1; }
}
