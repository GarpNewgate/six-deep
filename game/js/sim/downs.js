// Down but not out: dragging yourself along the ground until a friend picks you up, somebody finishes you or you bleed out. Survival, VIP Escort, and whatever comes with zombies.
import { dist2 } from './util.js'; import { inReach } from './bots.js'; import { free } from './cqc.js';
export const up = s => s.alive && !s.down;
const untag = (m, v) => { const i = m.tags.findIndex(g => g.live && g.owner === v); if (i >= 0) m.tags.splice(i, 1); };
// o: t seconds to bleed out, gun: a pistol to shoot back with, hp: what it takes to finish them (nothing: they cannot be), self: gets up alone
export function drop(m, v, a, kind, o) {
  if (v.cq) free(m, v); const P = o.gun && v.guns.find(G => G.g.side && !G.g.shield), G = P || v.mk(o.gun ? 'm9' : 'hands', []); if (o.gun && !P) G.spare = 45;
  v.hp = 1; v.down = { t: o.t, max: o.t, prog: 0, self: !!o.self, st: m.time, hp: o.hp || 0, by: a && a !== v ? a : null, kind, d: o.d }; v.kept = { guns: v.guns, cur: v.cur, lo: v.lo }; v.guns = [G]; v.cur = 0; v.lo = { ...v.lo, arms: [{ id: G.g.id, att: G.att, camo: 'black' }], hand: 0 };
  v.in.want = v.stance = 2; v.slideT = 0; v.mount = v.back = v.mantle = v.throwing = null; v.planting = false; v.reviving = null; v.reloadT = v.meleeT = v.armor = v.burstLeft = 0; v.raiseT = .5; v.sprinting = false; if (v.ride) m.unride(v);
  m.tags.push({ x: v.x, y: v.y, z: v.z, team: v.team, owner: v, t: m.time, prog: 0, body: true, live: true }); m.ev('down', v, a, kind); m.ev('arm', v); m.say(v.team, 'mandown'); if (v.bot) { v.bot.goal = v.bot.path = v.bot.man = null; m.intel[v.team].claims?.delete(v.bot.id); }
}
// what they carried before, back in their hands
export function restore(m, v) { const k = v.kept; v.down = v.kept = null; if (k) { v.guns = k.guns; v.cur = k.cur; v.lo = k.lo.arms ? { ...k.lo, hand: k.cur } : k.lo; } untag(m, v); }
export function lift(m, v, by) { restore(m, v); v.hp = v.maxHp * .6; v.hurtT = m.time - 3; v.spawnT = m.time + .6; v.in.want = 1; v.raiseT = .5; m.ev('arm', v); m.ev('revive', v); if (by) { m.award(by, 100, 'Revive'); by.st.tags++; } if (v.bot) v.bot.onSpawn(); }
// o.lift: seconds to pick somebody up. o.self: seconds until they stand up alone. o.gone(v): they bled out
export function downs(m, dt, S, o) {
  for (const v of S) { const D = v.down; if (!D || !v.alive) continue; const g = m.tags.find(g => g.owner === v), s = m.soldiers.find(q => q !== v && q.team === v.team && up(q) && q.in.use && !q.planting && Math.abs(q.y - v.y) < 2.7 && dist2(q.x, q.z, v.x, v.z) < (q.bot ? 2.6 : 2.1) && inReach(m.world, q.x, q.y, q.z, v)); if (g) { g.x = v.x; g.y = v.y; g.z = v.z; }
    if (s) { s.planting = true; s.reviving = g; D.prog += dt / o.lift * (o.fast?.(s) || 1); if (g) g.prog = D.prog; if (D.prog >= 1) { s.reviving = null; lift(m, v, s); } continue; } D.prog = Math.max(0, D.prog - dt * .5); if (g) g.prog = D.prog; D.t -= dt;
    if (D.self) { if (m.time - D.st > o.self) { v.self = 0; lift(m, v, null); } } else if (D.t <= 0) o.gone(v); }
  for (const s of m.soldiers) if (!s.planting) s.reviving = null;
}
