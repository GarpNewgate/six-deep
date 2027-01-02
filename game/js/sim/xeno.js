// Xeno: one pistol with a single round. He stands still and bullets go past him, he is somewhere else before you have seen him move, and he uses your gun instead of his own.
// The pistol under his coat holds one round (swap button).
// The stance (aim button) slips bullets and turns every blow into a throw, for as long as the bar lasts. The step carries him behind people. Three strikes, and the third one is for everybody in front of him.
import { BULLET, STEP } from './world.js'; import { clamp, dist2, lerp, smooth, wrap } from './util.js'; import { begin, free, leash, up, solid, guarded, medal, open, toss, hurt, disarm, helpless, facing, act, rough } from './cqc.js'; import { spring, marks, swing } from './heroes.js'; import { WEAPONS } from './data.js';
export const STEPS = 3, FAR = 7.5, SHOTS = 3, POOL = 330, MOVES9 = new Set(['xpalm', 'xstep', 'xcatch', 'xgun', 'xspecs', 'xone']), LOAD = 1.6, loadOf = s => LOAD * (s.gun?.up ? .55 : 1) * (s.got?.has('hands') ? .5 : 1), DRAW = .34;
const SWING = new Set(['lunge', 'hit', 'slash', 'reach', 'arm']), TOUCH = new Set(['knife', 'cqc', 'katana', 'blade', 'breaker', 'fang']), FLY = new Set(['throwknife', 'fist', 'junk', 'dog', 'bolt', 'finger']), HIT = [.25, .24, .4], LONG = [.64, .66, 1.08], WEAR = [54, 60, 96], VS = { alucard: 3.5, volt: 1.1, general: .49, medium: .2 }; // the villains take it differently
const beasts = (m, s) => m.dogs.filter(o => o.bk && o.hp > 0 && !o.gone && o.team !== s.team && !o.friend), maul = (m, o, s, d, x = 0, z = 0) => m.hitDog(o, s, d * (m.dead ? rough(m, s) : 1), false, 'chest', [o.x - x * .3, o.y + (o.chest || .5), o.z - z * .3]);
// soldiers on one side, dogs and the dead on the other
const man = o => !!o?.dmgBy, free9 = (m, x, y, z) => m.world.free(x, y + .3, z, .3, 1.2), armed = o => !(o.g.hands || o.g.blade || o.g.shield || o.g.launch || o.lost);

