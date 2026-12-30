// Close combat for whoever plays that way: strikes that chain, grabs, holds, throws and wall slams.
// Two people are always in it together: each one's `cq` says what they are doing, since when, and with whom. The host decides, guests ask and are shown.
import { clamp, damp, dist2, wrap } from './util.js'; import { STEP, BULLET } from './world.js'; import { EYE, HEIGHT, RADIUS } from './soldier.js'; import { fly } from './leap.js';
export const KINDS = ['hit', 'reach', 'hold', 'throw', 'take', 'finish', 'stun', 'held', 'thrown', 'floor', 'rise', 'slash', 'leap', 'lunge', 'cast', 'feed', 'spin', 'flip', 'roll'], ASKS = ['roll', 'flip', 'tap', 'slash', 'grab', 'choke', 'throw', 'take', 'go'];
export const LEN = { hit: .44, reach: .24, throw: .62, take: .55, finish: .58, rise: .65, slash: .34, spin: .46, flip: .7, roll: .62 }, GAP = .46, REACH = 2.15, CHOKE = 1.25, WINDOW = 1.5;
export const up = s => s.alive && !s.down;
const VICTIM = new Set(['stun', 'held', 'thrown', 'floor', 'rise']); export const facing = (s, x, z) => { const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) || 1; return (-Math.sin(s.yaw) * dx - Math.cos(s.yaw) * dz) / d; };
export const helpless = s => !!s.cq && VICTIM.has(s.cq.k), busy = s => !!s.cq && s.cq.k !== 'hold', holding = s => s.cq?.k === 'hold' ? s.cq.o : null;
export const guarded = (a, v) => (!!v.g.shield || v.g.sword && v.ads > .5) && !v.cq && facing(v, a.x, a.z) > .4, solid = v => v.big || v.suit || v.kind === 'alucard'; // who cannot be grabbed or knocked over
// how long somebody can be held before they wriggle free
const grip = v => v.foe ? clamp(12 - v.maxHp / 38, 5, 10) : 3.2;

export function target(m, s, dx = 0, dz = 0, R = REACH) {
  const l = Math.hypot(dx, dz); if (l > .3) { dx /= l; dz /= l; } else { dx = -Math.sin(s.yaw); dz = -Math.cos(s.yaw); } let b = null, bv = 1e9;
  for (const o of m.soldiers) { if (!up(o) || o.team === s.team || o === s || Math.abs(o.y - s.y) > 1.2 || o.cq && (o.cq.k === 'held' || o.cq.k === 'thrown')) continue; const x = o.x - s.x, z = o.z - s.z, d = Math.hypot(x, z); if (d > R) continue; const c = d < .3 ? 1 : (x * dx + z * dz) / d; if (c < .35) continue; const w = m.world, h = o.cq?.k === 'floor' ? .3 : o.eye * .7; if (!w.clear(s.x, s.eyeY, s.z, o.x, o.y + h, o.z, BULLET) && !w.clear(s.x, s.y + .6, s.z, o.x, o.y + .5, o.z, BULLET)) continue; const v = d + (1 - c) * 1.6 + (o.cq?.o === s ? -.8 : 0) + (o.cq?.k === 'floor' ? .5 : 0); if (v < bv) { bv = v; b = o; } } return b;
}
export function begin(m, s, k, o, ex = {}) { if (s.throwing) { if (s.throwing.kind === 'frag' && s.throwing.cook > .1) m.items.push(m.mkItem(s, 'frag', s.x, s.y + 1, s.z, 0, 1, 0, 3.5 - s.throwing.cook)); s.throwing = null; } s.cq = { k, o, st: m.time, d: LEN[k] ?? 1, x: 0, z: 0, n: 0, c: 0, b: 0, w: 0, on: 0, ...ex }; s.meleeT = 0; s.lunge = null; s.reloadT = s.burstLeft = 0; s.sprinting = false; s.slideT = 0; s.planting = false; if (s.mount) s.mount = null; s.back = null; m.ev('cq', s, k, o, s.cq.n); return s.cq; }
// out of it, with the other one let go as well
export function free(m, s) { const q = s.cq; if (!q) return; s.cq = null; const o = q.o; if (o?.cq && o.cq.o === s && (q.k === 'hold' && o.cq.k === 'held' || q.k === 'held' && o.cq.k === 'hold')) { o.cq = null; if (o.stance === 2) o.in.want = 0; if (q.k === 'hold' && o.alive) begin(m, o, 'stun', s, { d: .5 }); } }
const hurt = (m, v, a, d, dx, dz, how) => m.damage(v, a, d, 'cqc', { dx, dz, x: v.x, y: v.y + 1.1, z: v.z, how });
export const medal = (m, a, t, n) => { if (a.seat || a.human) { m.award(a, n, t); m.ev('medal', a, t); } };
const strong = a => a.suit || a.big ? 1.4 : 1, soft = v => v.foe ? 1 : .42; // people with a hundred health are thrown just as far, and hurt less

