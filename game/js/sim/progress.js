// The grind: your level and prestige, every gun's level and prestige, camo challenges and daily orders. No graphics here.
import { WEAPONS, ATTACHMENTS, PRIMARIES, SIDEARMS, GUNCAMOS, CAMOS, MARKPP } from './data.js';
import { Rng, clamp } from './util.js'; import { between, attsOf, thing, repairKeep } from './unlocks.js';

export const TOP = 50, PRES = 20, MASTER = 1000, GTOP = 50, GPRES = 2, GMASTER = 250;
export const RANKS = [[1, 'Recruit'], [2, 'Private'], [4, 'Private First Class'], [7, 'Specialist'], [10, 'Corporal'], [13, 'Sergeant'], [16, 'Staff Sergeant'], [18, 'Sergeant First Class'], [21, 'Master Sergeant'], [24, 'Sergeant Major'], [26, 'Second Lieutenant'], [29, 'First Lieutenant'], [32, 'Captain'], [35, 'Major'], [37, 'Lieutenant Colonel'], [40, 'Colonel'], [43, 'Brigadier General'], [45, 'Major General'], [48, 'Lieutenant General'], [50, 'Commander']];
export const rankIx = l => { let i = 0; while (i < RANKS.length - 1 && l >= RANKS[i + 1][0]) i++; return i; };
export const PNAMES = ['', 'Bronze Blade', 'Iron Bolt', 'Silver Star', 'Jade Spade', 'Violet Wolf', 'Sea Anchor', 'Night Crow', 'Burning Oath', 'Pale Moth', 'Golden Skull', 'Open Eye', 'Viper Fang', 'Iron Horn', 'Long Scythe', 'Blood Rose', 'Grey Dragon', 'Twin Blades', 'Dire Wolf', 'Storm Crow', 'Obsidian Skull', 'Prestige Master'];
export const titleOf = r => r.p > PRES ? 'Prestige Master' : r.p ? `Prestige ${r.p}, ${RANKS[rankIx(r.l)][1]}` : RANKS[rankIx(r.l)][1];

// ---- you ----
// What each level costs, shaped like the first Black Ops (300 for the first, 1,262,500 for the whole way up), times HARD because bots are easier than people. Change HARD only together with the save step in repairProf
export const HARD = 1.5, SURV = { you: .5, gun: .2 }; // Survival has far more to shoot at, so each kill pays less
export const COST = [300, 600, 1000, 1500, 2000, 2600, 3200, 3900, 4700, 5500, 6400, 7300, 8200, 9200, 10200, 11200, 12300, 13400, 14500, 15700, 16900, 18000, 19300, 20500, 21800, 23100, 24400, 25700, 27100, 28500, 29900, 31300, 32800, 34200, 35700, 37300, 38700, 41000, 43300, 45700, 48200, 50700, 53400, 56100, 58900, 61700, 64700, 67700, 72200].map(v => v * HARD);
export const needP = (l, p) => p > PRES ? 25000 * HARD : COST[l - 1]; // from level l to l + 1
export const capP = p => p > PRES ? MASTER : TOP;
export function rankOf(f) { let l = 1, x = f.xp; const c = capP(f.p); while (l < c && x >= needP(l, f.p)) { x -= needP(l, f.p); l++; } return { l, p: f.p, into: l >= c ? 0 : x, need: l >= c ? 0 : needP(l, f.p), max: l >= c }; }
export const xpFor = (l, p) => { let t = 0; for (let i = 1; i < l; i++) t += needP(i, p); return t; };
export const canPrestige = f => f.p <= PRES && rankOf(f).max;
export function prestige(f) { if (!canPrestige(f)) return false; f.p++; f.xp = 0; f.tokens++; return true; }

