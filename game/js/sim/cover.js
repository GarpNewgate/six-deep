// Backs against the wall, and hands up. Whoever fights up close can lean against anything solid, slide along it, look around its end and step out to shoot.
// And whoever is caught from behind by a raised gun puts his hands up, for as long as the gun stays on him.
import { clamp, damp, dist2, wrap } from './util.js'; import { STEP } from './world.js'; import { begin, disarm, facing, medal, solid, spill, up } from './cqc.js';
const R = .34, OFF = .37, LEAN = .2, EYES = [1.62, 1.06, .34];
// something solid behind the back at this height?
const at = (w, x, y, z, nx, nz) => { const r = w.ray(x, y, z, -nx, 0, -nz, OFF + .16, 1); return !!r && !!r.box && (r.box.flags & 3) === 3 && !r.ny && r.nx * nx + r.nz * nz > .93; };
const tall = (w, x, y, z, nx, nz) => at(w, x, y + .7, z, nx, nz) && at(w, x, y + 1.42, z, nx, nz), low = (w, x, y, z, nx, nz) => at(w, x, y + .55, z, nx, nz) && at(w, x, y + .8, z, nx, nz);
// is there a wall that way to put your back against? n points away from it
export function wallAt(w, x, y, z, dx, dz, reach = .95) {
  const r = w.ray(x, y + .6, z, dx, 0, dz, reach, 1); if (!r || !r.box || r.ny || (r.box.flags & 3) !== 3 || r.box.tag?.startsWith?.('door:')) return null; const { nx, nz, t } = r; if (dx * nx + dz * nz > -.5) return null; const X = x + dx * t + nx * OFF, Z = z + dz * t + nz * OFF, hi = tall(w, X, y, Z, nx, nz);
  if (!hi && !low(w, X, y, Z, nx, nz) || !w.free(X, y + STEP, Z, R - .06, .7) || Math.abs(w.floor(X, y, Z, .2) - y) > .12) return null; return { nx, nz, x: X, z: Z, low: !hi };
}
export function lean(s, dx, dz) {
  if (!s.tp || !s.runs || s.dashes || s.cq || s.down || s.mantle || s.mount || s.stance === 2 || !s.grounded || s.throwing || s.planting || s.reviving || s.ride) return false; const q = wallAt(s.match.world, s.x, s.y, s.z, dx, dz); if (!q) return false;
  s.wall = { ...q, side: 0, lean: 0, out: null, off: 0, v: 0, t: s.match.time }; if (q.low) s.in.want = 1; s.sprinting = false; s.slideT = 0; s.vx = s.vz = 0; s.match.ev('lean', s); return true;
}
// a knock on the wall. Everybody near it wonders what that was
export function knock(m, s) { if (m.time - (s.knT || -9) < .35) return false; s.knT = m.time; m.ev('knock', s); m.noise(s, 16, 'knock'); return true; }

