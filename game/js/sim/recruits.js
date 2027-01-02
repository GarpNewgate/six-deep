// The Commander comes alone. Whoever he puts to sleep or chokes out goes up on a balloon and comes back on his side, three of them at a time at most.
// A few places per side stand ready from the start of the match, so every machine in a room counts the same people. They are empty until he fills one.
import { Soldier } from './soldier.js'; import { KIND, lookOf } from './survdata.js'; import { clamp, dist2, wrap } from './util.js'; import { gain, worth, dose, sidearm, crewLo } from './rnd.js'; import { fixLoadout, OUTFITS } from './data.js'; import { begin, free, open, rough, up, medal, solid } from './cqc.js'; import { BULLET } from './world.js';
export const MOST = 3, BACK = 4.5, RALLY = { wait: 32, r: 15, d: 10 }, ZZ = 4; // ZZ: the way of lying that means fast asleep
export const camp = s => !!s && !!(s.extra || s.seat === false); // a soldier of the campaign kind, theirs or ours. He shouts, he is never on a microphone
export const asleep = s => s.cq?.k === 'floor' && s.cq.n === ZZ, leads = s => s.hero === 'commander', lifts = s => s.hero === 'commander' || s.hero === 'alligator' /* who carries the balloons, and whose hands put people out instead of killing them */, out9 = s => s.koT > 0, rallied = (m, s) => s.raU > m.time;
export const MEDS = { stim: { at: .42, d: .78, T: .9 }, ration: { at: 1, d: 1.35, T: .8 } };

export function muster(m) {
  m.spare = [[], []]; const o = m.o; if (!o.blades && !o.recruits && !(m.dead && o.heroes) || m.mode.bonus || m.mode.id === 'boogey') return;
  for (const t of m.mode.coop ? [0] : [0, 1]) for (let i = 0; i < MOST; i++) { const d = m.side[t][0].def, s = new Soldier(m, m.soldiers.length, t, { ...d, id: 'x' + t + i, own: null, name: 'Recruit', loadout: blank() }, false); s.extra = true; s.pingT = -99; s.px = s.pz = 0; s.peer = null; if (m.dead) { s.seat = s.off = s.foe = false; s.got = new Set(); s.cash = 0; s.belt = {}; s.tasks = []; s.self = 0; } m.soldiers.push(s); m.side[t].push(s); m.spare[t].push(s); }
}
const blank = () => fixLoadout({ primary: 'sc2010', att: [], secondary: 'm9', att2: [], lethal: 'none', tactical: 'none', perks: [], wild: [], pack: 'assault', gcamo: 'black', gcamo2: 'black' });
export const mine = (m, a) => (m.spare?.[a.team] || []).filter(s => s.lead9 === a && (s.alive || s.due9)), room = (m, a) => leads(a) && mine(m, a).length < MOST && (m.spare?.[a.team] || []).some(s => !s.alive && !s.due9);