// once per step, on every machine
export function still(m, s, dt) {
  if (s.xS === undefined) { s.xS = 1; s.xC = STEPS; s.xB = 0; } const now = m.time, on = s.ads > .5 && !s.cq && !s.down && !s.mantle && !s.wall && s.grounded && now > s.xB;
  if (on && !s.xOn) s.stance = 0; s.xOn = on; s.xS = clamp(s.xS + (on ? -dt * .05 : now - (s.xT ?? -9) > .8 ? dt * .2 : 0), 0, 1); s.xC = Math.min(STEPS, s.xC + dt * .42); if (on && s.xS <= 0) spent(m, s); if (s.cq?.k === 'xone') { if (!s.bot) { if ((s.mkT = (s.mkT || 0) - dt) <= 0) { s.mkT = .05; marks(m, s, true); } swing(s, dt); } level(m, s, s.cq); } else s.marks = null;
}
// where the pistol points, on every machine: at whoever the camera is nearly on, or else just where it looks. And the next round goes in by itself
function level(m, s, q) { const now = m.time, e = q.e9 = s.marks?.find(o => up(o) || o.bk && o.hp > 0) || mark(m, s, null, s.bot ? 46 : 3, s.bot ? .6 : q.e9 && dist2(q.e9.x, q.e9.z, s.x, s.z) < 3 ? .9 : .2); if (e) { const x = e.x - s.x, z = e.z - s.z, l = Math.hypot(x, z) || 1; q.x = x / l; q.z = z / l; } else [q.x, q.z] = cam(s); q.near = !!e && man(e) && dist2(e.x, e.z, s.x, s.z) < 2.3; q.lt ??= q.w ? -9 : q.st - .3; if (!q.w && now - q.lt > loadOf(s)) q.w = 1; s.x1 = q.w ? 1 : 0; }
// what the press puts into the chamber: a round that goes off where it lands. It spares him and his own
function burst(m, s, y, p, e) { const c = Math.cos(p), dx = -Math.sin(y) * c, dy = Math.sin(p), dz = -Math.cos(y) * c, r = m.world.ray(s.x, s.eyeY, s.z, dx, dy, dz, 60, BULLET); let t = r ? r.t - .15 : 60; for (const o of m.dogs) { if (!o.bk || o.hp <= 0 && o !== e || o.friend || o.gone) continue; const x = o.x - s.x, z = o.z - s.z, k = x * dx + z * dz; if (k > 0 && k / (c * c || 1) < t && Math.hypot(x - dx * k / (c * c), z - dz * k / (c * c)) < .55) { const u = k / (c * c), h = s.eyeY + dy * u - o.y; if (h > -.2 && h < 2.2) t = u; } } if (t < 59) m.explode('pop', s.x + dx * t, s.eyeY + dy * t, s.z + dz * t, s, 3.2, 200 * rough(m, s)); }
function pull(m, s, q, o) { const now = m.time, k = begin(m, s, 'xone', o || s, { d: 99, w: q ? q.w : s.x1 ?? 1, x: -Math.sin(s.face), z: -Math.cos(s.face) }); if (q) { k.st = now - DRAW + .12; k.lt = q.lt; } return true; }
function spent(m, s) { s.xS = 0; s.xOn = false; s.xB = s.xT = m.time + 1.6; m.ev('slip', s, 2, 0); }
const slid = (m, v) => { v.xN = m.time; v.xSd = v.xSd ? 0 : 1; m.ev('slip', v, v.xSd, Math.round(v.xS * 100)); };
// a bullet is about to hit him. True: it goes past
export function passes(m, v, a, g, dx, dz) {
  if (v.xP > m.time) return true; if (m.big && v.sprinting && v.moving > 7 && a && dist2(a.x, a.z, v.x, v.z) > 12 && m.rng.chance(.6)) { v.xBy = a; return true; } /* a battlefield is wide, and at that speed hardly anybody hits him from across it */ if (!v.xOn || dx * Math.sin(v.face) + dz * Math.cos(v.face) < -.5) { v.xBy = a; return false; } const c = (g.pellets ? g.dmg[0] * .6 : g.cls === 'Sniper' ? 95 : g.dmg[0] * .8) / POOL; if (v.xS < c * .4) { spent(m, v); return false; }
  v.xS = Math.max(0, v.xS - c); v.xT = m.time; v.xBy = a; if (!(m.time - (v.xN ?? -9) < .15)) slid(m, v); return true;
}
// whatever else wants to hurt him. True: it did not
export function untouched(m, v, a, kind) {
  if (v.xP > m.time) return true; if (!a || a === v) return false; if (!v.xOn && (TOUCH.has(kind) || kind === 'shock')) { // one blow may land. The next one goes through a shadow, so nobody can beat on him without end
    const w = m.time - (v.xHt ?? -9); if (w < .06) return false; if (w > 2 || v.down || v.xS < .3) { v.xHt = m.time; return false; } v.xS -= .3; loose(m, v, a); return true; }
  if (!v.xOn) return false; if (FLY.has(kind)) { v.xS = Math.max(0, v.xS - .12); v.xT = m.time; slid(m, v); return true; }
  if (!TOUCH.has(kind) || dist2(a.x, a.z, v.x, v.z) > 3.6 || facing(v, a.x, a.z) < -.5) return false; return counter(m, v, a);
}
// out of whatever they are doing to him
function loose(m, v, a) { v.xHt = -9; free(m, v); v.cq = null; v.stunT = 0; v.xP = m.time + .5; v.xT = m.time; slid(m, v); if (!v.net) { const x = v.x - a.x, z = v.z - a.z, l = Math.hypot(x, z) || 1; v.vx += x / l * 5; v.vz += z / l * 5; } }
// the step gets him out of a beating as well, as long as he has one left
export function slipOut(m, s, dx, dz) { const q = s.cq; if (!(s.xC >= 1) || !['stun', 'hands', 'floor', 'rise', 'held'].includes(q.k) || m.time - q.st < .12) return false; const o = q.o; loose(m, s, o && o !== s ? o : { x: s.x + Math.sin(s.face), z: s.z + Math.cos(s.face) }); if (!wants(m, s, 'step', dx, dz)) s.xC -= 1; return true; }
// somebody swung at him, or reached for him. Caught at the wrist. n: 0 over and down, 1 into the next wall, 2 two at once, 3 shoved off
export function counter(m, v, a) {
  if (!up(a) || v.cq) return false; v.xS = Math.max(0, v.xS - .14); v.xT = m.time; const b = solid(a) ? null : m.soldiers.find(o => o !== a && up(o) && o.team !== v.team && !solid(o) && !helpless(o) && dist2(o.x, o.z, v.x, v.z) < 2.3 && Math.abs(o.y - v.y) < 1); grip(m, v, a, solid(a) ? 3 : b ? 2 : wall(m, v) ? 1 : 0, b); medal(m, v, b ? 'Both of them' : 'Caught it', b ? 75 : 50); return true;
}
// the one he has hold of goes where his hands go: round in a circle by the leg, or up and over the shoulder
function carry(m, s, q, t, at) {
  const o = q.o, T = q.n ? .1 : .24; if (t < T || !up(o) || solid(o)) return; if (!q.up9) { q.up9 = true; q.a0 = Math.atan2(s.x - o.x, s.z - o.z); begin(m, o, 'stun', s, { d: 1.3, n: q.n ? 2 : 3 }); } const u = smooth((t - T) / (at - T)), a = q.a0 + u * (q.n ? 6.283 + (q.w9 ? wrap(Math.atan2(-q.w9[0], -q.w9[1]) - q.a0) : 0) : Math.PI), R = q.n ? lerp(.8, 1.2, Math.min(1, u * 4)) : lerp(.8, .5, Math.sin(Math.PI * u)); for (const r of [R, .6, .4]) { const x = s.x - Math.sin(a) * r, z = s.z - Math.cos(a) * r; if (r < .5 || free9(m, x, o.y, z)) { o.x = x; o.z = z; break; } } o.yaw = wrap(a + Math.PI); o.vx = o.vz = 0;
}
function wall(m, s) { for (let i = 0; i < 8; i++) { const a = s.face + i * .785, x = -Math.sin(a), z = -Math.cos(a), h = m.world.ray(s.x, s.y + 1.1, s.z, x, 0, z, 2.3, BULLET); if (h && h.t > .7) return [x, z]; } return null; }
function grip(m, s, o, n, b) {
  const W = n === 1 ? wall(m, s) : null, x = o.x - s.x, z = o.z - s.z, l = Math.hypot(x, z) || 1, q = begin(m, s, 'xcatch', o, { n, x: W ? W[0] : x / l, z: W ? W[1] : z / l, d: [1.02, 1, 1.1, .6][n] }); q.b2 = b; q.w9 = W; for (const e of [o, b]) if (e) { const X = e.x - s.x, Z = e.z - s.z, L = Math.hypot(X, Z) || 1; if (solid(e)) { if (e.bot) e.bot.nx = Math.max(e.bot.nx || 0, m.time + .9); } else { free(m, e); if (n < 2 && L > .9) { e.x = s.x + X / L * .8; e.z = s.z + Z / L * .8; } e.yaw = Math.atan2(X, Z); begin(m, e, 'stun', s, { d: 1.2 }); } } return q;
}
// who does the stick, or the camera, mean? Far away he has to be nearly on the line
function pick(m, s, dx, dz, R, on = false) {
  const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; let b = null, bv = 1e9; for (const o of m.dogs.length ? [...m.soldiers, ...m.dogs] : m.soldiers) {
    const dog = o.part !== undefined || o.bk || o.hunt !== undefined || !man(o); if (dog ? !(o.hp > 0) || o.gone || o.friend : !up(o) || o.cloak > .5 || o.cq && (o.cq.k === 'held' || o.cq.k === 'thrown')) continue; if (o.team === s.team || Math.abs(o.y - s.y) > 1.3) continue;
    const x = o.x - s.x, z = o.z - s.z, d = Math.hypot(x, z), c = d < .3 ? 1 : (x * dx + z * dz) / d; if (d > R || d > 1.2 && c < (on ? .1 : d < 2.6 ? .2 : .8)) continue; if (d > .6 && !m.world.clear(s.x, s.y + 1, s.z, o.x, o.y + (dog ? .6 : 1), o.z, BULLET) || d > 2 && !m.world.clear(s.x, s.y + .55, s.z, o.x, o.y + .6, o.z, BULLET)) continue;
    const v = d + (1 - c) * (on ? 8 : 9) + (o.cq?.k === 'floor' ? 3 : 0); if (v < bv) { bv = v; b = o; } } return b;
}
const cam = s => [-Math.sin(s.yaw), -Math.cos(s.yaw)], body = s => [-Math.sin(s.face), -Math.cos(s.face)];
// no stick: whoever the camera is on, or else whoever he is looking at, or else just ahead of him. The camera never turns him round for nothing
const aim9 = (m, s, R) => { const o = pick(m, s, ...cam(s), R) || (s.xo && dist2(s.xo.x, s.xo.z, s.x, s.z) < R ? s.xo : null); return o ? [o.x - s.x, o.z - s.z] : body(s); };