// ---- guns ----
export const gunKey = id => id === 'longhorn2' ? 'longhorn' : id;
export const GUNS = [...PRIMARIES, ...SIDEARMS];
export const newGun = () => ({ xp: 0, p: 0, k: 0, h: 0, l: 0, d: 0, s: 0 });
export const gunOf = (f, id) => f.guns[gunKey(id)] || newGun();
export const gunAt = (f, id) => f.guns[gunKey(id)] ||= newGun();
export const needG = (l, p) => (p > GPRES ? 1800 : 350 + l * 42) * HARD;
export const capG = p => p > GPRES ? GMASTER : GTOP;
export function gunRank(g) { let l = 1, x = g.xp; const c = capG(g.p); while (l < c && x >= needG(l, g.p)) { x -= needG(l, g.p); l++; } return { l, p: g.p, into: l >= c ? 0 : x, need: l >= c ? 0 : needG(l, g.p), max: l >= c }; }
export const gunCan = g => g.p <= GPRES && gunRank(g).max;
export function gunPrestige(g) { if (!gunCan(g)) return false; g.p++; g.xp = 0; return true; }
export function useToken(f, id) { const g = gunAt(f, id); if (!f.tokens || g.p > GPRES || gunRank(g).max) return false; f.tokens--; g.xp = 0; for (let i = 1; i < GTOP; i++) g.xp += needG(i, g.p); return true; }

// How far counts as a long shot depends on what you are holding.
export const FAR = { Assault: 32, SMG: 20, LMG: 32, Marksman: 40, Sniper: 45, Shotgun: 9, Sidearm: 16, Launcher: 25 };
export const goals = id => { const c = WEAPONS[gunKey(id)].cls, small = c === 'Sidearm' || c === 'Launcher'; return { h: c === 'Launcher' ? null : { n: c === 'Sniper' ? 30 : c === 'Shotgun' ? 25 : small ? 25 : 50, t: 'headshots' }, l: { n: small ? 15 : 25, t: `kills from past ${FAR[c]} m` }, d: { n: small ? 8 : 15, t: 'double kills' }, s: { n: small ? 5 : 10, t: 'streaks of three without dying' } }; };
const goal = (id, ch) => { const G = goals(id); return G[ch] || { n: 100, t: 'kills', k: 'k' }; };
export const LEVELC = Object.keys(GUNCAMOS).filter(k => GUNCAMOS[k].by?.lv), CHALC = Object.keys(GUNCAMOS).filter(k => GUNCAMOS[k].by?.ch), BASEC = [...LEVELC, ...CHALC];
const done1 = (f, id) => { const g = gunOf(f, id); return BASEC.every(k => camoState(f, id, k).ok); };
const inClass = c => GUNS.filter(k => WEAPONS[k].cls === c);
export const setCount = (f, id, n) => { if (n === 1) return [BASEC.filter(k => camoState(f, id, k).ok).length, BASEC.length]; if (n === 2) { const L = inClass(WEAPONS[gunKey(id)].cls); return [L.filter(k => done1(f, k)).length, L.length]; } return [PRIMARIES.filter(k => done1(f, k)).length, PRIMARIES.length]; };
const SETT = ['', 'camos for this gun', 'guns of this kind in Bullion', 'primaries in Bullion'];
// { ok, have, n, text }: whether this gun can wear this camo, and how close it is
export function camoState(f, id, k, lvl = 99) {
  const c = GUNCAMOS[k], b = c.by, g = gunOf(f, id); if (!b) return { ok: lvl >= c.lvl, have: lvl, n: c.lvl, text: `Soldier level ${c.lvl}` }; const r = gunRank(g), S = (have, n, text) => ({ ok: have >= n, have: Math.min(have, n), n, text });
  if (b.lv) return g.p > 0 ? { ok: true, have: b.lv, n: b.lv, text: `Gun level ${b.lv}` } : S(r.l, b.lv, `Gun level ${b.lv}`); if (b.ch) { const q = goal(id, b.ch); return S(g[q.k || b.ch], q.n, q.n + ' ' + q.t); } if (b.set) { const [a, n] = setCount(f, id, b.set); return S(a, n, `Every one of ${n} ${SETT[b.set]}`); }
  if (b.wp) return S(g.p, b.wp, `Weapon Prestige ${b.wp}`); if (b.wm) return S(g.p > GPRES ? r.l : 0, b.wm, `Weapon Master level ${b.wm}`); const R = rankOf(f); if (b.pp) return S(f.p, b.pp, `Your Prestige ${b.pp}`); return S(f.p > PRES ? R.l : 0, b.pm, `Prestige Master level ${b.pm}`);
}
export const suitOK = (f, k) => !CAMOS[k].pp || f.p >= CAMOS[k].pp;
export const markOK = (f, k) => !MARKPP[k] || f.p >= MARKPP[k];
export const suitText = k => CAMOS[k].pp > PRES ? 'Prestige Master' : 'Prestige ' + CAMOS[k].pp;

