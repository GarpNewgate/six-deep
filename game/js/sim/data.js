// All tunable game content: guns, attachments, perks, equipment, streaks, soldier looks and squad names.

// dmg [near, far], range [near, far] metres, rpm, mag, spare, reload [tactical, empty], ads seconds, move multiplier, adsMove multiplier,
// kick [up, side, sideBias] degrees per shot, settle (recovery speed), hip [still, moving] cone half angle degrees, zoom = aimed field of view.
// The roster is every real world gun that Ghosts had. The one invention is the Longhorn, in a rifle and a long A2 build.
const D = {
  Assault: { mag: 30, spare: 120, reload: [2.0, 2.5], ads: .25, move: .95, adsMove: .5, settle: 7, hip: [2.6, 4.6], zoom: 52, pen: .55, ideal: 20 },
  SMG: { mag: 32, spare: 160, reload: [1.8, 2.25], ads: .19, move: 1, adsMove: .72, settle: 8, hip: [1.7, 2.7], zoom: 56, pen: .3, ideal: 9 },
  LMG: { mag: 100, spare: 200, reload: [4.6, 5.4], ads: .37, move: .86, adsMove: .4, settle: 6.5, hip: [3.5, 6.2], zoom: 50, pen: .95, ideal: 25 },
  Marksman: { semi: true, mag: 20, spare: 80, reload: [2.2, 2.7], ads: .27, move: .93, adsMove: .5, settle: 7.5, hip: [3.6, 5.8], zoom: 36, pen: .75, ideal: 34, optic: 'scope3' },
  Sniper: { semi: true, reload: [2.7, 3.3], ads: .36, move: .92, adsMove: .4, settle: 4.6, hip: [7, 9], zoom: 18, pen: 1, ideal: 45, optic: 'scope8', range: [80, 120] },
  Shotgun: { semi: true, pellets: 8, reload: [2.6, 3.1], ads: .22, move: .97, adsMove: .68, settle: 6, hip: [3.2, 3.7], adsCone: 2.4, zoom: 58, pen: .2, ideal: 4.5 },
  Sidearm: { semi: true, reload: [1.4, 1.8], ads: .14, move: 1.02, adsMove: .8, settle: 9.5, hip: [1.9, 2.9], zoom: 58, pen: .25, ideal: 8, side: true },
  Launcher: { semi: true, reload: [2.8, 2.8], ads: .32, move: .94, adsMove: .5, settle: 6, hip: [2, 3], zoom: 54, pen: 0, ideal: 20, side: true, nobot: true, range: [1, 2], kick: [2.4, .5, 0] },
};
const G = (name, cls, cost, dmg, range, rpm, kick, desc, o = {}) => { const d = { ...D[cls] }; for (const k of ['reload', 'hip']) d[k] = d[k].slice(); return { name, cls, cost, ...d, ...(dmg ? { dmg } : { dmg: [0, 0] }), ...(range ? { range } : {}), rpm, ...(kick ? { kick } : {}), desc, ...o }; };
export const WEAPONS = {
  sc2010: G('TR-16 Drover', 'Assault', 0, [35, 25], [24, 42], 750, [.5, .26, .05], 'Three hits to drop, easy to steer. Good at everything.'),
  m16: G('M16A1', 'Assault', 1, [36, 27], [30, 52], 720, [.56, .2, .06], 'The old black rifle. Light, straight and sharp at a distance.', { mag: 30, hip: [2.9, 4.6] }),
  sa805: G('CZ 805', 'Assault', 1, [34, 25], [24, 42], 769, [.42, .2, -.03], 'Barely climbs. The rifle for people who hold the trigger.', { ads: .26 }),
  ak12: G('AK-12', 'Assault', 1, [36, 28], [32, 54], 689, [.55, .22, .06], 'Three hits further out than most. Steady on long lanes.', { ads: .26, ideal: 26 }),
  fad: G('FAD', 'Assault', 2, [33, 21], [20, 36], 882, [.46, .4, .08], 'The fastest full auto rifle. Pulls all over the place.', { mag: 32, ideal: 15 }),
  r5: G('Remington R5', 'Assault', 2, [42, 34], [30, 54], 631, [.6, .24, .04], 'Slow and heavy. Three hits at nearly any range.', { ads: .27, ideal: 27, pen: .65 }),
  msbs: G('MSBS', 'Assault', 2, [39, 30], [32, 54], 833, [.42, .16, .02], 'Three round burst. One clean burst ends the fight.', { burst: 3, burstGap: .2, settle: 8, ideal: 26, zoom: 50 }),
  badger: G('Honey Badger', 'Assault', 3, [38, 21], [15, 28], 800, [.46, .3, -.05], 'Suppressor built in. Close quarters killer that stays off radar.', { ads: .24, move: .97, adsMove: .55, hip: [2.3, 4], zoom: 54, ideal: 13, quiet: true }),
  arx: G('ARX-160', 'Assault', 2, [34, 22], [20, 36], 857, [.5, .34, -.06], 'Laser built in, so it shoots straight from the hip.', { hip: [1.9, 3.3], ideal: 14, laser: true }),
  blaster: G('LR-20 Lasgun', 'Assault', 3, [33, 25], [28, 52], 800, [0, 0, 0], 'Full auto laser. Very fast, and it does not kick at all. It stops at the first thing it touches, and the red bolts show everybody where you are.', { beam: true, optic: 'scope3', mag: 40, spare: 160, reload: [2.1, 2.5], ads: .28, zoom: 40, pen: 0, ideal: 22, noatt: ['suppressor', 'brake', 'grip', 'stub', 'rapid'] }),
  longhorn: G('Longhorn', 'Assault', 3, [50, 25], [21, 50], 652, [.74, .3, .06], 'Long barrelled brawler. Hits hardest up close, and the first three shots stay flat. Flips into the A2, a semi auto sniper, whenever you like.', { ads: .3, hip: [3.5, 6], ideal: 22, zoom: 50, pen: .7, soft3: .72, reload: [2.2, 2.7], alt: 'longhorn2' }),

  bizon: G('Bizon', 'SMG', 1, [30, 18], [12, 24], 895, [.38, .3, .04], 'Sixty four in the tube. Keep the trigger down.', { mag: 64, spare: 192, reload: [2.2, 2.7], ads: .2 }),
  cbj: G('CBJ-MS', 'SMG', 2, [33, 21], [13, 27], 857, [.42, .34, .05], 'Sharp little rounds that go through cover.', { pen: .55 }),
  vector: G('Vector CRB', 'SMG', 0, [35, 20], [12, 24], 759, [.36, .24, 0], 'Almost no kick. Win up close, avoid long lanes.'),
  vepr: G('Vepr', 'SMG', 1, [34, 22], [14, 29], 780, [.48, .28, -.05], 'Longer legs than the other small guns.', { ads: .21, ideal: 12 }),
  k7: G('K7', 'SMG', 3, [32, 17], [10, 21], 895, [.42, .36, .06], 'Suppressor built in. Made for getting behind people.', { quiet: true, ideal: 8 }),
  mtar: G('MTAR-21', 'SMG', 2, [40, 23], [12, 27], 682, [.5, .24, -.04], 'Bullpup. Heavier hits, slower beat.', { mag: 30, ideal: 12, ads: .2 }),

  p90: G('P90', 'SMG', 2, [28, 18], [12, 25], 900, [.32, .26, .02], 'Fifty rounds lying along the top. Little bullets, a lot of them.', { mag: 50, spare: 150, reload: [2.35, 2.8], ads: .21, pen: .45, ideal: 10, noatt: ['grip', 'stub', 'extmag'] }),
  pdw57: G('Wasp 5.7', 'SMG', 2, [33, 21], [15, 31], 750, [.44, .26, .05], 'Reaches further than a small gun should. The magazine goes up through the grip.', { mag: 36, spare: 144, ideal: 13, pen: .4, noatt: ['stub'] }),
  thompson: G('Thompson', 'SMG', 1, [38, 24], [12, 24], 720, [.45, .28, .07], 'Heavy old forty five. Hits hard and takes its time. Fit the drum, the grip and the compensator, and you are in the pictures.', { mag: 30, spare: 150, reload: [2.1, 2.7], ads: .23, move: .97, hip: [1.8, 2.8], noatt: ['extmag', 'brake', 'grip', 'stub'], first: ['tdrum', 'tgrip', 'cutts'] }),

  ameli: G('Ameli', 'LMG', 2, [33, 27], [34, 56], 909, [.42, .36, -.06], 'Mean fire rate for a belt gun. Chews through its own aim.', { ideal: 21 }),
  m27: G('M27-IAR', 'LMG', 1, [36, 29], [34, 58], 735, [.42, .22, .04], 'Closer to a rifle than a machine gun. Quick to bring up.', { mag: 60, spare: 180, reload: [2.8, 3.4], ads: .31, move: .9 }),
  lsat: G('LSAT', 'LMG', 2, [40, 34], [40, 65], 625, [.44, .26, .06], 'Light, steady, and it goes straight through thin cover.', { pen: 1, ideal: 27 }),
  chainsaw: G('Chain SAW', 'LMG', 3, [35, 26], [20, 42], 857, [.34, .3, .03], 'Held at the hip like its namesake. You cannot aim it, only steady it.', { mag: 80, spare: 160, noads: true, hip: [2.5, 3.9], zoom: 60, ads: .24, move: .9, adsMove: .75, ideal: 13 }),

  mr28: G('DR-7 Bronco', 'Marksman', 1, [54, 46], [42, 68], 400, [.95, .25, .05], 'Quickest trigger of the four. Two hits near, three far.'),
  mk14: G('MK14 EBR', 'Marksman', 2, [58, 50], [46, 74], 330, [1.15, .3, .08], 'Two hits at any sensible range.', { mag: 14, spare: 70 }),
  ia2: G('IA-2', 'Marksman', 2, [55, 49], [44, 70], 353, [.85, .2, -.04], 'The steady one. Rewards a patient trigger.', { settle: 8.5 }),
  svu: G('SVU', 'Marksman', 3, [74, 60], [46, 76], 214, [1.7, .4, .1], 'Two to the body, one to the head.', { mag: 10, spare: 60, reload: [2.4, 2.9], headMul: 1.5, ads: .3, settle: 6, ideal: 38, zoom: 34, pen: .9 }),

  lever: G('Model 1894', 'Marksman', 1, [82, 62], [34, 62], 112, [1.6, .4, .06], 'Lever action repeater. Two anywhere, one to the head, and you load it one round at a time.', { lever: true, optic: null, mag: 8, spare: 48, reload: [3.4, 3.8], ads: .25, move: .97, zoom: 46, hip: [3, 4.6], headMul: 1.75, ideal: 24, pen: .7, noatt: ['grip', 'stub', 'extmag', 'fastmag', 'brake'], first: ['loops'] }),

  musket: G('Musket', 'Sniper', 1, [150, 125], [34, 80], 60, [4.2, .8, .1], 'One ball, one kill, at any range. Then a cloud of smoke and a very long reload.', { smoky: true, optic: null, mag: 1, spare: 24, reload: [4.6, 4.6], ads: .33, move: .96, zoom: 44, hip: [4.4, 6], chestMul: 1, ideal: 24, pen: .3, noatt: ['suppressor', 'brake', 'extmag', 'fastmag', 'scope3', 'thermal'], first: ['loops'] }),
  usr: G('USR', 'Sniper', 1, [98, 94], null, 52, [3.2, .5, .1], 'Light bolt action, first to the shoulder.', { bolt: true, mag: 5, spare: 30, chestMul: 1.12, ads: .32, move: .95, zoom: 19 }),
  l115: G('L115', 'Sniper', 3, [110, 104], null, 42, [3.6, .5, .1], 'Bolt action. Anything from the waist up and it is over.', { bolt: true, mag: 5, spare: 30, chestMul: 1.1, ads: .4, move: .9, zoom: 16 }),
  lynx: G('Lynx', 'Sniper', 3, [92, 88], null, 120, [3.0, .8, .1], 'Semi automatic fifty. The second shot is already on the way.', { mag: 5, spare: 30, chestMul: 1.1, ads: .42, move: .87 }),
  vks: G('VKS', 'Sniper', 3, [88, 70], [45, 80], 150, [2.3, .5, .1], 'Suppressed. They will not know where it came from.', { mag: 5, spare: 35, chestMul: 1.14, quiet: true, ads: .37 }),
  longhorn2: G('Longhorn A2', 'Sniper', 3, [88, 84], null, 400, [1.05, .3, .04], 'The Longhorn as a semi auto sniper. Weak for its class, but it hardly moves and you can just shoot again.', { mag: 8, spare: 40, headMul: 1.5, reload: [1.9, 2.4], ads: .34, settle: 8, zoom: 20, alt: 'longhorn', hidden: true }),

  bulldog: G('MAUL', 'Shotgun', 3, [16, 4], [5, 13], 250, [1.5, .7, .1], 'Automatic shotgun. Two or three pulls, quickly.', { semi: false, mag: 6, spare: 42, reload: [2.3, 2.8], ads: .26, move: .94, hip: [3.9, 4.4], adsCone: 3.1 }),
  fp6: G('FP6', 'Shotgun', 1, [27, 5], [5.5, 15], 68, [2.6, .6, 0], 'Pump action. One pull inside a room.', { pump: true, mag: 7, spare: 35 }),
  mts: G('MTS-255', 'Shotgun', 2, [22, 5], [6, 15], 150, [2.2, .6, .1], 'A revolver that fires shotgun shells. Five, then a wait.', { mag: 5, spare: 35, reload: [3, 3.2] }),
  dbarrel: G('Double Barrel', 'Shotgun', 2, [29, 5], [5.5, 13.5], 320, [3.4, .8, 0], 'Two shells, two triggers. Break it open, load both, and make them count.', { mag: 2, spare: 36, reload: [2.15, 2.15], ads: .24, move: .98, hip: [3.7, 4.2], adsCone: 2.7, noatt: ['suppressor', 'grip', 'stub', 'extmag', 'fastmag'], first: ['sawn', 'linked', 'slug', 'magnum', 'choke', 'ejector'] }),
  tac12: G('UTS-15', 'Shotgun', 2, [20, 5], [6, 16], 200, [1.8, .6, -.1], 'Semi auto with a tight pattern.', { mag: 8, spare: 40, adsCone: 2, hip: [3, 3.4], reload: [3, 3.5] }),

  m9: G('M9A1', 'Sidearm', 0, [34, 20], [10, 21], 480, [.7, .25, 0], 'Quick to draw, quick to shoot.', { mag: 15, spare: 45 }),
  // guns of the early seventies. Only the two with a workshop of their own get these, see rnd.js
  // what hangs under three of them. It is the same gun in the hands, only with another trigger
  m16gl: G('Grenade launcher', 'Launcher', 2, null, null, 60, null, 'Under the barrel. Goes off on contact.', { mag: 1, spare: 2, launch: 'nade40', ads: .22, move: .98, reload: [2.2, 2.2], alt: 'm16', hidden: true, nobot: true, old: 1, under: 'm16' }),
  rk47gl: G('Grenade launcher', 'Launcher', 2, null, null, 60, null, 'Under the barrel. Goes off on contact.', { mag: 1, spare: 2, launch: 'nade40', ads: .22, move: .98, reload: [2.2, 2.2], alt: 'rk47', hidden: true, nobot: true, old: 1, under: 'rk47' }),
  m653gl: G('Grenade launcher', 'Launcher', 2, null, null, 60, null, 'Under the barrel. Goes off on contact.', { mag: 1, spare: 2, launch: 'nade40', ads: .22, move: .98, reload: [2.2, 2.2], alt: 'm653', hidden: true, nobot: true, old: 1, under: 'm653' }),
  m653: G('M653', 'Assault', 1, [33, 23], [22, 42], 780, [.5, .22, .06], 'The short black rifle. Quick in a doorway, a little wilder far out.', { old: 1, hidden: true, nobot: true, ads: .2, move: .98, hip: [2.4, 4], ideal: 18 }),
  rk47: G('RK-47', 'Assault', 1, [42, 32], [28, 50], 600, [.78, .34, .1], 'Steel and beech wood. Kicks like a mule and stops whatever it hits.', { old: 1, hidden: true, nobot: true, hip: [2.9, 4.8], ads: .26, pen: .9, ideal: 22 }),
  fal: G('FAL', 'Assault', 2, [48, 40], [40, 66], 560, [.98, .36, .09], 'A full sized cartridge. Best one press at a time.', { old: 1, hidden: true, nobot: true, mag: 20, spare: 100, ads: .28, move: .94, hip: [3.2, 5.2], pen: 1, ideal: 30 }),
  mp5: G('MP5', 'SMG', 1, [30, 20], [14, 27], 800, [.34, .18, .03], 'So calm in the hands that it hardly seems to fire.', { old: 1, hidden: true, nobot: true, mag: 30, spare: 180, hip: [1.7, 2.7], ideal: 13 }),
  m37: G('M37', 'Shotgun', 1, [27, 5], [6, 16], 76, [2.5, .6, 0], 'Pump action, light, loads and throws out from below.', { old: 1, hidden: true, nobot: true, pump: true, mag: 5, spare: 35, ads: .24, move: .98 }),
  m60: G('M60', 'LMG', 2, [44, 36], [42, 68], 550, [.52, .32, .05], 'The pig. Heavy, slow, and nothing keeps standing in front of it.', { old: 1, hidden: true, nobot: true, pen: 1, ideal: 27 }),
  m21: G('M21', 'Marksman', 2, [62, 54], [50, 80], 300, [1.25, .3, .08], 'A walnut stocked rifle with glass on it. Twice is enough.', { old: 1, hidden: true, nobot: true, mag: 20, spare: 80, ads: .29 }),
  svd: G('SVD', 'Marksman', 3, [72, 60], [52, 82], 220, [1.6, .4, .1], 'Long, thin and patient. Two to the body, one to the head.', { old: 1, hidden: true, nobot: true, mag: 10, spare: 60, headMul: 1.5, ads: .31, settle: 6.5, ideal: 38, zoom: 34, pen: .9 }),
  mk22: G('Mk 22', 'Sidearm', 0, [1, 1], [45, 70], 74, [.7, .16, .02], 'Shoots darts, not bullets. In the head it works at once.', { mag: 8, spare: 40, hidden: true, quiet: true, dart: true, nobot: true, snd: 'p226', pen: 0, hip: [.9, 1.8], reload: [1.5, 1.9] }),
  m1911: G('M1911', 'Sidearm', 0, [46, 28], [12, 26], 420, [1, .25, .04], 'The VIP\'s own pistol.', { mag: 8, spare: 48, hidden: true, snd: 'p226' }),
  p226: G('P226', 'Sidearm', 1, [40, 24], [11, 23], 400, [.95, .28, .04], 'Hits harder than it looks.', { mag: 12, spare: 48 }),
  grach: G('MP-443 Grach', 'Sidearm', 1, [32, 19], [10, 21], 555, [.6, .3, -.05], 'Fast trigger, deep magazine.', { mag: 17, spare: 51 }),
  mag44: G('.44 Magnum', 'Sidearm', 2, [60, 36], [12, 24], 190, [2.4, .5, .1], 'Two hits, or one to the head.', { mag: 6, spare: 24, reload: [2.3, 2.6], ads: .2, move: 1, settle: 6, hip: [2.6, 3.8], pen: .5, headMul: 1.7 }),
  saa: G('Single Action Army', 'Sidearm', 1, [66, 38], [12, 25], 250, [2, .6, .1], 'Six in the silver. Fan the hammer from the hip, then load them back in one by one.', { mag: 6, spare: 36, reload: [3, 3], ads: .19, settle: 7, hip: [2.2, 3.3], pen: .45, headMul: 1.7, noatt: ['suppressor', 'extmag', 'fastmag', 'brake'], first: ['loops'] }),
  pdw: G('PDW', 'Sidearm', 2, [27, 14], [8, 17], 940, [.55, .45, .08], 'A last ditch bullet hose.', { semi: false, mag: 30, spare: 60, reload: [1.6, 2], ads: .17, hip: [2.3, 3.2], ideal: 6 }),

  kastet: G('Kastet', 'Launcher', 2, null, null, 60, null, 'Pocket grenade launcher. Goes off on contact.', { mag: 1, spare: 2, launch: 'nade40', ads: .22, move: .98, reload: [2.2, 2.2] }),
  mk32: G('MK32', 'Launcher', 3, null, null, 140, null, 'Two grenades that stick, then blow.', { mag: 2, spare: 2, launch: 'stick40', reload: [3.2, 3.2] }),
  panzer: G('Panzerfaust 3', 'Launcher', 2, null, null, 40, null, 'One rocket. Gunships hate it.', { mag: 1, spare: 1, launch: 'rocket', ads: .42, move: .9, reload: [3.6, 3.6] }),
};
// Boogeyman only: a knife for the killer (and the last one standing), empty hands for everyone else.
const M = { cls: 'Melee', cost: 0, dmg: [0, 0], range: [1, 2], rpm: 60, semi: true, mag: 0, spare: 0, reload: [1, 1], ads: .2, move: 1, adsMove: .9, kick: [0, 0, 0], settle: 8, hip: [2, 2], zoom: 62, pen: 0, ideal: 2, side: true, hidden: true, quiet: true, desc: '' };
WEAPONS.blade = { ...M, name: 'Kitchen knife', blade: true }; WEAPONS.katana = { ...M, name: 'Humming blade', blade: true, sword: true, move: 1, adsMove: .8, ads: .14, zoom: 60, desc: 'Cuts through whatever is in front of you. Hold it up to stop bullets.' }; WEAPONS.lone = { ...M, cls: 'Sidearm', name: 'Solitaire', dmg: [145, 100], range: [20, 45], headMul: 1.6, mag: 1, pen: .3, ideal: 14, quiet: false, desc: 'One long barrel, one round. He never needed two.' }; WEAPONS.hands = { ...M, name: 'Empty hands', hands: true, ads: .11 }; WEAPONS.shield = { ...M, name: 'Riot shield', blade: true, shield: true, move: .9, desc: 'Stops what comes at you from the front.' };
export const CLASSES = ['Assault', 'SMG', 'LMG', 'Marksman', 'Sniper', 'Shotgun'];
export const BOTSIDE = () => Object.keys(WEAPONS).filter(k => WEAPONS[k].side && !WEAPONS[k].hidden && !WEAPONS[k].nobot);
export const PRIMARIES = Object.keys(WEAPONS).filter(k => !WEAPONS[k].side && !WEAPONS[k].hidden);
export const SIDEARMS = Object.keys(WEAPONS).filter(k => WEAPONS[k].side && !WEAPONS[k].hidden);

