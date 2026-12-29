import { Nav } from '../game/js/sim/nav.js';
import fs from 'fs';
for (const id of process.argv.slice(2)) {
  const m = (await import(`../game/js/maps/${id}.js`)).default(); const t = Date.now(); const seeds = [...m.spawns[0], ...m.spawns[1], ...m.neutral, ...m.flags, ...m.sites]; const n = new Nav(m.world, seeds); const dt = Date.now() - t;
  const ty = [0, 0, 0, 0]; for (const k of n.ty) ty[k]++; let up = 0; for (let i = 0; i < n.n; i++) if (n.y[i] > 2) up++;
  console.log(id, 'colliders', m.world.boxes.length, 'nav', n.n, 'tac', n.m, 'links', ty.join('/'), 'upper', up, dt + 'ms', 'bad', n.badSeeds.length, n.cutSeeds.length, JSON.stringify([...n.badSeeds, ...n.cutSeeds].map(s => [s.id, s.x, s.z])));
  { const l = []; for (let a = 0; a < n.m; a++) for (const b of n.visList[a]) if (b > a && n.ty_[a] < 1 && n.ty_[b] < 1) l.push(Math.hypot(n.tx[a] - n.tx[b], n.tz[a] - n.tz[b])); l.sort((a, b) => a - b); console.log('ground sightlines: pairs seen', (l.length / (n.m * n.m / 2)).toFixed(3), 'p50/75/90/99', [.5, .75, .9, .99].map(p => l[l.length * p | 0].toFixed(0)).join('/')); }
  const t2 = performance.now(); let L = 0; for (let i = 0; i < 40; i++) { const p = n.path(n.nodeAt(-29, 0, -8), n.nodeAt(29, 0, 6), null, i, .8); L += p ? p.length : -1e9; } console.log('path ms', (performance.now() - t2) / 40, L / 40);
  // top view
  const S = 12, W = n.nx * CELL(S), px = []; function CELL(s) { return s; }
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n.ox} ${n.oz} ${m.size.x} ${m.size.z}" width="1500"><rect x="-99" y="-99" width="200" height="200" fill="#222"/>`;
  for (let i = 0; i < n.n; i++) { const y = n.y[i]; svg += `<rect x="${(n.x[i] - .25).toFixed(2)}" y="${(n.z[i] - .25).toFixed(2)}" width=".48" height=".48" fill="${y > 2 ? '#3a7bd5' : y > .3 ? '#c98a2c' : `hsl(${120 - n.expo[n.tac[i]] * 120} 60% 40%)`}" opacity="${y > 2 ? .3 : .8}"/>`; }
  for (const b of m.world.boxes) if (b.flags === 7 && b.y0 < 2 || b.flags === 1) svg += `<rect x="${-b.hx}" y="${-b.hz}" width="${b.hx * 2}" height="${b.hz * 2}" transform="translate(${b.x} ${b.z}) rotate(${-b.yaw * 57.2958})" fill="none" stroke="#fff" stroke-width=".06" opacity="${b.y1 > 1.5 ? .9 : .4}"/>`;
  for (const [k, l] of m.spawns.entries()) for (const s of l) svg += `<circle cx="${s.x}" cy="${s.z}" r=".4" fill="${k ? '#f55' : '#5bf'}"/>`; for (const s of m.neutral) svg += `<circle cx="${s.x}" cy="${s.z}" r=".4" fill="#ff0"/>`; for (const s of [...m.flags, ...m.sites]) svg += `<text x="${s.x}" y="${s.z}" font-size="2" fill="#fff">${s.id}</text>`;
  fs.writeFileSync(`dist/${id}.svg`, svg + '</svg>');
}
