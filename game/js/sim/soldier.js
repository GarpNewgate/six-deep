// One soldier: movement, stance, aim offsets, guns and actions. Human and bots drive the same `in` controls, so nobody gets special physics.
import { clamp, damp, DEG, smooth, wrap } from './util.js';
import { STEP, BULLET, MATS } from './world.js';
import { resolveGun, HEAVY, SUIT, FIRM, LETHALS, TACTICALS, SPECIALIST_ORDER, heroOf, TOUGH, FIELD } from './data.js'; import { spring, aimed } from './heroes.js'; import { MEDS, patch, leads } from './recruits.js'; import { act, controls, body as closeBody, busy as inMove, loose, heading } from './cqc.js'; import { against, lean, rests } from './cover.js'; import { gait9 } from './xmove.js';

const lerp1 = (a, b, k) => a + (b - a) * k;
export const ELBOWS = .44, EYE = [1.62, 1.06, 0.34], HEIGHT = [1.8, 1.27, 0.55], RADIUS = 0.34, LOW = .16; // how far the muzzle sits under the eye
const ahead = s => { const x = -Math.sin(s.face), z = -Math.cos(s.face), w = s.match.world; if (w.ray(s.x, s.y + .7, s.z, x, 0, z, 1.1, STEP)) return true; for (const d of [.4, .6, .8]) { const t = w.floor(s.x + x * d, s.y, s.z + z * d, .05, .9) - s.y; if (t > .44 && t < .9) return true; } return false; }; /* knee high counts too: too high for a step, too low to be caught by the look ahead */
export const RUN = 5.0, SPRINT = 7.15, JOG = 5.0;
const GRAV = 16, JUMP = 5.35;

export class Soldier {
  constructor(match, id, team, def, human) {
    Object.assign(this, { match, id, team, def, human, name: def.name, bot: null });
    this.x = this.z = 0; this.y = 0; this.vx = this.vy = this.vz = 0; this.yaw = this.pitch = 0; this.kp = this.ky = this.rp = this.ry = 0;
    this.in = { mx: 0, mz: 0, fire: false, ads: false, jump: false, want: 0, slide: false, sprint: false, reload: false, swap: false, alt: false, melee: false, lethal: false, tactical: false, use: false, hold: false, rest: false };
    this.prev = {}; this.alive = false; this.respawnAt = 0; this.deathT = -99;
    this.st = { kills: 0, deaths: 0, assists: 0, score: 0, caps: 0, tags: 0, shots: 0, hits: 0, heads: 0, best: 0, plants: 0 };
    this.life = 0; this.supportCount = 0; this.ready = []; this.earned = 0; this.multi = 0; this.multiT = -9; this.lastKiller = null; this.spawnT = 0;
    this.setLoadout(def.loadout);
  }
  setLoadout(lo) {
    if (this.locked) { this.ownLo = lo; return; } // the VIP keeps the VIP's kit, a new class waits for the next round
    this.lo = lo; this.basePerks = new Set(lo.perks); this.resetGuns();
  }
  resetGuns() {
    const lo = this.lo; this.perks = new Set(this.basePerks); this.hero = this.kind ? null : heroOf(lo); this.ninja = this.hero === 'blade'; this.vE = this.xS = undefined; this.xOn = false; this.xP = 0; this.marks = null; this.armT = null; if (!this.match?.mode?.coop) this.cqc = !!this.hero || this.kind === 'general' || this.match?.o?.fight === 'cqc' && this.match.o.mode !== 'boogey' && !this.match.big;
    this.guns = lo.arms ? lo.arms.map(a => this.mk(a.id, a.att)) : [this.mk(lo.primary, lo.att)]; if (lo.secondary && !lo.arms) this.guns.push(this.mk(lo.secondary, lo.att2 || []));
    this.cur = 0; this.nLethal = LETHALS[lo.lethal].count * (lo.wild?.includes('danger') ? 2 : 1); this.nTac = TACTICALS[lo.tactical].count * (lo.wild?.includes('tactician') ? 2 : 1);
    if (this.ninja) this.nLethal = 4; this.updateSpeed();
  }
  mk(id, att) { const g = resolveGun(id, att, this.perks), G = { g, att, mag: g.mag, spare: g.spare, ...(g.akimbo ? { magL: g.mag } : {}) }; if (g.alt && !this.noAlt) { const h = resolveGun(g.alt, att, this.perks); G.alt = { g: h, mag: h.mag, spare: h.spare }; if (this.lo.a2 && id === this.lo.primary) this.flip(G); } return G; }
  flip(G) { const a = G.alt; G.alt = { g: G.g, mag: G.mag, spare: G.spare }; G.g = a.g; G.mag = a.mag; G.spare = a.spare; }
  addPerk(p) { if (!p || this.perks.has(p)) return; this.perks.add(p); for (const s of this.guns) { s.g = resolveGun(s.g.id, s.att, this.perks); if (s.alt) s.alt.g = resolveGun(s.alt.g.id, s.att, this.perks); } this.updateSpeed(); }
  // whoever fights up close runs quickly and never sprints
  // where the body points. Close combat in third person lets it differ from where the eyes look
  get face() { return this.head ?? this.yaw; }
  get runs() { return this.cqc && !this.ninja; }
  // two of them come from a later war: they sprint like everybody else
  get dashes() { return this.hero === 'xeno' || this.hero === 'hush' || this.hero === 'alligator'; }
  updateSpeed() { const h = this.perks.has('heavy'); this.fleet = (this.perks.has('fleet') && !h ? 1.07 : 1) * (h ? HEAVY.move : this.suit ? SUIT.move : 1) * (this.ninja ? 1.16 : 1) * (this.hero === 'hush' ? 1.08 : 1) * (this.match && this.raU > this.match.time ? 1.08 : 1) * (this.boost || 1); const M = this.match; this.maxHp = this.baseHp || (this.hero && TOUGH[this.hero] && M && !M.mode?.coop ? Math.round(TOUGH[this.hero] * (M.big ? FIELD : 1)) : h ? HEAVY.hp : this.suit ? SUIT.hp : 100) * (this.heart && this.hero ? 2 : 1) * (this.hero && !this.kind && M?.mode?.id === 'survival' ? FIRM : 1); this.hp = Math.min(this.hp ?? 100, this.maxHp); }
  get gun() { return this.guns[this.cur]; }
  get g() { return this.guns[this.cur].g; }
  get aimYaw() { return this.yaw + this.ky; }
  get aimPitch() { return clamp(this.pitch + this.kp, -1.5, 1.5); }
  get eyeY() { return this.y + this.eye; }