export const ATTACHMENTS = {
  reddot: { name: 'Red dot', slot: 'optic', cost: 0, desc: 'Clean, open sight picture.', no: ['Sniper', 'Launcher'] },
  holo: { name: 'Holo sight', slot: 'optic', cost: 0, desc: 'Wide window, slightly more zoom.', no: ['Sniper', 'Launcher'] },
  scope3: { name: '3x scope', slot: 'optic', cost: 1, desc: 'More zoom for long lanes. Aims a touch slower.', no: ['Shotgun', 'SMG', 'Launcher'] },
  thermal: { name: 'Thermal scope', slot: 'optic', cost: 3, desc: 'Bodies glow. Incog hides from it.', no: ['Shotgun', 'SMG', 'Launcher'] },
  suppressor: { name: 'Suppressor', slot: 'muzzle', cost: 1, desc: 'Firing keeps you off radar. Less range.', no: ['Launcher'] },
  brake: { name: 'Muzzle brake', slot: 'muzzle', cost: 1, desc: 'Cuts climb by a quarter.', no: ['Shotgun', 'Launcher'] },
  longbarrel: { name: 'Long barrel', slot: 'barrel', cost: 1, desc: 'A quarter more range.', no: ['Launcher'] },
  grip: { name: 'Foregrip', slot: 'under', cost: 1, desc: 'Cuts sideways pull by a third.', no: ['Sniper', 'Sidearm', 'Launcher'] },
  stub: { name: 'Stub grip', slot: 'under', cost: 1, desc: 'Aims 15% faster.', no: ['Sidearm', 'Launcher'] },
  laser: { name: 'Laser', slot: 'under', cost: 1, desc: 'A quarter tighter from the hip.', no: ['Sniper', 'Launcher'] },
  extmag: { name: 'Extended mags', slot: 'mag', cost: 1, desc: 'Half again as many rounds.', no: ['Launcher'] },
  fastmag: { name: 'Taped mags', slot: 'mag', cost: 1, desc: 'Reload a third faster.', no: ['Launcher'] },
  lightstock: { name: 'Light stock', slot: 'stock', cost: 1, desc: 'Strafe faster while aiming.', no: ['Sidearm', 'Launcher'] },
  rapid: { name: 'Rapid fire', slot: 'stock', cost: 2, desc: '15% faster fire, more kick.', no: ['Sniper', 'Shotgun', 'Marksman', 'Sidearm', 'Launcher'] },
  akimbo: { name: 'Akimbo', slot: 'stock', cost: 2, desc: 'A second one for the other hand. One trigger each, no aiming, and twice the bullets.', only: ['Sidearm', 'k7', 'pdw57', 'vector'] },
  // what people really do to shotguns
  sawn: { name: 'Sawn-off', slot: 'barrel', cost: 1, desc: 'Barrels and stock cut down. Very quick to raise, very wide, no reach.', only: ['dbarrel'] },
  choke: { name: 'Full choke', slot: 'muzzle', cost: 1, desc: 'Squeezes the pattern a third tighter while you aim.', only: ['Shotgun'] },
  slug: { name: 'Slugs', slot: 'mag', cost: 2, desc: 'One heavy lead slug in place of the pellets. Real reach, and you have to aim.', only: ['Shotgun'], notfor: ['bulldog'] },
  magnum: { name: 'Magnum shells', slot: 'mag', cost: 1, desc: 'A tenth more damage and a lot more kick.', only: ['Shotgun'] },
  linked: { name: 'Linked triggers', slot: 'stock', cost: 2, desc: 'One pull fires both barrels at once. Then you are empty.', only: ['dbarrel'] },
  loops: { name: 'Loose rounds', slot: 'mag', cost: 1, desc: 'Rounds in loops where your hand already is. Reload a quarter faster.', only: ['lever', 'saa', 'musket'] },
  ugl: { name: 'Grenade launcher', slot: 'tube', cost: 2, desc: 'Under the barrel, three grenades. Same button as any second way of firing.', only: ['m16', 'rk47', 'm653'], hidden: true },
  tdrum: { name: 'Drum magazine', slot: 'mag', cost: 1, desc: 'Fifty rounds. Heavier to raise and slower to change.', only: ['thompson'] },
  tgrip: { name: 'Front pistol grip', slot: 'under', cost: 1, desc: 'The gangster grip. Cuts sideways pull by a third, and steadier from the hip.', only: ['thompson'] },
  cutts: { name: 'Cutts and finned barrel', slot: 'muzzle', cost: 1, desc: 'The 1928 barrel. Cuts climb by a quarter.', only: ['thompson'] },
  ejector: { name: 'Ejectors', slot: 'under', cost: 1, desc: 'Empty shells jump out by themselves. Reload a quarter faster.', only: ['dbarrel'] },
};
// two attachments that cannot be on the same gun: they sit in the same place, or one cuts off what the other needs
export const clash = (a, b) => ATTACHMENTS[a].slot === ATTACHMENTS[b].slot || (a === 'sawn' ? b === 'choke' : a === 'choke' && b === 'sawn') || (a === 'akimbo' || b === 'akimbo') && [a, b].some(k => ['optic', 'under'].includes(ATTACHMENTS[k].slot));
export const SLOTS = { optic: 'Optic', muzzle: 'Muzzle', barrel: 'Barrel', under: 'Underbarrel', mag: 'Magazine', stock: 'Stock' };

