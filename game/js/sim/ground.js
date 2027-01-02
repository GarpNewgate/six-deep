// Ground War: two armies, five flags, squads of four and four classes. What you carry is up to you, the class only decides your two gadgets and what you do for the others.
import { labs, level, refit } from './rnd.js'; import { dist2, clamp } from './util.js'; import { randomSquad, CALLSIGNS, HEROES } from './data.js'; import { Rng } from './util.js'; import { doorset } from './stalkers.js'; import { Horde } from './outbreak.js';
export const KITS = {
  assault: { name: 'Assault', gads: ['rocket', 'vest'], desc: 'Breaks positions open.', perk: 'Carries twice the lethal equipment.' },
  medic: { name: 'Medic', gads: ['medbag', 'cloud'], desc: 'Keeps everyone else in the fight.', perk: 'Revives anyone in a second, at full health.' },
  support: { name: 'Support', gads: ['ammobag', 'trophy'], desc: 'Feeds the line and holds it.', perk: 'Carries twice the ammunition.' },
  recon: { name: 'Recon', gads: ['flare', 'beacon'], desc: 'Finds them, and gets the squad in close.', perk: 'Enemies you hit show up on everyone\'s map.' },
};
for (const [k, g, d, p] of [['bobcat', ['cloud', 'flare'], 'Two revolvers that never miss their two targets.', 'His bullets come off walls at whoever hides.'], ['hush', ['flare', 'beacon'], 'A silent rifle, and nobody sees her coming.', 'Fades away while she sprints, and leaps onto roofs.'], ['alligator', ['medbag', 'cloud'], 'One arm of flesh, one that flies.', 'Rocket Fist, Shock Palm, Breaker and Long Reach.'], ['commander', ['cloud', 'flare'], 'Darts, rations and a hand on the shoulder.', 'Whoever he takes along comes back on his side, three at most.']]) KITS[k] = { name: HEROES[k].name, gads: g, desc: d, perk: 'Brings their own gear instead of your loadout. ' + p, own: true };
KITS.blade = { name: 'White Blade', gads: ['cloud', 'flare'], desc: 'A sword, a silenced pistol and throwing knives.', perk: 'Brings his own gear instead of your loadout. Stops bullets with the blade, jumps onto roofs and never minds the fall.', own: true };
KITS.xeno = { name: 'Ersatz', gads: ['cloud', 'beacon'], desc: 'One pistol, one round. Mostly he uses yours.', perk: 'A pistol with one round that finds its own target. Stands still while bullets go past him, steps behind people, and takes the guns out of their hands.', own: true };
export const GADS = {
  rocket: { name: 'Rocket', wait: 45, desc: 'One rocket, straight ahead.' }, vest: { name: 'Vest plates', wait: 60, desc: 'Half a body of extra armor.' }, medbag: { name: 'Medical crate', wait: 28, life: 26, r: 5.5, desc: 'Heals everyone close to it.' }, cloud: { name: 'Smoke', wait: 24, desc: 'A smoke grenade to cover a revive.' },
  ammobag: { name: 'Ammo crate', wait: 28, life: 30, r: 5.5, desc: 'Refills guns and equipment close to it.' }, trophy: { name: 'Trophy system', wait: 50, desc: 'Shoots down two things that fly at it.' }, flare: { name: 'Spotting flare', wait: 38, life: 7, r: 32, desc: 'Marks every enemy around the place you aim at.' }, beacon: { name: 'Spawn beacon', wait: 60, life: 150, r: 1, desc: 'Your squad can come back at it.' },
};
// each army has its own colors, so you can tell who is who without a name over their head. Your own squad keeps what it wears
const ARMY = [['slate', 'slate', 'ash'], ['rust', 'clay', 'dune']];
export const SIZES = [64, 32, 16], SQUAD = 4; // your own squad: bots fill it up to four. Friends can make it bigger, up to everybody in the room
 const CLS = ['assault', 'medic', 'support', 'recon'], BY = { marksman: 'recon', anchor: 'support', slayer: 'assault', rusher: 'assault', flanker: 'recon', objective: 'medic' };
