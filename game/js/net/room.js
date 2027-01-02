// A room: who is in it, what they are about to play, and the two ends of a match. The host's copy is the real one, everyone else is shown it.
import { sharpen } from '../sim/tiers.js'; import { Rng } from '../sim/util.js'; import { Link, newCode, relay } from './link.js'; import { HostNet } from './host.js'; import { GuestNet } from './guest.js'; import * as gate from './gate.js'; import { isPub, pubMode } from './match.js'; import { MAPS } from '../maps/index.js'; import { VERSION } from '../news.js'; import { MODES } from '../sim/modes.js'; import { DIFFICULTY, CALLSIGNS, arm } from '../sim/data.js'; import { SQUAD } from '../sim/ground.js';
export class Room {
  constructor(app, as, code = newCode(), party = false) {
    this.party = party; this.hunt = null;
    this.app = app; this.as = as; this.host = as === 'host'; this.max = 12; this.code = code; this.phase = 'lobby'; this.P = []; this.me = 0; this.net = null; this.c = null; this.o = gate.options({ ...app.save.custom, mode: app.save.online?.mode || app.save.custom.mode, difficulty: app.save.custom.difficulty }); this.up = false; this.left = new Map(); this.status = 'Connecting'; gate.lock(relay()); if (this.pub = isPub(code)) { if (this.host) { this.o = gate.options({ mode: pubMode(code), length: 'normal', difficulty: 'mixed', night: pubMode(code) === 'boogey' }); this.turn(); } this.timer(20); this.heard = performance.now(); this.beat = setInterval(() => this.pulse(), 1000); }
    if (this.host) this.P.push(this.card(0, gate.squad(this.mine()), 0)); this.link = new Link(as, code, { hi: o => this.hi(o), msg: (f, o) => this.msg(f, o), join: () => { }, left: i => this.gone(i), host: on => this.hostOn(on), down: () => { this.up = false; this.status = 'Reconnecting'; this.draw(); }, bye: w => this.app.roomEnd(this, w) });
  }
  // ---- public rooms: nobody is in charge, the clock starts the match ----
  timer(s) { this.at = performance.now() + s * 1000; }
  get t() { return Math.max(0, Math.ceil((this.at - performance.now()) / 1000 - .001)); }
  // ---- a party: everybody plays for the same squad, and the leader looks for matches. The other side is always bots ----
  async seek(boo) {
    if (!this.host || !this.party || this.hunt || this.phase !== 'lobby') return false; { const n = this.P.filter(p => p.here).length, most = boo ? 12 : 6; if (n > most) { this.app.ui.toast(`${boo ? 'Boogeyman is for twelve' : 'These modes are for six'} of you at most. Ground War takes everybody`); return false; } } const A = this.app, S = A.save, H = this.hunt = { n: 0, boo: !!boo, L: boo ? ['boogey'] : S.modes.slice(), found: '' }, on = () => this.hunt === H && !this.dead, nap = t => new Promise(r => setTimeout(r, t)); this.share(); const n = 3 + (Math.random() * 2 | 0);
    for (let i = 1; i <= n; i++) { await nap(480 + Math.random() * 380); if (!on()) return; H.n = i; this.share(); }
    if (boo) { const L = Object.keys(MAPS).filter(m => m !== 'dollhouse' && m !== S.last), c = S.boo; H.found = 'One knife, eleven hiding'; Object.assign(this.o, { mode: 'boogey', map: MAPS[c.map] && c.map !== 'random' ? c.map : L[Math.random() * L.length | 0], night: c.night, difficulty: DIFFICULTY[c.difficulty] ? c.difficulty : 'mixed', length: 'normal' }); this.found = null; }
    else { const p = this.found = A.pick(); H.found = p.foe.name; Object.assign(this.o, { mode: p.c.mode, map: p.c.map, night: p.c.night, fight: p.c.fight, difficulty: 'mixed', length: 'normal' }); }
    this.share(); await nap(1900); if (!on()) return; this.hunt = null; this.start();
  }
  // the host lets everybody be the White Blade, or nobody. Whoever is here when it goes on keeps him
  blades(on) { if (!this.host || !this.app.save.blade.got || this.phase !== 'lobby') return false; this.o.blades = on || undefined; if (on && this.app.save.blade.x) this.o.xeno = true; if (!on) { delete this.o.blades; delete this.o.cast; delete this.o.xeno; } this.share(); return true; }
  cast(on) { if (!this.host || !this.o.blades || this.phase !== 'lobby') return false; if (on) this.o.cast = true; else delete this.o.cast; this.share(); return true; }
  unseek() { if (!this.host || !this.hunt) return false; this.hunt = null; this.share(); return true; }
  turn() { const L = Object.keys(MAPS).filter(m => m !== this.o.map && (this.o.mode !== 'boogey' || m !== 'dollhouse')); this.o.map = L[Math.random() * L.length | 0]; }
  get alone() { return !this.P.some(p => p.id && p.here); }
  pulse() {
    if (this.dead) return; const n = this.app.ui.cur?.name; if (this.host) { if (!this.up || this.phase !== 'lobby') return; if (this.alone && n === 'results') this.timer(Math.max(5, this.t)); if (this.t <= 0 && this.app.state === 'menu') { this.start(); return; } this.beats = (this.beats || 0) + 1; if (this.beats % 4 === 0) this.share(); }
    else if (performance.now() - this.heard > 16000 && this.app.state === 'menu') { this.app.roomEnd(this, 'lost'); return; } const e = globalThis.document?.getElementById('pubt'); if (e) e.textContent = this.t;
  }
  // somebody walked in during a match: they take over from a bot on the side with fewer people
  seatAll() { if (!this.pub && !this.party || !this.net?.live || this.net.m.over) return; for (const p of this.P) if (p.id && p.here && !this.c.people.some(q => q.peer === p.id)) this.seat(p); }
  seat(p) {
    const m = this.net.m; if (m.big) return this.enlist(p, m); const C = this.c, n = t => C.people.filter(q => q.team === t).length, boo = m.mode.id === 'boogey', S = m.soldiers.filter(s => s.peer == null && s !== m.killer && (!m.mode.coop || s.seat && !s.off) && (boo || s.team === (this.party || n(0) <= n(1) ? 0 : 1) || n(s.team ^ 1) > 5)).sort((a, b) => b.alive - a.alive || b.id - a.id), s = S[0]; if (!s || m.mode.coop && C.people.length >= 4) return; const i = s.id % 6, t = s.id / 6 | 0;
    s.peer = p.id; p.side = t; C.people.push({ team: t, i, peer: p.id }); let name = p.name, k = 2; while (m.soldiers.some(q => q !== s && q.name === name)) name = p.name + ' ' + k++; const who = arm({ ...p.lead, name, own: p.id }, this.o.blades, this.o.xeno); C.squads[t].members[i] = who; this.net.dress(s, who); this.link.send({ m: 'seat', s: s.id, who }); this.link.send({ m: 'start', c: this.wire }, p.id); this.note(`${name} is joining`); this.share();
  }
  // Ground War: a friend who comes later takes over one of the squad's bots, or is one more soldier in it when there are none
  enlist(p, m) {
    const C = this.c, q = m.soldiers[0].sqo, more = m.o.first < C.squad ? m.soldiers[m.o.first] : null, s = q.men.filter(s => s.peer == null).sort((a, b) => b.alive - a.alive)[0] || (more?.team === 0 ? more : null); if (!s) return; m.mode.enlist(m, s);
    s.peer = p.id; p.side = 0; let name = p.name, k = 2; while (m.soldiers.some(q => q !== s && q.name === name)) name = p.name + ' ' + k++; const who = arm({ ...p.lead, name, own: p.id }, this.o.blades, this.o.xeno); C.people.push({ team: 0, i: s.id, peer: p.id }); C.squads[0].members[s.id] = who; this.net.dress(s, who); this.link.send({ m: 'seat', s: s.id, who }); this.link.send({ m: 'start', c: this.wire }, p.id); this.note(`${name} is joining`); this.share();
  }
  // they are not coming back, so the place is free for the next one
  drop(id) { if (this.c) this.c.people = this.wire.people = this.c.people.filter(p => p.peer !== id); this.net?.leave(id); const s = this.net?.m?.soldiers.find(s => s.peer === id); if (s) s.peer = null; this.net?.loaded.delete(id); this.net?.gone.delete(id); this.P = this.P.filter(p => p.id !== id); this.link.tell({ free: id }); this.share(); }
  mine() { const q = this.app.mine(), id = this.app.save.squad.lead; return { ...q, lead: q.members.findIndex(m => m.id === id), members: q.members.map(({ id, name, say, temper, look, loadout, rank, novip, cqc, hero, guns }) => ({ id, name, ...(say ? { say } : {}), temper, look, loadout, rank, ...(cqc ? { cqc } : {}), ...(hero ? { hero } : {}), ...(guns ? { guns } : {}), ...(novip ? { novip } : {}) })) }; }
  card(id, squad, side) { const l = squad.members[squad.lead]; return { id, squad, name: l.name, squadName: squad.name, rank: l.rank, side, here: true, lead: l }; }
  draw() { this.app.names?.sync(); const u = this.app.ui; if (this.pub && u.cur?.name === 'seeking' && this.up && this.P.length) return this.app.inRoom(this); if (u.cur?.name === 'room') { this.app.lineRoom(); u.draw(); } }
  note(t) { this.app.game?.hud.note(t, '#ffd98a'); if (this.host) this.soon('note', 700, () => this.link.send({ m: 'note', t })); }
  // at most once per gap, never lost: whatever guests do, the host stays under the relay's limit
  soon(key, gap, fn) { const T = this.T ||= new Map(), t = T.get(key), now = performance.now(); if (t?.on) { t.fn = fn; return; } const go = q => { q.at = performance.now(); q.on = null; if (!this.dead) q.fn(); }, q = { fn, at: t?.at ?? -1e9 }; T.set(key, q); const w = q.at + gap - now; if (w <= 0) go(q); else q.on = setTimeout(go, w, q); }
  // small talk from one guest: a dozen at once, then two a second. The rest is ignored
  chatty(id) { const M = this.talk ||= new Map(), now = performance.now(), q = M.get(id) || { n: 12, t: now }; q.n = Math.min(12, q.n + (now - q.t) / 500) - 1; q.t = now; M.set(id, q); if (q.n < 0) { q.n = 0; return true; } return false; }
  lock(on) { this.locked = on; this.link.tell({ open: !on }); this.draw(); }
  player(id) { return this.P.find(p => p.id === id); }
  // ---- both ----
  hi(o) { this.up = true; this.status = ''; if (this.host && this.party && o.max > 12) { this.max = gate.int(o.max, 12, gate.MOST); this.link.tell({ max: this.max }); } if (this.host) { if (this.net?.live) this.net.again(); this.share(); } else { this.me = o.id; this.hello(); if (o.host === false) this.status = 'Waiting for the host'; } this.draw(); }
  hello() { this.link.send({ m: 'hello', v: VERSION, squad: this.mine(), play: !!this.net?.live }); if (this.built && !this.net?.live) this.link.send({ m: 'loaded' }); }
  refresh() { if (this.host) { const p = this.player(0); Object.assign(p, this.card(0, gate.squad(this.mine()), p.side)); this.share(); } else if (this.up) this.hello(); }
  hostOn(on) { if (this.host) return; this.status = on ? '' : 'Waiting for the host'; if (this.net) this.net.away = !on; if (on && this.up) this.hello(); this.draw(); }
  leave() { if (this.host) this.link.tell({ end: 1 }); this.link.close(); this.end(); }
  end() { this.dead = true; clearInterval(this.beat); this.off_?.(); this.off_ = null; this.net = null; clearTimeout(this.tm); for (const t of this.left.values()) clearTimeout(t); }
  // the loading screen waits here until everybody is in, and gets false if the room fell apart
  ready() { if (this.dead) return false; return new Promise(r => { this.go_ = () => { this.go_ = this.off_ = null; clearTimeout(this.tm); r(true); }; this.off_ = () => { this.go_ = this.off_ = null; clearTimeout(this.tm); r(false); }; this.built = true; if (this.host) { this.tm = setTimeout(() => this.begin2(), 45000); this.count(); } else this.link.send({ m: 'loaded' }); }); }
  over() { this.net = null; this.c = null; this.built = false; if (this.host) { this.phase = 'lobby'; for (const p of this.P.slice()) if (!p.here) { this.P.splice(this.P.indexOf(p), 1); this.link.tell({ free: p.id }); } if (this.pub) { this.turn(); this.timer(30); } this.share(); } }