// Ten points for everything: each gun, attachment, perk, wildcard, lethal and tactical costs one. One perk per tier unless a wildcard says otherwise.
// Ironclad: a lot more health, paid for with everything that makes a good shooter good
export const FIRM = 1.3; // heroes in Survival
export const SUIT = { hp: 220, move: .84 }; // the battle suit from the Survival store
export const HEAVY = { hp: 135, move: .8, ads: 2.4, hip: 2.4 };
export const PERKS = {
  fleet: { name: 'Fleet', tier: 1, desc: 'Move 7% faster.' },
  low: { name: 'Off the Grid', tier: 1, desc: 'Satcom sweeps never show you.' },
  flak: { name: 'Blast Shield', tier: 1, desc: 'Take half damage from explosives.' },
  heavy: { name: 'Ironclad', tier: 1, desc: 'A third more health, and half damage from explosives. You walk slowly, aim very slowly, and cannot hit much from the hip.' },
  hardline: { name: 'Hardline', tier: 1, desc: 'Streak rewards need one fewer.' },
  medic: { name: 'ICU', tier: 1, desc: 'Health starts coming back sooner.' },
  cold: { name: 'Incog', tier: 1, desc: 'No red name. Dogs, helos and thermals miss you.' },
  hands: { name: 'Sleight of Hand', tier: 2, desc: 'Reload and swap a third faster.' },
  quickdraw: { name: 'Quickdraw', tier: 2, desc: 'Aim 30% faster.' },
  stalk: { name: 'Stalker', tier: 2, desc: 'Move much faster while aiming.' },
  nerve: { name: 'Focus', tier: 2, desc: 'Barely flinch when shot.' },
  steady: { name: 'Steady Aim', tier: 2, desc: 'A third tighter hip fire.' },
  scav: { name: 'Scavenger', tier: 2, desc: 'Pick up ammo from the fallen.' },
  endurance: { name: 'Marathon', tier: 3, desc: 'Sprint without tiring.' },
  ready: { name: 'Ready Up', tier: 3, desc: 'Fire and aim sooner after a sprint.' },
  soft: { name: 'Dead Silence', tier: 3, desc: 'Near silent movement.' },
  hotmic: { name: 'Hot Mic', tier: 3, desc: 'You hear what they shout when you kill them, and it gives away whoever is closest to them.' },
  ear: { name: 'Amplify', tier: 3, desc: 'Hear enemy footsteps from much further off.' },
  engineer: { name: 'SitRep', tier: 3, desc: 'See enemy equipment through walls.' },
  tacmask: { name: 'Tac Resist', tier: 3, desc: 'Shake off flashes and stuns.' },
};
export const TIERS = [1, 2, 3], BUDGET = 10, MAX_WILD = 3;
export const WILDS = {
  greed1: { name: 'Perk 1 Greed', desc: 'Take a second tier 1 perk.' }, greed2: { name: 'Perk 2 Greed', desc: 'Take a second tier 2 perk.' }, greed3: { name: 'Perk 3 Greed', desc: 'Take a second tier 3 perk.' },
  gunfighter: { name: 'Primary Gunfighter', desc: 'Up to five attachments on your primary instead of three.' }, sidefighter: { name: 'Secondary Gunfighter', desc: 'Up to three attachments on your secondary instead of one.' },
  overkill: { name: 'Overkill', desc: 'Carry a second primary in place of a secondary.' }, danger: { name: 'Danger Close', desc: 'Carry a second lethal.' }, tactician: { name: 'Tactician', desc: 'Twice the tacticals, no lethal.' },
};
export const loadCost = lo => (lo.primary ? 1 : 0) + lo.att.length + (lo.secondary ? 1 : 0) + lo.att2.length + lo.perks.length + lo.wild.length + (lo.lethal !== 'none' ? 1 : 0) + (lo.tactical !== 'none' ? 1 : 0);
export const perkRoom = (lo, t) => lo.wild.includes('greed' + t) ? 2 : 1;