// throws v along x, z. how: over the hip out of a hold, straight back after the last strike
function toss(m, a, v, dx, dz, back) {
  const l = Math.hypot(dx, dz) || 1, w = m.world; dx /= l; dz /= l; free(m, a); v.cq = null; const x = back ? v.x : a.x + dx * GAP, z = back ? v.z : a.z + dz * GAP, need = back ? 1.7 : 2.5; let h = 9; for (const y of [.5, 1.1]) { const r = w.ray(a.x, a.y + y, a.z, dx, 0, dz, need + 1, BULLET); if (r) h = Math.min(h, r.t); } const from = Math.hypot(x - a.x, z - a.z), slam = h < need + from * (back ? 1 : 0), len = slam ? Math.max(.05, h - .36 - from) : back ? 1.35 : 1.05;
  if (w.free(x, v.y + .2, z, .2, 1)) { v.x = x; v.z = z; } v.vx = v.vz = 0; v.yaw = slam ? Math.atan2(dx, dz) : back ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz); v.pitch = 0;
  begin(m, v, 'thrown', a, { x: dx, z: dz, n: slam ? 1 : back ? 2 : 0, w: len, d: slam ? .2 + len * .09 : .5, hit: new Set([v]) }); begin(m, a, 'throw', v, { x: dx, z: dz, n: slam ? 1 : back ? 2 : 0 }); if (v.foe) m.ev('yell', v, 'hit');
}
function strike(m, a, v, n) { begin(m, a, 'hit', v, { n, d: LEN.hit * (n === 3 ? 1.25 : 1) }); a.sw = m.time; }
const next = (m, s, dx, dz) => s.chT > m.time ? target(m, s, dx, dz, 3.4) : null;

// what somebody wants to do. True when it happened
export function act(m, s, k, dx = 0, dz = 0) {
  if (!s.cqc && !s.foe && s.cq?.k !== 'held' || !up(s) || m.frozen || m.over || s.mantle || s.ride) return false; if (m.out) { m.out.push(['cq', k, Math.round(dx * 100) / 100, Math.round(dz * 100) / 100]); s.askT = m.time; return true; }
  const q = s.cq, now = m.time, t = q ? now - q.st : 0;
  if (q?.k === 'held') { if (k !== 'tap') return false; q.b += .19; q.o.cq && (q.o.cq.b = q.b); if (q.b >= 1) { const a = q.o; toss(m, s, a, -Math.sin(s.yaw), -Math.cos(s.yaw)); medal(m, s, 'Counter', 50); } return true; }
  if (q && VICTIM.has(q.k)) return false;
  if (q?.k === 'hold') { const v = q.o; if (k === 'choke') { q.on = dx > 0 ? 1 : 0; return true; }
    if (k === 'throw') { if (Math.hypot(dx, dz) < .3) { dx = -Math.sin(s.yaw); dz = -Math.cos(s.yaw); } toss(m, s, v, dx, dz); return true; }
    if (k === 'take') { if (v.g.shield || v.g.hands || s.seat === undefined || !m.mode.drop) return false; begin(m, s, 'take', v); begin(m, v, 'stun', s, { d: 2.2 }); return true; }
    if (k === 'go') { free(m, s); return true; } return false; }
  if (k === 'throw' || k === 'choke' || k === 'take' || k === 'go') return false;
  if (k === 'roll') { const l = Math.hypot(dx, dz); if (q || s.ninja || l < .3) return false; const a = Math.sin(s.yaw), c = Math.cos(s.yaw); begin(m, s, 'roll', s, { x: (-a * dz + c * dx) / l, z: (-c * dz - a * dx) / l, hit: new Set() }); return true; }
  if (k === 'flip') { if (q || !s.ninja) return false; begin(m, s, 'flip', s, { x: Math.sin(s.yaw), z: Math.cos(s.yaw) }); return true; }
  if (q?.k === 'spin') { if (k !== 'tap' || t < .1) return false; q.next = [0, 0]; return true; }
  if (k === 'slash' && q) { if (q.k !== 'slash' || t < .12) return false; q.next = [9, 9]; return true; }
  if (q) { if (k === 'tap' && (q.k === 'hit' && t > .1 || q.k === 'throw' && t > .25 || q.k === 'finish' && t > .25)) { q.next = [dx, dz]; return true; } return false; }
  if (k === 'slash') { if (s.g.sword) cut(m, s, 1); return true; }
  const c = next(m, s, dx, dz), v = near1(m, s) || c || target(m, s, dx, dz); if (!v) { if (s.ninja && k === 'tap') spin(m, s, 1); return !!s.cq; } const x = v.x - s.x, z = v.z - s.z;
  if (v.cq?.o === s && (v.cq.k === 'hit' && !v.cq.done || v.cq.k === 'reach') && !solid(v)) { toss(m, s, v, x, z); medal(m, s, 'Counter', 50); return true; }
  if (v.cq?.k === 'feed') { begin(m, s, 'finish', v); return true; }
  if (v.cq?.k === 'floor') { if (k === 'grab') return false; begin(m, s, 'finish', v); return true; }
  if (s.ninja && k === 'tap' && !c && !s.sprinting) { spin(m, s, 1); return true; }
  if (k === 'grab') { if (solid(v) || guarded(s, v) || v.cq && v.cq.k !== 'stun') { strike(m, s, v, 1); return true; } begin(m, s, 'reach', v, { d: LEN.reach * (s.perks.has('quickdraw') ? .6 : 1) }); return true; }
  if (!solid(v) && !guarded(s, v) && (c || s.sprinting || s.slideT > 0 || s.runs && k === 'tap' && Math.hypot(dx, dz) > .3) && s.seat !== false) { if (Math.hypot(dx, dz) < .3 || c) { dx = x; dz = z; } if (c) { s.chN = (s.chN || 0) + 1; medal(m, s, s.chN > 1 ? `Chain of ${s.chN + 1}` : 'Chain', 25 * s.chN); const g = Math.hypot(x, z) || 1, r = Math.max(0, g - .8); if (m.world.free(s.x + x / g * r, s.y + .3, s.z + z / g * r, .25, 1) && !s.net) { s.x += x / g * r; s.z += z / g * r; } } toss(m, s, v, dx, dz); return true; }
  strike(m, s, v, 1); return true;
}
// the one on the ground, healing, goes before everybody else
const near1 = (m, s) => m.boss?.cq?.k === 'feed' && m.boss.alive && m.boss.team !== s.team && dist2(m.boss.x, m.boss.z, s.x, s.z) < 2.6 && Math.abs(m.boss.y - s.y) < 1.4 ? m.boss : null;
// round and round for as long as you keep tapping. Every third time around knocks them flat
function spin(m, s, n) { begin(m, s, 'spin', s, { n }); }
function whirl(m, s, n) { let got = false; for (const o of m.soldiers) { if (!up(o) || o.team === s.team || Math.abs(o.y - s.y) > 1.3 || o.cq?.k === 'thrown' || o.cq?.k === 'feed') continue; const x = o.x - s.x, z = o.z - s.z, d = Math.hypot(x, z) || .01; if (d > 1.95 || !m.world.clear(s.x, s.y + 1.1, s.z, o.x, o.y + 1, o.z, BULLET)) continue; if (guarded(s, o) || o.bot?.parry?.(s)) { m.ev('clang', { x: o.x, y: o.y + 1.1, z: o.z, v: o }, s); continue; } got = true; m.ev('cqhit', s, o, n); hurt(m, o, s, (n === 3 ? 55 : 38) * soft(o), x / d, z / d, 'hit'); if (!up(o) || solid(o)) continue; if (n === 3) { const k = s.cq; toss(m, s, o, x, z, true); s.cq = k; } else if (o.foe) { free(m, o); begin(m, o, 'stun', s, { d: .75, x: x / d, z: z / d }); } } m.noise(s, 7, 'step'); if (got) open(m, s); }
function cut(m, s, n) { begin(m, s, 'slash', s, { n, d: LEN.slash * (n === 3 ? 1.35 : 1) }); }
// everything in front of the blade
function reap(m, s, n) {
  const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), R = n === 3 ? 2.9 : 2.6, cos = n === 3 ? .55 : .1; m.noise(s, 8, 'step'); let got = false;
  for (const o of m.soldiers) { if (!up(o) || o.team === s.team || Math.abs(o.y - s.y) > 1.7) continue; const x = o.x - s.x, z = o.z - s.z, d = Math.hypot(x, z) || .01; if (d > R || d > .5 && (x * fx + z * fz) / d < cos || !m.world.clear(s.x, s.eyeY - .2, s.z, o.x, o.y + o.eye * .7, o.z, BULLET)) continue; if (guarded(s, o) || o.bot?.parry?.(s)) { m.ev('clang', { x: o.x - x / d * .3, y: o.y + 1.1, z: o.z - z / d * .3, v: o }, s); continue; } got = true; m.damage(o, s, (n === 3 ? 170 : 105) * (o.foe ? 1 : .6), 'katana', { dx: fx, dz: fz, x: o.x, y: o.y + o.eye * .7, z: o.z }); if (up(o) && !solid(o) && o.foe) { free(m, o); begin(m, o, 'stun', s, { d: .55, x: x / d, z: z / d }); } }
  for (const o of m.dogs) if (o.alive && o.team !== s.team && dist2(o.x, o.z, s.x, s.z) < R && Math.abs(o.y - s.y) < 1.7) { m.hitDog(o, s, 150); got = true; } if (got) open(m, s);
}
export function open(m, s) { s.chT = m.time + WINDOW * (s.perks.has('endurance') ? 1.4 : 1); }