// the spot next to the wall's end from which that way is open
function edge(s, q, ax, az) {
  const w = s.match.world, tx = -q.nz, tz = q.nx, d = Math.sign(ax * tx + az * tz) || 1, T = q.low || s.stance ? low : tall; for (const k of q.side ? [q.side, -q.side] : [d, -d]) for (let o = q.side === k ? .1 : 0; o < .85; o += .12) { if (T(w, q.x + tx * k * o, s.y, q.z + tz * k * o, q.nx, q.nz)) continue; for (const e of [.26, .4, .54]) { const x = q.x + tx * k * (o + e), z = q.z + tz * k * (o + e), y = s.y + EYES[s.stance]; if (!w.free(x, s.y + STEP, z, R - .05, .7) || Math.abs(w.floor(x, s.y, z, .2) - s.y) > .3) break; if (w.clear(x, y, z, x + ax * 1.6, y, z + az * 1.6, 2)) return { x, z, k }; } break; }
  return null;
}
// true: this was the whole step. False: he is off the wall and walks like everybody else
export function against(s, dt, press, locked) {
  const q = s.wall, m = s.match, w = m.world, i = s.in, sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), ml = Math.max(1, Math.hypot(i.mx, i.mz)), X = (-sy * i.mz + cy * i.mx) / ml, Z = (-cy * i.mz - sy * i.mx) / ml, tx = -q.nz, tz = q.nx, off = () => { s.wall = null; return false; };
  if (locked || s.cq || s.down || s.ride || !s.grounded || s.planting || s.reviving || !s.tp || s.stunT > .6 || Math.hypot(s.x - q.x, s.z - q.z) > 1.4) return off(); s.sprinting = false; i.slide = false; const along = X * tx + Z * tz, away = X * q.nx + Z * q.nz, aim = i.ads && !s.g.sword && s.raiseT <= .3 && !(s.reloadT > 0), ax = -sy, az = -cy;
  if (press('jump')) { i.jump = true; if (q.low || s.stance) { s.head = Math.atan2(q.nx, q.nz); s.stance = 0; if (s.tryMantle(true)) { s.wall = null; i.want = 0; s.save(); s.common(dt); return true; } } s.wall = null; if (q.low) i.want = 0; s.head = Math.atan2(-q.nx, -q.nz); s.save(); s.common(dt); return true; }
  if (i.want === 2 || q.low && !i.want && !q.out) return off();
  // aiming: over it, around its end, or straight ahead from where he stands
  if (aim && !q.out && ax * q.nx + az * q.nz < .12) { const y = s.y + 1.62; if (q.low && w.ceiling(s.x, s.y + 1, s.z, .25) > s.y + 1.85 && w.clear(q.x, y, q.z, q.x + ax * 1.5, y - .12, q.z + az * 1.5, 2)) q.out = { x: q.x, z: q.z, k: 0, up: true }; else q.out = edge(s, q, ax, az); if (!q.out) return off(); q.off = 0; }
  if (q.out && !aim && s.ads < .45) { if (q.out.up) i.want = 1; q.out = null; q.off = 0; }
  if (q.out) { q.off = Math.hypot(i.mx, i.mz) > .6 ? q.off + dt : 0; if (q.off > .22) { if (q.out.up) i.want = 0; return off(); } } else { q.off = away > .55 && away > Math.abs(along) ? q.off + dt : 0; if (q.off > .09) { if (q.low) i.want = 0; return off(); } if (s.bot && Math.hypot(i.mx, i.mz) > .3) return off(); }
  const st = q.out?.up ? 0 : q.low ? 1 : i.want; if (st !== s.stance && (st > s.stance || s.y + 1.82 <= w.ceiling(s.x, s.y + 1.2, s.z, .28))) { s.stance = st; m.ev('stance', s); }
  let v = 0; if (!q.out && !locked && Math.abs(along) > .15 && s.reloadT <= 0) { const k = Math.sign(along), sp = Math.min(1, Math.abs(along) * 1.1) * (s.stance ? 1.15 : 1.6) * Math.min(1.1, s.fleet), T = s.stance ? low : tall, nx = q.x + tx * k * sp * dt, nz = q.z + tz * k * sp * dt; if (!T(w, nx + tx * k * R, s.y, nz + tz * k * R, q.nx, q.nz)) { if (w.free(nx + tx * k * (R + .22), s.y + STEP, nz + tz * k * (R + .22), R - .1, .7)) q.side = k; } /* the end of a wall, not the corner of a room */ else if (w.free(nx + tx * k * .03, s.y + STEP, nz + tz * k * .03, R - .06, .7) && Math.abs(w.floor(nx, s.y, nz, .2) - s.y) < .2) { q.x = nx; q.z = nz; v = k * sp; if (q.side && !(q.side === k)) q.side = 0; } if (q.side === -k) q.side = 0; if (s.stance) q.low = !tall(w, q.x, s.y, q.z, q.nx, q.nz) && s.stance === 1; }
  q.v = damp(q.v, v, 14, dt); q.lean = damp(q.lean, q.side && !q.out ? 1 : 0, 9, dt); const gx = q.out ? q.out.x : q.x + tx * q.side * q.lean * LEAN, gz = q.out ? q.out.z : q.z + tz * q.side * q.lean * LEAN, k = 1 - Math.exp(-dt * (q.out ? 13 : 16)), x0 = s.x, z0 = s.z; s.x += (gx - s.x) * k; s.z += (gz - s.z) * k; w.push(s, R, s.stance ? 1.27 : 1.8, STEP); const f = w.floor(s.x, s.y, s.z, .2, STEP); if (f < s.y - STEP) return off(); s.y = f; s.vx = tx * q.v; s.vz = tz * q.v; if (q.out) { s.vx = (s.x - x0) / Math.max(dt, .004) * .5; s.vz = (s.z - z0) / Math.max(dt, .004) * .5; } s.vy = 0; s.moving = Math.abs(q.v);
  s.viewY = damp(s.viewY, s.y, 16, dt); s.eye = damp(s.eye, EYES[s.stance], 11, dt); s.prone = damp(s.prone, 0, 9, dt); s.sprintLeft = Math.min(4.5, s.sprintLeft + dt * 1.1); if (Math.abs(q.v) > .5) { s.stepAcc += Math.abs(q.v) * dt / 1.3; if (s.stepAcc > 1) { s.stepAcc -= 1; m.footstep(s); } }
  s.actions(dt, press, locked); s.save(); s.common(dt); return true;
}
// somebody without a pad does it too: standing around with a wall behind them
export function rests(s, dt) { const i = s.in; if (Math.hypot(i.mx, i.mz) > .1 || i.ads || i.fire || s.moving > .5 || s.reviving || s.planting || i.use || s.stance === 2) { s.idT = 0; return; } s.idT = (s.idT || 0) + dt; if (s.idT > .9) { s.idT = .3; const b = s.bot, y = b.gaze?.yaw ?? s.yaw; if (b.tgt && b.con?.get(b.tgt)?.vis || i.want === 2) return; const q = wallAt(s.match.world, s.x, s.y, s.z, Math.sin(y), Math.cos(y), .9); if (q && (!q.low || i.want === 1)) lean(s, Math.sin(y), Math.cos(y)); } }

