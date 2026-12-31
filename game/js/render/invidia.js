// Invidia on screen: three bodies made elsewhere, each cut into pieces the usual skinning can carry, and the moves that came with them.
import { T, mat, depthMat } from './gfx.js'; import { layerOf } from './geo.js'; import { clamp, wrap } from '../sim/util.js'; import { BLOW } from '../sim/invidia.js';
const FPS = 15, M4 = () => new T.Matrix4(), FILES = {}, busy = {}; let D = null;
export const loadInvidia = async () => D = await loadFoe('invidia');
// any body made elsewhere, by its file name
export const foeFile = k => FILES[k];
export const loadFoe = k => FILES[k] ? Promise.resolve(FILES[k]) : busy[k] ||= (async () => {
  const r = await fetch(`assets/foe/${k}.bin`); if (!r.ok) throw new Error(k + '.bin ' + r.status); const buf = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = Math.ceil((4 + n) / 4) * 4, V = (C, [o, l]) => new C(buf, base + o, l), L = layerOf('plaster');
  for (const f of H.forms) {
    f.IBM = []; const ib = V(Float32Array, f.ibm); for (let j = 0; j < f.par.length; j++) f.IBM.push(M4().fromArray(ib, j * 16)); f.T = V(Float32Array, f.rest); for (const k in f.anims) { const a = f.anims[k]; a.R = V(Int16Array, a.r); a.H = V(Float32Array, a.h); }
    // every triangle gets its own three corners, so the light falls on flat faces
    f.geo = f.parts.map(p => { const P = V(Uint16Array, p.p), C = V(Uint8Array, p.c), B = V(Uint8Array, p.b), I = V(Uint16Array, p.i), N = I.length, pos = new Float32Array(N * 3), nor = new Int8Array(N * 4), col = new Uint8Array(N * 4), bo = new Float32Array(N * 4), uv = new Float32Array(N * 2), ly = new Uint8Array(N).fill(L), s = f.size / 65535, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(); for (let i = 0; i < N; i++) { const v = I[i]; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = f.lo[k] + P[v * 3 + k] * s; col[i * 4 + k] = C[v * 3 + k]; } bo[i * 4] = B[v * 3]; bo[i * 4 + 1] = B[v * 3 + 1]; bo[i * 4 + 2] = B[v * 3 + 2] / 255; uv[i * 2] = pos[i * 3] * .3 + pos[i * 3 + 2] * .17; uv[i * 2 + 1] = pos[i * 3 + 1] * .3; }
      for (let i = 0; i < N; i += 3) { a.fromArray(pos, i * 3); b.fromArray(pos, i * 3 + 3).sub(a); c.fromArray(pos, i * 3 + 6).sub(a); b.cross(c).normalize(); for (let k = 0; k < 3; k++) { nor[(i + k) * 4] = b.x * 127; nor[(i + k) * 4 + 1] = b.y * 127; nor[(i + k) * 4 + 2] = b.z * 127; } } const g = new T.BufferGeometry(), A = (k, v, n, q) => g.setAttribute(k, new T.BufferAttribute(v, n, q)); A('position', pos, 3); A('normal', nor, 4, true); A('uv', uv, 2); A('aC', col, 4, true); A('aLy', ly, 1); A('aB', bo, 4); return g; });
  } FILES[k] = H; return H;
})().catch(e => { delete busy[k]; throw e; });
const qa = new T.Quaternion(), qb = new T.Quaternion(), one = new T.Vector3(1, 1, 1), p1 = new T.Vector3(), p2 = new T.Vector3(), root = M4(), loc = M4();
export class Form {
  constructor(fx, n, data = D) { const f = this.f = data.forms[n - 1]; this.n = n; this.fx = fx; this.W = f.par.map(M4); this.q = f.par.map(() => new T.Quaternion()); this.h = new T.Vector3(); this.amb = new T.Vector3(.5, .5, .5); this.parts = f.parts.map((p, i) => { const b = p.bones.map(M4); while (b.length < 24) b.push(M4()); const m = new T.Mesh(f.geo[i], mat({ BONES: 1, AMB: 1 }, { uB: { value: b }, uAmb: { value: this.amb }, uRim: { value: .3 } }, { side: T.DoubleSide })), s = new T.Mesh(f.geo[i], depthMat(true, { uB: { value: b } })); m.frustumCulled = s.frustumCulled = false; return { b, m, s, L: p.bones }; }); this.on = false; this.first = true; }
  show(on) { if (on === this.on) return; this.on = on; for (const p of this.parts) { on ? this.fx.scene.add(p.m) : this.fx.scene.remove(p.m); on ? this.fx.shadow.add(p.s) : this.fx.shadow.remove(p.s); } }
  // name, seconds in, then easing over from whatever he was doing before
  pose(name, t, loop, x, y, z, yaw, dt, ease = 8) {
    const f = this.f, a = f.anims[name], J = f.par.length; if (loop) t = (t % a.dur + a.dur) % a.dur; const u = clamp(t, 0, a.dur) * FPS, i = Math.min(a.n - 1, u | 0), j = Math.min(a.n - 1, i + 1), k = u - i, e = this.first ? 1 : 1 - Math.exp(-ease * dt * 1.6); this.first = false;
    for (let b = 0; b < J; b++) { const r = a.R, o = (i * J + b) * 4, w = (j * J + b) * 4; qa.set(r[o], r[o + 1], r[o + 2], r[o + 3]).normalize(); qb.set(r[w], r[w + 1], r[w + 2], r[w + 3]).normalize(); qa.slerp(qb, k); this.q[b].slerp(qa, e); } p1.fromArray(a.H, i * 3); p2.fromArray(a.H, j * 3); p1.lerp(p2, k); this.h.lerp(p1, e); root.makeRotationY(yaw + Math.PI).setPosition(x, y, z);
    for (let b = 0; b < J; b++) { if (b) p1.fromArray(f.T, b * 3); else p1.copy(this.h); loc.compose(p1, this.q[b], one); this.W[b].multiplyMatrices(f.par[b] < 0 ? root : this.W[f.par[b]], loc); } for (const p of this.parts) p.L.forEach((b, i) => p.b[i].multiplyMatrices(this.W[b], f.IBM[b]));
  }
  fade(v) { for (const p of this.parts) p.m.material.uniforms.uFade.value = v; }
}
const MOVE = { grab: 'Attack_Grab', lashR: 'Attack_Lash_R', lashL: 'Attack_Lash_L', tree: 'Attack_Tree', sweep: 'Attack_Sweep', stomp: 'Attack_Stomp' }, STEP = [[1.3, 2.75], [1.3, 2.9], [1.5, 2.2]];
export class InvidiaView {
  constructor(fx) { this.fx = fx; this.F = {}; this.corpse = null; }
  form(n) { return this.F[n] ||= new Form(this.fx, n); }
  one(d, dt, sees) {
    if (!D) return; const n = d.K.boss, F = this.form(n); if (this.d !== d) { this.d = d; F.first = true; this.ph = 0; this.lt = 0; for (const k in this.F) if (+k !== n) this.F[k].show(false); this.corpse = null; F.fade(0); } this.seen = this.fx.t; const q = Math.hypot(d.x - this.fx.cam9.x, d.z - this.fx.cam9.z), on = q < 210 && sees(d.x, d.y + d.K.h / 2, d.z, d.K.h * .75); const a = MOVE[d.st], [w, r] = STEP[n - 1], v = d.speed, run = v > (w + r) * .55; this.ph += v / (run ? r : w) * dt; const step = Math.floor(this.ph / F.f.anims[run ? 'Run' : 'Walk'].dur * 2); if (step !== this.foot && v > .5) { this.foot = step; if (q < 70) this.fx.onHeavy?.(d, n); } F.show(on); if (!on) { F.first = true; return; }
    this.fx.L.ambient(d.x, d.y + 1.2, d.z, F.amb); if (a) F.pose(a, d.sT, false, d.x, d.y, d.z, d.yaw, dt, 14); else if (d.st === 'kneel') F.pose('Kneel', d.sT, false, d.x, d.y, d.z, d.yaw, dt, 9); else if (d.st === 'rise') F.pose('Kneel', BLOW.rise.len - d.sT, false, d.x, d.y, d.z, d.yaw, dt, 9); else if (v > .15) F.pose(run ? 'Run' : 'Walk', this.ph, true, d.x, d.y, d.z, d.yaw, dt); else F.pose('Idle', this.fx.t, true, d.x, d.y, d.z, d.yaw, dt);
  }
  die(c) { if (!D) return; const n = +c.k[3], F = this.form(n); this.corpse = { ...c, n, t: 0 }; this.d = null; F.show(true); }
  step(dt) {
    if (this.d && this.seen !== this.fx.t) { this.form(this.d.K.boss).show(false); this.d = null; } const c = this.corpse; if (!c) return; c.t += dt; const F = this.form(c.n), end = c.n === 3 ? 26 : 10; if (c.t > end) { F.show(false); F.fade(0); this.corpse = null; return; } F.show(true); this.fx.L.ambient(c.x, c.y + 1, c.z, F.amb); F.pose('Death', c.t, false, c.x, c.y, c.z, c.yaw, dt, 9); F.fade(clamp((c.t - end + 2) / 2, 0, 1)); if (c.n < 3 && c.t > 4 && Math.random() < dt * 14) { const a = Math.random() * 6.3, s = Math.random() * 1.3; this.fx.part(c.x + Math.cos(a) * s, c.y + .1, c.z + Math.sin(a) * s, 0, .5 + Math.random(), 0, 1.4, .1, .7, this.fx.lit(c.x, c.y + .5, c.z, [.16, .2, .12]), .45, -.2, 1.2); }
  }
  clear() { for (const k in this.F) this.F[k].show(false); this.d = this.corpse = null; }
}
