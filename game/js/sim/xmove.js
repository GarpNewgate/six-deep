// How Xeno gets about. None of it is anybody else's: he strolls, and when he stops strolling he is a blur.
// His body has a direction of its own. It follows his feet, or whoever he is dealing with, and never the camera.
import { STEP, BULLET } from './world.js'; import { clamp, dist2, wrap } from './util.js'; import { EYE, HEIGHT } from './soldier.js'; import { spring } from './heroes.js';
export const WALK = 1.95, EASY = 1.55, BLITZ = 14.5, BOTRUN = 11, DODGE = { t: .15, v: 17, wait: .55 }, G9 = 21;
const dirOf = a => [-Math.sin(a), -Math.cos(a)];

// whoever matters most to him right now: the one who shoots at him, or else the nearest one he can see. Looked up a few times a second, on every machine.
// While he stands open to bullets his whole body turns to them, so then it has to be somebody the camera looks at too, and he stays with them: two who shoot in turns do not get to spin him round
export function minds(m, s, dt) {
  const now = m.time, E = s.ads > .4 || !!s.in.ads, old = s.xo, view = o => !E || !!s.bot || Math.abs(wrap(toward(s, o) - s.yaw)) < (o === old ? 1.75 : 1.2), ok = o => o && (o.dmgBy ? o.alive && !o.down && !(o.cloak > .5) : o.hp > 0 && !o.gone) && dist2(o.x, o.z, s.x, s.z) < 36; if (old && !(ok(old) && view(old))) { s.xo = null; s.xoT = 0; } if ((s.xoT = (s.xoT || 0) - dt) > 0) return s.xo; s.xoT = .14; let b = null, bv = 34;
  for (const o of m.dogs.length ? [...m.soldiers, ...m.dogs] : m.soldiers) { if (o.team === s.team || o.friend || !ok(o) || Math.abs(o.y - s.y) > 7 || !view(o)) continue; const d = dist2(o.x, o.z, s.x, s.z), shot = o === s.xBy && now - (s.xT ?? -9) < 1.6, v = d - (shot ? 26 : 0) - (o === s.xo ? !E ? 2.5 : now - s.xoL < 2.5 ? 60 : 7 : 0); if (v < bv && m.world.clear(s.x, s.y + 1.6, s.z, o.x, o.y + (o.eye || 1) * .85, o.z, BULLET)) { bv = v; b = o; } }
  if (b) s.xoS = now; else if (E && s.xo && now - s.xoS < .8) b = s.xo; if (b !== s.xo) s.xoL = now; return s.xo = b;
}
export const toward = (s, o) => Math.atan2(s.x - o.x, s.z - o.z);

// where the body of somebody else's Xeno points, as seen from here
export function faces(m, s, dt) { const v = Math.hypot(s.vx, s.vz); let to = s.head, k = 9; if (s.xOn && s.xo) { to = toward(s, s.xo); k = 7; } else if (v > .5 && !(s.xOn && m.time - (s.xoS ?? -9) < 2.5)) to = Math.atan2(-s.vx, -s.vz); s.head = wrap(s.head + wrap(to - s.head) * (1 - Math.exp(-k * dt))); }

// something low in the way of his run: he goes over it without breaking step
function hop(m, s, dx, dz, v) {
  const w = m.world, h = w.ray(s.x, s.y + STEP + .06, s.z, dx, 0, dz, Math.max(.9, v * .24), 1) || w.ray(s.x, s.y + .8, s.z, dx, 0, dz, Math.max(.9, v * .24), 1); if (!h) return false; const X = s.x + dx * (h.t + .25), Z = s.z + dz * (h.t + .25), top = w.floor(X, s.y + 1.5, Z, .12, 0), up = top - s.y; if (!(up > STEP) || up > 1.5) return false;
  const vy = Math.sqrt(2 * G9 * (up + .3)), t = (vy - Math.sqrt(Math.max(0, vy * vy - 2 * G9 * (up + .06)))) / G9; if (h.t - .36 > v * (t + .03)) return false; if (!w.free(X, top + .08, Z, .3, 1.55) || w.ceiling(s.x, s.y + 1, s.z, .25) < s.y + up + 1.95) return false; const q = Math.max(v, 4.6); s.vx = dx * q; s.vz = dz * q; s.vy = vy; s.arc = G9; s.grounded = false; s.xJ = m.time; m.ev('jump', s); return true;
}

