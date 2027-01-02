import coldsignal from './coldsignal.js'; import zerohour from './zerohour.js'; import drycounty from './drycounty.js'; import whiteout from './whiteout.js'; import floodline from './floodline.js'; import cinder from './cinder.js'; import dollhouse from './dollhouse.js'; import linenine from './linenine.js';
export const MAPS = { drycounty, whiteout, floodline, cinder, dollhouse, coldsignal, zerohour };
// the Ground War maps are far too big for six against six, so nothing that picks from MAPS ever sees them
import possum from './possum.js'; import basin from './basin.js';
import nightshift from './nightshift.js';
export const BIGMAPS = { linenine, possum, basin }, DEADMAPS = { nightshift }, ALLMAPS = { ...MAPS, ...BIGMAPS, ...DEADMAPS }; // DEADMAPS: made for zombies, with doors that start shut
export const MAP_INFO = {
  drycounty: { name: 'Dry County', blurb: 'A dead filling station off the desert highway', size: 'Medium' }, whiteout: { name: 'Whiteout Yard', blurb: 'A rail depot buried by the storm', size: 'Large' }, floodline: { name: 'Floodline', blurb: 'A drowned downtown, taken back by green', size: 'Large' }, cinder: { name: 'Cinder Works', blurb: 'A steel mill on the night shift', size: 'Medium' }, dollhouse: { name: 'Dollhouse', blurb: 'A pretend suburb on a very real test range', size: 'Small' },
  coldsignal: { name: 'Cold Signal', blurb: 'A listening post on a mountain that answers nobody', size: 'Very large' },
  zerohour: { name: 'Zero Hour', blurb: 'A launch site on the steppe, and a clock that runs', size: 'Very large' },
  basin: { name: 'Copper Basin', blurb: 'A dry highland between two fortresses, and eight outposts that decide who gets to the other one', size: 'Dynamic Warfare' },
  possum: { name: 'Possum City', blurb: 'A lost city from end to end, with a subway and older tunnels under it', size: 'Ground War' },
  nightshift: { name: 'Night Shift', blurb: 'The police station of Possum City on its last night, and what somebody built under it', size: 'Zombies' },
  linenine: { name: 'Line Nine', blurb: 'A city park, the metro station under the next block, and a market street', size: 'Ground War' },
};