  spawn(x, y, z, yaw, now) {
    Object.assign(this, { x, y, z, yaw, pitch: 0, vx: 0, vy: 0, vz: 0, kp: 0, ky: 0, rp: 0, ry: 0, arc: 0, hexT: 0, cloak: 0, vOn: false, alive: true, hp: 100, armor: 0, eye: EYE[0], stance: 0, slideT: 0, mantle: null, grounded: true, sprinting: false, sprintLeft: 4.5, sprintOutT: 0, ads: 0, fireT: 0, burstLeft: 0, burstWait: 0, bloom: 0, reloadT: 0, reloadLen: 0, reloadEmpty: false, raiseT: .35, meleeT: 0, meleeHit: false, throwT: 0, throwing: null, cook: 0, hurtT: -99, flashT: 0, stunT: 0, stepAcc: 0, lean: 0, spawnT: now, dmgBy: new Map(), useT: 0, flinch: 0, slideCool: 0, moving: 0, airT: 0, tagged: false, swayT: Math.random() * 9, holdT: 0, planting: false, lastShotT: -99, prone: 0, viewY: y, mount: null, back: null, wall: null, idT: 0, canMount: null, cq: null, mP: 0, hP: 0, chk: false, chT: 0, chN: 0 });
    this.head = undefined; this.xo = this.xDg = null; this.in.want = 0; this.life = 0; this.specGiven = 0; if (this.nextLo) { this.setLoadout(this.nextLo); this.nextLo = null; } this.hp = this.maxHp; this.resetGuns(); this.hitDirT = -9;
  }

