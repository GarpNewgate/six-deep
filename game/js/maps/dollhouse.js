// Dollhouse: a mock-up suburb built for a blast test. Two houses, one street, no patience. The small one.
import { Builder } from './build.js';
export default function () {
  const b = new Builder({ id: 'dollhouse', name: 'Dollhouse', size: { x: 50, z: 32 }, ground: 'grass', blurb: 'A pretend suburb on a very real test range', small: true, sites: true,
    sun: { dir: [.4, .72, .5], color: '#fff2d6', power: 3.1 }, sky: { top: '#3f8fd0', mid: '#a8d3e6', low: '#f0e2c0', power: 1.1 }, fog: { color: '#d5dccc', near: 40, far: 200 }, grade: { sat: 1.14, tint: [1.02, 1.01, .97] } });
  const mint = '#8fc0a8', peach = '#e0a07a', cream = '#efe6cf', red = '#b9473a', blue = '#4f86ad';
  b.patch(0, 0, 13, 34, 'asphalt', { tint: '#a9a7a0' }); for (let z = -14; z <= 14; z += 4) b.patch(0, z, .16, 2, 'plaster', { y: .02, tint: '#f0dca0' }); for (const s of [-1, 1]) { b.patch(s * 7.3, 0, 1.6, 34, 'concrete', { tint: '#cfc9ba' }); b.patch(s * 11, 9.4, 6, 4.6, 'concrete', { tint: '#c4beae' }); }
  const house = (col, trim, sofa) => { // front faces +x
    b.shell(0, 0, 9.6, 10.6, 3, { mat: 'planks', tint: col, trimTint: cream, floor: 'planks', floorTint: '#a07c55', roof: false, e: [{ at: 2.4, w: 2.4, y0: .95, y1: 2.2 }, { at: 6.0, w: 1.4 }], w: [{ at: 3, w: 1.5 }, { at: 7.8, w: 2.0, y0: 1, y1: 2.2 }], n: [{ at: 6.6, w: 1.8, y0: 1, y1: 2.2 }], s: [{ at: 5.7, w: 1.4 }] });
    b.wall(-.6, -5.2, -.6, .4, 3, { mat: 'plaster', tint: '#e2d3b0', open: [{ at: 3.6, w: 1.5 }] }); b.stairs(-2.2, 4.42, 0, 3.2, 1.5, 3.2, { mat: 'planks', tint: '#8a6844' }); b.wall(-3.5, 3.55, -.6, 3.55, 2.2, { mat: 'plaster', tint: '#e2d3b0' });
    // upstairs: slab with a stairwell gap at the back
    b.rim(9.6, 10.6, 3, .2, { mat: 'planks', tint: cream });
    b.box(2.1, 0, 5.4, 10.6, 3, .2, { mat: 'planks', tint: '#a98a62' }); b.box(-2.7, -1.3, 4.2, 8, 3, .2, { mat: 'planks', tint: '#a98a62' });
    b.shell(0, 0, 9.6, 10.6, 2.7, { y: 3.2, mat: 'planks', tint: col, trimTint: cream, roof: false, e: [{ at: 3, w: 2.6, y0: .85, y1: 2.1 }, { at: 7.6, w: 2.0, y0: .85, y1: 2.1 }], w: [{ at: 3.2, w: 1.5 }], s: [{ at: 7.2, w: 1.6, y0: .9, y1: 2.0 }] }); b.wall(-.4, -5.2, -.4, 2.2, 2.7, { y: 3.2, mat: 'plaster', tint: '#e2d3b0', open: [{ at: 5.8, w: 1.5 }] }); b.rail(-4.6, 2.8, -.6, 2.8, 3.2, { tint: cream });
    b.box(0, 0, 10.4, 11.4, 5.9, .2, { mat: 'planks', tint: trim }); b.prop('roof', 0, 0, { y: 6.1, w: 10.8, d: 11.8, h: 1.9, tint: trim }); for (const s of [0, 180]) b.at(0, 0, s, () => b.box(-2.7, 0, 5.4, 11.8, 6.1, .01, { vis: false, mat: 'planks', y1b: 8 })); b.box(-1.6, -2.4, .7, .7, 6.1, 2.6, { vis: false, mat: 'brick' });
    // back balcony with stairs to the garden
    b.box(-6.2, -2.1, 2.8, 3.6, 3.0, .2, { mat: 'planks', tint: cream }); b.rail(-7.6, -3.9, -7.6, -.3, 3.2, { tint: cream }); b.rail(-7.6, -3.9, -4.9, -3.9, 3.2, { tint: cream }); b.stairs(-6.6, 1.9, 90, 4.4, 1.6, 3.2, { mat: 'planks', tint: cream, open: true }); for (const z of [-3.8, -.4]) b.box(-7.5, z, .16, .16, 0, 3, { mat: 'wood', tint: cream });
    b.prop('couch', 2.7, -3.9, { yaw: 0, tint: sofa }); b.solid(2.7, -3.9, 2.2, .95, 0, .85, 'carpet'); b.counter(3.3, 3.6, 0, 2.2, { tint: trim }); b.prop('fridge', -4.2, -4.6, { w: .9, yaw: 90 }); b.solid(-4.2, -4.6, .8, .9, 0, 2.0, 'corrug'); b.desk(-2.4, -2.2, 0, 1.6); b.prop('bed', 3.4, 3.4, { y: 3.2, tint: sofa }); b.solid(3.4, 3.4, 1.7, 2.1, 3.2, .44, 'carpet'); b.crate(3.6, -4.3, 1, { y: 3.2 }); b.desk(-3.2, -4.6, 0, 1.4, { y: 3.2 });
    b.light(2.2, -1.4, 2.9, '#ffe0a8', 8, { fix: 'dome' }); b.light(-2.6, -2, 2.9, '#ffe0a8', 7, { fix: 'dome' }); b.light(2.2, 0, 5.8, '#ffe0a8', 7, { fix: 'dome' }); b.light(-2.6, -1.6, 5.8, '#ffe0a8', 6, { fix: 'dome' });
  };
  b.at(-13.4, -1.6, 0, () => house(mint, '#4f7a68', red)); b.at(13.4, 1.6, 180, () => house(peach, '#9a4f38', blue));
  // garages
  for (const [x, z, a, c, t] of [[-11.8, 9.8, 0, mint, '#4f7a68'], [11.8, -9.8, 180, peach, '#9a4f38']]) b.at(x, z, a, () => { b.shell(0, 0, 6.4, 5.4, 2.8, { mat: 'planks', tint: c, trimTint: cream, floor: 'concrete', e: [{ at: 2.7, w: 3.4, y1: 2.3 }], w: [{ at: 2.6, w: 1.4 }], roofMat: 'planks', roofTint: t }); b.shelf(-.6, 2.2, 0, 2.4, 1.9); b.crate(1.8, -1.8, 1); b.crate(-1.4, 3.42, 1.25); b.light(0, 0, 2.7, '#ffe9c4', 6, { fix: 'tube' }); });
  // street
  b.bus(-1.6, -3.4, 70, '#d9b13a'); b.container(1.9, 5.2, 74, blue, { len: 5.6 }); b.car(3.6, -10.4, 96, red, { kind: 'sedan' }); b.car(-3.6, 11, 84, '#7fb0a4', { kind: 'sedan' }); b.car(-3.9, -11.6, 64, '#e9e4d2', { kind: 'van' }); b.crate(-4.6, 4.4, 1.1); b.crate(4.8, -4.2, 1.1, { yaw: 15 }); b.jersey(5.4, 2.4, 88); b.jersey(-5.9, -7.4, 92);
  b.prop('sign', -7.4, 7, { kind: 'town', yaw: 90, h: 3 }); for (const [x, z] of [[-3.4, 4.2 + 1.4], [5.6, 7.2], [-6.2, -13.6], [6.4, 13.2]]) b.prop('mannequin', x, z, { yaw: x * 40 });
  // gardens
  for (const s of [-1, 1]) b.at(0, 0, s > 0 ? 180 : 0, () => { b.crate(-21.4, -8.4, 1.2); b.crate(-21.2, -9.7, .9, { yaw: 20 }); b.at(-19.6, 10.8, 0, () => { b.shell(0, 0, 3, 3.4, 2.3, { mat: 'planks', tint: '#9c7a55', e: [{ at: 1.7, w: 1.4, y1: 2.0 }], n: [{ at: 1.5, w: 1.3, y1: 2 }], roofMat: 'corrug' }); }); b.tree(-21.8, -13, { h: 5.6 }); b.bush(-22.6, 5.6, 1.2); b.box(-17.6, -9.6, .16, 5.4, 0, 1.42, { mat: 'planks', tint: cream }); b.box(-9.6, -9.8, 6, .16, 0, 1.2, { mat: 'planks', tint: cream }); b.prop('swing', -14.6, -12.9, {}); b.barrel(-22.9, 1.6, { tint: red }); b.box(-21.3, 3, .2, 2.8, 0, 1.9, { mat: 'planks', tint: cream }); });
  for (const [x0, z0, x1, z1] of [[-24.9, -15.9, 24.9, -15.9], [-24.9, 15.9, 24.9, 15.9], [-24.9, -15.9, -24.9, 15.9], [24.9, -15.9, 24.9, 15.9]]) b.wall(x0, z0, x1, z1, 2.3, { mat: 'planks', tint: cream, t: .14 });
  b.prop('backdrop', 0, 0, { kind: 'test' });
  for (const [x, z] of [[-23.4, -6], [-23.2, -11.2], [-22, -2], [-22.8, 8.4], [-22, 14], [-19, -14.4], [-16.4, 14.2], [-12, -13], [-23.4, 3.6], [-15.6, 8.4]]) b.spawn(0, x, z, -90);
  for (const [x, z] of [[23.4, 6], [23.2, 11.2], [22, 2], [22.8, -8.4], [22, -14], [19, 14.4], [16.4, -14.2], [12, 13], [23.4, -3.6], [15.6, -8.4]]) b.spawn(1, x, z, 90);
  for (const [x, z, a] of [[-7.6, -14.4, 180], [7.6, 14.4, 0], [6.4, -14, 180], [-6.4, 14.4, 0]]) b.spawn(-1, x, z, a);
  b.flag('A', -13.4 + 2, -1.6); b.flag('B', .2, .8); b.flag('C', 13.4 - 2, 1.6); b.site('A', 11.6, -9.8); b.site('B', 11.4, 3.4); return b.finish();
}
