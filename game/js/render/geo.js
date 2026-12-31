// Pure geometry (no three.js): turns a map into quads with lightmap space, and offers a mesh builder for props, guns and soldiers.
export const LAYERS = ['plaster', 'brick', 'concrete', 'asphalt', 'sand', 'wood', 'planks', 'metal', 'corrug', 'tile', 'snow', 'rust', 'grass', 'dirt', 'tar', 'carpet', 'plate', 'panel', 'rock', 'emit', 'noise', 'flats', 'office'];
export const layerOf = m => Math.max(0, LAYERS.indexOf(m === 'glass' ? 'panel' : m));
// metres covered by one repeat of each texture
export const TILE = { plaster: 3.2, brick: 1.9, concrete: 3.4, asphalt: 3.2, sand: 3.4, wood: 1.6, planks: 1.8, metal: 2.2, corrug: 1.9, tile: 2.2, snow: 4, rust: 2.2, grass: 2.4, dirt: 3, tar: 3, carpet: 1.6, plate: 1.4, panel: 2.6, rock: 2.6, emit: 1.6, noise: 4, flats: 14, office: 14 };
export const LM = 1024;

export function hex(c) { if (Array.isArray(c)) return c; if (c && c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]; const n = parseInt((c || '#ffffff').slice(1), 16), f = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return [f(n >> 16 & 255), f(n >> 8 & 255), f(n & 255)]; }

