// Static collision world. Everything solid is a box turned around the y axis, optionally with a sloped top.
// Movement uses upright cylinders, bullets and sight use rays. A 2D grid keeps both cheap.
export const SOLID = 1, BULLET = 2, SIGHT = 4;
export const STEP = 0.46;
const CELL = 3;

// Bullet resistance per metre of material, and how it sounds/looks when hit.
export const MATS = {
  concrete: { pen: 240 }, brick: { pen: 220 }, plaster: { pen: 90 }, wood: { pen: 60 }, metal: { pen: 330 }, sheet: { pen: 120 },
  dirt: { pen: 400 }, sand: { pen: 400 }, snow: { pen: 200 }, glass: { pen: 10 }, cloth: { pen: 25 }, asphalt: { pen: 400 }, tile: { pen: 200 },
  foliage: { pen: 4 }, water: { pen: 60 }, rock: { pen: 500 }, grass: { pen: 400 },
};

export class World {
  constructor(size) {
    this.minX = -size.x / 2 - 3; this.minZ = -size.z / 2 - 3;
    this.maxX = size.x / 2 + 3; this.maxZ = size.z / 2 + 3;
    this.nx = Math.ceil((this.maxX - this.minX) / CELL); this.nz = Math.ceil((this.maxZ - this.minZ) / CELL);
    this.boxes = []; this.cells = null; this.stamp = 0;
    this.hit = { t: 0, nx: 0, ny: 0, nz: 0, box: null, exit: 0 };
    this.groundMat = 'dirt';
  }
  add(b) {
    const o = {
      x: b.x, z: b.z, y0: b.y0, y1: b.y1, y1b: b.y1b ?? b.y1, hx: b.hx, hz: b.hz, yaw: b.yaw || 0,
      c: Math.cos(b.yaw || 0), s: Math.sin(b.yaw || 0), mat: b.mat || 'concrete', flags: b.flags ?? 7, stamp: 0, id: this.boxes.length, tag: b.tag, th: b.th || 0,
    };
    o.top = Math.max(o.y1, o.y1b); o.sloped = o.y1 !== o.y1b;
    this.boxes.push(o); return o;
  }
  build() {
    this.cells = Array.from({ length: this.nx * this.nz }, () => []);
    for (const b of this.boxes) {
      const ex = Math.abs(b.c) * b.hx + Math.abs(b.s) * b.hz, ez = Math.abs(b.s) * b.hx + Math.abs(b.c) * b.hz;
      const x0 = this.cx(b.x - ex), x1 = this.cx(b.x + ex), z0 = this.cz(b.z - ez), z1 = this.cz(b.z + ez);
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) this.cells[j * this.nx + i].push(b);
    }
    this.near = [];
  }
  cx(x) { const i = Math.floor((x - this.minX) / CELL); return i < 0 ? 0 : i >= this.nx ? this.nx - 1 : i; }
  cz(z) { const i = Math.floor((z - this.minZ) / CELL); return i < 0 ? 0 : i >= this.nz ? this.nz - 1 : i; }

  // First thing hit by a ray. Returns the shared hit record or null.
  ray(ox, oy, oz, dx, dy, dz, max, mask = BULLET, skip = null, any = false) {
    const st = ++this.stamp, h = this.hit; let best = max, found = false;
    if (dy < -1e-6 && mask !== 0) { const t = -oy / dy; if (t >= 0 && t < best) { best = t; found = true; h.box = null; h.nx = 0; h.ny = 1; h.nz = 0; h.exit = 1e9; } }
    let i = Math.floor((ox - this.minX) / CELL), j = Math.floor((oz - this.minZ) / CELL);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const tdx = Math.abs(dx) < 1e-9 ? 1e9 : CELL / Math.abs(dx), tdz = Math.abs(dz) < 1e-9 ? 1e9 : CELL / Math.abs(dz);
    let tx = Math.abs(dx) < 1e-9 ? 1e9 : ((this.minX + (i + (dx > 0 ? 1 : 0)) * CELL) - ox) / dx;
    let tz = Math.abs(dz) < 1e-9 ? 1e9 : ((this.minZ + (j + (dz > 0 ? 1 : 0)) * CELL) - oz) / dz;
    let enter = 0;
    while (enter <= best) {
      if (i >= 0 && j >= 0 && i < this.nx && j < this.nz) {
        const c = this.cells[j * this.nx + i];
        for (let k = 0; k < c.length; k++) {
          const b = c[k];
          if (b.stamp === st || !(b.flags & mask) || b === skip) continue;
          b.stamp = st; const ye = oy + dy * best; if (dy > 0 ? b.y0 > ye || b.top < oy : b.y0 > oy || b.top < ye) continue;
          if (this.rayBox(b, ox, oy, oz, dx, dy, dz, best)) { best = R.t; found = true; h.box = b; h.exit = R.exit; h.nx = R.nx; h.ny = R.ny; h.nz = R.nz; if (any) { h.t = best; return h; } }
        }
      } else if ((i < 0 && si < 0) || (j < 0 && sj < 0) || (i >= this.nx && si > 0) || (j >= this.nz && sj > 0)) break;
      if (tx < tz) { enter = tx; tx += tdx; i += si; } else { enter = tz; tz += tdz; j += sj; }
      if (enter > 1e8) break;
    }
    const v = this.movers && this.mov; if (v) { let a = 0, e = best; for (const [o, d, lo, hi] of [[ox, dx, v.x0, v.x1], [oz, dz, v.z0, v.z1], [oy, dy, v.y0, v.y1]]) { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { a = 1; e = 0; break; } } else { const p = (lo - o) / d, q = (hi - o) / d; a = Math.max(a, Math.min(p, q)); e = Math.min(e, Math.max(p, q)); } } if (a <= e) for (const b of this.movers) if (b.flags & mask && b !== skip && this.rayBox(b, ox, oy, oz, dx, dy, dz, best)) { best = R.t; found = true; h.box = b; h.exit = R.exit; h.nx = R.nx; h.ny = R.ny; h.nz = R.nz; if (any) { h.t = best; return h; } } }
    if (!found) return null;
    h.t = best; return h;
  }
  rayBox(b, ox, oy, oz, dx, dy, dz, max) {
    const px = ox - b.x, pz = oz - b.z;
    const lx = px * b.c - pz * b.s, lz = px * b.s + pz * b.c, ldx = dx * b.c - dz * b.s, ldz = dx * b.s + dz * b.c;
    let t0 = 0, t1 = max === Infinity ? 1e9 : 1e9, ax = -1, sg = 0;
    // x slab
    if (Math.abs(ldx) < 1e-9) { if (lx < -b.hx || lx > b.hx) return false; }
    else { let a = (-b.hx - lx) / ldx, c = (b.hx - lx) / ldx, s = -1; if (a > c) { const q = a; a = c; c = q; s = 1; } if (a > t0) { t0 = a; ax = 0; sg = s; } if (c < t1) t1 = c; if (t0 > t1) return false; }
    if (Math.abs(ldz) < 1e-9) { if (lz < -b.hz || lz > b.hz) return false; }
    else { let a = (-b.hz - lz) / ldz, c = (b.hz - lz) / ldz, s = -1; if (a > c) { const q = a; a = c; c = q; s = 1; } if (a > t0) { t0 = a; ax = 2; sg = s; } if (c < t1) t1 = c; if (t0 > t1) return false; }
    if (Math.abs(dy) < 1e-9) { if (oy < b.y0 || oy > b.top) return false; }
    else { let a = (b.y0 - oy) / dy, c = (b.top - oy) / dy, s = -1; if (a > c) { const q = a; a = c; c = q; s = 1; } if (a > t0) { t0 = a; ax = 1; sg = s; } if (c < t1) t1 = c; if (t0 > t1) return false; }
    let slopeHit = false;
    if (b.sloped) { // keep the part under the sloped top: y - k*lx - m <= 0
      const k = (b.y1b - b.y1) / (2 * b.hx), m = b.y1 + k * b.hx;
      const f0 = oy - k * lx - m, fd = dy - k * ldx;
      if (Math.abs(fd) < 1e-9) { if (f0 > 0) return false; }
      else { const t = -f0 / fd; if (fd < 0) { if (t > t0) { t0 = t; slopeHit = true; } } else if (t < t1) t1 = t; if (t0 > t1) return false; }
      if (b.th) { // a slab with a sloped underside, so there is room below: y - k*lx - m + th >= 0
        const g0 = f0 + b.th; if (Math.abs(fd) < 1e-9) { if (g0 < 0) return false; } else { const t = -g0 / fd; if (fd > 0) { if (t > t0) { t0 = t; slopeHit = true; } } else if (t < t1) t1 = t; if (t0 > t1) return false; }
      }
    }
    if (t0 >= max || (ax < 0 && !slopeHit)) return false; // starting inside does not count
    R.t = t0; R.exit = t1;
    if (slopeHit || ax === 1) { R.nx = 0; R.ny = slopeHit ? 1 : sg; R.nz = 0; }
    else if (ax === 0) { R.nx = b.c * sg; R.ny = 0; R.nz = -b.s * sg; }
    else { R.nx = b.s * sg; R.ny = 0; R.nz = b.c * sg; }
    return true;
  }
  // Clear line between two points?
  clear(ax, ay, az, bx, by, bz, mask = SIGHT) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 1e-4) return true;
    // what stood in the way last time usually still does
    const l = this.wasIn; if (l && l.id >= 0 && l.flags & mask && this.rayBox(l, ax, ay, az, dx / d, dy / d, dz / d, d - 0.02)) return false;
    const h = this.ray(ax, ay, az, dx / d, dy / d, dz / d, d - 0.02, mask, null, true); if (!h) return true; if (h.box) this.wasIn = h.box; return false;
  }
  gather(x, z, r) {
    const st = ++this.stamp, out = this.near; out.length = 0;
    const x0 = this.cx(x - r), x1 = this.cx(x + r), z0 = this.cz(z - r), z1 = this.cz(z + r);
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const c = this.cells[j * this.nx + i];
      for (let k = 0; k < c.length; k++) { const b = c[k]; if (b.stamp !== st && (b.flags & SOLID)) { b.stamp = st; out.push(b); } }
    }
    const v = this.movers && this.mov; if (v && x > v.x0 - r && x < v.x1 + r && z > v.z0 - r && z < v.z1 + r) for (const b of this.movers) out.push(b);
    return out;
  }
  topAt(b, x, z) {
    if (!b.sloped) return b.y1;
    let lx = (x - b.x) * b.c - (z - b.z) * b.s; lx = lx < -b.hx ? -b.hx : lx > b.hx ? b.hx : lx;
    return b.y1 + (lx + b.hx) / (2 * b.hx) * (b.y1b - b.y1);
  }
  // underside at a spot; r leaves room for something wide
  botAt(b, x, z, r = 0) { return b.th ? Math.max(b.y0, this.topAt(b, x, z) - b.th - r * Math.abs(b.y1b - b.y1) / (2 * b.hx)) : b.y0; }
  over(b, x, z, r) { // does a circle touch the footprint?
    const px = x - b.x, pz = z - b.z, lx = Math.abs(px * b.c - pz * b.s) - b.hx, lz = Math.abs(px * b.s + pz * b.c) - b.hz;
    if (lx <= 0 && lz <= 0) return true;
    const ex = lx > 0 ? lx : 0, ez = lz > 0 ? lz : 0; return ex * ex + ez * ez < r * r;
  }
  floor(x, y, z, r = 0.22, up = STEP) { // highest standable top at or under y + up
    let f = 0; this.floorBox = null; const n = this.gather(x, z, r);
    for (let i = 0; i < n.length; i++) { const b = n[i]; if (!this.over(b, x, z, r)) continue; const t = this.topAt(b, x, z); if (t <= y + up && t > f) { f = t; this.floorBox = b; } }
    return f;
  }
  ceiling(x, y, z, r = 0.25) {
    let c = 1e9; const n = this.gather(x, z, r);
    for (let i = 0; i < n.length; i++) { const b = n[i]; const u = b.th ? this.botAt(b, x, z, r) : b.y0; if (u >= y && u < c && this.over(b, x, z, r)) c = u; }
    return c;
  }
  // Is a standing cylinder free here?
  free(x, y, z, r, h) {
    const n = this.gather(x, z, r);
    for (let i = 0; i < n.length; i++) { const b = n[i]; if (this.botAt(b, x, z, r) < y + h && this.topAt(b, x, z) > y + 0.02 && this.over(b, x, z, r)) return false; }
    return true;
  }
  // Push a cylinder out of walls. p has x, y, z. Returns true when something was touched.
  push(p, r, h, step) {
    let touched = false;
    for (let it = 0; it < 3; it++) {
      let moved = false; const n = this.gather(p.x, p.z, r + 0.1);
      for (let i = 0; i < n.length; i++) {
        const b = n[i]; if (b.y0 >= p.y + h - .03 || b.top <= p.y + step) continue;
        const px = p.x - b.x, pz = p.z - b.z, lx = px * b.c - pz * b.s, lz = px * b.s + pz * b.c;
        const qx = lx < -b.hx ? -b.hx : lx > b.hx ? b.hx : lx, qz = lz < -b.hz ? -b.hz : lz > b.hz ? b.hz : lz;
        let ex = lx - qx, ez = lz - qz; const d2 = ex * ex + ez * ez;
        if (d2 >= r * r) continue;
        if (b.sloped && this.topAt(b, p.x, p.z) <= p.y + step) continue;
        if (b.th) { const under = this.botAt(b, p.x, p.z), k = (b.y1b - b.y1) / (2 * b.hx); if (under >= p.y + h) continue; if (d2 <= 1e-8 && under > p.y + .5) { const mv = (p.y + h - under) / Math.abs(k) * Math.sign(k); p.x += mv * b.c; p.z += -mv * b.s; moved = touched = true; continue; } } // under the stairs: back to where there is head room
        if (b.sloped && d2 <= 1e-8) { const t = this.topAt(b, p.x, p.z); if (t <= p.y + .7) { p.y = t; continue; } } // landing on a flight of stairs at speed: onto it, not out through the wall beside it
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; ex *= k; ez *= k; }
        else { const dx = b.hx - Math.abs(lx), dz = b.hz - Math.abs(lz); if (dx < dz) { ex = (dx + r) * (lx < 0 ? -1 : 1); ez = 0; } else { ez = (dz + r) * (lz < 0 ? -1 : 1); ex = 0; } }
        p.x += ex * b.c + ez * b.s; p.z += -ex * b.s + ez * b.c; moved = touched = true;
      }
      if (!moved) break;
    }
    return touched;
  }
}
const R = { t: 0, exit: 0, nx: 0, ny: 0, nz: 0 };