  step(dt) {
    if (!this.alive) return;
    const i = this.in, p = this.prev, m = this.match, w = m.world, now = m.time;
    const press = k => i[k] && !p[k];
    const locked = m.frozen || !!m.mode.hold?.(m, this);
    if (this.g.hands && this.hero !== 'xeno') i.melee = i.fire = i.ads = false; else if (this.g.blade && !this.g.sword) { if (i.fire) i.melee = true; i.fire = i.ads = false; }
    if (m.mode.noguns && m.mode.holding(m, this)) { if (i.swap && !p.swap && !locked) m.toss(this); if (i.fire) i.melee = true; i.fire = i.ads = i.swap = i.alt = i.reload = i.lethal = i.tactical = false; this.reloadT = 0; this.raiseT = Math.max(this.raiseT, .3); }
    // --- timers
    this.fireT -= dt; this.raiseT -= dt; this.slideCool -= dt; this.flashT = Math.max(0, this.flashT - dt); this.stunT = Math.max(0, this.stunT - dt); this.sprintOutT -= dt;
    const Q = m.rules; if (now - this.hurtT > (this.perks.has('medic') ? 2.8 : 4.8) * (Q?.regenWait || 1) && this.hp < this.maxHp && !this.kind && !this.down) this.hp = Math.min(this.maxHp, this.hp + dt * 70 * (Q?.regen || 1)); if (this.down) { i.want = 2; i.sprint = i.jump = i.slide = i.melee = i.lethal = i.tactical = i.swap = i.alt = false; }
    const g = this.g, stun = this.stunT > 0 ? .5 : 1;
    // --- The Medium is in their head
    if (this.hexT > now) { this.yaw += Math.sin(now * 4.3 + this.id) * 1.5 * dt; this.pitch += Math.cos(now * 3.1) * .7 * dt; }
    // --- close combat
    if (this.pinT > m.time) { i.mx = i.mz = 0; i.jump = i.sprint = i.slide = false; if (this.g.sword && i.fire) this.pinT = 0; }
    this.mine = true; this.tp = !!(this.cqc && m.close && (this.bot || i.tp)); if (this.tp) this.head ??= this.yaw;
    if (m.close) { controls(this, locked, dt); if (this.cq && inMove(this) && !this.mantle) { closeBody(this, dt); return; } if (this.cq && this.ads < .3) i.fire = false; }
    // --- mantle
    if (this.mantle) {
      const q = this.mantle; q.t += dt; const t = clamp(q.t / q.dur, 0, 1), up = smooth(Math.min(1, t * 1.55)), fw = smooth(clamp((t - .35) / .65, 0, 1));
      this.y = q.y0 + (q.y1 - q.y0) * up; this.x = q.x0 + (q.x1 - q.x0) * fw; this.z = q.z0 + (q.z1 - q.z0) * fw; this.ads = Math.max(0, this.ads - dt * 6);
      if (t >= 1) { this.mantle = null; this.vx = q.dx * 2.6; this.vz = q.dz * 2.6; this.vy = 0; this.grounded = true; this.raiseT = Math.max(this.raiseT, .12); }
      this.viewY = this.y; this.eye = damp(this.eye, EYE[this.stance], 10, dt); this.common(dt); return;
    }
    if (this.hero === 'xeno' && this.tp && !this.down) { gait9(this, dt, press, locked); return; }
    if (this.wall && !this.wall.net && against(this, dt, press, locked)) return; if (this.bot && this.tp && this.runs && !this.wall && !this.cq && !this.foe) rests(this, dt);
    if (this.mount) this.resting(dt, i, press, locked); else if (this.back) this.stepBack(dt, i);
    // --- stance
    if (i.slide && this.runs && this.grounded && !locked && this.slideCool <= 0 && Math.hypot(i.mx, i.mz) > .4 && act(m, this, this.stance === 2 ? 'log' : this.ads > .3 && i.mz < -.5 ? 'hop' : 'roll', this.stance === 2 ? Math.sign(i.mx) : i.mx, this.stance === 2 ? 0 : i.mz)) { this.slideCool = this.stance === 2 ? .5 : 1; i.slide = false; if (this.cq) { closeBody(this, dt); return; } }
    if (i.slide && (this.sprinting || this.ninja && this.tp && this.moving > 6) && this.grounded && this.slideCool <= 0 && !locked) { this.slideT = .78; this.slideCool = 1.1; const s = Math.hypot(this.vx, this.vz) || 1, v = 8.7 * this.fleet; this.vx *= v / s; this.vz *= v / s; this.stance = 1; i.want = 1; this.sprinting = false; this.sprintOutT = g.sprintOut * .6; m.ev('slide', this); m.noise(this, 12, 'slide'); }
    i.slide = false;
    if (this.slideT <= 0 && i.want !== this.stance) { if (i.want > this.stance || this.y + HEIGHT[i.want] <= w.ceiling(this.x, this.y + HEIGHT[this.stance], this.z, .28)) { this.stance = i.want; m.ev('stance', this); } }
    const eyeT = this.mount ? this.mount.eye : this.slideT > 0 ? .86 : this.down ? ELBOWS : EYE[this.stance]; this.eye = damp(this.eye, eyeT, this.stance === 2 ? 7 : 11, dt); this.prone = damp(this.prone, this.stance === 2 ? 1 : 0, 9, dt);
    const h = HEIGHT[this.stance];
    // --- wish
    let mx = locked ? 0 : i.mx, mz = locked ? 0 : i.mz; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const busy = this.meleeT > 0 || this.throwing || i.fire || i.ads || this.planting;
    const free = loose(this), canSprint = i.sprint && (!this.runs || this.dashes) && !(this.ninja && this.tp) && (free && this.dashes ? ml > .55 : mz > .55 && Math.abs(mx) < .75) && !busy && this.stunT <= 0 && this.slideT <= 0 && this.grounded | this.sprinting;
    if (canSprint && (this.sprinting || this.sprintLeft > .4)) { if (!this.sprinting && this.stance) { i.want = 0; } if (this.stance === 0) this.sprinting = true; } else if (this.sprinting) { this.sprinting = false; this.sprintOutT = g.sprintOut; }
    if (this.sprinting) { if (!this.perks.has('endurance') && !this.hero && !m.rules?.sprint) this.sprintLeft -= dt; if (this.sprintLeft <= 0) { this.sprinting = false; this.sprintOutT = g.sprintOut; } } else this.sprintLeft = Math.min(4.5, this.sprintLeft + dt * 1.1);
    let sp = this.sprinting ? SPRINT * (this.hero === 'hush' ? this.vOn ? 1.5 : 1.25 : 1) : this.runs ? JOG : this.ninja && this.tp ? 6.7 : RUN; if (this.hero === 'xeno') sp = this.sprinting ? 8.9 : this.xOn ? 2.6 : 5.6; sp *= g.move * this.fleet * stun * m.mode.speed(this, m);
    if (leads(this)) sp *= this.stance === 1 ? 1.4 : this.stance === 2 && !this.down && !this.bot ? 0 : 1.08; if (this.stance === 1) sp *= .5; else if (this.stance === 2) sp *= this.down ? .27 : .2; /* the Commander never sprints, moves well in a crouch, and not at all on his stomach */
    sp *= 1 - this.ads * (1 - (this.stance ? Math.min(1, g.adsMove * 1.4) : g.adsMove)); if (mz < 0 && !free) sp *= .88; if (this.cq) sp *= this.cq.on & 14 ? 0 : this.perks.has('stalk') ? .72 : .46; if (this.planting) sp = 0; if (this.stepT > now && this.runs && this.tp) sp *= .12; /* both feet are still in that blow */
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), push = Math.min(1, ml); let wx = (-sy * mz + cy * mx) * sp, wz = (-cy * mz - sy * mx) * sp;
    if (free) { // the body turns into the stick and runs where it points: the same speed all around, a short arc for a turn, a slow step for turning right round. Half a stick walks
      if (push > .12) { const e = wrap(Math.atan2(-wx, -wz) - this.head), v = Math.hypot(this.vx, this.vz), r = (this.stance === 2 ? 2.4 : this.bot ? 17 : 14 - Math.min(1, v / 6) * 5) * dt; this.head = wrap(this.head + clamp(e, -r, r)); const l = Math.abs(e) - Math.min(r, Math.abs(e)), g = this.bot ? Math.max(.55, Math.cos(l)) : .16 + .84 * Math.max(0, .5 + .5 * Math.cos(l)) ** 1.5, a = this.bot ? push : push < .6 ? push * .7 : .42 + Math.min(1, (push - .6) / .32) * .58; wx = -Math.sin(this.head) * sp * a * g; wz = -Math.cos(this.head) * sp * a * g; } else wx = wz = 0;
    }
    if (this.slideT > 0) {
      this.slideT -= dt; const k = Math.exp(-dt * 1.75); this.vx = this.vx * k + wx * dt * 1.2; this.vz = this.vz * k + wz * dt * 1.2;
      if (this.slideT <= 0 && i.sprint && mz > .6) i.want = 0;
    } else if (this.grounded) { const a = 1 - Math.exp(-dt * (free ? Math.hypot(wx, wz) > .1 ? 9 : 10 : Math.hypot(wx, wz) > .1 ? 12 : 14)); this.vx += (wx - this.vx) * a; this.vz += (wz - this.vz) * a; }
    else if (!this.arc) { const a = 1 - Math.exp(-dt * 1.7); if (ml > .1) { this.vx += (wx - this.vx) * a; this.vz += (wz - this.vz) * a; } }
    // --- jump and mantle
    if (press('jump') && !locked && !this.planting) {
      if (this.tryMantle(free ? push > .1 : mz > .1)) { this.save(); this.common(dt); return; }
      { const p9 = push > .3, dx = p9 ? -sy * mz + cy * mx : -Math.sin(this.face), dz = p9 ? -cy * mz - sy * mx : -Math.cos(this.face), l = Math.hypot(dx, dz) || 1; if (free && !(this.jumpLock > now) && this.ads < .3 && (p9 || !this.stance) && lean(this, dx / l, dz / l)) { this.jumpLock = now + .3; this.save(); this.common(dt); return; } }
      if (this.stance === 2) i.want = 1; else if (this.stance === 1 && this.slideT <= 0) i.want = 0;
      else if (this.grounded && !(this.jumpLock > now) && !(leads(this) && !this.bot && !ahead(this)) && !(this.ninja && !free && mz < -.5 && m.close && act(m, this, 'flip'))) { if (!((this.hero === 'hush' || this.hero === 'xeno') && spring(m, this, free ? wx : -sy * mz + cy * mx, free ? wz : -cy * mz - sy * mx))) this.vy = m.dead ? JUMP : this.ninja ? 8.1 : this.hero === 'hush' ? 8.8 : this.hero === 'xeno' ? 8.3 : JUMP; this.grounded = false; this.slideT = 0; if (this.stance) { this.stance = 0; i.want = 0; } this.jumpLock = now + .45; m.ev('jump', this); }
    } else if (i.jump && !this.grounded && (free ? push : mz) > .3 && this.vy < 3 && this.tryMantle(true)) { this.save(); this.common(dt); return; }
    this.travel(dt, press, locked);
  }
  // --- move: what the legs wanted meets the world
  travel(dt, press, locked) {
    const m = this.match, w = m.world, now = m.time, h = HEIGHT[this.stance];
    const ox = this.x, oz = this.z, oy = this.y;
    const n = Math.max(1, Math.ceil(Math.hypot(this.vx, this.vz) * dt / .2));
    for (let k = 0; k < n; k++) { this.x += this.vx * dt / n; this.z += this.vz * dt / n; w.push(this, RADIUS, h, this.grounded ? STEP : .12); } if (m.stores) for (const q of m.stores) { const dx = this.x - q.x, dz = this.z - q.z, d = Math.hypot(dx, dz); if (d < .8 && d > 1e-4 && Math.abs(q.y - this.y) < 1.2) { this.x += dx / d * (.8 - d); this.z += dz / d * (.8 - d); } }
    for (const o of m.soldiers) if (o !== this && o.alive && Math.abs(o.y - this.y) < 1.2 && !(this.cq && this.cq.o === o || o.cq?.k === 'thrown') && !(o.team === this.team && (this.slip > m.time || o.slip > m.time))) { const dx = this.x - o.x, dz = this.z - o.z, d = dx * dx + dz * dz; if (d < .36 && d > 1e-6) { const q = Math.sqrt(d), k = (.6 - q) * Math.min(1, dt * 9); this.x += dx / q * k; this.z += dz / q * k; } }
    this.x = clamp(this.x, w.minX + 3.3, w.maxX - 3.3); this.z = clamp(this.z, w.minZ + 3.3, w.maxZ - 3.3);
    if (dt > 0) { const rx = (this.x - ox) / dt, rz = (this.z - oz) / dt; if (this.grounded && this.slideT <= 0) { if (Math.abs(rx) < Math.abs(this.vx)) this.vx = rx; if (Math.abs(rz) < Math.abs(this.vz)) this.vz = rz; } }
    const f = w.floor(this.x, this.y, this.z, .2, this.grounded ? STEP : .12);
    if (this.grounded) { if (f >= this.y - STEP) { this.y = f; this.vy = 0; } else { this.grounded = false; this.vy = 0; } }
    if (!this.grounded) {
      this.airT += dt; this.vy -= (this.arc || GRAV) * dt; let ny = this.y + this.vy * dt;
      if (this.vy > 0) { const c = w.ceiling(this.x, this.y + h - .1, this.z); if (ny + h > c) { ny = c - h; this.vy = 0; } }
      if (ny <= f && this.vy <= 0) {
        const v = -this.vy; this.y = f; this.grounded = true; this.vy = 0; this.airT = 0; this.arc = 0; m.ev('land', this, v); m.noise(this, 6 + v, 'land');
        if (v > 10.5 && !this.hero && !this.hops) m.damage(this, null, (v - 10.5) * 26, 'fall'); if (!this.alive) return;
        this.landDip = Math.min(1, v / 9);
      } else this.y = ny;
    }
    this.viewY = this.grounded ? damp(this.viewY, this.y, 16, dt) : this.y; if (Math.abs(this.viewY - this.y) > .6) this.viewY = this.y;
    // --- footsteps
    const v = Math.hypot(this.vx, this.vz); this.moving = v;
    if (this.grounded && this.slideT <= 0 && v > .6) { this.stepAcc += Math.hypot(this.x - ox, this.z - oz) / (this.hero === 'xeno' && this.tp ? this.sprinting ? 2.7 : .86 : this.sprinting ? 2.05 : this.stance ? 1.3 : 1.65); if (this.stepAcc > 1) { this.stepAcc -= 1; m.footstep(this); } }
    this.actions(dt, press, locked); if (this.human) { this.bkT = (this.bkT || 0) - dt; if (this.bkT <= 0) { this.bkT = .06; this.stuckGun = this.blockedAt(); } } this.save(); this.common(dt);
  }
  save() { Object.assign(this.prev, this.in); }

  // The gun sits lower than the eye. Peeking over something with only the eyes means the shot goes into it.
  blockedAt(yaw = this.aimYaw, pitch = this.aimPitch) {
    if (this.mount || this.prone > .5) return false; const w = this.match.world, cp = Math.cos(pitch), dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp, h = w.ray(this.x, this.eyeY - LOW, this.z, dx, dy, dz, 1.4, BULLET); if (!h || !h.box || (MATS[h.box.mat]?.pen ?? 200) < 30) return false;
    const t = h.t, e = w.ray(this.x, this.eyeY, this.z, dx, dy, dz, t + .3, BULLET); return !(e && e.t < t + .25);
  }

  // ---------- resting the gun on a ledge or against a corner ----------
  findMount() {
    if (!this.grounded || this.mantle || this.slideT > 0 || this.stance === 2 || this.down || this.g.hands || this.g.blade || this.g.noads || this.g.shield) return null; const w = this.match.world, fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = -fz, rz = fx, X = this.x, Y = this.y, Z = this.z, E = EYE[this.stance], open = (x, y, z, d) => w.clear(x, y, z, x + fx * d, y, z + fz * d, BULLET);
    for (let d = .4; d < .95; d += .12) {
      const h = w.ray(X + fx * d, Y + E + .22, Z + fz * d, 0, -1, 0, .86, BULLET); if (!h || !h.box) continue; const top = Y + E + .22 - h.t, ey = clamp(top + .2, Y + E - .3, Y + E + .22); if (top > Y + E + .02 || ey < top + .13 || ey > top + .5) continue; if (!open(X, ey, Z, 2) || w.ceiling(X, Y + E, Z, .1) < ey + .12) continue; return { k: 'ledge', eye: ey - Y, x: X, z: Z };
    }
    const y = Y + E, ahead = !open(X, y, Z, 1.15);
    for (const s of [1, -1]) {
      if (!ahead) { if (open(X, y, Z, 2) && !open(X - rx * s * .45, y, Z - rz * s * .45, 1) && !open(X - rx * s * .45, y - .4, Z - rz * s * .45, 1)) return { k: 'corner', s, eye: E, x: X, z: Z }; continue; }
      for (let o = .12; o <= .56; o += .11) { const x = X + rx * s * o, z = Z + rz * s * o; if (open(x, y, z, 2.2) && open(x - rx * s * .06, y, z - rz * s * .06, 2) && w.free(x, Y + .5, z, RADIUS - .06, 1)) return { k: 'corner', s, eye: E, x, z }; }
    }
    return null;
  }
  tryMount() { const q = this.findMount(); if (!q) return false; this.mount = { ...q, x0: this.x, z0: this.z, yaw: this.yaw, st: this.stance, off: 0, mv: 0 }; this.back = this.canMount = null; this.vx = this.vz = 0; this.match.ev('stance', this); return true; }
  unmount() { const q = this.mount; this.mount = null; if (q && q.k === 'corner' && !q.net && Math.hypot(q.x - q.x0, q.z - q.z0) > .05) this.back = { x: q.x0, z: q.z0, t: .3 }; }
  resting(dt, i, press, locked) {
    const q = this.mount, w = this.match.world; q.off = i.ads || this.reloadT > 0 ? 0 : q.off + dt; q.mv = Math.hypot(i.mx, i.mz) > .5 ? q.mv + dt : 0;
    if (q.net || locked || !this.grounded || this.down || this.throwing || this.slideT > 0 || i.want !== q.st || press('jump') || q.off > .15 || q.mv > .12 || Math.hypot(this.x - q.x0, this.z - q.z0) > .9) { this.unmount(); return; }
    i.mx = i.mz = 0; i.sprint = false; const k = 1 - Math.exp(-dt * 13); this.x += (q.x - this.x) * k; this.z += (q.z - this.z) * k; w.push(this, RADIUS, HEIGHT[this.stance], STEP); this.yaw = q.yaw + clamp(wrap(this.yaw - q.yaw), -1.05, 1.05); this.pitch = clamp(this.pitch, q.k === 'ledge' ? -.42 : -.8, .6);
  }
  stepBack(dt, i) { const q = this.back; q.t -= dt; if (q.t <= 0 || Math.hypot(i.mx, i.mz) > .5 || !this.grounded) { this.back = null; return; } const k = 1 - Math.exp(-dt * 13); this.x += (q.x - this.x) * k; this.z += (q.z - this.z) * k; this.match.world.push(this, RADIUS, HEIGHT[this.stance], STEP); }

  tryMantle(fwd) {
    if (!fwd || this.stance === 2) return false; const w = this.match.world, dx = -Math.sin(this.face), dz = -Math.cos(this.face), h = HEIGHT[1];
    let ledge = -1; for (let d = .45; d <= .85; d += .2) { const top = w.floor(this.x + dx * d, this.y, this.z + dz * d, .05, this.grounded ? 2.0 : 1.75); if (top > this.y + (this.grounded ? .62 : .3)) { ledge = top; break; } }
    if (ledge < 0) return false; const tx = this.x + dx * .82, tz = this.z + dz * .82;
    if (!w.free(tx, ledge + .03, tz, .24, h) || w.ceiling(this.x, this.y + 1, this.z, .2) < ledge + h) {
      // too thin to stand on: vault over it when the far side is open
      const fx = this.x + dx * 1.15, fz = this.z + dz * 1.15; if (ledge - this.y > 1.4 || !w.free(fx, ledge + .03, fz, .3, h)) return false;
    }
    const up = ledge - this.y; this.mantle = { t: 0, dur: .3 + up * .2, x0: this.x, y0: this.y, z0: this.z, x1: tx, y1: ledge + .01, z1: tz, dx, dz, up };
    this.sprinting = false; this.slideT = 0; this.arc = 0; this.cancelReload(); this.match.ev('mantle', this); this.match.noise(this, 9, 'mantle'); return true;
  }
  cancelReload() { this.reloadT = 0; }

  actions(dt, press, locked) {
    const i = this.in, p0 = this.prev, m = this.match, G = this.gun, g = G.g;
    // aiming next to a ledge or a corner, the melee button rests the gun on it instead
    if (this.human) { if (this.ads > .5 && !this.mount && this.meleeT <= 0) { this.mntT = (this.mntT || 0) - dt; if (this.mntT <= 0) { this.mntT = .1; this.canMount = this.findMount(); } } else this.canMount = null; }
    if (i.melee && !p0.melee && !locked && this.meleeT <= 0 && !this.throwing && (this.mount || this.ads > .5 && !(this.bot && !i.rest)) && !m.meleeTarget(this)) { if (this.mount) { this.unmount(); return this.aimState(dt, i.ads); } if (this.tryMount()) return this.aimState(dt, true); if (i.rest) { i.melee = false; return this.aimState(dt, true); } }
    // melee
    if (this.meleeT > 0) { this.meleeT -= dt; if (!this.meleeHit && this.meleeT < .5) { this.meleeHit = true; m.melee(this); } if (this.lunge) { const l = this.lunge, k = Math.min(1, dt * 14); this.x += (l.x - this.x) * k * .8; this.z += (l.z - this.z) * k * .8; m.world.push(this, RADIUS, 1.6, STEP); if (this.meleeT < .42) this.lunge = null; } return this.aimState(dt, false); }
    if (press('melee') && !locked && !this.throwing) { this.meleeT = .68; this.meleeHit = false; this.cancelReload(); this.sprinting = false; const t = m.meleeTarget(this); this.lunge = t ? { x: t.x - (t.x - this.x) * .55, z: t.z - (t.z - this.z) * .55 } : null; m.ev('melee', this); return; }
    // throwing
    if (this.throwing) {
      const t = this.throwing, M = MEDS[t.kind]; t.t += dt; const held = i[t.slot]; if (M) { if (!t.out && t.t > M.at) { t.out = true; patch(m, this, t.kind); m.ev('patch', this, t.kind); } if (t.t > M.d) { this.throwing = null; this.raiseT = .28; } return this.aimState(dt, false); }
      if (t.kind === 'frag' && t.t > .3) { t.cook += dt; if (t.cook > 3.4) { m.throwItem(this, t.kind, 0, t.cook); this.throwing = null; this.raiseT = .4; } }
      if (this.throwing && !held && t.t > (t.kind === 'mine' || t.kind === 'trophy' ? .5 : .3) && !t.out) { t.out = true; m.throwItem(this, t.kind, 1, t.cook); t.t = 9; this.throwing = null; this.raiseT = .42; }
      return this.aimState(dt, false);
    }
    for (const slot of ['lethal', 'tactical']) if (press(slot) && !locked && this.raiseT < .1 && !this.planting) { const kind = this.lo[slot], n = slot === 'lethal' ? this.nLethal : this.nTac; if (n > 0) { if (slot === 'lethal') this.nLethal--; else this.nTac--; this.throwing = { slot, kind, t: 0, cook: 0 }; this.cancelReload(); this.sprinting = false; m.ev('windup', this, kind); return; } }
    // swap
    if (press('swap') && this.guns.length > 1 && !locked) { this.cur ^= 1; this.raiseT = this.g.swap; this.cancelReload(); this.ads *= .3; this.burstLeft = 0; m.ev('swap', this); return this.aimState(dt, false); }
    if (press('alt') && G.alt && !locked && this.raiseT <= .05) { this.flip(G); this.raiseT = .85 * (this.perks.has('hands') ? .67 : 1); this.cancelReload(); this.ads *= .3; this.burstLeft = 0; this.queued = 0; m.ev('alt', this); return this.aimState(dt, false); }
    // reload
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) { const n = Math.min(g.mag - G.mag, G.spare); G.mag += n; G.spare -= n; if (g.akimbo) { const l = Math.min(g.mag - G.magL, G.spare); G.magL += l; G.spare -= l; } m.ev('reloaded', this); }
      else if (press('fire') && G.mag > 0 && !locked) this.cancelReload();
    } else if (((press('reload') && !this.useHeld) || (G.mag === 0 && !(G.magL > 0) && this.fireT <= .0 && !i.fire)) && (G.mag < g.mag || G.magL < g.mag) && G.spare > 0 && this.raiseT <= 0) { this.reloadEmpty = G.mag === 0; this.reloadLen = this.reloadT = g.reload[this.reloadEmpty ? 1 : 0]; this.burstLeft = 0; m.ev('reload', this); m.noise(this, 8, 'reload'); }
    // fire
    const canFire = !locked && this.raiseT <= 0 && this.reloadT <= 0 && !this.sprinting && this.sprintOutT <= 0 && !this.planting;
    if (g.akimbo) { this.both(dt, G, g, press, canFire); return this.aimState(dt, this.runs && i.ads && !locked && this.raiseT <= .05 && this.reloadT <= 0 && !this.planting); }
    if (i.fire && G.mag === 0 && press('fire')) { m.ev('dry', this); if (G.spare > 0 && this.raiseT <= 0 && this.reloadT <= 0) { this.reloadEmpty = true; this.reloadLen = this.reloadT = g.reload[1]; m.ev('reload', this); } }
    if (g.burst) {
      if (press('fire')) this.wantBurst = true; this.burstWait -= dt;
      if (this.wantBurst && canFire && this.burstLeft === 0 && this.burstWait <= 0 && G.mag > 0) { this.burstLeft = g.burst; this.wantBurst = false; } if (!i.fire && this.burstLeft === 0) this.wantBurst = false;
      if (this.burstLeft > 0 && this.fireT <= 0 && canFire) { if (G.mag > 0) { this.shoot(G, g); this.burstLeft--; } else this.burstLeft = 0; if (this.burstLeft === 0) this.burstWait = g.burstGap; }
    } else if (g.semi) { if (press('fire')) this.queued = .12; else if (this.queued > 0) this.queued -= dt; if (this.queued > 0 && this.fireT <= 0 && canFire && G.mag > 0) { this.queued = 0; this.shoot(G, g); } }
    else { let guard = 4; while (i.fire && canFire && this.fireT <= 0 && G.mag > 0 && guard--) this.shoot(G, g); }
    this.aimState(dt, i.ads && !locked && this.raiseT <= .05 && this.sprintOutT <= g.sprintOut * .5 && this.reloadT <= 0 && !this.planting && !(g.bolt && this.fireT > g.interval * .25 && this.fireT < g.interval * .85));
  }
  // one in each hand. Shooters have a trigger for each. Whoever fights up close raises both, and the trigger takes turns, or takes both when there are two to shoot at
  both(dt, G, g, press, can) {
    const i = this.in, duo = this.marks?.length > 1, one = this.runs || this.bot, fire = i.fire, L = one ? duo && fire : i.ads; this.fireL = (this.fireL ?? 0) - dt; const now = this.match.time;
    if (fire && press('fire') && !G.mag && !(G.magL > 0)) { this.match.ev('dry', this); if (G.spare > 0 && this.raiseT <= 0 && this.reloadT <= 0) { this.reloadEmpty = true; this.reloadLen = this.reloadT = g.reload[1]; this.match.ev('reload', this); } return; }
    if (g.semi) { if (press('fire')) this.qR = now + .14; if (!one && press('ads')) this.qL = now + .14; if (one && this.qR > now && duo) this.qL = this.qR; } const R = g.semi ? this.qR > now : fire, l = g.semi ? this.qL > now : L; if (!can) return;
    if (one && !duo) { if (R && Math.min(this.fireT, this.fireL) <= 0 && Math.max(this.fireT, this.fireL) < g.interval * .5 + .001) { const left = G.magL > 0 && (this.lastL ? G.mag < 1 : true); if (left || G.mag > 0) { this.qR = 0; this.lastL = left; this.shoot(G, g, left); } } return; }
    if (R && this.fireT <= 0 && G.mag > 0) { this.qR = 0; this.shoot(G, g, false); } if (l && this.fireL <= 0 && G.magL > 0) { this.qL = 0; this.shoot(G, g, true); }
  }
  aimState(dt, want) { const g = this.g; this.ads = clamp(this.ads + (want ? dt / g.ads : -dt / (g.ads * .8)), 0, 1); }

  spread(g) { // cone half angle in radians
    if (this.cq?.k === 'hold') return g.cls === 'Shotgun' ? g.hip[0] * DEG : (g.side ? .5 : this.perks.has('steady') ? .8 : 1.7) * (1.6 - this.ads * .6) * DEG + this.bloom * .3 * DEG; // one arm around a neck
    if (g.cls === 'Shotgun') return ((g.hip[0] + (g.hip[1] - g.hip[0]) * clamp(this.moving / 5, 0, 1)) * (1 - this.ads) + g.adsCone * this.ads) * DEG;
    if (g.akimbo) return (g.hip[0] + (g.hip[1] - g.hip[0]) * clamp(this.moving / 5, 0, 1)) * (this.hero ? .35 : 1) * (this.stance ? .8 : 1) * (1 - this.ads * .55) * DEG + this.bloom * .5 * DEG;
    if (g.noads) return lerp1((g.hip[0] + (g.hip[1] - g.hip[0]) * clamp(this.moving / 5, 0, 1)), .95, this.ads) * (this.stance ? .8 : 1) * DEG; if (this.ads > .92) return g.cls === 'LMG' ? .06 * DEG : 0;
    let h = g.hip[0] + (g.hip[1] - g.hip[0]) * clamp(this.moving / 5, 0, 1); if (this.stance === 1) h *= .8; else if (this.stance === 2) h *= .65; if (!this.grounded) h *= 1.5;
    return (h + this.bloom) * (1 - this.ads * .85) * DEG;
  }
  shoot(G, g, left) {
    const m = this.match, r = m.rng, T = left ? 'fireL' : 'fireT', at = g.akimbo && aimed(this, left), Y = at ? at[0] : this.aimYaw, X = at ? at[1] : this.aimPitch; if (left) G.magL--; else G.mag--; if (this[T] < -g.interval) this[T] = 0; this[T] += g.interval; this.left = !!left; this[left ? 'shL' : 'shR'] = this.lastShotT = m.time; this.st.shots++;
    const sp = this.spread(g), n = (g.pellets || 1) * (g.both && G.mag > 0 ? 2 : 1); if (n > (g.pellets || 1)) G.mag--; m.shotStart(this, g);
    if (!g.launch) m.crack(this, Y, X); if (g.launch) m.launch(this, g); else for (let k = 0; k < n; k++) { const a = r.next() * 6.283, q = sp * Math.sqrt(r.next()); m.bullet(this, g, Y + Math.cos(a) * q, X + Math.sin(a) * q); }
    this.bloom = Math.min(2.4, this.bloom + (g.pellets ? 0 : .32));
    this.run = m.time - (this.runT ?? -9) < g.interval * 1.6 ? (this.run || 0) + 1 : 1; this.runT = m.time; const stance = (this.stance === 2 ? .65 : this.stance === 1 ? .85 : 1) * (g.soft3 && this.run <= 3 ? g.soft3 : 1) * (this.mount ? .3 : 1) * (this.hero === 'hush' ? .04 : 1), adsK = this.ads > .5 ? 1 : .7;
    this.rp += g.kick[0] * DEG * r.range(.8, 1.2) * stance * adsK; this.ry += (r.range(-1, 1) * g.kick[1] - g.kick[2]) * DEG * stance * adsK;
    m.ev('shot', this, left ? 1 : 0);
  }
  act9(k, x, z) { return act(this.match, this, k, x, z); }
  common(dt) {
    heading(this, dt);
    const g = this.g; this.bloom = Math.max(0, this.bloom - dt * 5); this.lean = 0;
    const firing = this.match.time - this.lastShotT < g.interval * 1.4 + .03;
    const k = g.settle * (firing ? .3 : 1); this.rp *= Math.exp(-k * dt); this.ry *= Math.exp(-k * dt);
    let sx = 0, sy = 0;
    if ((g.cls === 'Sniper' || g.cls === 'Marksman') && this.ads > .5) { // scope sway, steadied by holding breath
      this.swayT += dt; const steady = this.in.hold && this.holdT < 3.2; if (this.in.hold) this.holdT += dt; else this.holdT = Math.max(0, this.holdT - dt * .8);
      const a = (this.hero === 'hush' ? .05 : g.cls === 'Sniper' ? .42 : .16) * (steady || this.mount ? .08 : 1) * (this.stance === 2 ? .3 : this.stance ? .6 : 1) * DEG; sx = Math.sin(this.swayT * 1.13) * a; sy = Math.sin(this.swayT * 1.71 + 1) * a * .7;
    }
    const f = 1 - Math.exp(-28 * dt); this.kp += (this.rp + sy - this.kp) * f; this.ky += (this.ry + sx - this.ky) * f;
    this.pitch = clamp(this.pitch, -1.45, 1.45); this.yaw = wrap(this.yaw);
  }
  streakPerk() { for (const p of SPECIALIST_ORDER) if (!this.perks.has(p)) { this.addPerk(p); return p; } return null; }
}

