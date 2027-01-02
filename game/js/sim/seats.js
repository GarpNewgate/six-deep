// Who sits where, when the people in a match are strangers: somebody has had enough and leaves, somebody is thrown out, and after a while a new one takes the seat. Once in a blue moon one of them has help from a program, and people notice.
import { Bot } from './bots.js'; import { clamp } from './util.js';
// heat: how worked up somebody is, 0 to 1. What they arrive with, and how much of what happens gets to them (people.js, MOODS)
export const HEAT = { chill: [.02, 0], warm: [.1, .5], quiet: [.12, .35], sweaty: [.34, 1], salty: [.5, 1.25], rotten: [.95, 0] };
export const LEAVE = { quit: 'quit', ban: 'ban', mic: 'mic' };
const LIVE = { most: 3, after: 45 };
export function seat9(m) { m.pub = { bench: (m.o.bench || []).slice(), left: [], n: 0, rep: new Map(), dt: 0, used: new Set() }; for (const s of m.soldiers) if (s.def.pid !== undefined) arrive(m, s); }
function arrive(m, s) { const q = HEAT[s.def.mood] || HEAT.quiet; s.heat = q[0] && Math.min(1, q[0] + (m.o.comp ? .12 : m.o.cast ? .05 : 0) * (q[1] ? 1 : 0)); s.lostN = 0; s.cheat = false; if (s.def.cheat && m.mode.id !== 'boogey' && m.rng.chance(.7)) { s.cheat = true; s.chT = m.time + m.rng.range(5, 60); } }
// somebody gets to them, or things look up
export function warm(s, d) { const q = HEAT[s.def.mood]; if (!q || !q[1]) return; s.heat = clamp(s.heat + d * q[1], q[0] * .5, 1); }
// out of the match, whatever the reason. The seat stays empty until somebody new is found
export function leave(m, s, why) {
  if (s.gone || s.human || s.net) return false; s.gone = m.time; s.why = why; s.fillT = 0; if (s.alive) m.kill(s, null, 'left', {}); s.respawnAt = 0; for (let i = m.tags.length - 1; i >= 0; i--) if (m.tags[i].owner === s) m.tags.splice(i, 1); m.pub.n++; m.pub.left.push({ def: s.def, why, st: s.st, team: s.team, t: m.time }); m.ev('left', s, why, s.def.name); return true;
}
export function join(m, s, def) {
  s.gone = null; s.def = { ...def, id: s.def.id }; s.name = def.name; s.st = Object.fromEntries(Object.keys(s.st).map(k => [k, typeof s.st[k] === 'number' ? 0 : s.st[k]])); s.life = 0; s.setLoadout?.(def.loadout); s.bot = new Bot(m, s, clamp(def.sk ?? .5, .02, 1)); arrive(m, s); m.ev('joined', s, def.name);
  if (!m.mode.rounds || m.time < m.preT) { s.respawnAt = m.time + .4; if (m.mode.rounds) m.respawn(s); }
}
// how many people on the other side would say that something is off with this one
const fishy = (m, s) => s.st.kills >= 4 && s.st.kills > (s.st.deaths + 1) * 2.2;
export function seats(m, dt) {
  const P = m.pub; if (!P || m.over) return; P.dt += dt; if (P.dt < .5) return; dt = P.dt; P.dt = 0; const now = m.time, R = m.rng, S = m.score, live = now > m.preT + LIVE.after; if (now < m.preT && !m.mode.rounds) return;
  for (const s of m.soldiers) { if (s.def.pid === undefined) continue;
    if (s.gone) { /* the longer it takes, the sooner it happens */ s.fillT += dt; if (R.next() < dt * .0035 * s.fillT) { const d = P.bench.shift(); if (d) join(m, s, d); } continue; }
    const lose = S[1 - s.team] - S[s.team], L = m.limit || 1, far = clamp(lose / L * 2.2, -.4, 1); warm(s, dt * (far * .006 - .0015)); if (s.lostN !== s.st.deaths) { const n = s.st.deaths - s.lostN; s.lostN = s.st.deaths; warm(s, .035 * n * (s.st.kills + 1 < s.st.deaths ? 1.6 : 1)); } if (s.killN !== s.st.kills) { s.killN = s.st.kills; warm(s, -.03); }
    if (s.cheat && now > s.chT) { s.cheatOn = true; if (fishy(m, s)) { /* reports come in one by one, and somebody looks at them */ let r = P.rep.get(s) || 0; if (r < 11 && R.next() < dt * .09) { P.rep.set(s, ++r); const by = m.soldiers.filter(o => o !== s && o.alive !== undefined && !o.gone && o.def.pid !== undefined && (o.team !== s.team || R.chance(.3))); m.ev('report', s, r, by.length ? R.pick(by) : null); } if (r > 1 && R.next() < dt * .0022 * r) { leave(m, s, 'ban'); continue; } } }
    if (!live || P.n >= LIVE.most || m.mode.norespawn && m.mode.id === 'boogey') continue; const comp = m.o.comp ? 3 : 1;
    /* had enough: mostly people with a short fuse on the losing side */
    if (s.heat > .7 && lose > 0 && !s.def.stay && R.next() < dt * .0011 * (s.heat - .6) * 2.5 * (1 + far) * (s.st.deaths > s.st.kills * 1.5 ? 1.6 : .7)) { leave(m, s, 'quit'); continue; }
    /* and the thing nobody forgets */
    if (s.heat > .8 && lose > 0 && R.next() < dt * .0000075 * comp * (1 + far * 2) * (s.def.mood === 'rotten' ? 2 : 1)) { m.ev('outburst', s); s.banAt = now + 4.5; } if (s.banAt && now > s.banAt) { s.banAt = 0; leave(m, s, 'mic'); }
  }
}
// what the program does for its owner: it knows where everybody is, and the sights are on them the moment they show
export function help9(b) { const s = b.s, m = b.m; if (m.time < (b.chN || 0)) return; b.chN = m.time + .35; const k = b.k; if (!k.ch) Object.assign(k, { ch: true, react: k.react * .35, noise: k.noise * .15, lag: k.lag * .2, recoil: 1, head: .6, sense: 1 }); const it = m.intel[s.team]; let n = null, d = 45; for (const o of m.soldiers) if (o.alive && o.team !== s.team) { const e = Math.hypot(o.x - s.x, o.z - s.z); if (e < d) { d = e; n = o; } } if (n) it.report(n, n.x, n.y, n.z, n.vx, n.vz, 1); }

