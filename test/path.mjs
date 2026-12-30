// node test/path.mjs [map] [mode] [matches] : how well the bots get around. Where they push against things, hop on the spot, or turn around and around
import { Match } from '../game/js/sim/match.js'; import { Nav } from '../game/js/sim/nav.js'; import { randomSquad } from '../game/js/sim/data.js';
const [map = 'drycounty', mode = 'vip', N = '2'] = process.argv.slice(2), M = (await import(`../game/js/maps/${map}.js`)).default(), nav = new Nav(M.world, [...M.spawns[0], ...M.spawns[1], ...M.neutral, ...M.flags, ...M.sites]);
let mv = 0, grind = 0, turns = 0, hops = 0, dist = 0, stuck = 0, life = 0; const at = {}, tk = {}, S = new Map();
for (let g = 0; g < +N; g++) {
  const m = new Match({ map: M, nav, mode, squads: [randomSquad(g * 7 + 1), randomSquad(g * 7 + 2)], human: -1, skill: ['mixed', 'mixed'], seed: g + 1, pre: 1 }); let k = 0; S.clear();
  while (!m.over && k++ < 60 * 60 * 15) {
    m.step(1 / 60); m.events.length = 0; if (k % 18) continue;
    for (const s of m.soldiers) {
      let o = S.get(s); if (!s.alive || s.down || m.frozen || m.time < m.preT) { S.delete(s); continue; } if (!o) { S.set(s, { x: s.x, z: s.z, w: false, h: [] }); continue; } life += .3; const d = Math.hypot(s.x - o.x, s.z - o.z), w = Math.hypot(s.in.mx, s.in.mz) > .4 && !s.mantle && !s.planting && !s.mount; dist += d;
      if (w && o.w) { mv++; const v = 5 * s.g.move * (s.stance === 1 ? .5 : s.stance === 2 ? .2 : 1) * (1 - s.ads * .55); const low = d < v * .3 * .25; if (low && o.low) { grind++; const c = `${Math.round(s.x)},${s.y.toFixed(1)},${Math.round(s.z)}`; (at[c] ||= { n: 0, g: {} }).n++; const gk = (s.bot.goal?.kind || '-') + '/' + (s.bot.man?.k || '-'); at[c].g[gk] = (at[c].g[gk] || 0) + 1; } }
      const a = d > .5 ? Math.atan2(s.x - o.x, s.z - o.z) : null; if (a !== null) { const con = s.bot.tgt && s.bot.con.get(s.bot.tgt)?.vis; if (o.a !== undefined && !con && Math.cos(a - o.a) < -.7 && m.time - o.at < 1) { turns++; const q = s.bot.goal?.kind || '-'; tk[(o.gk || '-') + '>' + q] = (tk[(o.gk || '-') + '>' + q] || 0) + 1; } o.a = a; o.at = m.time; o.gk = s.bot.goal?.kind; }
      if (s.in.jump && s.bot.stuck >= 2) hops++; o.x = s.x; o.z = s.z; o.low = w && o.w && d < .1; o.w = w;
    }
  }
  stuck += m.stuckCount || 0;
}
console.log(map, mode, `pushing against something ${(grind / mv * 100).toFixed(1)}% of moving | about turns ${(turns / life * 60).toFixed(2)}/min | stuck ${(stuck / life * 60).toFixed(2)}/min | ${(dist / life).toFixed(2)} m/s`);
console.log('   ' + Object.entries(at).sort((a, b) => b[1].n - a[1].n).slice(0, 7).map(([c, o]) => `${c} x${o.n} ${Object.entries(o.g).sort((a, b) => b[1] - a[1])[0][0]}`).join(' | ')); console.log('   ' + Object.entries(tk).sort((a, b) => b[1] - a[1]).slice(0, 7).map(x => x.join(' ')).join(' | '));
