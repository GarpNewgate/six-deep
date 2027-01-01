// Boxes that follow the shape you see, so bullets stop where the picture says they do. A prop is cut into small cubes and those are merged into as few boxes as will do.
import { Mesh } from '../render/geo.js'; import { PROPS } from '../render/props.js';
const SHELL = new Set(['bus', 'container', 'boxcar', 'rack', 'swing', 'mannequin', 'sign', 'bed', 'booth']), SOLIDS = new Set(['car', 'loco', 'tank', 'silo', 'rock', 'machine', 'dumpster', 'sandbags', 'jersey', 'fountain', 'couch']), RES = { bus: .12, boxcar: .12, container: .12, silo: .22, rock: .17, loco: .16, sandbags: .13, tires: .13, tank: .15, swing: .1, rack: .12, sign: .12 };
export const FITS = p => (SHELL.has(p.type) || SOLIDS.has(p.type)) && !(p.type === 'container' && !p.open) && !(p.type === 'silo' && !p.kind); const cache = new Map();
// every map starts with nothing remembered, or it would come out a little different after another one and the routes that were worked out for it would not fit
export const forget = () => cache.clear();
export function fit(p) { // [x, y, z, half x, half y, half z] around the prop's own origin
  const key = JSON.stringify([p.type, p.kind, p.w, p.d, p.h, p.r, p.len, p.open, p.shut, p.n, p.goods, p.books, ['rock', 'shelf', 'rack', 'sandbags'].includes(p.type) ? p.seed : 0]); if (cache.has(key)) return cache.get(key);
  const m = new Mesh(), P = m.p, I = m.i; PROPS[p.type](m, p); let lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; } const R = RES[p.type] || .11, n = lo.map((v, k) => Math.max(1, Math.ceil((hi[k] - v) / R + 1e-6))), c = n.map((v, k) => (hi[k] - lo[k]) / v || 1), N = n[0] * n[1] * n[2], on = new Uint8Array(N), id = (x, y, z) => (y * n[2] + z) * n[0] + x, S = new Float32Array(N * 6), cl = (v, k) => v < 0 ? 0 : v >= n[k] ? n[k] - 1 : v;
  for (let i = 0; i < I.length; i += 3) { // walk over every triangle
    const a = I[i] * 3, b = I[i + 1] * 3, d = I[i + 2] * 3, L = (p, q) => Math.hypot(P[p] - P[q], P[p + 1] - P[q + 1], P[p + 2] - P[q + 2]), K = Math.max(1, Math.ceil(Math.max(L(a, b), L(b, d), L(d, a)) / (R * .6)));
    for (let u = 0; u <= K; u++) for (let v = 0; v <= K - u; v++) { const s = u / K, t = v / K, w = 1 - s - t, x = P[a] * w + P[b] * s + P[d] * t, y = P[a + 1] * w + P[b + 1] * s + P[d + 1] * t, z = P[a + 2] * w + P[b + 2] * s + P[d + 2] * t, q = id(cl((x - lo[0]) / c[0] | 0, 0), cl((y - lo[1]) / c[1] | 0, 1), cl((z - lo[2]) / c[2] | 0, 2)), o = q * 6; if (!on[q]) { on[q] = 1; S[o] = S[o + 3] = x; S[o + 1] = S[o + 4] = y; S[o + 2] = S[o + 5] = z; } else { if (x < S[o]) S[o] = x; if (y < S[o + 1]) S[o + 1] = y; if (z < S[o + 2]) S[o + 2] = z; if (x > S[o + 3]) S[o + 3] = x; if (y > S[o + 4]) S[o + 4] = y; if (z > S[o + 5]) S[o + 5] = z; } }
  }
  if (SOLIDS.has(p.type)) { const f = new Uint8Array(N), run = (len, at) => { let a = -1, b = -1; for (let i = 0; i < len; i++) if (on[at(i)]) { if (a < 0) a = i; b = i; } for (let i = a + 1; i < b; i++) f[at(i)]++; }; for (let y = 0; y < n[1]; y++) { for (let z = 0; z < n[2]; z++) run(n[0], i => id(i, y, z)); for (let x = 0; x < n[0]; x++) run(n[2], i => id(x, y, i)); } for (let q = 0; q < N; q++) if (!on[q] && f[q] === 2) on[q] = 2; }
  const out = []; for (let y = 0; y < n[1]; y++) for (let z = 0; z < n[2]; z++) for (let x = 0; x < n[0]; x++) {
    if (!on[id(x, y, z)]) continue; let X = x, Y = y, Z = z; const row = (y, z) => { for (let i = x; i <= X; i++) if (!on[id(i, y, z)]) return false; return true; }, lay = y => { for (let k = z; k <= Z; k++) if (!row(y, k)) return false; return true; };
    while (X + 1 < n[0] && on[id(X + 1, y, z)]) X++; while (Z + 1 < n[2] && row(y, Z + 1)) Z++; while (Y + 1 < n[1] && lay(Y + 1)) Y++;
    const A = [x, y, z].map((v, k) => lo[k] + v * c[k]), B = [X + 1, Y + 1, Z + 1].map((v, k) => lo[k] + v * c[k]), a = [9e9, 9e9, 9e9], b = [-9e9, -9e9, -9e9], fa = [0, 0, 0], fb = [0, 0, 0], F0 = [x, y, z], F1 = [X, Y, Z]; // each face may only pull in when nothing but surface lies behind it
    for (let j = y; j <= Y; j++) for (let k = z; k <= Z; k++) for (let i = x; i <= X; i++) { const q = id(i, j, k); const G = [i, j, k]; for (let e = 0; e < 3; e++) { if (on[q] === 2) { if (G[e] === F0[e]) fa[e] = 1; if (G[e] === F1[e]) fb[e] = 1; } else { a[e] = Math.min(a[e], S[q * 6 + e]); b[e] = Math.max(b[e], S[q * 6 + 3 + e]); } } on[q] = 0; }
    for (let e = 0; e < 3; e++) { if (!fa[e] && a[e] < 9e8) A[e] = Math.max(A[e], a[e] - .004); if (!fb[e] && b[e] > -9e8) B[e] = Math.min(B[e], b[e] + .004); }
    out.push([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, (B[0] - A[0]) / 2, (B[1] - A[1]) / 2, (B[2] - A[2]) / 2]);
  }
  const r = { b: out, lo, hi }; cache.set(key, r); return r;
}