export const LETHALS = {
  frag: { name: 'Frag', desc: 'Hold to cook. Bounces.', count: 1 },
  sticky: { name: 'Sticky', desc: 'Sticks to whatever it hits.', count: 1 },
  mine: { name: 'Trip mine', desc: 'Goes off when an enemy walks past.', count: 1 },
  knife: { name: 'Throwing knife', desc: 'One hit. Pick it back up.', count: 1 },
  none: { name: 'None', desc: 'Saves a point.', count: 0 },
};
export const TACTICALS = {
  flash: { name: 'Flash', desc: 'Blinds anyone looking at it.', count: 2 },
  stun: { name: 'Stun', desc: 'Slows movement and aim.', count: 2 },
  smoke: { name: 'Smoke', desc: 'Blocks sight for ten seconds.', count: 1 },
  sensor: { name: 'Sensor', desc: 'Pings enemies nearby on your radar.', count: 1 },
  trophy: { name: 'Trophy system', desc: 'Put it down. Shoots two grenades, rockets or missiles out of the air.', count: 1 },
  stim: { name: 'Stim', desc: 'A shot in the arm. Your health is back within a second.', count: 1 },
  ration: { name: 'Ration', desc: 'Eat it, and you are as good as new.', count: 3, hidden: true },
  none: { name: 'None', desc: 'Saves a point.', count: 0 },
};

// Streak packages. Assault resets on death, Support does not, Specialist hands out perks.
export const PACKAGES = {
  assault: { name: 'Assault', desc: 'Kills in one life. Dying resets the count.', streaks: ['satcom', 'dog', 'strike', 'helo'], pool: { satcom: 3, car: 4, crate: 4, dog: 5, missile: 5, sentry: 6, strike: 7, napalm: 7, helo: 10, dogs: 11, gunner: 12, emp: 15, nuke: 25 } },
  support: { name: 'Support', desc: 'The count survives death. Helps the whole squad.', streaks: ['satcom', 'jammer', 'vests', 'sweep'], pool: { satcom: 4, crate: 5, jammer: 6, sam: 7, sentry: 8, vests: 9, sweep: 13, emp: 17 } },
  specialist: { name: 'Specialist', desc: 'Every two kills adds a perk. At eight you get them all.', streaks: [['perk', 2], ['perk', 4], ['perk', 6], ['allperks', 8]] },
};
export const STREAKS = {
  satcom: { name: 'Satcom', desc: 'Sweeps enemy positions onto your radar for 25 seconds.' },
  dog: { name: 'War dog', desc: 'Follows you, growls at enemies nearby and takes them down.' },
  strike: { name: 'Strike run', desc: 'Pick a spot. Two jets do the rest.' },
  helo: { name: 'Gunship', desc: 'An attack helicopter circles for 40 seconds.' },
  crate: { name: 'Care package', desc: 'A crate with a random streak. Anyone can steal it.' },
  car: { name: 'RC car', desc: 'Drive a small car with a big charge. Fire sets it off.' },
  missile: { name: 'Guided missile', desc: 'Steer it down from the sky. Fire speeds it up.' },
  sentry: { name: 'Sentry gun', desc: 'Guards the way you are facing for 75 seconds. It can be flanked.' },
  sam: { name: 'SAM turret', desc: 'Shoots down enemy helicopters and missiles by itself.' },
  napalm: { name: 'Napalm', desc: 'Pick a spot. It burns for nine seconds.' },
  dogs: { name: 'Dog pack', desc: 'Five dogs hunt the other squad for 45 seconds.' },
  gunner: { name: 'Chopper gunner', desc: 'You are on the gun for half a minute. Your body stays behind.' },
  emp: { name: 'EMP', desc: 'Shuts down their radar, display and streaks for 25 seconds.' },
  nuke: { name: 'Tactical nuke', desc: 'Ten seconds later you win the match.' },
  jammer: { name: 'Jammer', desc: 'Kills the enemy radar for 30 seconds.' },
  mic: { name: 'Field mic', desc: 'Listens around itself and shows on your radar who is near.' }, vests: { name: 'Plate drop', desc: 'Everyone alive in your squad gets extra armor.' },
  sweep: { name: 'Overwatch', desc: 'Live enemy positions and facing for 20 seconds.' },
  // bought in Survival, never earned
  claymore: { name: 'Claymore', desc: '' }, c4: { name: 'C4', desc: '' }, det: { name: 'Set off the C4', desc: '' }, rpg: { name: 'RPG', desc: '' }, nadegun: { name: 'Sentry grenade launcher', desc: '' }, delta: { name: 'Fire team', desc: '' }, guard: { name: 'Shield team', desc: '' },
  perk: { name: 'Bonus perk', desc: '' }, allperks: { name: 'All perks', desc: '' },
};
// four streaks per class, picked from the pool of its package
export const costOf = (pack, k) => PACKAGES[pack].pool?.[k], streaksOf = lo => PACKAGES[lo.pack].pool ? (lo.streaks || PACKAGES[lo.pack].streaks).map(k => [k, costOf(lo.pack, k)]) : PACKAGES[lo.pack].streaks;
function fixStreaks(lo) { const { pool, streaks } = PACKAGES[lo.pack], old = lo.streaks; delete lo.streaks; if (!pool) return lo; const L = [...new Set(Array.isArray(old) ? old : [])].filter(k => typeof k === 'string' && Object.hasOwn(pool, k)).slice(0, 4); for (const k of [...streaks, ...Object.keys(pool)]) if (L.length < 4 && !L.includes(k)) L.push(k); lo.streaks = L.sort((a, b) => pool[a] - pool[b]); return lo; }
export const SPECIALIST_ORDER = ['hands', 'fleet', 'medic', 'quickdraw', 'soft', 'stalk', 'low', 'cold', 'ear', 'hotmic', 'nerve', 'flak', 'ready', 'endurance', 'steady', 'scav', 'tacmask', 'engineer'];