// ---- daily orders ----
const POOL = [
  ['kills', 30, 4400, n => `${n} kills with any gun`], ['heads', 10, 5200, n => `${n} headshots`], ['ar', 15, 4400, n => `${n} kills with assault rifles`, 'Assault'], ['smg', 15, 4400, n => `${n} kills with submachine guns`, 'SMG'], ['lmg', 12, 4800, n => `${n} kills with light machine guns`, 'LMG'], ['dmr', 12, 4800, n => `${n} kills with marksman rifles`, 'Marksman'], ['snip', 10, 5200, n => `${n} kills with sniper rifles`, 'Sniper'], ['shot', 10, 5200, n => `${n} kills with shotguns`, 'Shotgun'], ['side', 6, 5200, n => `${n} kills with sidearms`, 'Sidearm'],
  ['double', 5, 5200, n => `${n} double kills`], ['far', 6, 4800, n => `${n} long shots`], ['knife', 4, 4800, n => `${n} knife kills`], ['boom', 6, 4800, n => `${n} kills with explosives`], ['play', 3, 4000, n => `Finish ${n} matches`], ['win', 2, 5600, n => `Win ${n} matches`], ['obj', 5, 4800, n => `${n} objective plays: plants, defuses, captures, tags or revives`], ['help', 10, 4000, n => `${n} assists`],
];
const OBJ = new Set(['Bomb planted', 'Bomb defused', 'Flag captured', 'Kill confirmed', 'Kill denied', 'Tags taken', 'Rescue', 'Revive', 'Sector captured', 'Charge set', 'Charge cleared', 'Patched up', 'Resupplied', 'Repaired', 'Flag neutralized', 'Healing', 'Resupply']);
export const today = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
export function daily(f, day = today()) { if (f.day?.d !== day) { const r = new Rng(day * 7 + 13), L = r.shuffle(POOL.map((_, i) => i)).slice(0, 3); f.day = { d: day, q: L.map(i => ({ id: POOL[i][0], n: 0 })) }; } return f.day.q.map(q => { const P = POOL.find(p => p[0] === q.id); return { q, n: Math.min(q.n, P[1]), of: P[1], xp: P[2], text: P[3](P[1]), done: q.n >= P[1] }; }); }

