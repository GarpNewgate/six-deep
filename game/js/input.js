// Controller first. Keyboard and mouse feed the same actions.
import { clamp } from './sim/util.js';
// standard mapping: 0 A 1 B 2 X 3 Y 4 LB 5 RB 6 LT 7 RT 8 View 9 Menu 10 LS 11 RS 12-15 dpad up down left right
export const PRESETS = {
  tactical: { name: 'Tactical', map: { jump: 0, melee: 1, use: 2, swap: 3, tactical: 4, lethal: 5, ads: 6, fire: 7, board: 8, menu: 9, sprint: 10, crouch: 11, streak: 12, push: 13, left: 14, next: 15 } },
  standard: { name: 'Default', map: { jump: 0, crouch: 1, use: 2, swap: 3, tactical: 4, lethal: 5, ads: 6, fire: 7, board: 8, menu: 9, sprint: 10, melee: 11, streak: 12, push: 13, left: 14, next: 15 } },
  bumper: { name: 'Bumper Jumper', map: { melee: 0, crouch: 1, use: 2, swap: 3, jump: 4, lethal: 5, ads: 6, fire: 7, board: 8, menu: 9, sprint: 10, tactical: 11, streak: 12, push: 13, left: 14, next: 15 } },
  bumperTac: { name: 'Bumper Jumper Tactical', map: { tactical: 0, melee: 1, use: 2, swap: 3, jump: 4, lethal: 5, ads: 6, fire: 7, board: 8, menu: 9, sprint: 10, crouch: 11, streak: 12, push: 13, left: 14, next: 15 } },
};
// close combat has buttons of its own. 'same' is the layout from above
export const CLOSE = {
  same: { name: 'Same as shooting', map: null },
  agent: { name: 'Old Agent', map: { crouch: 0, melee: 1, use: 2, jump: 3, tactical: 4, lethal: 5, ads: 6, fire: 7, board: 8, menu: 9, sprint: 10, swap: 11, streak: 12, push: 13, left: 14, next: 15 } },
};
// and one of the heroes brings his own: a button for everything there is to do, the trigger for the hands, nothing to sprint with
export const LEAD = { crouch: 0, swap: 1, reload: 2, use: 3, jump: 3, tactical: 4, lethal: 5, ads: 6, fire: 7, board: 8, menu: 9, sprint: 10, melee: 11, streak: 12, push: 13, left: 14, next: 15 };
export const MOVES = { jump: 'Jump / wall / climb', crouch: 'Crouch / crawl / roll', fire: 'Hands / knock / fire', ads: 'Aim', melee: 'Strike', use: 'Reload / pat down', swap: 'Swap gun / eye view', sprint: 'Sprint / shoulder' };
export const ACTIONS = { jump: 'Jump', melee: 'Melee', use: 'Reload / use', swap: 'Swap gun', tactical: 'Tactical', lethal: 'Lethal', ads: 'Aim', fire: 'Fire', sprint: 'Sprint', crouch: 'Crouch / slide', streak: 'Use streak', push: 'Order: push there', left: 'Flip gun / on me', next: 'Next streak', board: 'Scoreboard', menu: 'Pause' };
export const BTN = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→'];
export const KEYS = { jump: 'Space', melee: 'KeyV', reload: 'KeyR', useK: 'KeyF', swap: 'KeyQ', tactical: 'KeyE', lethal: 'KeyG', sprint: 'ShiftLeft', crouch: 'KeyC', prone: 'KeyZ', streak: 'Digit4', push: 'KeyX', left: 'KeyB', next: 'Digit3', board: 'Tab', menu: 'Escape' };
export class Input {
  constructor(set, canvas) {
    this.set = set; this.k = new Set(); this.kp = new Set(); this.m = { x: 0, y: 0, b: 0, w: 0 }; this.pad = null; this.b = new Float32Array(17); this.pb = new Float32Array(17); this.ax = [0, 0, 0, 0]; this.last = 'pad'; this.canvas = canvas; this.navT = 0; this.navD = ''; this.any = false; this.locked = false; this.gy = [0, 0]; this.hold = {};
    if (canvas) this.listen();
  }
  listen() {
    addEventListener('keydown', e => { if (e.target?.tagName === 'INPUT') { if (e.key === 'Enter' || e.key === 'Escape') e.target.blur(); return; } if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.k.add(e.code); this.kp.add(e.code); this.last = 'kb'; this.tch = false; this.wake?.(); } });
    addEventListener('keyup', e => this.k.delete(e.code)); addEventListener('blur', () => { this.k.clear(); this.m.b = 0; });
    addEventListener('mousemove', e => { if (this.locked) { this.m.x += e.movementX; this.m.y += e.movementY; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) { this.last = 'kb'; this.tch = false; } } }); addEventListener('mousedown', e => { this.wake?.(); if (performance.now() - (this.tchT ?? -9e3) < 900) return; /* the click a browser makes out of a tap */ if (this.play && !this.locked && this.last === 'kb' | e.pointerType !== 'touch') this.lock(); if (this.locked) { this.m.b |= 1 << e.button; this.last = 'kb'; } }); addEventListener('mouseup', e => { this.m.b &= ~(1 << e.button); }); addEventListener('wheel', e => { this.m.w += Math.sign(e.deltaY); }, { passive: true }); addEventListener('contextmenu', e => { if (this.play) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = !!document.pointerLockElement; if (was && !this.locked && this.play) this.lost = true; }); addEventListener('touchstart', () => this.wake?.(), { passive: true });
  }
  lock() { try { const p = this.canvas.requestPointerLock?.(); p?.catch?.(() => { }); } catch { } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); this.locked = false; }
  poll(dt) {
    this.cq0 = this.cq; this.cq = false; this.pb.set(this.b); this.b.fill(0); if (window.Droid?.pad) { const q = window.Droid.pad().split(',').map(Number), n = window.__pad ||= { on: false, b: new Float32Array(17), a: [0, 0, 0, 0], g: [0, 0] }; n.on = q[0] === 1; for (let i = 0; i < 17; i++) n.b[i] = q[1] >> i & 1; n.b[6] = Math.max(n.b[6], q[2] || 0); n.b[7] = Math.max(n.b[7], q[3] || 0); n.a = q.slice(4, 8); n.g[0] += q[8] || 0; n.g[1] += q[9] || 0; } if (this.parted) { this.ax = [0, 0, 0, 0]; const D = this.devices(); for (const s of this.parted) s.feed(D, dt); this.any2(); return; } const nat = window.__pad; let A = [0, 0, 0, 0], on = false; let L = []; try { L = navigator.getGamepads ? [...navigator.getGamepads()] : []; } catch { }
    let best = null; for (const p of L) if (p && p.connected && (p.mapping === 'standard' || p.buttons.length >= 12)) { const act = p.buttons.some(b => b.pressed) || p.axes.some(a => Math.abs(a) > .3); if (!best || act) best = p; if (act) break; } this.pad = best;
    if (nat && nat.on) { on = true; for (let i = 0; i < 17; i++) this.b[i] = nat.b[i] || 0; A = nat.a.slice(0, 4); this.gy = [nat.g?.[0] || 0, nat.g?.[1] || 0]; if (nat.g) { nat.g[0] = nat.g[1] = 0; } } else if (best) { on = true; for (let i = 0; i < 17; i++) this.b[i] = best.buttons[i] ? Math.max(best.buttons[i].value, best.buttons[i].pressed ? 1 : 0) : 0; A = [best.axes[0] || 0, best.axes[1] || 0, best.axes[2] || 0, best.axes[3] || 0]; }
    if (on && (this.b.some((v, i) => v > .5 && this.pb[i] <= .5) || Math.hypot(A[0], A[1]) > .5)) this.tch = false; if (this.set.swapAB) { const b = this.b; [b[0], b[1]] = [b[1], b[0]];[b[2], b[3]] = [b[3], b[2]]; } for (const b of this.tap || []) this.b[b] = 1; this.tap = null; this.has = on; this.ax = A; if (this.b.some((v, i) => v > .5 && this.pb[i] <= .5) || Math.hypot(A[0], A[1]) > .5 || Math.hypot(A[2], A[3]) > .5) { if (this.last !== 'pad') { this.last = 'pad'; } this.wake?.(); }
  }
  // everything with buttons that is plugged in, each on its own: { id, b, a }. The older Android app only knows one
  devices() {
    if (window.Droid?.pads) return window.Droid.pads().split(';').filter(Boolean).map(t => { const q = t.split(',').map(Number), b = new Float32Array(17); for (let i = 0; i < 17; i++) b[i] = q[1] >> i & 1; b[6] = Math.max(b[6], q[2] || 0); b[7] = Math.max(b[7], q[3] || 0); return { id: 'pad' + q[0], b, a: q.slice(4, 8) }; }).map((d, i) => { const g = window.__pad?.g; if (!i && g) { d.g = [g[0], g[1]]; g[0] = g[1] = 0; } return d; }); const n = window.__pad; if (n?.on && window.Droid?.pad) return [{ id: 'pad', b: n.b, a: n.a.slice(0, 4), g: (g => { const r = [g[0], g[1]]; g[0] = g[1] = 0; return r; })(n.g) }];
    let L = []; try { L = [...navigator.getGamepads?.() || []]; } catch { } return L.filter(p => p && p.connected && (p.mapping === 'standard' || p.buttons.length >= 12)).map(p => ({ id: 'pad' + p.index, pad: p, b: Array.from({ length: 17 }, (_, i) => p.buttons[i] ? Math.max(p.buttons[i].value, p.buttons[i].pressed ? 1 : 0) : 0), a: [0, 1, 2, 3].map(i => p.axes[i] || 0) }));
  }
  // two players: the menus listen to everybody, the seats each to their own (see split.js)
  any2() { for (const s of this.parted) { for (let i = 0; i < 17; i++) this.b[i] = Math.max(this.b[i], s.b[i]); for (let i = 0; i < 4; i++) if (Math.abs(s.ax[i]) > Math.abs(this.ax[i])) this.ax[i] = s.ax[i]; } if (this.b.some((v, i) => v > .5 && this.pb[i] <= .5)) { this.last = 'pad'; this.wake?.(); } }
  end() { this.kp.clear(); this.m.x = this.m.y = this.m.w = 0; this.pm = this.m.b; }
  map(a, cq = this.cq) { if (this.pw && LEAD[a] !== undefined) return LEAD[a]; if (cq) { const S = this.set, q = S.cqBinds?.[a] ?? CLOSE[S.cqPreset]?.map?.[a]; if (q !== undefined) return q; } const o = this.set.binds?.[a]; return o ?? PRESETS[this.set.preset]?.map[a] ?? PRESETS.tactical.map[a]; }
  down(a) { const b = this.map(a), th = a === 'fire' || a === 'ads' ? this.set.trigger ?? .2 : .4; return this.b[b] > th || this.k.has(KEYS[a]); }
  hit(a) { const b = this.map(a), th = a === 'fire' || a === 'ads' ? this.set.trigger ?? .2 : .4; return (this.b[b] > th && this.pb[b] <= th) || this.kp.has(KEYS[a]); }
  // how far the trigger is in, for grips: 0 none, .5 part of the way, 1 all the way. A trigger that only knows on and off says 0 and the game asks for a second press instead
  pull() { const v = this.b[this.map('fire')]; if (v > .1 && v < .9) this.fine = true; return this.fine && v > (this.set.trigger ?? .2) ? v > .93 ? 1 : .5 : 0; }
  btn(i) { return this.b[i] > .5 && this.pb[i] <= .5; }
  // left stick with a radial dead zone
  move() { const dz = this.set.dzL ?? .12; let x = this.ax[0], y = this.ax[1]; const l = Math.hypot(x, y); if (l < dz) x = y = 0; else { const q = Math.min(1, (l - dz) / (.92 - dz)) / l; x *= q; y *= q; } if (this.k.has('KeyD')) x = 1; if (this.k.has('KeyA')) x = this.k.has('KeyD') ? 0 : -1; if (this.k.has('KeyW')) y = -1; if (this.k.has('KeyS')) y = this.k.has('KeyW') ? 0 : 1; const n = Math.hypot(x, y); return n > 1 ? [x / n, y / n] : [x, y]; }
  // right stick, 0..1 after dead zone and curve
  look() { const dz = this.set.dzR ?? .08, x = this.ax[2], y = this.ax[3], l = Math.hypot(x, y); if (l < dz) return [0, 0, 0]; const t = clamp((l - dz) / (.95 - dz), 0, 1), c = this.set.curve === 'linear' ? t : this.set.curve === 'standard' ? t * t : t * t * .55 + (1 / (1 + Math.exp(-9 * (t - .55))) - .0070) * .453 / .976; return [x / l * c, y / l * c, t]; }
  // menus: direction with repeat, plus confirm and back
  nav(dt) {
    let d = ''; const [x, y] = [this.ax[0], this.ax[1]]; if (this.b[12] > .5 || this.k.has('ArrowUp') || this.k.has('KeyW') || (y < -.6 && Math.abs(y) > Math.abs(x))) d = 'up'; else if (this.b[13] > .5 || this.k.has('ArrowDown') || this.k.has('KeyS') || (y > .6 && Math.abs(y) > Math.abs(x))) d = 'down'; else if (this.b[14] > .5 || this.k.has('ArrowLeft') || this.k.has('KeyA') || x < -.6) d = 'left'; else if (this.b[15] > .5 || this.k.has('ArrowRight') || this.k.has('KeyD') || x > .6) d = 'right';
    let o = ''; if (d !== this.navD) { this.navD = d; this.navT = .34; o = d; } else if (d) { this.navT -= dt; if (this.navT <= 0) { this.navT = .085; o = d; } } return { dir: o, ok: this.btn(0) || this.kp.has('Enter') || this.kp.has('Space'), back: this.btn(1) || this.kp.has('Escape') || this.kp.has('Backspace'), x: this.btn(2) || this.kp.has('KeyR'), y: this.btn(3) || this.kp.has('KeyF'), l: this.btn(4) || this.kp.has('KeyQ'), r: this.btn(5) || this.kp.has('KeyE'), menu: this.btn(9), scroll: Math.abs(this.ax[3]) > .3 ? this.ax[3] : 0, spin: Math.abs(this.ax[2]) > .2 ? this.ax[2] : 0 };
  }
  rumble(s, w, ms) { if (!this.set.rumble) return; if (window.Droid?.rumble) { try { window.Droid.rumble(s, w, ms); } catch { } return; } const v = this.pad?.vibrationActuator; if (v?.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: clamp(s, 0, 1), weakMagnitude: clamp(w, 0, 1) }).catch(() => { }); }
  label(a) { if (this.last === 'pad') return BTN[this.map(a)]; if (a === 'fire') return 'LMB'; if (a === 'ads') return 'RMB'; if (a === 'use') return 'F'; return (KEYS[a] || '').replace(/Key|Digit|Left/, '').replace('Escape', 'Esc'); }
}