// what he wants to do. Everything comes through here, for a bot and for a friend on another machine too
export function wants(m, s, k, dx, dz) {
  const q = s.cq, now = m.time, t = q ? now - q.st : 0; if (Math.hypot(dx, dz) < .3) { if (k === 'roll' || k === 'hop' || k === 'log') return false; [dx, dz] = aim9(m, s, k === 'step' ? 9 : FAR); } if (k === 'roll' || k === 'hop' || k === 'log') { const a = Math.sin(s.yaw), c = Math.cos(s.yaw); [dx, dz] = [-a * dz + c * dx, -c * dz - a * dx]; k = 'step'; }
  if (k === 'draw') { if (q?.k === 'xone') { s.cq = null; return true; } if (q && !(q.k === 'xpalm' && q.done || q.k === 'xcatch' && q.done) || !s.grounded) return false; return pull(m, s); }
  if (k === 'step') { if (s.xC < 1 || q && !(q.k === 'xone' || q.k === 'xpalm' && q.done || q.k === 'xgun' || q.k === 'xspecs' || q.k === 'xcatch' && q.done)) return false; if (!step(m, s, dx, dz)) return false; if (q?.k === 'xone') s.cq.h9 = { w: q.w, lt: q.lt }; return true; }
  if (q) { if (k !== 'tap' && k !== 'grab') return false; if (q.k === 'xgun' || q.k === 'xone') { q.shoot = now; return true; } if (q.k === 'xpalm' && t > .05 || (q.k === 'xcatch' || q.k === 'xstep') && t > q.d * .5) { q.next = [dx, dz]; return true; } return false; }
  if (k === 'specs') { if (!s.grounded) return false; begin(m, s, 'xspecs', s, { d: 1 }); return true; }
  if (k === 'grab') { const o = pick(m, s, dx, dz, 4.5); if (!o) return wants(m, s, 'tap', dx, dz); if (!man(o) || solid(o) || guarded(s, o) || o.cq && o.cq.k !== 'stun' && o.cq.k !== 'hands') return palm(m, s, 1, dx, dz, o); const d = dist2(o.x, o.z, s.x, s.z); if (armed(o)) { free(m, o); begin(m, o, 'stun', s, { d: 1.1 }); const x = o.x - s.x, z = o.z - s.z; begin(m, s, 'xgun', o, { d: 4.6, w: SHOTS, x: x / (d || 1), z: z / (d || 1) }).g9 = o.g; if (d > 2) s.xP = now + .15; return true; } { const r = Math.max(0, d - .8); s.x += (o.x - s.x) / (d || 1) * r; s.z += (o.z - s.z) / (d || 1) * r; } grip(m, s, o, wall(m, s) ? 1 : 0); return true; }
  if (k === 'tap') return palm(m, s, 1, dx, dz); return false;
}
// Every blow starts with a flash: he is gone, and then he stands next to whoever gets it, each time on another side of them. Worked out by the machine his feet belong to. Returns [x, z] how far
const ROUND = [.7, -1.15, .45];
function flash(m, s, q) {
  const o = q.o, n = q.n - 1; if (o === s) return [q.x * q.w * 4, q.z * q.w * 4]; const D = dist2(o.x, o.z, s.x, s.z), a = Math.atan2(s.x - o.x, s.z - o.z), r = ROUND[n] * (D > 2.4 ? .6 : 1);
  for (const k of [r, -r, r * .4, 0]) { const X = o.x + Math.sin(a + k) * .92, Z = o.z + Math.cos(a + k) * .92; if (free9(m, X, s.y, Z) && Math.abs(m.world.floor(X, s.y, Z, .2, STEP) - s.y) < 1.2 && clear9(m, s, X, Z)) return [X - s.x, Z - s.z]; } return [q.x * q.w * 4, q.z * q.w * 4];
}
export function palm(m, s, n, dx, dz, o = pick(m, s, dx, dz, FAR, n > 1)) {
  const l = Math.hypot(dx, dz) || 1; let w = .85; dx /= l; dz /= l; if (!o) while (w < 2.5 && free9(m, s.x + dx * (w - .45), s.y, s.z + dz * (w - .45))) w += .4; if (o) { const x = o.x - s.x, z = o.z - s.z; w = Math.hypot(x, z) || .1; dx = x / w; dz = z / w; } const q = begin(m, s, 'xpalm', man(o) ? o : s, { n, x: dx, z: dz, w: Math.max(0, w - .85) / 4, d: LONG[n - 1] }); q.back = !!man(o) && facing(o, s.x, s.z) < -.2 && !helpless(o); q.v9 = o; if (w > 2) s.xP = m.time + HIT[n - 1] + .04; return true;
}
// out of the picture and back into it. n 1: behind somebody
function step(m, s, dx, dz) {
  const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; let b = null, bv = 1e9, n = 0, D = 0, o = null; for (const e of m.soldiers) { if (!up(e) || e.team === s.team || e.cloak > .5 || Math.abs(e.y - s.y) > .8) continue; const x = e.x - s.x, z = e.z - s.z, d = Math.hypot(x, z); if (d > 9 || d < .6 || (x * dx + z * dz) / d < .82) continue; for (const a of [0, .8, -.8]) { const f = e.face + a, X = e.x + Math.sin(f) * 1.05, Z = e.z + Math.cos(f) * 1.05; if (!free9(m, X, e.y, Z) || Math.abs(m.world.floor(X, e.y, Z, .2, STEP) - e.y) > STEP || !clear9(m, s, X, Z)) continue; const v = d + Math.abs(a); if (v < bv) { bv = v; b = [X - s.x, Z - s.z]; o = e; } break; } }
  if (b) { D = Math.hypot(...b); dx = b[0] / D; dz = b[1] / D; n = 1; } else { D = reach9(m, s, dx, dz)[0]; if (D < .8) return false; }
  s.xC -= 1; begin(m, s, 'xstep', o || s, { n, x: dx, z: dz, w: D / 4, d: .11 + D * .016 }); s.xP = m.time + s.cq.d + .08; return true;
}
// with nobody to step to: how far it goes, and over what. Anything a soldier could climb over does not stop him
function reach9(m, s, dx, dz, far = 5.6) {
  const w = m.world; let D = 0, hop = 0, over = 0, y1 = s.y, top9 = 0;
  for (let d = .5; d <= far + .01; d += .4) {
    const X = s.x + dx * d, Z = s.z + dz * d, f = w.floor(X, s.y + .1, Z, .2, STEP), y = s.y + over, line = over ? w.clear(s.x, y + .75, s.z, X, y + .75, Z, 1) : clear9(m, s, X, Z);
    if (line && f >= s.y - 1.2 && free9(m, X, f, Z) && w.free(X, f + .05, Z, .26, 1.4)) { D = d; hop = over; y1 = f; top9 = 0; continue; }
    const t = w.floor(X, s.y, Z, .3, 1.42), up = t - s.y; if (up < .3 || up > 1.4 || !w.free(X, t + .04, Z, .28, 1.25) || !w.clear(s.x, t + .7, s.z, X, t + .7, Z, 1)) { if (over && line && !free9(m, X, s.y, Z) && w.free(X, y + .04, Z, .28, 1.25)) continue; break; }
    over = Math.max(over, up); if (w.free(X, t + .04, Z, .28, 1.65)) top9 = [d, t];
  }
  if (top9 && D < .8) { D = top9[0]; y1 = top9[1]; hop = over; } /* nowhere to come down: he stays up there */ return [D, hop, y1];
}
// carried over it, on the machine that moves him. True: that was all the moving there is
export function vault(s, q, t) {
  if (q.n === 1) return false; if (q.over === undefined) { const r = reach9(s.match, s, q.x, q.z, q.w * 4); q.over = r[1] > 0 && Math.abs(r[0] - q.w * 4) < .25 ? { h: r[1], y: r[2], x0: s.x, y0: s.y, z0: s.z, D: r[0] } : null; }
  const o = q.over; if (!o) return false; const k = clamp(t / (q.d * .82), 0, 1), e = Math.min(1, k * 7, Math.max(0, (1 - k) * 7)); s.x = o.x0 + q.x * o.D * k; s.z = o.z0 + q.z * o.D * k; s.y = Math.max(o.y0 + (o.y - o.y0) * k, o.y0 + (o.h + .06) * e); if (k >= 1) s.y = o.y; s.vx = s.vz = s.vy = 0; s.grounded = true; s.airT = 0; s.viewY = s.y; return true;
}
const clear9 = (m, s, x, z) => m.world.clear(s.x, s.y + .9, s.z, x, s.y + .9, z, 1) && m.world.clear(s.x, s.y + .5, s.z, x, s.y + .5, z, 1);

