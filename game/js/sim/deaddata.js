// Every number and every word the Zombies mode runs on. The rules are in zombies.js, the monsters in deadfoe.js, the story in deadstory.js, and what bots do in deadbots.js.
export const SEATS = 4, BLEED = 40, LIFT = 3.2, CASH0 = 500, REST = 7, NEAR = 30, PLANKS = 6, SPAWNGUN = 'm1911', LOCKER = 950, FORGE = 5000;
export const PAY = { hit: 10, body: 50, head: 90, knife: 120, plank: 10, sweep: 400, planks: 200, boss: 2000, coin: 25 };
// what a round looks like. n: the round, p: how many of you
export const ROUND = {
  count: (n, p) => Math.round((n < 6 ? [5, 7, 10, 13, 16][n - 1] : 19 + (n - 6) * 1.7) * (.62 + p * .38)),
  hp: n => Math.round(n < 10 ? 78 + 34 * (n - 1) : 350 * Math.pow(1.085, n - 9)), top: (n, p) => Math.min(28, 7 + p * 3 + Math.floor(n * .75)), gap: n => Math.max(.35, 2.1 * Math.pow(.92, n)), dmg: n => n < 3 ? 34 : 42,
  // how fast this one is, k is its own number between 0 and 1
  pace(n, k) { const run = Math.max(0, Math.min(.92, (n - 3) * .1)); return k < run ? 4.2 + k * .9 + Math.min(.7, n * .03) : k < run + .35 ? 2.1 + k * .6 : 1.05 + k * .7; },
};
// the dinner bell: whoever rings it gets every round at the pace of round 20. How many there are and how much they take stays as it is
export const RUSH = 20, rush = Z => Z.bell ? Math.max(Z.round, RUSH) : Z.round;
export const HOUNDS = 5; // every so many rounds the dogs come instead
// guns on the wall cost by kind, rounds for one you have cost half
export const WALLPAY = { fp6: 500, pdw: 600, dbarrel: 750, vector: 1300, k7: 1200, r5: 1400, bulldog: 1500, ak12: 1600, mk14: 1100, p90: 1300, thompson: 1500, lsat: 3000, sc2010: 1700, m27: 2400, mts: 1800, ameli: 3200 };
export const POOL = ['sc2010', 'sa805', 'ak12', 'fad', 'r5', 'msbs', 'badger', 'arx', 'blaster', 'bizon', 'cbj', 'vector', 'vepr', 'k7', 'mtar', 'p90', 'pdw57', 'thompson', 'ameli', 'm27', 'lsat', 'chainsaw', 'mr28', 'mk14', 'svu', 'lever', 'musket', 'usr', 'lynx', 'bulldog', 'fp6', 'mts', 'dbarrel', 'tac12', 'mag44', 'saa', 'mk32'];
export const PERK = {
  skin: { name: 'Thick Skin', pay: 2500, line: 'Take more than twice as much', c: '#e0563f' }, aid: { name: 'Good Samaritan', pay: 1500, line: 'Pick people up twice as fast', c: '#5fb0ea' }, hands: { name: 'Quick Hands', pay: 3000, line: 'Reload in half the time', c: '#74d08a' },
  twitch: { name: 'Twitch', pay: 2000, line: 'Every gun fires faster', c: '#f0c050' }, legs: { name: 'Second Wind', pay: 2000, line: 'Run faster, and never out of breath', c: '#c08ae8' },
  fist: { name: 'Knuckle Mocha', pay: 2000, line: 'Your blows hit harder and send them flying', c: '#c98a52' },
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
  { id: 'card', at: 'dell', hold: .5, main: 1, do: 'Talk to Sergeant Dell', goal: 'Find Sergeant Dell in the west office' },
  { id: 'power', at: 'power', hold: 1.4, main: 1, do: 'Turn on the power', goal: 'Turn on the power in the boiler room' },
  { id: 'plate', at: 'plate', hold: .8, main: 1, do: 'Take the route plate', goal: 'Find the route plate for the train in the boiler room' },
  { id: 'tibb', at: 'tibb', hold: .5, needs: ['card'], main: 2, do: 'Talk to Tibb', goal: 'Find Tibb, the records clerk. She locked herself in upstairs, on the east side' },
  { id: 'moss', at: 'moss', hold: .8, needs: ['card'], side: true, door: 'cell', do: 'Let Tully out', goal: 'Let Tully out of the cells. He makes guns cheaper' },
  { id: 'wheel', at: 'wheel', hold: 2.2, needs: ['tibb'], main: 3, do: 'Turn the wheel', goal: 'Go through the grate on the platform and turn the wheel in the sewer' },
  { id: 'hask', at: 'hask', hold: .5, needs: ['wheel'], main: 4, do: 'Talk to the train driver', goal: 'Find the train driver in the pump room' },
  { id: 'fuse', at: 'fuse', hold: .8, needs: ['hask'], main: 5, do: 'Take the fuse', goal: 'Get the fuse from the storeroom at the far end of the sewer' },
  { id: 'line', at: 'leverA', hold: 1.6, needs: ['fuse', 'plate', 'power'], main: 6, ride: true, do: 'Fit the fuse and start the train', goal: 'Get everybody on the train, then pull the lever' },
  { id: 'orrin', at: 'bridge', hold: 3, needs: ['line'], main: 7, do: 'Pull the doctor up', goal: 'Somebody is hanging from the bridge over the pit. Pull them up' },
  { id: 'vial', at: 'vial', hold: .8, needs: ['orrin'], main: 8, do: 'Take the vial', goal: 'Get the vial from the cold cabinet in the mixing room' },
  { id: 'brew', at: 'bench', hold: 1.4, needs: ['vial'], main: 9, do: 'Start the mixer', goal: 'Put the vial in the mixer' },
  { id: 'cure', wait: true, needs: ['brew'], main: 10, goal: 'Protect the mixer until the cure is done' },
  { id: 'tape', at: 'tape', hold: .8, needs: ['card'], main: 11, do: 'Take the tape', goal: 'Evidence, 1 of 2: the tape on the chief\'s desk, upstairs in the station' },
  { id: 'book', at: 'book', hold: .8, needs: ['card'], main: 11, do: 'Take the cell log', goal: 'Evidence, 2 of 2: the cell log on the desk by the cells' },
  { id: 'call', at: 'radio', hold: 2.4, needs: ['tape', 'book', 'orrin'], main: 11, do: 'Read out the evidence', goal: 'Read out the evidence on the radio in the lab' },
  { id: 'friend', keys: true, hold: 1.6, needs: ['cure'], main: 12, do: 'Give Mister Keys the cure', goal: 'Shoot Mister Keys down to his knees, then give him the cure' },
  { id: 'walk', wait: true, needs: ['friend', 'call'], main: 13, goal: 'Stay close to Mister Keys. He has the key to the freight floor' },
  { id: 'points', at: 'points', hold: 2, needs: ['walk'], main: 14, do: 'Throw the track switch', goal: 'Throw the track switch at the back of the freight floor' },
  { id: 'boss', wait: true, needs: ['points'], main: 15, goal: 'Kill Golgotcha' },
  { id: 'out', at: 'leverB', hold: 1.4, needs: ['boss'], main: 16, ride: true, do: 'Go home', goal: 'Get everybody on the train and go home' },
];
export const STEP = Object.fromEntries(STEPS.map(q => [q.id, q])), BREW = 60;
// what a door wants before it opens for you
export const LOCKED = { cell: ['card', 'Sergeant Dell has the key'], plat: ['card', 'Needs a key card. Sergeant Dell has one'], grate: ['tibb', 'Padlocked. The clerk upstairs has the key'], lock: ['wheel', 'A wheel in the sewer opens this gate'], carA: ['', ''], carB: ['', ''], lair: ['walk', 'Locked. Mister Keys has the key'] };
// who says what
export const TALK = {
  start: [['radio', "All units, the station is lost. Anyone still inside, stay off the streets. There's an old train line under the building. That's your way out."], ['dell', "This is Sergeant Dell. I'm hurt, and I'm stuck in the west office. If you can hear me, come and find me."]],
  card: [['dell', "Good to see a living face. My leg's broken, so I'm not going anywhere. Take my key card. It opens the train platform in the basement."], ['dell', "You'll need Tibb, our records clerk. She locked herself in upstairs, and she has the key to the tunnels. And if you want cheaper guns, let Tully out of the cells."], ['dell', "Don't worry about me. I've got eleven rounds and a good view of the door."]],
  power: [['radio', "We see lights in the station. Nice work. Just remember, they can see them too."]],
  plate: [['radio', "That's the route plate for the old freight line. Put it on the train, and the signals will let you through."]],
  tibb: [['tibb', "Don't ask me to open this door. I've seen what's out there."], ['tibb', "Here, take this. It's the key to the grate on the platform. Our train driver went down there an hour ago. Find him, he can get you out."], ['tibb', "And if you hear keys jingling, that's not the janitor. Not anymore."]],
  moss: [['moss', "Finally! I came in to argue about a parking ticket. That was nine hours ago."], ['moss', "You got me out, so I owe you. I fix guns. Everything on these walls is cheaper for you now, and so is the press."]],
  wheel: [['radio', "The water's going down on the other side. That gate should open now."]],
  hask: [['hask', "You came down here on purpose? Are you crazy?"], ['hask', "The train runs fine. I pulled the fuse myself, so none of those things could ride it into the city."], ['hask', "The fuse is in the storeroom, at the far end of the sewer. Put it back in and she'll take you to the lab. There's no other way out."]],
  fuse: [['hask', "That's the one. Get everybody on the train, put the fuse in, and pull the lever."]],
  line: [['hask', "Good luck down there. I'm staying right here."]],
  arrive: [['radio', "You're too deep, we're losing your signal. Whatever you do, don't..."]],
  orrin: [['orrin', "Thank you! I couldn't have held on much longer. I'm Doctor Orrin. I work here. I'm afraid I helped make this."], ['orrin', "But I can make a cure. I need the vial from the cold cabinet, and one minute with the mixer."], ['orrin', "The company is going to flood this place to bury what it did. There's evidence up in the station. Read it out on the radio, so everyone hears it, and they'll have to stop."]],
  brew: [['orrin', "It needs one minute, and it's loud. They'll all come running. Keep them away from it!"]],
  cure: [['orrin', "It's done. But it only works on someone who still has a bit of himself left."], ['orrin', "The big man with the keys was our night porter. Get him down on his knees, and give it to him."]],
  call: [['radio', "We heard you. The whole city heard you. They've shut off the pumps. You did it."]],
  friend: [['keys', "Oh. Oh dear. Was that me? Did I lock you in?"], ['keys', "I'm so sorry. Let me make it up to you. I have the key to the freight floor. Stay close to me, please. I'm not very fast."]],
  escort: [['keys', "It was a good job, you know. Nice and quiet."]], walk: [['keys', "Here we are. This lock always sticks."], ['keys', "I'm coming with you. I'm no good in a fight, but I can help people up."]],
  points: [['lost', "Help! Somebody! I'm over here!"], ['keys', "That's not a person. Get behind something, please."]], open: [['orrin', "It's opening up! Shoot it on the inside!"]], boss: [['keys', "Is it dead? I think it's dead. I've never been so happy to be late for dinner."]], out: [['keys', "Tickets, please! No, I'm joking. Sit down, everybody. We're going home."]],
  up: [['keys', 'Up you get.'], ['keys', "No lying down on my shift."], ['keys', "I've got you. I've got you."], ['keys', 'Upsy daisy.']],
};
