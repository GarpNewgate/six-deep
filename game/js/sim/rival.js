// Outside Survival. For everybody who plays a hero, one bot on the other side is a villain: which ones is drawn at the start, and stays. With `cast` on, all four of them come, and three of your bots are the other heroes.
import { KIND } from './survdata.js'; import { ARMS, blank, lookOf } from './survival.js'; import { BRAIN, VILLAINS } from './villains.js'; import { heroOf, heroList, HERO } from './data.js'; import { clamp } from './util.js';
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
  for (const o of A) if (o.cast && !o.bot) o.cast = null; const mine = A.filter(o => o.cast); for (const o of s ? [s] : mine) if (o.cast && taken.includes(o.cast.h)) { const L = heroList(m.o.xeno).filter(h => !taken.includes(h) && !mine.some(q => q.cast?.h === h)); play(m, o, L.length ? L.find(h => m.o.want?.includes(h)) || m.rng.pick(L) : null); }
  if ((!s || ok(s) && s.team === us && A.includes(s)) && mine.length < 3) { const L = m.rng.shuffle(heroList(m.o.xeno).filter(h => !taken.includes(h) && !mine.some(q => q.cast?.h === h))); if (m.o.want?.length) { const W = m.o.want.filter(h => L.includes(h)).reverse(); L.splice(0, L.length, ...L.filter(h => !W.includes(h)), ...W); } /* the ones you asked for come first */ for (const o of s ? [s] : A.filter(ok)) if (!o.cast && L.length && A.filter(q => q.cast).length < 3) play(m, o, L.pop()); }
  const here = m.soldiers.filter(o => o.kind), miss = VILLAINS.filter(k => !here.some(o => o.kind === k)); if (miss.length) for (const o of s ? [s] : m.soldiers.filter(o => o.team !== us && free(o)).reverse()) if (o.team !== us && free(o) && miss.length) turn(m, o, miss.pop());
}
// before s comes in (or before a round, without s): is one needed, and is it s who should be him?
export function rival(m, s) {
  if (!m.o.blades || m.o.guest || m.mode.coop || m.mode.bonus) return; if (m.o.cast) return company(m, s); const B = m.soldiers.filter(s => counts(s, m.o.blades === 'bots')), here = t => m.soldiers.filter(o => o.kind && o.team === t).length, need = t => Math.min(VILLAINS.length, B.filter(b => b.team !== t).length);
  for (const o of s ? [s] : m.soldiers.filter(o => o.kind)) if (o.kind && (o.human || o.net || here(o.team) > need(o.team))) plain(m, o); if (!B.length) return;
  const at = VILLAINS.indexOf(m.vk ||= drawn(m.o)), come = o => turn(m, o, [0, 1, 2, 3].map(i => VILLAINS[(at + i) % 4]).find(k => !m.soldiers.some(q => q.kind === k)));
  for (const o of s ? [s] : m.soldiers.slice().reverse()) if (free(o) && here(o.team) < need(o.team)) come(o);
}
export function arrived(m, s) { if (!s.kind) return; s.falls = 0; if (s.shed) { s.shed = false; s.boost = 0; s.updateSpeed(); } s.charged = false; if (!m.boss?.alive || m.boss === s) m.boss = s; m.ev('boss', s, 'here'); }
