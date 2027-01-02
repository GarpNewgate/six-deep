// What the heroes can do that nobody else can. Who they are and what they carry stands in data.js.
// Bobcat: two revolvers, one for each of two people at once, and bullets that come off a wall at somebody. Hush: gone while she sprints, and onto any roof. Alligator: four things his arm can do.
import { BULLET } from './world.js'; import { clamp, damp, dist2, wrap } from './util.js'; import { rough, begin, up, guarded, solid, medal, open, helpless, free, act } from './cqc.js'; import { hitSoldier } from './soldier.js'; import { arc } from './leap.js'; import { still } from './xeno.js'; import { commands, collect, leads } from './recruits.js';
export const ARM = [
  { k: 'fist', name: 'Rocket Fist', wait: 7, desc: 'Your hand flies off. It goes where you look until it hits something.' },
  { k: 'shock', name: 'Shock Palm', wait: 6, desc: 'Lightning for everybody right in front of you. They stand there and shake.' },
  { k: 'blast', name: 'Breaker', wait: 9, desc: 'A step forward and a punch that goes off like a grenade.' },
  { k: 'pull', name: 'Long Reach', wait: 7, desc: 'Pulls somebody out of the distance, straight into your grip.' },
];
export const VEIL = 4.5, PHASE = .4; // seconds she can stay gone, and how long nothing touches her when she goes
export const cloaked = s => s.cloak > .5;
// the dead are not soldiers, but everything he can do should do something to them too
const on = o => o.bk ? o.hp > 0 && !o.gone : up(o), beasts = (m, s) => m.dogs.filter(o => o.bk && o.hp > 0 && !o.gone && o.team !== s.team && !o.friend), foes = (m, s) => m.dogs.length ? [...m.soldiers, ...beasts(m, s)] : m.soldiers, maul = (m, o, s, d, x = 0, z = 0) => m.hitDog(o, s, d * (m.dead ? rough(m, s) : 1), false, 'chest', [o.x - x * .3, o.y + o.chest, o.z - z * .3]);
const see = (m, s, o, k = .72) => m.world.clear(s.x, s.eyeY, s.z, o.x, o.y + o.eye * k, o.z, BULLET);
const off = (s, o) => { const x = o.x - s.x, y = o.y + o.eye * .72 - s.eyeY, z = o.z - s.z, d = Math.hypot(x, y, z) || .01, c = Math.cos(s.pitch); return [Math.acos(clamp((x * -Math.sin(s.yaw) * c + y * Math.sin(s.pitch) + z * -Math.cos(s.yaw) * c) / d, -1, 1)), d]; };