// How a soldier likes to play. Values run 0..1.
export const TEMPERS = {
  slayer: { name: 'Slayer', desc: 'Hunts fights and wins them.', aggr: .72, camp: .15, flank: .35, obj: .4, team: .45, nade: .5 },
  rusher: { name: 'Rusher', desc: 'Always moving, always close.', aggr: .95, camp: .02, flank: .45, obj: .55, team: .2, nade: .35 },
  flanker: { name: 'Flanker', desc: 'Takes the long way round to their backs.', aggr: .6, camp: .12, flank: .95, obj: .3, team: .1, nade: .35 },
  anchor: { name: 'Anchor', desc: 'Holds a spot and makes them pay for it.', aggr: .3, camp: .72, flank: .1, obj: .6, team: .5, nade: .6 },
  marksman: { name: 'Marksman', desc: 'Long lanes, patient trigger.', aggr: .28, camp: .6, flank: .25, obj: .2, team: .35, nade: .3 },
  objective: { name: 'Objective', desc: 'Plays the mission before the scoreboard.', aggr: .55, camp: .2, flank: .2, obj: 1, team: .75, nade: .55 },
};

export const DIFFICULTY = {
  mixed: { name: 'Mixed', skill: 'mixed', desc: 'Everyone is different. Some can barely aim, some do this every night.' },
  recruit: { name: 'Recruit', skill: .12, desc: 'New to this. Slow to notice, slow to shoot.' },
  regular: { name: 'Regular', skill: .36, desc: 'An average public lobby.' },
  hardened: { name: 'Hardened', skill: .6, desc: 'Good players who know the maps.' },
  veteran: { name: 'Veteran', skill: .86, desc: 'Sharp, coordinated and fast. Still human.' },
  pro: { name: 'Pro', skill: .97, top: true, desc: 'People who do this for a living, with the best of everything. Human, but only just.' },
};

// Looks
export const HEADGEAR = { helmet: 'Combat helmet', nvg: 'Helmet and NVGs', boonie: 'Boonie hat', cap: 'Ball cap', beanie: 'Beanie', hood: 'Hood', headset: 'Bare with headset', steel: 'Plain steel helmet' };
export const FACES = { bala: 'Balaclava', skull: 'Skull print', half: 'Half mask', gas: 'Gas mask', plate: 'Face plate', shemagh: 'Shemagh', visor: 'Goggles and mask', redgas: 'Gas mask, red lenses' }; // plus 'blank', worn only by the Boogeyman
export const RIGS = { light: 'Chest rig', plate: 'Plate carrier', heavy: 'Heavy armor', ghillie: 'Sniper cape', harness: 'Straps and pouch belt', field: 'Field fatigues' };
// whole looks, one press
export const OUTFITS = { death: { name: 'Mr. Death', look: { head: 'steel', face: 'redgas', rig: 'harness', camo: 'fatigue' } }, free: { name: 'Free Company', look: { head: 'beanie', face: 'bala', rig: 'field', camo: 'olive' } } };
export const CAMOS = {
  ash: { name: 'Ash', c: ['#5b5f63', '#3e4247', '#7b8084'] }, dune: { name: 'Dune', c: ['#a68b62', '#7d6645', '#c3ab80'] }, pine: { name: 'Pine', c: ['#4e5a3c', '#343d2a', '#6d7750'] },
  night: { name: 'Night', c: ['#2b2f36', '#1b1e23', '#41474f'] }, snow: { name: 'Snow', c: ['#c7ccd0', '#9aa1a8', '#e4e8ea'] }, clay: { name: 'Clay', c: ['#84573f', '#5d3c2d', '#a5745a'] },
  slate: { name: 'Slate blue', c: ['#46566b', '#2f3b4c', '#64768c'] }, moss: { name: 'Moss', c: ['#64653a', '#454627', '#84854f'] }, rust: { name: 'Rust', c: ['#7a3e2a', '#4d2a20', '#9c5b3f'] }, urban: { name: 'Urban', c: ['#8a8c8b', '#4d4f50', '#b0b2b0'] }, fatigue: { name: 'Black fatigues', c: ['#3a4048', '#363c44', '#3f464f'] }, olive: { name: 'Olive drab', c: ['#5a6044', '#50563d', '#646a4c'] }, jungle: { name: 'Jungle', c: ['#55603c', '#2f3626', '#7c7449'] },
  brassmen: { name: 'Brass', pp: 1, c: ['#8a6d3b', '#4d3b1e', '#b8975a'] }, cobaltmen: { name: 'Cobalt', pp: 2, c: ['#24406e', '#142443', '#3f66a3'] }, bone: { name: 'Bone', pp: 3, c: ['#d9d0b8', '#8f866f', '#f1ead6'] }, jade: { name: 'Jade', pp: 4, c: ['#2f7a5e', '#17443a', '#59a886'] }, violet: { name: 'Violet', pp: 5, c: ['#4d3470', '#2a1b42', '#7657a3'] },
  oxide: { name: 'Oxide', pp: 6, c: ['#a34a22', '#2b2624', '#cf7a3e'] }, whiteout: { name: 'Whitewash', pp: 7, c: ['#eef0ee', '#c9cfd0', '#ffffff'] }, midnight: { name: 'Midnight Oil', pp: 8, c: ['#15171c', '#08090c', '#2b4a5a'] }, scarlet: { name: 'Scarlet', pp: 9, c: ['#8c1620', '#3c0a10', '#c23a3f'] }, regal: { name: 'Black and Gold', pp: 10, c: ['#17161a', '#c79a33', '#0b0b0d'] }, slate2: { name: 'Wet Slate', pp: 11, c: ['#3a444c', '#20282e', '#5f6f7a'] }, viperskin: { name: 'Viperskin', pp: 12, c: ['#4f6b1e', '#1f2a10', '#9db83c'] }, ironhorn: { name: 'Ironhorn', pp: 13, c: ['#6b5a4a', '#2f2822', '#a08c74'] }, reaper: { name: 'Reaper', pp: 14, c: ['#0e0f10', '#1d1f21', '#6e0f12'] }, rosewood: { name: 'Rosewood', pp: 15, c: ['#6e1f2f', '#33101a', '#b85068'] }, dragonscale: { name: 'Dragonscale', pp: 16, c: ['#1f5a54', '#0f2c2c', '#c9a24a'] }, steelblue: { name: 'Blue Steel', pp: 17, c: ['#4a6a88', '#1f3246', '#a9c4da'] }, direwolf: { name: 'Dire Wolf', pp: 18, c: ['#8b9094', '#3b4044', '#d6dadd'] }, stormcrow: { name: 'Storm Crow', pp: 19, c: ['#1a1f33', '#0a0c16', '#5b6bd0'] }, obsidian: { name: 'Obsidian', pp: 20, c: ['#0b0b0e', '#1b1b22', '#e04a1e'] }, master: { name: 'Master', pp: 21, c: ['#1d1030', '#d9b04a', '#5a2a8c'] },
};
export const SKINS = ['#e3b591', '#c98f68', '#a56d49', '#7b4d33', '#53331f'];
export const GUNCAMOS = { black: { name: 'Factory black', lvl: 1, c: ['#2b2d30', '#1d1f21'] }, tan: { name: 'Field tan', lvl: 3, c: ['#96805c', '#77643f'] }, olive: { name: 'Olive', lvl: 5, c: ['#5a6140', '#434a2f'] }, white: { name: 'Winter', lvl: 8, c: ['#d5d8da', '#a2a8ad'] }, blood: { name: 'Oxblood', lvl: 12, c: ['#6b2120', '#431414'] }, blue: { name: 'Cobalt', lvl: 16, c: ['#27497a', '#182e4f'] }, tiger: { name: 'Tiger', lvl: 20, c: ['#b8752a', '#2a2018'] }, gold: { name: 'Gold', lvl: 30, c: ['#d0a03a', '#94691c'] },
  // Earned on one gun at a time. lv: that gun's level. ch: a challenge count on that gun. wp: its prestige. wm: its master level. set: the mastery chain.
  timber: { name: 'Timber', pat: 1, by: { lv: 4 }, c: ['#6d7048', '#3e4529', '#2b241b', '#a39466'] }, pixel: { name: 'Bitmap', pat: 2, by: { lv: 8 }, c: ['#8d979c', '#59646b', '#2c3338', '#c3cbce'] },
  shard: { name: 'Splinter', pat: 3, by: { lv: 13 }, c: ['#b4a27a', '#4b5a3b', '#7b4a2c', '#23251f'] }, stroke: { name: 'Brushwork', pat: 4, by: { lv: 18 }, c: ['#a4895c', '#4a3a28', '#5e6a42', '#cbb88d'] },
  contour: { name: 'Contour', pat: 5, by: { lv: 24 }, c: ['#1f3a3d', '#7fc9b4', '#16292c', '#7fc9b4'] }, comb: { name: 'Honeycomb', pat: 6, by: { lv: 30 }, c: ['#26282b', '#e0a52a', '#3a3d41', '#8a641a'] },
  stripe: { name: 'Zebra', pat: 7, by: { lv: 38 }, c: ['#e8e4da', '#17181a', '#cfcabd', '#17181a'] }, weave: { name: 'Carbon', pat: 8, by: { lv: 50 }, c: ['#1b1d20', '#3d4248', '#121315', '#5a6169'] },
  spray: { name: 'Bloodwork', pat: 9, by: { ch: 'h' }, c: ['#d8d3c6', '#8d1414', '#5a0c0c', '#b8b2a3'] }, dusk: { name: 'Long Dusk', pat: 10, by: { ch: 'l' }, c: ['#1c2350', '#c2476b', '#f2a65a', '#fff1cf'] },
  volt: { name: 'Voltage', pat: 11, by: { ch: 'd' }, c: ['#10151f', '#2a3a57', '#58c8ff', '#dff6ff'] }, ember: { name: 'Embers', pat: 12, by: { ch: 's' }, c: ['#1a1412', '#322622', '#ff6a1c', '#ffd27a'] },
  bullion: { name: 'Bullion', pat: 13, by: { set: 1 }, c: ['#e8b23c', '#a86f14', '#ffe59a', '#6d430a'] }, facet: { name: 'Cut Glass', pat: 14, by: { set: 2 }, c: ['#bfe4ff', '#6fa6d8', '#ffffff', '#34608f'] }, tide: { name: 'Black Tide', pat: 15, by: { set: 3 }, c: ['#07060d', '#4a1a8c', '#e23bd0', '#5cf0ff'] },
  molten: { name: 'Molten', pat: 16, by: { wp: 1 }, c: ['#180a06', '#7a1a05', '#ff5a0a', '#ffd84a'] }, aurora: { name: 'Aurora', pat: 17, by: { wp: 2 }, c: ['#07121f', '#12603f', '#3dffa8', '#8a6bff'] },
  circuit: { name: 'Live Wire', pat: 18, by: { wm: 50 }, c: ['#0a1512', '#12382c', '#33ffb0', '#d8fff0'] }, stars: { name: 'Deep Field', pat: 19, by: { wm: 125 }, c: ['#04050f', '#1c1a4a', '#7f5cff', '#ffffff'] }, horizon: { name: 'Event Horizon', pat: 20, by: { wm: 250 }, c: ['#020203', '#ff7a1a', '#fff0c8', '#2a6bff'] },
  // Earned by you, for every gun you own.
  brass: { name: 'Old Brass', pat: 13, by: { pp: 2 }, c: ['#9a7a45', '#5c4522', '#d9bf86', '#332510'] }, rime: { name: 'Hoarfrost', pat: 14, by: { pp: 5 }, c: ['#dfeef2', '#9db9c4', '#ffffff', '#6e8c99'] }, venom: { name: 'Venom', pat: 12, by: { pp: 8 }, c: ['#0d1610', '#1c3322', '#6dff3a', '#e6ffb0'] },
  crimson: { name: 'Crimson Court', pat: 16, by: { pp: 10 }, c: ['#120308', '#5a0618', '#ff1f4b', '#ffb0a0'] }, ghostlight: { name: 'Ghostlight', pat: 17, by: { pm: 100 }, c: ['#0a0d12', '#2c4a63', '#a8e6ff', '#ffffff'] }, sunrise: { name: 'First Light', pat: 15, by: { pm: 250 }, c: ['#1a0a05', '#a8321a', '#ffb02e', '#fff2b8'] },
  royal: { name: 'Royal Circuit', pat: 18, by: { pm: 500 }, c: ['#0c0820', '#2a1660', '#ffcf4a', '#fff4cf'] }, thousand: { name: 'The Thousand', pat: 20, by: { pm: 1000 }, c: ['#030104', '#e0b64a', '#ffffff', '#c01f5a'] } };

