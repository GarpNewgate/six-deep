// What people who do not know you say to you, and about everybody else, while the match goes on. Who says it depends on how worked up they are right now, and that changes with the score and with how their own night is going.
import { audio, filter } from './audio.js'; import { warm } from './sim/seats.js'; import { gunTier, castTier } from './sim/tiers.js'; import { isVillain } from './sim/villains.js';
const any = Math.random, rnd = L => L[any() * L.length | 0], sore = s => s.heat ?? .1;
// strangers on your side who could open their mouth
const crew = C => C.team().filter(s => s.def.pid !== undefined && !s.gone);
// somebody takes a look at the board. f: how often. Praise, blame, sympathy or eating their own words
export function judge(C, f = .5) {
  const m = C.m, h = m.human, L = crew(C); if (!h || !m.pub || m.over || !L.length || any() > f) return; const my = h.team, B = m.side[my].filter(s => !s.extra && !s.gone).sort((a, b) => b.st.score - a.st.score), S = m.score, lose = S[1 - my] > S[my], A = C.sore9 ||= new Map();
  const say = (s, key, to) => { if (!s || C.pend || C.mic) return; C.want(s, key, .3 + any() * .8, 1, to); }, top = s => B.indexOf(s) === 0 && s.st.kills >= 5 && s.st.kills > s.st.deaths, low = s => B.indexOf(s) === B.length - 1 && s.st.deaths >= s.st.kills + 3 && s.st.deaths >= 4;
  /* it is mostly about you, now and then about somebody else */
  const to = any() < .7 ? h : rnd(B.filter(s => s !== h)) || h, O = L.filter(s => s !== to), hot = O.filter(s => sore(s) > .55), cool = O.filter(s => sore(s) <= .4); if (!O.length) return;
  if (A.has(to) && B.indexOf(to) < 3 && to.st.kills > to.st.deaths && !A.get(to).gone) { const s = A.get(to); A.delete(to); warm(s, -.4); return say(s, 'humbled', to); }
  if (top(to)) return say(rnd(any() < .8 && cool.length ? cool : O.filter(s => s.def.mood !== 'rotten')), 'hype', to);
  if (low(to)) { if (hot.length && lose && any() < .6) { const s = rnd(hot); A.set(to, s); say(s, 'flame', to); if (cool.length && any() < .45) C.after9 = { at: C.t + 4.5, s: rnd(cool), key: 'calm' }; return; } if (cool.length) return say(rnd(cool), 'pity', to); }
}
export function seat(C, e) {
  const m = C.m, my = m.human?.team ?? 0, s = e.a, own = s.team === my, mate = (f = 1) => any() < f ? rnd(C.team().filter(q => q !== s && q.alive && !q.gone)) : null;
  if (e.type === 'left') C.want(mate(.9), e.b === 'quit' ? own ? 'quit_mate' : 'quit_foe' : e.b === 'mic' ? 'woah' : 'banned', e.b === 'mic' ? 1.5 : .8);
  if (e.type === 'joined' && own) C.want(mate(.7), 'newguy', 1);
  if (e.type === 'report' && e.c && e.c.team === my && !e.c.human && s.team !== my) C.want(e.c, e.b < 3 ? 'cheat' : 'report', .4, e.b < 3 ? .9 : .5);
  /* the one nobody forgets. Only your own side hears it, and nobody has an answer */
  if (e.type === 'outburst' && own && C.opt.comms && C.hears(s)) { const l = audio.line(C.voice(s), 'rant'); if (!l) return; C.talk = []; C.pend = null; if (C.cur) try { C.cur.stop(); } catch { } C.sayN = (C.sayN || 0) + 1; C.voc(s, l, 1); audio.play('keys1', .7, { delay: l.dur * .7 }); C.busy = C.t + l.dur + 1.2; C.onLine(s, filter(l.text), l.dur, false); C.after9 = { at: C.t + l.dur + 1.4, s: mate(), key: 'woah' }; }
}
// killed by what everybody says is too good. Somebody who knows how it is says nothing most of the time
export function envy(k, c) { if (!k) return null; const id = k.hero || isVillain(k) && k.kind; if (id) return castTier(id) === 'S' && any() < .3 ? 'hero_s' : null; return c === 'gun' && k.gun === k.guns?.[0] && gunTier(k.g?.id) === 'S' && any() < .14 ? 'gun_s' : null; }
// what somebody on your side brought along. Once a match each, a little after it began or after they changed it
function picks(C) {
  const m = C.m, h = m.human; if (!h || m.mode.coop || m.horde || m.mode.noguns || m.frozen || m.mode.id === 'boogey') return; C.pickT ??= C.t + 5 + any() * 6; if (C.t < C.pickT) return; C.pickT = C.t + 7; const S = C.had9 ||= new Set(), L = C.team(), one = s => { const id = s.hero || s.lo?.primary; if (!id || s.extra || s.gone || S.has(s.id + id)) return false; S.add(s.id + id); if ((s.hero ? castTier(id) : gunTier(id)) !== 'F' || any() > (s === h ? .6 : .2)) return false; C.want(rnd(L.filter(q => q !== s && q.alive && !q.gone)), s.hero ? 'hero_f' : 'gun_f', .3, 1, s); return true; }; if (!one(h)) L.some(one);
}
// ten seconds or so apart at the earliest, and only where there is a board to look at
export function listen(C) { const m = C.m; picks(C); if (!m.pub) return; if (C.after9 && C.t > C.after9.at) { const a = C.after9; C.after9 = null; C.want(a.s, a.key, 0); } if (m.mode.rounds || m.frozen) return; C.judT ??= C.t + 45; if (C.t > C.judT) { C.judT = C.t + 22 + any() * 25; judge(C, .6); } }
