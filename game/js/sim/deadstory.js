// The way out, step by step: who needs what, the carriage, the cure, and the walk to the freight floor.
import { dist2 } from './util.js'; import { STEPS, STEP, TALK, FOLK, BREW } from './deaddata.js'; import { Golg } from './deadfoe.js';
const up = s => s.alive && !s.down;
export const ready = (Z, q) => !Z.done[q.id] && (q.needs || []).every(k => Z.done[k]);
export const now9 = m => STEPS.filter(q => ready(m.dead, q));
// the ones worth telling about: the earliest part of the story that is still open, then what can be done on the side
export function hints(m) { const L = now9(m), a = Math.min(...L.filter(q => !q.side).map(q => q.main)); return L.filter(q => q.side ? a < 7 : q.main <= a + 1).slice(0, 3); }
export function say(m, k) { const L = TALK[k]; if (!L) return; for (const [who, text] of k === 'up' ? [m.rng.pick(L)] : L) m.dead.talk.push({ who, text }); }
export const place = (m, q) => q.keys ? m.dead.keys : m.map.spots[q.at];
export function finish(m, id, s) {
  const Z = m.dead; if (Z.done[id]) return; Z.done[id] = 1; m.ev('step9', id, s || null); if (s) m.award(s, 100, 'Closer to the way out'); say(m, id === 'walk' ? 'walk' : id);
  if (id === 'power') { Z.power = true; m.ev('power'); } if (id === 'moss') m.mode.openDoor(m, 'cell', s); if (id === 'wheel') m.mode.openDoor(m, 'lock', s); if (id === 'brew') Z.brew = BREW; if (id === 'friend') { Z.keys.cured(); m.ev('keys', Z.keys, 'friend'); }
  if (id === 'points') { const p = m.map.spots.nest; Z.boss = new Golg(m, 1, { ...p }); m.dogs.push(Z.boss); m.ev('golg', Z.boss, 'here'); }
  if (Z.done.friend && Z.done.call && !Z.done.walk && !Z.lead) { const d = m.map.doors.find(d => d.id === 'lair'); Z.lead = { x: d.x - 1.2, y: d.y, z: d.z }; say(m, 'escort'); }
}
export function offers(m, s, add) {
  const Z = m.dead, P = m.map.spots; for (const q of now9(m)) { if (q.wait) continue; const p = place(m, q); if (!p || q.keys && (p.st !== 'kneel' || p.friend)) continue; add(p, q.at === 'moss' ? 3 : 1.9, () => q.ride ? board(m, s, q) : { id: 'step:' + q.id, t: q.do, hold: q.hold, far: -.4, go: () => finish(m, q.id, s) }); }
  if (Z.done.line) for (const k of ['leverA', 'leverB']) if (!Z.boss && k === 'lever' + Z.side && !Z.ride && !ready(Z, STEP.out)) add(P[k], 1.6, () => board(m, s, { id: 'again', do: Z.side === 'A' ? 'Ride to the laboratory' : 'Ride back to the station', hold: 1 }));
}
// ---------- the carriage ----------
const CAR = { hx: 1.75, hz: 5.9 }; export const car = (m, side) => { const d = m.map.doors.find(d => d.id === 'car' + side); return { x: d.x - 1.76, y: d.y, z: d.z }; };
export const aboard = (m, s, side = m.dead.side) => { const c = car(m, side); return Math.abs(s.x - c.x) < CAR.hx && Math.abs(s.z - c.z) < CAR.hz && Math.abs(s.y - c.y) < 1.6; };
function board(m, s, q) { const Z = m.dead, L = m.soldiers.filter(s => s.alive), n = L.filter(o => aboard(m, o)).length; if (!s.bot) Z.call = m.time + 12; return n < L.length ? { id: 'wait', t: `Everybody has to be in here. ${n} of ${L.length}`, no: 'x', far: -.4 } : { id: 'step:' + q.id, t: q.do, hold: q.hold, far: -.4, go: () => leave(m, s, q) }; }
function leave(m, s, q) { const Z = m.dead; if (Z.ride) return; Z.ride = { t: 0, from: Z.side, q: q.id }; if (q.id !== 'again') finish(m, q.id, s); shut(m, 'car' + Z.side); m.ev('ride', Z.side, null, 'go'); }
function shut(m, id) { const d = m.dead.doors.find(d => d.id === id); d.open = false; m.mode.doors(m); m.ev('door', d, null, 'shut'); }
function ride(m, dt) {
  const Z = m.dead, R = Z.ride, T0 = R.t; R.t += dt; if (R.q === 'out') { if (R.t > 6) m.mode.won(m); return; } if (T0 < 5 && R.t >= 5) {
    const k = R.from === 'A' ? 1 : -1, D = m.map.shift, to = R.from === 'A' ? 'B' : 'A', mv = o => { o.x += D.x * k; o.y += D.y * k; o.z += D.z * k; if (o.viewY !== undefined) o.viewY += D.y * k; };
    for (const o of m.soldiers) if (o.alive && !o.off) { if (!aboard(m, o, R.from)) { const c = car(m, R.from); o.x = c.x; o.y = c.y; o.z = c.z - 3 + o.id * 1.6; } mv(o); o.tac = m.nav.tacAt(o.x, o.y, o.z); o.tacT = 0; if (o.mantle) o.mantle = null; if (o.bot) { o.bot.goal = o.bot.path = o.bot.man = null; o.bot.onSpawn?.(); } } for (const g of m.tags) if (g.owner && g.live) { g.x = g.owner.x; g.y = g.owner.y; g.z = g.owner.z; }
    for (const d of m.dogs.slice()) if (d.g) { d.gone = true; Z.left++; } const K = Z.keys; if (K) { if (K.friend || aboard(m, K, R.from)) { const c = car(m, to); K.x = c.x; K.y = c.y; K.z = c.z + 3.4; K.path = K.to = K.ear = null; } else { K.gone = true; Z.keys = null; Z.porter = m.time + 25; } } for (const o of Z.ups) o.t = -99; Z.side = to; Z.at.clear(); for (const i of m.intel) i.reset?.(); m.ev('ride', to, null, 'over');
  } if (R.t > 9.5) { m.mode.openDoor(m, 'car' + Z.side); m.ev('ride', Z.side, null, 'here'); if (R.q === 'line') say(m, 'arrive'); Z.ride = null; }
}
export function step(m, dt) {
  const Z = m.dead; if (!Z.begun) { Z.begun = true; say(m, 'start'); } Z.talkT -= dt; if (Z.talk.length && Z.talkT <= 0) { const q = Z.talk.shift(); Z.talkT = 1.1 + q.text.length * .058; m.ev('talk9', q.who, q.text, Z.talkT); }
  if (Z.ride) ride(m, dt); if (Z.brew > 0) { const p = m.map.spots.bench; if (m.soldiers.some(s => up(s) && dist2(s.x, s.z, p.x, p.z) < 13 && Math.abs(s.y - p.y) < 2)) Z.brew -= dt; if (Z.brew <= 0) finish(m, 'cure'); }
  if (Z.porter && m.time > Z.porter && !Z.ride) { Z.porter = 0; const L = m.map.gates.filter(g => g.kind === 'hole' && g.zone === (Z.side === 'A' ? 'platform' : 'siding')); m.mode.porter(m, m.rng.pick(L)); } if (Z.done.cure && !Z.keys && !Z.porter && !Z.ride) Z.porter = m.time + 8;
  if (Z.lead && !Z.done.walk) { const K = Z.keys; if (K && !K.down && dist2(K.x, K.z, Z.lead.x, Z.lead.z) < 3.3 && Math.abs(K.y - Z.lead.y) < 1.5) { if (!Z.keyT) { Z.keyT = m.time + 2.6; K.st = 'lock'; K.sT = 0; K.did = true; K.yaw = -Math.PI / 2; } else if (m.time > Z.keyT) { Z.lead = null; m.mode.openDoor(m, 'lair'); finish(m, 'walk'); } } }
}
export const folkAt = (m, k) => { const F = FOLK[k], p = m.map.spots[F.at]; return p; };