// he is on the floor, and somebody of his own is still there to get him up
export const helped = (m, a) => mine(m, a).some(q => q.alive && !q.down);
export const MIND = {}; // their brain puts itself in here: loading it from this file would go round in a circle
// Who comes back is always an ordinary soldier of a campaign, never the player it was: one of Survival's own keeps the rank, anybody else gets one. A hero or a villain is worth an elite one and no more. Everybody in the room works it out by themselves
const RANKS = ['regular', 'hardened', 'veteran'], rank = (a, v) => v.extra && KIND[v.rk9] ? v.rk9 : v.hero || v.kind && (KIND[v.kind]?.boss || KIND[v.kind]?.big) ? 'elite' : v.foe && ['easy', 'elite', ...RANKS].includes(v.kind) ? v.kind : v.team === a.team ? 'hardened' : RANKS[v.id % 3];
// whoever comes back wears the olive drab of his own company. The harder ones have more on
const FREE = (k, n) => ({ ...lookOf(k), ...OUTFITS.free.look, head: ['elite', 'veteran'].includes(k) ? 'helmet' : n % 3 ? 'beanie' : 'cap', rig: ['elite', 'veteran'].includes(k) ? 'plate' : 'field' });
// and under a new name: an animal, the way his people have always done it. Worked out from who it is, so that every screen in an online match says the same
export const CODE = 'Badger Buffalo Caribou Cobra Condor Cormorant Coyote Crane Dingo Dolphin Falcon Ferret Gazelle Gecko Gibbon Goshawk Heron Hippo Hornet Hyena Ibex Iguana Impala Jaguar Kingfisher Koala Lynx Macaw Mammoth Marlin Marten Mongoose Moose Narwhal Newt Osprey Otter Panther Peacock Pelican Piranha Platypus Porcupine Puffin Puma Python Quail Rhino Salamander Scorpion Sparrow Stork Swallow Tapir Tarantula Toucan Vulture Walrus Warthog Wolverine Wombat Yak Zebra'.split(' ');
const codename = (m, s, a, v) => { const on = m.soldiers?.filter(q => q !== s && q.lead9).map(q => q.name) || []; let i = v.id * 13 + s.id * 29; for (const c of String(v.def?.name || v.name || '')) i = (i * 31 + c.charCodeAt(0)) % 99991; i %= CODE.length; for (let k = 0; k < CODE.length && on.includes(CODE[i]); k++) i = (i + 1) % CODE.length; return CODE[i]; };
export function dress(m, s, a, v) {
  const k = s.rk9 = rank(a, v), K = KIND[k]; s.name = codename(m, s, a, v); s.baseHp = k === 'elite' ? 150 : 100; s.def = { ...s.def, name: s.name, temper: K.temper, look: FREE(k, s.id), voice: v.def?.voice, head: null }; s.lead9 = a; if (m.big) { s.sq = a.sq; s.sqo = a.sqo; s.kit ||= 'assault'; } s.fresh9 = true;
}
// one of the workshop's guns, better ones the further it has come
function issue(s, a) { const A = sidearm(s, a); s.setLoadout(crewLo(A.id, A.att)); }
export function enlist(m, a, v) {
  const s = (m.spare?.[a.team] || []).find(q => !q.alive && !q.due9); if (!s || !room(m, a)) return false; dress(m, s, a, v); const K = { ...KIND[s.rk9], charge: 0 };
  issue(s, a); s.due9 = m.time + BACK; s.boss = a; s.bot = new MIND.Grunt(m, s, K, clamp(K.aim + .22, .4, .8)); m.ev('recruit', s, a, v); return true;
}
// where he walks in from: close to the one he belongs to, out of everybody's sight if there is such a place
function door(m, a) {
  const n = m.nav; let b = null, bv = 1e9; for (let i = 0; i < 46; i++) { const an = m.rng.next() * 6.283, d = m.rng.range(2.5, 11), x = a.x + Math.cos(an) * d, z = a.z + Math.sin(an) * d, e = n.nodeAt(x, a.y, z); if (e < 0 || Math.abs(n.y[e] - a.y) > 1.6 || Math.hypot(n.x[e] - x, n.z[e] - z) > 1.2 || n.joined && !n.joined(e, n.nodeFrom(a.x, a.y, a.z))) continue; const p = { x: n.x[e], y: n.y[e], z: n.z[e] }; let v = Math.abs(d - 5); for (const f of m.soldiers) if (f.alive && f.team === a.team) { if (Math.abs(f.y - p.y) < 1.5 && dist2(f.x, f.z, p.x, p.z) < 1.1) v += 6; } else if (f.alive && dist2(f.x, f.z, p.x, p.z) < 40 && m.world.clear(f.x, f.eyeY, f.z, p.x, p.y + 1.4, p.z, BULLET)) v += 9; if (v < bv) { bv = v; b = p; } } return b || { x: a.x, y: a.y, z: a.z };
}
// A new round: whoever is still standing goes into it with him, as long as he lived through the last one himself. Everybody else is gone
const stays = s => { const a = s.lead9; return !!a && a.alive && leads(a) && a.team === s.team && (s.alive || s.due9 > 0); }; // crawling is not dead
export function clear(m, first) { for (const L of m.spare || []) for (const s of L) { s.on9 = !first && stays(s); s.due9 = 0; if (!s.on9) s.lead9 = null; s.alive = false; s.respawnAt = s.raU = 0; s.cq = null; } }
export function carry(m) { for (const L of m.spare || []) for (const s of L) if (s.on9) { const a = s.lead9; s.on9 = false; if (!a?.alive || !leads(a)) { s.lead9 = null; continue; } walkIn(m, s, a); } }
function walkIn(m, s, a) { const p = door(m, a); s.spawn(p.x, m.world.floor(p.x, p.y + .5, p.z), p.z, Math.atan2(p.x - a.x, p.z - a.z), m.time); if (s.bot) s.bot.onSpawn(); m.mode.spawned?.(m, s); m.ev('spawn', s); }
// somebody asleep with the Commander close by: his own people leave them for him
export const spared = (m, s, v) => (m.spare?.[s.team] || []).length > 0 && m.soldiers.some(a => a.team === s.team && lifts(a) && up(a) && dist2(a.x, a.z, v.x, v.z) < (room(m, a) ? 20 : v.zBy === a ? 9 : 0));
// once per step
export function step(m, dt) {
  const now = m.time; if (!m.o.guest) for (const L of m.spare || []) for (const s of L) if (s.due9 && now >= s.due9) { const a = s.lead9; if (!a?.alive || a.down) { if (now > s.due9 + 12) { s.due9 = 0; s.lead9 = null; } continue; } s.due9 = 0; walkIn(m, s, a); }
  if (!m.o.guest) for (const L of m.spare || []) for (const s of L) if (s.alive) for (const G of s.guns) if (G.spare < G.g.mag) G.spare = G.g.mag; // they never run dry
  for (const s of m.soldiers) { if (s.zT && s.alive && now >= s.zT) { s.zT = 0; if (!m.o.guest) drop(m, s, s.zBy); } if (s.mend > now && s.alive && !s.down) s.hp = Math.min(s.maxHp, s.hp + dt * s.maxHp * (s.mendK || 1.2)); if (!s.alive) s.zT = s.mend = s.koT = 0; else if (s.koT && !s.zT && !asleep(s)) s.koT = 0; if (s.raU && now >= s.raU) { s.raU = 0; s.updateSpeed(); } }
  if (!m.o.guest && (m.zN = (m.zN || 0) + 1) % 6 === 0) for (const s of m.soldiers) if (asleep(s) && s.cq.w !== 1) { let by = false; for (const o of m.soldiers) if (o !== s && o.team === s.team && up(o) && !o.cq && Math.abs(o.y - s.y) < 1.2 && dist2(o.x, o.z, s.x, s.z) < 1.5) { by = true; break; } s.zW = by ? (s.zW || 0) + dt * 6 : 0; if (s.zW > (out9(s) ? 1.5 : .6)) rouse(m, s); }
}
// bare hands that would have killed: whoever it was is out cold instead, and can be taken along. Anybody of theirs can shake them awake
export function flop(m, v, a) { v.hp = Math.max(1, v.maxHp * .12); v.koT = m.time; v.zT = m.time + .01; v.zBy = a; }
// a dart. In the head it works at once, anywhere else it takes a moment. Big ones and villains need more of them
export function doze(m, v, a, part) {
  if (!v.alive || v.down || asleep(v)) return; const hard = v.kind && !v.foe || solid(v) ? 3 : v.hero ? 1.5 : 1; v.dz = (v.dzT > m.time - 12 ? v.dz || 0 : 0) + (part === 'head' ? 1 : a ? dose(a) : .5); v.dzT = m.time; v.zBy = a; m.ev('hit', a, v, part, { d: 1, dart: true }); if (v.bot && a) v.bot.onHurt(a, 1); if (v.dz >= hard) { v.dz = 0; v.zT = m.time + .01; } else if (hard < 2 && !(v.zT > 0)) v.zT = m.time + (v.hero ? 4 : 2.6);
}
function drop(m, v, a) { if (!up(v) || v.mantle || v.ride || v.cq && v.cq.k !== 'stun' && v.cq.k !== 'rise' && v.cq.k !== 'floor') { if (v.alive && !v.down) v.zT = m.time + (out9(v) ? .1 : .5); return; } const y = v.face, flat = v.cq?.k === 'floor'; free(m, v); v.cq = null; v.zW = 0; if (!flat) v.yaw = wrap(y); begin(m, v, 'floor', a || v, { d: (solid(v) ? 5 : v.foe ? 15 : v.hero || v.kind ? 7 : 8) * (out9(v) ? 1.5 : 1), x: -Math.sin(y), z: -Math.cos(y), n: ZZ }); if (a) medal(m, a, out9(v) ? 'Knocked out' : 'Sweet dreams', 50); m.ev('sleep', v, a); }
// woken by a friend, by pain, or by wanting it badly enough
export function rouse(m, v, by = 0) { const q = v.cq; if (!asleep(v)) return; const t = m.time - q.st; if (by) q.d = Math.max(t + .05, q.d - by); else { q.w = 1; q.d = Math.min(q.d, t + .12); } }
export function rally(m, s) { if (!leads(s) || !up(s) || s.raT > m.time) return false; s.raT = m.time + RALLY.wait; cheer(m, s); m.ev('rally', s); if (!m.out) m.noise(s, 24, 'step'); return true; }
// for ten seconds: quicker on their feet, harder to bring down, and what hurts heals right away
export function cheer(m, s) { for (const o of m.soldiers) if (o.team === s.team && up(o) && (o === s || o.lead9 === s || Math.abs(o.y - s.y) < 6 && dist2(o.x, o.z, s.x, s.z) < RALLY.r)) { o.raU = m.time + RALLY.d; o.mend = Math.max(o.mend || 0, m.time + .6); o.mendK = .9; o.updateSpeed(); } }
// his own people take it as the word to go: they look for the enemy by themselves until it wears off, wherever they stand
export const hunting = (m, s) => !!s.lead9 && s.raU > m.time;
export const patch = (m, s, k) => { const M = MEDS[k]; s.mend = m.time + M.T; s.mendK = 1.25 / M.T; };
// the last second of the work: the line is on, and up they go
// heavy ones and the big names of a wave have to be worn down first, everybody else only has to lie still
export const takes = (m, v) => !(v.suit || m.mode.coop && (v.big || v.kind && KIND[v.kind]?.boss)) || v.hp <= v.maxHp * .26;
export function lift(m, a, v) { if (!v.alive) return; const ok = room(m, a); v.cq = null; m.damage(v, a, 9999, 'lift', { dx: 0, dz: 0, x: v.x, y: v.y + .6, z: v.z, how: 'lift' }); if (v.alive) return; gain(m, a, worth(v)); if (ok) enlist(m, a, v); medal(m, a, ok ? 'Recruited' : 'Sent home', 75); }

