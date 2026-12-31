// One long jump, from the ground to a roof or down on somebody. Everything about it is settled when it starts
import { begin } from './cqc.js'; import { dist2 } from './util.js'; import { BULLET } from './world.js';
const H = 1.75;
export function arc(w, a, b, h) { let px = a.x, py = a.y + 1, pz = a.z; for (let i = 1; i <= 8; i++) { const t = i / 8, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t + h * 4 * t * (1 - t) + 1, z = a.z + (b.z - a.z) * t; if (!w.clear(px, py, pz, x, y, z, 1) || i < 8 && !w.free(x, y - .9, z, .3, 1.6)) return false; px = x; py = y; pz = z; } return true; }
// b: whose jump. p: who it is about, lo and hi: how far from them to land. perch: rather somewhere high
export function hop(b, p, lo, hi, perch) {
  const s = b.s, m = b.m, n = b.nav, w = m.world, r = b.r; if (!s.grounded || s.cq || s.mantle || !w.clear(s.x, s.y + 1.5, s.z, s.x, s.y + 3, s.z, BULLET)) return false; const L = [];
  for (let k = 0; k < 40; k++) { const t = r.int(0, n.m - 1), x = n.tx[t], y = n.ty_[t], z = n.tz[t], d = dist2(x, z, p.x, p.z), e = dist2(x, z, s.x, s.z); if (d < lo || d > hi || e < 3 || e > 15 || y - s.y > 6.5 || !m.joins(t)) continue; L.push([(perch ? -Math.max(0, y - p.y) * 3 : d) + r.next() * 4 + (perch && e < 5 ? 3 : 0), { x, y: w.floor(x, y + .3, z), z }, e]); }
  L.sort((a, c) => a[0] - c[0]); for (const [, q, e] of L.slice(0, 6)) { const h = Math.max(1.5, (q.y - s.y) * .5 + 1.2); if (!arc(w, s, q, h)) continue; s.yaw = Math.atan2(s.x - q.x, s.z - q.z); b.path = null; begin(m, s, 'leap', s, { d: .5 + e * .035 + Math.max(0, q.y - s.y) * .03, x: (q.x - s.x) / e, z: (q.z - s.z) / e, x0: s.x, y0: s.y, z0: s.z, x1: q.x, y1: q.y, z1: q.z, h, n: e > 7 ? 1 : 0 }); return true; } return false;
}
export function fly(s, q, t) { const k = Math.min(1, t / q.d); s.x = q.x0 + (q.x1 - q.x0) * k; s.z = q.z0 + (q.z1 - q.z0) * k; s.y = q.y0 + (q.y1 - q.y0) * k + q.h * 4 * k * (1 - k); s.vx = s.vz = s.vy = 0; s.grounded = k >= 1; s.airT = 0; s.stance = 0; s.eye = 1.62; s.prone = 0; s.viewY = s.y; }
