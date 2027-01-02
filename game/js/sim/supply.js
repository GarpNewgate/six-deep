// The supply drop of those who run a workshop of their own: a marker with coloured smoke, and a while later a crate on a parachute. Everybody on the side can take from it once, and what is in it gets better with the workshop.
import { labs, level } from './rnd.js'; import { leads } from './recruits.js'; import { dist2 } from './util.js';
export const SUP = { wait: 90, dead: 150, life: 45, r: 1.8, half: 4, armor: 3, self: 6 };
const up = s => s.alive && !s.down;
// throw it where he looks
export function call9(m, s) {
  if (!labs(s) || !up(s) || s.supT > m.time || s.ride || s.cq || s.mantle || m.frozen || m.emped?.(s.team)) return false; s.supT = m.time + (m.dead ? SUP.dead : SUP.wait); m.ev('supply', s, m.dead ? 1 : 0); if (m.out) return true;
  const p = Math.max(-.5, Math.min(.6, s.aimPitch + .22)), x = -Math.sin(s.aimYaw) * Math.cos(p), z = -Math.cos(s.aimYaw) * Math.cos(p); m.items.push(m.mkItem(s, 'marker', s.x + x * .3, s.eyeY - .1, s.z + z * .3, x * 10 + s.vx * .5, Math.sin(p) * 10, z * 10 + s.vz * .5, 12)); m.noise(s, 10, 'step'); return true;
}
// where it came to rest: the closest bit of floor with room for a crate, under the open sky if there is some nearby
export function drop9(m, o) {
  const w = m.world; let b = null, bv = 1e9; for (const r of [0, 1, 2, 3.2, 4.6, 6]) for (let k = 0; k < (r ? 10 : 1); k++) { const a = k * .628 + r, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r, y = w.floor(x, o.y + .4, z, .2, .5); if (Math.abs(y - o.y) > .8 || !w.free(x, y + .05, z, .5, 1.1) || r && !w.clear(o.x, o.y + .5, o.z, x, y + .6, z, 1)) continue; const n = m.nav.nodeAt(x, y, z); if (n < 0) continue; const c = w.ceiling(x, y + 1, z, .5), v = r + (c < 60 ? 5 : 0); if (v < bv) { bv = v; b = { x, y, z, top: Math.min(y + 34, c - .9) }; } }
  if (!b) { o.owner.supT = m.time + 5; return null; } return m.addThing(o.owner, 'crate', b.x, Math.max(b.y + .1, b.top), b.z, { what: 'supply', got: new Set() });
}
// the ammunition out of it, on both ends of a connection
export function fill9(w, k) { for (const G of w.guns) { G.mag = Math.max(G.mag, G.g.mag); G.spare = Math.max(G.spare, Math.min(G.g.spare, Math.ceil(G.spare + G.g.spare * k))); if (G.alt) { G.alt.mag = G.alt.g.mag; G.alt.spare = Math.max(G.alt.spare, Math.ceil(G.alt.g.spare * k)); } } w.lost = false; }
// what somebody gets out of it
export function hand9(m, w, c) {
  const l = level(c.owner), k = l >= SUP.half ? 1 : .5; fill9(w, k);
  if (leads(w)) w.nTac = Math.max(w.nTac, Math.min(3, w.nTac + 2)); else if (w.hp < w.maxHp) w.hp = w.maxHp; if (w.lo?.lethal && w.lo.lethal !== 'none' && !(w.nLethal > 0)) w.nLethal = 1;
  if (l >= SUP.armor && !m.dead) { const a = m.mode.coop ? (l >= 5 ? 250 : 125) : l >= 5 ? 75 : 50; if (w.armor < a) { w.armor = a; m.ev('armor', w); } } if (l >= SUP.self && m.mode.coop && !m.dead && w === c.owner && !w.self) w.self = 1; m.ev('pickup', w, 'supply', k * 100);
}
export const lacks = (m, s) => s.guns.some(G => !G.g.hands && !G.g.blade && G.g.spare > 0 && G.spare < G.g.spare * .45) || m.mode.coop && !m.dead && s.armor < 60 || s.hp < s.maxHp * .5;
const some = (m, s) => s.hp < s.maxHp || s.guns.some(G => G.g.spare > 0 && G.spare < G.g.spare * .9) || m.mode.coop && !m.dead && s.armor < 120;
// the crate itself, once it stands there. false: gone
export function open9(m, c, dt) {
  if (c.t - c.land > SUP.life) { m.ev('gearout', c); return false; } c.pr ||= new Map(); for (const s of m.soldiers) { if (s.team !== c.team || !up(s) || s.ride || c.got.has(s.id) || s.kind) continue; const near = dist2(s.x, s.z, c.x, c.z) < SUP.r && Math.abs(s.y - c.y) < 1.5; if (!near || s.bot && !some(m, s)) { c.pr.delete(s.id); continue; } const p = (c.pr.get(s.id) || 0) + dt; c.pr.set(s.id, p); if (p < .6) continue; c.got.add(s.id); hand9(m, s, c); if (s !== c.owner) m.award(c.owner, 25, 'Supplies'); }
  return true;
}
// one of ours stands there, and this one could do with it
export function grab9(b) {
  const s = b.s, m = b.m, now = m.time; if (now < (b.grT || 0) || !up(s) || s.kind || b.goal?.save || b.carrier?.() || m.rs !== undefined && m.mode.rounds && m.rs !== 'live') return; b.grT = now + .8; const c = m.things.find(c => c.what === 'supply' && c.team === s.team && c.got && !c.got.has(s.id) && dist2(c.x, c.z, s.x, s.z) < 28); if (!c) return; const on = b.goal?.obj?.ref === c; if (on ? b.path || dist2(c.x, c.z, s.x, s.z) < SUP.r : !lacks(m, s)) return;
  const n = m.nav.nodeAt(c.x, c.y, c.z); let k = -1; for (let i = 0; i < 8 && k < 0; i++) { const q = m.nav.nodeAt(c.x + Math.cos(i * .785) * 1.1, c.y, c.z + Math.sin(i * .785) * 1.1); if (q >= 0) k = q; } if (k < 0) k = n; if (k < 0 || !b.go(k, .5)) { b.grT = now + 5; return; } b.man = null; b.goal = { kind: 'obj', v: 9, obj: { kind: 'grab', x: c.x, y: c.y, z: c.z, r: 1.2, w: .5, slots: 3, ref: c, crate: true }, until: now + (on ? 6 : 12) };
}
// whoever plays him without hands: when it is quiet and somebody around him could do with it
export function mind9(b) { const s = b.s, m = b.m, now = m.time; if (!labs(s) || s.supT > now || now < (b.supA || 0) || b.tgt && b.con.get(b.tgt)?.vis || !up(s) || m.rs !== undefined && m.mode.rounds && m.rs !== 'live') return false; b.supA = now + 1.5; const n = m.soldiers.reduce((n, o) => n + (o.team === s.team && up(o) && !o.kind && dist2(o.x, o.z, s.x, s.z) < 22 && lacks(m, o) ? 1 : 0), 0); return n > 1 || lacks(m, s) ? call9(m, s) : false; }
