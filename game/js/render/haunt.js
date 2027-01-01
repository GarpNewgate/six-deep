// What stays behind for a moment when Xeno moves: dark copies of him that come apart, and black smoke around them.
import { T, mat } from './gfx.js'; import { V } from './soldiers.js';
const N = 12, LIFE = .34, M4 = () => new T.Matrix4();
export class Haunt {
  constructor(scene) { this.scene = scene; this.L = []; this.i = 0; this.last = new Map(); }
  leave(B, a = .35, life = LIFE) { let g = this.L[this.i]; if (!g) { const bones = [...Array(24)].map(M4), amb = V(.1, .1, .12), m = new T.Mesh(B.m.geometry, mat({ BONES: 1, AMB: 1, CAMO: 1 }, { uB: { value: bones }, uAmb: { value: amb }, uCm: { value: B.u9.uCm.value }, uCmS: { value: B.u9.uCmS.value }, uRim: { value: .2 } }, { side: T.DoubleSide })); m.frustumCulled = false; this.scene.add(m); g = this.L[this.i] = { m, bones, amb, p: V() }; } this.i = (this.i + 1) % N; g.m.geometry = B.m.geometry; for (let i = 0; i < 24; i++) g.bones[i].copy(B.bones[i]); g.amb.copy(B.amb).multiplyScalar(.3); g.m.material.uniforms.uCm.value = B.u9.uCm.value; g.t = 0; g.a = a; g.life = life; g.p.copy(B.J.chest); g.m.visible = true; if (B.coat) { g.c ||= B.coat.copy(this.scene, g.amb); g.c.take(B.coat); g.c.m.visible = true; } else if (g.c) g.c.m.visible = false; }
  // s moves like that right now: one copy every few hundredths of a second, and smoke along the way
  trail(s, B, fx, dt, gap, a, n, life) { const q = this.last.get(s) || { t: 0 }; this.last.set(s, q); q.t -= dt; if (q.t > 0) return; q.t = gap; this.leave(B, a, life); if (n >= 1 || Math.random() < n) this.smoke(B.J.chest, fx, Math.ceil(n)); }
  smoke(J, fx, n, w = .5) { const r = () => Math.random() - .5, c = fx.lit(J.x, J.y, J.z, [.035, .037, .045]); for (let i = 0; i < n; i++) fx.part(J.x + r() * w, J.y - .9 + Math.random() * 1.6, J.z + r() * w, r() * 1.3, .15 + Math.random() * .7, r() * 1.3, .45 + Math.random() * .55, .2, .75, c, .42, -.15, 2.4); }
  // the ones right in front of the camera fade first, nobody should have to look through himself
  step(dt, eye) { for (const g of this.L) if (g.m.visible) { g.t += dt; const k = g.t / g.life; if (k >= 1) { g.m.visible = false; if (g.c) g.c.m.visible = false; continue; } const f = 1 - (1 - g.a) * (1 - k) * Math.min(1, Math.max(0, (g.p.distanceTo(eye) - 1.7) / 1.6)); g.m.material.uniforms.uFade.value = f; if (g.c?.m.visible) g.c.m.material.uniforms.uFade.value = f; } }
}
