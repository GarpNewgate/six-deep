// node test/streaks.mjs [map] [mode] [matches] [force] : how often each streak is earned, used and what it kills. force=satcom,nuke... gives everybody those
import { Match } from '../game/js/sim/match.js'; import { Nav } from '../game/js/sim/nav.js'; import { randomSquad, PACKAGES } from '../game/js/sim/data.js';
const [map = 'drycounty', mode = 'tdm', N = '3', force = ''] = process.argv.slice(2), M = (await import(`../game/js/maps/${map}.js`)).default(), nav = new Nav(M.world, [...M.spawns[0], ...M.spawns[1], ...M.neutral, ...M.flags, ...M.sites]);
const U = {}, K = {}, G = {}, F = {}, X = {}, win = [0, 0, 0]; let kills = 0, worst = 0, dur = 0, rides = 0, idle = 0; const add = (o, k, n = 1) => o[k] = (o[k] || 0) + n;
for (let g = 0; g < +N; g++) {
  const sq = [randomSquad(g * 7 + 1), randomSquad(g * 7 + 2)], m = new Match({ map: M, nav, mode, squads: sq, human: -1, skill: ['mixed', 'mixed'], seed: g + 1, pre: 1 }); let t = 3, i = 0; const L = force && force.split(',');
  while (!m.over && m.time < 1500) {
    if (L && m.time > t) { t += 6; const s = m.soldiers.filter(s => s.alive && s.ready.length < 2); if (s.length) m.rng.pick(s).ready.push(L[i++ % L.length]); }
    const a = performance.now(); m.step(1 / 60); worst = Math.max(worst, performance.now() - a); for (const s of m.soldiers) { if (!isFinite(s.x + s.y + s.z)) throw Error('nan'); if (s.ride) rides++; }
    for (const e of m.events) { if (e.type === 'kill') { kills++; add(K, e.c); } if (e.type === 'called') add(U, e.b); if (e.type === 'streak') add(G, e.b); if (e.type === 'score' && /down|stolen|Intercept|shared|flag|Headq|Carrier/i.test(e.c)) add(F, e.c); if (['zap', 'gearout', 'helodown', 'dogdown', 'nukeboom', 'ctf', 'hq'].includes(e.type)) add(X, e.type + (e.type === 'gearout' ? ':' + e.a.kind + (e.b ? ' shot' : '') : e.type === 'ctf' ? ':' + e.b : e.type === 'hq' ? ':' + e.a : '')); } m.events.length = 0;
  }
  win[m.winner < 0 ? 2 : m.winner]++; dur += m.time; console.log(`#${g} ${m.score.join('-')} ${m.time | 0}s`);
}
const show = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ');
console.log(`${map} ${mode} wins ${win.join('/')} ${dur / N | 0}s kills ${kills} worst step ${worst.toFixed(1)} ms ride ${(rides / 60 / N).toFixed(0)}s\n earned: ${show(G)}\n used: ${show(U)}\n kills by: ${show(K)}\n awards: ${show(F)}\n events: ${show(X)}`);
