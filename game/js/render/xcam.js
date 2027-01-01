// Xeno's camera. Low and close while he strolls, so he stands tall in it. It wants whoever he is looking at in the picture too.
// When he runs it gets left behind and has to catch up, when he steps it loses him for a moment, and when he has hold of somebody it goes round them.
import { clamp, damp, lerp, wrap } from '../sim/util.js'; import { BULLET } from '../sim/world.js';
const SHOT = { // how far, how much to the side, how high the point is that it looks at, how much it looks up, field of view, and how hard it follows
  still: { d: 2.75, s: .7, h: 1.27, t: .035, f: -5, w: 7 }, stroll: { d: 3.1, s: .62, h: 1.2, t: .04, f: -3, w: 8 }, ease: { d: 2.35, s: .78, h: 1.38, t: .0, f: -9, w: 9 }, run: { d: 3.0, s: .3, h: 1.0, t: .05, f: 12, w: 13 }, air: { d: 3.4, s: .35, h: 1.0, t: .06, f: 7, w: 10 }, fight: { d: 3.15, s: .8, h: 1.1, t: .02, f: -2, w: 9 }, one: { d: 2.25, s: .74, h: 1.43, t: 0, f: -9, w: 11 }, gun: { d: 2.2, s: .72, h: 1.42, t: 0, f: -8, w: 12 } };
