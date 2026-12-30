import drycounty from './drycounty.js'; import whiteout from './whiteout.js'; import floodline from './floodline.js'; import cinder from './cinder.js'; import dollhouse from './dollhouse.js'; import linenine from './linenine.js';
export const MAPS = { drycounty, whiteout, floodline, cinder, dollhouse };
// the Ground War maps are far too big for six against six, so nothing that picks from MAPS ever sees them
export const BIGMAPS = { linenine }, ALLMAPS = { ...MAPS, ...BIGMAPS };
export const MAP_INFO = {
  drycounty: { name: 'Dry County', blurb: 'A dead filling station off the desert highway', size: 'Medium' }, whiteout: { name: 'Whiteout Yard', blurb: 'A rail depot buried by the storm', size: 'Large' }, floodline: { name: 'Floodline', blurb: 'A drowned downtown, taken back by green', size: 'Large' }, cinder: { name: 'Cinder Works', blurb: 'A steel mill on the night shift', size: 'Medium' }, dollhouse: { name: 'Dollhouse', blurb: 'A pretend suburb on a very real test range', size: 'Small' },
  linenine: { name: 'Line Nine', blurb: 'A city park, the metro station under the next block, and a market street', size: 'Ground War' },
};