// once per step for everybody who is a hero, on every machine
export function tick(m, s, dt) {
  if (!s.hero || !s.alive) { if (s.cloak) s.cloak = 0; if (s.xOn) s.xOn = false; return; } const now = m.time;
  if (s.hero === 'hush') {
    if (s.vE === undefined) s.vE = VEIL; const run = s.sprinting && s.moving > 4 && !s.cq && !s.down && now - (s.lastShotT ?? -9) > .5; if (run && !s.vOn && s.vE > 1) { s.vOn = true; s.phT = now; m.ev('veil', s, 1); } if (s.vOn && (!run && now - (s.vK || 0) > .25 || s.vE <= 0)) { s.vOn = false; m.ev('veil', s, 0); } if (run) s.vK = now;
    s.vE = clamp(s.vE + (s.vOn ? -dt : dt * .7), 0, VEIL); s.cloak = damp(s.cloak || 0, s.vOn ? 1 : 0, 12, dt);
  } else if (s.cloak) s.cloak = 0;
  if (s.hero === 'xeno') still(m, s, dt);
  if (s.hero === 'bobcat' && !(s.net || m.o.guest && s !== m.human)) { s.mkT = (s.mkT || 0) - dt; if (s.ads < .3 || s.reloadT > 0) s.marks = null; else if (s.mkT <= 0) { s.mkT = .05; marks(m, s); } swing(s, dt); if (s.human && (s.bkT = (s.bkT || 0) - dt) <= 0) { s.bkT = .1; s.bank = s.marks ? null : bank(m, s, s.aimYaw, s.aimPitch); } }
}
// the one under the crosshair, and the next one beside them
/* a player's hands look after the whole picture, whoever is in it. The camera stays where the player has it */
const inView = (s, o) => { const x = o.x - s.x, z = o.z - s.z; return Math.abs(wrap(Math.atan2(-x, -z) - s.aimYaw)) < .64 && Math.abs(Math.atan2(o.y + o.eye * .7 - s.eyeY, Math.hypot(x, z) || .1) - s.aimPitch) < .42; };
export function marks(m, s, one) {
  const all = !s.bot;
  const L = []; for (const o of foes(m, s)) { if (!on(o) || o.team === s.team || cloaked(o) || Math.abs(o.x - s.x) > 60 || Math.abs(o.z - s.z) > 60) continue; const [a, d] = off(s, o); if ((all ? !inView(s, o) : a > .5) || d > (all ? 58 : 45) || !see(m, s, o) || m.smokes.length && m.smokeBlocks(s.x, s.eyeY, s.z, o.x, o.eyeY, o.z)) continue; L.push([a - (s.marks?.includes(o) ? all ? .16 : .05 : 0), o]); }
  L.sort((a, b) => a[0] - b[0]); const A = L[0]; if (!A || !all && A[0] > .2 && !L[1]) { s.marks = null; return; } let [a, b] = [L[0]?.[1], one ? undefined : L[1]?.[1]]; if (a && b) { const r = o => (o.x - s.x) * Math.cos(s.yaw) - (o.z - s.z) * Math.sin(s.yaw); if (r(a) / dist2(a.x, a.z, s.x, s.z) < r(b) / dist2(b.x, b.z, s.x, s.z)) [a, b] = [b, a]; } s.marks = b ? [a, b] : [a]; // right hand, left hand
}
// each hand swings over to the one it has picked: o, from where, how far along
export function swing(s, dt) { const H = s.swing ||= [{}, {}]; for (let i = 0; i < 2; i++) { const h = H[i], L = s.marks, o = L && (L[i] || L[0]); if (!o) { h.o = null; continue; } if (h.o !== o) { const p = h.o && h.at || [s.aimYaw, s.aimPitch]; h.o = o; h.f = 0; h.from = p; } h.f = Math.min(1, h.f + dt / .15); h.at = aimed(s, i === 1) || h.from; } }
// where this shot goes: at the one its hand has picked
export function aimed(s, left) { const L = s.marks, o = L && (left ? L[1] || L[0] : L[0]); if (!o || !on(o)) return null; const x = o.x - s.x, z = o.z - s.z, d = Math.hypot(x, z) || .1; const Y = Math.atan2(-x, -z), P = Math.atan2(o.y + o.eye * .7 - s.eyeY, d), h = s.swing?.[left ? 1 : 0]; if (!h || h.o !== o || h.f >= 1) return [Y, P]; const f = h.f * h.f * (3 - 2 * h.f); return [h.from[0] + wrap(Y - h.from[0]) * f, h.from[1] + (P - h.from[1]) * f]; }

// the bullet has hit something hard. Is there somebody it can come off at? n: which way the wall looks, dx: how it came in
export function bounce(m, s, x, y, z, nx, ny, nz, dx, dy, dz) {
  const k = 2 * (dx * nx + dy * ny + dz * nz), rx = dx - k * nx, ry = dy - k * ny, rz = dz - k * nz; let b = null, bv = -.2; x += nx * .06; y += ny * .06; z += nz * .06;
  for (const o of foes(m, s)) { if (!on(o) || o.team === s.team || o.cq?.k === 'held') continue; const X = o.x - x, Y = o.y + o.eye * .68 - y, Z = o.z - z, d = Math.hypot(X, Y, Z) || .01; if (d > 26 || (X * nx + Y * ny + Z * nz) / d < .08) continue; const v = (X * rx + Y * ry + Z * rz) / d - d * .012; if (v < bv || !m.world.clear(x, y, z, o.x, o.y + o.eye * .68, o.z, BULLET)) continue; bv = v; b = { o, x, y, z, d, dx: X / d, dy: Y / d, dz: Z / d }; } return b;
}