const at = (s, f, r = f.r) => Math.abs(s.y - f.y) < 3 && dist2(s.x, s.z, f.x, f.z) < r;
const army = {
  big: true, noStreaks: true, rescue: 'revive', delay: 6, rules: { regenWait: 2, regen: .5, sprint: true },
  init() { }, onHurt(m, v, a) { if (a?.kit === 'recon' && a.team !== v.team) m.ping(v); }, speed() { return 1; }, pickupAll() { }, objectives() { return []; },
  roster(o) {
    const N = o.size || 64, r = new Rng((o.seed || 1) * 31 + 7), out = [], taken = new Set(o.squads.flatMap(s => s.members.map(d => d.name))), names = r.shuffle(CALLSIGNS.slice()), name = k => { for (let j = 0; j < names.length; j++) { const n = names[(k + j) % names.length]; if (!taken.has(n)) return n; } return names[0]; }, mine = o.squads[0].members, h = Math.max(0, o.human ?? 0), first = o.people ? mine.slice(0, N) : [mine[h], ...mine.filter((_, i) => i !== h).slice(0, SQUAD - 1)]; o.first = first.length;
    // the dice fall the same way however big our own squad is, so somebody who joins later sees the same army as everyone else
    for (const t of [0, 1]) { let sq = null; for (let i = 0; i < N; i++) { if (i % 4 === 0) sq = randomSquad(r.int(1, 1e9)); const d = sq.members[i % 4 + (r.chance(.3) ? 1 : 0)], camo = r.pick(ARMY[t]), a = t ? i < 4 && o.squads[1].members[i] : first[i]; if (a) out.push(t ? [1, { ...a, look: { ...a.look, camo } }, i] : [0, a, a === mine[h] && !o.people ? o.human : mine.indexOf(a)]); else out.push([t, { ...d, name: name(t * N + i), look: { ...d.look, camo } }, 100 + i]); } } return out;
  },
  prep(m) { // squads, classes and the ground both sides start on
    m.tags = []; m.bags = []; m.rs = 'live'; m.squads = []; const n = m.nav, c = [0, 0];
    for (const s of m.soldiers) { const k = c[s.team]++, g = s.team ? k >> 2 : k < m.o.first ? 0 : 1 + (k >> 2), id = s.team * 1000 + g; let q = m.squads.find(q => q.id === id); if (!q) m.squads.push(q = { id, team: s.team, n: g, men: [], to: null, t: 0, flank: g % 4 === 3 }); q.men.push(s); s.sq = id; s.sqo = q; s.kit = s.human ? s === m.human && m.o.kit || 'medic' : null; }
    for (const q of m.squads) { const have = new Set(q.men.map(s => s.kit)); for (const s of q.men) if (!s.kit) { let k = BY[s.def.temper] || 'assault'; if (have.has(k)) k = ['medic', 'support', 'assault', 'recon'].find(z => !have.has(z)) || k; if (!have.has('medic') && q.men.indexOf(s) === q.men.length - 1) k = 'medic'; have.add(k); s.kit = k; } }
    m.home0 = [0, 1].map(t => { const P = m.map.spawns[t], l = []; for (let i = 0; i < n.n; i++) if (n.clr[i] > 1 && P.some(p => Math.abs(p.y - n.y[i]) < .5 && dist2(p.x, p.z, n.x[i], n.z[i]) < 3.5)) l.push(i); return l; }); m.usedT = new Map();
    m.flags = m.map.flags.map((f, i) => ({ ...f, r: f.r || 9, owner: -1, prog: 0, by: -1, i, tac: n.tacAt(f.x, f.y, f.z), contested: false, n: [0, 0] })); for (const f of m.flags) { f.in = []; f.ring = []; for (let i = 0; i < n.m; i++) { if (!n.adj[i].length || !m.joins(i)) continue; const d = dist2(n.tx[i], n.tz[i], f.x, f.z); if (d < f.r - 1 && Math.abs(n.ty_[i] - f.y) < 2) f.in.push(i); else if (d > f.r && d < f.r + 16 && Math.abs(n.ty_[i] - f.y) < 6) f.ring.push(i); } }
  },
  // one more for our own squad: the next soldier of the army comes over
  enlist(m, s) { const q = m.squads.find(q => q.id === 0), o = s.sqo; if (!q || o === q || s.team) return; o.men.splice(o.men.indexOf(s), 1); if (!o.men.length) m.squads.splice(m.squads.indexOf(o), 1); q.men.push(s); s.sq = 0; s.sqo = q; m.o.first++; },
  gear(m, s) { if (s.hero === 'commander' && labs(s) && level(s) > 1 && s.guns[0]) { const lo = refit(s, s.lo); if (lo.att.join() !== (s.lo.att || []).join()) { s.setLoadout(lo); } } if (s.kitN) { s.kit = s.kitN; s.kitN = null; } const K = KITS[s.kit]; s.gads = K.gads.map((k, i) => ({ k, t: s.gads?.[i]?.k === k ? s.gads[i].t : 0 })); if (s.kit === 'assault') s.nLethal *= 2; if (s.kit === 'support') for (const G of s.guns) G.spare *= 2; },
  spawned(m, s) { this.gear(m, s); const i = m.tags.findIndex(t => t.owner === s); if (i >= 0) m.tags.splice(i, 1); s.reviver = null; },
  canRespawn(m, s) { const g = m.tags.find(t => t.owner === s); return !g || !(g.prog > 0) && !(!s.human && !s.net && m.time - g.t < 22 && this.coming(m, g, 22)); },
  // is somebody on their way to this one? A bot that said so, or a person with the red cross close by who can hear the call
  coming(m, g, R) { const q = g.by2; if (q && q.alive && q.bot?.goal?.save && q.bot.goal.obj.ref === g) return dist2(q.x, q.z, g.x, g.z) < R + 30; return !!g.call && m.side[g.team].some(p => (p.human || p.net) && p.alive && p.kit === 'medic' && dist2(p.x, p.z, g.x, g.z) < R); },
  // lying there and shouting for a medic: they look further for you, and they are quicker to take the risk
  call(m, s) { const g = m.tags.find(t => t.owner === s); if (!g || s.alive || m.time < (g.callT || 0)) return false; g.callT = m.time + 2.5; g.call = true; return true; },
  // ---- where people come back ----
  quiet(m, t, team, min = 13) { const n = m.nav; for (const e of m.side[1 - team]) if (e.alive) { const d = dist2(e.x, e.z, n.tx[t], n.tz[t]); if (d < min || d < 55 && e.tac !== undefined && n.sees(e.tac, t)) return false; } return !(m.usedT.get(t) > m.time - 1.2); },
  mateOk(m, s, q) { return q !== s && q.alive && !q.ride && m.time - q.hurtT > 2.5 && q.grounded && !m.side[1 - s.team].some(e => e.alive && dist2(e.x, e.z, q.x, q.z) < 13); },
  flagOk(m, f, team) { return f.owner === team && f.n[1 - team] <= f.n[team] + 1 && !(f.by === 1 - team && f.prog > .5); },
  options(m, s) { return [{ k: 'base', x: m.map.spawns[s.team][0].x, z: 0, y: m.map.spawns[s.team][0].y, name: 'Base', ok: true }, ...m.flags.filter(f => f.owner === s.team).map(f => ({ k: 'flag', id: f.i, x: f.x, y: f.y, z: f.z, name: f.id, ok: this.flagOk(m, f, s.team) })), ...s.sqo.men.filter(q => q !== s).map(q => ({ k: 'mate', id: q.id, x: q.x, y: q.y, z: q.z, name: q.name, ok: this.mateOk(m, s, q), dead: !q.alive })), ...m.bags.filter(b => b.k === 'beacon' && b.owner.sq === s.sq).map(b => ({ k: 'beacon', id: b.n, x: b.x, y: b.y, z: b.z, name: 'Beacon', ok: true }))]; },
  spotFor(m, s, o) {
    const n = m.nav, r = m.rng, give = t => { m.usedT.set(t, m.time); return { x: n.tx[t], y: n.ty_[t], z: n.tz[t] }; };
    if (o.k === 'flag') { const f = m.flags[o.id]; if (!this.flagOk(m, f, s.team)) return null; for (let i = 0; i < 24; i++) { const t = r.pick(f.ring.length ? f.ring : f.in); if (this.quiet(m, t, s.team)) return give(t); } return null; }
    const p = o.k === 'mate' ? m.soldiers[o.id] : o.k === 'beacon' ? m.bags.find(b => b.n === o.id) : null; if (p) { if (o.k === 'mate' && !this.mateOk(m, s, p)) return null; const t0 = n.tacAt(p.x, p.y, p.z), c = [...n.adj[t0], t0].filter(t => dist2(n.tx[t], n.tz[t], p.x, p.z) < 7 && Math.abs(n.ty_[t] - p.y) < 1); for (const t of r.shuffle(c)) if (this.quiet(m, t, s.team, 9)) return give(t); return null; }
    const L = m.home0[s.team], X = m.map.size.x / 2; for (let i = 0; i < 30; i++) { const k = r.pick(L); if (m.usedT.get(-k) > m.time - 1.5) continue; m.usedT.set(-k, m.time); return { x: n.x[k], y: n.y[k], z: n.z[k] }; } const k = r.pick(L); return { x: n.x[k], y: n.y[k], z: n.z[k] };
  },
  comeIn(m, s, start) {
    let p = null; const go = s.sqo.to; if (!start) {
      if (s.human) p = s.dep && this.spotFor(m, s, s.dep); if (!p) { const O = this.options(m, s).filter(o => o.ok), v = o => (go ? -dist2(o.x, o.z, go.x, go.z) / 40 : 0) + (o.k === 'mate' ? .5 + (m.soldiers[o.id].human ? 1.2 : 0) : o.k === 'beacon' ? .6 : o.k === 'flag' ? .2 : 0) + m.rng.next() * .8; for (const [, o] of O.map(o => [v(o), o]).sort((a, b) => b[0] - a[0])) if (p = this.spotFor(m, s, o)) break; }
    } p ||= this.spotFor(m, s, { k: 'base' }); const f = go || m.flags[2]; p.yaw = Math.atan2(p.x - f.x, p.z - f.z); return p;
  },
  onKill(m, v, a) {
    const now = m.time; if (v.extra) { v.respawnAt = 0; this.fell?.(m, v, a); return; } /* somebody's recruit: gone for good */ v.respawnAt = now + (v.human ? this.delay : m.rng.range(7, 12)); if (v.net) v.dep = null; const g = { by: a, x: v.x, y: m.world.floor(v.x, v.y + .3, v.z), z: v.z, team: v.team, owner: v, t: now, prog: 0, body: true }; m.tags.push(g); this.fell?.(m, v, a);
    if (a && a.team !== v.team) for (const f of m.flags) if (at(v, f, f.r + 4) || at(a, f, f.r)) { m.award(a, 50, (f.owner === a.team ? 'Defended ' : 'Attacked ') + f.id); break; }
  },
  // ---- gadgets ----
  useGad(m, s, i) {
    const q = s.gads?.[i], now = m.time; if (!q || now < q.t || !s.alive || s.throwing || s.mantle || s.planting || m.frozen) return false; const G = GADS[q.k], k = q.k, fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    if (k === 'rocket') { m.launch(s, { launch: 'rocket' }); s.raiseT = Math.max(s.raiseT, .9); s.cancelReload(); m.noise(s, 60, 'shot'); m.ping(s); } else if (k === 'vest') { if (s.armor >= 50) return false; s.armor = 50; s.raiseT = Math.max(s.raiseT, 1); } else if (k === 'cloud') { m.throwItem(s, 'smoke', 1, 0); s.raiseT = Math.max(s.raiseT, .45); }
    else { let x = s.x, z = s.z, y = s.y; if (k === 'flare') { const cp = Math.cos(s.aimPitch), h = m.world.ray(s.x, s.eyeY, s.z, -Math.sin(s.aimYaw) * cp, Math.sin(s.aimPitch), -Math.cos(s.aimYaw) * cp, 70), d = h ? h.t : 45; x -= Math.sin(s.aimYaw) * cp * d; z -= Math.cos(s.aimYaw) * cp * d; } else { const h = m.world.ray(s.x, s.y + .5, s.z, fx, 0, fz, 1.2, 1), d = h ? Math.max(0, h.t - .35) : .9; x += fx * d; z += fz * d; y = m.world.floor(x, s.y + .4, z); }
      if (k === 'trophy') { const o = m.mkItem(s, 'trophy', x, y + .06, z, 0, 0, 0, 90); Object.assign(o, { stuck: true, landed: true, nx: 0, ny: 1, nz: 0 }); m.items.push(o); m.ev('stick', o, null); } else { if (k === 'beacon') for (let j = m.bags.length - 1; j >= 0; j--) if (m.bags[j].k === k && m.bags[j].owner === s) m.bags.splice(j, 1); m.bags.push({ k, x, y, z, yaw: s.yaw, team: s.team, owner: s, t: now, r: G.r, n: m.bagN = (m.bagN || 0) + 1 }); } s.raiseT = Math.max(s.raiseT, .5); }
    q.t = now + G.wait; m.ev('gad', s, k); return true;
  },
  bagStep(m) {
    const now = m.time; for (let i = m.bags.length - 1; i >= 0; i--) {
      const b = m.bags[i], G = GADS[b.k]; if (now - b.t > G.life) { m.bags.splice(i, 1); continue; } if (now < (b.next || 0)) continue; b.next = now + .5;
      if (b.k === 'beacon') { for (const e of m.side[1 - b.team]) if (e.alive && Math.abs(e.y - b.y) < 1.5 && dist2(e.x, e.z, b.x, b.z) < 1.4) { m.award(e, 50, 'Beacon destroyed'); m.bags.splice(i, 1); break; } continue; }
      if (b.k === 'flare') { if ((b.next = now + 1.5) && !b.pay) b.pay = 1; for (const e of m.side[1 - b.team]) if (e.alive && !e.perks.has('cold') && dist2(e.x, e.z, b.x, b.z) < b.r) { m.ping(e); m.intel[b.team].report(e, e.x, e.y, e.z); } continue; }
      for (const s of m.side[b.team]) {
        if (!s.alive || Math.abs(s.y - b.y) > 2 || dist2(s.x, s.z, b.x, b.z) > b.r) continue; if (b.k === 'medbag') { if (s.hp < s.maxHp) { const h = Math.min(9, s.maxHp - s.hp); s.hp += h; s.healT = now; if (b.owner !== s && (b.sum = (b.sum || 0) + h) > 50) { b.sum = 0; m.award(b.owner, 25, 'Healing'); } } continue; }
        if (s.net) { if (now < (s.fedT || 0)) continue; s.fedT = now + 2.5; if (s.fedS !== s.st.shots && b.owner !== s) m.award(b.owner, 10, 'Resupply'); s.fedS = s.st.shots; continue; } // a friend counts their own rounds
        if (this.feed(m, s)) { m.ev('pickup', s, 'ammo'); if (b.owner !== s) m.award(b.owner, 10, 'Resupply'); }
      }
    }
  },
  feed(m, s) { const now = m.time; if (now < (s.fedT || 0)) return 0; s.fedT = now + 2.5; let n = 0; const mul = s.kit === 'support' ? 2 : 1; for (const g of s.guns) if (g.spare < g.g.spare * mul) { g.spare = Math.min(g.g.spare * mul, g.spare + g.g.mag); n = 1; } s.fedN = (s.fedN || 0) + 1; if (s.fedN % 3 === 0) { const L = s.lo; if (L.lethal !== 'none' && s.nLethal < 1) { s.nLethal++; n = 1; } else if (L.tactical !== 'none' && s.nTac < 1) { s.nTac++; n = 1; } } return n; },
  // ---- people on the ground ----
  saves(m, s, g) { const c = g.call && (g.owner.human || g.owner.net) ? s.kit === 'medic' ? 35 : 20 : 0; return dist2(s.x, s.z, g.x, g.z) < (g.owner.sq === s.sq ? s.kit === 'medic' ? 45 + c : 16 + c : s.kit === 'medic' ? 32 + c : 0); },
  bodyStep(m, dt) {
    for (const s of m.soldiers) s.planting = false, s.reviving = null; for (let i = m.tags.length - 1; i >= 0; i--) {
      const g = m.tags[i], v = g.owner; if (v.alive || !g.prog && m.time - g.t > (v.human || v.net ? 45 : 22)) { m.tags.splice(i, 1); continue; } if (!g.call && !g.mute && !v.human && !v.net && m.time - g.t > 1.2) { if (m.side[g.team].some(p => (p.human || p.net) && p.alive && p.kit === 'medic' && dist2(p.x, p.z, g.x, g.z) < 50)) this.call(m, v); else g.mute = true; } /* bots call for a medic too, when a person is one */ let s = null, n = 0; for (const q of m.side[g.team]) if (q.in.use && q.alive && !q.planting && Math.abs(q.y - g.y) < 1.4 && dist2(q.x, q.z, g.x, g.z) < 1.9 && (q.kit === 'medic' || q.sq === v.sq)) { s = q; if (q.kit === 'medic') break; }
      if (!s) { g.prog = Math.max(0, g.prog - dt * .5); continue; } s.planting = true; s.reviving = g; g.prog += dt / (s.kit === 'medic' ? 1.1 : 3.6); if (g.prog < 1) continue; m.tags.splice(i, 1); m.award(s, 100, 'Revive'); s.st.tags++; m.ev('tag', s, g, 0); const x = v.gads; m.revive(v, g); v.gads = x; if (s.kit === 'medic') v.hp = v.maxHp; v.spawnT = m.time; v.savedT = m.time;
    }
  },
  // ---- squads decide where to go ----
  // the whole army leans on one flag at a time, for the better part of a minute, so that something gives. Two squads in eight go round the fight for what lies behind it
  drive(m, T) { const now = m.time, D = m.drives[T]; if (now < D.until && D.f?.owner !== T) return; const own = m.flags.filter(f => f.owner === T), B = m.map.spawns[T][0], L = m.flags.filter(f => f.owner !== T).map(f => [f, Math.min(...own.map(o => dist2(o.x, o.z, f.x, f.z)), dist2(B.x, B.z, f.x, f.z) * .8) * m.rng.range(.8, 1.35) * (f === D.f ? 1.3 : 1)]).sort((a, b) => a[1] - b[1]); D.f = L[0]?.[0] || null; D.until = now + m.rng.range(40, 60); },
  plan(m, q) {
    const now = m.time, T = q.team, up = q.men.filter(s => s.alive), h = q.men.find(s => s.human); let x = 0, z = 0; for (const s of up) { x += s.x; z += s.z; } if (up.length) { x /= up.length; z /= up.length; } else { const p = m.map.spawns[T][0]; x = p.x; z = 0; } q.t = now + m.rng.range(3.5, 6);
    let b = null, bv = -1; for (const f of m.aims || m.flags) { const v = this.want(m, q, f, x, z); if (v > bv) { bv = v; b = f; } } if (b !== q.to) { q.to = b; for (const s of q.men) if (s.bot && s.bot.goal?.big) s.bot.goal.until = Math.min(s.bot.goal.until, now + m.rng.range(.2, 2)); }
  },
  // how to spend the time between fights
  goal(m, b) {
    const s = b.s, q = s.sqo, n = m.nav, r = b.r, now = m.time, H = q.men.filter(p => p.human && p.alive && p !== s), h = !H.length ? null : H.includes(s.lead) ? s.lead : s.lead = H[q.men.indexOf(s) % H.length], od = m.orders[s.team], it = m.intel[s.team]; let f = q.to;
    if (h) { const o = od && now < od.until && od.by.sq === s.sq ? od : null, tx = !o ? h : o.kind !== 'follow' ? o : o.by.alive ? o.by : h, on = m.flags.find(g => dist2(tx.x, tx.z, g.x, g.z) < g.r + 5), d = dist2(s.x, s.z, tx.x, tx.z); if (on && (on.owner !== s.team || on.by === 1 - s.team)) f = on; else { if (d > 11 || !b.path && r.chance(.25)) { const t = b.nearSpot(tx.x, tx.y, tx.z, d > 40 ? 12 : 8); if (t >= 0 && b.go(n.t[t], .4)) { b.goal = { kind: 'order', until: now + (d > 30 ? 5 : 3), big: 1 }; return true; } } b.goal = { kind: 'post', until: now + r.range(1.5, 3.5), post: true, big: 1, st: r.chance(.35) ? 1 : 0 }; return true; } }
    if (!f) return false; const take = f.owner !== s.team || f.by === 1 - s.team;
    if (take && !h && q.lane && b.viaF !== f && this.round(m, b, f)) return true; /* a squad with a side of its own comes in from there */
    if (take) { let t = -1, bv = 1e9; for (let i = 0; i < 9; i++) { const j = r.pick(f.in); if (j === undefined) break; let v = n.expo[j] * 3 + Math.min(2, it.danger[j]) * .6 + r.next() * 2; for (const p of q.men) if (p !== s && p.bot?.dest && dist2(p.bot.dest.x, p.bot.dest.z, n.tx[j], n.tz[j]) < 3) v += 3; if (v < bv) { bv = v; t = j; } } if (t < 0) t = f.tac; const o = { kind: 'cap', id: f.id, x: n.tx[t], y: n.ty_[t], z: n.tz[t], r: 2.4, w: 1, slots: 9, ref: f }; if (!b.go(n.t[t], q.flank ? 1.6 : .6)) return false; b.goal = { kind: 'obj', obj: o, v: 5, big: 1, until: now + r.range(18, 30), gone: () => q.to !== f && !at(s, f) || f.owner === s.team && f.by !== 1 - s.team }; return true; }
    const o = { kind: 'def', x: f.x, y: f.y, z: f.z, r: f.r + 7, ref: f }, t = b.guardSpot(o); if (t < 0 || !b.go(n.t[t], .6)) return false; b.goal = { kind: 'guard', obj: o, v: 3, big: 1, post: true, until: now + r.range(9, 18), gone: () => q.to !== f || f.owner !== s.team }; return true;
  },
  // round the outside: first to a spot far over on the squad's own side and most of the way along, and from there onto the flag
  round(m, b, f) {
    const s = b.s, q = s.sqo, n = m.nav, r = b.r, W = m.map.size.z, d = dist2(s.x, s.z, f.x, f.z); b.viaF = f; if (d < 38) return false; const k = r.range(.5, .85), x = s.x + (f.x - s.x) * k, z = f.z * (1 - Math.abs(q.lane)) + q.lane * W, D = m.intel[s.team].danger; let t = -1, bv = 26; if (!q.viaP || q.viaP.f !== f) q.viaP = { f, x, z };
    for (let i = 0; i < 70; i++) { const j = r.int(0, n.m - 1), v = Math.abs(n.tx[j] - q.viaP.x) * .7 + Math.abs(n.tz[j] - q.viaP.z) * 1.3 + Math.min(3, D[j]) * 3; if (v < bv) { bv = v; t = j; } } if (t < 0 || !b.go(n.t[t], .8)) return false; b.goal = { kind: 'order', big: 1, until: m.time + 14 + d / 4, gone: () => q.to !== f || f.owner === s.team && f.by !== 1 - s.team }; return true;
  },
  // bots and their gadgets
  belts(m, b) {
    const s = b.s, now = m.time; if (now < (b.gadT || 0) || !s.gads || s.raiseT > .05 || s.throwing || b.nade || s.planting) return; b.gadT = now + b.r.range(.5, 1); const rdy = i => now >= s.gads[i].t, c = b.tgt && b.con.get(b.tgt), seen = c && c.vis, d = seen ? dist2(c.x, c.z, s.x, s.z) : 0, pals = f => m.side[s.team].reduce((n, p) => n + (p.alive && Math.abs(p.y - s.y) < 2 && dist2(p.x, p.z, s.x, s.z) < 6 && f(p) ? 1 : 0), 0);
    if (s.kit === 'medic') { if (rdy(0) && !seen && pals(p => p.hp < p.maxHp * .75) && !m.bags.some(q => q.k === 'medbag' && q.team === s.team && dist2(q.x, q.z, s.x, s.z) < 5)) return this.useGad(m, s, 0); const g = b.goal?.save && b.goal.obj; if (g && rdy(1) && b.k.sense > .3) { const e = dist2(g.x, g.z, s.x, s.z), dn = m.intel[s.team].danger[m.nav.tacAt(g.x, g.y, g.z)]; if (e > 6 && e < 18 && dn > .5 && Math.abs(Math.atan2(Math.sin(Math.atan2(s.x - g.x, s.z - g.z) - s.yaw), Math.cos(Math.atan2(s.x - g.x, s.z - g.z) - s.yaw))) < .3) this.useGad(m, s, 1); } return; }
    if (s.kit === 'support') { if (rdy(0) && !seen && pals(p => p.gun.spare < p.g.mag * 2 || p.lo.lethal !== 'none' && !p.nLethal) && !m.bags.some(q => q.k === 'ammobag' && q.team === s.team && dist2(q.x, q.z, s.x, s.z) < 6)) return this.useGad(m, s, 0); if (rdy(1) && !b.path && !seen && m.flags.some(f => at(s, f))) this.useGad(m, s, 1); return; }
    if (s.kit === 'assault') { if (rdy(1) && !seen && m.intel[s.team].danger[s.tac ?? 0] > .15 && s.armor < 10) return this.useGad(m, s, 1); if (rdy(0) && seen && d > 13 && d < 60 && b.want < 1.4 / d && now - c.firstT > .5 && (b.r.chance(.12) || m.side[1 - s.team].filter(e => e.alive && dist2(e.x, e.z, c.x, c.z) < 6).length > 1) && !m.side[s.team].some(p => p !== s && p.alive && dist2(p.x, p.z, c.x, c.z) < 6)) this.useGad(m, s, 0); return; }
    if (rdy(0) && (seen || m.intel[s.team].danger[s.tac ?? 0] > .3) && s.sqo.to && dist2(s.x, s.z, s.sqo.to.x, s.sqo.to.z) < 45) return this.useGad(m, s, 0); if (rdy(1) && !seen && s.sqo.to && dist2(s.x, s.z, s.sqo.to.x, s.sqo.to.z) < 32 && m.intel[s.team].danger[s.tac ?? 0] < .15) this.useGad(m, s, 1);
  },
  common(m, dt) { this.bodyStep(m, dt); this.bagStep(m); const now = m.time; m.drives = m.drives || [{ until: 0 }, { until: 0 }]; this.drive(m, 0); this.drive(m, 1); for (const q of m.squads) if (now >= q.t) this.plan(m, q); },
};
export const conquest = {
  ...army, id: 'conquest', name: 'Conquest', short: 'CONQ', limit: 900, time: 1500, brief: 'Five flags. Every flag you hold and every kill pays. First army to the limit wins.',
  init(m) { doorset(m, false); this.prep(m); m.tick = 5; if (!m.o.limit) m.limit = { 64: 900, 32: 600, 16: 400 }[m.o.size || 64] || 600; },
  step(m, dt) {
    this.common(m, dt); for (const f of m.flags) {
      f.n[0] = f.n[1] = 0; for (const s of m.soldiers) if (s.alive && at(s, f)) f.n[s.team]++; const a = f.n[0] - f.n[1], t = a > 0 ? 0 : a < 0 ? 1 : -1; f.contested = f.n[0] > 0 && f.n[1] > 0; if (t < 0) { if (!f.contested) { f.prog = Math.max(0, f.prog - dt * .05); if (!f.prog) f.by = -1; } continue; }
      if (f.owner === t && f.by !== 1 - t) { f.prog = 0; f.by = -1; continue; } const v = dt / 11 * (.55 + .28 * Math.min(4, Math.abs(a)));
      if (f.by !== t) { if (f.by < 0) { f.by = t; if (f.owner >= 0) m.say(1 - t, 'losing' + f.id); } else { f.prog -= v * 1.4; if (f.prog <= 0) { f.prog = 0; f.by = f.owner === t ? -1 : t; } } continue; }
      f.prog += v; if (f.prog < 1) continue; f.prog = 0; if (f.owner >= 0) { m.say(f.owner, 'lost' + f.id); f.owner = -1; m.ev('flag', f); for (const s of m.side[t]) if (s.alive && at(s, f)) m.award(s, 100, 'Flag neutralized'); continue; }
      f.owner = t; f.by = -1; m.say(t, 'got' + f.id); m.ev('flag', f); for (const s of m.side[t]) if (s.alive && at(s, f)) { s.st.caps++; m.award(s, 200, 'Flag captured'); }
    }
    m.tick -= dt; if (m.tick <= 0) { m.tick += 5; const c = [0, 0]; for (const f of m.flags) if (f.owner >= 0) c[f.owner]++; for (const t of [0, 1]) if (c[t]) m.addScore(t, c[t]); }
  },
  fell(m, v, a) { m.addScore(1 - v.team, 1); },
  want(m, q, f, x, z) { const T = q.team, d = dist2(x, z, f.x, f.z), on = m.squads.reduce((n, p) => n + (p !== q && p.team === T && p.to === f ? 1 : 0), 0), N = m.squads.length / 2, mine = f.owner === T, hot = f.n[1 - T] > 0 || f.by === 1 - T; const cap = Math.max(1, Math.round(N * (mine ? hot ? .3 : .1 : m.drives?.[T].f === f ? .62 : .3))); let v = mine ? hot ? 1.25 : .5 : 1.5; if (f.by === T) v += .3; if (q.flank && !q.men.some(s => s.human)) { const L = mine ? .25 : 1.7 / (1 + f.n[1 - T] * .35) / (1 + on * .8) * (f === m.drives?.[T].f ? .5 : 1); return L * (q.to === f ? 1.5 : 1) * m.rng.range(.9, 1.1); } if (m.drives?.[T].f === f) v *= 1.9; v /= 1 + d / 60; if (on >= cap) v /= 1 + (on - cap + 1) * (mine && !hot ? 1.5 : .55); if (q.to === f) v *= 1.3; return v * m.rng.range(.85, 1.15); },
};
// the same war in a city that is no longer empty. The dead take no flags and pay no tickets, but whoever they get costs their army one
export const DEAD = ['possum']; // the maps it can be played on
export const outbreak = {
  ...conquest, id: 'outbreak', name: 'Outbreak', short: 'OUTBREAK', brief: 'Conquest among the dead. Something waits in the square. Listen for keys, and do not trust every voice.',
  init(m) { conquest.init.call(this, m); doorset(m); m.horde = m.o.guest ? { step() {}, hear() {} } : new Horde(m); }, step(m, dt) { conquest.step.call(this, m, dt); m.horde?.step(dt); },
};