export function gait9(s, dt, press, locked) {
  const m = s.match, w = m.world, i = s.in, now = m.time, bot = !!s.bot, o = minds(m, s, dt), sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), stun = s.stunT > 0 ? .5 : 1, pace = s.fleet * stun * m.mode.speed(s, m); s.slideT = 0; s.mount = s.back = s.wall = null; s.prone = Math.max(0, s.prone - dt * 9); if (s.head === undefined) s.head = s.yaw;
  let mx = locked || s.planting ? 0 : i.mx, mz = locked || s.planting ? 0 : i.mz, push = Math.min(1, Math.hypot(mx, mz)); if (push < .12) push = mx = mz = 0; const l = Math.hypot(mx, mz) || 1, dx = (-sy * mz + cy * mx) / l, dz = (-cy * mz - sy * mx) / l, want = push ? Math.atan2(-dx, -dz) : s.head, V = Math.hypot(s.vx, s.vz), ease = i.ads || s.ads > .4;
  // a low ceiling: he bows his head, nobody has to press anything for that
  { const [fx, fz] = V > .5 ? [s.vx / V, s.vz / V] : dirOf(s.head), k = .45 + V * .06, low = (x, z) => w.ceiling(x, s.y + .9, z, .24) - s.y < HEIGHT[0], d = s.grounded && (low(s.x, s.z) || low(s.x + fx * k, s.z + fz * k)) ? 1 : 0; if (d !== s.stance) { s.stance = d; i.want = d; } s.eye += (EYE[d] - s.eye) * (1 - Math.exp(-11 * dt)); } i.want = s.stance;
  const run = (bot ? i.sprint || !o && push > .5 : i.sprint) && push > .3 && !ease && stun === 1 && !(s.xK > now) && !s.stance && !s.throwing;
  // the sidestep: one shove of the stick and he is a body's width somewhere else. His feet barely leave the ground, and he keeps looking where he looked
  if (i.slide) { i.slide = false; if (s.grounded && !locked && now > (s.xDt || 0)) { const [fx, fz] = push ? [dx, dz] : dirOf(o ? toward(s, o) + Math.PI : s.head + Math.PI); s.xDt = now + DODGE.wait; s.xDg = { t: 0, x: fx, z: fz }; s.sprinting = false; m.noise(s, 7, 'step'); } }
  const D = s.xDg; if (D) { D.t += dt; if (D.t > DODGE.t || !s.grounded) { s.xDg = null; s.vx *= .16; s.vz *= .16; } else { const k = D.t / DODGE.t, v = DODGE.v * (1 - k * k * .7); s.vx = D.x * v; s.vz = D.z * v; if (o && !run) turn(s, toward(s, o), 9, dt); s.travel(dt, press, locked); return; } }
  if (s.grounded) {
    const err = wrap(want - s.head), fast = V > 6;
    if (run) {
      // off he goes: a breath of weight on the back foot, then everything at once. At speed he leans into wide bends, and turning right round means planting a foot first
      if (!s.sprinting) { s.sprinting = true; s.xR = now; } const top = (bot ? BOTRUN : BLITZ) * pace * (.72 + .28 * push), t = now - s.xR;
      if (!bot && fast && Math.abs(err) > 2.2) { s.xK = now + .17; s.xKa = want; } else { turn(s, want, bot ? 17 : fast ? 5.6 : 15, dt); const e = Math.abs(wrap(want - s.head)), g = bot ? Math.max(.42, Math.cos(e)) : 1 - .5 * Math.min(1, e / 1.5), [fx, fz] = dirOf(s.head), a = t < .07 && !bot ? 2 : bot ? 9 : 8.5; drive(s, fx * top * g, fz * top * g, a, dt); if (!(s.jumpLock > now) && V > 4) hop(m, s, fx, fz, V); }
    } else {
      if (s.sprinting) { s.sprinting = false; if (V > 7) s.xK = Math.max(s.xK || 0, now + .26); }
      if (s.xK > now) { drive(s, 0, 0, V > 5 ? 8.5 : 13, dt); if (s.xKa !== undefined && V < 6) { turn(s, s.xKa, 22, dt); } } // the soles on the ground, and what is left of it runs out under him
      else { s.xKa = undefined; const sp = (ease ? EASY : WALK) * pace * (push < .62 ? .62 : .62 + (push - .62) / .38 * .38) * (s.stance ? .7 : 1);
        if (ease) { turn(s, o ? toward(s, o) : push && now - (s.xoS ?? -9) > 2.5 ? want : s.head, 6.5, dt); drive(s, push ? dx * sp : 0, push ? dz * sp : 0, 7, dt); } // at ease: squared up to whoever is shooting, and he can walk any way he likes
        else if (push) { turn(s, want, bot ? 12 : 6.2, dt); const e = Math.abs(wrap(want - s.head)), [fx, fz] = dirOf(s.head), g = e > 1.9 ? .12 : Math.max(.3, Math.cos(e * .7)); drive(s, fx * sp * g, fz * sp * g, 6.5, dt); } else drive(s, 0, 0, 8, dt); }
    }
  } else if (!s.arc && push) drive(s, dx * Math.max(V, 2.5), dz * Math.max(V, 2.5), 1.2, dt);
  if (press('jump') && !locked && !s.planting && s.grounded && !(s.jumpLock > now) && !s.stance) {
    const [fx, fz] = push ? [dx, dz] : dirOf(s.head), v = Math.hypot(s.vx, s.vz); s.jumpLock = now + .4; s.xK = 0; s.xDg = null;
    if (m.dead) { if (push && s.tryMantle(true)) { s.save(); s.common(dt); return; } s.vy = 5.35; s.arc = 0; m.ev('jump', s); } else if (!(push && hop(m, s, fx, fz, Math.max(v, 4))) && !spring(m, s, fx, fz)) { if (push && s.tryMantle(true)) { s.save(); s.common(dt); return; } const f = v > 6 ? v : push ? 6.4 : 0; s.vx = fx * f; s.vz = fz * f; s.vy = v > 6 ? 7.4 : push ? 6.6 : 8.4; s.arc = v > 6 ? 19 : push ? 18 : 0; m.ev('jump', s); } s.grounded = false; if (push) s.head = Math.atan2(-s.vx, -s.vz); s.xJ = now;
  } else if (i.jump && !s.grounded && push > .3 && s.vy < 2 && !s.arc && s.tryMantle(true)) { s.save(); s.common(dt); return; }
  const was = Math.hypot(s.vx, s.vz), g0 = s.grounded; s.travel(dt, press, locked); if (!s.alive) return; if (!g0 && s.grounded) { s.xL = m.time; if (was > 7 && !run) s.xK = m.time + .24; }
}
function turn(s, to, rate, dt) { const e = wrap(to - s.head); s.head = wrap(s.head + clamp(e * (1 - Math.exp(-rate * 1.6 * dt)), -rate * dt, rate * dt)); }
function drive(s, x, z, k, dt) { const a = 1 - Math.exp(-k * dt); s.vx += (x - s.vx) * a; s.vz += (z - s.vz) * a; }