// ---------- hit testing ----------
const H = { t: 0, part: '' };
function sphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) { const x = ox - cx, y = oy - cy, z = oz - cz, b = x * dx + y * dy + z * dz, c = x * x + y * y + z * z - r * r, d = b * b - c; if (d < 0) return -1; const t = -b - Math.sqrt(d); return t; }
function capsule(ox, oy, oz, dx, dy, dz, ax, ay, az, bx, by, bz, r) {
  const bax = bx - ax, bay = by - ay, baz = bz - az, oax = ox - ax, oay = oy - ay, oaz = oz - az, baba = bax * bax + bay * bay + baz * baz, bard = bax * dx + bay * dy + baz * dz, baoa = bax * oax + bay * oay + baz * oaz, rdoa = dx * oax + dy * oay + dz * oaz, oaoa = oax * oax + oay * oay + oaz * oaz;
  const a = baba - bard * bard, b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - r * r * baba, h = b * b - a * c;
  if (h >= 0) { const t = (-b - Math.sqrt(h)) / a, y = baoa + t * bard; if (y > 0 && y < baba) return t; const e = y <= 0; return sphere(ox, oy, oz, dx, dy, dz, e ? ax : bx, e ? ay : by, e ? az : bz, r); }
  return -1;
}
export function hitSoldier(s, ox, oy, oz, dx, dy, dz, max) {
  const mx = s.x - ox, my = s.y + .8 - oy, mz = s.z - oz, b = mx * dx + my * dy + mz * dz; if (b < -2 || b > max + 2) return null; const q = mx * mx + my * my + mz * mz - b * b; if (q > 3.2) return null;
  const fx = -Math.sin(s.face), fz = -Math.cos(s.face), e = s.eye, y = s.y; let best = max, part = '';
  const tr = (t, p) => { if (t >= 0 && t < best) { best = t; part = p; } };
  if (s.down) { // propped up on the elbows
    tr(sphere(ox, oy, oz, dx, dy, dz, s.x + fx * .06, y + .5, s.z + fz * .06, .145), 'head');
    tr(capsule(ox, oy, oz, dx, dy, dz, s.x - fx * .14, y + .32, s.z - fz * .14, s.x - fx * .6, y + .2, s.z - fz * .6, .21), 'chest');
    tr(capsule(ox, oy, oz, dx, dy, dz, s.x - fx * .75, y + .15, s.z - fz * .75, s.x - fx * 1.4, y + .11, s.z - fz * 1.4, .15), 'legs');
  } else if (s.prone > .6) {
    tr(sphere(ox, oy, oz, dx, dy, dz, s.x + fx * .05, y + .36, s.z + fz * .05, .14), 'head');
    tr(capsule(ox, oy, oz, dx, dy, dz, s.x - fx * .2, y + .22, s.z - fz * .2, s.x - fx * .75, y + .2, s.z - fz * .75, .21), 'chest');
    tr(capsule(ox, oy, oz, dx, dy, dz, s.x - fx * .9, y + .16, s.z - fz * .9, s.x - fx * 1.6, y + .12, s.z - fz * 1.6, .15), 'legs');
  } else {
    const back = s.slideT > 0 ? -.25 : .06;
    tr(sphere(ox, oy, oz, dx, dy, dz, s.x + fx * back, y + e + .05, s.z + fz * back, .145), 'head');
    tr(capsule(ox, oy, oz, dx, dy, dz, s.x, y + e * .56, s.z, s.x + fx * .02, y + e * .82, s.z + fz * .02, .225), 'chest');
    tr(capsule(ox, oy, oz, dx, dy, dz, s.x, y + .14, s.z, s.x, y + e * .5, s.z, .18), 'legs');
  }
  if (!part) return null; H.t = best; H.part = part; return H;
}
