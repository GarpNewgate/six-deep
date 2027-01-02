// Survival online: the waves, the money and what everybody carries. The host's match is the real one, guests are shown it and ask for things.
import { clamp } from '../sim/util.js'; import { START, STORES, TASKS, GOODS, KIND, SEATS } from '../sim/survdata.js'; import { PIN } from '../sim/fiend.js'; import { turn, plain } from '../sim/rival.js'; import { VILLAINS, hexed } from '../sim/villains.js'; import { priceOf, lookOf, perksOf, bornWith, tough } from '../sim/survival.js'; import { own, int, num, words } from './gate.js'; import { labs, LADDER } from '../sim/rnd.js'; import { WEAPONS, ATTACHMENTS, PERKS, STREAKS, fits } from '../sim/data.js';
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, list = v => Array.isArray(v) ? v : [], real = (...L) => L.every(v => typeof v === 'number');
export const PARTS = {
  z: { put: m => m.boss?.alive ? [m.boss.id, Math.round(m.boss.hp), m.boss.maxHp, m.boss.falls || 0, m.mode.coop ? 0 : m.soldiers.filter(s => s.kind).map(s => [s.id, VILLAINS.indexOf(s.kind), (s.shed ? 1 : 0) | (s.charged ? 2 : 0)])] : 0, get(m, a) { const s = a ? m.soldiers[int(a[0], 0, m.soldiers.length - 1)] : null; if (a && !m.mode.coop) for (const q of list(a[4]).slice(0, 4)) { const v = m.soldiers[q?.[0]]; if (!v || v === m.human || !VILLAINS[q[1]]) continue; if (v.kind && v.kind !== VILLAINS[q[1]]) plain(m, v); turn(m, v, VILLAINS[q[1]]); v.shed = !!(q[2] & 1); v.charged = !!(q[2] & 2); } m.boss = s && (s.foe || s.kind) ? s : null; if (m.boss) { s.bhp = num(a[1], 0, 1e5); s.maxHp = num(a[2], 1, 1e5); s.falls = int(a[3], 0, 99); } } },
  w: { put: m => m.mode.coop ? [m.wave, m.phase === 'fight' ? 1 : 0, r1(m.phaseT), m.mode.foesLeft(m), m.lost ? 1 : 0] : 0, get(m, a) { if (!a || !m.mode.coop) return; m.wave = int(a[0], 0, 9999); m.phase = a[1] ? 'fight' : 'rest'; m.phaseT = num(a[2], 0, 1e7); m.nLeft = int(a[3], 0, 999); m.lost = !!a[4]; } },
  q: {
    put: m => m.mode.coop ? m.soldiers.filter(s => s.seat && !s.off).map(s => [s.id, Math.round(s.cash), s.self, Object.entries(s.belt), s.perkGot || '', s.set || s.bot?.done ? 1 : 0, s.tasks.map(t => [t.id, t.n, t.did]), s.down ? [Math.ceil(s.down.t), r2(s.down.prog), s.down.self ? 1 : 0, r1(s.down.st)] : 0, (s.suit ? 1 : 0) + (s.heart ? 2 : 0), labs(s) ? [r1(s.rd || 0), s.rdP || 0, s.rdG || ''] : 0]) : 0,
    get(m, a) {
      if (!a || !m.mode.coop) return; for (const [i, cash, self, belt, perk, set, tasks, down, on, rd] of a.slice(0, SEATS)) {
        const s = m.soldiers[int(i, 0, SEATS - 1)]; s.cash = int(cash, 0, 1e9); if (Array.isArray(rd)) { s.rd = num(rd[0], 0, 999); s.rdP = int(rd[1], 0, 9); s.rdG = own(LADDER, rd[2], 0) ? rd[2] : null; } s.self = self ? 1 : 0; s.belt = {}; for (const [k, n] of list(belt).slice(0, 12)) if (own(GOODS, k)) s.belt[k] = int(n, 0, 99); s.set = !!set; const suit = !!(int(on, 0, 3) & 1), heart = int(on, 0, 3) > 1; if (suit !== !!s.suit || heart !== !!s.heart) { s.suit = suit; s.heart = heart; s.updateSpeed?.(); } s.tasks = list(tasks).slice(0, 4).filter(t => own(TASKS, t?.[0])).map(([id, n, did]) => ({ id, n: int(n, 0, 99), did: int(did, 0, 99) }));
        const p = own(PERKS, perk, null); if (p !== (s.perkGot || null)) { s.perkGot = p; s.basePerks = new Set([...bornWith(s), ...(p ? [p] : [])]); s.perks = new Set(s.basePerks); s.updateSpeed?.(); } if (Array.isArray(down)) fall(s, m, down); else s.down = null;
      }
    },
  },
  o: { put: m => m.drops ? m.drops.map(d => [d.n, d.id, d.att, d.ammo, r2(d.x), r2(d.y), r2(d.z), r2(d.yaw), r1(d.t)]) : 0, get(m, a) { if (!m.mode.coop) return; m.drops = list(a).slice(0, 14).filter(d => own(WEAPONS, d[1]) && real(d[4], d[5], d[6], d[7])).map(([n, id, att, ammo, x, y, z, yaw, t]) => m.drops.find(d => d.n === n) || { n, id, att: atts(att, id), ammo: int(ammo, 0, 999), x, y, z, yaw, t }); } },
};
const atts = (L, id) => list(L).slice(0, 6).filter(a => own(ATTACHMENTS, a) && fits(a, id));
// what somebody carries: a list of guns instead of a class
export const arms = L => { const A = list(L).slice(0, 3).filter(a => own(WEAPONS, a?.id)).map(a => ({ id: a.id, att: atts(a.att, a.id), camo: 'black' })); return A.length ? A : [{ id: 'm9', att: [], camo: 'black' }]; };
export function rise(s) { const k = s.kept; s.down = s.kept = null; if (k?.lo) { s.guns = k.guns; s.cur = k.cur; s.lo = k.lo; } }
export function fall(s, m, d) { s.down ||= { st: num(d?.[3], 0, 1e7, m.time), got: m.time }; Object.assign(s.down, { t: num(d?.[0], 0, 99, 30), prog: num(d?.[1], 0, 1, 0), self: !!d?.[2], miss: 0 }); if (s.kept) return; s.kept = m.mode.coop ? { guns: s.guns } : { guns: s.guns, cur: s.cur, lo: s.lo }; if (s.kind && !m.mode.coop) { s.guns = [s.mk('hands', [])]; s.cur = 0; s.lo = { ...s.lo, arms: [{ id: 'hands', att: [], camo: 'black' }], hand: 0 }; } /* nobody tells us what one of theirs holds: down there it is nothing */ }

