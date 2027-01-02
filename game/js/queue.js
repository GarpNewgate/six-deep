// The minute before a match: the people who are in the lobby with you, what they have to say to each other, and the vote on what gets played. Whoever does not leave is still there for the next one.
import { audio, filter } from './audio.js'; import { MODES } from './sim/modes.js'; import { MAPS, MAP_INFO } from './maps/index.js'; import { DIFFICULTY } from './sim/data.js'; import { clamp, Rng } from './sim/util.js'; import { sharpen, metaLoadout } from './sim/tiers.js'; import { prepare, gather, even, squadOf, soldier, churn, person, settle, tie } from './people.js'; import { roll9, HEAT } from './sim/seats.js'; import { known } from './sim/habits.js';
const rnd = l => l[Math.random() * l.length | 0], any = Math.random, ids = Object.keys(MAPS); export const TIME = { vote: 20, show: 2.4 };
// how often somebody picks up the microphone, and what the two halves of a room have to say about a third
const TALK = { chill: .6, warm: 1, quiet: .12, sweaty: .8, salty: .9, rotten: 1.3 }, HABITS = { camper: 'camp', sniper: 'snipe', rusher: 'rush', anchor: 'camp', marksman: 'snipe', flanker: 'rush' };
// three maps nobody just played, each with a mode you ticked
export function slate(S, last) { const M = S.modes.length ? S.modes : ['sd'], pool = ids.filter(m => m !== last && (m !== 'dollhouse' || any() < .6)), out = [], night = () => S.set.night === 'always' || S.set.night === 'some' && any() < .3; while (out.length < 3 && pool.length) { const map = pool.splice(any() * pool.length | 0, 1)[0], left = M.filter(m => !out.some(o => o.mode === m)); out.push({ map, mode: rnd(left.length ? left : M), night: night(), v: [] }); } return out; }
export class Queue {
  constructor(app) { this.app = app; this.P = []; this.last = null; this.roll = null; }
  get F() { return this.app.save.folk; }
  get solo() { return this.app.set.team === 'solo'; }
  // how good the people are that the search looks for
  get around() { const s = this.app.save, d = s.set.difficulty; return d === 'match' ? s.stats.rating : d === 'mixed' ? s.stats.rating + (any() - .45) * 180 : 1000 + (DIFFICULTY[d].skill - .4) / .42 * 1000; }
  // everybody who should be in the lobby: new faces for the ones who had enough
  fill() {
    const n = this.solo ? 11 : 6, F = this.F; this.came = []; this.went = []; if (this.P.length) { const L = new Set((this.roll || []).filter(q => q.won < 0).map(q => q.pid)), c = churn(F, this.P.map(p => p.pid), this.around, i => L.has(i)); this.went = c.left.filter(p => !F.mem[p.pid]?.out); const was = new Map(this.P.map(p => [p.pid, p.stayed])); this.P = c.stay.map(p => ({ ...person(F, p.pid), stayed: was.get(p.pid) })); this.came = c.come; } const miss = n - this.P.length; if (miss < 0) this.P.length = n; else if (miss > this.came.length) this.came.push(...gather(F, this.around, miss - this.came.length, [...this.P, ...this.came].map(p => p.pid))); else this.came.length = miss; this.P.push(...this.came); return this.P;
  }
  // the lobby is open: everybody reads, votes and talks at their own pace
  open() { this.fill(); this.pairs = slate(this.app.save, this.app.save.last); this.mine = -1; this.t = TIME.vote; this.won = null; this.feed = []; this.hot = null; this.said = new Set(); this.talkT = 1.2 + any(); this.P.forEach(p => { p.at = TIME.vote - 2 - any() * 13; p.voted = false; }); for (const p of this.went) this.feed.push({ t: `${p.name} left` }); if (this.went.length) for (const p of this.came) this.feed.push({ t: `${p.name} joined` }); this.trim(); audio.cast([...new Set(this.P.map(p => p.look.head))]); }
  trim() { while (this.feed.length > 7) this.feed.shift(); }
  vote(i, who) { for (const q of this.pairs) q.v = q.v.filter(n => n !== who); this.pairs[i].v.push(who); }
  choose(i) { if (this.won || !this.pairs[i]) return false; this.mine = i; this.vote(i, 0); return true; }
  // everybody has voted, or time is up. A draw is settled by a coin
  close() { const m = Math.max(...this.pairs.map(q => q.v.length)); this.won = rnd(this.pairs.filter(q => q.v.length === m)); this.t = TIME.show; }
  // true when something on the screen changed, 'go' when the match starts
  step(dt) {
    const s0 = Math.ceil(this.t); this.t -= dt; let ch = Math.ceil(this.t) !== s0; if (this.won) return this.t <= 0 ? 'go' : ch; for (const p of this.P) if (!p.voted && this.t < p.at) { p.voted = true; ch = true; const w = this.pairs.map(q => 1 + q.v.length * .22 + any() * 2); this.vote(w.indexOf(Math.max(...w)), p.pid); } if (ch && this.t < 5 && this.t > 0) audio.play('tick', .25); if (this.t <= 0 || this.mine >= 0 && this.P.every(p => p.voted) && this.t > 3) { if (this.t <= 0) this.close(); else this.t = 3; ch = true; }
    if (this.hot && (this.hot.t -= dt) < 0) { this.hot = null; ch = true; } if (this.app.set.comms && !this.hot && (this.talkT -= dt) < 0) ch = this.talk() || ch; return ch;
  }
  // who says something next, and about what. Nobody says the same kind of thing twice in one lobby
  topic() {
    const o = [], F = this.F, add = (w, p, key, to) => { if (!this.said.has(key + p.pid) && !this.said.has(key)) o.push({ w: w * TALK[p.mood], p, key, to }); }; for (const p of this.P) { const mean = HEAT[p.mood][0] > .3; add(1, p, 'lob_hi'); if (mean) add(p.mood === 'rotten' ? 3 : .8, p, 'lob_mean'); add(.9, p, 'lob_vote'); const t = tie(F, p.pid), e = F.mem[p.pid]; if (t === 'seen') add(3, p, 'know_' + e.y, 'you'); else if (t && t !== 'again') add(4, p, 'know_' + t, 'you'); const q = rnd(this.P), h = HABITS[q.temper]; if (q !== p && h && q.met && p.met) add(.7, p, 'know_' + h, q); if (this.last && p.stayed) add(2.4, p, p.stayed > 0 ? 'lob_won' : 'lob_lost'); }
    let r = any() * o.reduce((a, q) => a + q.w, 0); for (const q of o) if ((r -= q.w) < 0) return q; return null;
  }
  talk() {
    const q = this.topic(); this.talkT = .8 + any() * 2.4; if (!q) return false; const v = q.p.look.head, l = audio.line(v, q.key); if (!l) return false; this.said.add(q.key + q.p.pid); if (q.key.startsWith('know')) this.said.add(q.key); const who = q.to === 'you' ? this.app.leadName() : q.to?.name, n = q.to && any() < .8 ? audio.name(v, q.to === 'you' ? { name: who, say: this.app.leadSay?.() } : { name: who }) : null, rate = .94 + (q.p.pid % 9) * .015, d0 = n ? n.dur / rate * .92 : 0; if (n) { audio.speak(n, .8, { rate }); setTimeout(() => { if (this.app.q9 === this) audio.speak(l, .8, { rate }); }, d0 * 1000); } else audio.speak(l, .8, { rate }); this.hot = { pid: q.p.pid, t: d0 + l.dur / rate }; this.talkT += this.hot.t; this.feed.push({ n: q.p.name, t: (q.to ? who + '! ' : '') + filter(l.text) }); this.trim(); return true;
  }
  // the match that was voted for, with sides as even as they get
  config(w = this.won) {
    const a = this.app, s = a.save, F = this.F, set = s.set, me = a.mine(), fix = !['match', 'mixed'].includes(set.difficulty), b = fix ? DIFFICULTY[set.difficulty].skill : a.baseSkill(), name = new Set(s.squad.members.map(m => m.name)); let A = [], B = this.P; if (this.solo) { [A, B] = even(this.P, s.stats.rating); const L = squadOf(F, A), i = Math.max(0, me.members.findIndex(m => m.id === s.squad.lead)); me.members = [me.members[i], ...L.members]; me.name = L.name; me.emblem = L.emblem; } const foe = squadOf(F, B); foe.members = foe.members.map(q => prepare(F, q)); if (fix && DIFFICULTY[set.difficulty].top) { const r = new Rng(any() * 1e9 | 0); sharpen(foe, r); if (this.solo) me.members.forEach((q, i) => { if (i) q.loadout = metaLoadout(r, q.temper, q.loadout); }); } for (const q of [me, foe]) for (const m of q.members) if (m.pid !== undefined && name.has(m.name)) m.name = m.name.slice(0, 12) + '_' + (m.pid % 9 + 1);
    const avg = L => Math.round(L.reduce((v, p) => v + p.rating, 0) / Math.max(1, L.length)), er = avg(B); foe.note = `Rating ${er}`; me.note = `Rating ${this.solo ? avg([...A, { rating: s.stats.rating }]) : s.stats.rating}`; const bench = gather(F, this.around, 6, this.P.map(p => p.pid)).map(p => soldier(F, p)), up = a.levels() * .06;
    return { mode: w.mode, map: w.map, night: w.night, ...(set.style === 'cqc' ? { fight: 'cqc' } : {}), squads: [me, foe], pub: fix ? 'flat' : true, bench, skill: [clamp(b + (this.solo ? 0 : up), .05, .97), clamp(b, .05, .97)], ranked: !fix, er, seed: any() * 1e9 | 0, ...(this.solo ? { human: 0 } : {}) };
  }
  // it is over. They all go home with an opinion
  after(m, rows) { const h = m.human, R = this.roll = roll9(m, h), w = Math.sign(m.score[h.team] - m.score[1 - h.team]), i = rows.findIndex(r => r.me), top = i === 0, low = i === rows.length - 1 && rows.length > 2; settle(this.F, R, { won: w, top, low, seen: known(h, { top, low }) }); const on = new Map(m.soldiers.filter(s => s.def.pid !== undefined && !s.gone).map(s => [s.def.pid, s.team === h.team ? w : -w])); this.last = { won: w }; this.P = [...on.keys()].map(i => { const p = person(this.F, i); p.stayed = on.get(i); return p; }); }
}
