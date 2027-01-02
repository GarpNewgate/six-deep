// Game modes. Each one scores, ends, and tells bots what matters right now through objectives(team).
import { drop, restore, downs } from './downs.js';
import { dist2 } from './util.js'; import { survival } from './survival.js'; import { conquest, outbreak } from './ground.js'; import { zombies } from './zombies.js'; import { warfare } from './warfare.js';

const base = {
  init() { }, step() { }, onKill() { }, objectives() { return []; }, canRespawn() { return true; }, speed() { return 1; }, pickupAll() { },
};

// ---- shared by the modes where a flag is carried ----
const touch = (s, f) => dist2(s.x, s.z, f.x, f.z) < 1.35 && Math.abs(s.y - f.y) < 1.5;
const carry = {
  carries: true, holding(m, s) { return m.flags.find(f => f.who === s); },
  home(m, f) { Object.assign(f, f.home, { st: 0, who: null, back: 0 }); },
  drop(m, f, x, z) { const s = f.who; f.who = null; f.st = 2; f.back = this.stay; f.x = x ?? s.x; f.z = z ?? s.z; f.y = m.world.floor(f.x, s.y + .4, f.z); f.last = s; f.lastT = m.time; m.ev('ctf', s, 'drop', f.owner); },
  toss(m, s) { const f = this.holding(m, s); if (!f) return; const dx = -Math.sin(s.yaw), dz = -Math.cos(s.yaw), h = m.world.ray(s.x, s.y + .9, s.z, dx, 0, dz, 2.4, 1), d = h ? Math.max(0, h.t - .5) : 1.9; this.drop(m, f, s.x + dx * d, s.z + dz * d); },
  move(m, dt, stay) {
    this.stay = stay; for (const f of m.flags) {
      const s = f.who; if (s) { if (!s.alive) { this.drop(m, f); continue; } f.x = s.x; f.y = s.y; f.z = s.z; if (m.time > (f.pingT || 0)) { f.pingT = m.time + 2.5; m.ping(s); } continue; } // the other side always knows roughly where it is
      if (f.st === 2 && (f.back -= dt) <= 0) { this.home(m, f); m.ev('ctf', null, 'back', f.owner); if (f.owner >= 0) m.say(f.owner, 'flagback'); continue; }
      for (const q of m.soldiers) if (q.alive && !q.ride && this.take(q, f) && touch(q, f) && !(f.last === q && m.time - f.lastT < 1.2) && !this.holding(m, q)) { const first = f.st === 0; f.who = q; f.st = 1; f.pingT = 0; q.sprinting = false; this.took(m, q, f, first); break; }
    }
  },
  onKill(m, v, a) { const f = this.holding(m, v); if (f) { this.drop(m, f); if (a && a.team !== v.team && f.owner === a.team) m.award(a, 50, 'Carrier down'); } },
  speed(s, m) { return m && this.holding(m, s) ? .94 : 1; },
};

