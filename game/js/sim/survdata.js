// Every number Survival runs on. The rules live in survival.js.
export const SEATS = 4, ALLIES = 6, FOES = 20, REST = 30, CREW = [{ n: .65, hp: .95, big: .85, boss: 1, cap: 8 }, { n: .9, hp: 1.05, big: 1, boss: 1.5, cap: 12 }, { n: 1.2, hp: 1.15, big: 1.2, boss: 2.2, cap: 15 }, { n: 1.5, hp: 1.25, big: 1.4, boss: 3, cap: 18 }], /* one to four in the squad, people and bots alike: how many come, what they take, what the heavy ones and the bosses take, how many at once */ BLEED = 30, LIFT = 4, SELF = 6;
// The kit you start with goes by the map, and so do the waves
export const TIER = {
  drycounty: 0, dollhouse: 0, floodline: 1, cinder: 2, whiteout: 3, coldsignal: 2, zerohour: 3,
};
export const START = [
  { name: 'Easy', guns: ['m9'], lethal: 2, tactical: 2, armor: 250, self: 1 },
  { name: 'Regular', guns: ['m1911'], lethal: 2, tactical: 2, armor: 250, self: 1 },
  { name: 'Hard', guns: ['mag44'], lethal: 0, tactical: 2, armor: 250, self: 1 },
  { name: 'Insane', guns: ['r5', 'm9'], att: ['reddot'], lethal: 0, tactical: 0, armor: 250, self: 0 },
];
// hp, pace, how good a shot, how hard it hits, what a kill pays
// what each of them wears
const LOOK = {
  easy: { head: 'beanie', face: 'shemagh', rig: 'light', camo: 'dune' }, regular: { head: 'cap', face: 'bala', rig: 'light', camo: 'ash' }, hardened: { head: 'helmet', face: 'bala', rig: 'plate', camo: 'ash' }, veteran: { head: 'helmet', face: 'visor', rig: 'plate', camo: 'night' }, elite: { head: 'nvg', face: 'plate', rig: 'plate', camo: 'night' },
  bomber: { head: 'hood', face: 'half', rig: 'heavy', camo: 'dune' }, miner: { head: 'boonie', face: 'bala', rig: 'plate', camo: 'dune' }, gas: { head: 'hood', face: 'gas', rig: 'plate', camo: 'night' }, jug: { head: 'helmet', face: 'plate', rig: 'jug', camo: 'ash' }, jugshield: { head: 'helmet', face: 'plate', rig: 'jug', camo: 'dune' }, jugarmor: { head: 'helmet', face: 'plate', rig: 'jug', camo: 'night' },
  leaper: { head: 'hood', face: 'plate', rig: 'light', camo: 'night' }, alucard: { head: 'mane', face: 'pale', rig: 'coat', camo: 'suit', skin: 0, size: 1.03 }, general: { head: 'crest', face: 'jaw', rig: 'exo', camo: 'suit', skin: 0, size: 1.02 }, volt: { head: 'scar', face: 'none', rig: 'greatcoat', camo: 'suit', skin: 0, size: 1.06 }, medium: { head: 'hood9', face: 'mask9', rig: 'straps', camo: 'suit', skin: 0, size: 1 },
  delta: { head: 'helmet', face: 'visor', rig: 'plate', camo: 'dune' }, guard: { head: 'helmet', face: 'plate', rig: 'heavy', camo: 'dune' },
};
export const lookOf = k => ({ skin: 1, size: KIND[k].big ? 1.06 : 1, ...LOOK[k] });
export const KIND = {
  easy: { name: 'Militia', hp: 75, pace: .9, aim: .12, hit: 0.34, pay: 100, gun: 'fp6', temper: 'rusher' },
  regular: { name: 'Regular', hp: 100, pace: .92, aim: .2, hit: 0.46, pay: 100, gun: 'k7', temper: 'slayer' },
  hardened: { name: 'Hardened', hp: 135, pace: 1, aim: .3, hit: 0.54, pay: 100, gun: 'ak12', temper: 'slayer' },
  veteran: { name: 'Veteran', hp: 185, pace: 1.05, aim: .42, hit: 0.62, pay: 100, gun: 'r5', temper: 'flanker' },
  elite: { name: 'Elite', hp: 250, pace: 1.1, aim: .55, hit: 0.7, pay: 100, gun: 'fad', temper: 'flanker' },
  bomber: { name: 'Bomber', hp: 120, pace: 1.1, aim: .15, hit: 0.45, pay: 100, gun: 'bulldog', temper: 'rusher', charge: 1, bomb: 1 },
  miner: { name: 'Mine layer', hp: 120, pace: 1, aim: .25, hit: 0.54, pay: 100, gun: 'vepr', temper: 'anchor', mines: 3 },
  gas: { name: 'Gas trooper', hp: 120, pace: 1, aim: .25, hit: 0.54, pay: 100, gun: 'bizon', temper: 'slayer', gas: 1 },
  jug: { name: 'Juggernaut', hp: 1250, pace: .62, aim: .35, hit: 0.55, pay: 500, gun: 'lsat', temper: 'rusher', big: 1, charge: 1 },
  jugshield: { name: 'Shield Juggernaut', hp: 1250, pace: .62, aim: .3, hit: 0.6, pay: 500, gun: 'mag44', temper: 'rusher', big: 1, charge: 1, shield: 1 },
  jugarmor: { name: 'Armored Juggernaut', hp: 2000, pace: .55, aim: .4, hit: 0.62, pay: 500, gun: 'ameli', temper: 'rusher', big: 1, charge: 1 },
  leaper: { name: 'Leaper', hp: 150, pace: 1.18, aim: .34, hit: .5, pay: 150, gun: 'vector', temper: 'flanker', leap: 1 },
  alucard: { name: 'Alucard', hp: 2400, pace: 1.3, aim: 1, hit: .5, pay: 2500, gun: 'blade', temper: 'flanker', boss: 1 },
  general: { name: 'The General', hp: 2600, pace: 1.05, aim: 1, hit: 1, pay: 2500, gun: 'katana', temper: 'rusher', boss: 1 },
  volt: { name: 'Colonel Volt', hp: 1150, pace: .95, aim: 1, hit: 1, pay: 2500, gun: 'hands', temper: 'rusher', boss: 1, big: 1 },
  medium: { name: 'The Medium', hp: 2000, pace: 1.05, aim: 1, hit: 1, pay: 2500, gun: 'hands', temper: 'flanker', boss: 1 },
  delta: { name: 'Fire team', hp: 500, pace: 1, aim: .6, hit: 1, pay: 0, gun: 'sc2010', temper: 'objective' },
  guard: { name: 'Shield team', hp: 500, pace: .95, aim: .5, hit: 1, pay: 0, gun: 'vector', temper: 'objective', shield: 1 },
};
export const BEAST = { dog: { hp: 50, pay: 100 }, bombdog: { hp: 50, pay: 100, bomb: 1 }, helo: { hp: 1300, pay: 600 } };
// [what, how many] for each wave. After the last one the final four repeat, each time with more of everybody
const W = s => s.split('/').map(w => w.trim().split(/ +/).map(q => { const [n, k] = q.split('*'); return [k, +n]; }));
export const WAVES = [
  W('11*easy / 12*easy / 14*easy 2*dog / 10*regular / 12*regular / 8*regular 2*helo / 12*regular 3*dog / 14*regular 3*dog / 14*regular 4*bombdog / 6*regular 1*jug / 10*hardened / 12*hardened / 12*hardened 4*bomber / 12*hardened 2*helo / 8*hardened 2*jug / 10*veteran / 12*veteran / 8*veteran 5*elite 4*bomber / 12*veteran 5*miner / 8*veteran 3*jug'),
  W('10*easy / 12*easy 2*dog / 12*regular / 12*regular 3*dog / 10*regular 1*helo / 12*regular 3*bomber / 8*regular 1*jug / 14*hardened / 14*hardened 4*bombdog / 14*hardened 4*bomber / 12*hardened 1*helo 3*gas / 8*hardened 2*jug / 14*hardened 4*miner / 14*hardened 5*gas / 14*hardened 2*helo / 14*veteran / 8*veteran 1*jug 1*jugshield / 14*elite / 14*elite 6*bomber / 8*elite 2*jug 1*jugarmor'),
  W('8*easy 4*regular / 12*regular 2*dog / 14*regular 3*bomber / 10*regular 1*helo / 12*hardened / 8*hardened 1*jug / 14*hardened 4*bombdog / 14*hardened 4*gas / 12*hardened 2*helo / 8*hardened 1*jug 1*jugshield / 14*veteran / 14*veteran 5*miner / 14*veteran 6*bomber / 10*veteran 2*helo / 8*veteran 2*jug 1*jugshield / 12*elite / 15*elite / 10*elite 4*gas 4*miner / 12*elite 2*helo / 8*elite 1*jug 1*jugshield 1*jugarmor'),
  W('10*regular / 8*regular 4*hardened 2*dog / 12*hardened 2*bomber / 12*hardened 4*gas / 10*hardened 1*helo / 8*hardened 1*jug / 14*veteran / 14*veteran 4*bombdog / 14*veteran 5*miner / 12*veteran 2*helo / 8*veteran 1*jug 1*jugshield / 14*elite / 14*elite 6*bomber / 14*elite 6*gas / 12*elite 2*helo / 8*elite 2*jug 1*jugarmor / 14*elite 6*miner / 14*elite 6*bombdog / 8*elite 2*jug 1*jugshield 1*jugarmor / 12*elite 6*gas 3*helo'),
];
// paid once the wave is over, and the little contracts that run during it: finish one and it starts again, worth more
export const ASSIST = 20; // for helping with a kill
export const WAVEPAY = { clear: 250, each: 50, quick: 500, clean: 500, sharp: 300 };
export const TASKS = {
  streak: { name: 'Killstreak', sub: 'kills without being hit', n: 5, pay: 500 }, rampage: { name: 'Rampage', sub: 'kills close together', n: 5, pay: 500 }, heads: { name: 'Headshots', sub: 'headshot kills', n: 3, pay: 500 },
  quad: { name: 'Quad kill', sub: 'kills at the same moment', n: 4, pay: 750 }, knife: { name: 'Knife kills', sub: 'kills with the knife', n: 3, pay: 500 }, flash: { name: 'Flash kills', sub: 'kills on blinded enemies', n: 2, pay: 500 },
};
// ---- the three stores ----
export const STORES = { guns: { name: 'Weapon armory', wave: 1 }, gear: { name: 'Equipment armory', wave: 2 }, air: { name: 'Air support armory', wave: 3 } };
export const GUNPAY = { Sidearm: 250, SMG: 2000, Assault: 3000, Marksman: 3000, Shotgun: 2000, LMG: 7000, Sniper: 2000, Launcher: 2500 }, GUNPRICE = { pdw: 1500 };
export const AMMO = 750, ATTPAY = { reddot: 750, holo: 1000, scope3: 1250, thermal: 1500, grip: 1250, suppressor: 1000, laser: 1000, fastmag: 1250, brake: 1000, stub: 1000, extmag: 1250, longbarrel: 1000, lightstock: 1000, rapid: 1500 }, ATTREST = 1250;
// n: how many you get, max: how many you can hold, lvl: the level it takes (your ordinary multiplayer level)
export const GOODS = {
  work1: { store: 'guns', name: 'Gunsmith I', desc: 'Every gun you carry hits 10 percent harder, until the battle is over.', pay: 2500, work: 1 },
  work2: { store: 'guns', name: 'Gunsmith II', desc: '20 percent harder. Takes the first one.', pay: 5000, work: 2 },
  work3: { store: 'guns', name: 'Gunsmith III', desc: '30 percent harder. Takes the second one.', pay: 9000, work: 3 },
  frag: { store: 'gear', name: 'Frag grenades', desc: 'Fills you up to four.', pay: 750, max: 4 },
  flash: { store: 'gear', name: 'Flashbangs', desc: 'Fills you up to four.', pay: 1000, max: 4 },
  claymore: { store: 'gear', name: 'Claymores', desc: 'Five of them. Go off when somebody walks past the front.', pay: 1000, n: 5, max: 10, lvl: 2, belt: 1 },
  c4: { store: 'gear', name: 'C4', desc: 'Five of them. Throw them, then set them off when you like.', pay: 1500, n: 5, max: 10, lvl: 3, belt: 1 },
  rpg: { store: 'gear', name: 'RPG', desc: 'Two rockets.', pay: 2000, n: 2, max: 4, lvl: 27, belt: 1 },
  armor: { store: 'gear', name: 'Body armor', desc: 'Takes the bullets until it is used up.', pay: 2000, lvl: 10 },
  suit: { store: 'gear', name: 'Battle suit', desc: 'Plates from head to toe. Twice the health, half the damage from explosions, and nobody can grab you or knock you over. You are slower in it.', pay: 6000, lvl: 24 },
  self: { store: 'gear', name: 'Self revive', desc: 'Go down and get back up by yourself, once.', pay: 4000, max: 1, lvl: 12 },
  sentry: { store: 'gear', name: 'Sentry gun', desc: 'Stays until it is shot to pieces.', pay: 3000, n: 1, max: 2, lvl: 17, belt: 1 },
  nadegun: { store: 'gear', name: 'Sentry grenade launcher', desc: 'A turret that throws grenades.', pay: 4000, n: 1, max: 2, lvl: 31, belt: 1 },
  shield: { store: 'gear', name: 'Riot shield', desc: 'Stops everything from the front. Carried instead of a gun.', pay: 3000, max: 1, lvl: 37 },
  missile: { store: 'air', name: 'Guided missile', desc: 'You steer it down yourself.', pay: 2500, n: 1, max: 1, belt: 1 },
  strike: { store: 'air', name: 'Air strike', desc: 'Mark the spot on the map.', pay: 2500, n: 1, max: 1, lvl: 4, belt: 1 },
  delta: { store: 'air', name: 'Fire team', desc: 'Three soldiers rope in and fight beside you.', pay: 3000, n: 1, max: 1, lvl: 14, belt: 1 },
  guard: { store: 'air', name: 'Shield team', desc: 'Three soldiers with riot shields.', pay: 5000, n: 1, max: 1, lvl: 21, belt: 1 },
  heart: { store: 'air', name: 'Second Heart', desc: 'Twice the health. Goes along with every other perk.', pay: 5000, perk: 'heart', hero: 1 },
  quickdraw: { store: 'air', name: 'Quickdraw', desc: 'Aim faster. One of these at a time.', cqc: 'Grab faster, too.', pay: 3000, perk: 'quickdraw' },
  steady: { store: 'air', name: 'Steady Aim', desc: 'Tighter fire from the hip.', cqc: 'Shoots straight past the one you are holding.', pay: 3000, perk: 'steady', lvl: 8 },
  stalk: { store: 'air', name: 'Stalker', desc: 'Move faster while aiming.', cqc: 'Drag people around much faster.', pay: 4000, perk: 'stalk', lvl: 22 },
  endurance: { store: 'air', name: 'Marathon', desc: 'Never run out of breath.', cqc: 'More time to chain into the next one.', pay: 4000, perk: 'endurance', lvl: 33 },
  hands: { store: 'air', name: 'Sleight of Hand', desc: 'Reload faster.', cqc: 'Reload with somebody in your arm.', pay: 5000, perk: 'hands', lvl: 49 },
};