// ---------- the same with the dead and the beasts ----------
const HARD9 = { dead: 1, hound: 1, lurker: 2, hauler: 5 }, light9 = o => HARD9[o.bk] <= 2;
export const slept = o => o.st === 'zzz';
// whoever of them is close enough for the hands. Lying ones count as well
export function brute(m, s, dx = 0, dz = 0, R = 2.3, flat) {
  if (!leads(s)) return null; const l = Math.hypot(dx, dz); if (l > .3) { dx /= l; dz /= l; } else { dx = -Math.sin(s.face); dz = -Math.cos(s.face); } let b = null, bv = 1e9;
  for (const o of m.dogs) { if (!light9(o) || o.hp <= 0 || o.gone || o.inn === false || o.st === 'leap' || o.team === s.team || Math.abs(o.y - s.y) > 1.2 || flat && !slept(o)) continue; const x = o.x - s.x, z = o.z - s.z, d = Math.hypot(x, z), c = d < .4 ? 1 : (x * dx + z * dz) / d; if (d > R || c < .1 && !flat || d > 1.6 && !m.world.clear(s.x, s.y + 1, s.z, o.x, o.y + .6, o.z, BULLET)) continue; const v = d + (1 - c) * 1.6 + (slept(o) && !flat ? s.chT > m.time ? 8 : 1.2 : 0); if (v < bv) { bv = v; b = o; } } return b;
}
// a dart in one of them. The big ones shrug off the first few, the monsters never feel it
// what the press does to his pistol: the dart bursts, everybody around it drops, and the balloons find them by themselves
export const GAS = 3.6, CARGO = 8;
function gas(m, o, a) {
  m.ev('gas9', { x: o.x, y: o.y + 1, z: o.z }, a); m.noise(o, 6, 'step'); const L = m.dogs.filter(d => d.bk && d.hp > 0 && !d.friend && !d.gone && Math.abs(d.y - o.y) < 1.8 && dist2(d.x, d.z, o.x, o.z) < GAS).sort((p, q) => dist2(p.x, p.z, o.x, o.z) - dist2(q.x, q.z, o.x, o.z)); let n = 0;
  for (const d of L) { if (d.bk !== 'dead' && d.bk !== 'hound') { m.hitDog(d, a, 330 * rough(m, a), false, 'chest', [d.x, d.y + d.chest, d.z]); continue; } if (d.up9) continue; if (n < CARGO) { d.up9 = true; if (d.inn !== false && d.st !== 'over') d.nap(20); (m.dead.cargo ||= []).push({ o: d, a, t: m.time + .45 + n++ * .14 }); } else if (d.inn !== false && d.st !== 'over') d.nap(14); } if (n > 2) medal(m, a, `${n} at once`, 10 * n);
}
// called by the mode: whoever is asleep and has his balloon goes up
export function cargo(m) { const C = m.dead.cargo; if (!C?.length) return; m.dead.cargo = C.filter(q => { if (q.t > m.time) return true; if (q.o.hp > 0 && !q.o.gone) { if (q.o.bk === 'dead' && !q.o.low && room(m, q.a)) haul(m, q.a, q.o); else m.hitBeast(q.o, q.a, 1e7, true, 'lift'); } return false; }); }
export function sedate(m, o, a, part, at) {
  if (m.dead && a.gun?.up) { gas(m, o, a); return; }
  m.hitDog(o, a, HARD9[o.bk] ? 2 : 40, false, part, at); const hard = HARD9[o.bk]; if (!hard || o.hp <= 0 || slept(o)) return; o.dz = (o.dzT > m.time - 14 ? o.dz || 0 : 0) + (part === 'head' ? 1 : .5); o.dzT = m.time; if (o.dz >= hard) o.zAt = m.time + .01; else if (hard < 2 && !(o.zAt > 0)) o.zAt = m.time + 1.8;
}
// over the hip and flat on the ground. What is left of it stays there for a moment
export function chuck(m, s, o, dx, dz) {
  const l = Math.hypot(dx, dz); if (l < .3) { dx = o.x - s.x; dz = o.z - s.z; } const k = Math.hypot(dx, dz) || 1; dx /= k; dz /= k; s.chN = s.chT > m.time ? (s.chN || 0) + 1 : 0; begin(m, s, 'throw', s, { x: dx, z: dz, n: [0, 4][s.chN % 2], d: .62 }); open(m, s); if (s.chN) medal(m, s, `Chain of ${s.chN + 1}`, 15 * Math.min(6, s.chN));
  m.hitDog(o, s, 130 * rough(m, s), false, 'chest', [o.x, o.y + .8, o.z]); if (o.hp <= 0) return; o.x = s.x + dx * .7; o.z = s.z + dz * .7; o.yaw = Math.atan2(-dx, -dz); o.nap(3.4 + s.chN); o.slide = { x: dx * 3.4, z: dz * 3.4, t: .44 }; m.world.push(o, .25, 1, .4);
}
// up it goes. For the round it is as good as dead, and if it was a person once there is one more at his side
export function haul(m, a, o) {
  if (o.hp <= 0) return; const ok = o.bk === 'dead' && !o.low && room(m, a); m.hitBeast(o, a, 1e7, true, 'lift'); if (o.hp > 0) return; gain(m, a, o.bk === 'dead' ? .34 : 1); if (!ok) { medal(m, a, 'Gone for good', 25); return; } const L = m.soldiers.filter(q => q.team === a.team && !q.extra && q.def?.look), v = L[m.rng.int(0, L.length - 1)]; if (v && enlist(m, a, v)) medal(m, a, 'Cured', 75);
}