export const CALLSIGNS = 'Rook,Marlow,Sable,Tack,Boone,Hatch,Vesper,Knox,Dredge,Wren,Colt,Harrow,Pike,Juno,Moss,Brandt,Salt,Kestrel,Rime,Duke,Fenn,Slate,Oxley,Tamsin,Creed,Bishop,Latch,Quill,Ransom,Vega,Hollis,Drift,Maddox,Ivers,Gage,Thorn,Cassel,Nyx,Barlow,Crane,Echo,Sutter,Flint,Morrow,Ash,Teague,Viper,Locke,Bram,Hex,Ridley,Sorrel,Cutter,Denn,Archer,Wick,Tusk,Halsey,Nomad,Prowl,Grim,Lark,Stone,Cable,Jett,Roe,Mercer,Onyx,Pax,Rudd'.split(',');
const A = 'Night,Iron,Pale,Broken,Silent,Black,Red,Hollow,Cold,Last,Burnt,Grey,Salt,Glass,Feral,Lost,High,Bitter,Dead,Wild'.split(','), B = 'Herons,Wolves,Lanterns,Kings,Hounds,Saints,Ravens,Company,Vipers,Tide,Watch,Jackals,Crows,Union,Bishops,Moths,Foxes,Anchors,Pilgrims,Miners'.split(',');
export const EMBLEMS = ['wolf', 'skull', 'spade', 'bolt', 'star', 'crow', 'blade', 'eye', 'crown', 'anchor', 'flame', 'moth', 'viper', 'ram', 'scythe', 'rose', 'dragon'];
export const MARKPP = { viper: 1, ram: 3, scythe: 5, rose: 7, dragon: 9 }; // emblems that come with a prestige
export const COLORS = ['#d94a3a', '#e08a2c', '#e3c53a', '#7fae45', '#3f9d8a', '#3d86c6', '#5a5fc7', '#9a56b8', '#c9537f', '#d9d9d4', '#8c9299', '#2c3036'];

export const clsOf = id => WEAPONS[id].cls;
export function fits(att, weapon) { const a = ATTACHMENTS[att]; const w = WEAPONS[weapon]; if (!a || !w || a.hidden || a.only && !a.only.includes(w.cls) && !a.only.includes(weapon) || a.notfor?.includes(weapon) || w.noatt?.includes(att)) return false; if (w.alt) return true; if (w.noads && a.slot === 'optic') return false; if (w.quiet && att === 'suppressor') return false; if (w.laser && att === 'laser') return false; if (w.burst && att === 'rapid') return false; if (weapon === 'mag44' && (a.slot === 'muzzle' || a.slot === 'barrel')) return false; return !(a.no || []).includes(w.cls); }
export const maxAttach = lo => lo.wild.includes('gunfighter') ? 5 : 3, maxAttach2 = lo => lo.wild.includes('sidefighter') ? 3 : 1;