// somebody behind cover: is there a wall that sends the bullet to them? Looks along the crosshair, or, for a bot, all around the one it knows about
export function bank(m, s, yaw, pitch) {
  const w = m.world, c = Math.cos(pitch), dx = -Math.sin(yaw) * c, dy = Math.sin(pitch), dz = -Math.cos(yaw) * c, h = w.ray(s.x, s.eyeY, s.z, dx, dy, dz, 60, BULLET); if (!h || h.nx === undefined) return null; const b = bounce(m, s, s.x + dx * h.t, s.eyeY + dy * h.t, s.z + dz * h.t, h.nx, h.ny, h.nz, dx, dy, dz); if (b) { b.at = [s.x + dx * h.t, s.eyeY + dy * h.t, s.z + dz * h.t]; b.yaw = yaw; b.pitch = pitch; } return b;
}
// onto a roof, or just very high. True when it is a real leap with somewhere to land
// nobody leaps to where the others could never follow. Only the big maps, with guns all around, keep their roofs open
const follow = (m, s, x, y, z) => { if (m.big && !m.dead) return true; const n = m.nav, e = n.nodeAt(x, y, z); return e >= 0 && Math.abs(n.y[e] - y) < .6 && Math.hypot(n.x[e] - x, n.z[e] - z) < .9 && n.joined(e, n.nodeFrom(s.x, s.y, s.z)); };
export function spring(m, s, x, z) {
  if (m.dead) return false; /* nobody leaps in Zombies: too much of the map was never meant to be reached */
  const w = m.world, l = Math.hypot(x, z); if (l < .1) { x = -Math.sin(s.yaw); z = -Math.cos(s.yaw); } else { x /= l; z /= l; } let b = null, bv = 0;
  for (let a = -1; a <= 1; a++) for (let d = 1.6; d < 14; d += .7) { const c = Math.cos(a * .2), n = Math.sin(a * .2), X = s.x + (x * c - z * n) * d, Z = s.z + (z * c + x * n) * d, y = w.floor(X, s.y + 7.4, Z, .1, 0), up = y - s.y; if (!(up > 1.7) || m.dead && up > 3.4 || !follow(m, s, X, y, Z)) continue; const v = 6 + up * .8 - d * .55 - Math.abs(a); if (v < bv || !w.free(X, y + .05, Z, .32, 1.7)) continue; const h = Math.max(1.4, up * .5 + 1); if (!arc(w, s, { x: X, y, z: Z }, h)) continue; bv = v; b = { x: X, y, z: Z, h }; }
  if (!b) return false; const G = 30, T = Math.sqrt(8 * b.h / G); s.vx = (b.x - s.x) / T; s.vz = (b.z - s.z) / T; s.vy = (b.y - s.y) / T + G * T / 2; s.arc = G; return true;
}