// Every visible face of every box and patch, with a rectangle in the lightmap.
export function mapQuads(map) {
  const out = [], W = map.world, S = map.size;
  const g = { x: 0, z: 0, hx: S.x / 2 + 26, hz: S.z / 2 + 26 };
  // ground: fine tiles inside the play area share the lightmap, the skirt outside does not need it
  const push = (c, n, mat, tint, uv, res = 1) => out.push({ c, n, mat, tint: hex(tint), uv, res, w: 0, h: 0 });
  if (!map.deep) push([[-S.x / 2, 0, S.z / 2], [S.x / 2, 0, S.z / 2], [S.x / 2, 0, -S.z / 2], [-S.x / 2, 0, -S.z / 2]], [0, 1, 0], map.ground, map.groundTint || '#ffffff', 1, 1.15);
  for (const q of map.quads) { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), P = (a, b) => [q.x + a * c + b * s, q.y, q.z - a * s + b * c]; push([P(-q.hx, q.hz), P(q.hx, q.hz), P(q.hx, -q.hz), P(-q.hx, -q.hz)], [0, 1, 0], q.mat, q.tint, q.uv || 1, 1.15); }
  for (const b of map.boxes) {
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw), P = (a, y, d) => [b.x + a * c + d * s, y, b.z - a * s + d * c], N = (a, d) => [a * c + d * s, 0, -a * s + d * c], X = b.hx, Z = b.hz, y0 = b.y0, a = b.y1, e = b.y1b; const thin = Math.min(X * 2, Z * 2, Math.max(a, e) - y0) < .12 ? .7 : b.res || 1;
    const F = (cn, n, u) => push(cn, n, b.mat, b.tint, b.uv || 1, thin);
    F([P(-X, a, Z), P(X, e, Z), P(X, e, -Z), P(-X, a, -Z)], a === e ? [0, 1, 0] : (() => { const k = (e - a) / (2 * X), l = Math.hypot(k, 1), h = N(-k / l, 0); return [h[0], 1 / l, h[2]]; })());
    if (y0 > .3) F([P(-X, y0, -Z), P(X, y0, -Z), P(X, y0, Z), P(-X, y0, Z)], [0, -1, 0]);
    F([P(-X, y0, Z), P(X, y0, Z), P(X, e, Z), P(-X, a, Z)], N(0, 1)); F([P(X, y0, -Z), P(-X, y0, -Z), P(-X, a, -Z), P(X, e, -Z)], N(0, -1));
    F([P(X, y0, Z), P(X, y0, -Z), P(X, e, -Z), P(X, e, Z)], N(1, 0)); F([P(-X, y0, -Z), P(-X, y0, Z), P(-X, a, Z), P(-X, a, -Z)], N(-1, 0));
  }
  const L = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  for (const q of out) { q.w = Math.max(L(q.c[0], q.c[1]), L(q.c[3], q.c[2])); q.h = Math.max(L(q.c[0], q.c[3]), L(q.c[1], q.c[2])); }
  // drop faces buried in solid boxes (all sample points inside something)
  const inside = (x, y, z) => { for (const b of W.gather(x, z, .01)) if ((b.flags & 2) && b.tag !== 'thin' && y > b.y0 + .004 && y < W.topAt(b, x, z) - .004 && W.over(b, x, z, 0)) return true; return false; };
  const at = l => S.x > 500 && l > 5 ? [.02, ...Array(Math.ceil(l / 1.5)).keys()].map((i, _, a) => i < 1 && i > 0 ? .02 : Math.min(.98, (i + .5) / (a.length - 1))) : [.04, .5, .96]; // on a huge map long faces can show in one spot only
  const keep = out.filter(q => { if (q.w < .01 || q.h < .01) return false; for (const u of at(q.w)) for (const v of at(q.h)) { const p = lerpQ(q, u, v); if (!inside(p[0] + q.n[0] * .012, p[1] + q.n[1] * .012, p[2] + q.n[2] * .012)) return true; } return false; });
  apart(keep, S.x > 500);
  // pack into the atlas, shrinking resolution until it fits
  const N = map.lm || LM; for (const q of keep) q.lm = N; for (let d = 9; d > 1; d *= .94) if (pack(keep, d, N)) { keep.density = d; break; }
  return keep;
}
// Two faces in the same plane fight over the same pixels and flicker. The one meant to be on top (the higher one, or else the smaller one) comes out a few millimetres.
const clip = (S, C) => { let o = S; for (let i = 0; i < C.length && o.length; i++) { const a = C[i], b = C[(i + 1) % C.length], s = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), n = []; for (let j = 0; j < o.length; j++) { const p = o[j], q = o[(j + 1) % o.length], u = s(p), v = s(q); if (u >= 0) n.push(p); if (u >= 0 !== v >= 0) { const t = u / (u - v); n.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } o = n; } return o; };
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function flatOf(n, c) { const u = Math.abs(n[1]) > .7 ? [1, 0, 0] : [0, 1, 0], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], p = c.map(q => [dot(q, u), dot(q, v)]); return { p: area(p) < 0 ? p.reverse() : p, u, v }; }
export const shared = (a, b) => { const I = clip(a, b); return I.length > 2 ? { a: Math.abs(area(I)), p: I } : null; };
function apart(Q, far) {
  const G = new Map(); for (const q of Q) { const k = q.n.map(v => Math.round(v * 50)).join(); q.d = dot(q.n, q.c[0]); (G.get(k) || G.set(k, []).get(k)).push(q); }
  for (const L of G.values()) { if (L.length < 2) continue; for (const q of L) { q.f = flatOf(L[0].n, q.c).p; q.bb = [Infinity, Infinity, -Infinity, -Infinity]; for (const [x, y] of q.f) { q.bb[0] = Math.min(q.bb[0], x); q.bb[1] = Math.min(q.bb[1], y); q.bb[2] = Math.max(q.bb[2], x); q.bb[3] = Math.max(q.bb[3], y); } q.d0 = q.d; }
    L.sort((a, b) => Math.abs(a.d - b.d) > .0004 ? a.d - b.d : b.w * b.h - a.w * a.h); const gap = far ? L[0].n[1] > .9 ? .009 : .02 : L[0].n[1] > .9 ? .006 : .003; // where you can see 300 metres, a few millimetres are not enough
    for (let i = 1; i < L.length; i++) { const q = L[i]; let d = q.d; for (let j = i - 1; j >= 0 && q.d0 - L[j].d0 < (far ? .05 : .03); j--) { const o = L[j]; if (d - o.d > gap - .0005 || o.d - d > gap || q.bb[0] >= o.bb[2] - .002 || q.bb[2] <= o.bb[0] + .002 || q.bb[1] >= o.bb[3] - .002 || q.bb[3] <= o.bb[1] + .002) continue; if ((shared(q.f, o.f)?.a || 0) > .002) { d = o.d + gap; j = i; } } if (d > q.d) { const k = d - q.d; q.c = q.c.map(p => p.map((v, i) => v + q.n[i] * k)); q.d = d; } } }
  for (const q of Q) { delete q.f; delete q.bb; delete q.d0; delete q.d; }
}
// The same inside one model: a label on a box, a disc in a tyre, two plates that end level. Works on whatever was built since triangle i0. Returns how many faces had to move.
export function settle(m, i0 = 0, gap = .004, least = .0004) {
  const P = m.p, I = m.i, n = (I.length - i0) / 3 | 0; if (n < 2) return 0; const up = new Int32Array(n).map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, N = new Float64Array(n * 3), A = new Float64Array(n), v0 = i0 ? I.reduce((a, v, i) => i < i0 || a < v ? a : v, Infinity) : 0, nv = P.length / 3 - v0, at = new Int32Array(nv).fill(-1), use = new Int32Array(nv).fill(-2);
  for (let t = 0; t < n; t++) { const [a, b, c] = [I[i0 + t * 3] * 3, I[i0 + t * 3 + 1] * 3, I[i0 + t * 3 + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z); A[t] = l / 2; if (l < 1e-12) continue; N[t * 3] = x / l; N[t * 3 + 1] = y / l; N[t * 3 + 2] = z / l; for (let k = 0; k < 3; k++) { const v = I[i0 + t * 3 + k] - v0, o = at[v]; if (o < 0) at[v] = t; else if (N[o * 3] * N[t * 3] + N[o * 3 + 1] * N[t * 3 + 1] + N[o * 3 + 2] * N[t * 3 + 2] > .9998) up[root(t)] = root(o); } }
  const F = new Map(); for (let t = 0; t < n; t++) { if (A[t] < 1e-12) continue; const r = root(t); let f = F.get(r); if (!f) F.set(r, f = { T: [], a: 0, r, n: [N[r * 3], N[r * 3 + 1], N[r * 3 + 2]] }); f.T.push(t); f.a += A[t]; for (let k = 0; k < 3; k++) { const v = I[i0 + t * 3 + k] - v0, u = use[v]; if (u === -2) use[v] = r; else if (u !== r) use[v] = -1; } }
  const G = new Map(); let moved = 0; for (const f of F.values()) { if (f.a < least) continue; const v = I[i0 + f.T[0] * 3]; f.d = f.d0 = f.n[0] * P[v * 3] + f.n[1] * P[v * 3 + 1] + f.n[2] * P[v * 3 + 2]; f.b = m.b[v]; f.o = I[i0 + f.T[0] * 3]; const k = ((Math.round(f.n[0] * 40) + 41) * 128 + Math.round(f.n[1] * 40) + 41) * 128 + Math.round(f.n[2] * 40) + 41 + f.b * 2097152; (G.get(k) || G.set(k, []).get(k)).push(f); }
  for (const L of G.values()) { if (L.length < 2) continue; L.sort((a, b) => Math.abs(a.d - b.d) > gap * .1 ? a.d - b.d : b.a > a.a * 1.02 ? 1 : a.a > b.a * 1.02 ? -1 : a.o - b.o);
    for (let i = 1; i < L.length; i++) { const q = L[i]; let d = q.d; for (let j = i - 1; j >= 0 && q.d0 - L[j].d0 < gap * 5; j--) { const o = L[j]; if (d - o.d > gap * .9 || o.d - d > gap || q.n[0] * o.n[0] + q.n[1] * o.n[1] + q.n[2] * o.n[2] < .9998) continue; if (!cover(m, i0, q, o, L[0].n, least)) continue; d = o.d + gap; j = i; }
      if (d > q.d) { const k = d - q.d, V = new Set(); for (const t of q.T) for (let c = 0; c < 3; c++) V.add(I[i0 + t * 3 + c]); let own = true; for (const v of V) if (v - v0 < nv && use[v - v0] === -1) own = false; if (!own) { const W = new Map(); for (const v of V) { const w = P.length / 3; W.set(v, w); for (const [f, c] of [['p', 3], ['n', 3], ['uv', 2], ['c', 3], ['l', 1], ['lm', 2], ['b', 1], ['g', 1]]) for (let e = 0; e < c; e++) m[f].push(m[f][v * c + e]); } for (const t of q.T) for (let c = 0; c < 3; c++) I[i0 + t * 3 + c] = W.get(I[i0 + t * 3 + c]); V.clear(); for (const w of W.values()) V.add(w); } for (const v of V) for (let c = 0; c < 3; c++) P[v * 3 + c] += q.n[c] * k; q.d = d; moved++; } } }
  return moved;
}
function cover(m, i0, a, b, n, least) { const T = f => f.F ||= f.T.map(t => { const p = flatOf(n, [0, 1, 2].map(k => { const v = m.i[i0 + t * 3 + k] * 3; return [m.p[v], m.p[v + 1], m.p[v + 2]]; })).p; return { p, x0: Math.min(p[0][0], p[1][0], p[2][0]), x1: Math.max(p[0][0], p[1][0], p[2][0]), y0: Math.min(p[0][1], p[1][1], p[2][1]), y1: Math.max(p[0][1], p[1][1], p[2][1]) }; }); let s = 0; for (const x of T(a)) for (const y of T(b)) { if (x.x0 >= y.x1 || y.x0 >= x.x1 || x.y0 >= y.y1 || y.y0 >= x.y1) continue; s += shared(x.p, y.p)?.a || 0; if (s > least) return true; } return false; }
export function lerpQ(q, u, v) { const [a, b, c, d] = q.c, o = [0, 0, 0]; for (let i = 0; i < 3; i++) o[i] = (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v; return o; }
function pack(qs, d, LM) {
  for (const q of qs) { q.tw = Math.max(2, Math.min(LM - 4, Math.ceil(q.w * d * q.res))); q.th = Math.max(2, Math.min(LM - 4, Math.ceil(q.h * d * q.res))); q.flip = q.th > q.tw; }
  const l = qs.slice().sort((a, b) => Math.min(b.tw, b.th) - Math.min(a.tw, a.th)); let x = 1, y = 1, row = 0;
  for (const q of l) { const w = (q.flip ? q.th : q.tw) + 2, h = (q.flip ? q.tw : q.th) + 2; if (x + w > LM) { x = 1; y += row; row = 0; } if (y + h > LM) return false; q.lx = x; q.ly = y; x += w; row = Math.max(row, h); }
  return true;
}
// lightmap position (0..1) for a point u,v on a quad
export function lmUV(q, u, v) { const LM = q.lm, s = u * (q.tw - 1) + .5, t = v * (q.th - 1) + .5; return q.flip ? [(q.lx + t) / LM, (q.ly + s) / LM] : [(q.lx + s) / LM, (q.ly + t) / LM]; }

// ---------- mesh builder ----------
// Vertices carry: position, normal, uv (metres / tile), colour, texture layer, lightmap uv (or -1) and a bone index for characters.
export class Mesh {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.l = []; this.lm = []; this.i = []; this.b = []; this.g = []; this.M = [[1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]]; this.col = [1, 1, 1]; this.layer = 0; this.tile = 2; this.bone = 0; this.glow = 0; }
  get m() { return this.M[this.M.length - 1]; }
  // transform stack: translate then rotate (degrees, applied y, x, z)
  at(x, y, z, fn, ry = 0, rx = 0, rz = 0, s = 1) {
    const R = Math.PI / 180, a = Math.cos(ry * R), b = Math.sin(ry * R), c = Math.cos(rx * R), d = Math.sin(rx * R), e = Math.cos(rz * R), f = Math.sin(rz * R), sx = Array.isArray(s) ? s[0] : s, sy = Array.isArray(s) ? s[1] : s, sz = Array.isArray(s) ? s[2] : s;
    const r = [(a * e + b * d * f) * sx, (-a * f + b * d * e) * sy, b * c * sz, c * f * sx, c * e * sy, -d * sz, (-b * e + a * d * f) * sx, (b * f + a * d * e) * sy, a * c * sz], m = this.m, o = new Array(12);
    for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) o[i * 3 + j] = m[i * 3] * r[j] + m[i * 3 + 1] * r[3 + j] + m[i * 3 + 2] * r[6 + j]; o[9 + i] = m[i * 3] * x + m[i * 3 + 1] * y + m[i * 3 + 2] * z + m[9 + i]; }
    this.M.push(o); fn(this); this.M.pop(); return this;
  }
  mat(layer, tint, tile) { this.layer = typeof layer === 'string' ? layerOf(layer) : layer; if (tint) this.col = hex(tint); this.tile = tile || TILE[layer] || 2; return this; }
  v(x, y, z, nx, ny, nz, u, w) { const m = this.m; this.p.push(m[0] * x + m[1] * y + m[2] * z + m[9], m[3] * x + m[4] * y + m[5] * z + m[10], m[6] * x + m[7] * y + m[8] * z + m[11]); let a = m[0] * nx + m[1] * ny + m[2] * nz, b = m[3] * nx + m[4] * ny + m[5] * nz, c = m[6] * nx + m[7] * ny + m[8] * nz; const l = Math.hypot(a, b, c) || 1; this.n.push(a / l, b / l, c / l); this.uv.push(u / this.tile, w / this.tile); this.c.push(this.col[0], this.col[1], this.col[2]); this.l.push(this.layer); this.lm.push(-1, -1); this.b.push(this.bone); this.g.push(this.glow); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d, n, uvs) { const u = uvs || [[0, 0], [1, 0], [1, 1], [0, 1]], k = [a, b, c, d].map((q, i) => this.v(q[0], q[1], q[2], n[0], n[1], n[2], u[i][0], u[i][1])); this.tri(k[0], k[1], k[2]); this.tri(k[0], k[2], k[3]); }
  flat(pts, uvs) { // flat polygon with its own normal
    const [a, b, c] = pts, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1; n = n.map(q => q / l); const ax = Math.abs(n[1]) > .7 ? [0, 2] : Math.abs(n[0]) > .7 ? [2, 1] : [0, 1]; const k = pts.map((p, i) => this.v(p[0], p[1], p[2], n[0], n[1], n[2], uvs ? uvs[i][0] : p[ax[0]], uvs ? uvs[i][1] : p[ax[1]])); for (let i = 2; i < k.length; i++) this.tri(k[0], k[i - 1], k[i]);
  }
  // box centred on x,z with base at y; bevel cuts the edges so light catches them. t shrinks the top.
  box(x, y, z, w, h, d, bv = 0, t = 1) {
    if (Mesh.low) bv = 0;
    const X = w / 2, Z = d / 2; if (bv <= 0) { const T = t, f = (a, b, c, e) => this.flat([a, b, c, e]); const p = (i, j, k) => [x + i * X * (j ? T : 1), y + j * h, z + k * Z * (j ? T : 1)]; f(p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1)); f(p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1)); f(p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1)); f(p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1)); f(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)); f(p(-1, 0, -1), p(1, 0, -1), p(1, 0, 1), p(-1, 0, 1)); return this; }
    bv = Math.min(bv, X * .98, Z * .98, h * .49); const ring = (yy, k, ins) => { const a = (X * k) - ins, b = (Z * k) - ins, c = Math.max(0, bv - ins * .6); return [[-a + c, yy, b], [a - c, yy, b], [a, yy, b - c], [a, yy, -b + c], [a - c, yy, -b], [-a + c, yy, -b], [-a, yy, -b + c], [-a, yy, b - c]].map(p => [p[0] + x, p[1], p[2] + z]); };
    const r0 = ring(y, 1, bv * .7), r1 = ring(y + bv, 1, 0), r2 = ring(y + h - bv, t, 0), r3 = ring(y + h, t, bv * .7); for (const [a, b] of [[r0, r1], [r1, r2], [r2, r3]]) for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; this.flat([a[i], a[j], b[j], b[i]]); } this.flat(r3); this.flat(r0.slice().reverse()); return this;
  }
  // tube along y (or give axis), radii r0 at the bottom, r1 at the top
  cyl(x, y, z, r0, h, n = 12, r1 = r0, caps = 3, smooth = true) {
    if (Mesh.low) { n = Math.max(4, n >> 1); if (r0 < .012 && r1 < .012 && h < .06) return this; }
    const R = []; for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2; R.push([Math.cos(a), Math.sin(a)]); } const sl = (r0 - r1) / (h || 1), circ = Math.PI * 2 * Math.max(r0, r1);
    for (let k = 0; k < n; k++) { const [a, b] = R[k], [c, d] = R[k + 1], m = [(a + c) / 2, (b + d) / 2]; const N = smooth ? [[a, sl, b], [c, sl, d]] : [[m[0], sl, m[1]], [m[0], sl, m[1]]]; const i = [this.v(x + a * r0, y, z + b * r0, ...N[0], k / n * circ, 0), this.v(x + c * r0, y, z + d * r0, ...N[1], (k + 1) / n * circ, 0), this.v(x + c * r1, y + h, z + d * r1, ...N[1], (k + 1) / n * circ, h), this.v(x + a * r1, y + h, z + b * r1, ...N[0], k / n * circ, h)]; this.tri(i[0], i[2], i[1]); this.tri(i[0], i[3], i[2]); }
    if (caps & 1 && r1 > .001) this.flat(R.slice(0, n).map(([a, b]) => [x + a * r1, y + h, z + b * r1]).reverse()); if (caps & 2 && r0 > .001) this.flat(R.slice(0, n).map(([a, b]) => [x + a * r0, y, z + b * r0])); return this;
  }
  // rod between two points
  rod(a, b, r, n = 8, r1 = r) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d); if (L < 1e-5) return this; const ry = Math.atan2(d[0], d[2]) * 180 / Math.PI, rx = Math.acos(Math.max(-1, Math.min(1, d[1] / L))) * 180 / Math.PI; return this.at(a[0], a[1], a[2], m => m.cyl(0, 0, 0, r, L, n, r1), ry, rx); }
  // ball or squashed ball
  ball(x, y, z, rx, ry = rx, rz = rx, n = 12, m = 8, from = 0, to = 1) { if (Mesh.low) { n = Math.max(5, n >> 1); m = Math.max(3, m >> 1); } const id = []; for (let j = 0; j <= m; j++) { const t = (from + (to - from) * j / m) * Math.PI; for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, sx = Math.sin(t) * Math.cos(a), sy = Math.cos(t), sz = Math.sin(t) * Math.sin(a); id.push(this.v(x + sx * rx, y + sy * ry, z + sz * rz, sx / rx, sy / ry, sz / rz, k / n * rx * 6, t * ry)); } } for (let j = 0; j < m; j++) for (let k = 0; k < n; k++) { const a = j * (n + 1) + k, b = a + 1, c = a + n + 1, d = c + 1; this.tri(id[a], id[b], id[c]); this.tri(id[b], id[d], id[c]); } return this; }
  // outline in the x (forward) / y plane, extruded across z with softened edges. This is what guns are cut from.
  ext(pts, w, bv = .003, z = 0) {
    let A = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; } if (A < 0) pts = pts.slice().reverse(); const n = pts.length, ins = pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; let ux = p[0] - a[0], uy = p[1] - a[1], vx = b[0] - p[0], vy = b[1] - p[1]; const l = Math.hypot(ux, uy) || 1, k = Math.hypot(vx, vy) || 1; ux /= l; uy /= l; vx /= k; vy /= k; let nx = -(uy + vy), ny = ux + vx; const q = Math.hypot(nx, ny) || 1; nx /= q; ny /= q; const c = Math.max(.45, nx * -uy + ny * ux); return [p[0] + nx * bv / c, p[1] + ny * bv / c]; });
    const h = w / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = pts[i], b = pts[j], c = ins[i], d = ins[j]; this.flat([[a[0], a[1], z + h - bv], [a[0], a[1], z - h + bv], [b[0], b[1], z - h + bv], [b[0], b[1], z + h - bv]]); if (bv > 0) { this.flat([[a[0], a[1], z + h - bv], [b[0], b[1], z + h - bv], [d[0], d[1], z + h], [c[0], c[1], z + h]]); this.flat([[b[0], b[1], z - h + bv], [a[0], a[1], z - h + bv], [c[0], c[1], z - h], [d[0], d[1], z - h]]); } }
    const T = earcut(ins); for (const s of [1, -1]) { const k = ins.map(p => this.v(p[0], p[1], z + s * h, 0, 0, s, p[0], p[1])); for (const [a, b, c] of T) s > 0 ? this.tri(k[a], k[b], k[c]) : this.tri(k[a], k[c], k[b]); } return this;
  }
  // Smooth body through rings [y, rx, rz, cx, cz, squareness]; squareness 2 is round, 4 is boxy.
  loft(R, n = 14, caps = 3) {
    if (Mesh.low) n = Math.max(6, n >> 1);
    const id = [], sg = Math.sign, P = R.map(r => { const o = []; for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / (r[5] || 2.4); o.push([(r[3] || 0) + sg(c) * Math.pow(Math.abs(c), e) * r[1], r[0], (r[4] || 0) + sg(s) * Math.pow(Math.abs(s), e) * r[2]]); } return o; }), up = R[R.length - 1][0] >= R[0][0] ? 1 : -1;
    for (let j = 0; j < R.length; j++) for (let k = 0; k <= n; k++) { const a = P[j][k === 0 ? n - 1 : k - 1], b = P[j][k === n ? 1 : k + 1], c = P[Math.max(0, j - 1)][k], d = P[Math.min(R.length - 1, j + 1)][k], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; let N = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]; if (up < 0) N = N.map(q => -q); if (Math.hypot(...N) < 1e-9) N = [0, j ? up : -up, 0]; const q = P[j][k]; id.push(this.v(q[0], q[1], q[2], N[0], N[1], N[2], k / n * (R[j][1] + R[j][2]) * 3.1, q[1])); }
    for (let j = 0; j < R.length - 1; j++) for (let k = 0; k < n; k++) { const a = j * (n + 1) + k, b = a + 1, c = a + n + 1, d = c + 1; if (up > 0) { this.tri(id[a], id[c], id[b]); this.tri(id[b], id[c], id[d]); } else { this.tri(id[a], id[b], id[c]); this.tri(id[b], id[d], id[c]); } }
    const cap = (j, f) => { const p = P[j].slice(0, n); this.flat(f ? p.slice().reverse() : p); }; if (caps & 1) cap(R.length - 1, up > 0); if (caps & 2) cap(0, up < 0); return this;
  }
  // a finished model put down here, moved and turned like everything else
  stamp(o) { const m = this.m, k = this.p.length / 3, n = o.p.length / 3, P = o.p, N = o.n; for (let i = 0; i < n * 3; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], b = N[i + 1], c = N[i + 2]; this.p.push(m[0] * x + m[1] * y + m[2] * z + m[9], m[3] * x + m[4] * y + m[5] * z + m[10], m[6] * x + m[7] * y + m[8] * z + m[11]); this.n.push(m[0] * a + m[1] * b + m[2] * c, m[3] * a + m[4] * b + m[5] * c, m[6] * a + m[7] * b + m[8] * c); } for (const f of ['uv', 'c', 'l', 'lm', 'b', 'g']) { const t = this[f], s = o[f]; for (let i = 0; i < s.length; i++) t.push(s[i]); } for (let i = 0; i < o.i.length; i++) this.i.push(o.i[i] + k); return this; }
  add(o) { const k = this.p.length / 3; for (const f of ['p', 'n', 'uv', 'c', 'l', 'lm', 'b', 'g']) for (const v of o[f]) this[f].push(v); for (const v of o.i) this.i.push(v + k); return this; }
}
function earcut(p) { const n = p.length, idx = [...Array(n).keys()], out = []; const cr = (a, b, c) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]); let g = 0; while (idx.length > 3 && g++ < 900) { let cut = false; for (let i = 0; i < idx.length; i++) { const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length]; if (cr(a, b, c) <= 1e-12) continue; let ok = true; for (const q of idx) if (q !== a && q !== b && q !== c && cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0) { ok = false; break; } if (ok) { out.push([a, b, c]); idx.splice(i, 1); cut = true; break; } } if (!cut) { idx.splice(0, 1); } } if (idx.length === 3) out.push(idx); return out; }
