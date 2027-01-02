// The dive goes over whatever a soldier could vault: a low wall, a sill, a crate. Same limits as climbing over it by hand, so it leads nowhere new
import { clamp, smooth } from './util.js'; import { STEP } from './world.js';
const H = 1.27, A = 1.03, R = .28, FAR = 3.1, TOP = 1.4, REST = .628; // crouched height, how much room he needs in the air (as much as any vault), how wide he is there, how far ahead it may stand, how high it may be, the roll after the hands are down
// how far along the movement is, 0 to 1. Up to .27 he flies, then the hands are down. A longer dive only stretches the flight
export const beat = (t, d) => { const f = Math.max(.05, d - REST); return clamp(t < f ? .27 * t / f : .27 + (t - f) / .86, 0, 1); };
// what stands in the way, how high it is and where he comes down behind it. Off the middle of a window he shifts over a little instead of catching the frame
const SIDE = [0, .12, -.12, .24, -.24, .36, -.36], out = (w, X, Z) => X < w.minX + 3.3 || X > w.maxX - 3.3 || Z < w.minZ + 3.3 || Z > w.maxZ - 3.3;
export function probe(m, s, x, z) {
  const w = m.world; let y = s.y, a = 0; for (let d = .1; d <= FAR && !a; d += .1) { const X = s.x + x * d, Z = s.z + z * d; if (out(w, X, Z)) return null; const f = w.floor(X, y, Z, .2, STEP); if (!w.free(X, f + STEP, Z, .32, H - STEP)) a = d; else if (f < y - .7) return null; else y = f; }
  if (a) for (const e of SIDE) { const r = cross(w, s, x, z, a, y, e); if (r) return r; } return null;
}
function cross(w, s, x, z, a, y, e) {
  const at = d => { const k = e * smooth(Math.min(1, d / Math.max(.15, a))); return [s.x + x * d - z * k, s.z + z * d + x * k]; }; let over = 0, b = 0, y1 = 0;
  for (let d = .1; d < a + 1.6; d += .1) {
    const [X, Z] = at(d); if (out(w, X, Z)) return null; const f = w.floor(X, y, Z, .2, STEP), open = w.free(X, f + STEP, Z, .32, H - STEP); if (d < a - .05) { if (!open) return null; continue; }
    if (open && over > 0 && f < s.y + over - .25) { b = d; y1 = f; break; }
    const t = w.floor(X, y, Z, .3, TOP + .02); if (t > y + .3) over = Math.max(over, t - s.y); if (over > TOP || over && !w.free(X, s.y + over + .04, Z, R, A)) return null; if (!over && d > a + .35) return null;
    if (d > a + 1.5) { b = a + .5; y1 = t; const [U, V] = at(b); if (!w.free(U, t + .04, V, R, H)) return null; break; } /* too deep: he stays up there */
  }
  if (!b || over < .3 || s.bot && y1 < s.y - 1.2) return null; for (let d = 0; d <= b; d += .1) { const [X, Z] = at(d); if (!w.free(X, s.y + over + .04, Z, R, A)) return null; }
  const on = y1 > s.y + .3 && y1 > s.y + over - .25; let D = b; for (let d = b; d < b + .6; d += .1) { const [X, Z] = at(d); if (!w.free(X, y1 + STEP, Z, .32, H - STEP) || Math.abs(w.floor(X, y1, Z, .2, STEP) - y1) > (on ? .05 : STEP)) break; D = d; }
  const x0 = s.x, z0 = s.z, path = d => { const k = e * smooth(Math.min(1, d / Math.max(.15, a))); return [x0 + x * d - z * k, z0 + z * d + x * k]; }; return { a, b, D, e, at: path, over, y0: s.y, y1, on };
}
// the one who decides asks once, as the dive begins: that makes it as long as it has to be
export function over9(m, s) { const q = s.cq, o = q.over = probe(m, s, q.x, q.z); if (!o) return; o.t0 = 0; q.w = o.over; q.d = clamp(o.D / 7.6, .2322, .54) + REST; m.ev('mantle', s); }
// carried over it, on the machine that moves him. True: that was all the moving there is
export function hurdle(s, q, t) {
  if (q.over === undefined) { q.over = beat(t, q.d) < .2 ? probe(s.match, s, q.x, q.z) : null; if (q.over) { q.over.t0 = t; q.w ||= q.over.over; } } const o = q.over; if (!o) return false;
  const T = Math.max(.14, q.d - REST - o.t0), k = clamp((t - o.t0) / T, 0, 1), d = o.D * k, up = Math.max(.35, o.a - .5), dn = Math.max(up, o.b - .15), top = o.y0 + o.over + .04, u = clamp((d - dn) / Math.max(.05, o.D - dn), 0, 1), y1 = Math.max(o.y1, o.y0 - .6);
  [s.x, s.z] = o.at(d); s.y = d < up ? o.y0 + (top - o.y0) * smooth(d / up) : top + (y1 - top) * u * u; s.vx = q.x * o.D / T; s.vz = q.z * o.D / T; s.vy = 0; s.moving = Math.hypot(s.vx, s.vz); s.grounded = true; s.airT = 0; s.viewY = s.y;
  if (k >= 1) { q.over = null; if (o.y1 < y1 - .05) { s.grounded = false; s.vy = -5; } } return true;
}