// what happens while he does it, on the machine that decides
export function doing(m, s, q, t) {
  const o = q.o, now = m.time;
  if (q.k === 'xpalm') {
    if (!q.done && t > HIT[q.n - 1]) { q.done = true; if (o !== s && up(o)) { const x = o.x - s.x, z = o.z - s.z, l = Math.hypot(x, z) || 1; q.x = x / l; q.z = z / l; } land(m, s, q); } if (t < q.d && !(q.done && (s.in.ads && t > HIT[q.n - 1] + .1 || q.next && t > HIT[q.n - 1] + (q.n === 3 ? .4 : .22)))) return; s.cq = null; if (q.next) palm(m, s, q.n % 3 + 1, ...q.next); return;
  }
  if (q.k === 'xstep') { if (t < q.d) return; s.cq = null; if (q.n === 1) s.head = s.yaw; if (q.h9) { pull(m, s, q.h9, o); return; } if (q.next) palm(m, s, 1, ...(q.n === 1 ? cam(s) : q.next)); return; }
  if (q.k === 'xspecs') { if (!q.done && t > .5) { q.done = true; s.xS = Math.min(1, s.xS + .5); s.xB = 0; m.ev('slip', s, 3, Math.round(s.xS * 100)); } if (t >= q.d) s.cq = null; return; }
  if (q.k === 'xcatch') {
    const at = [.5, .5, .56, .26][q.n]; if (!q.done && q.n < 2) carry(m, s, q, t, at); if (!q.done && t > at) { q.done = true; const f = [-Math.sin(s.face), -Math.cos(s.face)]; for (const e of [o, q.b2]) { if (!e || !up(e) || dist2(e.x, e.z, s.x, s.z) > 3) continue; const x = e.x - s.x, z = e.z - s.z, l = Math.hypot(x, z) || 1; m.ev('cqhit', s, e, 3); m.noise(s, 8, 'step'); hurt(m, e, s, q.n === 3 ? 62 * (VS[e.kind] || 1) : e.foe ? 95 : 48, x / l, z / l, 'hit'); if (!up(e) || solid(e)) continue; const d = q.n === 1 && q.w9 ? q.w9 : q.n === 0 ? [-f[0], -f[1]] : [x, z]; toss(m, s, e, ...d, q.n > 1); s.cq = q; } open(m, s); }
    if (t >= q.d) { s.cq = null; if (q.next) palm(m, s, 1, ...q.next); } return;
  }
  if (q.k === 'xone') {
    if (!q.shoot) return; if (now - q.shoot > .3 && q.w) { q.shoot = 0; return; } if (!q.w) { if (now - q.lt < loadOf(s) - .3) q.shoot = 0; else q.shoot = now; return; } if (t < DRAW) { q.shoot = now; return; } q.shoot = 0; q.w = s.x1 = 0; q.lt = s.lastShotT = now; const e = q.e9, h9 = q.near && !solid(e), er = s.bot ? (1.15 - (s.bot.k?.moves ?? .5)) * .055 : 0, E = () => er ? er * s.bot.r.range(-1, 1) : 0, y = (e ? Math.atan2(s.x - e.x, s.z - e.z) : s.aimYaw) + E(), p = e ? Math.atan2(e.y + (e.eye ? e.eye * (h9 ? .97 : .8) : .6) - s.eyeY, dist2(e.x, e.z, s.x, s.z) || 1) + E() * .6 : s.aimPitch;
    m.ev('xshot', s, 7); m.noise(s, 70, 'shot'); m.ping(s); s.st.shots++; m.bullet(s, { ...WEAPONS.lone, id: 'lone', ...(h9 ? { dmg: [e.foe ? 600 : 240, 240] } : m.dead ? { dmg: [420, 300].map(d => d * rough(m, s) * (e?.K?.boss ? .5 : 1)) } : {}) }, y, p); if (m.dead && s.gun?.up) burst(m, s, y, p, e); if (h9 && !up(e)) medal(m, s, 'Point blank', 50); return;
  }
  // his hand on the wrist, then the gun is in it
  if (!q.done) { if (!up(o)) { s.cq = null; return; } if (t > .42) { q.done = true; q.lt = now; disarm(m, o); m.ev('disarm', s, o); const x = o.x - s.x, z = o.z - s.z; hurt(m, o, s, o.foe ? 60 : 34, x, z, 'hit'); if (up(o) && !solid(o)) { toss(m, s, o, x, z, true); s.cq = q; } medal(m, s, 'Borrowed', 50); } return; }
  const e = q.e9 = mark(m, s, o), g = q.g9; if (e) { const x = e.x - s.x, z = e.z - s.z, l = Math.hypot(x, z) || 1; q.x = x / l; q.z = z / l; } else [q.x, q.z] = cam(s);
  if (q.shoot && now - q.lt > .2 && q.w > 0) { q.shoot = false; q.w--; q.n = Math.min(4, q.n + 1); q.lt = now; s.lastShotT = now; const y = Math.atan2(-q.x, -q.z), p = e ? Math.atan2(e.y + (e.eye ? e.eye * .78 : .6) - s.eyeY, dist2(e.x, e.z, s.x, s.z) || 1) : s.pitch, G = { ...g, dmg: [64, 46], range: [14, 34], pellets: 0, headMul: 1.3, cls: 'Sidearm', pen: 0 }; m.ev('xshot', s, q.n); m.noise(s, 62, 'shot'); m.ping(s); s.st.shots++; m.bullet(s, G, y, p); }
  if (q.w <= 0 && now - q.lt > .42 || now - q.lt > 1.7 || t >= q.d) { if (!q.toss) { q.toss = now; q.w = 0; m.ev('xshot', s, 9); } else if (now - q.toss > .3) s.cq = null; }
}
// the one the camera means, in the open and not too far away. Never the one who just lost it, unless nobody else is left
function mark(m, s, not, R = 30, C = 1.1) { const [cx, cz] = cam(s); let b = null, bv = 9; for (const o of m.dogs.length ? [...m.soldiers, ...beasts(m, s)] : m.soldiers) { if (man(o) ? !up(o) || o.cloak > .5 : false) continue; if (o.team === s.team) continue; const x = o.x - s.x, z = o.z - s.z, d = Math.hypot(x, z) || .1; if (d > R) continue; const a = Math.acos(clamp((x * cx + z * cz) / d, -1, 1)), v = a + d * .02 + (o === not ? .9 : 0); if (a > (d < 3 ? Math.max(C, .5) : C) || v > bv || !m.world.clear(s.x, s.eyeY, s.z, o.x, o.y + (o.eye || 1) * .75, o.z, BULLET)) continue; bv = v; b = o; } return b; }
function land(m, s, q) {
  const o = q.o, n = q.n, near = e => dist2(e.x, e.z, s.x, s.z), L = new Set(); if (o !== s && up(o) && near(o) < 2.3 && Math.abs(o.y - s.y) < 1.4) L.add(o); for (const e of m.soldiers) { if (!up(e) || e.team === s.team || Math.abs(e.y - s.y) > 1.3 || e.cq?.k === 'thrown' || e.cq?.k === 'held') continue; const d = near(e); if (n === 3 ? d < 2.7 && facing9(q, s, e) > .25 : o === s && d < 1.7 && facing9(q, s, e) > .4) L.add(e); }
  m.noise(s, 6, 'step'); let hit = false; for (const e of L) { const x = e.x - s.x, z = e.z - s.z, l = Math.hypot(x, z) || 1; if (guarded(s, e) || e.bot?.parry?.(s)) { m.ev('clang', { x: e.x - x / l * .3, y: e.y + 1.1, z: e.z - z / l * .3, v: e }, s); continue; } hit = true; const flat = e.cq?.k === 'floor' && !solid(e), D = flat ? 9999 : WEAR[n - 1] * (q.back && e === o ? 1.6 : 1) * (e.foe ? 1.7 : VS[e.kind] || .8); m.ev('cqhit', s, e, flat ? 4 : n); hurt(m, e, s, D, x / l, z / l, flat ? 'finish' : 'hit'); if (q.back && e === o) medal(m, s, 'Never saw him', 25); if (!up(e) || solid(e)) continue; if (n === 3) { toss(m, s, e, x, z, true); s.cq = q; } else { free(m, e); e.yaw = Math.atan2(x, z); begin(m, e, 'stun', s, { d: n === 1 ? .8 : .7, x: x / l, z: z / l, w: n === 1 ? 1 : 1.4 }); } }
  for (const b of beasts(m, s)) { const d = near(b); if (Math.abs(b.y - s.y) > 1.8 || d > (n === 3 ? 2.8 : 2.3) || b !== q.v9 && d > .8 && facing9(q, s, b) < .3) continue; hit = true; m.ev('thud', { x: b.x, y: b.y + 1, z: b.z }, 'palm'); maul(m, b, s, [300, 360, 480][n - 1] * (b.K?.boss ? .5 : 1), q.x, q.z); }
  for (const d of m.dogs) if (!d.bk && d.alive && d.team !== s.team && near(d) < 2.2 && Math.abs(d.y - s.y) < 1.5) { m.hitDog(d, s, 220); hit = true; } for (const g of m.things) if (g.hp > 0 && g.team !== s.team && near(g) < 2 && Math.abs(g.y - s.y) < 1.5) { m.hitGear(g, s, 160); hit = true; } if (hit) open(m, s);
}
const facing9 = (q, s, e) => { const x = e.x - s.x, z = e.z - s.z; return (x * q.x + z * q.z) / (Math.hypot(x, z) || 1); };
// one of the dead claws at him while he stands there
export function shrug(m, s, b) {
  if (s.xP > m.time) return true; const big = b.K?.boss ? 2 : b.K?.r > .4 ? 1 : 0, ease = s.xOn; if (!ease && (s.cq || s.down || s.mantle || s.xB > m.time || !s.grounded)) return false; /* walking or running he slips them as well, it only costs him more */
  const c = [.07, .12, .2][big] * (ease ? 1 : 1.8); if (s.xS < c * .5) { spent(m, s); return false; } s.xS = Math.max(0, s.xS - c); s.xT = m.time; slid(m, s);
  if (ease && !big) { m.ev('thud', { x: b.x, y: b.y + 1, z: b.z }, 'palm'); maul(m, b, s, 340, 0, 0); } else if (!s.net) { const x = s.x - b.x, z = s.z - b.z, l = Math.hypot(x, z) || 1, k = (s.xSd ? 1 : -1) * (big ? 4.5 : 2.5); s.vx += -z / l * k; s.vz += x / l * k; } /* out from under it */
  return true;
}

