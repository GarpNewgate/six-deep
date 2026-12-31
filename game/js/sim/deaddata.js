// Every number and every word the Zombies mode runs on. The rules are in zombies.js, the monsters in deadfoe.js, the story in deadstory.js, and what bots do in deadbots.js.
export const SEATS = 4, BLEED = 40, LIFT = 3.2, CASH0 = 500, REST = 7, NEAR = 30, PLANKS = 6, SPAWNGUN = 'm1911', LOCKER = 950, FORGE = 5000;
export const PAY = { hit: 10, body: 50, head: 90, knife: 120, plank: 10, sweep: 400, planks: 200, boss: 2000 };
// what a round looks like. n: the round, p: how many of you
export const ROUND = {
  count: (n, p) => Math.round((n < 6 ? [5, 7, 10, 13, 16][n - 1] : 19 + (n - 6) * 1.7) * (.62 + p * .38)),
  hp: n => Math.round(n < 10 ? 78 + 34 * (n - 1) : 350 * Math.pow(1.085, n - 9)), top: (n, p) => Math.min(20, 7 + p * 3 + Math.floor(n / 2)), gap: n => Math.max(.35, 2.1 * Math.pow(.92, n)), dmg: n => n < 3 ? 34 : 42,
  // how fast this one is, k is its own number between 0 and 1
  pace(n, k) { const run = Math.max(0, Math.min(.92, (n - 3) * .1)); return k < run ? 4.2 + k * .9 + Math.min(.7, n * .03) : k < run + .35 ? 2.1 + k * .6 : 1.05 + k * .7; },
};
export const HOUNDS = 5; // every so many rounds the dogs come instead
// guns on the wall cost by kind, rounds for one you have cost half
export const WALLPAY = { fp6: 500, pdw: 600, dbarrel: 750, vector: 1300, k7: 1200, r5: 1400, bulldog: 1500, ak12: 1600, mk14: 1100, p90: 1300, thompson: 1500, lsat: 3000, sc2010: 1700, m27: 2400, mts: 1800, ameli: 3200 };
export const POOL = ['sc2010', 'sa805', 'ak12', 'fad', 'r5', 'msbs', 'badger', 'arx', 'blaster', 'bizon', 'cbj', 'vector', 'vepr', 'k7', 'mtar', 'p90', 'pdw57', 'thompson', 'ameli', 'm27', 'lsat', 'chainsaw', 'mr28', 'mk14', 'svu', 'lever', 'musket', 'usr', 'lynx', 'bulldog', 'fp6', 'mts', 'dbarrel', 'tac12', 'mag44', 'saa', 'mk32'];
export const PERK = {
  skin: { name: 'Thick Skin', pay: 2500, line: 'Take more than twice as much', c: '#e0563f' }, aid: { name: 'Good Samaritan', pay: 1500, line: 'Pick people up twice as fast', c: '#5fb0ea' }, hands: { name: 'Quick Hands', pay: 3000, line: 'Reload in half the time', c: '#74d08a' },
  twitch: { name: 'Twitch', pay: 2000, line: 'Every gun fires faster', c: '#f0c050' }, legs: { name: 'Second Wind', pay: 2000, line: 'Run faster, and never out of breath', c: '#c08ae8' },
};
export const UPS = { ammo: { name: 'Full ammo', c: '#7fd0ff' }, one: { name: 'One hit', c: '#ff7a5c', t: 30 }, pay: { name: 'Double points', c: '#ffd98a', t: 30 }, sweep: { name: 'Clean sweep', c: '#f2efe6' }, planks: { name: 'Handyman', c: '#c79a62' } };
export const KEYS = { hp: 1400, dmg: 48, wind: 1.05, reach: 2.1, every: 2.2, walk: 2.06, first: 7, down: 60, again: 60, lock: 12 };
export const GOLG = { coat: 9000, open: 11000, per: .5, dmg: 52, bite: 58 };