// Make a loadout legal, whatever was saved or generated.
// the White Blade: a class of his own that nobody can change. arm: who gets to be him, and nobody else walks in with his sword
// Heroes: classes of their own that nobody can change. What each can do is in heroes.js
export const HEROES = {
  blade: { name: 'White Blade', line: 'One sword, and nothing else is needed.', does: ['Three cuts, one after the other', 'Turns bullets aside', 'Kicks, flips and throwing knives'] },
  bobcat: { name: 'Bobcat', line: 'Six more than enough. Twelve to be polite.', does: ['A revolver in each hand', 'Aims at two people at once', 'His bullets come off walls at whoever hides'] },
  hush: { name: 'Hush', line: 'You will not hear her. You will not see her either.', does: ['Fades away while she sprints', 'Leaps onto roofs', 'A silent rifle that does not kick'] },
  alligator: { name: 'Alligator', line: 'He lost an arm. The new one is better.', does: ['Rocket Fist: steer it with your eyes', 'Shock Palm and Breaker up close', 'Long Reach pulls people into his grip'] },
  commander: { name: 'The Commander', line: 'Comes alone. Never stays alone.', does: ['A quiet pistol that puts people to sleep', 'Whoever he chokes out or lifts up comes back on his side', 'Up to three recruits, and a word that gets everybody moving'] },
  xeno: { name: 'Ersatz', line: 'You are sure you have seen him somewhere before.', does: ['Strolls. When he runs, nobody can follow', 'Stands still, and bullets go past him', 'One pistol, one round, and it aims itself', 'Catches every blow, and takes guns out of hands'] },
};
// Xeno has a code of his own, so nobody hears of him before they have it. x: is he out?
// what a hero can take, next to a hundred for everybody else. Not in Survival and Zombies, which are balanced without it. On the big battlefields there are ten times as many people to shoot at them
export const TOUGH = { blade: 220, bobcat: 190, hush: 170, alligator: 240, commander: 220, xeno: 230 }, FIELD = 1.3;
export const heroList = x => Object.keys(HEROES).filter(h => x || h !== 'xeno');
const plain9 = { wild: [], pack: 'assault', gcamo: 'black', gcamo2: 'black' };
/* Alligator may bring the guns of one of your classes: g. Everybody else keeps to their own */
const own9 = (b, g) => { if (!g || !PRIMARIES.includes(g.primary)) return b; const f = fixLoadout({ primary: g.primary, att: [...g.att || []], secondary: g.secondary || null, att2: [...g.att2 || []], wild: [...g.wild || []], perks: [], lethal: 'none', tactical: 'none', pack: 'assault', gcamo: g.gcamo, gcamo2: g.gcamo2, ...(g.a2 === true ? { a2: true } : {}) }); return { ...b, primary: f.primary, att: f.att, secondary: f.secondary, att2: f.att2, wild: f.wild, gcamo: f.gcamo, gcamo2: f.gcamo2, ...(f.a2 ? { a2: true } : {}), own: true }; };
export const gunsOf = l => l && { primary: l.primary, att: l.att, secondary: l.secondary, att2: l.att2, wild: l.wild, gcamo: l.gcamo, gcamo2: l.gcamo2, ...(l.a2 ? { a2: true } : {}) };
export const HERO = (id, g) => id === 'alligator' && g ? own9(HERO(id), g) : ({
  blade: () => BLADE(),
  bobcat: () => ({ primary: 'saa', att: ['akimbo'], secondary: null, att2: [], lethal: 'none', tactical: 'flash', perks: ['hands', 'nerve'], ...plain9, hero: 'bobcat' }),
  hush: () => ({ primary: 'vks', att: [], secondary: 'm1911', att2: ['suppressor'], lethal: 'none', tactical: 'smoke', perks: ['quickdraw', 'soft', 'endurance'], ...plain9, hero: 'hush' }),
  alligator: () => ({ primary: 'sc2010', att: ['reddot', 'suppressor'], secondary: 'm1911', att2: ['suppressor'], lethal: 'none', tactical: 'none', perks: ['flak', 'hands', 'endurance'], ...plain9, hero: 'alligator' }),
  commander: () => ({ primary: 'm16', att: [], secondary: 'mk22', att2: [], lethal: 'none', tactical: 'ration', perks: ['hands', 'soft', 'endurance'], ...plain9, hero: 'commander' }),
  xeno: () => ({ primary: 'hands', att: [], secondary: null, att2: [], lethal: 'none', tactical: 'none', perks: ['stalk', 'endurance', 'tacmask'], ...plain9, hero: 'xeno' }),
})[id]();
export const heroOf = lo => lo?.primary === 'katana' ? 'blade' : typeof lo?.hero === 'string' && Object.hasOwn(HEROES, lo.hero) ? lo.hero : null;
export const BLADE = () => ({ primary: 'katana', att: [], secondary: null, att2: [], lethal: 'knife', tactical: 'none', wild: [], perks: [], pack: 'assault', gcamo: 'black', gcamo2: 'black' });
export const arm = (m, ok, x) => m.hero && (!ok || m.hero === 'xeno' && !x) ? arm({ ...m, hero: null }, ok, x) : ok && m.hero ? { ...m, loadout: HERO(m.hero, m.guns) } : heroOf(m.loadout) ? { ...m, loadout: fixLoadout({ primary: 'sc2010', perks: [] }) } : m;
export function fixLoadout(lo) {
  lo.wild = [...new Set((lo.wild || []).filter(p => WILDS[p]))].slice(0, MAX_WILD); lo.att = lo.att || []; lo.att2 = lo.att2 || [];
  const room = { 1: perkRoom(lo, 1), 2: perkRoom(lo, 2), 3: perkRoom(lo, 3) }; lo.perks = [...new Set(lo.perks || [])].filter(p => PERKS[p] && room[PERKS[p].tier]-- > 0);
  if (lo.primary === 'longhorn2') { lo.primary = 'longhorn'; lo.a2 = true; } if (!WEAPONS[lo.primary] || WEAPONS[lo.primary].side) lo.primary = 'sc2010';
  if (lo.secondary && (!WEAPONS[lo.secondary] || WEAPONS[lo.secondary].hidden)) lo.secondary = 'm9'; if (lo.secondary && !WEAPONS[lo.secondary].side && !lo.wild.includes('overkill')) lo.secondary = 'm9';
  if (!LETHALS[lo.lethal]) lo.lethal = 'none'; if (!TACTICALS[lo.tactical] || TACTICALS[lo.tactical].hidden) lo.tactical = 'none'; if (lo.wild.includes('tactician')) lo.lethal = 'none'; if (!PACKAGES[lo.pack]) lo.pack = 'assault';
  const trim = (list, w, n) => { const out = []; for (const a of list || []) if (w && fits(a, w) && !out.some(b => clash(a, b)) && out.length < n) out.push(a); return out; };
  lo.att = trim(lo.att, lo.primary, maxAttach(lo)); lo.att2 = trim(lo.att2, lo.secondary, maxAttach2(lo)); lo.gcamo = GUNCAMOS[lo.gcamo] ? lo.gcamo : 'black'; lo.gcamo2 = GUNCAMOS[lo.gcamo2] ? lo.gcamo2 : lo.gcamo;
  for (const k of ['wild', 'att2', 'att', 'perks']) while (loadCost(lo) > BUDGET && lo[k].length) lo[k].pop(); if (loadCost(lo) > BUDGET) lo.tactical = 'none'; return fixStreaks(lo);
}

// Final numbers for a gun with attachments and perks applied.
export function resolveGun(id, att, perks) {
  const w = WEAPONS[id], g = { ...w, id, att: att.slice(), dmg: w.dmg.slice(), range: w.range.slice(), reload: w.reload.slice(), kick: w.kick.slice(), hip: w.hip.slice(), sprintOut: { SMG: .2, Shotgun: .22, Sidearm: .16, Assault: .26, Melee: .05, Marksman: .3, LMG: .42, Sniper: .4, Launcher: .4 }[w.cls], swap: { Sidearm: .38, SMG: .55, LMG: 1.0, Sniper: .8, Launcher: .85 }[w.cls] ?? .68 };
  const has = a => !w.under && att.includes(a), p = a => perks.has(a); if (has('ugl')) g.alt = id + 'gl';
  g.sight = has('reddot') ? 'reddot' : has('holo') ? 'holo' : has('scope3') ? 'scope3' : has('thermal') ? 'thermal' : (w.optic || 'iron'); if (id === 'longhorn2' && (g.sight === 'reddot' || g.sight === 'holo')) g.sight = 'scope8';
  if (has('holo')) g.zoom -= 2; if (has('scope3') && !w.optic) { g.zoom = 32; g.ads *= 1.12; } if (has('thermal')) { g.zoom = Math.min(g.zoom, 30); g.ads *= 1.12; } if (w.cls === 'Marksman' && (has('reddot') || has('holo'))) { g.zoom = 48; g.ads *= .9; }
  g.quiet = !!w.quiet || has('suppressor');
  if (has('suppressor')) { g.range[0] *= .84; g.range[1] *= .84; } if (has('longbarrel')) { g.range[0] *= 1.25; g.range[1] *= 1.25; if (w.pellets) { g.adsCone *= .82; g.hip[0] *= .85; g.hip[1] *= .85; } }
  if (has('brake')) g.kick[0] *= .75; if (has('grip')) g.kick[1] *= .66; if (has('stub')) g.ads *= .85; if (has('laser')) { g.hip[0] *= .75; g.hip[1] *= .75; }
  if (has('extmag')) { g.mag = Math.ceil(g.mag * 1.5); g.spare = Math.ceil(g.spare * 1.2); g.ads *= 1.04; } if (has('fastmag')) { g.reload[0] *= .68; g.reload[1] *= .68; }
  if (has('lightstock')) g.adsMove = Math.min(1, g.adsMove * 1.35); if (has('rapid')) { g.rpm *= 1.15; g.kick[0] *= 1.12; g.kick[1] *= 1.12; }
  if (p('hands')) { g.reload[0] *= .67; g.reload[1] *= .67; g.swap *= .6; } if (p('ready')) g.sprintOut *= .5; if (p('quickdraw')) g.ads *= .7; if (p('steady')) { g.hip[0] *= .67; g.hip[1] *= .67; } if (p('stalk')) g.adsMove = Math.min(1, g.adsMove * 1.5);
  if (has('sawn')) { g.ads *= .68; g.sprintOut *= .75; g.swap *= .75; g.move *= 1.03; g.adsCone *= 1.5; g.hip[0] *= 1.22; g.hip[1] *= 1.22; g.range[0] *= .74; g.range[1] *= .74; g.kick[0] *= 1.25; } if (has('choke')) { g.adsCone *= .66; g.range[0] *= 1.12; g.range[1] *= 1.12; } if (has('magnum')) { g.dmg = g.dmg.map(v => v * 1.1); g.kick[0] *= 1.45; g.kick[1] *= 1.3; } if (has('tdrum')) { g.mag = 50; g.spare = 150; g.ads *= 1.1; g.reload[0] *= 1.2; g.reload[1] *= 1.2; } if (has('tgrip')) { g.kick[1] *= .66; g.hip[0] *= .85; g.hip[1] *= .85; } if (has('cutts')) g.kick[0] *= .75; if (has('ejector') || has('loops')) { g.reload[0] *= .75; g.reload[1] *= .75; }
  if (has('slug')) { g.slug = true; g.pellets = 0; g.dmg = [146, 76]; g.range = [has('longbarrel') ? 17 : has('sawn') ? 9 : 13, has('longbarrel') ? 42 : has('sawn') ? 24 : 34]; g.adsCone = has('sawn') ? .7 : has('choke') ? .12 : .22; g.hip[0] *= 1.25; g.hip[1] *= 1.25; g.headMul = 1.3; g.pen = .6; g.kick[0] *= 1.15; } if (has('linked')) { g.both = true; if (g.slug) g.dmg = g.dmg.map(v => v * .8); else g.dmg = g.dmg.map(v => v * .85); g.kick[0] *= 1.6; g.adsCone *= 1.1; }
  // Ironclad comes last and has a floor, so no attachment or other perk can buy the speed back
  if (p('heavy')) { g.ads = Math.max(g.ads * HEAVY.ads, w.ads * 1.7); g.hip[0] = Math.max(g.hip[0] * HEAVY.hip, w.hip[0] * 1.7); g.hip[1] = Math.max(g.hip[1] * HEAVY.hip, w.hip[1] * 1.7); g.adsMove = Math.min(g.adsMove, w.adsMove); }
  if (has('akimbo')) { g.akimbo = true; g.sight = 'iron'; g.zoom = 62; g.spare *= 2; g.reload = g.reload.map(v => v * 1.35); g.hip[0] *= 1.12; g.hip[1] *= 1.12; g.kick[0] *= .8; g.swap *= 1.2; g.move *= .98; }
  g.interval = 60 / g.rpm; return g;
}

