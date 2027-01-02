// Whiteout Yard: a snowed-in rail depot at dusk. Warehouse with catwalks north, parked trains through the middle, container stacks south.
import { Builder } from './build.js';
export default function () {
  const b = new Builder({ id: 'whiteout', name: 'Whiteout Yard', size: { x: 68, z: 46 }, ground: 'snow', blurb: 'A rail depot buried by the storm', snow: true, sites: true,
    sun: { dir: [.45, .5, .55], color: '#b9c8e6', power: 1.5 }, sky: { top: '#5d7391', mid: '#9fb0c4', low: '#c9cfd8', power: 1.35 }, fog: { color: '#a9b6c6', near: 14, far: 95 }, grade: { sat: .92, tint: [.96, 1.0, 1.06] } });
  const rust = '#8a4a34', blue = '#3f6480', yel = '#c99a34', grn = '#4a6b57', grey = '#8d9499';
  b.patch(0, 1.2, 70, 11.4, 'dirt', { tint: '#8f8f93' }); for (const z of [-1.6, 4.2]) { for (const s of [-.72, .72]) b.box(0, z + s, 68, .12, 0, .14, { mat: 'metal', tint: '#6b5a50', col: false }); for (let x = -33; x < 34; x += 1.3) b.patch(x, z, .34, 2.5, 'planks', { y: .02, tint: '#5b5048' }); }
  // ---- warehouse ----
  b.at(2, -15.6, 0, () => {
    b.shell(0, 0, 34, 13.6, 6.4, { mat: 'corrug', tint: '#7e8d99', trimTint: yel, trimMat: 'metal', floor: 'concrete', floorTint: '#8c8d8c', s: [{ at: 5, w: 4, y1: 3.4 }, { at: 12.2, w: 1.5 }, { at: 18.4, w: 3, y0: 1.1, y1: 2.4 }, { at: 24, w: 4, y1: 3.4 }, { at: 31, w: 1.5 }], w: [{ at: 4, w: 2.6, y1: 2.8 }, { at: 10.6, w: 1.4 }], e: [{ at: 3.4, w: 1.5 }, { at: 9.8, w: 2.6, y1: 2.8 }], roofMat: 'corrug', roofTint: '#707b85' });
    // racks
    for (const [x, z, w] of [[-9, -2.4, 6], [-9, .8, 6], [3.6, -2.4, 4.4], [3.6, 1.2, 4.4]]) { b.box(x, z, w, 1.1, 0, 2.5, { vis: false, mat: 'corrug' }); b.prop('rack', x, z, { w, h: 3.6 }); }
    // office and catwalk
    b.at(11.8, -3.6, 0, () => { b.shell(0, 0, 8, 6, 2.9, { mat: 'panel', tint: '#b4b8b2', trimTint: blue, roof: false, w: [{ at: 4.6, w: 1.4 }], s: [{ at: 2, w: 2, y0: 1, y1: 2.2 }, { at: 6, w: 1.4 }] }); b.box(0, 0, 8.3, 6.3, 2.9, .2, { mat: 'plate', tint: '#8c9399' }); b.desk(-1.6, -2, 0, 1.8); b.desk(2.4, -1.8, 0, 1.6); b.light(0, 0, 2.8, '#dcecff', 8, { fix: 'tube' }); });
    b.box(-4.6, -5.3, 24.6, 1.9, 2.9, .2, { mat: 'plate', tint: '#8c9399' }); b.rail(-16.85, -4.35, -14.5, -4.35, 3.1, { tint: yel }); b.rail(-12.7, -4.35, -1.75, -4.35, 3.1, { tint: yel }); b.rail(-.05, -4.35, 7.6, -4.35, 3.1, { tint: yel }); b.rail(7.75, -4.3, 7.75, -.5, 3.1, { tint: yel }); b.rail(15.85, -6.6, 15.85, -.5, 3.1, { tint: yel }); b.rail(7.7, 2.65 - 3.1, 15.9, -.45, 3.1, { tint: yel }); b.crate(10, -3, 1.1, { y: 3.1 }); b.crate(13.4, -1.6, 1.1, { y: 3.1, yaw: 20 }); b.crate(-10, -5.72, 1, { y: 3.1 });
    b.stairs(-13.2 + 12.3, -2.9 + 0, 90, 2.8 + .2, 1.5, 3.1, { mat: 'metal', tint: yel, open: true }); b.stairs(-13.6, -2.2, 90, 4.2, 1.6, 3.1, { mat: 'metal', tint: yel, open: true });
    b.crate(-3.8, 4.4, 1.3); b.crate(-2.4, 4.8, 1.1, { yaw: 15 }); b.crate(5.2, 3.2, 1.3); b.crate(5.3, 4.6, 1.0, { yaw: 8 }); b.machine(-13.2, 3.6, 0, 2.2, 1.4, 1.5, { kind: 'forklift', tint: yel }); b.barrel(9, 1.6, { tint: rust }); b.barrel(9.7, 1.2, { tint: blue }); b.crate(12.6, 3.2, 1.4); b.sandbags(-14.6, -.2 + 5.6, 0, 1.8);
    for (const x of [-12, -4, 4, 12]) b.light(x, 1.8, 6.2, '#ffd59a', 26, { fix: 'high' });
  });
  // ---- trains ----
  b.boxcar(-17.4, -1.6, 0, rust); b.boxcar(-5.4, -1.6, 0, blue, { shut: true }); b.boxcar(9.4, -1.6, 0, grn); b.prop('loco', 24, -1.6, { yaw: 0, tint: yel }); b.solid(24, -1.6, 9.5, 2.5, 0, 3.4, 'metal'); b.solid(28.2, -1.6, 2, 2.6, 0, 2, 'metal');
  b.boxcar(-23.2, 4.2, 0, grey, { shut: true }); b.boxcar(-1.4, 4.2, 0, yel); b.boxcar(13.6, 4.2, 0, rust, { shut: true });
  b.crate(6.2, 1.5, 1.1, { yaw: 18 }); b.car(-9.6, -6, 74, '#8d9499', { kind: 'van' }); b.container(8.4, -5.9, 84, '#3f6480', { len: 3.6 }); b.crate(-1.6, -5.6, 1.3, { yaw: 12 }); b.crate(-1.5, -5.6, 1.0, { y: 1.3, yaw: 30 }); b.crate(-11.4, 1.2, 1.2); b.barrel(-12.5, 1.6, { tint: yel }); b.jersey(17.4, 1.2, 84); b.crate(1.8, -2.2, 1.2); b.crate(20.8, 4, 1.3); b.crate(20.6, 5.4, 1.0, { yaw: 30 });
  // ---- container yard ----
  b.container(-20.4, 11.4, 90, blue); b.container(-20.4, 11.4, 90, yel, { y: 2.6 }); b.container(-13.6, 13.6, 0, rust, { open: true }); b.container(-13, 17.6, 4, grn); b.container(-5.8, 12.4, 90, grey); b.container(-5.8, 18.55, 90, rust); b.container(.8, 15.6, 0, blue, { open: true }); b.container(.6, 15.6, 0, rust, { y: 2.6, len: 5 }); b.container(7.8, 12.2, 82, yel); b.container(8.4, 18.65, 90, grn); b.container(15.2, 13.6, 0, grey, { open: true }); b.container(15.2, 18.4, -6, blue); b.container(22.8, 15.4, 90, rust);
  b.crate(-9.4, 9.8, 1.2); b.crate(-9.6, 8.6, .9, { yaw: 12 }); b.crate(3.4, 10.4, 1.2, { yaw: 24 }); b.crate(11.6, 9.4, 1.2); b.crate(-16.6, 20.4, 1.3); b.crate(4.6, 20.8, 1.2); b.crate(19, 21, 1.1); b.barrel(-1.8, 11.2, { tint: yel }); b.jersey(-1.6, 9.4, 4); b.jersey(18.2, 9.2, -8); b.sandbags(-24.8, 14.2, 80, 2.6); b.sandbags(27, 11.8, 96, 2.8);
  b.lane([[-27, 22], [-16, 22.2], [-5.8, 22.2], [1, 22.2], [8.4, 22.2], [20, 22.2], [27, 20]]);
  // crane legs + yard office
  b.at(-26.6, -9.4, 0, () => { b.shell(0, 0, 6, 7, 2.9, { mat: 'panel', tint: '#9d8f78', trimTint: '#d9d4c8', floor: 'planks', floorTint: '#7b664f', e: [{ at: 2, w: 1.4 }, { at: 5.2, w: 1.8, y0: 1, y1: 2.2 }], s: [{ at: 1.8, w: 1.4 }], n: [{ at: 4, w: 1.4 }] }); b.desk(-1.6, 1.4, 90, 1.8); b.shelf(-2.6, -1.8, 90, 2, 2); b.light(0, 0, 2.8, '#ffc983', 8, { fix: 'dome' }); });
  b.at(26.8, -12.6, 0, () => { b.shell(0, 0, 5.4, 6.4, 2.9, { mat: 'brick', tint: '#a37a68', trimTint: '#d9d4c8', floor: 'concrete', w: [{ at: 4.6, w: 1.4 }, { at: 1.8, w: 1.6, y0: 1, y1: 2.2 }], s: [{ at: 2.8, w: 1.5 }] }); b.machine(1.4, -1.8, 0, 1.8, 1.6, 1.9, { kind: 'gen', tint: grn }); b.light(0, 0, 2.8, '#ffc983', 8, { fix: 'dome' }); });
  b.car(-23.6, -18.6, 24, grey, { kind: 'pickup' }); b.car(24, -19.4, 100, blue, { kind: 'van' }); b.dumpster(-18.6, -6.4, 8, '#5b6a72'); b.crate(-20.6, -13.4, 1.3); b.crate(-20.8, -14.7, 1); b.crate(22.4, -7.2, 1.2); b.silo(-31, 6.4, 1.5, 5.6, '#9aa1a6'); b.silo(29.8, 4.6, 1.5, 5.6, '#9aa1a6'); b.machine(-27.4, .8, 90, 2, 1.4, 1.6, { kind: 'gen', tint: rust }); b.crate(29.6, -6.4, 1.3); b.crate(-29.8, -17.6, 1.3); b.rock(-30.6, 19.4, 2.6, 2.2, 1.6, 20, { snow: 1 }); b.rock(30.4, 19.2, 2.8, 2.4, 1.7, 60, { snow: 1 });
  for (const [x, z] of [[-15, 7.4], [6, 7.6], [24.6, 8], [-22.4, -4.6], [20.8, -7.6]]) { b.pole(x, z, 7, { kind: 'flood' }); b.light(x, z, 6.6, '#ffb867', 22, { fix: false }); }
  for (const [x0, z0, x1, z1] of [[-33.8, -22.8, -15.2, -22.8], [19.2, -22.8, 33.8, -22.8], [-33.8, 22.8, 33.8, 22.8], [-33.8, -22.8, -33.8, 22.8], [33.8, -22.8, 33.8, 22.8]]) b.fence(x0, z0, x1, z1, 3);
  for (const [x, z, s] of [[-31, -13, 1.4], [-10, 21.6, 1.8], [12, 21.6, 1.6], [31.6, 12, 1.5], [-31, 12, 1.6], [31.4, -17, 1.4]]) b.prop('drift', x, z, { s });
  b.prop('backdrop', 0, 0, { kind: 'snow' });
  for (const [x, z] of [[-31, -10], [-31.4, -6], [-31, -2.6], [-31, 3], [-31, 9], [-30.8, 15.6], [-26.6, 18.6], [-26, -16], [-31.6, -20.4], [-26, 9]]) b.spawn(0, x, z, -90);
  for (const [x, z] of [[31.6, -9], [31.8, -3], [31.6, .8], [31.4, 8], [31.4, 15], [27, 19], [27, 8], [29.4, -18.6], [31.8, -13.6], [22.4, -10.4]]) b.spawn(1, x, z, 90);
  for (const [x, z, a] of [[-17.8, -19.6, -90], [21.4, -16.4, 90], [-2.8, 21, 0], [12.6, 16, 0], [-17, 10.2, 0], [-6, -19.6, 180], [12, -19.4, 180], [20.2, 11.6, 0]]) b.spawn(-1, x, z, a);
  b.flag('A', -23, -13.4 + 6); b.flag('B', 2.4, 1.3); b.flag('C', 24.4, 5.4); b.site('A', 11, -10.6); b.site('B', 11.8, 16); return b.finish();
}
