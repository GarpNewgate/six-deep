// node test/vip.mjs [map] [matches] : VIP Escort, who wins, how, and how long it takes
import { Match } from '../game/js/sim/match.js'; import { Nav } from '../game/js/sim/nav.js'; import { randomSquad } from '../game/js/sim/data.js';
const [map = 'drycounty', N = '6'] = process.argv.slice(2), M = (await import(`../game/js/maps/${map}.js`)).default(), nav = new Nav(M.world, [...M.spawns[0], ...M.spawns[1], ...M.neutral, ...M.flags, ...M.sites]); const why = {}, len = []; let A = 0, D = 0, kn = 0, down = 0, up = 0, bad = 0, sat = 0, fin = 0, out = 0, mic = 0, smoke = 0, vk = 0;
const G0 = +(process.argv[4] || 0); for (let g = G0; g < G0 + +N; g++) {
  const m = new Match({ map: M, nav, mode: 'vip', squads: [randomSquad(g * 7 + 1), randomSquad(g * 7 + 2)], human: -1, skill: ['mixed', 'mixed'], seed: g + 1, pre: 1 }); let k = 0, r = m.round, t0 = m.time; const own = new Map(m.soldiers.map(s => [s, s.def.loadout.primary]));
  while (!m.over && k++ < 60 * 60 * 25) {
    m.step(1 / 60); for (const e of m.events) { if (e.type === 'round') { why[e.b] = (why[e.b] || 0) + 1; if (e.a === m.attack) A++; else if (e.a >= 0) D++; len.push(m.time - Math.max(m.preT, m.roundT)); } if (e.type === 'vip' && e.b === 'down') down++; if (e.type === 'revive' && e.a === m.vip.who) up++; if (e.type === 'called') e.b === 'mic' ? mic++ : e.b === 'satcom' ? sat++ : bad++; if (e.type === 'tag' && e.c === 1) fin++; if (e.type === 'out') out++; if (e.type === 'throw' && e.a === m.vip.who) smoke++; if (e.type === 'kill' && e.b === m.vip.who) vk++; if (e.type === 'down') kn++; if (e.type === 'kill' && e.b && e.d.dist !== undefined) fin++; } m.events.length = 0;
    if (k % 60 === 0) for (const s of m.soldiers) if (s.alive && (s === m.vip.who ? s.guns.length !== 1 || s.lo.primary !== 'm1911' : s.lo.primary !== own.get(s) && !s.bot?.T0)) bad++;
  }
}
len.sort((a, b) => a - b); console.log(map, `attack ${A} defend ${D}`, JSON.stringify(why), `round ${len[len.length >> 1] | 0}s | vip down ${down} up ${up} kills ${vk} satcom ${sat} mic ${mic} smoke ${smoke} | knocked ${kn} shot dead ${fin} bled out ${out} | wrong kit ${bad}`);
