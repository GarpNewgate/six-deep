// Repeated things on the biggest maps: every kind of car or crate is stored once and drawn wherever one stands. Full detail close by, the plain copy further off, nothing at all beyond the point where it is a few pixels.
import { T, mat, geometry, depthMat } from './gfx.js'; import { Mesh, settle } from './geo.js'; import { PROPS } from './props.js';
const Q = new Float32Array(6), F = new T.Frustum(), PV = new T.Matrix4(), S = new T.Sphere(), M4 = new T.Matrix4(), C = new T.Vector3();
const SEEDS = 5; // so many different heaps of sandbags, trees and so on
export class Herd {
  constructor() { this.kinds = new Map(); this.list = []; this.mat = mat({ HERD: 1 }, {}, { side: T.DoubleSide }); this.dep = depthMat(false); this.dep.defines.HERD = 1; }
  // p: a prop of the map. deep: below the street with something over it. inside: in a house, only worth drawing from close by
  add(p, probes, deep, inside) {
    const { x, y, z, yaw, seed, ...kind } = p, kk = JSON.stringify(kind); let k = this.kinds.get(kk); if (!k) { let own = false; const o = new Mesh(); PROPS[p.type](o, { ...p, get seed() { own = true; return 1; } }); this.kinds.set(kk, k = { own, v: [] }); } const n = k.own ? seed % SEEDS : 0; let v = k.v[n];
    if (!v) { const make = low => { Mesh.low = low; const o = new Mesh(); try { PROPS[p.type](o, { ...p, seed: n * 37 + 5 }); settle(o, 0, low ? .014 : .004); } finally { Mesh.low = false; } o.set = true; return geometry(o); }; v = k.v[n] = { full: make(false), low: make(true), at: [] }; v.r = v.low.boundingSphere.radius; v.c = v.low.boundingSphere.center; }
    const o = { x, y, z, d: v.r * (inside ? 22 : 95), deep, m: M4.makeRotationY(yaw).setPosition(x, y, z).toArray().map(Math.fround), l: new Float32Array(12) }; C.copy(v.c).applyMatrix4(M4); o.cx = C.x; o.cy = C.y; o.cz = C.z; for (const [i, h] of [[0, .25], [6, 1.7]]) { probes.get(x, y + h, z, Q); o.l.set(Q, i); } v.at.push(o); this.list.push(o);
  }
  done(scene, shadow) {
    this.v = [...this.kinds.values()].flatMap(k => k.v).filter(Boolean); const D = (g, n, M) => { const q = new T.InstancedBufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a); q.setIndex(g.index); const m = new T.InstancedMesh(q, M, n); m.frustumCulled = false; m.matrixAutoUpdate = false; m.count = 0; m.instanceMatrix.setUsage(T.DynamicDrawUsage); return m; };
    for (const v of this.v) { const n = v.at.length; v.m = [D(v.full, n, this.mat), D(v.low, n, this.mat)]; for (const m of v.m) { m.lit = ['iS0', 'iL0', 'iS1', 'iL1'].map(k => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); a.setUsage(T.DynamicDrawUsage); m.geometry.setAttribute(k, a); return a; }); scene.add(m); } const s = D(v.low, n, this.dep); v.at.forEach((o, i) => s.instanceMatrix.array.set(o.m, i * 16)); s.count = n; shadow.add(s); v.s = s; }
  }
  // which of them to draw from here
  frame(cam, below) {
    F.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); C.setFromMatrixPosition(cam.matrixWorld); const zoom = cam.projectionMatrix.elements[5] / 1.6; let n = 0;
    for (const v of this.v) { let a = 0, b = 0; const [A, B] = v.m, near = Math.max(16, v.r * 13) * zoom; S.radius = v.r; for (const o of v.at) { const d = Math.hypot(o.cx - C.x, o.cy - C.y, o.cz - C.z); if (d > o.d * zoom || o.deep !== below && d > 65) continue; S.center.set(o.cx, o.cy, o.cz); if (!F.intersectsSphere(S)) continue; const f = d < near, m = f ? A : B, i = f ? a++ : b++; m.instanceMatrix.array.set(o.m, i * 16); for (let k = 0; k < 4; k++) m.lit[k].array.set(o.l.subarray(k * 3, k * 3 + 3), i * 3); n++; }
      for (const [m, c] of [[A, a], [B, b]]) { m.count = c; m.visible = c > 0; if (c) { m.instanceMatrix.needsUpdate = true; m.instanceMatrix.clearUpdateRanges?.(); m.instanceMatrix.addUpdateRange?.(0, c * 16); for (const q of m.lit) { q.needsUpdate = true; q.clearUpdateRanges?.(); q.addUpdateRange?.(0, c * 3); } } } }
    this.drawn = n;
  }
  dispose() { for (const v of this.v) { v.full.dispose(); v.low.dispose(); for (const m of [...v.m, v.s]) { m.geometry.dispose(); m.dispose(); } } this.mat.dispose(); this.dep.dispose(); }
}