// ---------- hands up ----------
const NEVER = new Set(['alucard', 'general', 'volt', 'medium']), FAR = 5.5;
// does o have no idea, or no loaded gun, with s right there?
export function caught(m, o, s) { const b = o.bot; if (!b || o.human || o.net || solid(o) || o.big || NEVER.has(o.kind) || o.hero || b.K?.charge || o.g.shield || o.g.hands || m.time - o.hurtT < 1.2 || o.spawnT > m.time - 2) return false; const f = facing(o, s.x, s.z); return f < .2 || !o.foe && f > .2 && (o.reloadT > .7 || o.gun.mag < 1) && dist2(o.x, o.z, s.x, s.z) < 3.5; }
const on = (m, s, o) => { const x = o.x - s.x, z = o.z - s.z, d = Math.hypot(x, z); if (d > FAR || Math.abs(o.y - s.y) > 1.3) return 0; const a = Math.abs(wrap(Math.atan2(-x, -z) - s.aimYaw)); return a < Math.atan2(.62, d) && m.world.clear(s.x, s.eyeY, s.z, o.x, o.y + o.eye * .75, o.z, 2) ? 1 / (d + .1) : 0; };
export function covers(m, dt) {
  if ((m.huT = (m.huT || 0) - dt) > 0) return; m.huT = .1; const now = m.time; for (const s of m.soldiers) {
    if (!s.cqc || !s.runs || !up(s) || s.cq || s.ads < .7 || s.g.sword || s.g.hands || s.g.blade || s.g.shield || s.gun.mag < 1 || now - s.lastShotT < .5) continue; let b = null, bv = 0; for (const o of m.soldiers) if (o.team !== s.team && up(o) && (!o.cq || o.cq.k === 'hands')) { const v = on(m, s, o); if (v > bv) { bv = v; b = o; } } if (!b) continue;
    if (b.cq) { b.cq.t1 = now; b.cq.o = s; continue; } if (now < (b.huT || 0) || !caught(m, b, s)) continue; b.huT = now + 5; if (m.rng.chance(.12)) continue; begin(m, b, 'hands', s, { d: 99, t1: now }); m.noise(s, 5, 'step'); if (b.foe) m.ev('yell', b, 'hit'); if (b.huS !== b.spawnT) { b.huS = b.spawnT; medal(m, s, 'Hands up', 25); }
  }
}
// once per step for somebody with the hands up: nobody watches him, somebody hurt him, or he has had enough
export function surrender(m, s, q) { const now = m.time; if (now - q.t1 > .9 || s.hurtT > q.st || now - q.st > 14) { const o = q.o; s.cq = null; s.raiseT = Math.max(s.raiseT, .35); const b = s.bot; if (b && o && up(o)) b.alert = { x: o.x, y: o.y, z: o.z, t: now, w: 3, d: dist2(o.x, o.z, s.x, s.z), kind: 'hurt', hot: now + .7 }; } }
export const near = (m, s) => { let b = null, d = 1.9; for (const o of m.soldiers) if (o.cq?.k === 'hands' && o.team !== s.team && up(o) && Math.abs(o.y - s.y) < .8) { const v = dist2(o.x, o.z, s.x, s.z); if (v < d) { d = v; b = o; } } return b; };
// a look through the pockets: ammo, a grenade, what he knows, and he has no gun any more
export function frisked(m, s, v) {
  if (!up(v) || v.cq?.k !== 'hands') return; v.cq.n = 1; v.cq.t1 = m.time; for (const G of s.guns) G.spare = Math.min(Math.max(G.g.spare, G.spare), G.spare + G.g.mag); if (!s.ninja) { const c = s.lo.lethal; if (c && c !== 'none') s.nLethal = Math.min(4, s.nLethal + 1); } if (s.seat && s.cash !== undefined) s.cash += 100; if (m.mode.coop) { v.guns = [v.mk('m9', [])]; v.cur = 0; v.lo = { ...v.lo, arms: [{ id: 'm9', att: [], camo: 'black' }] }; m.ev('arm', v); } else { disarm(m, v); m.ev('disarm', s, v); } if (s.net) m.ev('pickup', s, 'ammo'); medal(m, s, 'Pat down', 50); if (v.told !== v.spawnT) spill(m, s, v);
}
// how the others use it. True: this is all they do right now
export function catches(b, dt) {
  const s = b.s, m = b.m, now = m.time, i = s.in, r = b.r; if (!s.runs || s.foe || s.g.sword || s.g.blade || s.g.hands || s.g.shield || s.gun.mag < 1 || s.reloadT > 0) return false; let H = b.hup; if (!H && now > (b.hupT || 0)) { b.hupT = now + .5; for (const o of m.soldiers) if (o.team !== s.team && up(o) && !o.cq && !(now < (o.huT || 0)) && dist2(o.x, o.z, s.x, s.z) < 5 && Math.abs(o.y - s.y) < 1 && caught(m, o, s) && facing(s, o.x, o.z) > .4 && m.world.clear(s.x, s.eyeY, s.z, o.x, o.eyeY - .1, o.z, 2) && r.chance(.2 + (b.k?.moves ?? .5) * .35)) { H = b.hup = { e: o, t: now + 1.4 }; break; } }
  if (!H) return false; const e = H.e, held = e.cq?.k === 'hands', d = dist2(e.x, e.z, s.x, s.z); if (!up(e) || e.cq && !held || !held && now > H.t || held && e.cq.n || now - s.hurtT < .4 || now > H.t + 7) { b.hup = null; return false; } i.fire = i.melee = i.sprint = i.jump = i.reload = i.swap = i.use = i.slide = i.lethal = i.tactical = false; i.mx = i.mz = 0; i.want = 0; i.ads = true; b.path = null; b.aimAt(Math.atan2(s.x - e.x, s.z - e.z), Math.atan2(e.y + e.eye * .7 - s.eyeY, d), dt, 1.1); if (held) { if (now - e.cq.st > .8 && d < 1.6) return s.act9('frisk'); if (d > 1.4) b.moveDir(e.x - s.x, e.z - s.z, .8); } return true;
}