// ---------- the arm ----------
export const armReady = (s, i, now) => !(s.armT?.[i] > now);
// n: which of the four. False when it is not ready
export function arm(m, s, n) {
  if (s.hero !== 'alligator' || !ARM[n] || s.cq || !up(s) || s.throwing || !armReady(s, n, m.time)) return false; (s.armT ||= [0, 0, 0, 0])[n] = m.time + ARM[n].wait; const y = s.aimYaw, q = begin(m, s, 'arm', s, { n, x: -Math.sin(y), z: -Math.cos(y), d: [.55, .75, .8, .8][n] }); q.p = s.aimPitch; return true;
}
const punch = (m, a, v, d, kind, x, z, push = 1) => { const l = Math.hypot(x, z) || 1; x /= l; z /= l; m.damage(v, a, d, kind, { dx: x, dz: z, x: v.x, y: v.y + 1.1, z: v.z }); if (push && up(v) && !solid(v) && !(v.xP > m.time)) { free(m, v); v.yaw = Math.atan2(-x, -z); begin(m, v, 'floor', a, { d: v.foe ? 2.2 : .75, x, z, n: 2 }); } };
// who is in front, near enough and in the open
const front = (m, s, x, z, R, cos) => m.soldiers.filter(o => { if (!up(o) || o.team === s.team || Math.abs(o.y - s.y) > 2.2) return false; const X = o.x - s.x, Z = o.z - s.z, d = Math.hypot(X, Z) || .01; return d < R && (d < .7 || (X * x + Z * z) / d > cos) && m.world.clear(s.x, s.y + 1.2, s.z, o.x, o.y + 1, o.z, BULLET); });
export function arming(m, s, q, t) {
  const at = [.2, .3, .34, .2][q.n]; if (!q.done && t > at) {
    q.done = true; const x = -Math.sin(s.aimYaw), z = -Math.cos(s.aimYaw), cp = Math.cos(s.aimPitch); if (q.n === 0) { const o = m.mkItem(s, 'fist', s.x + x * .7, s.y + 1.38, s.z + z * .7, x * cp * 15, Math.sin(s.aimPitch) * 15, z * cp * 15, 3); m.items.push(o); m.ev('fist', s, 0); }
    else if (q.n === 1) { const L = front(m, s, x, z, 6, .55); m.ev('fist', s, 1); for (const o of L) { m.damage(o, s, o.kind ? 45 : 30, 'shock', { dx: x, dz: z, x: o.x, y: o.y + 1.1, z: o.z }); if (!up(o)) continue; m.ev('volt', s, o); o.stunT = Math.max(o.stunT, o.perks.has('tacmask') ? .8 : 1.8); if (!solid(o)) { free(m, o); begin(m, o, 'stun', s, { d: o.foe ? 2.4 : 1.3 }); } else if (o.bot) o.bot.nx = m.time + 1.2; } for (const o of beasts(m, s)) { const d = dist2(o.x, o.z, s.x, s.z) || .1; if (d > 6 || Math.abs(o.y - s.y) > 2.2 || d > .8 && ((o.x - s.x) * x + (o.z - s.z) * z) / d < .4 || !see(m, s, o)) continue; if (m.dead) m.ev('volt', s, o); maul(m, o, s, o.K.boss ? 90 : 170, x, z); } if (L.length > 1) medal(m, s, 'Short circuit', 25 * L.length); }
    else if (q.n === 2) { const X = s.x + x * 1.2, Z = s.z + z * 1.2; m.ev('fist', s, 2); m.noise(s, 40, 'boom'); for (const o of m.soldiers) { if (!up(o) || o.team === s.team || Math.abs(o.y - s.y) > 2) continue; const d = dist2(o.x, o.z, X, Z); if (d > 3.2 || !m.world.clear(s.x, s.y + 1.2, s.z, o.x, o.y + 1, o.z, BULLET)) continue; punch(m, s, o, (150 - Math.max(0, d - 1) * 45) * (o.suit ? .6 : 1), 'breaker', o.x - s.x, o.z - s.z); } for (const o of beasts(m, s)) if (Math.abs(o.y - s.y) < 2 && dist2(o.x, o.z, X, Z) < 3.4 && see(m, s, o)) maul(m, o, s, o.K.boss ? 200 : 420, o.x - s.x, o.z - s.z); for (const g of m.things) if (g.hp > 0 && g.team !== s.team && dist2(g.x, g.z, X, Z) < 3) m.hitGear(g, s, 300); }
    else { let b = null, bv = .32; for (const o of foes(m, s)) { if (!on(o) || o.team === s.team || o.cq && (o.cq.k === 'held' || o.cq.k === 'thrown') || cloaked(o)) continue; const [a, d] = off(s, o); if (d > 17 || a > .32 || !see(m, s, o) && !see(m, s, o, .5)) continue; const v = a + d * .004; if (v < bv) { bv = v; b = o; } } m.ev('fist', s, 3); if (b?.bk) { if (m.dead) m.ev('reel', s, b); if (!b.K.boss) { const d = dist2(b.x, b.z, s.x, s.z), k = Math.max(0, d - 1.5) / (d || 1), X = b.x + (s.x - b.x) * k, Z = b.z + (s.z - b.z) * k; if (Math.abs(b.y - s.y) < .5 && m.nav.straight(b.x, b.y, b.z, X, b.y, Z)) { b.x = X; b.z = Z; b.path = null; } } maul(m, b, s, b.K.boss ? 90 : 300); } else if (b) { m.ev('reel', s, b); if (solid(b) || guarded(s, b)) { m.damage(b, s, 35, 'cqc', { dx: -x, dz: -z, x: b.x, y: b.y + 1.1, z: b.z }); if (b.bot) b.bot.nx = m.time + .8; } else { free(m, b); const d = dist2(b.x, b.z, s.x, s.z); b.yaw = Math.atan2(b.x - s.x, b.z - s.z); begin(m, b, 'yank', s, { d: .22 + d * .018, w: d, x: (s.x - b.x) / d, z: (s.z - b.z) / d }); q.d = Math.max(q.d, .55 + d * .018); } } }
  }
  if (t >= q.d) s.cq = null;
}
// at the end of the pull: into the grip
export function yanked(m, v, q, t) { if (t < q.d) return; const a = q.o; v.cq = null; if (up(a) && dist2(a.x, a.z, v.x, v.z) < 2.6 && Math.abs(a.y - v.y) < 1.4 && (!a.cq || a.cq.k === 'arm')) { begin(m, a, 'hold', v, { d: 99 }); begin(m, v, 'held', a, { d: 99 }); v.stance = 0; v.in.want = 0; medal(m, a, 'Reeled in', 50); } else begin(m, v, 'stun', a, { d: .5 }); }