// ---------- a bot as the Commander, and the ones he brought along ----------
export function tail(b) { const s = b.s, m = b.m, a = s.lead9, now = m.time; if (!a?.alive || a.team !== s.team) return false; const t = b.nearSpot(a.x, a.y, a.z, 7); if (t >= 0 && b.go(b.nav.t[t], .5)) { b.goal = { kind: 'order', until: now + 1.6 }; return true; } return false; }
export function commands(b, vis, c, d, act, dt) {
  const s = b.s, m = b.m, now = m.time; if (m.horde && !s.cq && !s.planting && !s.reviving) { const e = brute(m, s, 0, 0, 1.9); if (e && !(b.brT > now) && (slept(e) ? room(m, s) && m.dogs.filter(q => q !== e && !q.pal && q.hp > 0 && !slept(q) && dist2(q.x, q.z, s.x, s.z) < 4).length < 2 : e.bk !== 'hauler')) { b.brT = now + .5; s.in.fire = false; if (act(m, s, 'tap', e.x - s.x, e.z - s.z)) { b.heT = now + .3; return true; } } }
  if (!(s.raT > now)) { const n = m.soldiers.reduce((n, o) => n + (o !== s && o.team === s.team && up(o) && dist2(o.x, o.z, s.x, s.z) < RALLY.r ? 1 : 0), 0); if ((vis && d < 30 || now - s.hurtT < 1) && n > 1 && act(m, s, 'rally')) { b.heT = now + 1; return true; } }
  // the quiet pistol as long as nobody knows, the rifle as soon as they do
  if (s.raiseT <= 0 && s.reloadT <= 0 && s.guns.length > 1 && !s.cq) { const loud = now - s.hurtT < 2.5 && !(d < 9) || vis && (d > 30 || solid(c.e)) || s.hp < s.maxHp * .5 || !room(m, s), want = loud ? 0 : 1; if (s.cur !== want && now > (b.swT9 || 0)) { b.swT9 = now + 3; s.in.swap = true; } }
  return collect(b, vis, c, d, act, dt);
}
// whoever lies there is taken along, by the Commander because he needs people, by anybody with a balloon because it is for good
export function collect(b, vis, c, d, act, dt) {
  const s = b.s, m = b.m, now = m.time, need = room(m, s); if (s.cq || m.horde && !leads(s)) return false; let o = null, od = need ? 26 : 11; for (const e of m.soldiers) if (e.team !== s.team && asleep(e) && Math.abs(e.y - s.y) < 2 && takes(m, e)) { const q = dist2(e.x, e.z, s.x, s.z); if (q < od) { od = q; o = e; } } if (!o || vis && !asleep(c.e) && d < (need ? 8 : 16)) return false; b.heT = 0;
  if (od < 1.9) { b.path = null; s.in.mx = s.in.mz = 0; s.in.fire = false; act(m, s, 'tap', o.x - s.x, o.z - s.z); b.heT = now + .3; return true; } const i = s.in; i.fire = i.ads = i.melee = i.reload = i.use = i.jump = i.slide = false; i.mx = i.mz = 0; i.want = 0; if (b.slF !== o || now > (b.slT || 0)) { b.slF = o; b.slT = now + 1.2; b.goal = { kind: 'order', until: now + 1.5 }; if (!b.go(b.nav.nodeAt(o.x, o.y, o.z), .1)) return false; } if (od < 3 && Math.abs(o.y - s.y) < .6) { b.path = null; b.moveDir(o.x - s.x, o.z - s.z, 1); } else if (b.path) b.follow(dt, 1, true); b.gazeAlong?.(dt); return true;
}
