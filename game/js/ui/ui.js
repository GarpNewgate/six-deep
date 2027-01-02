// A small menu system made for a pad: every selectable thing has data-k, the stick moves between them by position.
import { audio } from '../audio.js'; import { BTN } from '../input.js';
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// the picture of a map next to its description
export const mapCard = (id, night, text) => `<div class="card mapc" style="margin-top:.5rem"><img src="assets/maps/${id}${night ? 1 : 0}.webp" alt=""><div>${text}</div></div>`;
export class UI {
  constructor(app, screens, el) {
    this.app = app; this.el = el || document.getElementById('ui'); this.S = screens; this.stack = []; this.focus = null; this.mem = {}; this.pop = null; const pickK = e => e.target.closest?.('[data-k]');
    this.el.addEventListener('mousemove', e => { if (performance.now() - (this.input.tchT ?? -9e3) < 900) return; if (Math.abs(e.movementX) + Math.abs(e.movementY) < 1) return; const t = pickK(e); if (t && this.focus !== t.dataset.k && this.live(t)) { this.input.last = 'kb'; this.set(t.dataset.k, false); } });
    this.el.addEventListener('click', e => { app.input.wake?.(); const hb = e.target.closest('[data-b]'); if (hb) { (app.input.tap ||= []).push(+hb.dataset.b); return; } const t = pickK(e); if (!t || !this.live(t)) { if (this.cur?.any) this.cur.any(); return; } this.set(t.dataset.k, false); const d = e.target.closest('[data-d]'); if (d) this.adj(+d.dataset.d); else this.ok(); });
    this.el.addEventListener('wheel', e => { const p = e.target.closest('.pick,.notes'); if (p) p.scrollTop += e.deltaY; }, { passive: true });
  }
  // whose controller works this menu: everybody's, unless it is one player's own on a split screen
  get input() { return this.hands || this.app.input; }
  live(t) { return !this.pop || !!t.closest('.pop'); }
  get cur() { return this.stack[this.stack.length - 1]; }
  make(n, p) { const s = Object.create(this.S[n]); s.ui = this; s.app = this.app; s.name = n; s.p = p || {}; return s; }
  go(n, p) { const c = this.cur; if (c) c.fk = this.focus; const s = this.make(n, p); this.stack.push(s); this.focus = null; s.open?.(); this.draw(true); }
  root(n, p) { this.calm = n === 'results' ? performance.now() + 900 : 0; /* whoever is still pressing buttons from the fight does not skip it */ this.stack.length = 0; this.el.classList.remove('off'); this.pop = null; this.go(n, p); }
  back() { if (this.stack.length < 2) return; this.cur.close?.(); this.stack.pop(); const s = this.cur; this.focus = s.fk; s.resume?.(); this.draw(true); audio.play('uiback', .6); }
  hide() { this.stack.length = 0; this.pop = null; this.el.innerHTML = ''; this.el.classList.add('off'); }
  draw(fresh, again) { const s = this.cur; if (!s) return; const sc = [...this.el.querySelectorAll('.pick,.notes')].map(p => p.scrollTop); this.el.innerHTML = s.html() + (this.pop ? `<div class="pop"><div>${this.pop.html}</div></div>` : '') + (this.tt ? `<div class="toast${this.tg ? ' good' : ''}">${esc(this.tt)}</div>` : ''); if (!fresh) this.el.querySelectorAll('.pick,.notes').forEach((p, i) => p.scrollTop = sc[i] || 0); const L = this.items(); if (!L.some(e => e.dataset.k === this.focus)) this.focus = (L.find(e => e.dataset.def !== undefined) || L[0])?.dataset.k ?? null; if (fresh && !again && s.moved && this.focus) return this.draw(false, true); this.mark(); this.hints(); s.after?.(); }
  items() { return [...(this.pop ? this.el.querySelectorAll('.pop [data-k]') : this.el.querySelectorAll('[data-k]'))]; }
  mark() { for (const e of this.items()) { const o = e.dataset.k === this.focus; e.classList.toggle('on', o); if (o) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
  set(k, snd = true) { if (k === this.focus) return; this.focus = k; if (snd) audio.play('uimove', .5); this.mark(); if (!this.pop && this.cur.moved?.(k)) this.draw(); }
  move(d) {
    const L = this.items(), c = L.find(e => e.dataset.k === this.focus); if (!c) { if (L[0]) this.set(L[0].dataset.k); return; } if ((d === 'left' || d === 'right') && c.dataset.adj !== undefined) return this.adj(d === 'left' ? -1 : 1);
    const a = c.getBoundingClientRect(), ax = (a.left + a.right) / 2, ay = (a.top + a.bottom) / 2; let b = null, bs = 1e9; for (const e of L) { if (e === c) continue; const r = e.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; let m, s; if (d === 'down' || d === 'up') { m = d === 'down' ? r.top - a.bottom : a.top - r.bottom; s = Math.max(0, r.left - ax, ax - r.right); } else { m = d === 'right' ? r.left - a.right : a.left - r.right; s = Math.max(0, r.top - ay, ay - r.bottom); } if (m < -3) continue; const q = Math.max(0, m) + s * 2.4 + Math.abs(d === 'down' || d === 'up' ? x - ax : y - ay) * .06; if (q < bs) { bs = q; b = e; } }
    if (!b && (d === 'up' || d === 'down')) { const col = L.filter(e => { const r = e.getBoundingClientRect(); return r.left < a.right && r.right > a.left; }); b = d === 'down' ? col[0] : col[col.length - 1]; if (b === c) b = null; } if (b) this.set(b.dataset.k);
  }
  ok() { if (this.pop) { const f = this.pop.on; const k = this.focus; if (!this.pop.keep) this.pop = null; audio.play('uiok', .6); f?.(k); this.draw(); return; } const s = this.cur, c = this.items().find(e => e.dataset.k === this.focus); if (!c) { s.any?.(); return; } if (c.dataset.adj !== undefined && !s.okAdj) return this.adj(1); const r = s.act?.(this.focus); audio.play(r === false ? 'uino' : 'uiok', .6); if (this.cur === s) this.draw(); }
  adj(d) { const s = this.cur; audio.play('uimove', .6); s.adj?.(this.focus, d); if (this.cur === s) this.draw(); }
  toast(t, good) { this.tt = t; this.tg = good; clearTimeout(this.tm); this.tm = setTimeout(() => { this.tt = null; this.el.querySelector('.toast')?.remove(); }, 2200); if (!good) audio.play('uino', .6); }
  popup(html, on, keep) { this.fkPop = this.focus; this.pop = { html, on, keep }; this.focus = null; this.draw(); }
  k(b) { const pad = this.input.last === 'pad'; return `<span class="key">${pad ? BTN[b] : { 0: 'Enter', 1: 'Esc', 2: 'R', 3: 'F', 4: 'Q', 5: 'E', 9: 'Esc' }[b]}</span>`; }
  hints() { const s = this.cur, h = s.hint?.(); if (!h || this.pop) return; const o = document.createElement('div'); o.className = 'hint'; o.innerHTML = h.map(([b, t]) => `<span data-b="${b}">${this.k(b)}${t}</span>`).join(''); this.el.append(o); }
  // old friends, on the class screens and before Survival. The last two presses must not leave the screen or pick anything, so they stop here
  code(I, n) {
    const K = I.kp, C = this.ci ||= [0, 0]; let eat = false; for (const [j, S, f] of [[0, ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'b', 'a'], 'secret'], [1, ['down', 'down', 'up', 'up', 'right', 'left', 'right', 'left', 'a', 'b'], 'secret2']]) {
      if (!this.cur[f]) { C[j] = 0; continue; } const i = C[j], w = S[i], t = w === 'b' && (n.back || K.has('KeyB')) ? 'b' : w === 'a' && (n.ok || K.has('KeyA')) ? 'a' : n.dir && I.navT === .34 ? n.dir : n.ok || n.back || n.x || n.y || n.l || n.r ? '-' : ''; if (!t) continue;
      C[j] = t === w ? i + 1 : t !== S[0] ? 0 : i === 2 ? 2 : 1; if (C[j] === 10) { this.ci = null; this.cur[f](); return true; } if (t === 'b' || t === 'a' || i > 3 && C[j] === i + 1 && this.focus === 'pack') eat = true; // left and right would change the streaks
    } return eat;
  }
  frame(dt) {
    if (!this.cur) return; const I = this.input, n = I.nav(dt), s = this.cur; if (this.calm > performance.now()) return; if (this.lastDev !== I.last) { this.lastDev = I.last; this.draw(); } if (s.capture) { s.capture(I); return; } if (s.secret && !this.pop && this.code(I, n)) return; if (document.activeElement?.tagName === 'INPUT') { if (I.btn(0) || I.btn(1)) document.activeElement.blur(); return; } if (n.dir) this.move(n.dir); if (n.ok) this.ok(); else if (n.back) { if (this.pop) { if (this.pop.noBack) return; const f = this.pop.on; this.pop = null; f?.('back'); this.draw(); audio.play('uiback', .6); } else if (s.onBack) s.onBack(); else this.back(); } else if (!this.pop) { for (const k of ['x', 'y', 'l', 'r']) if (n[k] && s[k]) { const r = s[k](this.focus); audio.play(r === false ? 'uino' : 'uiok', .5); if (this.cur === s) this.draw(); break; } if (n.menu && s.menu) s.menu(); }
    if (n.scroll) { const p = this.el.querySelector(this.pop ? '.pop .notes' : '.pick,.notes'); if (p) p.scrollTop += n.scroll * dt * 900; } if (n.spin && this.app.lobby) this.app.lobby.spin += n.spin * dt * 2.6; s.frame?.(dt);
  }
}