// things that fly by themselves: the fist follows his eyes, what The Medium throws follows whoever it is meant for
export function flying(m, o, dt) {
  const s = o.owner, w = m.world, V = o.kind === 'fist' ? 19 : o.kind === 'dart' ? 21 : 17; if (o.t <= 0) { o.dead = true; if (o.kind === 'dart') return m.explode('dart', o.x, o.y, o.z, s, 2.7, 30); m.ev('thud', { x: o.x, y: o.y, z: o.z }, o.kind); return; } let tx = 0, ty = 0, tz = 0, k = 0;
  if (o.kind === 'fist' && s.alive && !s.down) { const c = Math.cos(s.aimPitch), dx = -Math.sin(s.aimYaw) * c, dy = Math.sin(s.aimPitch), dz = -Math.cos(s.aimYaw) * c, h = w.ray(s.x, s.eyeY, s.z, dx, dy, dz, 70, BULLET), r = Math.max(h ? h.t : 70, Math.hypot(o.x - s.x, o.z - s.z) + 5); tx = s.x + dx * r - o.x; ty = s.eyeY + dy * r - o.y; tz = s.z + dz * r - o.z; k = 6.5; } else if (o.at && up(o.at) && o.age < (o.kind === 'dart' ? 1 : .7)) { tx = o.at.x - o.x; ty = o.at.y + (o.kind === 'dart' ? .6 : 1.1) - o.y; tz = o.at.z - o.z; k = o.kind === 'dart' ? 1.3 : 1.6; }
  const l = Math.hypot(tx, ty, tz); if (k && l > .1) { const e = 1 - Math.exp(-k * dt); o.vx += (tx / l * V - o.vx) * e; o.vy += (ty / l * V - o.vy) * e; o.vz += (tz / l * V - o.vz) * e; } const v = Math.hypot(o.vx, o.vy, o.vz) || 1, dx = o.vx / v, dy = o.vy / v, dz = o.vz / v, step = V * dt; o.rot += dt * 9;
  for (const q of m.soldiers) { if (!up(q) || q.team === o.team) continue; const h = hitSoldier(q, o.x, o.y, o.z, dx, dy, dz, step + .5) || Math.hypot(q.x - o.x, q.y + 1 - o.y, q.z - o.z) < .85; if (!h) continue; o.dead = true; if (o.kind === 'dart') return m.explode('dart', o.x, o.y, o.z, s, 2.7, 30); m.ev('thud', { x: o.x, y: o.y, z: o.z }, o.kind); if (m.blocked(q, dx, dz)) { m.ev('clang', { x: o.x, y: o.y, z: o.z, v: q }, s); return; } if (o.kind === 'fist') punch(m, s, q, q.kind ? 95 : 125, 'fist', dx, dz); else punch(m, s, q, 38, 'junk', dx, dz, 0); return; }
  if (o.kind === 'fist' && m.dogs.length) for (const q of beasts(m, s)) if (q.gap(o.x, o.y, o.z) < step + .35) { o.dead = true; m.ev('thud', { x: o.x, y: o.y, z: o.z }, o.kind); maul(m, q, s, q.K.boss ? 260 : 520, dx, dz); return; }
  if (o.kind === 'fist') { for (const q of m.helos) if (q.team !== o.team && q.hp > 0 && Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z) < 3) { m.hurtHelo(q, s, 400); o.dead = true; } for (const g of m.things) if (g.hp > 0 && g.team !== o.team && Math.hypot(g.x - o.x, g.y + .6 - o.y, g.z - o.z) < 1) { m.hitGear(g, s, 400); o.dead = true; } }
  const h = w.ray(o.x, o.y, o.z, dx, dy, dz, step + .12, BULLET); if (h && h.t < step + .1) { o.dead = true; o.x += dx * h.t; o.y += dy * h.t; o.z += dz * h.t; if (o.kind === 'dart') return m.explode('dart', o.x - dx * .15, o.y - dy * .15, o.z - dz * .15, s, 2.7, 30); m.ev('thud', { x: o.x, y: o.y, z: o.z }, o.kind); return; } o.x += dx * step; o.y += dy * step; o.z += dz * step; if (o.dead) m.ev('thud', { x: o.x, y: o.y, z: o.z }, o.kind);
}
// what a hero played by a bot does with all this. True: that was this step
export function brainy(b, dt, hop) {
  const s = b.s, m = b.m, now = m.time, r = b.r; if (now < (b.heT || 0) || !s.grounded || s.mantle || s.reviving || s.planting || s.throwing || m.frozen) return false; const c = b.tgt && b.con.get(b.tgt), vis = c?.vis && up(c.e), d = vis ? dist2(c.e.x, c.e.z, s.x, s.z) : 99, a = vis ? Math.abs(wrap(Math.atan2(s.x - c.e.x, s.z - c.e.z) - s.yaw)) : 9; b.heT = now + .12;
  if (s.hero === 'alligator' && vis && a < .25 && !helpless(c.e)) { const T = n => armReady(s, n, now), n = d < 3.4 && T(2) ? 2 : d < 5.5 && T(1) ? 1 : d > 4 && d < 16 && T(3) && !guarded(s, c.e) && !solid(c.e) ? 3 : d > 7 && d < 38 && T(0) ? 0 : -1; if (n >= 0 && r.chance(.35 + .5 * (b.k?.moves ?? .5))) { if (act(m, s, 'arm', n * .1)) { b.heT = now + r.range(1.2, 2.4); return true; } } }
  if (s.hero === 'bobcat' && !vis && c && c.t > now - 5 && s.reloadT <= 0 && s.gun.g.akimbo) { // he shoots at the wall next to whoever hides
    const k = b.bk9, ok = k && now < k.end && up(k.o); if (!ok) { b.bk9 = null; b.heT = now + .3; const y0 = Math.atan2(s.x - c.x, s.z - c.z); for (let i = 0; i < 9; i++) { const q = bank(m, s, y0 + r.range(-.7, .7), r.range(-.16, .22)); if (q && q.o === c.e) { b.bk9 = { yaw: q.yaw, pitch: q.pitch, o: q.o, end: now + 1.3 }; break; } } if (!b.bk9) return false; } const q = b.bk9; b.heT = 0; b.path = null; s.in.mx = s.in.mz = 0; s.in.sprint = false; s.in.ads = true; b.aimAt(q.yaw, q.pitch, dt, .9); s.in.fire = Math.abs(wrap(q.yaw - s.yaw)) + Math.abs(q.pitch - s.pitch) < .06 && ((now * 60 | 0) % 8 < 4); return true; }
  if (leads(s) ? commands(b, vis, c, d, act, dt) : s.hero === 'alligator' && collect(b, vis, c, d, act, dt)) return true;
  if (s.hero === 'hush') { const hurt = now - s.hurtT < .8 && s.hp < s.maxHp * .6; if (hurt || vis && d < 9 || !vis && r.chance(.012)) { b.heT = now + r.range(2, 4); const p = vis ? c.e : s; if (hop(b, p, vis ? 13 : 5, vis ? 34 : 15, true)) { b.path = null; b.heT += 3; return true; } } }
  return false;
}