  // ---- host ----
  share() { if (!this.host) return; this.soon('share', 400, () => this.link.send({ m: 'room', P: this.P.map(({ squad, ...p }) => p), o: this.o, phase: this.phase, ...(this.pub ? { t: this.t } : {}), ...(this.party ? { pt: true, h: this.hunt } : {}) })); this.draw(); }
  gone(id) { if (!this.host) return; const p = this.player(id); if (!p) { this.link.tell({ free: id }); return; } p.here = false; if (this.net) { this.net.lost(id); this.count(); } clearTimeout(this.left.get(id)); this.left.set(id, setTimeout(() => { if (!p.here && !this.net) { this.P = this.P.filter(q => q !== p); this.link.tell({ free: id }); this.share(); } else if (!p.here && this.pub) this.drop(id); }, this.pub && this.net ? 20000 : 6000)); this.share(); }
  kick(id) { this.link.tell({ kick: id, ban: true }); this.net?.leave(id); if (this.c) this.c.people = this.c.people.filter(p => p.peer !== id); this.P = this.P.filter(p => p.id !== id); this.share(); }
  side(id, s) { const p = this.player(id); if (!p || this.pub || this.phase !== 'lobby' || this.o.mode === 'boogey') return false; if (!this.host) { this.link.send({ m: 'side' }); return true; } s ??= 1 - p.side; if (this.P.filter(q => q.side === s && q !== p).length > 5) return false; p.side = s; this.share(); return true; }
  start() {
    if (!this.host || this.phase !== 'lobby') return false; this.c = this.build(); for (const q of this.c.squads) q.members = q.members.map(m => this.c.mode === 'survival' && this.o.blades ? m.hero === 'xeno' && !this.o.xeno ? { ...m, hero: null } : m : arm(m, this.o.blades, this.o.xeno)); this.phase = 'play'; this.built = false; this.net = new HostNet(this); const { skill, ...send } = this.c; this.wire = send; this.link.send({ m: 'start', c: send }); this.share(); this.app.start({ ...this.c, me: 0, kit: this.app.save.ground.kit, net: this.net }, 'online'); return true;
  }
  // Survival: the party first, then the leader's squad in the seats that are left
  survive() { if (!this.host || !this.party || this.hunt || this.phase !== 'lobby') return false; const v = this.app.save.surv; this.o = gate.options({ mode: 'survival', map: v.map, night: v.night, fight: v.force, blades: this.o.blades, xeno: this.o.xeno }); return this.start(); }
  ground() { if (!this.host || !this.party || this.hunt || this.phase !== 'lobby') return false; const v = this.app.save.ground; this.o = gate.options({ mode: v.mode, map: v.map, night: v.night, difficulty: v.difficulty, blades: this.o.blades, xeno: this.o.xeno, cast: this.o.cast }); return this.start(); }
  battle() {
    const v = this.app.save.ground, H = this.P.filter(p => p.here).slice(0, gate.MOST), A = H[0], full = this.app.mine(SQUAD), n = H.length, size = n > 16 ? Math.max(32, v.size) : v.size, seats = Math.max(n, SQUAD), used = new Set(), M = H.map(p => ({ ...p.lead, own: p.id })), sk = DIFFICULTY[this.o.difficulty].skill;
    for (const m of full.members) if (m.id !== this.app.save.squad.lead && M.length < seats) M.push({ ...m, own: A.id }); for (const m of M) { let k = 2; const b = m.name; while (used.has(m.name)) m.name = b + ' ' + k++; used.add(m.name); }
    return { mode: this.o.mode, ...(this.o.blades ? { blades: true } : {}), ...(this.o.xeno ? { xeno: true } : {}), ...(this.o.cast ? { cast: true } : {}), map: this.o.map, night: this.o.night, size, squad: Math.min(size, gate.MOST), squads: [gate.squad({ name: A.squad.name, emblem: A.squad.emblem, members: M }, gate.MOST, 1), gate.squad(this.app.foe())], people: H.map((p, i) => ({ team: 0, i, peer: p.id })), skill: [sk, sk], seed: Math.random() * 1e9 | 0, pre: 12 };
  }
  crew() {
    const H = this.P.filter(p => p.here).slice(0, 4), A = H[0], M = H.map(p => ({ ...p.lead, own: p.id })), seats = Math.min(4, H.length + this.app.save.surv.crew), used = new Set(); for (const [i, m] of A.squad.members.entries()) if (i !== A.squad.lead && M.length < seats) M.push({ ...m, own: A.id }); for (const m of M) { let n = 2; const b = m.name; while (used.has(m.name)) m.name = b + ' ' + n++; used.add(m.name); }
    return { mode: 'survival', ...(this.o.blades ? { blades: true } : {}), ...(this.o.xeno ? { xeno: true } : {}), map: this.o.map, night: this.o.night, ...(this.o.fight ? { fight: this.o.fight } : {}), seats, squads: [gate.squad({ name: A.squad.name, emblem: A.squad.emblem, members: M }), gate.squad({ name: 'Everyone else', emblem: this.app.foe().emblem })], people: H.map((p, i) => ({ team: 0, i, peer: p.id })), skill: [.68, .5], seed: Math.random() * 1e9 | 0, pre: 6 };
  }
  build() {
    if (this.o.mode === 'survival') return this.crew(); if (MODES[this.o.mode].big) return this.battle(); const o = this.o, boo = o.mode === 'boogey', H = this.P.filter(p => p.here), people = [], squads = []; for (const s of [0, 1]) { const L = boo ? H.slice(s * 6, s * 6 + 6) : H.filter(p => p.side === s), cap = L[0]; if (!cap) { squads.push(null); continue; } const M = cap.squad.members.map(m => ({ ...m, own: cap.id })), free = [5, 4, 3, 2, 1, 0].filter(i => i !== cap.squad.lead); people.push({ team: s, i: cap.squad.lead, peer: cap.id }); for (const p of L.slice(1)) { const i = free.shift(); M[i] = { ...p.lead, own: p.id }; people.push({ team: s, i, peer: p.id }); } squads.push({ name: cap.squad.name, emblem: cap.squad.emblem, members: M }); }
    const F = this.party && !boo ? this.found : null, solo = !squads[1]; squads.forEach((q, i) => { if (!q) squads[i] = i && F?.foe || this.app.foe(); if (i && !q && DIFFICULTY[o.difficulty]?.top) sharpen(squads[i], new Rng(Math.random() * 1e9 | 0)); }); if (boo) { squads[0].name = 'You lot'; squads[1].name = 'And these six'; } const used = new Set(), real = (m, s, i) => people.some(p => p.team === s && p.i === i); for (const pass of [1, 0]) squads.forEach((q, s) => q.members.forEach((m, i) => { if (real(m, s, i) != pass) return; if (used.has(m.name)) { if (pass) { let n = 2; while (used.has(m.name + ' ' + n)) n++; m.name += ' ' + n; } else while (used.has(m.name)) m.name = CALLSIGNS[Math.random() * CALLSIGNS.length | 0]; } used.add(m.name); }));
    const k = { short: .5, normal: 1, long: 1.5 }[o.length], sk = DIFFICULTY[o.difficulty].skill; return { mode: o.mode, ...(o.blades ? { blades: true } : {}), ...(o.xeno ? { xeno: true } : {}), ...(o.blades && o.cast ? { cast: true } : {}), ...(o.fight === 'cqc' && !boo ? { fight: 'cqc' } : {}), map: o.map, night: o.night, squads: squads.map(q => ({ ...gate.squad(q), seed: q.seed, plan: q.plan })), people, skill: [sk, sk], limit: boo ? undefined : Math.max(1, Math.round(MODES[o.mode].limit * k)), rounds: boo ? Math.max(H.length, { short: 2, normal: 4, long: 8 }[o.length]) : undefined, seed: Math.random() * 1e9 | 0, pre: 6, ...(F ? { skill: F.c.skill, edge: F.c.edge, er: Math.max(400, Math.min(2600, F.c.er)), ranked: F.c.ranked && solo } : {}) };
  }
  // is everyone in?
  count() { if (!this.net || this.net.live) return; const W = this.c.people.filter(p => p.peer && !this.net.loaded.has(p.peer) && this.player(p.peer)?.here).map(p => this.player(p.peer).name); this.waiting(W); this.soon('wait', 500, () => { if (this.net && !this.net.live) this.link.send({ m: 'wait', n: this.wait }); }); if (!W.length && this.built) this.begin2(); }
  begin2() { if (!this.net || this.net.live || !this.go_) return; this.net.go(); this.go_(); this.seatAll(); }
  waiting(L) { this.wait = L; const e = globalThis.document?.getElementById('lw'); if (e) e.textContent = L.length ? 'Waiting for ' + L.join(', ') : ''; }
  // the host called the match off
  stop() { if (this.host) this.link.send({ m: 'stop' }); this.over(); }