// ---------- Random squads ----------
const PLAIN = Object.keys(GUNCAMOS).filter(k => !GUNCAMOS[k].pat), BOTCAMO = [...PLAIN, ...PLAIN, ...PLAIN, ...Object.keys(GUNCAMOS).filter(k => GUNCAMOS[k].by && (GUNCAMOS[k].by.lv || GUNCAMOS[k].by.ch)), 'bullion', 'molten'], PLAINSUIT = Object.keys(CAMOS).filter(k => !CAMOS[k].pp);
const TEMPER_GUNS = { slayer: ['sc2010', 'ak12', 'r5', 'msbs', 'longhorn', 'fad', 'sa805', 'arx'], rusher: ['p90', 'thompson', 'vector', 'bizon', 'cbj', 'mtar', 'fp6', 'bulldog', 'fad', 'tac12', 'dbarrel'], flanker: ['pdw57', 'badger', 'k7', 'vepr', 'mtar', 'arx', 'mts', 'cbj'], anchor: ['lsat', 'ameli', 'm27', 'r5', 'ak12', 'chainsaw', 'bulldog'], marksman: ['lever', 'musket', 'usr', 'l115', 'lynx', 'vks', 'longhorn2', 'mr28', 'mk14', 'ia2', 'svu'], objective: ['sa805', 'sc2010', 'vector', 'msbs', 'm27', 'vepr', 'fp6'] };
const TEMPER_PERKS = { slayer: ['medic', 'hardline', 'hands', 'quickdraw', 'stalk', 'nerve', 'ready', 'soft', 'hotmic'], rusher: ['fleet', 'flak', 'steady', 'hands', 'endurance', 'ready', 'soft'], flanker: ['low', 'cold', 'steady', 'stalk', 'soft', 'endurance'], anchor: ['heavy', 'flak', 'medic', 'nerve', 'scav', 'ear', 'engineer', 'tacmask'], marksman: ['cold', 'low', 'quickdraw', 'nerve', 'ear', 'soft'], objective: ['flak', 'medic', 'hands', 'nerve', 'tacmask', 'endurance'] };
export function randomLoadout(rng, temper) {
  let primary = rng.pick(TEMPER_GUNS[temper]); if (primary === 'musket' && !rng.chance(.15)) primary = 'lever'; // hardly anybody is brave enough for the musket
  const wild = rng.chance(.55) ? [rng.pick(['greed1', 'greed2', 'greed3', 'gunfighter', 'overkill', 'danger', 'greed2'])] : [], room = {}, perks = []; for (const t of TIERS) room[t] = wild.includes('greed' + t) ? 2 : 1;
  for (const p of rng.shuffle(TEMPER_PERKS[temper].slice())) if (room[PERKS[p].tier] > 0) { perks.push(p); room[PERKS[p].tier]--; }
  const over = wild.includes('overkill'), lo = { primary, att: [], secondary: over ? rng.pick(['vector', 'mtar', 'fp6']) : rng.chance(.75) ? rng.pick(BOTSIDE()) : null, att2: [], lethal: rng.pick(['frag', 'frag', 'sticky', 'sticky', 'mine', 'knife', 'none']), tactical: rng.pick(['flash', 'flash', 'stun', 'stun', 'smoke', 'sensor', 'trophy', 'stim', 'stim', 'none']), perks, wild, pack: temper === 'objective' || temper === 'anchor' ? rng.pick(['support', 'assault']) : rng.pick(['assault', 'assault', 'specialist']), gcamo: rng.pick(BOTCAMO) }; { const P = PACKAGES[lo.pack].pool; if (P) lo.streaks = rng.shuffle(Object.keys(P).filter(k => P[k] < 14 || rng.chance(.12))).slice(0, 4); if (P && !lo.streaks.some(k => P[k] < 6)) lo.streaks[0] = rng.pick(Object.keys(P).filter(k => P[k] < 6)); }
  for (const a of rng.shuffle(Object.keys(ATTACHMENTS))) if (loadCost(lo) < BUDGET && fits(a, primary) && !lo.att.some(b => clash(a, b)) && a !== 'thermal' && lo.att.length < maxAttach(lo)) lo.att.push(a);
  if (primary === 'musket') { lo.att = ['loops']; lo.wild = []; lo.perks = ['hands', ...perks.filter(p => PERKS[p].tier !== 2)].filter((p, i, l) => l.findIndex(q => PERKS[q].tier === PERKS[p].tier) === i); if (!lo.secondary) lo.secondary = 'p226'; } return fixLoadout(lo);
}
export function randomLook(rng, temper, camo) {
  const head = temper === 'marksman' ? rng.pick(['boonie', 'hood', 'beanie']) : temper === 'anchor' ? rng.pick(['helmet', 'nvg', 'helmet']) : rng.pick(Object.keys(HEADGEAR));
  return { head, face: rng.pick(Object.keys(FACES)), rig: temper === 'marksman' ? rng.pick(['ghillie', 'light']) : temper === 'anchor' ? 'heavy' : rng.pick(['light', 'plate', 'plate']), camo: camo || rng.pick(PLAINSUIT), skin: rng.int(0, SKINS.length - 1), size: rng.range(.96, 1.05) };
}
export function randomSoldier(rng, temper, camo, name) {
  temper = temper || rng.pick(Object.keys(TEMPERS));
  return { name: name || rng.pick(CALLSIGNS), temper, look: randomLook(rng, temper, camo), loadout: randomLoadout(rng, temper), xp: 0, kills: 0, deaths: 0, matches: 0 };
}
export const PLANS = { balanced: ['slayer', 'objective', 'anchor', 'flanker', 'rusher', 'marksman'], blitz: ['rusher', 'rusher', 'slayer', 'flanker', 'objective', 'rusher'], wall: ['anchor', 'anchor', 'objective', 'marksman', 'slayer', 'objective'], longshot: ['marksman', 'marksman', 'marksman', 'anchor', 'objective', 'flanker'], ghosts: ['flanker', 'flanker', 'slayer', 'flanker', 'marksman', 'objective'], hunters: ['slayer', 'slayer', 'slayer', 'rusher', 'objective', 'slayer'] };
export const PLAN_NAMES = { balanced: 'Balanced', blitz: 'Rushdown', wall: 'Hold and trade', longshot: 'Long range', ghosts: 'Flankers', hunters: 'Slayers' };
export function randomSquad(seed) {
  const rng = new Rng2(seed), plan = rng.pick(Object.keys(PLANS)), camo = rng.pick(PLAINSUIT), names = rng.shuffle(CALLSIGNS.slice());
  const cs = rng.shuffle(COLORS.slice());
  return { seed, name: `${rng.pick(A)} ${rng.pick(B)}`, plan, emblem: { icon: rng.pick(EMBLEMS), fg: cs[0], bg: cs[1] }, camo, members: PLANS[plan].map((t, i) => randomSoldier(rng, t, rng.chance(.8) ? camo : null, names[i])) };
}
import { Rng as Rng2 } from './util.js';

export const xpForLevel = l => 400 + l * 220; // to go from level l to l + 1
export function levelOf(xp) { let l = 1; while (l < 60 && xp >= xpForLevel(l)) { xp -= xpForLevel(l); l++; } return { level: l, into: xp, need: xpForLevel(l) }; }