// ---- shared by every one life mode ----
export const HALF = 5.4; // seconds of open microphones when attack and defense change over
const rounds = {
  ...base, rounds: true, norespawn: true, limit: 4, time: 120, delay: 0, secs: 105,
  init(m) { m.tags = []; m.attack = 0; m.round = 1; m.bomb = null; this.reset(m); },
  reset(m) { m.tags.length = 0; m.rs = 'live'; m.roundT = m.time; m.roundEnd = m.time + m.preLen + this.secs; this.setupRound(m); },
  canRespawn() { return false; },
  alive(m) { const n = [0, 0]; for (const s of m.soldiers) if (s.alive && !s.down) n[s.team]++; return n; },
  end(m, t, why) { if (m.rs !== 'live') return; m.rs = 'over'; if (t >= 0) { m.addScore(t, 1); m.say(t, 'roundwin'); m.say(1 - t, 'roundloss'); } m.nextRound = m.time + 4.5 + (this.half(m) ? HALF : 0); m.ev('round', t, why); },
  // the sides are about to trade places: everybody can hear everybody for a moment. Where they trade after every round, it happens once
  half(m) { return !m.over && Math.max(...m.score) < m.limit && (this.swap ? m.round === 3 : (m.round + 1) % 2 === 1); },
  onKill(m, v, a) {
    if (this.rescue) m.tags.push({ by: a, x: v.x, y: m.world.floor(v.x, v.y + .3, v.z), z: v.z, team: v.team, owner: v, t: m.time, prog: 0, body: this.rescue === 'revive' });
    const b = m.bomb; if (b && b.by === v) { b.state = 'dropped'; b.by = null; b.dropT = m.time; b.lostTo = a; b.team = v.team; b.x = v.x; b.y = m.world.floor(v.x, v.y + .3, v.z); b.z = v.z; m.say(v.team, 'bombdown'); }
    this.lone(m, v);
  },
  lone(m, v) { if (m.rs !== 'live') return; const n = this.alive(m), t = v.team; if (n[t] === 1) { const s = m.soldiers.find(q => q.alive && !q.down && q.team === t); m.say(t, 'lastalive'); m.ev('lastalive', s, n[1 - t]); } },
  step(m, dt) {
    if (m.rs === 'over') { if (m.halfed !== m.round && m.time > m.nextRound - HALF && this.half(m)) { m.halfed = m.round; m.ev('half', HALF); } if (m.time > m.nextRound && !m.over) { m.round++; if (this.swap || m.round % 2 === 1) m.attack ^= 1; this.reset(m); m.resetRound(); } return; } for (const s of m.soldiers) s.planting = false;
    if (this.rescue === 'tags') tags(m, (s, g) => { if (s.team === g.team) { m.award(s, 100, 'Rescue'); m.ev('tag', s, g, 0); m.revive(g.owner); } else { m.award(s, 50, 'Tags taken'); m.ev('tag', s, g, 1); } s.st.tags++; });
    else if (this.rescue === 'revive') for (let i = m.tags.length - 1; i >= 0; i--) { const g = m.tags[i]; if (g.live) continue; const s = m.soldiers.find(q => q.alive && q.team === g.team && q.in.use && !q.planting && Math.abs(q.y - g.y) < 1.4 && dist2(q.x, q.z, g.x, g.z) < 1.9); if (!s) { g.prog = Math.max(0, g.prog - dt * .5); continue; } s.planting = true; s.reviving = g; g.prog += dt / 2.2; if (g.prog >= 1) { m.tags.splice(i, 1); m.award(s, 100, 'Revive'); s.st.tags++; m.ev('tag', s, g, 0); m.revive(g.owner, g); } }
    for (const s of m.soldiers) if (!s.planting) s.reviving = null; this.live(m, dt);
  },
  fallen(m, t) { const o = []; if (m.rs !== 'live' || !this.rescue) return o; for (const g of m.tags) { if (g.team === t) o.push({ kind: g.body ? 'revive' : 'tag', x: g.x, y: g.y, z: g.z, r: .8, w: 1.2, slots: 1, ref: g }); else if (!g.body) o.push({ kind: 'tag', x: g.x, y: g.y, z: g.z, r: .8, w: .6, slots: 1, ref: g }); } return o; },
  pickUp(m, b, ok) { for (const s of m.soldiers) if (s.alive && !s.kind && ok(s) && dist2(s.x, s.z, b.x, b.z) < 1.3 && Math.abs(s.y - b.y) < 1.5) { b.state = 'carried'; b.gotT = m.time; b.by = s; b.team = s.team; m.ev('bomb', 'pick', s); if (b.neutral) { m.say(s.team, 'gotemp'); m.say(1 - s.team, 'theygotemp'); } return; } },
  plant(m, dt, s, st, fuse) { const b = m.bomb; if (!s || !s.alive || !s.in.use || !st || dist2(st.x, st.z, s.x, s.z) > 2.6 || Math.abs(st.y - s.y) > 1.5) return false; s.planting = true; if (b.who !== s) { b.who = s; b.prog = 0; } b.prog += dt / 4.5; if (b.prog >= 1) { Object.assign(b, { state: 'armed', site: st, x: s.x, y: s.y, z: s.z, t: fuse, prog: 0, who: null, by: null, team: s.team }); s.st.plants++; m.award(s, 300, 'Bomb planted'); m.streakTick(s); m.say(s.team, 'planted'); m.say(1 - s.team, 'theyplanted'); m.ev('bomb', 'plant', s); } return true; },
  defuse(m, dt, team) { const b = m.bomb, s = m.soldiers.find(q => q.alive && q.team === team && q.in.use && !q.reviving && dist2(q.x, q.z, b.x, b.z) < 1.9 && Math.abs(q.y - b.y) < 1.5); if (!s) return false; s.planting = true; if (b.who !== s) { b.who = s; b.prog = 0; } b.prog += dt / 6; if (b.prog >= 1) { m.award(s, 300, 'Bomb defused'); s.st.plants++; b.state = 'done'; m.ev('bomb', 'defuse', s); this.end(m, team, 'Bomb defused'); return 'end'; } return true; },
  boom(m, dt, team, why) { const b = m.bomb; b.t -= dt; if (b.t > 0) return false; b.state = 'done'; m.explode('bomb', b.x, b.y + .5, b.z, null, 11, 400); this.end(m, team, why); return true; },
};
const bombWork = (b, holding, out) => { if (holding) out.push({ kind: 'def', id: 'bomb', x: b.x, y: b.y, z: b.z, r: 12, w: 1.3, slots: 5, ref: b }); else { out.push({ kind: 'defuse', x: b.x, y: b.y, z: b.z, r: 1.2, w: 2, slots: 2, ref: b }); out.push({ kind: 'escort', x: b.x, y: b.y, z: b.z, r: 8, w: 1.4, slots: 5, ref: b }); } };
const bombs = {
  setupRound(m) { m.bomb = { state: 'carried', by: null, x: 0, y: 0, z: 0, t: 0, site: null, prog: 0, who: null, team: m.attack }; const c = m.side[m.attack].filter(s => !s.extra), n = c.filter(s => !s.human); m.bomb.by = m.rng.pick(n.length ? n : c); m.sites = m.map.sites.map(s => ({ ...s, tac: m.nav.tacAt(s.x, s.y, s.z) })); m.siteBias = m.rng.next(); },
  live(m, dt) {
    const b = m.bomb, A = m.attack, D = 1 - A, al = this.alive(m); if (b.state === 'dropped') this.pickUp(m, b, s => s.team === A); const acting = b.state === 'carried' ? this.plant(m, dt, b.by, m.sites.find(q => dist2(q.x, q.z, b.by.x, b.by.z) < 2.6), 42) : b.state === 'armed' ? this.defuse(m, dt, D) : false; if (acting === 'end') return; if (!acting) { b.prog = 0; b.who = null; }
    if (b.state === 'armed' && this.boom(m, dt, A, 'Target destroyed')) return; if (!al[D]) return this.end(m, A, 'Defenders eliminated'); if (!al[A] && b.state !== 'armed') return this.end(m, D, 'Attackers eliminated'); if (m.time > m.roundEnd && b.state !== 'armed') this.end(m, D, 'Time ran out');
  },
  objectives(m, t) {
    const b = m.bomb, out = this.fallen(m, t); if (m.rs !== 'live') return out; const k = m.siteBias < .5 ? 0 : 1, pick = m.sites[k], other = m.sites[1 - k];
    if (b.state === 'armed') bombWork(b, t === m.attack, out);
    else if (t === m.attack) { if (b.state === 'carried') { const late = m.time - m.roundT > 60; out.push({ kind: 'plant', x: pick.x, y: pick.y, z: pick.z, r: 1.6, w: late ? 1.6 : 1.1, slots: 1, only: b.by, ref: b }); out.push({ kind: 'escort', x: pick.x, y: pick.y, z: pick.z, r: 9, w: .8, slots: 3, ref: pick }); out.push({ kind: 'escort', x: other.x, y: other.y, z: other.z, r: 10, w: .45, slots: 1, ref: other }); } else if (b.state === 'dropped') out.push({ kind: 'grab', x: b.x, y: b.y, z: b.z, r: .8, w: 1.3, slots: 1, ref: b }); }
    else for (const s of m.sites) out.push({ kind: 'def', id: s.id, x: s.x, y: s.y, z: s.z, r: 10, w: .85, slots: 3, ref: s }); return out;
  },
};
export const VIPKIT = () => ({ primary: 'm1911', att: ['reddot', 'suppressor', 'laser', 'fastmag'], secondary: null, att2: [], lethal: 'frag', tactical: 'smoke', wild: ['danger', 'tactician'], perks: [], pack: 'support', gcamo: 'black', gcamo2: 'black' });
export const MODES = {
  survival: { ...base, ...survival }, conquest, outbreak, warfare, zombies: { ...base, ...zombies },
  tdm: { ...base, id: 'tdm', name: 'Team Deathmatch', short: 'TDM', limit: 100, time: 600, delay: 2.6, brief: 'First squad to the kill limit wins.', onKill(m, v, a) { if (a && a.team !== v.team) m.addScore(a.team, 1); else if (!a) { /* own goal costs nothing */ } } },

  dom: {
    ...base, id: 'dom', crew: 4, name: 'Domination', short: 'DOM', limit: 200, time: 720, delay: 2.6, brief: 'Hold more flags than they do. Every flag pays every five seconds.',
    init(m) { m.flags = m.map.flags.map(f => ({ ...f, owner: -1, prog: 0, by: -1, tac: m.nav.tacAt(f.x, f.y, f.z), contested: false, n: [0, 0] })); this.tick = 5; },
    step(m, dt) {
      for (const f of m.flags) {
        const on = [[], []]; for (const s of m.soldiers) if (s.alive && Math.abs(s.y - f.y) < 2 && dist2(s.x, s.z, f.x, f.z) < 3.2) on[s.team].push(s); f.n[0] = on[0].length; f.n[1] = on[1].length;
        f.contested = on[0].length > 0 && on[1].length > 0; if (f.contested) continue; const t = on[0].length ? 0 : on[1].length ? 1 : -1;
        if (t < 0) { f.prog = Math.max(0, f.prog - dt * .15); if (f.prog === 0) f.by = -1; continue; } if (f.owner === t) { f.prog = Math.max(0, f.prog - dt * .4); continue; }
        if (f.by !== t) { f.prog = Math.max(0, f.prog - dt * .4); if (f.prog === 0) { f.by = t; if (f.owner >= 0) m.say(1 - t, 'losing' + f.id); } continue; }
        f.prog += dt / 9 * (1 + .5 * (Math.min(3, on[t].length) - 1)) * (f.owner < 0 ? 1.4 : 1);
        if (f.prog >= 1) { const was = f.owner; f.owner = t; f.prog = 0; f.by = -1; for (const s of on[t]) { s.st.caps++; m.award(s, was < 0 && m.time < m.preT + 40 ? 100 : 200, 'Flag captured'); m.streakTick(s); } m.say(t, 'got' + f.id); m.say(1 - t, 'lost' + f.id); m.ev('flag', f); }
      }
      this.tick -= dt; if (this.tick <= 0) { this.tick += 5; const c = [0, 0]; for (const f of m.flags) if (f.owner >= 0) c[f.owner]++; for (const t of [0, 1]) if (c[t]) m.addScore(t, c[t]); }
    },
    onKill(m, v, a) { if (!a || a.team === v.team) return; for (const f of m.flags) { if (dist2(v.x, v.z, f.x, f.z) < 7 && f.owner === a.team) return m.award(a, 50, 'Defended ' + f.id); if (dist2(a.x, a.z, f.x, f.z) < 7 && f.owner !== a.team || dist2(v.x, v.z, f.x, f.z) < 7) return m.award(a, 50, 'Attacked ' + f.id); } },
    objectives(m, t) {
      const mine = m.flags.filter(f => f.owner === t).length, out = [];
      for (const f of m.flags) { const home = this.home(m, f, t); if (f.owner !== t) out.push({ kind: 'cap', id: f.id, x: f.x, y: f.y, z: f.z, r: 2.4, w: (mine >= 2 ? .6 : 1.45) * (f.id === 'B' ? 1.15 : home ? 1.3 : .75), slots: f.id === 'B' || mine < 1 ? 3 : 2, ref: f }); else out.push({ kind: 'def', id: f.id, x: f.x, y: f.y, z: f.z, r: 10, w: (f.by === 1 - t ? 1.5 : .42) * (f.id === 'B' ? 1.2 : home ? .55 : .9), slots: f.by === 1 - t ? 3 : f.id === 'B' ? 2 : 1, ref: f }); }
      return out;
    },
    home(m, f, t) { return f.id === (t === 0 ? 'A' : 'C'); },
  },

  kc: {
    ...base, id: 'kc', crew: 2, name: 'Kill Confirmed', short: 'KC', limit: 65, time: 600, delay: 2.6, brief: 'A kill only counts once someone picks up the tags.',
    init(m) { m.tags = []; },
    onKill(m, v, a) { m.tags.push({ by: a, x: v.x, y: m.world.floor(v.x, v.y + .3, v.z), z: v.z, team: v.team, owner: v, t: m.time }); if (m.tags.length > 40) m.tags.shift(); },
    step(m) { tags(m, (s, g) => { if (s.team === g.team) { m.award(s, 50, 'Kill denied'); m.ev('tag', s, g, 0); } else { m.addScore(s.team, 1); m.award(s, 50, 'Kill confirmed'); m.ev('tag', s, g, 1); } s.st.tags++; }); },
    objectives(m) { return m.tags.map(g => ({ kind: 'tag', x: g.x, y: g.y, z: g.z, r: .8, w: .95, slots: 1, ref: g })); },
  },

  redline: {
    ...base, id: 'redline', name: 'Redline', short: 'RED', limit: 100, time: 600, delay: 2.6, brief: 'A kill makes you faster and worth double, but the clock starts. Kill again in 30 seconds or blow up.',
    init(m) { for (const s of m.soldiers) s.red = 0; },
    onKill(m, v, a) { v.red = 0; if (!a || a === v || a.team === v.team) return; const hot = a.red > 0; m.addScore(a.team, hot ? 2 : 1); if (a.alive) { a.red = 30; if (!hot) m.ev('red', a); if (hot) m.award(a, 50, 'Redline kill'); } },
    step(m, dt) { for (const s of m.soldiers) if (s.alive && s.red > 0) { s.red -= dt; if (s.red <= 0) { s.red = 0; m.explode('redline', s.x, s.y + 1, s.z, s); if (s.alive) m.damage(s, null, 999, 'redline'); } } },
    speed(s) { return s.red > 0 ? 1.12 : 1; },
  },

  // A flag that is carried has a soldier in f.who. f.st: 0 at home, 1 carried, 2 on the ground
  ctf: {
    ...base, ...carry, id: 'ctf', crew: 5, name: 'Capture the Flag', short: 'CTF', limit: 3, time: 600, delay: 7, sides: true, brief: 'Bring their flag back to yours. Yours has to be home for it to count. Seven seconds to respawn.',
    init(m) { m.flags = [0, 2].map((k, t) => { const f = m.map.flags[k]; return { id: '⚑' + (t + 1), x: f.x, y: f.y, z: f.z, home: { x: f.x, y: f.y, z: f.z }, owner: t, prog: 0, by: -1, contested: false, n: [0, 0], who: null, st: 0, back: 0 }; }); },
    take: (s, f) => s.team !== f.owner,
    step(m, dt) {
      this.move(m, dt, 25); for (const f of m.flags) {
        if (f.st === 2) for (const s of m.soldiers) if (s.alive && s.team === f.owner && touch(s, f)) { this.home(m, f); m.award(s, 100, 'Flag returned'); s.st.tags++; m.ev('ctf', s, 'back', f.owner); m.say(f.owner, 'flagback'); break; }
        const s = f.who; if (!s) continue; const own = m.flags[s.team]; if (own.st === 0 && dist2(s.x, s.z, own.x, own.z) < 2 && Math.abs(s.y - own.y) < 1.6) { this.home(m, f); s.st.caps++; m.award(s, 300, 'Flag captured'); m.streakTick(s); m.addScore(s.team, 1); m.ev('ctf', s, 'cap', f.owner); m.say(s.team, 'flagcap'); m.say(1 - s.team, 'flaglost'); }
      }
    },
    took(m, s, f, first) { if (first) m.award(s, 50, 'Flag taken'); m.ev('ctf', s, 'take', f.owner); if (first) { m.say(s.team, 'flagtake'); m.say(f.owner, 'flagstolen'); } },
    objectives(m, t) {
      const out = [], a = m.flags[t], b = m.flags[1 - t], A = a.home, B = b.home, P = (kind, q, r, w, slots, ref, more) => out.push({ kind, x: q.x, y: q.y, z: q.z, r, w, slots, ref, ...more });
      if (b.st === 0) P('grab', b, .6, 1.25, 3, b); else if (b.st === 2) P('grab', b, .6, 1.3, 2, b); else { P('extract', A, 1, 3, 1, b, { only: b.who }); P('escort', b.who, 7, 1.15, 2, b.who); P('def', A, 9, .7, 1, A); }
      if (a.st === 0) P('def', a, 11, .75, 2, a); else if (a.st === 2) P('grab', a, .6, 1.8, 3, a); else { const k = m.intel?.[t].known.get(a.who); if (k && m.time - k.t < 7) P('escort', k, 3, 1.9, 3, a.who); P('def', B, 10, 1.3, 3, B); } return out;
    },
  },

  // Oddball, played with a flag
  oneflag: {
    ...base, ...carry, id: 'oneflag', crew: 5, name: 'One Flag', short: '1FL', limit: 120, time: 600, delay: 4, noguns: true, brief: 'One flag in the middle. A point for every second your squad holds it. The carrier has no gun, only a very hard flagpole.',
    init(m) { const f = m.map.flags[1]; m.flags = [{ id: '⚑', x: f.x, y: f.y, z: f.z, home: { x: f.x, y: f.y, z: f.z }, owner: -1, prog: 0, by: -1, contested: false, n: [0, 0], who: null, st: 0, back: 0 }]; this.acc = 0; },
    take: () => true,
    step(m, dt) { this.move(m, dt, 15); const f = m.flags[0], s = f.who; f.owner = s ? s.team : -1; if (!s) return; this.acc += dt; if (this.acc >= 1) { this.acc -= 1; m.addScore(s.team, 1); s.st.caps++; m.award(s, 10, 'Holding'); } },
    took(m, s) { m.ev('ctf', s, 'take', -1); m.say(s.team, 'flagtake'); m.say(1 - s.team, 'theyflag'); },
    onKill(m, v, a) { const s = m.flags[0].who; carry.onKill.call(this, m, v, a); if (a && a.team !== v.team) { if (v === s) m.award(a, 50, 'Carrier down'); else if (s && s.team === a.team && dist2(v.x, v.z, s.x, s.z) < 14) m.award(a, 25, 'Escort'); } },
    objectives(m, t) { const f = m.flags[0], s = f.who; if (!s) return [{ kind: 'grab', x: f.x, y: f.y, z: f.z, r: .6, w: 1.5, slots: 2, ref: f }, { kind: 'escort', x: f.x, y: f.y, z: f.z, r: 9, w: .9, slots: 3, ref: f.home }]; if (s.team === t) return [{ kind: 'escort', x: s.x, y: s.y, z: s.z, r: 8, w: 1.4, slots: 4, ref: s }]; const k = m.intel?.[t].known.get(s); return k ? [{ kind: 'escort', x: k.x, y: k.y, z: k.z, r: 3, w: 1.9, slots: 5, ref: s }] : [{ kind: 'escort', x: f.x, y: f.y, z: f.z, r: 9, w: 1.3, slots: 4, ref: s }]; /* the mark over the flag shows everybody where it is */ },
  },

  // f.st: 0 not open yet, 1 open, 2 held. Whoever holds it does not respawn until it is gone
  hq: {
    ...base, id: 'hq', crew: 5, name: 'Headquarters', short: 'HQ', limit: 150, time: 720, delay: 3, brief: 'Take the headquarters and hold it for points. While your squad holds it, nobody on your squad respawns.', OPEN: 60,
    init(m) { m.hqs = [...m.map.flags, ...m.map.sites].map(f => ({ x: f.x, y: f.y, z: f.z })); m.flags = []; m.hqAt = -1; this.next(m, m.preLen + 10); this.acc = 0; },
    next(m, wait) { let k = m.hqAt; if (k < 0) k = 1; else { const c = m.hqs[k], far = m.hqs.map((q, i) => i).filter(i => i !== k && dist2(m.hqs[i].x, m.hqs[i].z, c.x, c.z) > 11); k = m.rng.pick(far.length ? far : [1]); } m.hqAt = k; const q = m.hqs[k]; m.flags = [{ id: 'HQ', x: q.x, y: q.y, z: q.z, owner: -1, prog: 0, by: -1, contested: false, n: [0, 0], tac: m.nav.tacAt(q.x, q.y, q.z), st: 0, back: wait, who: null }]; },
    canRespawn(m, s) { const f = m.flags[0]; return !(s && f && f.st === 2 && f.owner === s.team); },
    step(m, dt) {
      const f = m.flags[0]; f.back = Math.max(0, f.back - dt); if (f.st === 0) { if (f.back <= 0) { f.st = 1; m.ev('hq', 'open'); m.say(0, 'hqopen'); m.say(1, 'hqopen'); } return; }
      const on = [[], []]; for (const s of m.soldiers) if (s.alive && Math.abs(s.y - f.y) < 2 && dist2(s.x, s.z, f.x, f.z) < 3.2) on[s.team].push(s); f.n = [on[0].length, on[1].length]; f.contested = !!(f.n[0] && f.n[1]);
      if (f.st === 2) { this.acc += dt; if (this.acc >= 1) { this.acc -= 1; m.addScore(f.owner, 1); } if (f.back <= 0) { m.ev('hq', 'gone'); return this.next(m, 12); } }
      const t = f.contested ? -1 : f.n[0] ? 0 : f.n[1] ? 1 : -1; if (t < 0 || t === f.owner) { if (!f.contested) f.prog = Math.max(0, f.prog - dt * .25); return; } if (f.by !== t) { f.by = t; f.prog = 0; }
      f.prog += dt / 7 * (1 + .4 * (Math.min(3, on[t].length) - 1)); if (f.prog < 1) return; for (const s of on[t]) { s.st.caps++; m.award(s, 200, f.st === 2 ? 'Headquarters destroyed' : 'Headquarters captured'); m.streakTick(s); }
      if (f.st === 2) { m.say(t, 'hqkill'); m.say(1 - t, 'hqlost'); m.ev('hq', 'dead', null, t); return this.next(m, 12); } f.st = 2; f.owner = t; f.prog = 0; f.by = -1; f.back = this.OPEN; this.acc = 0; m.say(t, 'hqours'); m.say(1 - t, 'hqtheirs'); m.ev('hq', 'held', null, t);
    },
    onKill(m, v, a) { const f = m.flags[0]; if (a && a.team !== v.team && f.st && dist2(v.x, v.z, f.x, f.z) < 9) m.award(a, 50, f.owner === a.team ? 'Defended' : 'Attacked'); },
    objectives(m, t) { const f = m.flags[0], q = { x: f.x, y: f.y, z: f.z, ref: f }; if (f.st === 0) return f.back < 14 ? [{ kind: 'escort', ...q, r: 9, w: 1.1, slots: 5 }] : []; return f.owner === t ? [{ kind: 'def', ...q, r: 9, w: 1.7, slots: 6 }] : [{ kind: 'cap', ...q, r: 2.4, w: 1.7, slots: 4 }, { kind: 'escort', ...q, r: 9, w: 1.2, slots: 3, ref: m.hqs[m.hqAt] }]; },
  },

  // No respawns. One attacks and one defends, sides swap every two rounds.
  sd: { ...rounds, ...bombs, id: 'sd', name: 'Search and Destroy', short: 'S&D', brief: 'One life. Plant the bomb or stop them. When you are down, you are watching.' },
  sr: { ...rounds, ...bombs, id: 'sr', name: 'Search and Rescue', short: 'S&R', rescue: 'tags', brief: 'One life, unless a friend grabs your tags. Enemies who take them put you out for the round.' },

  // One charge in the middle, both teams want it. Downed teammates can be picked up.
  cyber: {
    ...rounds, id: 'cyber', name: 'Cyber Attack', short: 'CYB', rescue: 'revive', brief: 'Grab the EMP and plant it at their server. No respawns, but you can pick downed teammates back up.', secs: 110,
    setupRound(m) { const f = m.map.flags, mid = f[1]; m.bomb = { state: 'dropped', by: null, x: mid.x, y: mid.y, z: mid.z, t: 0, site: null, prog: 0, who: null, team: -1, neutral: true }; m.sites = [0, 2].map((k, side) => ({ id: side ? 'E' : 'W', side, x: f[k].x, y: f[k].y, z: f[k].z, tac: m.nav.tacAt(f[k].x, f[k].y, f[k].z) })); for (const s of m.sites) s.owner = this.sideOf(m, 0) === s.side ? 0 : 1; },
    sideOf(m, t) { return t === m.attack ? 0 : 1; },
    live(m, dt) {
      const b = m.bomb, al = this.alive(m); if (b.state === 'dropped') this.pickUp(m, b, s => true); const acting = b.state === 'carried' ? this.plant(m, dt, b.by, m.sites.find(q => q.owner !== b.by.team), 38) : b.state === 'armed' ? this.defuse(m, dt, 1 - b.team) : false; if (acting === 'end') return; if (!acting) { b.prog = 0; b.who = null; }
      if (b.state === 'armed') { if (!al[1 - b.team]) return this.end(m, b.team, 'Enemy squad wiped out'); if (this.boom(m, dt, b.team, 'Server destroyed')) return; } else { if (!al[0] && !al[1]) return this.end(m, -1, 'Nobody left'); if (!al[0]) return this.end(m, 1, 'Enemy squad wiped out'); if (!al[1]) return this.end(m, 0, 'Enemy squad wiped out'); if (m.time > m.roundEnd) this.end(m, al[0] === al[1] ? -1 : al[0] > al[1] ? 0 : 1, 'Time ran out'); }
    },
    objectives(m, t) {
      const b = m.bomb, out = this.fallen(m, t); if (m.rs !== 'live') return out; const mine = m.sites.find(q => q.owner === t), theirs = m.sites.find(q => q.owner !== t);
      if (b.state === 'dropped') { out.push({ kind: 'grab', x: b.x, y: b.y, z: b.z, r: .8, w: 1.7, slots: 2, ref: b }); out.push({ kind: 'escort', x: b.x, y: b.y, z: b.z, r: 12, w: .7, slots: 3, ref: mine }); }
      else if (b.state === 'carried' && b.team === t) { out.push({ kind: 'plant', x: theirs.x, y: theirs.y, z: theirs.z, r: 1.6, w: 1.3, slots: 1, only: b.by, ref: b }); out.push({ kind: 'escort', x: theirs.x, y: theirs.y, z: theirs.z, r: 10, w: 1.7, slots: 3, ref: theirs }); }
      else if (b.state === 'carried') { out.push({ kind: 'def', id: mine.id, x: mine.x, y: mine.y, z: mine.z, r: 11, w: 1, slots: 5, ref: mine }); }
      else if (b.state === 'armed') bombWork(b, t === b.team, out); return out;
    },
  },

  // One attacker is the VIP and has to walk out alive. Downed people can be picked up, but the VIP bleeds out.
  vip: {
    ...rounds, id: 'vip', name: 'VIP Escort', short: 'VIP', rescue: 'revive', brief: 'Get your VIP to one of two extraction points, or stop theirs. The VIP only has a pistol. No respawns and no streaks. Whoever goes down crawls until a teammate picks them up or somebody finishes them, and the VIP can still shoot.', secs: 150, HOLD: 4, BLEED: 25, LIFT: 2.6, swap: true, finish: true, noStreaks: true,
    // down but not out. With nobody left standing to help, it is over for all of them
    fall(m, v, a, kind, o) {
      if (m.rs !== 'live' || v.down) return false; if (!m.soldiers.some(s => s !== v && s.team === v.team && s.alive && !s.down)) return false; if (a && a.team !== v.team) m.award(a, 50, 'Knocked down');
      drop(m, v, a, kind, { t: this.BLEED, gun: m.vip.who === v, hp: m.vip.who === v ? 170 : 110, d: { g: o?.g, part: o?.part, dist: o?.dist } }); this.lone(m, v); return true;
    },
    gone(m, v) { const D = v.down, a = D.by; m.kill(v, a, a ? D.kind : 'bled', D.d || {}); },
    onKill(m, v) { restore(m, v); if (m.rs === 'live' && !m.soldiers.some(s => s.team === v.team && s.alive && !s.down)) for (const s of m.soldiers) if (s.team === v.team && s.alive && s.down) this.gone(m, s); this.lone(m, v); },
    setupRound(m) {
      for (const s of m.soldiers) if (s.down) restore(m, s); m.bomb = null; m.sites = m.map.sites.map(s => ({ ...s, tac: m.nav.tacAt(s.x, s.y, s.z) })); m.siteBias = m.rng.next(); const old = m.vip?.who; if (old) { old.locked = false; old.nextLo = old.nextLo || old.ownLo; old.ownLo = null; old.ready.length = 0; }
      const all = m.side[m.attack].filter(s => !s.extra), ok = all.filter(s => s.bot || !s.def.novip), T = ok.length ? ok : all, n = Math.min(...T.map(s => s.vips || 0)), who = m.rng.pick(T.filter(s => (s.vips || 0) === n)); who.vips = n + 1; who.ownLo = who.nextLo || who.lo; who.nextLo = null; who.setLoadout(VIPKIT()); who.locked = true; m.vip = { who, prog: 0, at: -1, hot: false, bleed: 0, gave: false };
    },
    live(m, dt) {
      const V = m.vip, w = V.who, A = m.attack, D = 1 - A, al = this.alive(m); if (!V.gave) { V.gave = true; w.ready.push('mic', 'satcom'); m.ev('streak', w, 'satcom'); m.ev('vip', w, 'go'); }
      downs(m, dt, m.soldiers, { lift: this.LIFT, gone: v => { m.ev('out', v); this.gone(m, v); } }); const on = w.alive && !w.down; if (m.rs !== 'live') return;
      if (!on) { V.prog = 0; V.at = -1; if (!V.down) { V.down = true; m.say(A, 'vipdown'); m.say(D, 'theirvipdown'); m.ev('vip', w, 'down'); } V.bleed = w.down?.t || 0; if (!al[A] || !w.alive) return this.end(m, D, 'VIP eliminated'); } else V.down = false;
      if (!al[D]) return this.end(m, A, 'Enemy squad wiped out');
      if (on) { const i = m.sites.findIndex(q => dist2(q.x, q.z, w.x, w.z) < 3 && Math.abs(q.y - w.y) < 2), q = m.sites[i]; if (i < 0) { V.prog = Math.max(0, V.prog - dt / this.HOLD); if (!V.prog) V.at = -1; V.hot = false; } else { if (V.at !== i) { V.at = i; V.prog = 0; if (m.time > (V.saidT || 0)) { V.saidT = m.time + 8; m.say(A, 'vipout'); m.say(D, 'theirvipout'); } } V.hot = m.soldiers.some(s => s.alive && !s.down && s.team === D && dist2(q.x, q.z, s.x, s.z) < 3 && Math.abs(q.y - s.y) < 2); if (!V.hot) V.prog += dt / this.HOLD; if (V.prog >= 1) { m.award(w, 300, 'Extracted'); w.st.caps++; for (const s of m.soldiers) if (s.alive && s.team === A && s !== w && dist2(s.x, s.z, w.x, w.z) < 14) m.award(s, 100, 'Escort'); return this.end(m, A, 'VIP extracted'); } } }
      if (m.time > m.roundEnd && !(V.at >= 0 && on && !V.hot)) this.end(m, D, 'Time ran out');
    },
    // where the VIP is headed: whichever way the person is going, else the way that looks quieter
    out(m) { const w = m.vip.who, S = m.sites, d = q => dist2(q.x, q.z, w.x, w.z); if (w.human || w.net || d(S[0]) < 12 || d(S[1]) < 12) return d(S[0]) < d(S[1]) ? S[0] : S[1]; if (m.time > (m.vip.pickT || 0)) { m.vip.pickT = m.time + 9; const D = m.intel[m.attack].danger, v = S.map((q, i) => (D[q.tac] || 0) * 1.4 + d(q) / 40 + (i === (m.siteBias < .5 ? 0 : 1) ? 0 : .35)); m.vip.to = v[0] < v[1] ? 0 : 1; } return S[m.vip.to]; },
    objectives(m, t) {
      const out = this.fallen(m, t), V = m.vip; if (m.rs !== 'live') return out; const w = V.who; for (const o of out) if (o.ref.owner === w) { o.w = 3.5; o.slots = 2; }
      if (t === m.attack) { if (!w.alive || w.down) { const g = m.tags.find(q => q.owner === w); if (g) out.push({ kind: 'escort', x: g.x, y: g.y, z: g.z, r: 8, w: 1.6, slots: 4, ref: g }); return out; } const q = this.out(m); out.push({ kind: 'extract', x: q.x, y: q.y, z: q.z, r: 1.6, w: 1.4, slots: 1, only: w, ref: q }); out.push({ kind: 'escort', x: w.x, y: w.y, z: w.z, r: 7, w: 1.25, slots: 3, ref: w }); out.push({ kind: 'escort', x: q.x, y: q.y, z: q.z, r: 9, w: 1, slots: 2, ref: q }); }
      else { const g = w.down && m.tags.find(q => q.owner === w); if (g) out.push({ kind: 'def', id: 'vip', x: g.x, y: g.y, z: g.z, r: 11, w: 1.4, slots: 4, ref: g }); m.sites.forEach((s, i) => out.push({ kind: V.at === i ? 'escort' : 'def', id: s.id, x: s.x, y: s.y, z: s.z, r: V.at === i ? 2.5 : 11, w: V.at === i ? 2.4 : .9, slots: V.at === i ? 5 : 3, ref: s })); }
      return out;
    },
  },

  // Straight elimination. If both squads sit still, a flag opens in the middle.
  lts: {
    ...rounds, id: 'lts', name: 'Last Squad', short: 'LST', brief: 'One life, no objective. Wipe them out. A flag opens mid map if the clock runs low.', secs: 75,
    setupRound(m) { m.bomb = null; m.sites = []; m.flags = []; },
    live(m, dt) {
      const al = this.alive(m); if (!al[0] && !al[1]) return this.end(m, -1, 'Nobody left'); if (!al[0]) return this.end(m, 1, 'Enemy squad wiped out'); if (!al[1]) return this.end(m, 0, 'Enemy squad wiped out');
      if (!m.flags.length) { if (m.time > m.roundEnd) { const f = m.map.flags[1]; m.flags = [{ ...f, id: 'OT', owner: -1, prog: 0, by: -1, tac: m.nav.tacAt(f.x, f.y, f.z), contested: false, n: [0, 0] }]; m.otEnd = m.time + 45; m.roundEnd = m.otEnd; m.ev('overtime'); m.say(0, 'overtime'); m.say(1, 'overtime'); } return; }
      const f = m.flags[0], n = [0, 0]; for (const s of m.soldiers) if (s.alive && Math.abs(s.y - f.y) < 2 && dist2(s.x, s.z, f.x, f.z) < 3.2) n[s.team]++; f.n = n; f.contested = n[0] > 0 && n[1] > 0; const t = f.contested ? -1 : n[0] ? 0 : n[1] ? 1 : -1; if (t >= 0) { if (f.by !== t) { f.by = t; f.prog = 0; } f.prog += dt / 4; if (f.prog >= 1) return this.end(m, t, 'Overtime flag taken'); } else if (!f.contested) f.prog = Math.max(0, f.prog - dt * .3);
      if (m.time > m.otEnd) this.end(m, al[0] === al[1] ? -1 : al[0] > al[1] ? 0 : 1, 'Time ran out');
    },
    objectives(m, t) { const f = m.flags?.[0]; return f && m.rs === 'live' ? [{ kind: 'cap', id: 'OT', x: f.x, y: f.y, z: f.z, r: 2.4, w: 1.7, slots: 3, ref: f }, { kind: 'escort', x: f.x, y: f.y, z: f.z, r: 9, w: 1.2, slots: 4, ref: m.map.flags[1] }] : []; },
  },

  boogey: {
    ...base, id: 'boogey', name: 'Boogeyman', short: 'BOO', limit: 99, time: 900, delay: 0, rounds: true, bonus: true, brief: 'One killer with a knife. Everyone else runs and hides. No respawns. The last one standing gets a blade.',
    init(m) { m.tags = []; m.round = 0; m.maxRounds = m.o.rounds || 4; m.turns = m.rng.shuffle(m.soldiers.slice()); const P = m.soldiers.filter(s => s.human); if (P.length > 1) m.turns = [...m.rng.shuffle(P), ...m.turns.filter(s => !s.human)]; else if (P.length) { m.turns = m.turns.filter(s => s !== P[0]); m.turns.splice(m.o.killerFirst ? 0 : m.rng.int(1, m.maxRounds - 1), 0, P[0]); } m.rs = 'live'; m.roundEnd = 1e9; m.killer = null; m.last = null; },
    setup(m) { // called at the start of every round: pick the killer, strip the guns
      m.killer = m.turns[m.round % m.turns.length]; m.round++; m.last = null; m.rs = 'live';
      for (const s of m.soldiers) { s.team = s === m.killer ? 1 : 0; s.setLoadout({ primary: s === m.killer ? 'blade' : 'hands', att: [], secondary: null, att2: [], lethal: 'none', tactical: 'none', wild: [], perks: ['fleet', 'endurance'], pack: 'assault' }); s.ready.length = 0; }
      m.holdT = m.preT + 20; m.roundEnd = m.holdT + (m.killer.bot ? 165 : 210); m.tick10 = m.holdT + 10;
    },
    hold(m, s) { return s === m.killer && m.time < m.holdT; },
    speed(s, m) { return s === m.killer ? (m.last ? 1.0 : 1.1) : s === m.last ? 1.03 : 1; },
    canRespawn() { return false; },
    onKill(m, v, a) { if (a === m.killer) m.award(a, 50, 'Found one'); },
    step(m) {
      const end = (t, why) => { if (m.rs !== 'live') return; m.rs = 'over'; m.score[t]++; m.nextRound = m.time + 5; m.ev('round', t, why); };
      if (m.rs === 'over') { if (m.time > m.nextRound) { if (m.round >= m.maxRounds) return m.finish(); m.resetRound(); } return; }
      const hid = m.soldiers.filter(s => s !== m.killer && s.alive); if (!m.killer.alive) { return end(0, 'The killer is dead'); } if (!hid.length) { m.award(m.killer, 300, 'Nobody left'); return end(1, 'Nobody made it'); }
      if (hid.length === 1 && !m.last) { const s = m.last = hid[0]; s.setLoadout({ primary: 'blade', att: [], secondary: null, att2: [], lethal: 'none', tactical: 'none', wild: [], perks: ['fleet', 'endurance'], pack: 'assault' }); s.raiseT = .6; m.roundEnd = Math.max(m.roundEnd, m.time + 60); m.ev('last', s); m.award(s, 200, 'Last one standing'); }
      if (m.time > m.tick10) { m.tick10 += 10; for (const s of hid) m.award(s, 10, 'Still breathing'); }
      if (m.time > m.roundEnd) { for (const s of hid) m.award(s, 150, 'Survived'); end(0, 'Time ran out'); }
    },
  },
};
function tags(m, take) {
  for (let i = m.tags.length - 1; i >= 0; i--) { const g = m.tags[i]; if (m.time - g.t > (m.mode.rounds ? 999 : 45)) { m.tags.splice(i, 1); continue; } if (m.time - g.t < .4) continue; for (const s of m.soldiers) if (s.alive && Math.abs(s.y - g.y) < 1.5 && dist2(s.x, s.z, g.x, g.z) < 1.15) { m.tags.splice(i, 1); take(s, g); break; } }
}
// Checklist order for matchmaking: one life modes first, and ticked by default.
export const PLAYLIST = ['sd', 'sr', 'cyber', 'vip', 'lts', 'ctf', 'hq', 'oneflag', 'tdm', 'dom', 'kc', 'redline'];
export const DEFAULT_MODES = ['sd', 'sr', 'cyber', 'vip', 'lts'];
