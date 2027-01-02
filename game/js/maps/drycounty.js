// Dry County: a dead filling station off a desert highway. Motel balcony north, store in the middle, diner and garage south.
import { Builder } from './build.js';
export default function () {
  const b = new Builder({ id: 'drycounty', name: 'Dry County', size: { x: 64, z: 44 }, ground: 'sand', blurb: 'A dead filling station off the desert highway', sites: true,
    sun: { dir: [-.55, .62, .42], color: '#ffd9a0', power: 3.3 }, sky: { top: '#3f7fb8', mid: '#b9cfd2', low: '#e9c999', power: 1.05 }, fog: { color: '#dcc6a0', near: 30, far: 190 }, grade: { sat: 1.06, tint: [1.03, 1.0, .95] } });
  const cream = '#d9c7a3', teal = '#5f9a94', red = '#a8432f';
  // ground
  b.patch(0, 10, 66, 7.4, 'asphalt'); for (let x = -30; x <= 30; x += 5) b.patch(x, 10, 2.2, .16, 'plaster', { y: .02, tint: '#e8d9a0' }); b.patch(0, 6.5, 66, .14, 'plaster', { y: .02, tint: '#d8d4c8' }); b.patch(0, 13.5, 66, .14, 'plaster', { y: .02, tint: '#d8d4c8' });
  b.patch(3, -9, 42, 9, 'asphalt', { tint: '#b7aea0', y: .009 }); for (let x = -14; x <= 14; x += 3.5) b.patch(x, -11.2, .12, 3.4, 'plaster', { y: .02, tint: '#d8d4c8' });
  b.patch(4, .5, 24, 12, 'concrete', { tint: '#c4b9a4', y: .011 });
  // ---- motel, two floors ----
  b.at(0, -17.9, 0, () => {
    const doors = [-10.5, -3.5, 3.5, 10.5].map(x => ({ at: x + 14 + 1.6, w: 1.15 })), wins = [-10.5, -3.5, 3.5, 10.5].map(x => ({ at: x + 14 - 1.4, w: 1.7, y0: 1.0, y1: 2.1 }));
    b.shell(0, 0, 28, 6.4, 3, { mat: 'plaster', tint: cream, trimTint: teal, floor: 'carpet', floorTint: '#7d5548', roof: false, s: [...doors, ...wins], w: [{ at: 3.2, w: 1.2 }], e: [{ at: 3.2, w: 1.2 }] });
    for (const x of [-7, 0, 7]) b.wall(x, -3.2, x, 3.2, 3, { mat: 'panel', tint: '#c9b592', open: [{ at: x ? 4.6 : 1.8, w: 1.5, y1: 2.2, trim: '#5b4a3a' }] });
    for (const [x, f] of [[-10.5, 1], [-3.5, -1], [3.5, 1], [10.5, -1]]) { b.prop('bed', x + f * 2, -1.9, { tint: '#8c3f36' }); b.solid(x + f * 2, -1.9, 1.7, 2.1, 0, .44, 'carpet'); b.desk(x - f * 2.3, -2.6, 0, 1.4); b.light(x, .3, 2.75, '#ffcf8a', 5, { fix: 'dome' }); }
    // upper floor slab and walkway
    b.box(0, .95, 28.3, 8.3, 3, .2, { mat: 'concrete', tint: '#b8ab95' }); for (let x = -13.6; x <= 13.7; x += 6.8) b.box(x, 4.85, .22, .22, 0, 6.3, { mat: 'metal', tint: teal });
    b.rail(-14.1, 5.0, 14.1, 5.0, 3.2, { tint: teal });
    b.shell(0, 0, 28, 6.4, 2.8, { y: 3.2, mat: 'plaster', tint: cream, trimTint: teal, s: [{ at: 3, w: 1.2 }, { at: 6.4, w: 2, y0: .95, y1: 2.1 }, { at: 11.2, w: 1.7, y0: .95, y1: 2.1 }, { at: 16.8, w: 1.7, y0: .95, y1: 2.1 }, { at: 21.6, w: 2, y0: .95, y1: 2.1 }, { at: 25, w: 1.2 }], roofMat: 'tar', parapet: .4, capTint: teal });
    b.box(0, 1.1, 28.6, 8.2, 6.0, .16, { mat: 'tar', tint: '#8a7d6c' });
    for (const x of [-7, 7]) b.wall(x, -3.2, x, 3.2, 2.8, { y: 3.2, mat: 'panel', tint: '#c9b592', open: [{ at: 4.2, w: 1.4, trim: '#5b4a3a' }] });
    b.patch(0, 0, 27.6, 6.1, 'carpet', { y: 3.215, tint: '#6d5a4c' });
    for (const x of [-10.5, 0, 10.5]) b.light(x, .2, 5.8, '#ffcf8a', 5, { fix: 'dome' });
    b.crate(-1.6, -1.8, 1.1, { y: 3.2 }); b.crate(1.9, .8, 1.0, { y: 3.2, yaw: 20 }); b.prop('bed', -11.6, -1.9, { y: 3.2, tint: '#4f6f78' }); b.solid(-11.6, -1.9, 1.7, 2.1, 3.2, .44, 'carpet'); b.prop('bed', 11.6, -1.9, { y: 3.2, tint: '#4f6f78' }); b.solid(11.6, -1.9, 1.7, 2.1, 3.2, .44, 'carpet');
    b.stairs(-17.1, 4.05, 0, 5.6, 1.7, 3.2, { mat: 'metal', tint: teal, open: true }); b.stairs(17.1, 4.05, 180, 5.6, 1.7, 3.2, { mat: 'metal', tint: teal, open: true });
  });
  b.prop('sign', -21.5, -14.5, { kind: 'motel', yaw: 90, h: 7 }); b.solid(-21.5, -14.5, .5, .5, 0, 7, 'metal');
  // parking lot
  b.car(-11.6, -11, 92, '#7e8f94'); b.car(-1.2, -11.2, 88, red, { kind: 'pickup' }); b.car(9.4, -10.6, 97, '#cbb98c', { kind: 'suv' });
  b.dumpster(13.6, -7.3, 90); b.crate(-17.8, -7.9, 1.2); b.crate(-17.9, -6.6, .9, { yaw: 25 }); b.barrel(-18.8, -8.7, { tint: '#5a7f86' });
  // ---- store ----
  b.at(-.5, .4, 0, () => {
    b.shell(0, 0, 11, 7.6, 3.3, { mat: 'plaster', tint: '#cfd3c6', trimTint: red, trimMat: 'metal', floor: 'tile', floorTint: '#cfc9b8', n: [{ at: 2.2, w: 1.5 }, { at: 7.4, w: 2.6, y0: 1, y1: 2.3 }], s: [{ at: 8.8, w: 1.5 }, { at: 3.6, w: 3.4, y0: 1, y1: 2.4 }], e: [{ at: 2.1, w: 1.6 }, { at: 5.4, w: 2, y0: 1, y1: 2.4 }], w: [{ at: 5.4, w: 1.4 }], parapet: .7, capTint: red });
    b.trim(0, -3.98, 11.4, .16, 2.75, .55, 'panel', red); b.trim(0, 3.98, 11.4, .16, 2.75, .55, 'panel', red);
    b.shelf(-1.7, -1.1, 0, 3.2, 1.45, { goods: 1 }); b.shelf(1.6, 1.2, 0, 3.2, 1.45, { goods: 1 }); b.counter(-3.9, -1.6, 90, 2.6, { tint: red }); b.shelf(4.2, -3.2, 0, 2, 2.1, { goods: 1 });
    b.prop('fridge', -1.4, 3.35, { w: 2.4, yaw: 180 }); b.solid(-1.4, 3.35, 2.4, .7, 0, 2.05, 'corrug'); b.light(-2.4, 0, 3.2, '#dff2ff', 9, { fix: 'tube' }); b.light(2.6, 0, 3.2, '#dff2ff', 9, { fix: 'tube' });
  });
  b.prop('sign', 5.9, 6.0, { kind: 'gas', yaw: 0, h: 6.2 }); b.solid(5.9, 6.0, .45, .45, 0, 6.2, 'metal');
  // canopy
  b.at(13, 0, 0, () => { b.box(0, 0, 10, 8.4, 4.5, .55, { mat: 'panel', tint: '#d9d4c4' }); b.trim(0, 0, 10.2, 8.6, 4.68, .24, 'panel', red); for (const [x, z] of [[-3.4, -2.4], [-3.4, 2.4], [3.4, -2.4], [3.4, 2.4]]) b.box(x, z, .34, .34, 0, 4.5, { mat: 'metal', tint: '#c9c4b4' }); for (const z of [-2.4, 2.4]) { b.box(0, z, 5, 1, 0, .16, { mat: 'concrete' }); b.pump(-1.3, z, .16); b.pump(1.4, z, .16); } b.car(.4, 0, 4, '#88a0a5', { kind: 'sedan', wreck: true }); b.light(0, -2.4, 4.45, '#fff0cc', 5, { fix: 'tube' }); b.light(0, 2.4, 4.45, '#fff0cc', 5, { fix: 'tube' }); });
  b.crate(19.8, -2.2, 1.2); b.crate(20, -.9, 1.0, { yaw: 12 }); b.crate(19.8, -2.1, .9, { y: 1.2, yaw: 30 }); b.sandbags(20.2, 2.2, 78, 2.6);
  // car wash: in from the parking lot, through between the brushes, out onto the road. A van is next in line
  b.at(-14.6, .2, 0, () => {
    const T = { mat: 'tile', tint: '#9fc0bd' }; b.wall(-2.7, -4, -2.7, 4, 3.2, { ...T, open: [{ at: 2.1, w: 1.5 }] }); b.wall(2.7, -4, 2.7, 4, 3.2, { ...T, open: [{ at: 2.1, w: 1.5 }, { at: 5.9, w: 1.7, y0: 1, y1: 2.3 }] }); b.box(0, 0, 5.9, 8.4, 3.2, .3, { mat: 'tar' });
    for (const s of [-1, 1]) { b.trim(0, 4.12 * s, 6, .2, 2.7, .8, 'panel', teal); b.prop('wash', 0, 4.23 * s, { yaw: s > 0 ? 0 : 180, y: 2.86 }); } b.patch(0, 0, 5.2, 8, 'concrete', { tint: '#93a09c', y: .015 }); for (const x of [-1, 1]) b.trim(x, 0, .1, 7.6, 0, .07, 'metal', '#d0a53a');
    for (const z of [-.2, 2.3]) for (const s of [-1, 1]) { b.prop('brush', 2.05 * s, z, {}); b.solid(2.05 * s, z, .8, .8, 0, 2.3, 'carpet'); } b.prop('roller', 0, -2.9, { w: 4.4, y: 2.35 }); b.light(0, 1, 3.1, '#bfe8ff', 7, { fix: 'tube' }); b.light(0, -1.6, 3.1, '#bfe8ff', 5, { fix: 'tube' });
  });
  b.tank(-8.3, -4.2, 0, 2.8, .62, '#d8d6cc'); b.crate(-20.6, 3.6, 1.2); b.barrel(-21.6, 3.0, { tint: '#8d4a34' }); b.jersey(-22.6, -2.4, 84); b.rock(-22.5, -6.6, 1.8, 1.4, 1.2, 20);
  // ---- road ----
  b.bus(-3.2, 10.6, 13, '#c9a33a'); b.car(8.6, 9, -24, '#4c6c86', { wreck: true }); b.car(-18.3, 9.3, 172, '#a9a49a', { kind: 'van' }); b.jersey(17.4, 11.8, 70); b.car(23.4, 10.8, 32, red, { kind: 'suv', wreck: true }); b.barrel(3.6, 12.6, { tint: '#8d4a34' }); b.barrel(3.0, 13.2, { tint: '#8d4a34' }); b.jersey(-21.4, 11.4, 80); b.sandbags(-10.2, 13.3, 6, 2.6);
  // ---- diner ----
  b.at(-14.2, 17.7, 0, () => {
    b.shell(0, 0, 13, 6.8, 3.1, { mat: 'panel', tint: '#b9d0cc', trimTint: '#d9d9d2', trimMat: 'metal', floor: 'tile', floorTint: '#d9cfc0', n: [{ at: 2, w: 2.6, y0: 1, y1: 2.35 }, { at: 5.6, w: 1.5 }, { at: 9.4, w: 3.4, y0: 1, y1: 2.35 }], e: [{ at: 4.8, w: 1.5 }], w: [{ at: 1.9, w: 1.4 }], parapet: .5, capTint: red });
    b.trim(0, -3.5, 13.3, .14, 2.5, .22, 'metal', '#c9ccc8'); b.counter(1.2, 1.2, 0, 6.6, { tint: red }); b.wall(-6.4, 2.0, -2.8, 2.0, 3.1, { mat: 'tile', tint: '#c9c2b0' });
    for (const x of [-4.9, 2.2, 5]) { b.prop('booth', x, -2.35, { tint: red }); b.solid(x, -2.35, 1.9, 1.2, 0, 1.05, 'carpet'); } for (const x of [-.8, .6, 2, 3.4]) b.prop('stool', x, .35, { tint: red }); b.light(-3, -.8, 3, '#ffe2ae', 8, { fix: 'dome' }); b.light(3, -.8, 3, '#ffe2ae', 8, { fix: 'dome' }); b.light(2, 2.5, 3, '#eaf6ff', 5, { fix: 'tube' }); b.shelf(-5.4, 3.0, 0, 1.6, 1.9);
  });
  b.prop('sign', -21.6, 16.2, { kind: 'diner', yaw: 90, h: 6.4 }); b.solid(-21.6, 16.2, .45, .45, 0, 6.4, 'metal');
  // alley
  b.dumpster(-5.4, 16.2, 90); b.crate(-3.2, 20.4, 1.3); b.crate(-1.8, 20.5, 1.0, { yaw: 10 }); b.silo(.4, 17.6, 1.25, 4.6, '#9c9384'); b.crate(3.4, 15.4, 1.2, { yaw: 14 }); b.crate(3.3, 15.5, .8, { y: 1.2, yaw: 40 });
  // ---- garage ----
  b.at(12.6, 17.7, 0, () => {
    b.shell(0, 0, 15, 6.8, 4.2, { mat: 'corrug', tint: '#8fa3a0', trimTint: '#d0a53a', trimMat: 'metal', floor: 'concrete', floorTint: '#8f8a80', n: [{ at: 3.4, w: 3.6, y1: 3.1 }, { at: 9, w: 3.6, y1: 3.1 }, { at: 13, w: 1.6, y0: 1, y1: 2.2 }], w: [{ at: 4.6, w: 1.4 }], e: [{ at: 2, w: 1.5 }], roofMat: 'corrug', roofTint: '#7d8886' });
    b.car(-1.1, .1, 90, '#7a2d2a', { kind: 'pickup' }); b.wall(3.6, -.6, 3.6, 3.4, 2.7, { mat: 'panel', tint: '#b8aa88', open: [{ at: 1.1, w: 1.3 }] }); b.desk(6, 2.6, 0, 1.8); b.shelf(-5.6, 3.0, 0, 3, 2.2); b.prop('tires', -6.7, -2.2, { n: 5 }); b.solid(-6.7, -2.2, .8, .8, 0, 1.15, 'carpet'); b.prop('tires', 4.6, -2.7, { n: 4 }); b.solid(4.6, -2.7, .8, .8, 0, .95, 'carpet'); b.crate(1.9, 2.6, 1.1); b.barrel(1.1, 2.9, { tint: '#4f6f78' }); b.light(-4, 0, 4, '#ffe9c0', 12, { fix: 'tube' }); b.light(1, 0, 4, '#ffe9c0', 12, { fix: 'tube' }); b.light(5.6, 1.2, 4, '#ffe9c0', 7, { fix: 'tube' });
  });
  // edges
  for (const [x0, z0, x1, z1] of [[-31.8, -21.8, -14.4, -21.8], [14.4, -21.8, 31.8, -21.8], [-31.8, -21.8, -31.8, 21.8], [31.8, -21.8, 31.8, 21.8], [-31.8, 21.8, -20.8, 21.8], [20.3, 21.8, 31.8, 21.8], [-7.6, 21.8, 5, 21.8], [-20.8, 21.8, -20.8, 21.2], [-7.6, 21.8, -7.6, 21.2], [5, 21.8, 5, 21.2], [20.3, 21.8, 20.3, 21.2], [-14.4, -21.8, -14.4, -21.2], [14.4, -21.8, 14.4, -21.2]]) b.fence(x0, z0, x1, z1, 2.8);
  b.rock(-29.4, -17.6, 3.4, 2.6, 1.9, 30); b.rock(28.6, -17.2, 3.2, 3, 2.1, 70); b.container(-26.4, 5.2, 78, '#8a5a3a'); b.container(26, -5.6, 100, '#4f6f78'); b.car(-25.6, -10.6, 100, '#5a5d52', { kind: 'pickup', wreck: true }); b.sandbags(26.2, 6.4, 84, 3); b.rock(27.6, 17.4, 2.6, 2.2, 1.5, 10); b.rock(-28.6, 17.8, 2.6, 2.4, 1.6, 50); b.crate(23.2, 17.8, 1.2); b.crate(-24.4, 18.6, 1.2, { yaw: 30 }); b.crate(22.4, -15.8, 1.3); b.crate(22.2, -14.5, 1, { yaw: 18 });
  // sight breakers: restroom block, propane shed, trailers, billboard
  b.at(24.6, .8, 0, () => { b.shell(0, 0, 4.4, 5.2, 2.8, { mat: 'brick', tint: '#b98d6c', trimTint: teal, floor: 'tile', floorTint: '#b9b4a6', n: [{ at: 2.2, w: 1.4 }], s: [{ at: 2.2, w: 1.4 }], parapet: .3, capTint: teal }); b.wall(-2.1, 0, -.3, 0, 2.8, { mat: 'tile', tint: '#9fc0bd' }); b.light(.6, 0, 2.7, '#dff2ff', 5, { fix: 'tube' }); });
  b.container(17.8, -8.4, 28, '#b9b2a0'); b.container(18.2, 7.2, 76, '#a8432f', { open: true }); b.container(4.4, -5.9, 176, '#6f7d5a', { len: 4.4 });
  b.at(-25.6, -2.6, 8, () => { b.box(0, 0, 3.4, 3.6, 0, 2.7, { mat: 'corrug', tint: '#9c8d72' }); b.trim(0, 0, 3.7, 3.9, 2.7, .14, 'corrug', '#6f665a'); });
  b.car(-14.5, -7.1, -90, '#c9a33a', { kind: 'van' }); b.at(12.4, 12.7, -8, () => { b.box(0, 0, 4.6, .22, .5, 2.5, { mat: 'panel', tint: '#e0d6bf' }); b.box(-1.9, 0, .2, .2, 0, .5, { mat: 'metal' }); b.box(1.9, 0, .2, .2, 0, .5, { mat: 'metal' }); b.prop('billboard', 0, 0, { w: 4.6, h: 2.5, y: .5 }); });
  b.pole(-23.4, 6, 8, { kind: 'power' }); b.pole(24.4, 14.2, 8, { kind: 'power' }); b.pole(0.2, 14.4, 8, { kind: 'power' });
  for (const [x, z, s] of [[-19, -5, .5], [22, 7.4, .5], [-27, 12.6, .6], [28.6, 9, .6], [-8.4, 6, .4], [18.4, -4.8, .4], [28, -12, .6], [-27.6, -4, .5]]) b.prop('scrub', x, z, { s });
  b.prop('backdrop', 0, 0, { kind: 'desert' });
  for (const [x, z] of [[-29, -12], [-29, -8], [-29.4, -4], [-29, 0], [-30, 8.4], [-29.4, 12], [-26, 15], [-26, -15], [-24, -18.6], [-24.4, 0.6]]) b.spawn(0, x, z, -90);
  for (const [x, z] of [[29, -12], [29, -8], [29.4, -1.6], [29, 1.6], [29.4, 6.6], [29.4, 12], [26, 15], [26, -14], [25.4, -18.6], [23.4, -9.6]]) b.spawn(1, x, z, 90);
  for (const [x, z, a] of [[-19.4, -18.6, -90], [19.6, -18.4, 90], [-22.8, 14.6, -90], [21.8, 19.8, 90], [-3.6, 18.2, 0], [2.4, 20, 0], [-10.4, -17.4, 180], [10.4, -17.4, 180]]) b.spawn(-1, x, z, a);
  b.flag('A', -20.6, -10.4); b.flag('B', -.4, .6); b.flag('C', 22.2, 6.4); b.site('A', 10.4, -16.6); b.site('B', 9, 16.2);
  return b.finish();
}