const which = (s, q) => q ? q.k === 'xone' ? 'one' : q.k === 'xgun' ? 'gun' : q.k === 'xstep' ? 'run' : 'fight' : !s.grounded && s.time9 > .12 ? 'air' : s.sprinting ? 'run' : s.xOn ? 'ease' : s.moving > .4 ? 'stroll' : 'still';
// G: the game, p: him as he is drawn, c: the camera. Returns false when there is no room behind him at all
export function xcam(G, p, c, vb, dt) {
  const h = G.h, m = G.m, W = m.world, q = h.cq, now = m.time; let K = G.xk; const yaw = G.cy ?? h.aimYaw, pit = G.cp ?? h.aimPitch; h.time9 = h.grounded ? 0 : (h.time9 || 0) + dt; const S = SHOT[which(h, q)];
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw); if (!K || Math.hypot(K.x - p.x, K.y - p.y, K.z - p.z) > 11 || K.life !== h.lives) K = G.xk = { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, d: S.d, s: S.s, h: S.h, t: S.t, f: S.f, w: S.w, r: 0, o: 0, F: 1, a: yaw, sd: 1, life: h.lives, e: 0, ex: 0, ez: 0, still: 0 };
  const run = S === SHOT.run, k = run ? 7 : q ? 8 : 3.4; for (const n of ['d', 's', 'h', 't', 'f']) K[n] = damp(K[n], S[n], n === 'f' && run ? 10 : k, dt); K.w = damp(K.w, q?.k === 'xstep' ? 5 : S.w, 12, dt);
  // the point it follows hangs on a spring, a little loose: it overshoots when he stops dead
  for (let n = Math.max(1, Math.ceil(dt / .012)), i = 0, d = dt / n; i < n; i++) { const a = K.w * K.w, b = 2 * .78 * K.w; K.vx += ((p.x - K.x) * a - (K.vx - p.vx * (run ? .8 : .55)) * b) * d; K.vz += ((p.z - K.z) * a - (K.vz - p.vz * (run ? .8 : .55)) * b) * d; K.vy += ((p.y - K.y) * 90 - K.vy * 16) * d; K.x += K.vx * d; K.y += K.vy * d; K.z += K.vz * d; } { const x = p.x - K.x, z = p.z - K.z, l = Math.hypot(x, z); if (l > 4.2) { K.x += x / l * (l - 4.2); K.z += z / l * (l - 4.2); } }
  // the other one. Somebody in front of him and near gets a place in the picture
  const o = q && q.o && q.o !== h ? q.o : h.xo, D = o ? Math.hypot(o.x - p.x, o.z - p.z) : 99, in9 = o && D < 11 && !run && (fx * (o.x - p.x) + fz * (o.z - p.z)) / (D || 1) > .25 ? 1 - Math.max(0, D - 7) / 4 : 0; K.e = damp(K.e, in9, 3, dt); if (o && in9) { K.ex = damp(K.ex, (o.x - p.x) / (D || 1) * Math.min(1.15, D * .2), 4, dt); K.ez = damp(K.ez, (o.z - p.z) / (D || 1) * Math.min(1.15, D * .2), 4, dt); }
  // which shoulder: the one that was chosen, unless the other one stands right behind him from there
  const pref = G.set.cqSide === 'left' ? -1 : 1, lat = o && in9 > .2 ? ((o.x - p.x) * rx + (o.z - p.z) * rz) / (D || 1) : 0; if (Math.abs(lat) > .16) K.want = lat > 0 ? 1 : -1; else if (!o) K.want = pref; K.sd = damp(K.sd, K.want || pref, 3.2, dt);
  // round the two of them while he has hold of somebody
  const orb = q?.k === 'xcatch' ? .62 : q?.k === 'xgun' && !q.done ? .4 : q?.k === 'xpalm' && q.n === 3 ? .34 : 0; K.o = damp(K.o, orb * (K.want || pref), orb ? 4.2 : 2.6, dt); K.still = h.moving > .4 || q || h.xOn ? 0 : K.still + dt; const idle = Math.min(1, Math.max(0, K.still - 2.5) / 3), T = G.time;
  const ya = yaw + K.o + idle * Math.sin(T * .33) * .05, pi = clamp(pit + K.t - K.o * K.o * .1, -1.3, 1.1), cp = Math.cos(pi), gx = -Math.sin(ya) * cp, gy = Math.sin(pi), gz = -Math.cos(ya) * cp, rX = Math.cos(ya), rZ = -Math.sin(ya), far = (K.d + K.e * Math.min(.9, D * .1) - idle * .35) * (G.set.cqDist ?? 1), side = K.s * K.sd;
  const hx = p.x, hy = p.y + 1.5, hz = p.z; let X = K.x + K.ex * K.e + rX * side - gx * far, Y = K.y + K.h + idle * Math.sin(T * .47) * .02 - gy * far, Z = K.z + K.ez * K.e + rZ * side - gz * far; Y = Math.max(Y, p.y + .22);
  // never inside of something. From his head outwards, quick to come in and slow to go back out
  const ox = X - hx, oy = Y - hy, oz = Z - hz, l = Math.hypot(ox, oy, oz) || 1, a = W.ray(hx, hy, hz, ox / l, oy / l, oz / l, l + .28, BULLET)?.t ?? 1e9, b = W.ray(hx, hy, hz, ox / l, oy / l, oz / l, l + .28, 1), w = b && b.t < a && b.box?.mat === 'metal' ? b.t : a, f = w < 1e8 ? Math.max(.05, (w - .28) / l) : 1; K.F = f < K.F ? f : damp(K.F, f, 4.5, dt); X = hx + ox * K.F; Y = hy + oy * K.F; Z = hz + oz * K.F;
  // a blow that lands knocks the camera in and a little out of true, and a flash pulls it wide
  const hit = K.hit = damp(K.hit || 0, 0, 7, dt), wide = G.fovX = damp(G.fovX || 0, 0, 7, dt);
  // into the bends with it, and the ground shakes a little under a run
  const wr = dt > 0 ? wrap(h.face - K.a) / dt : 0; K.a = h.face; K.r = damp(K.r, run ? clamp(wr * .022, -.085, .085) : 0, 5, dt); const v = Math.min(1, h.moving / 13) * (run && h.grounded ? 1 : 0) * (G.set.bob ?? 1); K.b = (K.b || 0) + dt * 17;
  c.position.set(X + rX * Math.sin(K.b * .5) * .025 * v, Y + Math.sin(K.b) * .03 * v, Z + rZ * Math.sin(K.b * .5) * .025 * v); c.rotation.set(pi + Math.sin(K.b + 1) * .004 * v, ya, K.r); const sh = G.shake * G.shake * (G.set.shake ?? 1); if (sh) { c.rotation.x += (Math.random() - .5) * .04 * sh; c.rotation.y += (Math.random() - .5) * .04 * sh; } c.rotation.z += hit * .035 * (K.hs || 1); c.fov = clamp(vb + K.f - hit * 9 + wide * 11, 30, 105);
  G.ret = null; return l * K.F > .7;
}
