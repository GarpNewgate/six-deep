// The support hand. It is built around the part of the gun it holds: the gun is measured where the hand goes, and the fingers are laid round that.
// Everything here is in the gun's own space: x along the barrel, y up, z to the right, with the point being held at the origin.
import { geometry } from './gfx.js'; import { Mesh } from './geo.js'; import { GB } from './guns.js';
// how thick is it there? bottom, half width to each side, top
export function measure(geo, f) {
  const p = geo.attributes.position.array, b = geo.attributes.aB?.array, ix = geo.index.array, n = geo.attributes.aB?.itemSize || 1; let yb = 9, l = 0, r = 0, yt = -9; const S = [];
  for (const dx of [-.03, 0, .03]) { const X = f[0] + dx; for (let i = 0; i < ix.length; i += 3) { const a = ix[i], c = ix[i + 1], d = ix[i + 2]; if (b && Math.round(b[a * n]) === GB.MAG) continue; const x0 = p[a * 3], x1 = p[c * 3], x2 = p[d * 3]; if (Math.min(x0, x1, x2) > X || Math.max(x0, x1, x2) < X) continue; for (const [q, w] of [[a, c], [c, d], [d, a]]) { const u = p[q * 3], v = p[w * 3]; if (u > X === v > X || u === v) continue; const t = (X - u) / (v - u); S.push([p[q * 3 + 1] + (p[w * 3 + 1] - p[q * 3 + 1]) * t, p[q * 3 + 2] + (p[w * 3 + 2] - p[q * 3 + 2]) * t]); } } }
  for (const [y, z] of S) if (Math.abs(z) < .03 && y > f[1] - .03 && y < f[1] + .06) yb = Math.min(yb, y); if (yb > 8) return { yb: f[1], l: .018, r: .018, yt: f[1] + .05 };
  for (const [y, z] of S) if (y < yb + .036 && y > yb - .001) { if (z < 0) l = Math.max(l, -z); else r = Math.max(r, z); } for (const [y, z] of S) if (Math.abs(z) < .03 && y < yb + .11) yt = Math.max(yt, y); const k = v => Math.min(.036, Math.max(.012, v)); return { yb, l: k(l), r: Math.min(k(r), k(l) + .008), yt };
}
export const WRIST = q => [-.088, q.yb - .046, -q.l - .034];
const cache = new Map();
// c: glove colour. bare: skin. q: from measure()
export function foreHand(q, c, bare, bone) {
  const R = v => Math.round(v * 400) / 400, key = [R(q.yb), R(q.l), R(q.r), R(q.yt), c, bare, bone].join(); if (cache.has(key)) return cache.get(key); const m = new Mesh(); m.bone = bone; const skin = () => bare ? m.mat('plaster', c, 3) : m.mat('carpet', c, .3), W = WRIST(q), f = .0105, y0 = q.yb - f - .001, h = Math.min(.05, Math.max(.022, q.yt - q.yb)); skin();
  const chain = (P, r) => { for (let i = 1; i < P.length; i++) { m.rod(P[i - 1], P[i], r[i - 1], 8, r[i]); m.ball(P[i][0], P[i][1], P[i][2], r[i], r[i], r[i], 8, 6); } };
  // palm: four bones fanning out of the wrist to the knuckles, thick enough to read as one hand
  m.ball(W[0], W[1], W[2], .027, .026, .023, 12, 8);
  for (let i = 0; i < 4; i++) {
    const x = .034 - i * .0205, K = [x, y0 - .003, -q.l * .55], s = (i - 1.5) * .0085; chain([[W[0] + .004, W[1] + .002 - s * .3, W[2] + s], [x - .036, (W[1] + y0) / 2 - .003, (W[2] + K[2]) / 2 - .004], K], [.0165, .0158, .0118]);
    const L = [1, 1.08, 1, .84][i], tip = Math.min(h - .004, .034 * L); chain([K, [x + .002, y0, q.r * .72], [x + .003, q.yb + .008, q.r + f - .001], [x + .002, q.yb + .008 + tip * .75, q.r + f - .002]], [.0112, .0106, .01, .0088]);
  }
  // heel of the hand and the thumb, lying along the left side
  m.ball(-.05, (W[1] + y0) / 2 + .008, W[2] * .8 + .002, .031, .021, .0165, 12, 8); const ty = q.yb + Math.min(.024, h * .55); chain([[W[0] + .018, W[1] + .016, W[2] + .003], [-.036, q.yb + .001, -q.l - .017], [-.004, ty, -q.l - .0125], [.026, ty + .004, -q.l - .0105]], [.0165, .0138, .0116, .0095]);
  if (!bare) { m.mat('panel', '#3b3d3f', .5); m.at(-.012, y0 - .012, -q.l * .9 - .004, () => m.box(0, 0, 0, .06, .008, .02, .003), 0, -.7, 0); }
  const g = geometry(m); cache.set(key, g); return g;
}
