// Floodline: a drowned downtown years after everyone left. Library north, collapsed overpass through the middle, market arcade south.
import { tidy } from './tidy.js'; import { Builder } from './build.js';
export default function () {
  const b = new Builder({ id: 'floodline', name: 'Floodline', size: { x: 74, z: 50 }, ground: 'concrete', blurb: 'A drowned downtown, taken back by green', sites: true,
    sun: { dir: [.5, .7, -.4], color: '#fff0c9', power: 2.9 }, sky: { top: '#4688b4', mid: '#b2d0cf', low: '#dde0c0', power: 1.1 }, fog: { color: '#c3d2c2', near: 22, far: 130 }, grade: { sat: 1.08, tint: [1.02, 1.0, .97] } });
  const lime = '#a9a593', br = '#a5694f', moss = '#7d8f62', tealp = '#5d8f8a';
  b.patch(0, -4.6, 76, 9, 'asphalt', { tint: '#8f978c' }); b.patch(-20, 14, 30, 20, 'tile', { tint: '#a8a690' }); b.patch(22, 14, 30, 20, 'grass', { tint: '#8fa05a' }); b.patch(-26, -17, 20, 14, 'grass', { tint: '#8fa05a' }); b.patch(28, -17, 16, 14, 'tile', { tint: '#a8a690' });
  // canal of standing water across the middle road
  b.water.push({ x: 0, z: 3.4, hx: 37, hz: 3.0, y: .07 }); b.patch(0, 3.4, 74, 6, 'dirt', { tint: '#5d6a58', y: .014 });
  // ---- library, two floors ----
  b.at(2, -17.4, 0, () => {
    b.shell(0, 0, 24, 13, 3.6, { mat: 'plaster', tint: lime, trimMat: 'concrete', trimTint: '#8a8674', floor: 'tile', floorTint: '#b5ae98', roof: false, s: [{ at: 4, w: 2.2, y1: 2.6 }, { at: 8.4, w: 2, y0: 1, y1: 2.6 }, { at: 12, w: 3, y1: 2.9 }, { at: 16.4, w: 2, y0: 1, y1: 2.6 }, { at: 20.4, w: 2, y1: 2.6 }], w: [{ at: 3, w: 1.5 }, { at: 9.4, w: 1.8, y0: 1, y1: 2.4 }], e: [{ at: 3.4, w: 1.5 }, { at: 9.6, w: 1.8, y0: 1, y1: 2.4 }] });
    // upper floor with a hole over the hall
    b.rim(24, 13, 3.6, .24, { mat: 'concrete', tint: '#b0a992' }); b.box(-8, 1.225, 8.3, 10.85, 3.6, .24, { mat: 'concrete', tint: '#b0a992' }); b.box(-5.02, -5.42, 2.35, 2.45, 3.6, .24, { mat: 'concrete', tint: '#b0a992' }); b.rail(-11.8, -4.15, -6.3, -4.15, 3.84, { tint: '#6b5a48' }); b.box(8, 0, 8.3, 13.3, 3.6, .24, { mat: 'concrete', tint: '#b0a992' }); b.box(0, -4.6, 8, 4.1, 3.6, .24, { mat: 'concrete', tint: '#b0a992' }); b.box(0, 5.8, 8, 1.6, 3.6, .24, { mat: 'concrete', tint: '#b0a992' });
    b.rail(-3.9, -2.5, -3.9, 5, 3.84, { tint: '#6b5a48' }); b.rail(3.9, -2.5, 3.9, 5, 3.84, { tint: '#6b5a48' }); b.rail(-3.8, -2.6, 3.8, -2.6, 3.84, { tint: '#6b5a48' });
    b.shell(0, 0, 24, 13, 3.0, { y: 3.84, mat: 'plaster', tint: lime, trimMat: 'concrete', trimTint: '#8a8674', s: [{ at: 4, w: 2.4, y0: .9, y1: 2.3 }, { at: 12, w: 4, y0: .9, y1: 2.3 }, { at: 20, w: 2.4, y0: .9, y1: 2.3 }], e: [{ at: 9.8, w: 1.5 }], w: [{ at: 6.5, w: 2, y0: .9, y1: 2.3 }], parapet: .5, roofMat: 'tar' });
    b.stairs(-8.5, -5.35, 0, 4.7, 1.7, 3.84, { mat: 'concrete', tint: '#b0a992' });
    b.shelf(-7.4, 1.6, 90, 3.2, 2.2, { books: 1 }); b.shelf(-5.2, -1.4, 90, 3.2, 2.2, { books: 1 }); b.shelf(6.2, 1.8, 90, 3.2, 2.2, { books: 1 }); b.shelf(8.6, -.8, 90, 3.2, 2.2, { books: 1 }); b.counter(0, -3.2, 0, 4.4, { tint: '#6f5138' }); b.desk(-1.8, 1.6, 12); b.shelf(7.4, -5.8, 0, 3, 2.2, { books: 1 }); b.shelf(6, 1.4, 90, 2.6, 2.0, { y: 3.84, books: 1 }); b.shelf(-7, .8, 0, 3, 2.0, { y: 3.84, books: 1 }); b.crate(9.6, -4.4, 1.1, { y: 3.84 }); b.desk(-8.6, 4.4, 0, 1.8, { y: 3.84 }); b.desk(8.2, 4.4, 0, 1.8, { y: 3.84 });
    b.light(-7, 0, 3.4, '#ffe6b8', 9, { fix: 'dome' }); b.light(7, 0, 3.4, '#ffe6b8', 9, { fix: 'dome' }); b.light(0, 1, 6.6, '#ffe6b8', 12, { fix: 'dome' });
  });
  b.box(17.3, -14.1, 6.4, 2, 0, 3.84, { mat: 'concrete', tint: '#9a957f', y1b: .02 }); b.box(5.2, -7.8, 2.6, 2.4, 0, 2.6, { mat: 'panel', tint: tealp }); b.trim(5.2, -7.8, 3.1, 2.9, 2.6, .16, 'metal', '#d9d8c8'); b.container(19.4, -8.2, 22, '#8f7f4e', { len: 4.8 });
  // ---- collapsed overpass: a ramp up to a deck you can fight along ----
  b.box(-2, 3.4, 15, 6.6, 3.0, .55, { mat: 'asphalt', tint: '#9a9a90' }); for (const s of [-1, 1]) { b.box(-2, 3.4 + s * 3.2, 15, .3, 3.55, .8, { mat: 'concrete', tint: '#a5a594' }); } for (const x of [-8, 4]) for (const z of [1.2, 5.6]) b.box(x, z, 1.1, 1.1, 0, 3, { mat: 'concrete', tint: '#a5a594' });
  b.box(-15.2, 3.4, 11.6, 6.4, 0, .02, { mat: 'asphalt', tint: '#8f8f86', y1b: 3.55 }); b.box(11, 3.8, 11.2, 6, 0, 3.55, { mat: 'asphalt', tint: '#8f8f86', y1b: .02 });
  b.car(-4.2, 2.4, 20, '#7d8c86', { wreck: true }); // under the deck
  b.at(0, 0, 0, () => { b.jersey(-15, 5.2, 0); }); b.box(1.8, 4.6, 4.2, 1.8, 3.55, 1.1, { vis: false, mat: 'metal' }); b.prop('car', 1.8, 4.6, { kind: 'sedan', tint: br, wreck: true, y: 3.55, yaw: 0 }); b.crate(-6.6, 2, 1.1, { y: 3.55 });
  b.box(2, -24.35, 24.6, .7, 0, 9, { vis: false, flags: 1 }); // nobody drops in behind the library
  // road lane
  b.bus(-14.6, -5.2, -10, '#7f9a8c'); b.car(17.6, -4.6, 30, '#6d7f8c', { kind: 'suv', wreck: true }); b.car(24.8, -2.4, 100, br, { kind: 'pickup', wreck: true }); b.jersey(1.8, -6.6, 4); b.jersey(7.2, -4, 90); b.container(-25.6, -5.4, 72, tealp); b.rock(11.6, -6.8, 2.6, 2.0, 1.5, 20); b.sandbags(-4.6, -4, 84, 2.4); b.at(-9.4, -8.2, 6, () => b.box(0, 0, 4.2, .4, 0, 2.6, { mat: 'brick', tint: br }));
  // ---- market arcade ----
  b.at(-16, 16.4, 0, () => {
    b.shell(0, 0, 26, 9, 3.4, { mat: 'brick', tint: br, trimTint: tealp, floor: 'tile', floorTint: '#b9ab8c', n: [{ at: 3, w: 2.4, y1: 2.6 }, { at: 8.6, w: 2.6, y0: 1, y1: 2.5 }, { at: 13, w: 2.4, y1: 2.6 }, { at: 18, w: 2.6, y0: 1, y1: 2.5 }, { at: 23, w: 2.4, y1: 2.6 }], w: [{ at: 6.4, w: 1.6 }], e: [{ at: 3, w: 1.6 }], s: [{ at: 8, w: 1.4 }, { at: 19.6, w: 1.4 }], parapet: .6, capTint: tealp });
    b.wall(-4.6, -4.4, -4.6, 4.4, 3.4, { mat: 'panel', tint: '#a99a7c', open: [{ at: 6.4, w: 1.6 }, { at: 2, w: 1.2, y0: 1, y1: 2.2 }] }); b.wall(5, -4.4, 5, 4.4, 3.4, { mat: 'panel', tint: '#a99a7c', open: [{ at: 2.4, w: 1.6 }, { at: 6.8, w: 1.4, y0: 1, y1: 2.2 }] });
    b.counter(-9, .6, 0, 4, { tint: tealp }); b.shelf(-11.4, 3.6, 0, 2, 1.9, { goods: 1 }); b.counter(0, 1.4, 90, 3, { tint: br }); b.crate(2.8, -2.6, 1.1); b.shelf(8.8, 0, 90, 3, 1.9, { goods: 1 }); b.crate(11, 3, 1.2); b.crate(-2.6, 3.2, 1.2, { yaw: 20 }); for (const x of [-9, 0, 9]) b.light(x, 0, 3.2, '#ffe2a8', 9, { fix: 'dome' });
  });
  b.crate(-20, 9.8, 1.2, { yaw: 14 }); b.crate(-8.4, 9.6, 1.1); b.dumpster(-32.3, 8.4, 84); b.jersey(-14.4, 9.2, 3); b.barrel(-24.2, 9, { tint: tealp });
  // ---- park and fallen greenhouse ----
  b.at(21, 17, 0, () => { b.box(0, 0, 9, 7, 0, .35, { mat: 'concrete', tint: '#a5a594' }); for (const x of [-4.2, 0, 4.2]) for (const z of [-3.2, 3.2]) b.box(x, z, .3, .3, .35, 3, { mat: 'metal', tint: '#d7dccb' }); b.box(0, 0, 9.4, 7.4, 3.35, .14, { mat: 'metal', tint: '#d7dccb' }); b.box(-4.2, 0, .16, 6.4, .35, 1.0, { mat: 'brick', tint: br }); b.box(0, 3.2, 8.4, .16, .35, 2.4, { mat: 'brick', tint: br }); b.box(4.2, 1.6, .16, 3.2, .35, 2.4, { mat: 'brick', tint: br }); b.prop('fountain', 0, 0, { y: .35 }); b.solid(0, 0, 2, 2, .35, 1.2, 'rock'); });
  b.tree(12.6, 13.6, { h: 6.4 }); b.tree(29.8, 11.2, { h: 7 }); b.tree(12, 21.4, { h: 6 }); b.tree(30.6, 21, { h: 6.6 }); b.tree(-28, -19.4, { h: 6.8 }); b.tree(-19, -13.4, { h: 6 }); b.tree(-31.6, -12.8, { h: 7 }); b.bush(15.6, 10.6, 1.3); b.bush(27.4, 13, 1.4); b.bush(27.6, 19.6, 1.2); b.bush(-22.6, -17.6, 1.4); b.bush(-15.4, -19.4, 1.3); b.bush(-25, -12.6, 1.3); b.bush(14.4, 18.4, 1.2);
  b.rock(-22.8, -21, 2.8, 2, 1.7, 40); b.rock(18.4, 11.4, 2.2, 1.8, 1.4, 60); b.at(25.6, 9.2, 0, () => b.box(0, 0, 3.6, .5, 0, 2.3, { mat: 'brick', tint: br })); b.at(9.2, 12.4, 90, () => b.box(0, 0, 4, .5, 0, 2.2, { mat: 'brick', tint: br }));
  // ---- east pharmacy ----
  b.at(28.4, -17, 0, () => { b.shell(0, 0, 10, 9, 3.2, { mat: 'plaster', tint: tealp, trimTint: '#d9d8c8', floor: 'tile', s: [{ at: 2.4, w: 1.6 }, { at: 6.6, w: 3, y0: 1, y1: 2.4 }], w: [{ at: 6.6, w: 1.6 }], e: [{ at: 3, w: 1.5 }], n: [{ at: 7, w: 1.4 }], parapet: .5, capTint: '#d9d8c8' }); b.shelf(-1.4, .6, 0, 3, 1.5, { goods: 1 }); b.shelf(2, -1.6, 0, 3, 1.5, { goods: 1 }); b.counter(-3.4, -2.6, 0, 2.6, { tint: '#d3d6c9' }); b.light(0, 0, 3.1, '#e4f4ff', 9, { fix: 'tube' }); });
  b.at(-29, .6, 0, () => { b.shell(0, 6.4, 5, 5, 2.8, { mat: 'concrete', tint: lime, e: [{ at: 2.5, w: 1.5 }], n: [{ at: 2.4, w: 1.5 }], w: [{ at: 2.4, w: 1.6, y0: 1, y1: 2.1 }] }); b.light(0, 6.4, 2.7, '#ffe2a8', 5, { fix: 'dome' }); });
  b.container(29.4, 4.4, 80, br); b.car(-31, 16, 80, '#7d8c86', { kind: 'van', wreck: true }); b.crate(33.4, 13.6, 1.3); b.crate(22.7, -10.6, 1.2); b.crate(21.4, -11.2, 1); b.crate(-33.6, -5, 1.3); b.jersey(32, -8.6, 10); b.crate(-20.4, 22.4, 1.2); b.crate(4.4, 21, 1.3, { yaw: 14 }); b.container(3.6, 14.4, 96, '#8f7f4e', { len: 4.6 });
  for (const [x0, z0, x1, z1] of [[-36.8, -24.8, 36.8, -24.8], [-36.8, 24.8, 36.8, 24.8], [-36.8, -24.8, -36.8, 24.8], [36.8, -24.8, 36.8, 24.8]]) b.wall(x0, z0, x1, z1, 3.2, { mat: 'concrete', tint: '#8f9483', t: .4 });
  for (const [x, z, s] of [[-12, -10, .7], [15, -10, .6], [-34, -15, .8], [34, 18, .8], [-5, 8, .5], [20, 7, .6], [8, 8.4, .5], [-33, 21, .7], [33, -10, .6], [10, -9, .5]]) b.prop('fern', x, z, { s }); for (const [x, z, y, w, r] of [[-6, -10.75, 6.6, 5, 0], [8, -10.75, 7, 4, 0], [-22, 11.75, 3.8, 4, 0], [-10, 11.75, 3.8, 5, 0], [-2, .02, 4.2, 9, 0]]) b.prop('vines', x, z, { y, w, yaw: r });
  b.prop('backdrop', 0, 0, { kind: 'ruins' });
  for (const [x, z] of [[-34.6, -10], [-34.8, -2], [-34.6, 2.4], [-34.6, 11], [-34, 19.4], [-32, -21.6], [-34.6, -18], [-27.4, 22.6], [-31.6, -7.6], [-24, .4 - 1]]) b.spawn(0, x, z, -90);
  for (const [x, z] of [[34.8, -12.8], [34.8, -5.6], [34.6, .6], [34.8, 8], [34.6, 16.6], [31, 23], [22, 22.6], [34.8, -21], [27.6, -9.8], [25, 5.6]]) b.spawn(1, x, z, 90);
  for (const [x, z, a] of [[-13.4, -22, -90], [18.6, -21.4, 90], [-7, 22.8, 0], [12.6, 17, 0], [-18, 22.6, 0], [18, -17.6, 90], [-15.4, -11, -90]]) b.spawn(-1, x, z, a);
  b.flag('A', -22.6, -9.6); b.flag('B', -1.4, 3.4 - .2); b.flag('C', 21, 11.8 - 2); b.site('A', 9, -14.4); b.site('B', 21, 13); tidy(b); return b.finish();
}
