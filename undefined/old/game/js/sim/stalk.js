// Brains for Boogeyman: hiders who pick a spot, hold their breath and bolt when it goes wrong, and a killer who searches the map properly.
import { dist2, wrap, clamp, PI } from './util.js';

export function stepHider(b, dt) {
  const s = b.s, m = b.m, n = b.nav, now = m.time, i = s.in, r = b.r, q = b.stalk || (b.stalk = { st: 'pick', t: 0, brave: r.next(), next: 0 }), K = m.killer, armed = m.last === s;
  i.want = 0; if (m.frozen && now < m.preT) return; const c = b.con.get(K), sees = c && c.vis, d = c ? dist2(c.x, c.z, s.x, s.z) : 99, hot = b.alert && now - b.alert.t < 2.5 ? b.alert : null;
  if (armed && K?.alive) return duel(b, dt, c, sees, d);
  // it saw me, or is about to walk into me
  if (sees) { const facing = Math.abs(wrap(Math.atan2(K.x - s.x, K.z - s.z) - K.yaw)) < .5, coming = ((s.x - K.x) * K.vx + (s.z - K.z) * K.vz) / Math.max(.5, d) > 1.5, tight = d < 6 + (1 - q.brave) * 4 || (facing && d < 13 + (1 - q.brave) * 7) || (coming && d < 11 + (1 - q.brave) * 6) || (q.st !== 'hide' && d < 24); if (tight && q.st !== 'flee') { q.st = 'flee'; q.t = 0; b.path = null; if (r.chance(.6)) m.ev('chat', s, 'spotted'); } }
  if (q.st === 'flee') {
    q.t -= dt; if (sees || (c && now - c.seenT < 1.5)) q.safe = now + 4.5; if (now > q.safe) { q.st = 'pick'; } 
    if (q.t <= 0 || !b.path) { q.t = 1.1; const kx = c ? c.x : K.x, kz = c ? c.z : K.z, kt = n.tacAt(kx, c ? c.y : 0, kz); let best = -1, bv = -1e9; for (let k = 0; k < 40; k++) { const t = r.int(0, n.m - 1), ds = dist2(n.tx[t], n.tz[t], s.x, s.z); if (ds < 7 || ds > 34) continue; const dk = dist2(n.tx[t], n.tz[t], kx, kz), a = ((n.tx[t] - s.x) * (s.x - kx) + (n.tz[t] - s.z) * (s.z - kz)) / (ds * Math.max(1, d)); const v = dk * .06 + a * 1.3 + (n.sees(kt, t) ? -1 : .6) - n.expo[t] * .8 + r.next() * .5; if (v > bv) { bv = v; best = t; } } if (best >= 0) b.go(n.t[best], 1.5); }
    b.follow(dt, 1, true); b.gazeAlong(dt); b.aimAt(b.gaze.yaw, 0, dt, .8); return;
  }
  // heard him right outside: watch that way, and slip out if he keeps coming
  if (hot && q.st === 'hide' && hot.kind !== 'mate' && !sees) { b.lookToward(hot.x, hot.y + 1.4, hot.z); q.next = now + 1.5; }
  if (sees && q.st === 'hide') { b.setGaze(K.x, K.y + 1.4, K.z); q.next = now + 1; }
  if (q.st === 'pick') { q.spot = hideSpot(b, c); if (q.spot >= 0 && b.go(n.t[q.spot], 1.2)) q.st = 'go'; else return; }
  if (q.st === 'go') { const near = c && now - c.seenT < 3 && d < 16; const quiet = near || (hot && hot.d < 12); if (b.follow(dt, 1, !quiet)) { q.st = 'hide'; q.since = now; q.pose = r.chance(.55) ? 2 : 1; q.bored = now + r.range(28, 80) * (1.4 - q.brave * .6); face(b, q); } i.want = quiet ? 1 : 0; b.gazeAlong(dt); b.aimAt(b.gaze.yaw, 0, dt, .6); return; }
  // hiding: still, low, watching the way in
  i.want = q.pose; if (hot && hot.d < 9 && now > (q.whisper || 0)) { q.whisper = now + 14; if (r.chance(.4)) m.ev('chat', s, 'near'); } if (now > q.next) { q.next = now + r.range(2, 5); face(b, q); } b.aimAt(b.gaze.yaw, b.gaze.pitch, dt, .25);
  if (now > q.bored && !(hot && hot.d < 18) && !(c && now - c.seenT < 8)) { q.st = 'pick'; }
}
function face(b, q) { const n = b.nav, s = b.s, l = n.visList[s.tac ?? n.tacAt(s.x, s.y, s.z)]; let x = 0, z = 0; for (const j of l) { const dx = n.tx[j] - s.x, dz = n.tz[j] - s.z, d = Math.hypot(dx, dz); if (d < 1.5) continue; x += dx / d; z += dz / d; } b.gaze.yaw = Math.atan2(-x, -z) + b.r.range(-.5, .5); b.gaze.pitch = 0; }
function hideSpot(b, c) {
  const n = b.nav, m = b.m, s = b.s, r = b.r; let best = -1, bv = -1e9; for (let k = 0; k < 90; k++) { const t = r.int(0, n.m - 1), ds = dist2(n.tx[t], n.tz[t], s.x, s.z); if (ds < 3 || ds > 48) continue; let v = -n.expo[t] * 3.2 + (n.clr[n.t[t]] === 0 ? .35 : 0) + r.next() * .9 - ds * .008; let near = 0; for (const o of m.soldiers) if (o !== s && o.alive && o.team === s.team) { const e = o.bot?.dest || o; if (dist2(e.x, e.z, n.tx[t], n.tz[t]) < 5) near++; } v -= near * .5; if (c && m.time - c.seenT < 12) v += Math.min(30, dist2(c.x, c.z, n.tx[t], n.tz[t])) * .05; if (v > bv) { bv = v; best = t; } } return best;
}
function duel(b, dt, c, sees, d) { // last one standing: the knife comes out
  const s = b.s, m = b.m, n = b.nav, now = m.time, i = s.in, q = b.stalk, K = m.killer; if (q.st !== 'duel') { q.st = 'duel'; q.t = 0; b.path = null; }
  if (c && now - c.seenT < 3) return knife(b, dt, c, d, .75 + q.brave * .25); q.t -= dt; if (q.t <= 0 || !b.path) { q.t = b.r.range(5, 11); const t = hideSpot(b, c); if (t >= 0) b.go(n.t[t], 1); } if (b.follow(dt, 1, false)) { i.want = 1; if (b.lookT <= 0) b.scan(false); } b.lookT -= dt; if (b.alert && now - b.alert.t < 1.5) b.lookToward(b.alert.x, b.alert.y + 1.2, b.alert.z); b.aimAt(b.gaze.yaw, b.gaze.pitch, dt, .7);
}
// Closing in with a blade: sprint, then weave and time the lunge.
function knife(b, dt, c, d, aggr) {
  const s = b.s, m = b.m, n = b.nav, now = m.time, i = s.in, r = b.r; i.want = 0; const e = c.e, foeArmed = e.g.id === 'blade'; b.aimTarget(c, dt); const line = c.vis && n.straight(s.x, s.y, s.z, c.x, c.y, c.z);
  if (!line) { b.kt = (b.kt || 0) - dt; if (b.kt <= 0 || !b.path) { b.kt = .35; b.go(n.nodeAt(c.x + c.vx * .5, c.y, c.z + c.vz * .5), 0); } b.follow(dt, 1, true); if (!c.vis) { b.gazeAlong(dt); b.aimAt(b.gaze.yaw, 0, dt, 1); } return; }
  if (foeArmed && d < 6 && d > 2.5) { if (!b.wv || now > b.wv.t) b.wv = { t: now + r.range(.25, .6), side: r.chance(.5) ? 1 : -1, in: r.chance(aggr * .7) }; const fx = (c.x - s.x) / d, fz = (c.z - s.z) / d, k = b.wv.in ? 1 : -.25; b.moveDir(fx * k - fz * b.wv.side * .8, fz * k + fx * b.wv.side * .8, 1); }
  else { b.moveDir(c.x + c.vx * .15 - s.x, c.z + c.vz * .15 - s.z, 1); i.sprint = d > 3; }
  if (d < 2.55 && s.meleeT <= 0 && b.want < .45 && now - c.firstT > b.k.react * .7 && (!foeArmed || r.chance(dt * 9))) i.melee = true;
}
// Who to go after: the one he can reach soonest, not the one he started on. A long chase gets less and less interesting, and somebody who gets away is left alone for a while
function prey(b, q) {
  const s = b.s, n = b.nav, now = b.m.time; let best = null, bv = 1e9, cur = null, cv = 1e9; q.bored ||= new Map();
  for (const c of b.con.values()) { const age = now - c.seenT; if (!c.e.alive || (!c.vis && age > 3.2)) continue; const d = dist2(c.x, c.z, s.x, s.z), l = Math.max(.5, d), run = ((c.x - s.x) * c.vx + (c.z - s.z) * c.vz) / l, turn = Math.abs(wrap(Math.atan2(s.x - c.x, s.z - c.z) - s.yaw));
    let v = d + Math.max(0, run) * 1.7 + turn * .9 + (c.vis ? 0 : 5 + age * 3) + Math.abs(c.y - s.y) * 2 - (c.e.stance ? 2 : 0); if (c.vis && !n.straight(s.x, s.y, s.z, c.x, c.y, c.z)) v += 3; if (c.e === q.on && q.st === 'chase') v += Math.max(0, now - (q.from ?? now) - 4) * 2.2; if ((q.bored.get(c.e) || 0) > now && d > 5) v += 14;
    if (c.e === q.on) { cur = c; cv = v; } if (v < bv) { bv = v; best = c; } }
  if (cur && best !== cur && bv > cv - 2) best = cur; // do not dither between two
  if (best && best === cur && q.st === 'chase' && now - q.from > 9 && dist2(best.x, best.z, s.x, s.z) > 6 && !b.m.last) { q.bored.set(best.e, now + 6); b.con.delete(best.e); q.on = null; b.path = null; q.t = 0; return null; }
  if (best && best.e !== q.on) { if (q.on) q.bored.set(q.on, now + 5); q.from = now; q.on = best.e; } else if (best && best.e === q.on && q.st !== 'chase') q.from = now; if (!best) q.on = null; return best;
}
export function stepKiller(b, dt) {
  const s = b.s, m = b.m, n = b.nav, now = m.time, i = s.in, r = b.r, it = m.intel[s.team]; i.want = 0; if (m.frozen || m.mode.hold(m, s)) return; const q = b.stalk || (b.stalk = { t: 0 }), c = prey(b, q);
  if (c && now - c.seenT < 3.2) { q.st = 'chase'; q.on = c.e; return knife(b, dt, c, dist2(c.x, c.z, s.x, s.z), 1); }
  const a = b.alert; if (a && !a.used && now - a.t < 2) { a.used = true; if (b.go(n.nodeAt(a.x, a.y, a.z), 0)) { q.st = 'check'; q.t = 5; } }
  q.t -= dt; if (!b.path || q.t <= 0) { // search where they most likely are, near first
    let best = -1, bv = -1; for (let t = 0; t < n.m; t++) { let v = it.occ[t]; if (v < .002) continue; for (const j of n.adj[t]) v += it.occ[j]; const d = dist2(n.tx[t], n.tz[t], s.x, s.z); v = v / (6 + d) * r.range(.7, 1.3); if (v > bv) { bv = v; best = t; } } if (best >= 0) b.go(n.t[best], 0); q.st = 'search'; q.t = 9; }
  const near = it.occ[s.tac ?? 0] + (n.adj[s.tac ?? 0] || []).reduce((z, j) => z + it.occ[j], 0) > .12; if (b.follow(dt, 1, !near)) { b.path = null; q.look = now + .8; }
  b.lookT -= dt; if (b.lookT <= 0) b.scan(near ? false : true); if (s.sprinting) b.gazeAlong(dt); b.aimAt(b.gaze.yaw, b.gaze.pitch - (near ? .12 : 0), dt, near ? .8 : .6);
}
