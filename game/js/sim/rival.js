// Outside Survival. As long as somebody plays a hero, one bot on the other side is a villain: which one is drawn at the start, and stays. With `cast` on, all four of them come, and three of your bots are the other heroes.
import { KIND } from './survdata.js'; import { ARMS, blank, lookOf } from './survival.js'; import { BRAIN, VILLAINS } from './villains.js'; import { heroOf, HEROES, HERO } from './data.js'; import { clamp } from './util.js';
export const HP = { alucard: 260, general: 208, volt: 212, medium: 250 };
const hero = s => heroOf(s.nextLo || s.lo), counts = (s, any) => (any || s.human || s.net) && !s.cast && !s.kind && hero(s), free = s => s.bot && !s.human && !s.net && !s.kind && !s.locked && !s.down && !s.cast && !(s.throwing || s.ride) && !hero(s);
export const drawn = o => VILLAINS.includes(o.villain) ? o.villain : VILLAINS[((o.seed || 1) * 2654435761 >>> 8) % 4];
// into a villain, and back into whoever it was. A guest's game does the same without a brain
export function turn(m, s, k = 'alucard') {
  if (s.kind) return; const K = KIND[k]; s.was = { def: s.def, name: s.name, lo: s.nextLo || s.lo, bot: s.bot, perks: s.basePerks }; s.nextLo = null; s.kind = k; s.name = K.name; m.ev('rival', s, 1, k); s.def = { ...s.def, name: K.name, look: lookOf(k) }; s.baseHp = HP[k]; s.hops = true; s.falls = 0; s.basePerks = new Set(); s.big = k === 'volt'; s.shed = s.charged = false; s.boost = 0;
  s.lo = { ...blank('', k).loadout, arms: [ARMS(K.gun)] }; s.resetGuns(); if (s.bot) { s.bot = new BRAIN[k](m, s, K, clamp(s.was.bot.skill ?? .6, .4, 1)); }
}
export function plain(m, s) {
  const w = s.was; if (!w) return; m.ev('rival', s, 0); s.was = null; s.kind = null; s.name = w.name; s.def = w.def; s.baseHp = 0; s.hops = s.big = s.shed = s.charged = false; s.boost = 0; s.falls = 0; s.lo = w.lo; s.basePerks = w.perks; if (s.bot) s.bot = w.bot; s.resetGuns(); if (m.boss === s) m.boss = null;
}
// a bot plays one of the heroes, or stops doing it
function play(m, s, h) { if (h) { s.cast ||= { lo: s.nextLo || s.lo }; s.cast.h = h; s.nextLo = null; s.setLoadout(HERO(h)); } else if (s.cast) { const c = s.cast; s.cast = null; s.setLoadout(c.lo); } }
// your three against their four. s: whoever comes in right now, or nobody at the start of a round
function company(m, s) {
  const us = m.human?.team ?? 0, A = m.soldiers.filter(o => o.team === us && !(m.big && o.sq !== (m.human?.sq ?? 0))), taken = A.filter(o => o.human || o.net).map(hero).filter(Boolean), ok = o => o.bot && !o.human && !o.net && !o.locked && !o.down && !o.kind && (o.cast || !hero(o));
  for (const o of A) if (o.cast && !o.bot) o.cast = null; const mine = A.filter(o => o.cast); for (const o of s ? [s] : mine) if (o.cast && taken.includes(o.cast.h)) { const L = Object.keys(HEROES).filter(h => !taken.includes(h) && !mine.some(q => q.cast?.h === h)); play(m, o, L.length ? m.rng.pick(L) : null); }
  if ((!s || ok(s) && s.team === us && A.includes(s)) && mine.length < 3) { const L = m.rng.shuffle(Object.keys(HEROES).filter(h => !taken.includes(h) && !mine.some(q => q.cast?.h === h))); for (const o of s ? [s] : A.filter(ok)) if (!o.cast && L.length && A.filter(q => q.cast).length < 3) play(m, o, L.pop()); }
  const here = m.soldiers.filter(o => o.kind), miss = VILLAINS.filter(k => !here.some(o => o.kind === k)); if (miss.length) for (const o of s ? [s] : m.soldiers.filter(o => o.team !== us && free(o)).reverse()) if (o.team !== us && free(o) && miss.length) turn(m, o, miss.pop());
}
// before s comes in (or before a round, without s): is one needed, and is it s who should be him?
export function rival(m, s) {
  if (!m.o.blades || m.o.guest || m.mode.coop || m.mode.bonus) return; if (m.o.cast) return company(m, s); const B = m.soldiers.filter(s => counts(s, m.o.blades === 'bots')), now = m.soldiers.find(o => o.kind), need = t => B.some(b => b.team !== t);
  if (now && (!need(now.team) || now.human || now.net) && (!s || s === now)) plain(m, now); if (now?.kind || !B.length) return;
  const who = s ? (free(s) && need(s.team) ? s : null) : m.soldiers.filter(o => need(o.team) && free(o)).pop(); if (who) turn(m, who, m.vk ||= drawn(m.o));
}
export function arrived(m, s) { if (!s.kind) return; s.falls = 0; if (s.shed) { s.shed = false; s.boost = 0; s.updateSpeed(); } s.charged = false; if (!m.boss?.alive || m.boss === s || !m.o.cast) m.boss = s; m.ev('boss', s, 'here'); const L = m.bossSaid ||= {}; if (m.time - (L[s.kind] ?? -99) > 70) { L[s.kind] = m.time; m.say(1 - s.team, s.kind); } }