  msg(from, o) {
    if (!o || typeof o !== 'object') return; if (this.host) {
      const p = this.player(from); if (o.m === undefined) { this.net?.take(from, o); return; } if (this.chatty(from)) return; switch (o.m) {
        case 'hello': {
          if (o.v !== VERSION) { if (/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(o.v)) this.soon('old', 5000, () => this.app.ui.toast(`Someone with version ${o.v} tried to join. You have ${VERSION}`)); this.soon('no' + from, 4000, () => { this.link.send({ m: 'no', why: 'version', v: VERSION }, from); setTimeout(() => this.link.tell({ kick: from }), 400); }); return; } clearTimeout(this.left.get(from)); const q0 = this.pub ? this.P.filter(q => q.side === 0).length : 0, n = this.card(from, gate.squad(o.squad), p?.side ?? (this.pub && this.o.mode !== 'boogey' && q0 > this.P.length - q0 ? 1 : 0)); if (p) { if (!this.net) Object.assign(p, n); p.here = true; } else { if (this.party) n.side = 0; else if (this.P.filter(q => q.side === 0).length > 5) n.side = 1; this.P.push(n); if (this.pub && this.phase === 'lobby') this.timer(Math.min(15, Math.max(8, this.t))); if (this.app.ui.cur?.name === 'room') this.app.ui.toast(`${n.name} is here`); }
          if (this.net && this.c.people.some(q => q.peer === from)) { if (o.play === true && this.net.live) this.net.join(from); else { this.net.loaded.delete(from); this.soon('start' + from, 4000, () => { if (this.net) this.link.send({ m: 'start', c: this.wire }, from); }); } } this.seatAll(); this.share(); break;
        }
        case 'side': if (p) this.side(from); break; case 'loaded': if (p && this.net) { this.net.join(from); this.count(); } break; case 'left': if (p && this.net) this.net.leave(from); break;
      } return;
    }
    this.heard = performance.now(); if (o.m === undefined) { this.net?.take(o); return; } switch (o.m) {
      case 'room': this.P = gate.players(o.P); this.o = gate.options(o.o); this.party = o.pt === true; this.hunt = this.party ? gate.hunt(o.h) : null; this.phase = o.phase === 'play' ? 'play' : 'lobby'; this.status = ''; if (this.pub) this.timer(gate.int(o.t, 0, 60)); this.draw(); break;
      case 'start': { const c = gate.match(o.c, this.me); if (!c || this.net) break; this.c = c; this.built = false; this.net = new GuestNet(this); this.late = []; this.app.start({ ...c, kit: this.app.save.ground.kit, net: this.net }, 'online'); break; }
      case 'wait': this.waiting((Array.isArray(o.n) ? o.n : []).slice(0, gate.MOST).map(n => gate.words(n, 14))); break; case 'go': if (this.net && this.built) { this.net.go(o); for (const q of this.late || []) this.msg(0, q); this.late = []; this.go_?.(); } break;
      case 'seat': { if (this.net && !this.net.live) { if (this.late?.length < 40) this.late.push(o); break; } const m = this.net?.m, s = m?.soldiers[gate.int(o.s, 0, m.big ? m.side[0].length - 1 : 11)]; if (s && s !== m.human) { if (m.big) m.mode.enlist(m, s); this.net.dress(s, gate.member(o.who)); } break; }
      case 'note': this.app.game?.hud.note(gate.words(o.t, 80), '#ffd98a'); break; case 'away': if (this.net) this.net.away = !!o.on; break; case 'stop': if (this.net) this.app.stopped(this); break; case 'no': this.theirs = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(o.v) ? o.v : null; this.app.roomEnd(this, 'version'); break;
    }
  }
}
