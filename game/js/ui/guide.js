// How to play whoever you are right now: a page in the pause menu. Every row is a thing he can do, the buttons as they are set at this moment, and what it does.
// In the button lists a word that is no action stands there as it is: 'hold', 'then', '+'
import { PAL } from '../sim/pal.js'; import { HEROES } from '../sim/data.js'; import { RALLY, MOST, BACK } from '../sim/recruits.js'; import { ARM } from '../sim/heroes.js';
const HANDS = [
  ['Hit', ['fire'], 'Three in a row, and the third one puts them on the ground.'],
  ['Throw', ['stick', '+', 'fire'], 'Push towards somebody close. Near a wall it is the wall. Right after a throw, press again for the next one.'],
  ['Grab', ['hold', 'fire'], 'Keep it held to keep them. They struggle, so do not wait too long.'],
  ['While you hold them', ['use'], 'Makes them talk: their friends show on your map.'],
  ['', ['swap'], 'Cuts the throat.'], ['', ['crouch'], 'Takes them to the ground.'], ['', ['fire', 'again, then hold'], 'Chokes them out. With the stick it is a throw.'],
  ['Hold somebody up', ['hold', 'ads'], 'Aim at a back from close by and they put their hands up. Then pat them down with the reload button.'],
];
const ROLL = ['Dive', ['ads', '+', 'jump'], 'With the stick in any direction. Or crouch while you run.'];
export const GUIDE = {
  commander: [
    ['Put them to sleep', ['swap', 'then', 'ads', '+', 'fire'], 'The Mk 22. In the head they drop at once. In the body it takes a moment, or a second dart.'],
    ['Take them along', ['use'], `Next to somebody asleep or on the ground, heroes too. A balloon lifts them out, and ${BACK} seconds later they fight for you. ${MOST} at a time, anybody after that is simply gone. Throws and blows knock people out, choking takes them along at once. Live through a round and whoever is left goes into the next one with you.`],
    ['Rally', ['lethal'], `For ${RALLY.d} seconds everybody near you moves faster, takes less and heals a little, and your own people go hunting by themselves. Back after ${RALLY.wait}.`],
    ['Ration', ['tactical'], 'Full health after a second of eating. Three in a life. Do not get grabbed with your mouth full.'],
    ['Aim', ['hold', 'ads'], 'Locks onto the nearest one. Stick up for the head, sideways for the next one. Without aiming, the trigger is your hands.'],
    ['Throw, and the next one', ['fire'], 'In reach: a throw where the stick points. Press again at once for the next one. From the second on they stay asleep.'],
    ['Dive', ['crouch'], 'While you run, in any direction.'],
    ['Grab', ['hold', 'fire'], 'Keep it held.'], ['While you hold them', ['use'], 'Makes them talk: their friends show on your map.'], ['', ['swap'], 'Cuts the throat.'], ['', ['crouch'], 'Takes them to the ground.'], ['', ['fire', 'again, then hold'], 'Chokes them out, and takes them along.'],
    ['Reload, pat down', ['reload'], 'Aim at a back from close by and they put their hands up. Then search them.'],
    ['Walls and climbing', ['use'], 'Up to a wall: back against it. Up to a ledge: onto it.'],
  ],
  blade: [
    ['Cut', ['fire'], 'Three, one after the other. The third is the big one.'],
    ['Block', ['hold', 'ads'], 'Bullets, blades and knives from the front stop at the sword. From behind they do not.'],
    ['Spinning kick', ['melee'], 'Keep pressing to keep spinning. Every third one knocks down everybody close.'],
    ['Throw', ['sprint', '+', 'melee'], 'Running at somebody.'],
    ['Grab', ['hold', 'melee'], 'Keep it held. The same button again with the stick throws them.'],
    ['Backflip', ['ads', '+', 'jump'], 'With the stick pulled back. Cut or kick on the way down.'],
    ['Throwing knife', ['lethal'], 'Four in a life, and you can pick them up again.'],
    ['Slide', ['crouch'], 'While you run.'],
  ],
  bobcat: [
    ['Two at once', ['hold', 'ads'], 'Each revolver picks somebody by itself. You do not have to point at them.'],
    ['Fire', ['ads', '+', 'fire'], 'Two targets, both guns. One target, the guns take turns.'],
    ['Off the wall', ['ads', '+', 'fire'], 'Shoot a wall, and the bullet goes on to whoever hides near it. The screen tells you when it works.'],
    ['Flash', ['tactical'], 'Two in a life.'], ROLL, ...HANDS,
  ],
  hush: [
    ['Fade away', ['sprint'], 'You vanish while you sprint, for about four seconds. In the first moment nothing can hurt you. It fills up again by itself.'],
    ['Leap', ['jump'], 'With the stick to a roof or a ledge. If there is none, straight up.'],
    ['The rifle', ['ads', '+', 'fire'], 'Silent, and it does not kick.'],
    ['Smoke', ['tactical'], 'One in a life.'], ROLL, ...HANDS,
  ],
  alligator: [
    ['Use the arm', ['tactical'], 'Whatever is picked at the bottom of the screen.'],
    ['Next ability', ['lethal'], 'Each one loads on its own.'],
    ...ARM.map(a => [a.name, ['tactical'], `${a.desc} Back after ${a.wait} seconds.`]),
    ['Patch, the dog', [], `Goes for whoever comes close, and everybody around him shows up on the map. While you crouch he stays quiet at your side. When he has had enough a balloon takes him home, and ${PAL.back} seconds later he is back.`],
    ['Rush and throw', ['stick', '+', 'fire'], 'Further than anybody else. Right after it, press again: the next one may stand six metres away.'], ['Send them off', ['fire'], 'His hands knock people out. Next to somebody who is out: a balloon takes them away for good. Their friends can wake them.'], ROLL, ...HANDS.filter(r => r[0] !== 'Throw'),
  ],
  xeno: [
    ['Strike', ['fire'], 'He is there before they see him move. Three in a row. From behind it hurts more.'],
    ['Take their gun', ['hold', 'fire'], 'Somebody armed, close by. Then up to three shots that aim themselves.'],
    ['Stand still', ['hold', 'ads'], 'Bullets go past him, and blows are caught and turned around. Not from behind, and not for ever: watch the bar.'],
    ['Step', ['lethal'], 'Behind somebody near, or away. Three of them, and each loads again. Gets him out of a grab too.'],
    ['Glasses', ['tactical'], 'Half of the bar back. Takes a second.'],
    ['The pistol', ['swap', 'then', 'fire'], 'One round. It aims itself and loads itself.'],
    ['Run', ['sprint'], 'Nobody keeps up.'], ['Sidestep', ['crouch'], ''], ['Leap', ['jump'], 'To a roof or a ledge.'],
  ],
};
// only for some: his counter when the one with the knives is about, and in Zombies what the press does to his weapon instead of the leaps
const TURN = ['Turn him over', ['fire'], 'The moment the one with the knives dashes at you. He lands on his back, and is careful for a while.'], PRESS = { commander: 'Your darts burst. Everybody in the cloud drops, and the balloons come for them by themselves.', xeno: 'The pistol fires rounds that explode, and loads in half the time. Your fists hit twice as hard.', blade: 'The blade cuts twice as deep.' };
export const guideOf = (h, m) => { const G = h?.hero && GUIDE[h.hero]; if (!G) return null; let rows = G; if (m?.dead) rows = rows.filter(r => r[0] !== 'Leap'); if ((h.hero === 'commander' || h.hero === 'alligator') && m?.soldiers?.some(s => s.kind === 'alucard')) rows = [...rows, TURN]; if (m?.dead && PRESS[h.hero]) rows = [...rows, ['After the press', [], PRESS[h.hero]]]; return { name: HEROES[h.hero].name, line: HEROES[h.hero].line, rows }; };
export function guideHTML(q, I) {
  const pad = I.last === 'pad', key = a => a === 'stick' ? `<span class="key">${pad ? 'L' : 'WASD'}</span>` : /^(hold|then|\+|again)/.test(a) ? `<span class="dim" style="font-size:1.05rem">${a}</span>` : `<span class="key">${I.label(a) || I.label('use')}</span>`;
  const row = ([n, k, t], i) => `<div data-k="g${i}" style="display:grid;grid-template-columns:15rem 12rem 1fr;gap:.9rem;align-items:center;padding:.24rem 0;border-top:1px solid rgba(255,255,255,${n ? .1 : 0})"><b style="font-size:1.45rem;line-height:1.1">${n}</b><span style="display:flex;gap:.35rem;align-items:center;flex-wrap:wrap">${k.map(key).join('')}</span><span style="font-size:1.32rem;line-height:1.2;color:var(--dim)">${t}</span></div>`;
  return `<div class="scr" style="background:rgba(10,14,16,.95)"><div class="top"><h1>${q.name}</h1><div class="sub">${q.line}</div></div><div class="pick guide" style="flex:1;max-width:96rem;gap:0">${q.rows.map(row).join('')}</div></div>`;
}