// how his body moves meanwhile: [x, z] in metres per second
export function drift(s, q, t, dt) {
  const i = s.in, sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), walk = k => [(-sy * i.mz + cy * i.mx) * k, (-cy * i.mz - sy * i.mx) * k]; if (q.k === 'xstep') { const v = t < q.d ? q.w * 4 / q.d : 0; if (q.n === 1 && q.o !== s && t > q.d * .5) s.yaw = wrap(Math.atan2(s.x - q.o.x, s.z - q.o.z)); return [q.x * v, q.z * v]; }
  if (q.k === 'xone') return walk(s.in.ads ? 1.3 : 1.9); if (q.k === 'xpalm') { const M = q.fl ||= [...flash(s.match, s, q), 0], D = Math.hypot(M[0], M[1]), T = .045 + D * .016; if (t > .015 && M[2] < 1 && D > .05) { const k = Math.min(1, (t + dt - .015) / T), v = (k - M[2]) * D / dt; M[2] = k; return [M[0] / D * v, M[1] / D * v]; } const v = q.o !== s && dist2(q.o.x, q.o.z, s.x, s.z) < .8 ? 0 : t < HIT[q.n - 1] ? .5 : .9 * Math.max(0, 1 - (t - HIT[q.n - 1]) * 4); return [-Math.sin(s.face) * v, -Math.cos(s.face) * v]; } if (q.k === 'xgun') { if (t < .2 && q.o !== s) { const x = q.o.x - s.x, z = q.o.z - s.z, d = Math.hypot(x, z) || 1, v = Math.min(22, Math.max(0, d - .8) * 16); return [x / d * v, z / d * v]; } return t > .55 ? walk(2) : [0, 0]; } return [0, 0];
}
// reads his buttons. The trigger is the strike, holding it takes hold of somebody, the grenade buttons are the step and the glasses
export function buttons(s, locked, dt) {
  const m = s.match, i = s.in, q = s.cq, f = !!(i.trig !== undefined && !s.bot ? i.trig || i.hands : i.fire || i.melee), sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), dir = () => Math.hypot(i.mx, i.mz) > .35 ? [-sy * i.mz + cy * i.mx, -cy * i.mz - sy * i.mx] : [0, 0]; i.fire = i.melee = i.reload = false; if (s.bot) return; const L = i.lethal, G = i.tactical, Y = i.swap, was = [s.xF, s.xL, s.xG, s.xY]; s.xF = f; s.xL = L; s.xG = G; s.xY = Y; if (locked || s.down || s.mantle) { s.xH = 0; return; }
  if (q && helpless(s)) { if (f && !was[0]) act(m, s, 'tap'); if (L && !was[1]) act(m, s, 'step', ...dir()); s.xH = 0; return; } if (L && !was[1]) act(m, s, 'step', ...dir()); if (G && !was[2]) act(m, s, 'specs'); if (Y && !was[3]) act(m, s, 'draw'); else if (q?.k === 'xone' && (i.sprint || i.jump || i.slide) && Math.hypot(i.mx, i.mz) > .3 && m.time - q.st > .1 && !(s.xYt > m.time)) { s.xYt = m.time + .3; act(m, s, 'draw'); }
  if (f && !was[0]) { if (q) { act(m, s, 'tap', ...dir()); s.xH = 0; } else { s.xH = .0001; s.xD = dir(); } } else if (s.xH > 0) { if (f) { if ((s.xH += dt) > .2) { s.xH = 0; act(m, s, 'grab', ...dir()); } } else { const D = dir(); s.xH = 0; act(m, s, 'tap', ...(D[0] || D[1] ? D : s.xD)); } }
}
// a bot who is him. True: that was this step
export function think(b, dt) {
  const s = b.s, m = b.m, now = m.time, i = s.in, r = b.r, k = b.k?.moves ?? .5, q = s.cq; if (s.reviving || s.planting || b.goal?.save || m.frozen || s.mantle) return false; const rest = () => { i.fire = i.ads = i.melee = i.sprint = i.reload = i.swap = i.jump = i.lethal = i.tactical = i.use = i.slide = false; i.want = 0; i.mx = i.mz = 0; };
  if (q) { rest(); if (q.k === 'xpalm' && q.done && q.o !== s && q.o.cq && SWING.has(q.o.cq.k) && q.o.cq.o === s) { i.ads = true; b.xW = now + .5; } if (helpless(s) && s.xC >= 1 && now - q.st > .2 && r.chance(dt * (.3 + k * 1.2)) && act(m, s, 'step')) return true; if (q.k === 'held') { if (r.chance(dt * (3 + k * 4))) act(m, s, 'tap'); return true; } if (!MOVES9.has(q.k)) return true; const t = now - q.st; if (q.k === 'xone') return pistol(b, q, t, k, dt); if (q.k === 'xgun') { const e = q.e9; if (e) s.yaw = wrap(s.yaw + clamp(wrap(Math.atan2(s.x - e.x, s.z - e.z) - s.yaw), -9 * dt, 9 * dt)); if (q.done && e && e !== q.o && !q.shoot && now - q.lt > .24 + (1 - k) * .3) act(m, s, 'tap', e.x - s.x, e.z - s.z); return true; } if (!q.next && t > .2 && r.chance(dt * (6 + k * 10))) { const o = q.v9 || q.o, x = o.x - s.x, z = o.z - s.z; if (q.k === 'xpalm' && o !== s && (man(o) ? up(o) : o.hp > 0) && Math.hypot(x, z) < 5) act(m, s, 'tap', x, z); } return true; }
  let e = null, d = leash(b, 32); for (const o of m.dogs.length ? [...m.soldiers, ...beasts(m, s)] : m.soldiers) { if (o.team === s.team || man(o) && (!up(o) || o.cloak > .5) || Math.abs(o.y - s.y) > 4) continue; const w = dist2(o.x, o.z, s.x, s.z); if (w < d && m.world.clear(s.x, s.eyeY, s.z, o.x, o.y + (o.eye || 1) * .8, o.z)) { d = w; e = o; } }
  const shot = now - s.hurtT < .5 || now - (s.xT ?? -9) < .5; if (!e || !s.grounded) { if (e === null && s.grounded && s.xS < .45 && !shot && r.chance(dt * .8)) { rest(); act(m, s, 'specs'); return true; } return false; } if (now < (b.xW || 0)) { rest(); i.ads = true; b.aimAt(Math.atan2(s.x - e.x, s.z - e.z), 0, dt, 1.4); if (d > 3 && b.nav.straight(s.x, s.y, s.z, e.x, e.y, e.z)) b.moveDir(e.x - s.x, e.z - s.z, 1); return true; }
  if (man(e) && e.cq && d < 7 && SWING.has(e.cq.k) && b.xQ !== e.cq.st && s.xS > .2 && now > s.xB && facing(e, s.x, s.z) > .2) { b.xQ = e.cq.st; if (r.chance(.4 + k * .5)) { b.xW = now + .6; rest(); i.ads = true; return true; } }
  if (d > 7 && d < 34 && now > (b.xO || 0) && (s.x1 ?? 1) && !shot && !(man(e) && (solid(e) || e.kind || guarded(s, e)))) { b.xO = now + r.range(2.5, 6); if (r.chance(.3 + k * .4) && act(m, s, 'draw')) { rest(); return true; } }
  rest(); b.path = null; const x = e.x - s.x, z = e.z - s.z, flat = Math.abs(e.y - s.y) < 1, line = b.nav.straight(s.x, s.y, s.z, e.x, e.y, e.z), sees = e.g && facing(e, s.x, s.z) > .6; b.aimAt(Math.atan2(-x, -z), 0, dt, 1.5); const off = Math.abs(wrap(Math.atan2(-x, -z) - s.yaw)); if (now > (b.xA || 0) && flat && off < .5) {
    if (d < 8.5 && d > 2.2 && man(e) && sees && s.xC >= 1 && e.kind !== 'volt' && r.chance(.25 + k * .5) && act(m, s, 'step', x, z)) { b.xA = now + .05; return true; } if (d < 4 && man(e) && armed(e) && !solid(e) && r.chance(.3) && m.soldiers.some(o => o !== e && up(o) && o.team !== s.team && dist2(o.x, o.z, s.x, s.z) < 20) && act(m, s, 'grab', x, z)) { b.xA = now + .5; return true; } if (d < (sees ? 5.5 : 7) && !(man(e) && guarded(s, e)) && r.chance(.5 + k * .4) && act(m, s, 'tap', x, z)) { b.xA = now + r.range(.2, .5); return true; } b.xA = now + .12; }
  if (sees && s.xS > .3 && now > s.xB && (shot || d < 4 && e.g.blade) && s.xC < 2.2) { b.xW = now + r.range(.5, 1.1); i.ads = true; return true; } if (man(e) && guarded(s, e) && d < 3 && s.xC >= 1 && act(m, s, 'step', x, z)) return true;
  if (!line) { b.path = null; if (flat || !spring9(m, s, b, x, z, now)) return false; return true; } if (d > 9 && shot && s.xC >= 1 && now > (b.xJ || 0)) { b.xJ = now + .5; const a = r.chance(.5) ? .7 : -.7, c = Math.cos(a), n = Math.sin(a); if (act(m, s, 'step', x * c - z * n, z * c + x * n)) return true; } b.moveDir(x, z, 1); i.sprint = true; return true;
}
// a bot with the pistol in his hand: one careful shot, and if the other one is near enough he goes and delivers it in person
function pistol(b, q, t, k, dt) { const s = b.s, m = b.m, r = b.r, e = q.e9 || s.xo, i = s.in; if (!e || t > 6 || !q.w && m.time - q.lt > .3 && dist2(e.x, e.z, s.x, s.z) < 9) { act(m, s, 'draw'); return true; } const x = e.x - s.x, z = e.z - s.z, d = Math.hypot(x, z), y = Math.atan2(-x, -z); s.yaw = wrap(s.yaw + clamp(wrap(y - s.yaw), -7 * dt, 7 * dt)); b.moveDir(x, z, .8); i.sprint = false; if (q.w && !q.shoot && t > DRAW + (q.near ? .12 : .45 + (1 - k) * .6) && Math.abs(wrap(y - s.yaw)) < .1) { if (!q.near && d < 8 && d > 2.4 && s.xC >= 1 && man(e) && r.chance(.5) && act(m, s, 'step', x, z)) return true; act(m, s, 'tap', x, z); } return true; }
function spring9(m, s, b, x, z, now) { if (now < (b.xR || 0) || Math.hypot(x, z) > 16) return false; b.xR = now + 2; if (!spring(m, s, x, z)) return false; s.grounded = false; m.ev('jump', s); return true; }
