// Two players on one screen. The match is the same one; the second player gets their own eyes (camera, gun in hand, display),
// their own ears and their own controls. The first player's Session runs the match and draws both halves.
import { ViewModel } from './render/view.js'; import { U } from './render/gfx.js'; import { buildBody } from './render/soldiers.js'; import { Hud } from './hud.js'; import { Input } from './input.js'; import { UI } from './ui/ui.js'; import { SCREENS } from './ui/screens.js'; import { audio } from './audio.js';
const none = () => { }, dumb = extra => new Proxy(none, { get: (t, k) => k in extra ? extra[k] : none, set: () => true });
// where the halves are: x and y from the top left, w and h, all 0..1. zoom widens or narrows the picture to suit the shape
export const HALVES = { stack: [[0, 0, 1, .5], [0, .5, 1, .5]], side: [[0, 0, .5, 1], [.5, 0, .5, 1]] }, LENS = { stack: .74, side: 1.12 }, TALL = { stack: 640, side: 1340 };
// one player's own controller, or the keyboard and mouse
export class Chair extends Input {
  constructor(set, main, src) { super(set, null); this.main = main; this.src = src; this.on = true; if (src === 'kb') { this.k = main.k; this.kp = main.kp; this.m = main.m; this.last = 'kb'; } }
  feed(D) {
    this.pb.set(this.b); this.b.fill(0); this.ax = [0, 0, 0, 0]; this.gy = [0, 0]; if (this.src === 'kb') { this.pm = this.main.pm; this.locked = this.main.locked; return; } const d = D.find(q => q.id === this.src); this.on = !!d; if (!d) return; this.last = 'pad'; this.pad = d.pad || null; for (let i = 0; i < 17; i++) this.b[i] = d.b[i] || 0; this.ax = d.a.slice(0, 4); if (d.g) this.gy = d.g; if (this.set.swapAB) { const b = this.b; [b[0], b[1]] = [b[1], b[0]];[b[2], b[3]] = [b[3], b[2]]; }
  }
  lock() { if (this.src === 'kb') this.main.lock(); } unlock() { if (this.src === 'kb') this.main.unlock(); } end() { } get play() { return this.main.play; } set play(v) { if (this.src === 'kb' && this.main) this.main.play = v; }
  rumble(s, w, ms) { if (this.src === 'kb' || !this.set.rumble) return; if (window.Droid?.rumbleAt) window.Droid.rumbleAt(+this.src.slice(3), s, w, ms); else super.rumble(s, w, ms); }
}
const make = Session => class extends Session {
  // A: the first player's session, loaded. s: the soldier this one plays
  constructor(A, s, chair) {
    const app = Object.create(A.app); super(app, A.c); this.A = A; this.two = true; this.set = { ...A.set, killcam: false }; app.set = this.set; app.input = this.input = chair; app.persist = none; app.ui = this.ui2 = new UI(app, SCREENS, document.getElementById('ui2')); this.hud = new Hud(document.getElementById('hud2')); app.hud = this.hud;
    for (const k of ['m', 'L', 'map', 'nav', 'dyn', 'sd', 'bodies', 'rb', 'masks', 'S', 'big', 'dead', 'coop', 'boo', 'pool', 'tint', 'net']) this[k] = A[k]; this.h = s; if (s.cqc) this.cqv = 'third'; this.vm = new ViewModel(this.L.scene); this.fx = dumb({ q: 0, lit: () => [0, 0, 0] }); this.comms = dumb({ cool: {}, near: () => null, pick: () => null }); this.prog = { news: [], event: none, worth: (n, t) => A.prog.worth(n, t) }; this.ui2.hide(); this.hud.begin(this); chair.take?.(this);
  }
  // what is on the bodies and the floor has been done by the first half already. This is only what the second player feels and reads
  dress() { } outfits() { } auras() { } suit() { this.vipS = this.m.vip?.who || null; } record() { }
  onSpawn(s) { if (s !== this.h) return; if (!this.coop && !!s.cqc !== !!this.cqv) this.cqv = s.cqc ? 'third' : undefined; this.vm.ly = s.yaw; this.want = 0; this.sIdx = undefined; this.adsTog = false; this.aimCur = null; this.dyaw = null; this.myDeath = null; }
  effect(e) { if (e.type === 'gearshot' || e.type === 'jet') return; if (e.type === 'kill') { this.hud.feed(e.b, e.a, e.c, e.d); if (e.a === this.h) this.input.rumble(1, .6, 260); return; } super.effect(e, false); }
  // one frame of controls, before the match moves on
  hands(dt) { if (this.menu) this.app.ui.frame(dt); const h = this.h; if (!h) return; this.menu || this.halfT > 0 ? this.idle() : this.control(dt); if (this.halfT > 0) this.halfT -= dt; }
  hear(E) { this.input.note?.(E, this); audio.second = true; for (const e of E) try { this.effect(e); this.logic(e); } catch (x) { console.warn('second player', e.type, x); } audio.second = false; }
  shut() { this.menu = false; this.eatFire = true; this.app.ui.hide(); }
  pause() { this.eatFire = true; }
  see(dt) { this.time += dt; if (this.vipS !== (this.m.vip?.who || null)) this.suit(); audio.second = true; this.camera(dt); audio.second = false; }
  end() { const S = this.L.scene; this.hud.end(); this.hud.tall = 0; nest(this.ui2.el); this.ui2.hide(); for (const m of this.vm.parts) S.remove(m); }
}
let Side = null; export const sit = (Session, A, s, chair) => new (Side ||= make(Session))(A, s, chair);
// what one pair of eyes needs set before its picture is drawn
const KEEP = ['uCam', 'uSpotC', 'uSpotP', 'uSpotD', 'uVP', 'uCamW'];
const save = v => { v.eye9 ||= Object.fromEntries(KEEP.map(k => [k, U[k].value.clone()])); for (const k of KEEP) v.eye9[k].copy(U[k].value); }, put = v => { for (const k of KEEP) U[k].value.copy(v.eye9[k]); };
const hidden = v => v.h?.alive ? v.h.ride || v.tpv ? null : v.h : v.replay || v.tpv ? null : v.spec;
export function halves(app, how) { const R = HALVES[how] || HALVES.stack, el = (id, r) => { const e = document.getElementById(id), s = e.style; if (!r) { s.left = s.top = s.width = s.height = s.right = s.bottom = s.transform = ''; return; } s.left = r[0] * 100 + '%'; s.top = r[1] * 100 + '%'; s.width = r[2] * 100 + '%'; s.height = r[3] * 100 + '%'; }; el('hud', how && R[0]); el('hud2', how && R[1]); }
// the menu of one player (a store) sits in the middle of their own half, at a size that fits
export function nest(el, r) { const s = el.style; if (!r) { s.inset = s.width = s.height = s.transform = s.transformOrigin = ''; return; } const k = Math.max(r[2], r[3]) === 1 && r[2] === 1 ? .56 : .5; s.inset = 'auto'; s.width = s.height = '100%'; s.transformOrigin = '0 0'; s.left = (r[0] + (r[2] - k) / 2) * 100 + '%'; s.top = (r[1] + (r[3] - (r[3] < 1 ? .5 : k)) / 2) * 100 + '%'; s.transform = `scale(${r[3] < 1 ? .5 : k})`; if (r[3] < 1) s.left = '25%'; }
// both pictures
export function pictures(A, B, dt) {
  const app = A.app, P = A.post, how = A.c.split.how, R = HALVES[how] || HALVES.stack, V = [A, B], vs = A.my !== B.my;
  A.camera(dt); save(A); A.sounds(dt); A.hud.frame(dt, A); B.see(dt); save(B); B.hud.frame(dt, B);
  for (const i of [0, 1]) {
    const v = V[i], o = V[1 - i], r = R[i], undo = []; o.vm.put(false); put(v);
    if (i) { // the bodies were posed for the first player: give them back theirs, and take away our own
      const O = hidden(A), H = hidden(B), of = b => [b.m, b.gm, b.g2?.[0], b.coat?.m, ...(b.hp || []).map(L => L[0]), b.bk?.[0]].filter(Boolean), set = (m, on) => { undo.push([m, m.visible]); m.visible = on; }; if (O && O !== H) { const b = A.body(O); if (b.visible) { set(b.m, true); set(b.gm, !!b.gun); if (b.g2) set(b.g2[0], !!b.g2.on); } } if (H) for (const m of of(A.body(H))) set(m, false);
      if (vs) for (const b of A.bodies) if (b.visible) b.m.geometry = buildBody(b.look, b.team ^ 1, !!b.low);
    }
    P.view = [r[0] * app.w, (1 - r[1] - r[3]) * app.h, r[2] * app.w, r[3] * app.h].map(Math.round); v.render(i ? 0 : dt); for (const [m, on] of undo) m.visible = on; if (vs && i) for (const b of A.bodies) if (b.visible) b.m.geometry = buildBody(b.look, b.team, !!b.low); o.vm.put(true);
  }
  P.view = null; app.after9?.();
}
