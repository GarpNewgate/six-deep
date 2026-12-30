// node test/tags.mjs [map] [kc|sr] [matches] : what happens to the tags after a kill, and how long it takes
import { Match } from '../game/js/sim/match.js'; import { Nav } from '../game/js/sim/nav.js'; import { randomSquad } from '../game/js/sim/data.js';
const [map = 'drycounty', mode = 'kc', N = '2'] = process.argv.slice(2), M = (await import(`../game/js/maps/${map}.js`)).default(), nav = new Nav(M.world, [...M.spawns[0], ...M.spawns[1], ...M.neutral, ...M.flags, ...M.sites]);
let kills = 0, own = 0, foe = 0, gone = 0, killer = 0, walk = 0; const T = [], D = []; let secs = 0;
for (let g = 0; g < +N; g++) {
  const m = new Match({ map: M, nav, mode, squads: [randomSquad(g * 7 + 1), randomSquad(g * 7 + 2)], human: -1, skill: ['mixed', 'mixed'], seed: g + 1, pre: 1 }); let k = 0; const by = new Map(); let live = new Set();
  while (!m.over && k++ < 60 * 60 * 20) { m.step(1 / 60); const now = new Set(m.tags); for (const t of now) if (!live.has(t)) { kills++; by.set(t, t.by); const c = Math.min(...m.soldiers.filter(s => s.alive).map(s => Math.hypot(s.x - t.x, s.z - t.z))); D.push(c); } for (const e of m.events) { if (e.type === 'tag' && e.b) { T.push(m.time - e.b.t); e.c ? foe++ : own++; if (by.get(e.b) === e.a) killer++; live.delete(e.b); } } for (const t of live) if (!now.has(t)) gone++; for (const s of m.soldiers) if (s.alive && s.bot.goal?.obj?.kind === 'tag') walk++; m.events.length = 0; live = now; }
  secs += m.time;
}
T.sort((a, b) => a - b); console.log(map, mode, `kills ${kills} | confirmed ${(foe / kills * 100).toFixed(0)}% denied ${(own / kills * 100).toFixed(0)}% never ${(100 - (foe + own) / kills * 100).toFixed(0)}% | by the killer ${(killer / kills * 100).toFixed(0)}% | after ${T[T.length >> 1]?.toFixed(1)}s, slowest tenth ${T[T.length * .9 | 0]?.toFixed(1)}s | bots walking to tags ${(walk / 60 / secs).toFixed(1)} | match ${(secs / +N).toFixed(0)}s`);