// ---- saving ----
const num = (v, a, b) => typeof v === 'number' && isFinite(v) ? clamp(Math.floor(v), a, b) : a;
export function repairProf(f, stats) {
  const fresh = !f || typeof f !== 'object'; if (fresh) { const s = stats || {}; f = { xp: Math.min(xpFor(40, 0), (s.kills || 0) * 160 + (s.w || 0) * 900 + (s.l || 0) * 450), p: 0 }; } // matches from before 1.1.0 count
  const old = !fresh && !f.cg, was2 = f.cv === 2; f.cg = 1; if (old && was2 && typeof f.xp === 'number') f.xp *= HARD; // before 1.7.1 every level was cheaper. Everybody keeps theirs
  if (f.cv !== 2) { // before 1.3.0: 55 cheaper levels and 10 prestiges. Everybody keeps their level, and how far they were into it
    if (typeof f.xp === 'number' && !fresh) { const M = num(f.p, 0, 11) > 10, c = l => M ? 5000 : 1000 + l * 110, top = M ? MASTER : 55; let l = 1, x = num(f.xp, 0, 1e9); while (l < top && x >= c(l)) { x -= c(l); l++; } if (M) f.p = PRES + 1; const e = M ? MASTER : TOP; f.xp = l >= e ? xpFor(e, f.p) : xpFor(l, f.p) + Math.floor(needP(l, f.p) * Math.min(.99, x / c(l))); } f.cv = 2; }
  f.p = num(f.p, 0, PRES + 1); f.xp = num(f.xp, 0, 1e9); f.tokens = num(f.tokens, 0, 99); f.guns = f.guns && typeof f.guns === 'object' ? f.guns : {}; for (const k of Object.keys(f.guns)) { if (!GUNS.includes(k)) { delete f.guns[k]; continue; } const g = f.guns[k] = { ...newGun(), ...f.guns[k] }; if (old && typeof g.xp === 'number') g.xp *= HARD; for (const q of ['xp', 'k', 'h', 'l', 'd', 's']) g[q] = num(g[q], 0, 1e9); g.p = num(g.p, 0, GPRES + 1); }
  if (f.day && (typeof f.day.d !== 'number' || !Array.isArray(f.day.q) || !f.day.q.every(q => POOL.some(p => p[0] === q.id)))) f.day = null; f.total = num(f.total, 0, 1e12); repairKeep(f); f.fav = GUNS.includes(f.fav) ? f.fav : null; return f;
}