// ---------- the people ----------
export const FOLK = {
  dell: { name: 'Sergeant Dell', at: 'dell', look: { head: 'cap', face: 'none', rig: 'light', camo: 'slate', skin: 1, size: 1 }, low: true },
  moss: { name: 'Tully', at: 'moss', look: { head: 'beanie', face: 'none', rig: 'light', camo: 'dune', skin: 2, size: 1.04 } },
  tibb: { name: 'Tibb', at: 'tibb', look: { head: 'beanie', face: 'none', rig: 'suit', camo: 'suit', skin: 0, size: .97 } },
  hask: { name: 'Hask', at: 'hask', look: { head: 'cap', face: 'half', rig: 'heavy', camo: 'dune', skin: 1, size: 1.03 }, low: true },
  orrin: { name: 'Doctor Orrin', at: 'orrin', look: { head: 'headset', face: 'none', rig: 'suit', camo: 'suit', skin: 2, size: .99 } },
  radio: { name: 'Radio', at: 'radio' }, keys: { name: 'Mister Keys', at: 'keys' }, lost: { name: 'Somebody', at: 'nest' },
};
// ---------- the way out ----------
// at: the place, hold: how long it takes, needs: what has to be done before, main: how far along the story it is, side: it can be left alone. do: what the button says, goal: what is still to be done
export const STEPS = [
  { id: 'card', at: 'dell', hold: .5, main: 1, do: 'Talk to Sergeant Dell', goal: 'Find whoever is calling from the west office' },
  { id: 'power', at: 'power', hold: 1.4, main: 1, do: 'Turn on the power', goal: 'Turn on the power in the boiler room' },
  { id: 'plate', at: 'plate', hold: .8, main: 1, do: 'Take the works line plate', goal: 'Find the works line plate in the boiler room' },
  { id: 'tibb', at: 'tibb', hold: .5, needs: ['card'], main: 2, do: 'Talk to whoever is in there', goal: 'Look for the clerk upstairs, behind the private room' },
  { id: 'moss', at: 'moss', hold: .8, needs: ['card'], side: true, door: 'cell', do: 'Let Tully out', goal: 'Somebody is locked up in the cells' },
  { id: 'wheel', at: 'wheel', hold: 2.2, needs: ['tibb'], main: 3, do: 'Turn the wheel', goal: 'Get through the grate on the platform and turn the wheel in the sewer' },
  { id: 'hask', at: 'hask', hold: .5, needs: ['wheel'], main: 4, do: 'Talk to the driver', goal: 'Find the driver in the pump room' },
  { id: 'fuse', at: 'fuse', hold: .8, needs: ['hask'], main: 5, do: 'Take the fuse', goal: 'Bring back a fuse from the store at the far end of the sewer' },
  { id: 'line', at: 'leverA', hold: 1.6, needs: ['fuse', 'plate', 'power'], main: 6, ride: true, do: 'Fit the fuse and start the carriage', goal: 'Everybody into the carriage, then start it' },
  { id: 'orrin', at: 'bridge', hold: 3, needs: ['line'], main: 7, do: 'Pull the doctor up', goal: 'Somebody is hanging from the bridge over the pit' },
  { id: 'vial', at: 'vial', hold: .8, needs: ['orrin'], main: 8, do: 'Take the vial', goal: 'Get the vial from the cold cabinet in the making room' },
  { id: 'brew', at: 'bench', hold: 1.4, needs: ['vial'], main: 9, do: 'Start the mixer', goal: 'Put the vial in the mixer' },
  { id: 'cure', wait: true, needs: ['brew'], main: 10, goal: 'Keep the making room clear until the mixer is done' },
  { id: 'tape', at: 'tape', hold: .8, needs: ['card'], main: 11, do: 'Take the tape', goal: 'First proof: a tape from the desk of the chief, upstairs in the station' },
  { id: 'book', at: 'book', hold: .8, needs: ['card'], main: 11, do: 'Take the cell book', goal: 'Second proof: the book on the desk by the cells' },
  { id: 'call', at: 'radio', hold: 2.4, needs: ['tape', 'book', 'orrin'], main: 11, do: 'Read it out on the radio', goal: 'Read both proofs out on the radio in the laboratory' },
  { id: 'friend', keys: true, hold: 1.6, needs: ['cure'], main: 12, do: 'Give Mister Keys the cure', goal: 'Put Mister Keys on his knees, then give him the cure' },
  { id: 'walk', wait: true, needs: ['friend', 'call'], main: 13, goal: 'Stay near Mister Keys. He has the key to the freight floor' },
  { id: 'points', at: 'points', hold: 2, needs: ['walk'], main: 14, do: 'Throw the points', goal: 'Throw the points at the back of the freight floor' },
  { id: 'boss', wait: true, needs: ['points'], main: 15, goal: 'Something was waiting for that. Put it down' },
  { id: 'out', at: 'leverB', hold: 1.4, needs: ['boss'], main: 16, ride: true, do: 'Leave', goal: 'Everybody into the carriage. Go home' },
];
export const STEP = Object.fromEntries(STEPS.map(q => [q.id, q])), BREW = 60;
// what a door wants before it opens for you
export const LOCKED = { cell: ['card', 'The key is on the desk sergeant'], plat: ['card', 'Needs a key card'], grate: ['tibb', 'Padlocked. Somebody must know where the key is'], lock: ['wheel', 'A wheel somewhere on this side opens it'], carA: ['', ''], carB: ['', ''], lair: ['walk', 'No keyhole you have ever seen. Somebody has the key'] };
// who says what
export const TALK = {
  start: [['radio', 'All units. The station is lost. If you are still in there, get below. There is a line under the building.']],
  card: [['dell', 'You are late. So am I. Take the card, it opens the old platform under us.'], ['dell', 'There is a clerk upstairs who knows the tunnels, and a loudmouth in the cells who knows guns. I would take both.'], ['dell', 'Go on. I am comfortable, and I have eleven rounds.']],
  power: [['radio', 'Lights are back in the station. Whoever did that, they heard it too.']],
  plate: [['radio', 'Works line. Freight only. Nobody has signed that plate out since the paint was wet.']],
  tibb: [['tibb', 'No, I am not opening this door. You open yours.'], ['tibb', 'Here is the key to the grate on the platform. A driver went through there an hour ago. He can start the carriage.'], ['tibb', 'And if you hear keys, that is not the janitor.']],
  moss: [['moss', 'Finally. I only came here to complain about the parking.'], ['moss', 'I fix guns. Everything on these walls is cheaper now, and that press down in the works will treat you kinder.']],
  wheel: [['radio', 'Water is dropping on the far side. The gate is open.']],
  hask: [['hask', 'You came down here on purpose?'], ['hask', 'The carriage is fine. It has no fuse, because I took the fuse, because I did not want it going anywhere.'], ['hask', 'It is in the store at the end. Bring it back and it will run. And stay off the freight floor.']],
  fuse: [['hask', 'That is the one. Get everybody in, and then pull the lever.']],
  line: [['hask', 'Good luck down there. I will be here. Obviously.']],
  arrive: [['radio', 'Signal lost. Signal lo']],
  orrin: [['orrin', 'Thank you. I had about a minute left in that arm.'], ['orrin', 'I made it, and I can unmake it. There is one vial in the cold cabinet, and the mixer needs a minute.'], ['orrin', 'They are going to flood all of this to hide it. Read them something they cannot hide, on the radio, and they will stop.']],
  brew: [['orrin', 'One minute. They will hear it running.']],
  cure: [['orrin', 'It is ready. It only works on somebody who still remembers being somebody.'], ['orrin', 'The big one with the keys was the night porter. Put him on his knees and give it to him.']],
  call: [['radio', 'We hear you. We all hear you. The pumps are off. Say again, the pumps are off.']],
  friend: [['keys', 'Oh. Oh dear. Was I. Did I lock you in?'], ['keys', 'I am so sorry. I have the key to the freight floor. Walk with me, please, I am not as quick as I look.']],
  escort: [['keys', 'It was a good job, you know. Quiet.']], walk: [['keys', 'There we are. This one always sticks.'], ['keys', 'I will come with you. I am not much use, but I do try.']],
  points: [['lost', 'Help! Somebody! I am over here!'], ['keys', 'That is not a person. Please get behind something.']], open: [['orrin', 'It is opening up. Shoot the inside!']], boss: [['keys', 'I think it has stopped. I have never been so glad to be late home.']], out: [['keys', 'Tickets, please. No. I am joking. Sit down, everybody.']],
  up: [['keys', 'Up you get.'], ['keys', 'No lying about. Up.'], ['keys', 'I have you. I have you.'], ['keys', 'Upsy daisy.']],
};
