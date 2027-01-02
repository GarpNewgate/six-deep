// Ground War online. A hundred and more soldiers do not fit through the wire fifteen times a second, so the host sends what is close to its friends often,
// what is far away seldom, and leaves out the noises nobody would hear.
import { GADS, KITS } from '../sim/ground.js'; import { dist2 } from '../sim/util.js'; import { own, int, num } from './gate.js'; import { Beast, KINDS, STATES } from '../sim/horde.js'; import { size9 } from '../sim/invidia.js'; import { turn } from '../sim/stalkers.js';
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, CLS = Object.keys(KITS), stats = t => [t.kills, t.deaths, t.assists, t.score, t.caps, t.tags, t.plants, t.shots, t.hits, t.heads, t.best];
const NEAR = { step: 26, jump: 24, land: 26, stance: 20, scrape: 20, reload: 24, swap: 20, alt: 20, mantle: 24, slide: 26, melee: 40, stab: 60, windup: 24, throw: 40, bounce: 30, stick: 40, trip: 40, sensor: 40, gad: 40, trace: 85, contact: 40, chat: 40, boom: 170, smoke: 170, moan: 34, snarl: 46, claw: 26, roar: 75, leap: 40, yell: 42, bslam: 60, bitten: 32, beastdown: 70, windup9: 60, keys: 62, golg: 62, door: 48 }, SELF = new Set(['score', 'streak', 'perk', 'pickup', 'armor', 'blinded', 'medal']);
let ids = 0; const YON = { alive: true }; // stands in for whoever a creature is after
export const BIGPARTS = {
  // the horde: only what is near a friend
  l: { put: (m, L) => m.horde ? (L || m.dogs.filter(d => d.bk)).sort((a, b) => (b.K.boss || 0) - (a.K.boss || 0)).slice(0, 90).map(d => [d.nid ||= 'w' + ++ids, KINDS.indexOf(d.bk), r2(d.x), r2(d.y), r2(d.z), r2(d.yaw), r1(d.speed), Math.max(1, Math.round(d.hp)), STATES.indexOf(d.st), r2(d.sT), (d.low ? 1 : 0) | (d.target ? 2 : 0), d.seed]) : 0, get(m, a) {
    if (!a || !m.horde) return; const N = v => typeof v === 'number' && isFinite(v), L = []; for (const q of a.slice(0, 90)) { if (!Array.isArray(q) || !/^w\d{1,9}$/.test(q[0]) || !KINDS[q[1]] || !q.slice(1).every(N)) continue; const [n, k, x, y, z, yaw, v, hp, st, sT, f, seed] = q; let e = m.byId.get(n); if (!(e instanceof Beast) || e.bk !== KINDS[k]) { e = new Beast(m, KINDS[k], { x: num(x, -500, 500), y: num(y, -50, 200), z: num(z, -500, 500), yaw: num(yaw, -7, 7), seed: int(seed, 0, 9999) }); e.nid = n; if (e.K.boss) { e.n = +e.bk.slice(-1) || e.K.boss; e.war = e.K.boss > 3; e.maxHp = size9(m, e.K); } m.byId.set(n, e); } const S = STATES[st] || ''; if (S !== e.st) { e.st = S; e.sT = num(sT, 0, 9); } e.to = [num(x, -500, 500), num(y, -50, 200), num(z, -500, 500), num(yaw, -7, 7)]; e.speed = num(v, 0, 12); e.hp = num(hp, 1, 1e5, 1); e.low = !!(f & 1); e.target = f & 2 ? YON : null; L.push(e); } m.dogs = m.dogs.filter(d => !d.bk).concat(L);
  } },
  // the doors that can be locked: one figure each
  n: { put: m => m.locks ? m.locks.map(d => d.st).join('') : 0, get(m, a) { if (typeof a !== 'string' || !m.locks || !/^[012]{1,40}$/.test(a)) return; m.locks.forEach((d, i) => { const v = +(a[i] || 0); if (v !== d.st) turn(d, v); }); } },
  // classes, gadget clocks and where our own squad is headed
  x: { put: m => m.squads && m.mode.big ? [m.side.map(L => L.map(s => CLS.indexOf(s.kit)).join('')), m.soldiers.filter(s => s.human && s.gads).map(s => [s.id, ...s.gads.map(g => r1(g.t))]), m.soldiers[0].sqo.to?.i ?? -1] : 0, get(m, a) {
    if (!a || !m.mode.big) return; for (const t of [0, 1]) [...String(a[0][t])].forEach((c, i) => { const s = m.side[t][i], k = CLS[c]; if (s && k && (s !== m.human || !s.alive && !m.kitSet)) s.kit = k; });
    const h = m.human, g = h && a[1].find(q => q[0] === h.id); if (g && h.gads && m.time - (m.gadAt ?? -9) > 1.5) h.gads.forEach((q, i) => { q.t = num(g[i + 1], 0, 1e7); }); m.soldiers[0].sqo.to = m.flags[int(a[2], -1, 9)] || null;
  } },
  a: { put: m => m.bags && m.mode.big ? m.bags.map(b => [b.n, b.k, r2(b.x), r2(b.y), r2(b.z), r2(b.yaw), b.team, b.owner.id, r1(b.t)]) : 0, get(m, a) { if (!a || !m.mode.big) return; m.bags = a.slice(0, 200).filter(q => own(GADS, q[1]) && m.soldiers[q[7]]).map(([n, k, x, y, z, yaw, team, o, t]) => m.bags.find(b => b.n === n) || { n, k, x: num(x, -500, 500), y: num(y, -50, 200), z: num(z, -500, 500), yaw: num(yaw, -99, 99), team: team ? 1 : 0, owner: m.soldiers[o], t: num(t, 0, 1e7), r: GADS[k].r }); } },
};
export class Army {
  constructor(m) { this.m = m; this.n = 0; this.k = 0; this.rows = []; this.ping = []; for (const s of m.soldiers) s.owes = 1; }
  get folk() { return this.F ||= this.m.soldiers.filter(s => s.net); }
  near(q, r) { if (!q || q.x === undefined) return true; for (const g of this.folk) if (dist2(g.x, g.z, q.x, q.z) < r) return true; return false; }
  // is this worth telling?
  wants(e) {
    const a = e.a, b = e.b, t = e.type, ours = s => s?.sq === 0; if (SELF.has(t)) return !!a?.net; if (t === 'mic') return !!b?.net; if (t === 'shot') return this.near(a, 60) || this.near(a, 130) && ++this.k % 3 === 0; if (t === 'hit') return !!(a?.net || b?.net) || ours(b) && this.near(b, 90) || this.near(b, 45); if ((t === 'contact' || t === 'chat') && ours(a)) return true; if (t === 'tag') return ours(a) || ours(b?.owner) || this.near(a, 40); return NEAR[t] ? this.near(a, NEAR[t]) : true;
  }
  // who gets a line in this message
  pick(packS, load) {
    const S = this.m.soldiers, L = []; this.F = null; for (const s of S) { if (!s.alive) { s.owes = 1; continue; } let d = 1e9; for (const g of this.folk) d = Math.min(d, dist2(g.x, g.z, s.x, s.z)); s.owes += s.human || d < 42 ? 1 : d < 75 ? .5 : d < 120 ? .25 : .125; if (s.human) s.owes += 9; if (s.owes >= 1) L.push(s); }
    const cap = load > 74000 ? 26 : load > 62000 ? 38 : 52; if (L.length > cap) { L.sort((a, b) => b.owes - a.owes); L.length = cap; } return L.map(s => { s.owes = 0; return [s.id, ...packS(s)]; });
  }
  pings(P) { const now = this.m.time; return P.filter(s => { if (s.team === 0 || now - (this.ping[s.id] ?? -9) < .4 || s.pingT === undefined) return false; this.ping[s.id] = now; return true; }); }
  // the pieces that would be too long whole
  trim(k, P) {
    const m = this.m, n = this.n, all = m.over; if (k === 'p') return null; if (!all && (k === 'f' && n % 3 || (k === 't' || k === 'i' || k === 'l') && n & 1)) return null; if (k === 'l') return P.put(m, m.dogs.filter(d => d.bk && this.near(d, 78)));
    if (k === 't') return P.put({ tags: m.tags.filter(t => t.team === 0 && (t.owner.sq === 0 || this.near(t, 50))) }); if (k === 'i') return P.put({ time: m.time, items: m.items.filter(o => !o.dead && (o.owner?.net || this.near(o, 80))) }); return P.put(m);
  }
  full(k, P) { return k === 't' ? P.put({ tags: this.m.tags.filter(t => t.team === 0) }) : P.put(this.m); }
  score(all) { const out = []; for (const s of this.m.soldiers) { const a = stats(s.st), j = a.join(); if (all || j !== this.rows[s.id]) { this.rows[s.id] = j; out.push([s.id, ...a]); } } return out; }
}
export function board(m, L) { if (!Array.isArray(L)) return; for (const a of L.slice(0, 200)) { const t = Array.isArray(a) && m.soldiers[a[0]]?.st; if (t && a.length === 12 && a.every(v => typeof v === 'number')) [, t.kills, t.deaths, t.assists, t.score, t.caps, t.tags, t.plants, t.shots, t.hits, t.heads, t.best] = a; } }
// what a guest may ask for between two lives, and their gadgets
export function wish(m, s, k, a, b, c) {
  if (!m.mode.big) return false; if (k === 'up') { const i = m.tags.findIndex(t => t.owner === s && !(t.prog > 0)); if (!s.alive && i >= 0) m.tags.splice(i, 1); return true; } if (k === 'med') { m.mode.call(m, s); return true; }
  if (k === 'kit') { const v = own(KITS, a); if (v && (!KITS[v].own || m.o.blades && (v !== 'xeno' || m.o.xeno))) { if (s.alive) s.kitN = v; else { s.kit = v; s.kitN = null; } } return true; }
  if (k === 'dep') { if (!s.alive && typeof a === 'string') { const o = m.mode.options(m, s).find(o => o.k === a && (o.id ?? null) === (b ?? null)); s.dep = o ? { k: o.k, id: o.id } : null; } return true; }
  if (k === 'gad' && (a === 0 || a === 1) && s.gads && typeof b === 'number' && typeof c === 'number') { const q = s.gads[a]; if (q.t > m.time && q.t - m.time < .5) q.t = m.time; s.yaw = b % 6.2832; s.pitch = Math.max(-1.5, Math.min(1.5, c)); m.mode.useGad(m, s, a); return true; } return false;
}