// everything that is going on, once per step, on the machine that decides
export function run(m, dt) {
  const now = m.time; for (const s of m.soldiers) { const q = s.cq; if (!q) { if (s.chN && !(s.chT > now)) s.chN = 0; continue; } if (!s.alive || s.down) { free(m, s); continue; } const t = now - q.st, o = q.o;
    switch (q.k) {
      case 'spin': if (!q.done && t > .16) { q.done = true; whirl(m, s, q.n); } if (t >= q.d) { s.cq = null; if (q.next) spin(m, s, q.n % 3 + 1); } break;
      case 'roll': for (const e of m.soldiers) if (t > .1 && t < .5 && q.hit && !q.hit.has(e) && up(e) && e.team !== s.team && !solid(e) && !guarded(s, e) && !(e.cq && e.cq.k !== 'stun') && Math.abs(e.y - s.y) < .8 && dist2(e.x, e.z, s.x + q.x * .3, s.z + q.z * .3) < .75) { q.hit.add(e); m.ev('cqhit', s, e, 3); hurt(m, e, s, 25 * soft(e), q.x, q.z, 'roll'); if (up(e)) { free(m, e); e.yaw = Math.atan2(-q.x, -q.z); begin(m, e, 'floor', s, { d: e.foe ? 2 : .7, x: q.x, z: q.z, n: 2 }); } } if (t >= q.d) s.cq = null; break;
      case 'slash': if (!q.done && t > .1) { q.done = true; reap(m, s, q.n); } if (t >= q.d) { s.cq = null; if (q.next) q.next[0] === 9 ? cut(m, s, q.n % 3 + 1) : act(m, s, 'tap', ...q.next); } break;
      case 'hit': if (!q.done && t > .15) { q.done = true; const d = dist2(o.x, o.z, s.x, s.z); if (!up(o) || d > 2.1 || o.cq?.k === 'thrown' || o.cq?.k === 'held') break; const x = (o.x - s.x) / (d || 1), z = (o.z - s.z) / (d || 1); if (guarded(s, o) || o.bot?.parry?.(s)) { m.ev('clang', { x: o.x - x * .3, y: o.y + 1.1, z: o.z - z * .3, v: o }, s); break; }
          const big = s.big && !solid(o); m.ev('cqhit', s, o, q.n); m.noise(s, 7, 'step'); hurt(m, o, s, (s.foe ? 78 : [40, 45, 70][q.n - 1] * (solid(o) ? 1.8 : 1)) * soft(o) * strong(s), x, z, 'hit'); if (!up(o)) { open(m, s); break; } if (solid(o)) break; if (q.n === 3 || big) { const k = s.cq; toss(m, s, o, x, z, true); s.cq = k; } else if (o.foe) { free(m, o); begin(m, o, 'stun', s, { d: .85, x, z }); } }
        if (t >= q.d) { const nx = q.next; s.cq = null; if (nx && q.n < 3) { const v = up(o) && dist2(o.x, o.z, s.x, s.z) < 2.3 && o.cq?.k !== 'floor' && Math.hypot(...nx) < .3 ? o : target(m, s, ...nx, 2.5); if (v) { if (v.cq?.k === 'floor') begin(m, s, 'finish', v); else strike(m, s, v, q.n + 1); } } else if (nx) act(m, s, 'tap', ...nx); } break;
      case 'reach': if (t >= q.d) { s.cq = null; if (up(o) && dist2(o.x, o.z, s.x, s.z) < 1.9 && Math.abs(o.y - s.y) < 1 && !(o.cq && o.cq.k !== 'stun')) { free(m, o); begin(m, s, 'hold', o, { d: 99 }); begin(m, o, 'held', s, { d: 99 }); o.stance = 0; o.in.want = 0; if (o.foe) m.ev('yell', o, 'hit'); } } break;
      case 'hold': { if (!up(o) || o.cq?.k !== 'held' || o.cq.o !== s) { s.cq = null; break; } if (Math.abs(o.y - s.y) > .9 || !s.grounded && s.airT > .4) { free(m, s); break; }
        if (q.on) { q.c = Math.min(1, q.c + dt / (s.ninja ? .45 : CHOKE)); if (q.c >= 1) { s.cq = null; o.cq = null; hurt(m, o, s, 9999, -Math.sin(s.yaw) * .2, -Math.cos(s.yaw) * .2, s.ninja ? 'throat' : 'choke'); open(m, s); break; } } else q.c = Math.max(0, q.c - dt * .5);
        if (o.foe) { q.b += dt / grip(o) * (q.on ? .5 : 1); o.cq.b = q.b; if (q.b >= 1) { s.cq = o.cq = null; begin(m, s, 'stun', o, { d: .55 }); begin(m, o, 'stun', s, { d: .3 }); } }
        else { o.cq.b = q.b = Math.max(0, o.cq.b - dt * .22); if (t > grip(o)) { const f = [-Math.sin(s.yaw), -Math.cos(s.yaw)]; toss(m, s, o, ...f); } } break; }
      case 'take': if (!q.done && t > .3) { q.done = true; if (up(o) && !o.g.hands) { const G = o.gun; m.mode.drop(m, o, G); const d = m.drops[m.drops.length - 1], P = o.mk('m9', []); o.guns = [P]; o.cur = 0; o.lo = { ...o.lo, arms: [{ id: 'm9', att: [], camo: 'black' }] }; o.raiseT = .5; m.ev('arm', o); if (d && !s.guns.some(g => g.g.id === d.id)) { d.ammo = Math.max(d.ammo, G.g.mag * 2); m.mode.take(m, s, d); } else if (d) { const g = s.guns.find(g => g.g.id === d.id); g.spare = Math.min(g.g.spare, g.spare + G.g.mag * 2); m.drops.splice(m.drops.indexOf(d), 1); m.ev('pickup', s, 'ammo', G.g.mag * 2, d.id); } medal(m, s, 'Disarmed', 25); } } if (t >= q.d) s.cq = null; break;
      case 'finish': if (!q.done && t > .3) { q.done = true; if (up(o) && dist2(o.x, o.z, s.x, s.z) < 3) { const x = o.x - s.x, z = o.z - s.z, l = Math.hypot(x, z) || 1; m.ev('cqhit', s, o, 4); hurt(m, o, s, o.foe ? 9999 : 60, x / l * .3, z / l * .3, 'finish'); open(m, s); } } if (t >= q.d) after(m, s, q); break;
      case 'throw': if (t >= q.d) after(m, s, q); break;
      case 'held': if (o.cq?.k !== 'hold' || o.cq.o !== s) s.cq = null; else follow(m, s); break;
      case 'thrown': for (const e of m.soldiers) if (q.hit && !q.hit.has(e) && e !== o && up(e) && e.team === s.team && !solid(e) && Math.abs(e.y - s.y) < 1 && !(e.cq && e.cq.k !== 'stun') && Math.min(dist2(e.x, e.z, s.x, s.z), dist2(e.x, e.z, s.x + q.x * .8, s.z + q.z * .8)) < .8) { q.hit.add(e); m.ev('cqhit', o, e, 3); hurt(m, e, o, 55 * soft(e), q.x, q.z, 'bowl'); if (up(e)) { free(m, e); e.yaw = Math.atan2(-q.x, -q.z); begin(m, e, 'floor', o, { d: e.foe ? 2.6 : .8, x: q.x, z: q.z, n: 2 }); medal(m, o, 'Bowled over', 25); } }
        if (t >= q.d) { const slam = q.n === 1; m.ev('cqland', s, o, slam ? 1 : 0); m.noise(s, 12, 'land'); hurt(m, s, o, (slam ? 125 : q.n === 2 ? 30 : 85) * soft(s) * strong(o), q.x, q.z, slam ? 'slam' : 'throw'); if (up(s)) begin(m, s, 'floor', o, { d: s.foe ? slam ? 4.2 : 3.2 : .7, x: q.x, z: q.z, n: q.n }); if (slam) medal(m, o, 'Wall slam', 25); open(m, o); } break;
      case 'floor': if (t >= q.d) { if (q.n !== 1) s.yaw = wrap(s.yaw + Math.PI); begin(m, s, 'rise', o, { x: q.x, z: q.z, n: q.n, d: LEN.rise * (s.foe ? 1.2 : .8) }); } break;
      default: if (t >= q.d) s.cq = null;
    }
  }
}
function after(m, s, q) { s.cq = null; if (q.next) act(m, s, 'tap', ...q.next); }
// the one being held goes where the other one goes
export function follow(m, v) { const a = v.cq?.o; if (!a) return; const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), x = a.x + fx * GAP, z = a.z + fz * GAP; v.x = x; v.z = z; v.y = a.y; m.world.push(v, .26, 1.6, STEP); const ex = v.x - x, ez = v.z - z; if (!a.net && Math.hypot(ex, ez) > .02 && Math.hypot(ex, ez) < .8) { a.x += ex; a.z += ez; m.world.push(a, RADIUS, 1.6, STEP); } v.yaw = a.yaw; v.vx = a.vx; v.vz = a.vz; v.vy = 0; v.grounded = true; v.viewY = v.y; v.stance = 0; }

