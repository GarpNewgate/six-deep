// Decides who opens their mouth, and when. Your squad talks on the radio; the enemy only gets a word in over your body.
import { audio, filter } from './audio.js'; import { dist2 } from './sim/util.js';
const COOL = { contact: 7, kill: 9, multi: 6, down: 5, mandown: 11, hurt: 14, reload: 17, nade: 12, idle: 24, order: 1, blind: 10, youdied: 3, goodkill: 12 }, PRI = { youdied: 6, last: 9, plant: 7, defuse: 8, bomb: 5, win: 9, loss: 9, start: 4, multi: 5, down: 4, contact: 5, thanks: 5, streak: 6, order: 6, mandown: 4, goodkill: 4, spotted: 7, near: 6, kill: 3, hurt: 3, blind: 3, nade: 2, reload: 1, idle: 0 };
export class Comms {
  constructor(m, onLine, opt) { this.m = m; this.onLine = onLine; this.opt = opt; this.busy = 0; this.cool = {}; this.who = new Map(); this.pend = null; this.quiet = 0; this.t = 0; this.annT = 0; this.annQ = []; this.used = new Map(); this.lastSaid = 0; }
  voice(s) { return s.def.look.head; }
  // everybody at once, on both sides, for a while
  open(dur, gap, wait = 0) { this.mic = { t: this.t + wait, end: this.t + wait + dur, gap, k: Math.random() * 2 | 0 }; if (dur > 4) this.pend = null; }
  shout() {
    const M = this.mic, t = M.k++ % 2, L = this.m.soldiers.filter(s => s.team === t && !s.human && s !== M["w" + t]), s = L[Math.random() * L.length | 0]; if (Math.random() < .3) audio.play('keys' + (1 + Math.random() * 3 | 0), .75, { pan: Math.random() * 1.6 - .8 }); if (!s) return; M["w" + t] = s;
    const l = audio.line(this.voice(s), Math.random() < .8 ? 'trash' : 'rage'); if (!l) return; const rate = .93 + Math.random() * .16; audio.speak(l, .8, { rate, pan: t === (this.m.human?.team ?? 0) ? -.45 : .45 }); this.onShout?.(s, filter(l.text), l.dur / rate); s.talkT = this.t + l.dur;
  }
  // the one you just killed, still on the line
  rage(v) { if (!this.opt.comms) return; const l = audio.line(this.voice(v), 'rage'); if (!l) return; audio.speak(l, .95, { rate: .96 + Math.random() * .1 }); if (Math.random() < .4) audio.play('keys' + (1 + Math.random() * 3 | 0), .6, { delay: l.dur * .6 }); this.busy = this.t + l.dur; this.pend = null; this.onLine(v, filter(l.text), l.dur, true); }
  want(s, key, delay = 0, chance = 1) { if (this.mic || !this.opt.comms || !s || s.human || Math.random() > chance) return; if (this.m.big && s.sq !== this.m.human?.sq && (!this.m.human || dist2(s.x, s.z, this.m.human.x, this.m.human.z) > 12)) return; const p = PRI[key] ?? 3; if (this.t < (this.cool[key] || 0)) return; if (this.pend && this.pend.p > p) return; if (this.busy > this.t && p < 7) { if (p < 4 || this.busy - this.t > 1.2) return; } this.pend = { s, key, p, at: this.t + delay, die: this.t + delay + 1.6 }; }
  say(s, key) { const l = audio.line(this.voice(s), key); if (!l) return; const seed = s.name.charCodeAt(0) + s.name.length * 7 + s.id, rate = .95 + (seed % 9) * .0125; if (this.cur) try { this.cur.stop(); } catch { } audio.speak(l, 1, { rate }).then(n => this.cur = n); this.busy = this.t + l.dur / rate + .12; this.lastSaid = this.t; this.cool[key] = this.t + (COOL[key] ?? 4) * this.opt.commsRate; this.onLine(s, filter(l.text), l.dur / rate, false); s.talkT = this.busy; }
  taunt(k) { if (!this.opt.comms || !k || k.human) return; const l = audio.line(this.voice(k), 'taunt'); if (!l) return; if (this.cur) try { this.cur.stop(); } catch { } audio.speak(l, .9).then(n => this.cur = n); this.busy = this.t + l.dur + .3; this.pend = null; this.onLine(k, filter(l.text), l.dur, true); }
  announce(key, now, who = 'announcer') { const l = audio.line(who, key); if (!l) return false; if (now) this.annQ.length = 0; if (this.annQ.length < 3) this.annQ.push(l); return true; }
  team() { const h = this.m.human; return this.m.soldiers.filter(s => s.team === (h?.team ?? 0) && !s.human && (!this.m.big || !h || s.sq === h.sq)); } // in a big battle the radio is your own squad
  pick(f = s => s.alive) { const l = this.team().filter(f); return l[Math.floor(Math.random() * l.length)]; }
  near(s, f = q => q.alive) { return this.team().filter(q => q !== s && f(q)).sort((a, b) => dist2(a.x, a.z, s.x, s.z) - dist2(b.x, b.z, s.x, s.z))[0]; }
  event(e) {
    const m = this.m, h = m.human, my = h?.team ?? 0, boo = m.mode.id === 'boogey';
    switch (e.type) {
      case 'chat': if (e.a.team === my && !e.a.human) this.want(e.a, e.b, .1); break;
      case 'kill': { const v = e.a, k = e.b; if (boo) break; if (v === h) { if (k && k !== h && k.team !== my && Math.random() < .42) setTimeout(() => this.taunt(k), 450); else this.want(this.pick(), 'youdied', 1.1, .8); break; } if (k === h && h) { if (e.d.head || h.multi > 1) this.want(this.near(h), 'goodkill', .5, h.multi > 1 ? .8 : .35); break; } if (k?.team === my) this.want(k, k.multi > 1 ? 'multi' : 'kill', .35, k.multi > 1 ? .8 : .34); else if (v.team === my) { if (Math.random() < .5) this.want(v, 'down', .15, .75); else this.want(this.near(v), 'mandown', .5, .6); } break; }
      case 'lastalive': if (e.a === h) this.want(this.pick(s => !s.alive), 'last', 1.6); break;
      case 'reload': if (e.a.team === my) this.want(e.a, 'reload', .1, m.human && dist2(e.a.x, e.a.z, h.x, h.z) < 14 ? .22 : .05); break;
      case 'windup': if (e.a.team === my && ['frag', 'sticky'].includes(e.b)) this.want(e.a, 'nade', .1, .4); break;
      case 'called': if (e.a.team === my) this.want(e.a, 'streak', .2, .7); break;
      case 'revive': if (e.a.team === my) this.want(e.a, 'thanks', .5, .9); break;
      case 'bomb': if (e.a === 'pick' && e.b?.team === my) this.want(e.b, 'bomb', .3, .8); break;
      case 'hit': if (e.b?.team === my && !e.b.human && e.d?.d && e.b.hp > 0 && e.b.hp < 45) this.want(e.b, 'hurt', .1, .3); break;
      case 'boom': if (e.a === 'flash') for (const s of this.team()) if (s.alive && s.flashT > 1.2) { this.want(s, 'blind', .1, .5); break; } break;
      case 'newround': this.want(this.pick(), 'start', 1.2, .6); break;
    }
  }
  step(dt) {
    this.t += dt; if (this.hot && this.t >= this.hot.at) { this.rage(this.hot.v); this.hot = null; } const m = this.m, my = m.human?.team ?? 0, M = this.mic; if (M && this.t >= M.t) { if (this.t >= M.end || !this.opt.comms) this.mic = null; else { M.t = this.t + M.gap * (.5 + Math.random()); this.shout(); } } if (this.pend && this.t >= this.pend.at) { const p = this.pend; this.pend = null; if (this.t <= p.die && !(p.s.alive === false && ['kill', 'reload', 'hurt'].includes(p.key))) this.say(p.s, p.key); }
    if (this.annQ.length && this.t > this.annT) { const l = this.annQ.shift(); audio.speak(l, .85); this.annT = this.t + l.dur + .15; }
    this.scan = (this.scan || 0) - dt; if (this.scan <= 0 && !m.frozen && m.mode.id !== 'boogey') { this.scan = .4; for (const s of this.team()) if (s.alive) { if (s.bot) for (const c of s.bot.con.values()) if (c.vis && m.time - c.firstT < .5 && !c.said) { c.said = true; this.want(s, 'contact', .05, .5); break; } if (s.planting && !s.reviving && !s.pl0) this.want(s, m.bomb?.state === 'armed' ? 'defuse' : 'plant', .1, .9); s.pl0 = s.planting; } if (this.t - this.lastSaid > 13) this.want(this.pick(), 'idle', .2, .1); }
  }
}
