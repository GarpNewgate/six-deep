// Copper Basin, the map for Dynamic Warfare and the only one bigger than Possum City. A dry highland between two fortresses, with eight outposts in it.
// Everything in the west half stands again in the east half, turned around, so neither army has the better ground. Mountains decide where the roads can go.
import { tidy } from './tidy.js'; import { Builder } from './build.js'; import { Rng } from '../sim/util.js';
export const HALF = { x: 380, z: 220 };
export default function () {
  const X = HALF.x, Z = HALF.z, r = new Rng(417), b = new Builder({ id: 'basin', name: 'Copper Basin', size: { x: X * 2, z: Z * 2 }, ground: 'dirt', groundTint: '#b39a78', blurb: 'A dry highland between two fortresses, and eight outposts that decide who gets to the other one', big: true, lm: 3072,
    sun: { dir: [.55, .62, .38], color: '#ffe0b0', power: 3.2 }, sky: { top: '#5b8fc0', mid: '#b7cad2', low: '#ecd2a4', power: 1.15 }, fog: { color: '#d9c5a2', near: 90, far: 430 }, grade: { sat: 1.04, tint: [1.03, 1.0, .95] } });
  const MUD = ['#c9ab82', '#bfa078', '#d3b78f', '#b99a74'], CON = '#b9b2a2', DARK = '#4b4f4a', WOODS = '#7a5c3c', CAMO = '#6f7352', warm = '#ffdfae', cold = '#e4efff', keep = [], flags = [], hqs = [], stores = []; let T = '#5f7f97', H = 0, rd = 0;
  const free = (x, z, rr) => { const p = b.p(x, z); keep.push([p.x, p.z, rr]); };
  // one of everything for the west, and the same again for the east
  const both = fn => { for (H of [0, 1]) { T = H ? '#a8553c' : '#4f7792'; b.at(0, 0, H ? 180 : 0, fn); } };
  const road = (L, w, tint = '#c4ad88') => { for (let i = 0; i < L.length - 1; i++) { const [x0, z0] = L[i], [x1, z1] = L[i + 1], l = Math.hypot(x1 - x0, z1 - z0); b.patch((x0 + x1) / 2, (z0 + z1) / 2, l + w * .5, w, 'dirt', { yaw: Math.atan2(-(z1 - z0), x1 - x0) * 180 / Math.PI, tint, y: .012 + .004 * (rd++ % 9) }); for (let k = 0; k <= l; k += 5) free(x0 + (x1 - x0) * k / l, z0 + (z1 - z0) * k / l, w / 2 + .8); } };

  // ================= what the place is built of =================
  // a mud brick house: one room or two, steps up the side, and a roof to lie on
  const house = (x, z, yaw, w, d, o = {}) => b.at(x, z, yaw, () => {
    const t = o.tint || r.pick(MUD), h = 2.9, y = h + .22, S = { mat: 'plaster', tint: t }, a = w / 2, c = d / 2, two = o.up && d > 6; free(0, 0, Math.hypot(w, d) / 2 + 2.2);
    b.shell(0, 0, w, d, h, { ...S, t: .34, trimTint: WOODS, floor: 'dirt', floorTint: '#a78f6e', roofMat: 'plaster', roofTint: t, s: [{ at: w * .32, w: 1.5 }, { at: w * .74, w: 1.3, y0: .9, y1: 2.2 }], n: w > 7 ? [{ at: w * .7, w: 1.4 }, { at: w * .25, w: 1.2, y0: .9, y1: 2.2 }] : [{ at: w * .5, w: 1.2, y0: .9, y1: 2.2 }], e: [{ at: d * .5, w: 1.3, y0: .9, y1: 2.2 }] });
    if (w > 8.4) b.wall(w * .08, -c + .17, w * .08, c - .17, h, { ...S, t: .22, trimTint: WOODS, open: [{ at: d * .5, w: 1.4 }] });
    b.stairs(-a - .78, c - 2.55, 90, 5.1, 1.2, y, { mat: 'plaster', tint: t }); const q = [0, -c, w + .3, .26]; b.box(...q, y, .82, S); b.box(0, c, w + .3, .26, y, .82, S); b.box(a, 0, .26, d - .26, y, .82, S); if (d > 2.4) b.box(-a, 1.0, .26, d - 2.26, y, .82, S);
    b.light(w > 8.4 ? -w * .22 : 0, 0, h - .1, warm, 7); if (w > 8.4) b.light(w * .3, 0, h - .1, warm, 5); if (two) { const W = w * .5; b.shell(a - W / 2, 0, W, d, 2.6, { y, ...S, t: .3, trimTint: WOODS, roofMat: 'plaster', roofTint: t, w: [{ at: d * .62, w: 1.4 }], e: [{ at: d * .3, w: 1.3, y0: .9, y1: 2.2 }], s: [{ at: W * .5, w: 1.3, y0: .9, y1: 2.2 }], n: [{ at: W * .5, w: 1.3, y0: .9, y1: 2.2 }] }); b.light(a - W / 2, 0, y + 2.5, warm, 5); }
    const k = r.int(0, 2); if (k === 0) b.desk(-a + 1.5, -c + .62, 0, 1.7); if (k === 1) b.crate(-a + .9, -c + .95, 1); if (k === 2) b.barrel(-a + .7, -c + .75); if (!two) { b.crate(a - 1, c - .85, 1, { y }); }
  });
  // a low wall of field stones, with gaps where it fell down
  const stones = (x0, z0, x1, z1, h = .86) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 7)); for (let i = 0; i < n; i++) { const a = (i + .08) / n, e = (i + 1 - r.range(.06, .26)) / n; b.wall(x0 + (x1 - x0) * a, z0 + (z1 - z0) * a, x0 + (x1 - x0) * e, z0 + (z1 - z0) * e, h, { mat: 'rock', tint: '#b9a07c', t: .44 }); } };
  const tower = (x, z, yaw) => b.at(x, z, yaw, () => { const M = { mat: 'metal', tint: DARK }; free(0, 0, 5); for (const i of [-1, 1]) for (const j of [-1, 1]) b.box(i * 1.4, j * 1.4, .18, .18, 0, 6.6, M); b.box(0, 0, 3.2, 3.2, 4.2, .16, { mat: 'planks', tint: WOODS }); b.stairs(-4.5, 0, 0, 5.8, 1.1, 4.36, { mat: 'metal', tint: DARK, open: true }); for (const [a, c, e, f] of [[1.5, -1.5, 1.5, 1.5], [-1.5, -1.5, 1.5, -1.5], [-1.5, 1.5, 1.5, 1.5]]) b.wall(a, c, e, f, 1.0, { y: 4.36, mat: 'corrug', tint: CAMO, t: .1 }); b.box(0, 0, 3.7, 3.7, 6.6, .12, { mat: 'corrug', tint: T }); });
  const Q = (v, s) => +(Math.round(v / s) * s).toFixed(2); /* a few sizes of each, so that they can be drawn together */
  const pit = (x, z, yaw, w = 4.6) => b.at(x, z, yaw, () => { free(0, 0, w * .8); b.sandbags(w / 2, 0, 90, w); b.sandbags(.2, -w / 2, 0, w - 1); b.sandbags(.2, w / 2, 0, w - 1); });
  const wreck = (x, z, yaw, kind, tint) => { b.car(x, z, yaw, tint || r.pick(['#7d6a4e', '#6d705a', '#8a5a3e', '#5d6468']), { kind, wreck: true }); free(x, z, 3.6); };
  const shed = (x, z, yaw, w, d, h, o) => b.at(x, z, yaw, () => { free(0, 0, Math.hypot(w, d) / 2 + 2); b.shell(0, 0, w, d, h, { mat: 'corrug', tint: '#9a9684', trimMat: 'metal', trimTint: T, floor: 'concrete', floorTint: '#a59d8d', roofMat: 'corrug', roofTint: '#8d8877', ...o }); });

  // three stores under one roof
  const mart = (x, z, yaw) => b.at(x, z, yaw, () => { free(0, 0, 7); const M = { mat: 'metal', tint: DARK }; b.patch(0, -.6, 9.6, 5, 'concrete', { tint: '#a99c86', y: .05 }); b.wall(-4.6, 1.3, 4.6, 1.3, 2.9, { mat: 'corrug', tint: T, t: .12 }); for (const i of [-4.5, 4.5]) b.box(i, -2.6, .16, .16, 0, 2.9, M); b.box(0, -.7, 9.6, 4.4, 2.9, .12, { mat: 'corrug', tint: '#8d8877' }); b.light(0, -.6, 2.8, warm, 14, { fix: 'tube' }); ['guns', 'gear', 'air'].forEach((k, i) => { const p = b.p(-3 + i * 3, .75), q = b.p(-3 + i * 3, -.25); b.solid(-3 + i * 3, .75, 1.3, .7, 0, 1.2, 'metal'); stores.push({ k, x: p.x, y: 0, z: p.z, yaw: Math.atan2(p.x - q.x, p.z - q.z), team: H }); }); });

  // ================= mountains =================
  const M = (x, z, w, d, h, yaw) => { b.mesa(x, z, w, d, h, yaw); const n = Math.ceil(Math.max(w, d) / 8), c = Math.cos(yaw * Math.PI / 180), s = Math.sin(yaw * Math.PI / 180); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const u = i / n * w / 2, v = j / n * d / 2; free(x + u * c + v * s, z - u * s + v * c, 6.2); } };
  both(() => {
    M(-258, -66, 30, 62, 15, 7); M(-240, -32, 26, 30, 11, 30); M(-256, 84, 28, 58, 14, -9); M(-238, 52, 22, 26, 10, 20); M(-278, -98, 24, 26, 10, 40); // the pass in front of the fortress
    M(-158, -66, 78, 30, 15, 13); M(-128, -84, 42, 34, 12, -20); M(-152, 84, 66, 30, 14, -11); M(-118, 96, 36, 26, 10, 25); // between the home outposts and the radio post
    M(-34, -66, 58, 26, 15, -9); M(-10, -48, 40, 24, 12, 14); M(-132, -172, 34, 22, 11, 10); M(-126, 158, 44, 22, 11, -14);
    M(-52, 78, 40, 24, 12, 12); // the middle, north and south of the narrow pass
    for (let x = -X; x < 4; x += 42) { M(x + r.range(-4, 4) + 16, -Z + r.range(2, 7), 52, r.range(16, 24), r.range(13, 21), r.range(-5, 5)); M(x + r.range(-4, 4) + 16, Z - r.range(2, 7), 52, r.range(16, 24), r.range(13, 21), r.range(-5, 5)); }
    for (let z = -Z + 20; z < Z - 10; z += 40) M(-X + r.range(0, 4), z + 10, r.range(14, 20), 50, r.range(13, 20), r.range(-4, 4));
  });
  M(0, 0, 26, 18, 9, 22); // a rock in the middle of the road: two ways around it

  // ================= roads =================
  both(() => {
    road([[-286, 10], [-236, 10], [-178, 8], [-112, 22]], 7); road([[-80, 18], [-44, 14], [-22, 18], [0, 16]], 7); road([[-292, -38], [-292, -116], [-252, -136], [-226, -134]], 6); road([[-292, 58], [-292, 112], [-252, 128], [-220, 126]], 6);
    road([[-196, -134], [-132, -138], [-82, -156]], 6); road([[-188, 122], [-150, 124], [-96, 126], [-64, 150], [0, 158]], 6); road([[-206, -112], [-198, -60], [-196, 4]], 5); road([[-204, 104], [-196, 60], [-196, 14]], 5); road([[-94, 42], [-88, 84], [-90, 126]], 5); road([[-92, -4], [-82, -60], [-76, -136]], 5);
  });

  // ================= the fortresses =================
  both(() => b.at(-322, 10, 0, () => {
    const C = { mat: 'concrete', tint: CON, t: .5 }, h = 4.4, W = (...q) => b.wall(...q, h, C); free(-4, 0, 44); free(-4, -34, 26); free(-4, 34, 26); b.patch(-5, 0, 72, 88, 'concrete', { tint: '#a79d8b', y: .008 });
    W(31, -44, 31, -5); W(31, 5, 31, 44); W(-42, -44, 2, -44); W(9, -44, 31, -44); W(-42, 44, 2, 44); W(9, 44, 31, 44); W(-42, -44, -42, 44); for (const s of [-1, 1]) { b.box(31, s * 5.4, 1.5, 1.2, 0, 5.4, { mat: 'concrete', tint: T }); b.sandbags(38, s * 7.5, 90, 3.4); b.jersey(44, s * 3.6, 90); b.jersey(5.5, s * 48.5, 0); b.jersey(2.4, s * 51, 20); }
    // the command post: three ways in, and the room everybody is after in the middle
    b.shell(-6, 0, 20, 17, 3.3, { mat: 'concrete', tint: '#a8a294', t: .44, trimMat: 'metal', trimTint: T, floor: 'tile', floorTint: '#8f8c84', roofMat: 'concrete', roofTint: '#9c968a', parapet: .82, e: [{ at: 8.5, w: 2 }, { at: 3, w: 1.6, y0: .9, y1: 2.2 }, { at: 14, w: 1.6, y0: .9, y1: 2.2 }], n: [{ at: 4, w: 1.7 }, { at: 13, w: 1.6, y0: .9, y1: 2.2 }], s: [{ at: 4, w: 1.7 }, { at: 13, w: 1.6, y0: .9, y1: 2.2 }] });
    const I = { mat: 'panel', tint: '#b9b4a4', t: .2 }; b.wall(-10.5, -8.3, -10.5, 8.3, 3.3, { ...I, open: [{ at: 3, w: 1.6, trim: '#8d9194' }, { at: 13.6, w: 1.6, trim: '#8d9194' }] }); b.wall(-1.6, -8.3, -1.6, 8.3, 3.3, { ...I, open: [{ at: 4.6, w: 1.7, trim: '#8d9194' }, { at: 12, w: 1.7, trim: '#8d9194' }] });
    b.machine(-9.9, 0, 90, 4.4, .9, 2, { kind: 'rack', tint: DARK }); b.desk(-2.2, .05, -90, 2.2, { pc: 1 }); b.desk(1.2, -7.75, 0, 2.2, { pc: 1 }); b.shelf(1.6, 7.92, 180, 2.4); b.crate(-14.9, .4, 1.2); b.machine(-15.2, -2.4, 90, 2, .9, 1.9, { kind: 'gen', tint: T }); for (const [x, z] of [[-6, -4], [-6, 4], [-13, 0], [1, 0]]) b.light(x, z, 3.2, cold, 9, { fix: 'tube' });
    b.stairs(-18.0, -2, 90, 6, 1.4, 3.52, { mat: 'metal', tint: DARK, open: true }); b.box(-17.1, -5.9, 3.2, 1.8, 3.36, .16, { mat: 'plate', tint: DARK });
    hqs[H] = { ...b.p(-6, 4.4), y: 0, team: H };
    // barracks, motor shed, two towers, stores
    for (const s of [-1, 1]) { shed(-22, s * 30, 0, 19, 8, 2.9, { mat: 'planks', tint: '#8b7654', trimMat: 'wood', floor: 'planks', w: [{ at: 4, w: 1.6 }], e: [{ at: 4, w: 1.6 }], [s > 0 ? 'n' : 's']: [{ at: 9.5, w: 1.6 }, { at: 4, w: 1.4, y0: .9, y1: 2.2 }, { at: 15, w: 1.4, y0: .9, y1: 2.2 }] }); for (const x of [-27, -22.5, -18]) { b.prop('bunk', x, s * 32.9, { yaw: 90 }); b.solid(x, s * 32.9, 2, .9, 0, 1.75, 'metal'); } b.light(-26, s * 30, 2.8, warm, 7); b.light(-18, s * 30, 2.8, warm, 7); tower(24, s * 37, s > 0 ? 0 : 0); }
    b.container(12, 27, 12, '#6b7a55', { open: 2 }); b.container(13, 31.6, 0, '#8a5b41'); b.container(-3, 36.5, 90, T); b.container(13, -30, -8, '#6b7a55', { open: 2 }); b.container(-2, -35, 90, '#8a5b41'); b.tank(20, -20, 90, 6, 1.1, '#c9c2ae'); wreck(18, 17, 24, 'pickup', CAMO); b.car(15, -13, 90, CAMO, { kind: 'pickup' }); b.car(20, 9.5, 84, CAMO, { kind: 'van' });
    for (const [x, z, a] of [[14, 4.4, 90], [14, -4.4, 90], [7, 14.5, 0], [7, -14.5, 0], [-12, 17, 0], [-12, -17, 0], [26, -28, 60], [26, 26, -60]]) b.sandbags(x, z, a, 3); for (const [x, z] of [[9.5, 8.5], [9.5, -8.8], [22, 24], [0, 20], [1, -21], [-34, -20]]) b.crate(x, z, r.chance(.5) ? 1.3 : 1); b.mesa(-51, 0, 12, 60, 15, 0);
    mart(-39.6, 20.4, -90); for (const s of [0, 1, 2, 3, 4, 5, 6, 7]) for (const x of [-38.5, -35]) { const p = b.p(x, -14 + s * 4), y = b.t.yaw * 180 / Math.PI; b.spawn(H, p.x, p.z, y - 90); } b.pole(33.5, -9, 9, { kind: 'light' });
  }));

  // ================= A and H: the motor pool =================
  both(() => b.at(-211, -134, 0, () => {
    b.patch(0, 0, 46, 38, 'concrete', { tint: '#a99c86', y: .009 }); free(0, 0, 30); shed(-7, -11, 0, 24, 13, 5, { s: [{ at: 6, w: 4.6, y1: 3.6 }, { at: 17.5, w: 4.6, y1: 3.6 }], n: [{ at: 20, w: 1.7 }], w: [{ at: 6.5, w: 1.7 }], e: [{ at: 7, w: 2.4, y0: .9, y1: 2.2 }] }); b.car(-12.8, -11.5, 90, CAMO, { kind: 'pickup' }); b.machine(-1, -16.6, 0, 2.4, 1, 1.9, { kind: 'press', tint: T }); b.shelf(-9, -17.1, 0, 2.6); b.crate(3.3, -6.3, 1.3); b.crate(-17.9, -6.2, 1); b.light(-13, -11, 4.9, cold, 12, { fix: 'tube' }); b.light(-1, -11, 4.9, cold, 12, { fix: 'tube' });
    b.silo(13, -12, 2.2, 5.5, '#c8c0aa'); b.silo(18.4, -12, 2.2, 5.5, '#c8c0aa'); house(16, 12, 180, 8.6, 6.4); b.container(-14, 13, 90, '#8a5b41', { open: 2 }); b.car(-4, 5, 20, CAMO, { kind: 'van' }); wreck(6, 3.5, -62, 'pickup'); b.car(-6.5, 16, 92, '#7d7a5e', { kind: 'pickup' }); for (const [x, z, a] of [[0, 21, 0], [-22, 3, 90], [23, 1, 90], [9, -5, 0], [5, 17, 90]]) b.sandbags(x, z, a, 3); b.barrel(9.8, -9); b.barrel(10.5, -8.5); b.crate(-20.2, -16.4, 1.3); tower(20, -21, 180); stones(-25, 20, -8, 23); stones(8, 24, 25, 20); pit(-27, -6, 180);
    flags.push({ ...b.p(0, 2), kind: 'motor', H });
  }));
  // ================= B and G: the armoury, a village with a walled yard =================
  both(() => b.at(-204, 126, 0, () => {
    free(0, 0, 31); b.patch(0, 0, 44, 40, 'dirt', { tint: '#c2aa84', y: .009 }); b.at(-4, -9, 0, () => { b.shell(0, 0, 15, 10, 3.2, { mat: 'concrete', tint: '#b3a78f', t: .4, trimMat: 'metal', trimTint: T, floor: 'concrete', floorTint: '#9a917f', roofMat: 'concrete', roofTint: '#a99e88', parapet: .82, s: [{ at: 3.5, w: 1.8 }, { at: 11.5, w: 1.6, y0: .9, y1: 2.2 }], e: [{ at: 5, w: 1.8 }], n: [{ at: 11, w: 1.5, y0: .9, y1: 2.2 }, { at: 4, w: 1.6 }] }); b.shelf(-7.0, 1.6, 90, 2.6); b.machine(.4, -4.35, 0, 2, .9, 1.9, { kind: 'rack', tint: DARK }); b.crate(4.6, -3.4, 1.3); b.crate(1.2, 3.9, 1); b.mil(-1, .6, 2.2, 1, .88, { yaw: 10 }); b.light(-3, 0, 3.1, cold, 10, { fix: 'tube' }); b.light(4, 0, 3.1, cold, 8, { fix: 'tube' }); });
    b.stairs(-13.0, -8.5, 90, 5.6, 1.3, 3.42, { mat: 'concrete', tint: '#b3a78f' }); house(15, -13, -90, 8.8, 6.6, { up: 1 }); house(15, 11, 180, 8.6, 6.4); house(-16, 13, 90, 8.6, 6.4, { up: 1 }); b.container(3, 15, 0, '#6b7a55', { open: 2 }); for (const [x, z, a] of [[-4, 7, 0], [6, 5, 90], [-22, -2, 90], [23, -1, 90], [-5, 22, 0]]) b.sandbags(x, z, a, 3.2); b.mil(0, 3, 2, 1, .88); b.mil(-8.5, 2, 1.6, 1.1, .88, { yaw: 30 }); b.barrel(7.4, -5.4); stones(-24, -20, -10, -21); stones(2, -22, 24, -21); stones(-25, 22, -12, 22.5); stones(0, 24.5, 24, 21); tower(-22, -14, 0); wreck(4, -17.3, 8, 'van'); pit(28, 4, 0);
    flags.push({ ...b.p(0, 1), kind: 'arms', H });
  }));
  // ================= C and F: the radio post, on a shelf of rock above the road =================
  both(() => b.at(-96, 20, 0, () => {
    const y = 3; free(0, 0, 30); b.box(0, 0, 40, 34, 0, y, { mat: 'rock', tint: '#b09470' }); b.ramp(-27, 5, 0, 14, 7, y, { mat: 'dirt', tint: '#bda480' }); b.ramp(27, -5, 180, 14, 7, y, { mat: 'dirt', tint: '#bda480' }); b.stairs(-8, -20.2, -90, 6.4, 3, y, { mat: 'rock', tint: '#a88d6a' }); b.stairs(8, 20.2, 90, 6.4, 3, y, { mat: 'rock', tint: '#a88d6a' });
    b.at(0, 0, 0, () => {
      b.shell(-3, -7, 13, 8, 3, { mat: 'panel', tint: '#c3bba6', trimMat: 'metal', trimTint: T, t: .3, roofMat: 'tar', parapet: .82, s: [{ at: 3, w: 1.6 }, { at: 9, w: 1.6, y0: .9, y1: 2.2 }], e: [{ at: 4, w: 1.7 }], n: [{ at: 6.5, w: 1.6, y0: .9, y1: 2.2 }] }); b.machine(-8.6, -7.6, 90, 3, .9, 1.9, { kind: 'console', tint: DARK }); b.desk(-1, -10.35, 0, 2, { pc: 1 }); b.crate(2.6, -4.1, 1); b.light(-4, -7, 2.9, cold, 9, { fix: 'tube' });
      b.stairs(-11.3, -6.6, -90, 5.4, 1.2, 3.22, { mat: 'metal', tint: DARK, open: true }); b.solid(12, -9, 1.6, 1.6, 0, 9, 'metal'); b.prop('mast', 12, -9, { h: 24, tint: H ? '#b2533f' : '#4f7792' }); b.prop('dish', 12.5, 11, { r: 2.2, yaw: 40 }); b.solid(12.5, 11, 1.7, 1.7, 0, 2.6, 'metal'); b.container(-11, 11, 0, '#6b7a55', { open: 2 }); house(4, 10.5, 180, 7.4, 6);
      for (const [x, z, a] of [[18.6, 6, 90], [18.6, -13, 90], [-18.6, 12, 90], [-18.6, -6, 90], [-15, -15.6, 0], [1, -15.6, 0], [-3, 15.6, 0], [15, 15.6, 0], [0, 1, 0], [7, -2, 90]]) b.sandbags(x, z, a, 3.2); b.crate(-5, 3, 1.3); b.mil(5, 3.6, 2, 1, .88, { yaw: 20 }); b.barrel(-14, -3);
    }, y);
    flags.push({ ...b.p(0, 0), y, kind: 'radio', H });
  }));
  // ================= D and E: the gun battery, in the ruins of a caravanserai =================
  both(() => b.at(-64, -166, 0, () => {
    free(0, 0, 33); const S = { mat: 'plaster', tint: '#cbb18a', t: .6 }, W = (...q) => b.wall(...q); b.patch(0, 0, 42, 36, 'sand', { tint: '#cdb48c', y: .009 });
    W(-22, -18, -6, -18, 3.6, { ...S, open: [{ at: 8, w: 2, y1: 2.4, trim: false }] }); W(2, -18, 22, -18, 2.4, S); W(-22, 18, -2, 18, 2.8, { ...S, open: [{ at: 14, w: 2.2, y1: 2.3, trim: false }] }); W(6, 18, 22, 18, 3.6, { ...S, open: [{ at: 9, w: 1.7, y1: 2.3, trim: false }] }); W(-22, -18, -22, -5, 3.6, S); W(-22, 5, -22, 18, 2.6, S); W(22, -18, 22, -4, 3.6, { ...S, open: [{ at: 7, w: 1.7, y1: 2.3, trim: false }] }); W(22, 4, 22, 18, 3.6, S);
    b.shell(-15, -12.2, 11, 9, 3.1, { ...S, t: .4, trimTint: WOODS, floor: 'dirt', floorTint: '#a78f6e', roofMat: 'plaster', roofTint: '#cbb18a', skip: ['n', 'w'], s: [{ at: 3, w: 1.7 }, { at: 8, w: 1.4, y0: .9, y1: 2.2 }], e: [{ at: 5, w: 1.7 }] }); b.light(-15, -12, 3, warm, 8); b.shell(15.5, 12.4, 11, 9, 3.1, { ...S, t: .4, trimTint: WOODS, floor: 'dirt', floorTint: '#a78f6e', roofMat: 'plaster', roofTint: '#cbb18a', skip: ['s', 'e'], n: [{ at: 8, w: 1.7 }, { at: 3, w: 1.4, y0: .9, y1: 2.2 }], w: [{ at: 4, w: 1.7 }] }); b.light(15.5, 12, 3, warm, 8); b.crate(-18.6, -15, 1.3); b.mil(18.5, 15.5, 2, 1, .88);
    for (const [x, z, a] of [[10, -10, 35], [1.5, -11, 50], [-12, 9, 20], [-3, 10, 30]]) { b.solid(x, z, 1.6, 2, 0, 1.25, 'metal', { yaw: a }); b.prop('gun', x, z, { yaw: a }); b.at(x, z, a, () => { b.sandbags(1.9, 0, 90, 3.6); b.mil(-.4, 2.5, 1.5, .8, .6); }); }
    for (const [x, z, a] of [[0, 0, 0], [6, 3, 90], [-7, -2, 90], [-27, 0, 90], [27, 0, 90], [0, 24, 0], [-2, -23, 0]]) b.sandbags(x, z, a, 3.2); house(0, 31, 180, 8.6, 6.4); tower(-27, 15, 0); stones(8, 27, 24, 30); wreck(13, 2, 70, 'pickup');
    flags.push({ ...b.p(0, 1.5), kind: 'guns', H });
  }));

  // ================= villages and what the war left on the road =================
  both(() => {
    house(-186, -6, 90, 8.6, 6.4); house(-170, 24, 180, 8.8, 6.6, { up: 1 }); house(-207, 23, 0, 8.6, 6.4); house(-172, -20, -90, 7, 6); stones(-182, 34, -160, 36); stones(-204, -8, -192, -18); wreck(-180, 9, 12, 'van'); b.bus(-150, 12, 6, '#8a7a4e'); free(-150, 12, 7);
    house(-60, 110, 0, 8.6, 6.4, { up: 1 }); house(-78, 104, 90, 8.6, 6.4); house(-48, 126, 180, 8.8, 6.6); house(-76, 168, 0, 8.6, 6.4); stones(-66, 138, -52, 139); stones(-88, 142, -78, 152); wreck(-82, 134, -40, 'pickup');
    house(-110, -48, 20, 8.6, 6.4); house(-60, -28, 180, 8.6, 6.4); house(-98, -60, 110, 7.4, 6); stones(-74, -38, -66, -52); wreck(-88, -32, 80, 'van'); house(-250, 150, 10, 8.6, 6.4); house(-262, -168, -10, 8.6, 6.4); house(-164, -166, 0, 8.8, 6.6, { up: 1 }); house(-166, 168, 180, 8.6, 6.4); house(-22, -104, 190, 8.8, 6.6, { up: 1 }); house(-38, -110, 100, 7.4, 6); stones(-30, -118, -12, -122); stones(-176, -146, -160, -150);
    mart(-62, 50, 0); mart(-22, -136, 0);
    house(-32, 36, 0, 8.6, 6.4); house(-36, 54, 90, 7.4, 6); wreck(-30, 9, 24, 'pickup'); wreck(-15, 20, 84, 'van'); b.container(-50, 22, 40, '#8a5b41'); free(-50, 22, 5); for (const [x, z, a] of [[-38, 8, 70], [-22, 26, 20], [-58, 9, 90], [-126, 30, 70], [-214, 2, 90], [-222, 16, 90]]) { b.sandbags(x, z, a, 3.2); free(x, z, 2.4); }
  });
  for (const s of [-1, 1]) { b.jersey(s * 17, s * -12, s * 30); free(s * 17, s * -12, 2); }

  // ================= rocks, bushes and dead trees on everything that is still open =================
  both(() => { for (let x = -X + 18; x < 0; x += 11.5) for (let z = -Z + 22; z < Z - 18; z += 11.5) { const px = x + r.range(-4, 4), pz = z + r.range(-4, 4), p = b.p(px, pz), k = r.next(); if (px > -3) continue; const s = k < .42 ? 2.2 : k < .5 ? 3.4 : 1.6; if (keep.some(q => Math.hypot(q[0] - p.x, q[1] - p.z) < q[2] + s)) continue;
    if (k < .42) { const h = r.chance(.45) ? .88 : Q(r.range(1.5, 2.3), .4); b.rock(px, pz, Q(r.range(1.7, 3.3), .8), Q(r.range(1.4, 2.6), .8), h / .9, r.range(0, 180)); if (r.chance(.4)) b.prop('scrub', px + 2, pz + 1, { s: Q(r.range(.5, .9), .2) }); } else if (k < .5) b.rock(px, pz, Q(r.range(4, 6), 1), Q(r.range(3, 4.4), .7), Q(r.range(2.6, 4.2), .8), r.range(0, 180)); else if (k < .62) b.bush(px, pz, Q(r.range(.9, 1.5), .3)); else if (k < .68) b.tree(px, pz, { h: Q(r.range(4, 6), 1) }); else if (k < .74) { stones(px - 4, pz, px + 4, pz + r.range(-2, 2)); } else if (k < .9) b.prop('scrub', px, pz, { s: Q(r.range(.5, 1), .2) }); } });

  // names from west to east, the way a map is read
  const N = { motor: ['A', 'H'], arms: ['B', 'G'], radio: ['C', 'F'], guns: ['D', 'E'] }; for (const f of flags) { f.id = N[f.kind][f.H]; } flags.sort((a, c) => a.id < c.id ? -1 : 1); for (const f of flags) b.flag(f.id, f.x, f.z, f.y || 0);
  tidy(b); const m = b.finish(); m.flags.forEach((f, i) => Object.assign(f, { kind: flags[i].kind, home: flags[i].H, r: 11 })); m.hq = hqs; m.stores = stores; m.moon = 1.9; m.stand = { x: -296, y: 0, z: 10 }; return m;
}