// reads the controls of somebody who fights like this. A quick press strikes, holding it grabs
export function controls(s, locked, dt) {
  const m = s.match, i = s.in, q = s.cq, mel = i.melee, down = mel && !s.mW; s.mW = mel; const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), dir = () => Math.hypot(i.mx, i.mz) > .35 ? [-sy * i.mz + cy * i.mx, -cy * i.mz - sy * i.mx] : [0, 0]; if (locked || s.down || s.mantle) { s.mP = 0; return; }
  if (s.g.sword) { const f = i.fire && !s.fW; s.fW = i.fire; i.fire = false; if (f && s.raiseT <= 0 && !s.throwing && q?.k !== 'hold') act(m, s, 'slash'); }
  if (q?.k === 'hold') {
    const w = s.cqW ||= {}, hit = k => { const r = i[k] && !w[k]; w[k] = i[k]; return r; }, sw = hit('swap'), rl = hit('reload') | hit('use'); i.jump = i.slide = i.sprint = i.swap = i.use = i.lethal = i.tactical = i.melee = i.alt = false; if (!s.perks.has('hands')) i.reload = false; i.want = 0; if (sw) act(m, s, 'go'); else if (rl && !s.g.sword && !(s.perks.has('hands') && s.gun.mag < s.g.mag * .5)) act(m, s, 'take'); if (!s.cq || s.cq !== q) return;
    if (down) s.hP = .0001; else if (mel && s.hP > 0) { s.hP += dt; if (s.hP > .2 && !s.chk) { s.chk = true; act(m, s, 'choke', 1); } } else if (!mel) { if (s.chk) { s.chk = false; act(m, s, 'choke', 0); } else if (s.hP > 0) act(m, s, 'throw', ...dir()); s.hP = 0; } return;
  } s.hP = 0; s.chk = false; if (s.cqW) s.cqW = null;
  if (q) { i.melee = false; if (down) act(m, s, 'tap', ...dir()); s.mP = 0; return; }
  if (down && s.meleeT <= 0 && !s.throwing) { const D = dir(), c = next(m, s, ...D), t = near1(m, s) || c || target(m, s, ...D); if (!t && s.ninja) { i.melee = false; act(m, s, 'tap'); } else if (t && s.cqc) { i.melee = false; if (c || s.sprinting || s.slideT > 0) { act(m, s, 'tap', ...D); s.mP = 0; } else s.mP = .0001; } }
  else if (s.mP > 0) { i.melee = false; if (mel) { s.mP += dt; if (s.mP > .17) { s.mP = 0; act(m, s, 'grab', ...dir()); } } else { s.mP = 0; act(m, s, 'tap', ...dir()); } }
}
// moves a body that is not its own master, or is in the middle of a move
export function body(s, dt) {
  const q = s.cq, m = s.match, w = m.world, t = m.time - q.st, o = q.o; s.ads = Math.max(0, s.ads - dt * 6); s.sprinting = false; let vx = 0, vz = 0, want = 0;
  if (q.k === 'hit' || q.k === 'reach' || q.k === 'finish') { const x = o.x - s.x, z = o.z - s.z, d = Math.hypot(x, z) || 1, g = q.k === 'finish' ? .75 : .85; if (d > g && t < .3) { const v = Math.min(7, (d - g) * 11); vx = x / d * v; vz = z / d * v; } if (s.bot || q.k !== 'finish') s.yaw = wrap(s.yaw + wrap(Math.atan2(-x, -z) - s.yaw) * (1 - Math.exp(-(s.bot ? 14 : 5) * dt))); }
  else if (q.k === 'thrown') { const v = q.w / Math.max(.1, q.d); if (t < q.d) { vx = q.x * v; vz = q.z * v; } want = q.n === 1 ? 0 : t > q.d * .5 ? 2 : 0; } else if (q.k === 'floor') want = q.n === 1 ? 1 : 2; else if (q.k === 'rise') want = t < q.d * .4 ? 1 : 0; else if (q.k === 'stun' && t < .15) { vx = q.x * 2.2; vz = q.z * 2.2; }
  if (q.k === 'slash') { const i = s.in, sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), l = Math.max(1, Math.hypot(i.mx, i.mz)), a = 3.6 / l, st = t < .16 ? 3.4 : 0; vx = (-sy * i.mz + cy * i.mx) * a - sy * st; vz = (-cy * i.mz - sy * i.mx) * a - cy * st; s.ads = 0; }
  if (q.k === 'leap') { fly(s, q, t); s.save(); s.common(dt); return; } if (q.k === 'lunge') { const v = t < .2 ? -.8 : q.done ? 2 : t < q.d - .12 ? 12.5 : 3; vx = q.x * v; vz = q.z * v; want = t < .2 ? 1 : 0; } if (q.k === 'feed') want = 2; if (q.k === 'flip') { const v = 7.2 * Math.min(1, (q.d - t) * 5); vx = q.x * v; vz = q.z * v; } if (q.k === 'roll') { const v = 6.9 * Math.min(1, (q.d - t) * 6 + .45); vx = q.x * v; vz = q.z * v; want = 1; } if (q.k === 'spin') { const i = s.in, sy = Math.sin(s.yaw), cy = Math.cos(s.yaw); vx = (-sy * i.mz + cy * i.mx) * 3; vz = (-cy * i.mz - sy * i.mx) * 3; }
  s.stance = want; s.in.want = want === 2 ? 0 : want; s.vx = vx; s.vz = vz; s.moving = Math.hypot(vx, vz); if (q.k === 'held') { follow(m, s); s.eye = damp(s.eye, 1.52, 11, dt); s.prone = damp(s.prone, 0, 9, dt); s.save(); s.common(dt); return; }
  const n = Math.max(1, Math.ceil(s.moving * dt / .15)); for (let k = 0; k < n; k++) { s.x += vx * dt / n; s.z += vz * dt / n; w.push(s, q.k === 'thrown' || q.k === 'floor' ? .24 : RADIUS, HEIGHT[want === 2 ? 1 : want], STEP); } s.x = clamp(s.x, w.minX + 3.3, w.maxX - 3.3); s.z = clamp(s.z, w.minZ + 3.3, w.maxZ - 3.3);
  const f = w.floor(s.x, s.y, s.z, .2, STEP); if (s.y > f + STEP || !s.grounded) { s.grounded = false; s.vy -= 16 * dt; s.y += s.vy * dt; if (s.y <= f) { const v = -s.vy; s.y = f; s.vy = 0; s.grounded = true; s.airT = 0; if (v > 9) { m.damage(s, o && o !== s && o.team !== s.team && !m.out ? o : null, (v - 9) * 26, 'fall'); if (!s.alive) return; } } } else { s.y = f; s.vy = 0; }
  s.viewY = s.grounded ? damp(s.viewY, s.y, 16, dt) : s.y; s.eye = damp(s.eye, want === 1 && q.k === 'floor' ? .82 : EYE[want], want === 2 ? 14 : 9, dt); s.prone = damp(s.prone, want === 2 ? 1 : 0, 14, dt); s.save(); s.common(dt);
}