// who got whom, between you and everybody else. They remember
export function duel(m, v, a) { const D = m.pub.duel ||= new Map(), e = p => { if (!D.has(p)) D.set(p, { on: 0, by: 0 }); return D.get(p); }; if (!a || a === v) return; if (v.human && a.def.pid !== undefined) e(a.def.pid).on++; else if (a.human && v.def.pid !== undefined) e(v.def.pid).by++; }
// everybody who was in this match, for the memory: the ones who stayed and the ones who left
export function roll9(m, you) { const P = m.pub, my = you.team, w = Math.sign(m.score[my] - m.score[1 - my]), avg = t => { const L = m.soldiers.filter(s => s.team === t && s.def.rating); return L.length ? L.reduce((a, s) => a + s.def.rating, 0) / L.length : 1100; }, A = [avg(0), avg(1)], one = (def, st, team, why) => ({ pid: def.pid, side: team === my ? 0 : 1, k: st.kills, d: st.deaths, onYou: P.duel?.get(def.pid)?.on || 0, byYou: P.duel?.get(def.pid)?.by || 0, won: why === 'quit' ? -1 : team === my ? w : -w, vs: A[1 - team], ...(why && why !== 'quit' ? { out: true } : {}) }); return [...m.soldiers.filter(s => s.def.pid !== undefined && !s.gone).map(s => one(s.def, s.st, s.team)), ...P.left.map(q => one(q.def, q.st, q.team, q.why))]; }
