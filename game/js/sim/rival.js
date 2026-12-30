// Outside Survival: as long as somebody plays the White Blade, one bot on the other side is Alucard. He has the health for a duel, and once per life he gets up again where he fell.
import { KIND } from './survdata.js'; import { ARMS, blank, lookOf } from './survival.js'; import { Fiend } from './fiend.js'; import { clamp } from './util.js';
export const HP = 260;
const blade = (s, any) => (any || s.human || s.net) && (s.nextLo || s.lo).primary === 'katana', free = s => s.bot && !s.human && !s.net && !s.kind && !s.locked && !s.down && !(s.throwing || s.ride);
// into Alucard, and back into whoever it was. A guest's game does the same without a brain
export function turn(m, s) {
  if (s.kind) return; const K = KIND.alucard; s.was = { def: s.def, name: s.name, lo: s.nextLo || s.lo, bot: s.bot, perks: s.basePerks }; s.nextLo = null; s.kind = 'alucard'; s.name = K.name; m.ev('rival', s, 1); s.def = { ...s.def, name: K.name, look: lookOf('alucard') }; s.baseHp = HP; s.hops = true; s.falls = 0; s.basePerks = new Set();
  s.lo = { ...blank('', 'alucard').loadout, arms: [ARMS('blade')] }; s.resetGuns(); if (s.bot) { s.bot = new Fiend(m, s, K, clamp(s.was.bot.skill ?? .6, .4, 1)); }
}
export function plain(m, s) {
  const w = s.was; if (!w) return; m.ev('rival', s, 0); s.was = null; s.kind = null; s.name = w.name; s.def = w.def; s.baseHp = 0; s.hops = false; s.falls = 0; s.lo = w.lo; s.basePerks = w.perks; if (s.bot) s.bot = w.bot; s.resetGuns(); if (m.boss === s) m.boss = null;
}
// before s comes in (or before a round, without s): is he needed, and is it s who should be him?
export function rival(m, s) {
  if (!m.o.blades || m.o.guest || m.mode.coop || m.mode.bonus) return; const B = m.soldiers.filter(s => blade(s, m.o.blades === 'bots')), now = m.soldiers.find(o => o.kind === 'alucard'), need = t => B.some(b => b.team !== t);
  if (now && (!need(now.team) || now.human || now.net) && (!s || s === now)) plain(m, now); if (now?.kind || !B.length) return;
  const who = s ? (free(s) && need(s.team) ? s : null) : m.soldiers.filter(o => need(o.team) && free(o)).pop(); if (who) turn(m, who);
}
export function arrived(m, s) { if (s.kind !== 'alucard') return; s.falls = 0; m.boss = s; m.ev('boss', s, 'here'); if (m.time - (m.bossSaid ?? -99) > 70) { m.bossSaid = m.time; m.say(1 - s.team, 'alucard'); } }
