// node test/adapt.mjs [map] [mode] [matches] : somebody sits in his own spawn with a musket and very good aim. Do they work it out?
import { Match } from '../game/js/sim/match.js'; import { Nav } from '../game/js/sim/nav.js'; import { randomSquad, WEAPONS } from '../game/js/sim/data.js';
const [map = 'drycounty', mode = 'tdm', N = '3'] = process.argv.slice(2), M = (await import(`../game/js/maps/${map}.js`)).default(), nav = new Nav(M.world, [...M.spawns[0], ...M.spawns[1], ...M.neutral, ...M.flags, ...M.sites]);
for (const on of [false, true]) {
  let K = [0, 0, 0], De = [0, 0, 0], sw = 0, how = {}, by = {}, streak = 0, tot = 0;
  for (let g = 0; g < +N; g++) {
    const m = new Match({ map: M, nav, mode, squads: [randomSquad(g * 7 + 1), randomSquad(g * 7 + 2)], human: -1, skill: ['mixed', 'mixed'], seed: g + 1, pre: 1 }), c = m.soldiers.find(s => s.team === 0); if (!on) m.adapt = null, m.respawn = (f => function (s) { this.adapt = [{ spawned() {} }, { spawned() {} }]; f.call(this, s); this.adapt = null; })(Match.prototype.respawn);
    const lo = { primary: 'musket', att: ['loops'], secondary: 'p226', att2: [], lethal: 'none', tactical: 'none', wild: [], perks: ['hands'], pack: 'assault', gcamo: 'black' }; c.setLoadout(lo); c.def.loadout = lo; const b = c.bot; Object.assign(b.k, { react: .16, noise: .004, sense: 1, head: 0, trigger: 1.4 }); b.T = b.T0 = { ...b.T, aggr: 0, camp: 1, obj: 0, team: 0, flank: 0 }; let home = null, spot = -1; const cg = b.chooseGoal.bind(b);
    b.chooseGoal = () => { if (spot < 0) { const f = M.spawns[0], q = f[0]; let bv = -1e9; for (let t = 0; t < nav.m; t++) { const d = Math.min(...f.map(p => Math.hypot(p.x - nav.tx[t], p.z - nav.tz[t]))); if (d > 7) continue; const v = nav.visList[t].length * .01 - nav.expo[t]; if (v > bv) { bv = v; spot = t; } } } if (b.go(nav.t[spot], 1)) b.goal = { kind: 'post', until: m.time + 25, post: true, st: 1 }; };
    let k = 0; while (!m.over && k++ < 60 * 60 * 10) { m.step(1 / 60); for (const e of m.events) if (e.type === 'kill') { const p = Math.min(2, (m.time / 150) | 0); if (e.b === c) K[p]++; if (e.a === c) { De[p]++; const w = e.b?.g?.cls || e.c; by[w] = (by[w] || 0) + 1; } } m.events.length = 0; streak = Math.max(streak, c.life); const P = m.adapt?.[1]?.plan; if (P && P.who === c) how[P.how] = (how[P.how] || 0) + 1 / 60; }
    sw += m.adapt?.[1]?.swaps || 0; tot += m.time;
  }
  console.log(map, mode, on ? 'they adapt  ' : 'they do not ', `camper kills in each 2.5 min ${K.join('/')} deaths ${De.join('/')} best run ${streak} | swaps ${sw} | read as ${Object.entries(how).map(([k, v]) => k + ' ' + v.toFixed(0) + 's').join(' ')} | killed by ${JSON.stringify(by)}`);
}