// ---- in a match ----
// Feed it everything that happens. It pays you and your gun as you go, and says what is worth telling you.
export class Tracker {
  constructor(f, human, mode) { this.f = f; this.h = human; this.surv = mode?.id === 'survival'; this.one = !!mode?.norespawn && mode.id !== 'boogey'; this.half = mode?.id === 'dom' || !!mode?.coop || !!mode?.big; this.xp = 0; this.g = {}; this.run = 0; this.runG = null; this.start = { ...rankOf(f) }; this.news = []; this.camos = []; this.opens = []; this.orders = daily(f).filter(o => o.done).map(o => o.q.id); this.lastK = -9; this.held = null; }
  say(kind, t, sub) { this.news.push({ kind, t, sub }); }
  // what a score is worth in experience: 100 a kill, 500 when nobody comes back, 50 where the flags matter more
  worth(n, t) { return Math.round(this.pay(n, t) * (this.surv ? SURV.you : 1)); }
  pay(n, t) { if (t === 'Kill') return this.one ? 500 : this.half ? 50 : n; return this.one && (t === 'Bomb planted' || t === 'Bomb defused') ? 500 : n; }
  gain(n) { const f = this.f, a = rankOf(f).l; f.xp += n; f.total += n; this.xp += n; const r = rankOf(f); if (r.l > a) { const o = RANKS[rankIx(a)][1], q = RANKS[rankIx(r.l)][1]; this.say('level', f.p > PRES ? `Master level ${r.l}` : `Level ${r.l}`, r.max && f.p <= PRES ? 'Prestige is ready' : this.opened(a, r.l) || (f.p <= PRES && o !== q ? q : '')); } }
  opened(a, b) { if (this.f.p > PRES) return ''; const L = between(a, b).filter(k => !this.f.keep.includes(k)).map(k => thing(k).name); this.opens.push(...L); return L.length ? 'Unlocked: ' + L.join(', ') : ''; }
  gun(id, n, kills = 0) { if (!id || !WEAPONS[gunKey(id)] || !GUNS.includes(gunKey(id))) return; const k = gunKey(id), g = gunAt(this.f, k), a = gunRank(g).l; if (this.surv) n = Math.round(n * SURV.gun); g.xp += n; const r = gunRank(g), o = this.g[k] ||= { id: k, xp: 0, k: 0, from: a }; o.xp += n; o.k += kills; if (r.l > a) this.say('gun', `${WEAPONS[k].name} level ${r.l}`, r.max && g.p <= GPRES ? 'Weapon Prestige is ready' : this.fitted(k, a, r.l, g)); }
  fitted(id, a, b, g) { if (g.p) return ''; const A = attsOf(id), L = Object.keys(A).filter(k => A[k] > a && A[k] <= b).map(k => ATTACHMENTS[k].name); this.opens.push(...L.map(n => `${n}, ${WEAPONS[id].name}`)); return L.length ? 'Unlocked: ' + L.join(', ') : ''; }
  count(id, n = 1) { const q = daily(this.f).find(o => o.q.id === id); if (!q || q.done) return; q.q.n += n; if (q.q.n >= q.of) { this.say('order', 'Order done', q.text); this.gain(q.xp); } }
  event(e) {
    const h = this.h; if (!h) return; if (e.type === 'score' && e.a === h) { this.gain(this.worth(e.b, e.c)); const id = h.g?.id; if (!['Kill', 'Assist'].includes(e.c)) this.gun(id, Math.round(e.b * .5)); if (e.c === 'Assist') this.count('help'); if (OBJ.has(e.c)) this.count('obj'); }
    if (e.type === 'kill') { if (e.a === h) { this.run = 0; this.runs = {}; } if (e.b === h && e.a !== h) this.kill(e); } if (e.type === 'spawn' && e.a === h) this.runs = {};
  }
  kill(e) {
    const d = e.d, id = d.gun && gunKey(d.gun), near = this.lastK; this.lastK = e.t; if (e.c === 'knife' || e.c === 'throwknife' || e.c === 'cqc' || e.c === 'katana') this.count('knife'); if (['frag', 'sticky', 'mine', 'nade40', 'stick40', 'rocket', 'strike', 'car', 'missile', 'napalm', 'gunner'].includes(e.c)) this.count('boom'); const lid = { nade40: 'kastet', stick40: 'mk32', rocket: 'panzer' }[e.c], k = id || lid;
    if (!k || !GUNS.includes(k)) { this.gun(this.h.g?.id, 40); return; } const w = WEAPONS[k], g = gunAt(this.f, k), had = [...BASEC, 'bullion', 'facet', 'tide'].filter(c => camoState(this.f, k, c).ok), far = (d.dist ?? Math.hypot(e.a.x - this.h.x, e.a.z - this.h.z)) > FAR[w.cls], dbl = e.t - near < 4.5 && this.lastG === k; this.lastG = k; this.runs ||= {}; const n = this.runs[k] = (this.runs[k] || 0) + 1;
    g.k++; if (d.head) g.h++; if (far) g.l++; if (dbl) g.d++; if (n % 3 === 0) g.s++; this.gun(k, 100 + (d.head ? 50 : 0) + (far ? 40 : 0) + (dbl ? 40 : 0), 1); this.count('kills'); if (d.head) this.count('heads'); if (far) this.count('far'); if (dbl) this.count('double'); const P = POOL.find(p => p[4] === w.cls); if (P) this.count(P[0]);
    for (const c of [...BASEC, 'bullion', 'facet', 'tide']) if (!had.includes(c) && camoState(this.f, k, c).ok) { this.camos.push([k, c]); this.say('camo', `${GUNCAMOS[c].name} unlocked`, w.name); }
  }
  // the match ran to its end
  end(win, boo, waves) { const bonus = waves !== undefined ? Math.min(3000, waves * 100) : boo ? 400 : win > 0 ? 900 : win < 0 ? 400 : 600; this.bonus = bonus; this.gain(bonus); this.count('play'); if (win > 0) this.count('win'); }
  sum() { return { xp: this.xp, bonus: this.bonus || 0, from: this.start, to: rankOf(this.f), guns: Object.values(this.g).map(o => ({ ...o, to: gunRank(gunOf(this.f, o.id)) })).sort((a, b) => b.xp - a.xp), camos: this.camos, opens: this.opens, orders: daily(this.f).filter(o => o.done && !this.orders.includes(o.q.id)) }; }
}
// Strangers have careers too.
export function strangerRank(r) { const v = r.next(); if (v < .45) return { l: r.int(4, TOP), p: 0 }; if (v < .9) return { l: r.int(1, TOP), p: 1 + Math.floor(r.next() ** 1.8 * PRES) }; return { l: Math.max(1, Math.floor(r.next() ** 2.5 * 600)), p: PRES + 1 }; }