// ---------- how the others use it ----------
// true: this is all they do right now
export function brain(b, dt) {
  const s = b.s, m = b.m, now = m.time, q = s.cq, r = b.r, k = b.k?.moves ?? .5, i = s.in; if (m.frozen) return false; const still = () => { i.fire = i.ads = i.melee = i.sprint = i.jump = i.reload = i.swap = i.use = i.slide = i.alt = false; i.mx = i.mz = 0; };
  if (q) {
    if (q.k === 'held') { still(); if (!s.foe && r.chance(dt * (2.4 + k * 4))) act(m, s, 'tap'); return true; } if (VICTIM.has(q.k)) { still(); b.path = null; return true; }
    if (q.k !== 'hold') { still(); const o = q.o; if (!q.next && !s.foe && now - q.st > .22 && r.chance(dt * (5 + k * 9))) { if (q.k === 'hit' ? up(o) : s.chT > now || q.k === 'throw') { const v = q.k === 'hit' ? null : target(m, s, 0, 0, 3.2); act(m, s, 'tap', v ? v.x - s.x : 0, v ? v.z - s.z : 0); } } return true; }
    still(); if (s.foe) return true; const t = now - q.st, L = m.soldiers.filter(e => e !== q.o && up(e) && e.team !== s.team && !helpless(e) && dist2(e.x, e.z, s.x, s.z) < 20 && Math.abs(e.y - s.y) < 4 && m.world.clear(s.x, s.eyeY, s.z, e.x, e.eyeY - .1, e.z)).sort((a, c) => dist2(a.x, a.z, s.x, s.z) - dist2(c.x, c.z, s.x, s.z)), e = L[0], d = e ? dist2(e.x, e.z, s.x, s.z) : 99; if (t < .35) return true;
    if (e && d < 3.4) { act(m, s, 'throw', e.x - s.x, e.z - s.z); return true; } if (e && t < 3.4 && s.gun.mag > 0 && !s.g.shield) { q.on && act(m, s, 'choke', 0); const a = b.aimAt(Math.atan2(s.x - e.x, s.z - e.z), Math.atan2(e.y + e.eye * .74 - s.eyeY, d), dt, .8); i.ads = true; if (Math.abs(a) < .06 + .25 / d) i.fire = !(s.g.semi || s.g.burst || s.g.bolt || s.g.pellets) || (b.press -= dt) < 0 && (b.press = r.range(.12, .26), true); return true; }
    if (!q.plan) { q.plan = 1; let w = null; for (let j = 0; j < 8; j++) { const a = j * .785, x = Math.cos(a), z = Math.sin(a), h = m.world.ray(s.x, s.y + 1.1, s.z, x, 0, z, 2, BULLET); if (h && r.chance(.7)) w = [x, z]; } if (w) { act(m, s, 'throw', ...w); return true; } } if (!q.on) act(m, s, 'choke', 1); return true;
  }
  if (s.g.sword && blade(b, dt)) return true;
  if ((s.seat || !m.mode.coop && m.boss?.team !== s.team) && m.boss?.cq?.k === 'feed' && end(b, dt)) return true;
  if (s.runs && now - s.hurtT < .25 && now > (b.rollT || 0) && s.grounded && !s.reviving && !s.planting && !s.throwing) { b.rollT = now + r.range(3, 8); if (r.chance(.25 + k * .5)) { const a = r.chance(.5) ? 1 : -1; if (act(m, s, 'roll', a, r.range(-.2, .7))) { still(); return true; } } }
  if (now < (b.cqN || 0) || s.reviving || s.planting || s.throwing || s.mantle || !s.grounded || s.ride) return false; const t = target(m, s); if (!t && s.cqc && b.moveDir) return dash(b, dt); if (!t || !(s.cqc || s.foe && t.cqc)) return false; const mine = t.cq?.o === s && (t.cq.k === 'hit' || t.cq.k === 'reach'); b.cqN = now + (mine ? .3 : r.range(.15, .4));
  if (s.foe) { if (s.g.shield && !s.big) return false; const big = s.big; if (!big && !t.cq && !solid(t) && s.kind && s.maxHp >= 180 && now > (m.grabT || 0) && r.chance(.25)) { m.grabT = now + 14; still(); act(m, s, 'grab', t.x - s.x, t.z - s.z); return true; } if (r.chance(big ? .5 : .3) && now - (s.sw || -9) > (big ? 1.6 : 1.3)) { still(); act(m, s, 'tap', t.x - s.x, t.z - s.z); return true; } return false; }
  if (mine ? !r.chance(.25 + k * .55) : !r.chance(solid(t) ? .06 : .4 + k * .4)) return false; still(); { const tap = t.cq?.k === 'floor' || solid(t) || r.chance(.45), hit = tap && r.chance(.6); act(m, s, tap ? 'tap' : 'grab', hit ? 0 : t.x - s.x, hit ? 0 : t.z - s.z); } return !!s.cq;
}
// somebody with only a sword: get close behind the raised blade, then cut. A bot has it when a player who was him has left
function blade(b, dt) {
  const s = b.s, m = b.m, now = m.time, i = s.in, r = b.r; if (m.boss?.cq?.k === 'feed' || s.reviving || b.goal?.save || !s.grounded) return false; let e = null, d = 26; for (const o of m.soldiers) if (o.team !== s.team && up(o) && Math.abs(o.y - s.y) < 2.5) { const q = dist2(o.x, o.z, s.x, s.z); if (q < d && m.world.clear(s.x, s.eyeY, s.z, o.x, o.eyeY - .1, o.z)) { d = q; e = o; } } if (!e) return false;
  i.fire = i.ads = i.melee = i.sprint = i.reload = i.swap = i.jump = i.lethal = i.tactical = false; i.want = 0; b.aimAt(Math.atan2(s.x - e.x, s.z - e.z), 0, dt, 1.3); if (d < 2.4) { if (r.chance(dt * 9)) act(m, s, 'slash'); return true; } if (!b.nav.straight(s.x, s.y, s.z, e.x, e.y, e.z)) return false; b.path = null; b.moveDir(e.x - s.x, e.z - s.z, 1); if (d < 13 && facing(e, s.x, s.z) > .7) i.ads = true; else i.sprint = true; return true;
}
// he is down: somebody has to get over there. The closest one goes, after giving a player nearby the chance
function end(b, dt) {
  const s = b.s, m = b.m, B = m.boss, now = m.time, d = dist2(B.x, B.z, s.x, s.z), i = s.in, L = m.soldiers.filter(o => (m.mode.coop ? o.seat : o.team === s.team) && up(o) && !o.cq); if (!B.alive || s.reviving || s.mantle || s.planting || d > (m.mode.coop ? 45 : 16)) return false; if (L.some(o => o.human && dist2(o.x, o.z, B.x, B.z) < 14) && now - B.cq.st < 4) return false; if (L.some(o => o !== s && o.bot && dist2(o.x, o.z, B.x, B.z) < d)) return false;
  if (d < 1.7 && Math.abs(B.y - s.y) < 1.2) { b.path = null; begin(m, s, 'finish', B); return true; } i.fire = i.ads = i.melee = false; i.want = 0; if (d < 7 && b.nav.straight(s.x, s.y, s.z, B.x, B.y, B.z)) { b.path = null; b.aimAt(Math.atan2(s.x - B.x, s.z - B.z), 0, dt, 1.2); b.moveDir(B.x - s.x, B.z - s.z, 1); i.sprint = true; return true; }
  if (b.endP !== B.cq.st || !b.path) { if (now < (b.endT || 0)) return false; b.endT = now + .8; const n = b.nav, a = n.nodeAt(B.x, B.y, B.z), t = a < 0 ? b.nearSpot(B.x, B.y, B.z, 5) : -1; if (!b.go(a >= 0 ? a : t >= 0 ? n.t[t] : -1, 0)) return false; b.endP = B.cq.st; } b.gazeAlong?.(dt); b.aimAt(b.gaze.yaw, 0, dt, .8); if (b.follow(dt, 1, true)) b.path = null; return true;
}
// close enough, and not too many of them: go and get him
function dash(b, dt) {
  const s = b.s, m = b.m, now = m.time, i = s.in, r = b.r, near = e => dist2(e.x, e.z, s.x, s.z), ok = e => e && up(e) && !solid(e) && !guarded(s, e) && Math.abs(e.y - s.y) < .6 && near(e) < 9 && !(e.g.cls === 'Shotgun' && facing(e, s.x, s.z) > .6 && near(e) > 3); let R = b.rsh;
  if (!R && now > (b.rshT || 0)) { b.rshT = now + r.range(.5, .9); if (s.hp < s.maxHp * .55 || s.reviving || b.goal?.save) return false; let e = null, n = 0; for (const q of m.soldiers) if (q.team !== s.team && up(q) && near(q) < 16 && Math.abs(q.y - s.y) < 2 && m.world.clear(s.x, s.eyeY, s.z, q.x, q.eyeY - .1, q.z)) { n++; if (ok(q) && (!e || near(q) < near(e))) e = q; } if (e && n < 3 && m.world.clear(s.x, s.y + .5, s.z, e.x, e.y + .5, e.z) && r.chance((near(e) < 5 ? .3 : .12) + (b.T?.aggr || 0) * .35 + (facing(e, s.x, s.z) < .3 ? .3 : 0) + (s.gun.mag < 5 ? .3 : 0))) R = b.rsh = { e, t: now + 1.9 }; }
  if (!R) return false; if (now > R.t || !ok(R.e) || !m.world.clear(s.x, s.y + .5, s.z, R.e.x, R.e.y + .5, R.e.z)) { b.rsh = null; b.rshT = now + 3; return false; } const x = R.e.x - s.x, z = R.e.z - s.z; b.path = null; i.want = 0; i.fire = i.ads = i.melee = false; b.aimAt(Math.atan2(-x, -z), 0, dt, 1.2); b.moveDir(x, z, 1); i.sprint = true; return true;
}
// over the wire
export const pack = m => m.close ? m.soldiers.filter(s => s.cq).map(({ id, cq: q }) => [id, KINDS.indexOf(q.k), q.o?.id ?? -1, Math.round(q.st * 100) / 100, Math.round(q.d * 100) / 100, Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100, q.n, Math.round(q.c * 10) / 10, Math.round(q.b * 10) / 10, Math.round(q.w * 100) / 100, q.on]) : 0;
export function unpack(m, L) { const N = v => typeof v === 'number' && isFinite(v) ? v : 0, on = new Set(); if (Array.isArray(L)) for (const a of L.slice(0, m.soldiers.length)) { if (!Array.isArray(a)) continue; const s = m.soldiers[a[0]], k = KINDS[a[1]], o = m.soldiers[a[2]]; if (!s || !k || !o || !m.close) continue; on.add(s); const q = { k, o, st: N(a[3]), d: clamp(N(a[4]), .05, 99), x: clamp(N(a[5]), -1, 1), z: clamp(N(a[6]), -1, 1), n: clamp(N(a[7]) | 0, 0, 4), c: clamp(N(a[8]), 0, 1), b: clamp(N(a[9]), 0, 1), w: clamp(N(a[10]), 0, 3), on: a[11] ? 1 : 0 }, p = s.cq; if (p && p.k === k && p.st === q.st) { p.c = q.c; p.b = q.b; p.on = q.on; continue; } s.cq = q; if (s === m.human && s.alive) { s.meleeT = 0; s.throwing = null; s.reloadT = 0; s.sprinting = false; s.slideT = 0; s.mount = s.back = null; if (k === 'thrown') { s.yaw = q.n === 1 ? Math.atan2(q.x, q.z) : q.n === 2 ? Math.atan2(-q.x, -q.z) : Math.atan2(q.x, q.z); s.pitch = 0; } if (k === 'rise' && q.n !== 1) s.yaw = wrap(s.yaw + Math.PI); } } for (const s of m.soldiers) if (s.cq && !on.has(s)) { s.cq = null; if (s === m.human) s.in.want = 0; } }
