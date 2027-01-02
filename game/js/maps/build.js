// Map builder. A map file describes boxes, walls and props once; this turns that into collision for the sim and draw lists for the renderer and light baker.
import { World, SOLID, BULLET, SIGHT } from '../sim/world.js'; import { fit, FITS, forget } from './fit.js';

// How each surface texture behaves in the simulation.
export const SURF = { plaster: 'plaster', brick: 'brick', concrete: 'concrete', asphalt: 'asphalt', sand: 'sand', wood: 'wood', planks: 'wood', metal: 'metal', corrug: 'sheet', tile: 'tile', snow: 'snow', rust: 'sheet', grass: 'grass', dirt: 'dirt', tar: 'concrete', carpet: 'cloth', glass: 'glass', plate: 'metal', panel: 'plaster', rock: 'rock', water: 'water', emit: 'metal', flats: 'plaster', office: 'concrete' };

export class Builder {
  constructor(o) { this.o = o; this.boxes = []; this.quads = []; this.props = []; this.lights = []; this.cols = []; this.T = [{ x: 0, z: 0, yaw: 0, y: 0 }]; this.spawns = [[], []]; this.neutral = []; this.flags = []; this.sites = []; this.signs = []; this.water = []; this.lanes = []; }
  at(x, z, yaw, fn, y = 0) { const t = this.p(x, z), c = this.T[this.T.length - 1]; this.T.push({ x: t.x, z: t.z, yaw: c.yaw + yaw * Math.PI / 180, y: c.y + y }); fn(); this.T.pop(); return this; }
  get t() { return this.T[this.T.length - 1]; }
  p(x, z) { const t = this.t, c = Math.cos(t.yaw), s = Math.sin(t.yaw); return { x: t.x + x * c + z * s, z: t.z - x * s + z * c }; }
  // Box centred at x,z sitting on y. o: yaw, mat, tint, col (false = only visible), vis (false = only collision), flags, y1b (sloped top), uv
  box(x, z, w, d, y, h, o = {}) {
    const p = this.p(x, z), t = this.t, yaw = t.yaw + (o.yaw || 0) * Math.PI / 180, y0 = y + t.y, y1 = y0 + h, b = { x: p.x, z: p.z, hx: w / 2, hz: d / 2, y0, y1, y1b: o.y1b !== undefined ? o.y1b + t.y : y1, yaw, mat: o.mat || 'concrete', tint: o.tint, uv: o.uv, skip: o.skip, res: o.res };
    if (o.vis !== false) this.boxes.push(b);
    if (o.col !== false) this.cols.push({ ...b, mat: SURF[b.mat] || 'concrete', flags: o.flags ?? 7, tag: o.tag, vis: o.vis, th: o.th });
    return b;
  }
  trim(x, z, w, d, y, h, mat, tint, o = {}) { return this.box(x, z, w, d, y, h, { mat, tint, col: false, ...o }); }
  solid(x, z, w, d, y, h, mat, o = {}) { return this.box(x, z, w, d, y, h, { mat, vis: false, ...o }); }
  // Flat surface patch on the ground (or a floor), light mapped but without collision of its own.
  patch(x, z, w, d, mat, o = {}) { const p = this.p(x, z), t = this.t; this.quads.push({ x: p.x, z: p.z, y: (o.y ?? .012) + t.y, hx: w / 2, hz: d / 2, yaw: t.yaw + (o.yaw || 0) * Math.PI / 180, mat, tint: o.tint, uv: o.uv }); }
  // Floor sheets never hang over an opening: cut these rectangles (world, [x0, x1, z0, z1]) out of every one that lies between two heights
  open(L, lo, hi) {
    const out = []; for (const q of this.quads) { if (q.y < lo || q.y > hi || Math.abs(Math.sin(q.yaw * 2)) > .001) { out.push(q); continue; } const t = Math.abs(Math.sin(q.yaw)) > .5, hx = t ? q.hz : q.hx, hz = t ? q.hx : q.hz; let R = [[q.x - hx, q.x + hx, q.z - hz, q.z + hz]], cut = false;
      for (const [a, b, c, d] of L) R = R.flatMap(r => { if (a >= r[1] || b <= r[0] || c >= r[3] || d <= r[2]) return [r]; cut = true; const x0 = Math.max(a, r[0]), x1 = Math.min(b, r[1]); return [[r[0], x0, r[2], r[3]], [x1, r[1], r[2], r[3]], [x0, x1, r[2], c], [x0, x1, d, r[3]]].filter(k => k[1] - k[0] > .03 && k[3] - k[2] > .03); });
      if (!cut) out.push(q); else for (const r of R) out.push({ ...q, x: (r[0] + r[1]) / 2, z: (r[2] + r[3]) / 2, hx: (r[1] - r[0]) / 2, hz: (r[3] - r[2]) / 2, yaw: 0 }); }
    this.quads = out;
  }
  // Straight wall from a to b with openings [{at, w, y0, y1, trim, glass}] measured along it.
  wall(x0, z0, x1, z1, h, o = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(z1 - z0), x1 - x0) * 180 / Math.PI, t = o.t || .24, y = o.y || 0, mat = o.mat || 'plaster', tint = o.tint; { const a = this.p(x0, z0), e = this.p(x1, z1), ux = (e.x - a.x) / L, uz = (e.z - a.z) / L; (this.segs ||= []).push({ x: a.x, z: a.z, ux, uz, L, t, h, y: y + this.t.y, doors: (o.open || []).filter(q => (q.y0 || 0) < .3 && (q.y1 ?? 2.15) - (q.y0 || 0) > 1.8 && q.w >= .8 && !q.glass).map(q => ({ x: a.x + ux * q.at, z: a.z + uz * q.at, ux, uz, w: q.w, y: y + this.t.y + (q.y0 || 0) })) }); }
    const put = (a, b, lo, hi) => { if (b - a < .02 || hi - lo < .02) return; const m = (a + b) / 2 / L; this.box(x0 + (x1 - x0) * m, z0 + (z1 - z0) * m, b - a, t, y + lo, hi - lo, { yaw, mat, tint, uv: o.uv }); };
    const ops = (o.open || []).slice().sort((a, b) => a.at - b.at); let c = 0;
    for (const q of ops) {
      const a = q.at - q.w / 2, b = q.at + q.w / 2, lo = q.y0 > .75 && q.y0 < 1.2 ? .8 : q.y0 || 0, hi = q.y1 ?? 2.15; // sills sit well under a crouched eye
      put(c, a, 0, h); put(a, b, 0, lo); put(a, b, hi, h); c = b;
      const tm = o.trimMat || 'wood', tt = q.trim || o.trimTint || '#6b5a48', f = .09, dd = t + .07, P = (s, w, yy, hh) => { const m = s / L; this.box(x0 + (x1 - x0) * m, z0 + (z1 - z0) * m, w, dd, y + yy, hh, { yaw, mat: tm, tint: tt, col: false }); };
      if (q.trim !== false) { P(a + f / 2, f, lo, hi - lo); P(b - f / 2, f, lo, hi - lo); P(q.at, q.w, hi - .02, f); if (lo > .05) { const m = q.at / L; this.box(x0 + (x1 - x0) * m, z0 + (z1 - z0) * m, q.w + .16, t + .16, y + lo - .05, .07, { yaw, mat: tm, tint: tt, col: false }); } }
      if (q.glass) { const m = q.at / L, px = x0 + (x1 - x0) * m, pz = z0 + (z1 - z0) * m; this.prop('glass', px, pz, { yaw, w: q.w - .1, y: y + lo, h: hi - lo }); this.box(px, pz, q.w, .05, y + lo, hi - lo, { yaw, mat: 'glass', vis: false, flags: SOLID }); }
    }
    put(c, L, 0, h);
  }
  // Rectangular building shell. sides: n (-z), s (+z), w (-x), e (+x); openings measured from the west or north end.
  shell(x, z, w, d, h, o = {}) {
    this.at(x, z, o.yaw || 0, () => {
      const a = w / 2, b = d / 2, W = (k, ...q) => { if (o.skip?.includes(k)) return; this.wall(...q, h, { ...o, yaw: 0, open: o[k], mat: o.mats?.[k] || o.mat }); };
      W('n', -a, -b, a, -b); W('s', -a, b, a, b); W('w', -a, -b, -a, b); W('e', a, -b, a, b);
      const y = o.y || 0; if (o.floor) { if (y > 0) this.box(0, 0, w, d, y - .2, .2, { mat: o.floor, tint: o.floorTint }); else this.patch(0, 0, w - .1, d - .1, o.floor, { tint: o.floorTint }); }
      if (o.roof !== false) { this.box(0, 0, w + .3, d + .3, y + h, .22, { mat: o.roofMat || 'tar', tint: o.roofTint }); if (o.parapet) { const p = o.parapet, q = { mat: o.mat, tint: o.tint }; this.box(0, -b, w + .3, .24, y + h + .22, p, q); this.box(0, b, w + .3, .24, y + h + .22, p, q); this.box(-a, 0, .24, d, y + h + .22, p, q); this.box(a, 0, .24, d, y + h + .22, p, q); for (const s of [-1, 1]) { this.trim(0, s * b, w + .42, .36, y + h + .22 + p, .08, 'concrete', o.capTint || '#8d8478'); this.trim(s * a, 0, .36, d + .3, y + h + .22 + p, .08, 'concrete', o.capTint || '#8d8478'); } } }
    });
  }
  // the edge of a floor between two storeys, as thick as the walls: without it you look in between them
  rim(w, d, y, h, o) { const a = w / 2, b = d / 2; for (const s of [-1, 1]) { this.box(0, s * b, w + .24, .24, y, h - .001, o); this.box(s * a, 0, .24, d - .24, y, h - .001, o); } }
  // Steps rising along +x from x0 to x1 (local), with solid sides.
  stairs(x, z, yaw, len, w, rise, o = {}) {
    this.at(x, z, yaw, () => {
      const n = Math.max(2, Math.round(rise / .2)), run = len / n, y = o.y || 0;
      for (let i = 0; i < n; i++) { const x0 = -len / 2 + i * run; if (o.open) { this.box(x0 + run / 2, 0, run + .04, w, y + (i + 1) * rise / n - .07, .07, { mat: o.mat || 'metal', tint: o.tint, flags: BULLET }); } else this.box(x0 + run / 2, 0, run, w, y, (i + 1) * rise / n, { mat: o.mat || 'concrete', tint: o.tint, col: false }); }
      if (o.open) { this.box(0, 0, len, w, y, .001, { vis: false, mat: o.mat || 'metal', y1b: y + rise, th: .2, flags: SOLID }); for (const s of [-1, 1]) this.box(0, s * w / 2, len, .06, y, .03, { vis: false, mat: o.mat || 'metal', y1b: y + rise + .03, th: .2, flags: BULLET }); }
      else this.box(0, 0, len, w, y, .001, { vis: false, mat: o.mat || 'concrete', y1b: y + rise });
      if (o.open) for (const s of [-1, 1]) this.prop('rail', 0, s * w / 2, { w: len, y, rise, tint: o.tint });
    });
  }
  ramp(x, z, yaw, len, w, rise, o = {}) { this.at(x, z, yaw, () => this.box(0, 0, len, w, o.y || 0, .02, { mat: o.mat || 'concrete', tint: o.tint, y1b: (o.y || 0) + rise })); }
  rail(x0, z0, x1, z1, y, o = {}) { const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(z1 - z0), x1 - x0) * 180 / Math.PI, x = (x0 + x1) / 2, z = (z0 + z1) / 2; this.prop('rail', x, z, { yaw, w: L, y, tint: o.tint }); this.box(x, z, L, .08, y, 1.02, { yaw, vis: false, mat: 'metal', flags: SOLID }); }
  fence(x0, z0, x1, z1, h = 2.6, o = {}) { const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(z1 - z0), x1 - x0) * 180 / Math.PI, x = (x0 + x1) / 2, z = (z0 + z1) / 2; this.prop('fence', x, z, { yaw, w: L, h, y: o.y || 0 }); this.box(x, z, L, .1, o.y || 0, h, { yaw, vis: false, mat: 'metal', flags: SOLID }); }
  prop(type, x, z, o = {}) {
    const p = this.p(x, z), t = this.t, q = { type, x: p.x, z: p.z, ...o, y: (o.y || 0) + t.y, yaw: t.yaw + (o.yaw || 0) * Math.PI / 180, seed: this.props.length }; this.props.push(q); return q;
  }
  light(x, z, y, color, power, o = {}) { const p = this.p(x, z); this.lights.push({ x: p.x, z: p.z, y: y + this.t.y, color, power, r: o.r || .2 }); if (o.fix !== false) this.prop('lamp', x, z, { y, tint: color, kind: o.fix || 'hang', yaw: o.yaw || 0 }); }
  spawn(team, x, z, yaw, y = 0) { const s = { x, z, y, yaw: yaw * Math.PI / 180, team }; (team < 0 ? this.neutral : this.spawns[team]).push(s); }
  flag(id, x, z, y = 0) { this.flags.push({ id, x, z, y }); }
  fire(x, z, y = 0, r = 1) { const p = this.p(x, z); (this.fires ||= []).push({ x: p.x, z: p.z, y: y + this.t.y, r }); this.light(x, z, y + 1.3, '#ff9a4a', 9 * r, { fix: false }); }
  site(id, x, z, y = 0) { this.sites.push({ id, x, z, y }); }

  // ---- props with collision ----
  // Cover is either low enough to fire over from a crouch or tall enough to hide behind. Nothing in between.
  crate(x, z, s = 1.1, o = {}) { const h = o.h || (s <= 1.05 ? .88 : Math.max(s, 1.28)), T = this.tops ||= []; if (o.y) { const p = this.p(x, z), q = T.find(q => Math.hypot(q.x - p.x, q.z - p.z) < .6 && Math.abs(q.y - o.y) < .4); if (q) o = { ...o, y: q.y }; } { const p = this.p(x, z); T.push({ x: p.x, z: p.z, y: (o.y || 0) + h }); } this.box(x, z, s, o.d || s, o.y || 0, h, { yaw: o.yaw, vis: false, mat: 'wood' }); this.prop('crate', x, z, { w: s, d: o.d || s, h, ...o }); }
  mil(x, z, w, d, h, o = {}) { this.box(x, z, w, d, o.y || 0, h, { yaw: o.yaw, vis: false, mat: 'sheet' in SURF ? 'corrug' : 'metal' }); this.prop('milcrate', x, z, { w, d, h, ...o }); }
  barrel(x, z, o = {}) { this.box(x, z, .56, .56, o.y || 0, .92, { vis: false, mat: 'corrug' }); this.prop('barrel', x, z, o); }
  jersey(x, z, yaw, o = {}) { const w = o.w || 2.6; this.box(x, z, w, .5, 0, .88, { yaw, vis: false, mat: 'concrete' }); this.prop('jersey', x, z, { yaw, w, ...o }); }
  sandbags(x, z, yaw, w = 2.6, h = .86, o = {}) { this.box(x, z, w, .62, o.y || 0, h, { yaw, vis: false, mat: 'sand' }); this.prop('sandbags', x, z, { yaw, w, h, ...o }); }
  container(x, z, yaw, tint, o = {}) {
    const L = o.len || 6.1, W = 2.44, H = 2.6, y = o.y || 0; this.prop('container', x, z, { yaw, len: L, tint, open: o.open, y });
    if (!o.open) { this.box(x, z, L, W, y, H, { yaw, vis: false, mat: 'metal' }); return; }
    this.at(x, z, yaw, () => { this.box(0, -W / 2 + .06, L, .12, y, H, { vis: false, mat: 'corrug' }); this.box(0, W / 2 - .06, L, .12, y, H, { vis: false, mat: 'corrug' }); this.box(0, 0, L, W, y + H - .12, .12, { vis: false, mat: 'corrug' }); this.box(0, 0, L, W, y, .1, { vis: false, mat: 'wood' }); if (o.open === 1) this.box(L / 2 - .06, 0, .12, W, y, H, { vis: false, mat: 'corrug' });
      for (const s of [-1, 1]) if (o.open !== 1 || s < 0) for (const q of [-1, 1]) { const a = q * s * 14 * Math.PI / 180, k = q * .55; this.box(s * (L / 2 - .02) + Math.sin(a) * k, q * (W / 2 - .02) + Math.cos(a) * k, .07, 1.1, y + .14, H - .3, { yaw: q * s * 14, vis: false, mat: 'corrug' }); } });
  }
  car(x, z, yaw, tint, o = {}) {
    const k = o.kind || 'sedan', S = { sedan: [4.5, 1.82, .92, 1.42, -.25, 2.3], suv: [4.7, 1.95, 1.05, 1.82, -.45, 3.1], pickup: [5.2, 1.95, 1.05, 1.8, .55, 1.7], van: [5.0, 2.0, 1.15, 2.2, -.4, 3.9] }[k];
    this.at(x, z, yaw, () => { this.box(0, 0, S[0], S[1], 0, S[2], { vis: false, mat: 'metal' }); this.box(S[4], 0, S[5], S[1] * .86, S[2], S[3] - S[2], { vis: false, mat: 'corrug', flags: k === 'van' ? 7 : SOLID | BULLET }); }); this.prop('car', x, z, { yaw, kind: k, tint, wreck: o.wreck });
  }
  bus(x, z, yaw, tint) { this.at(x, z, yaw, () => { const L = 10.5, W = 2.5; this.box(0, -W / 2 + .06, L, .12, .3, 1.15, { vis: false, mat: 'corrug' }); this.box(1.0, W / 2 - .06, L - 2, .12, .3, 1.15, { vis: false, mat: 'corrug' }); this.box(0, 0, L, W, 0, .42, { vis: false, mat: 'metal' }); this.box(0, 0, L, W, 2.75, .15, { vis: false, mat: 'corrug' }); this.box(L / 2 - .5, 0, .9, W, .4, .9, { vis: false, mat: 'metal' }); for (const q of [-2.6, 0, 2.6]) this.box(q, -.75, .5, .85, .42, .85, { vis: false, mat: 'cloth' in SURF ? 'carpet' : 'wood' }); }); this.prop('bus', x, z, { yaw, tint }); }
  boxcar(x, z, yaw, tint, o = {}) {
    this.at(x, z, yaw, () => { const L = 11, W = 2.7, y = .95; this.box(0, 0, L, W, y - .25, .25, { vis: false, mat: 'metal' }); for (const s of [-1, 1]) { this.box(-3.55, s * (W / 2 - .06), 3.9, .12, y, 2.6, { vis: false, mat: 'corrug' }); this.box(3.55, s * (W / 2 - .06), 3.9, .12, y, 2.6, { vis: false, mat: 'corrug' }); if (o.shut) this.box(0, s * (W / 2 - .06), 3.2, .12, y, 2.6, { vis: false, mat: 'corrug' }); this.box(s * 3.9, 0, 1.9, 1.6, 0, y - .25, { vis: false, mat: 'metal' }); this.box(s * (L / 2 - .06), 0, .12, W, y, 2.6, { vis: false, mat: 'corrug' }); if (!o.shut) this.box(0, s * (W / 2 + .45), 2.0, .8, 0, .48, { mat: 'planks', tint: '#7c6547' }); } this.box(0, 0, L + .1, W + .1, y + 2.6, .14, { vis: false, mat: 'corrug' }); }); this.prop('boxcar', x, z, { yaw, tint, shut: o.shut });
  }
  tank(x, z, yaw, len, r, tint, o = {}) { this.at(x, z, yaw, () => { this.box(0, 0, len, r * 1.75, .35, r * 1.9, { vis: false, mat: 'metal' }); }); this.prop('tank', x, z, { yaw, len, r, tint, ...o }); }
  silo(x, z, r, h, tint, o = {}) { for (const a of [0, 45, 90, 135]) this.box(x, z, r * 1.87, r * .776, o.y || 0, h, { yaw: a, vis: false, mat: 'metal' }); this.prop('silo', x, z, { r, h, tint, ...o }); }
  dumpster(x, z, yaw, tint = '#3f5a48') { this.box(x, z, 1.9, 1.1, 0, 1.25, { yaw, vis: false, mat: 'metal' }); this.prop('dumpster', x, z, { yaw, tint }); }
  shelf(x, z, yaw, w = 2.6, h = 2.1, o = {}) { this.box(x, z, w, .6, o.y || 0, h, { yaw, vis: false, mat: 'corrug' }); (this.furn ||= []).push({ type: 'shelf', w, d: .6, h: h, b: this.cols[this.cols.length - 1], p: this.prop('shelf', x, z, { yaw, w, h, ...o }) }); }
  desk(x, z, yaw, w = 1.7, o = {}) { this.box(x, z, w, .8, o.y || 0, .78, { yaw, vis: false, mat: 'wood' }); (this.furn ||= []).push({ type: 'desk', w, d: .8, h: .78, b: this.cols[this.cols.length - 1], p: this.prop('desk', x, z, { yaw, w, ...o }) }); }
  counter(x, z, yaw, w, o = {}) { this.box(x, z, w, .65, o.y || 0, .84, { yaw, mat: o.mat || 'panel', tint: o.tint || '#7a4a3a' }); this.at(x, z, yaw || 0, () => this.trim(0, 0, w + .08, .74, (o.y || 0) + .84, .05, 'metal', '#a8a8a4')); }
  tree(x, z, o = {}) { this.box(x, z, .4, .4, 0, 4, { vis: false, mat: 'wood' }); this.prop('tree', x, z, { h: 5, ...o }); }
  bush(x, z, s = 1, o = {}) { this.prop('bush', x, z, { s, ...o }); this.box(x, z, s * 1.1, s * 1.1, o.y || 0, s * .8, { vis: false, mat: 'foliage', flags: SIGHT }); }
  rock(x, z, w, d, h, yaw = 0, o = {}) { this.box(x, z, w * .84, d * .5, 0, h * .9, { yaw, vis: false, mat: 'rock' }); this.box(x, z, w * .5, d * .84, 0, h * .9, { yaw, vis: false, mat: 'rock' }); this.box(x, z, w * .68, d * .68, 0, h * .9, { yaw, vis: false, mat: 'rock' }); this.prop('rock', x, z, { yaw, w, d, h, ...o }); }
  // a piece of mountain with steep sides. Nobody gets up there, so it only needs to be solid
  mesa(x, z, w, d, h, yaw = 0, o = {}) { for (const [a, c] of [[1, .74], [.74, 1], [.9, .9]]) this.box(x, z, w * a, d * c, 0, h, { yaw, vis: false, mat: 'rock' }); this.prop('mesa', x, z, { yaw, w, d, h, ...o }); }
  pump(x, z, y = 0) { this.box(x, z, .62, .82, y, 1.66, { vis: false, mat: 'corrug' }); this.prop('pump', x, z, { y }); }
  pole(x, z, h, o = {}) { this.box(x, z, .24, .24, 0, h, { vis: false, mat: 'metal' }); this.prop('pole', x, z, { h, ...o }); }
  machine(x, z, yaw, w, d, h, o = {}) { this.box(x, z, w, d, o.y || 0, h, { yaw, vis: false, mat: 'metal' }); (this.furn ||= []).push({ type: 'machine', w, d: d, h: h, b: this.cols[this.cols.length - 1], p: this.prop('machine', x, z, { yaw, w, d, h, ...o }) }); }
  // a way round that people sneak along, from one end to the other
  lane(p) { this.lanes.push(p.map(([x, z]) => ({ x, z }))); }
  bounds(h = 9) { const { x, z } = this.o.size; for (const s of [-1, 1]) { this.solid(0, s * (z / 2 + .5), x + 4, 1, 0, h, 'concrete', { flags: SOLID }); this.solid(s * (x / 2 + .5), 0, 1, z + 4, 0, h, 'concrete', { flags: SOLID }); } }

  finish() {
    this.bounds(9 + (this.o.base || 0)); const ex = []; // bullets follow the shape you see; the plain boxes keep doing the walking
    forget(); for (const p of this.props) { if (!FITS(p)) continue; const f = fit(p), c = Math.cos(p.yaw), s = Math.sin(p.yaw); let mat = null; for (const q of this.cols) { if (q.vis !== false || !(q.flags & BULLET)) continue; const dx = q.x - p.x, dz = q.z - p.z, lx = dx * c - dz * s, lz = dx * s + dz * c; if (lx > f.lo[0] - .15 && lx < f.hi[0] + .15 && lz > f.lo[2] - .15 && lz < f.hi[2] + .15 && q.y0 > p.y + f.lo[1] - .2 && q.y1 < p.y + f.hi[1] + .35) { q.flags &= ~BULLET; mat ||= q.mat; } }
      const own = p.own; for (const b of f.b) ex.push({ x: p.x + b[0] * c + b[2] * s, z: p.z - b[0] * s + b[2] * c, hx: b[3], hz: b[5], y0: p.y + b[1] - b[4], y1: p.y + b[1] + b[4], yaw: p.yaw, mat: mat || 'metal', flags: BULLET, own }); }
    this.cols.push(...ex); const w = new World(this.o.size); w.groundMat = SURF[this.o.ground] || 'dirt'; w.big = !!this.o.big; for (const c of this.cols) w.add(c); w.build();
    // what surface is underfoot, for footsteps
    w.patches = this.quads.map(q => ({ ...q, c: Math.cos(q.yaw), s: Math.sin(q.yaw), mat: SURF[q.mat] || 'dirt' }));
    return { ...this.o, world: w, boxes: this.boxes, quads: this.quads, props: this.props, lights: this.lights, spawns: this.spawns, neutral: this.neutral, flags: this.flags, sites: this.sites, water: this.water, lanes: this.lanes, fires: this.fires, arena: this.arena, lair: this.lair, tram: this.tram, ...(this.doors ? { doors: this.doors, rooms: this.rooms, station: this.station, under: this.under } : {}) };
  }
}
export function surfaceAt(world, x, y, z) {
  if (y > .3) { world.floor(x, y, z, .2, .1); if (world.floorBox) return world.floorBox.mat; }
  let m = world.groundMat; for (const q of world.patches || []) { if (Math.abs(q.y - y) > .35) continue; const px = x - q.x, pz = z - q.z; if (Math.abs(px * q.c - pz * q.s) < q.hx && Math.abs(px * q.s + pz * q.c) < q.hz) m = q.mat; } return m;
}