// ---- a guest's side ----
// who this body is now: one of theirs, somebody you hired, or a player
export function be(m, s, kind, boss) { const k = own(KIND, kind, null); s.kind = s.seat ? null : k || s.kind; if (!s.kind) return; const K = KIND[s.kind]; s.name = K.name; s.big = !!K.big; s.def = { ...s.def, temper: K.temper, look: lookOf(s.kind), name: K.name }; s.baseHp = tough(m, s.kind, s.foe); s.basePerks = perksOf(s); s.perks = new Set(s.basePerks); s.boss = m.soldiers[boss] || null; s.ally = !s.foe; }
export function kitted(m, s) { s.down = s.kept = null; if (!s.seat) return; const K = START[m.tier]; s.nLethal = s.ninja ? 6 : K.lethal; s.nTac = K.tactical; s.armor = K.armor; s.self = K.self; }
// other guns in hand. The ones we already had keep their rounds
export function armed(s, lo, cur) { const old = [...s.guns, ...(s.kept?.guns || [])], P = s.pend; s.pend = null; s.lo = lo; s.guns = lo.arms.map(a => { const G = s.mk(a.id, a.att), o = old.find(o => o.g.id === a.id); if (o) { G.mag = Math.min(G.g.mag, o.mag); G.spare = Math.min(G.g.spare, o.spare); } else if (P?.id === a.id) G.spare = Math.min(G.g.spare, P.n); return G; }); if (!s.down) s.kept = null; s.cur = int(cur, 0, s.guns.length - 1); s.reloadT = 0; s.burstLeft = 0; s.ads = 0; s.raiseT = Math.max(s.raiseT, s.g.swap); }
const YELLS = new Set(['contact', 'move', 'reload', 'nade', 'hit', 'mandown', 'flank', 'suppress']);
// true: pass it on to the screen. false: nonsense, drop it. undefined: not one of ours
export function heard(m, e) {
  const a = e.a, b = e.b, me = a === m.human; switch (e.type) {
    case 'rival': if (!a?.st || a === m.human || m.mode.coop) return false; b ? turn(m, a, VILLAINS.includes(e.c) ? e.c : 'alucard') : plain(m, a); return true;
    case 'wave': e.a = int(a, 0, 9999); e.c = words(e.c, 80); return b === 'start' || b === 'clear'; case 'store': return !!own(STORES, a);
    case 'bonus': e.b = list(b).slice(0, 8).map(q => { const [t, n] = String(q).split('|'); return words(t, 24) + '|' + int(+n, 0, 1e6); }).join(';'); e.c = int(e.c, 0, 1e6); return !!a?.st; case 'task': e.c = int(e.c, 0, 1e6); return !!own(TASKS, b);
    case 'act': e.c = clamp(+e.c || 0, 0, 2); return !!a?.st && ['stag', 'blind', 'wave'].includes(b); case 'yell': return !!a?.st && YELLS.has(b);
    case 'down': if (!a?.st) return false; fall(a, m); e.b = b?.st ? b : null; e.c = words(e.c, 12); return true; case 'revive': if (a?.st) a.down = null; return !!a?.st;
    case 'bought': if (!a?.st || typeof b !== 'string' || !(priceOf(b) >= 0)) return false; if (me) { const G = a.gun; if (b === 'ammo' && labs(a)) { for (const H of a.guns) for (const g of [H, H.alt]) if (g) { g.mag = g.g.mag; g.spare = g.g.spare; } if (a.lo.tactical === 'ration') a.nTac = Math.max(a.nTac, 3); } else if (b === 'ammo' && a.ninja) { a.nLethal = 6; for (const g of a.guns) { g.mag = g.g.mag; g.spare = g.g.spare; } } else if (b === 'ammo') for (const g of [G, G.alt]) if (g) { g.mag = g.g.mag; g.spare = g.g.spare; } if (b === 'frag') a.nLethal = GOODS.frag.max; if (b === 'flash') a.nTac = GOODS.flash.max; } return true;
    case 'pickup': if (!a?.st) return false; if (me && b === 'gun') a.pend = { id: own(WEAPONS, e.d), n: int(e.c, 0, 999) }; if (me && b === 'ammo') { const G = a.guns.find(G => G.g.id === e.d); if (G) G.spare = Math.min(G.g.spare, G.spare + int(e.c, 0, 999)); } return true;
    case 'boss': if (!a?.st || !['here', 'down', 'up', 'dead', 'pin', 'shed', 'dash', 'charge', 'spent', 'gone', 'hurl', 'hex', 'rear', 'dart', 'load', 'jab', 'wind', 'crack', 'quake'].includes(b)) return false; if (b === 'here') m.boss = a; if (b === 'dead') m.boss = null; if (b === 'pin') a.pinT = m.time + PIN; if (b === 'shed') a.shed = true; if (b === 'charge' || b === 'spent') a.charged = b === 'charge'; if (b === 'gone') a.fadeT = m.time + .9; if (b === 'hex') hexed(m, a); return true;
    case 'called': return !!(own(GOODS, b) || own(STREAKS, b)); case 'perk': return b === 'heart' || !!own(PERKS, b); case 'det': return !!a?.st; case 'clang': return real(a?.x, a?.y, a?.z);
  }
}
// ---- the host's side: what a guest may ask for ----
export function asked(m, s, k, a) {
  const M = m.mode; if (!M.coop || !s.seat) return false; if (k === 'shop' && typeof a === 'string') return M.buy(m, s, a); if (k === 'ready') { s.set = a === 1 && m.phase === 'rest'; return true; }
  if (k === 'grab' && s.alive && !s.down) { const d = m.drops.find(d => d.n === a); if (d && Math.hypot(d.x - s.x, d.z - s.z) < 2.6 && Math.abs(d.y - s.y) < 1.8) { M.take(m, s, d); return true; } } return false;
}
export function rounds(s, a) { if (!Array.isArray(a) || a.length !== s.guns.length * 2 || !a.every(v => Number.isInteger(v) && v >= 0)) return; s.guns.forEach((G, i) => { G.mag = Math.min(G.g.mag, a[i * 2]); G.spare = Math.min(G.g.spare, a[i * 2 + 1]); }); }
