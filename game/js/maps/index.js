import drycounty from './drycounty.js'; import whiteout from './whiteout.js'; import floodline from './floodline.js'; import cinder from './cinder.js'; import dollhouse from './dollhouse.js'; import october from './october.js'; import camp from './camp.js';
export const MAPS = { drycounty, whiteout, floodline, cinder, dollhouse, october, camp };
export const BIG = ['october', 'camp']; // built for the 24 player night
export const MAP_INFO = {
  drycounty: { name: 'Dry County', blurb: 'A dead filling station off the desert highway', size: 'Medium' }, whiteout: { name: 'Whiteout Yard', blurb: 'A rail depot buried by the storm', size: 'Large' }, floodline: { name: 'Floodline', blurb: 'A drowned downtown, taken back by green', size: 'Large' }, cinder: { name: 'Cinder Works', blurb: 'A steel mill on the night shift', size: 'Medium' }, dollhouse: { name: 'Dollhouse', blurb: 'A pretend suburb on a very real test range', size: 'Small' }, october: { name: 'October Lane', blurb: 'Halloween night on the quietest street in town', size: 'Huge' }, camp: { name: 'Camp Stillwater', blurb: 'Eight cabins, one lake and a mine nobody closed', size: 'Huge' },
};
