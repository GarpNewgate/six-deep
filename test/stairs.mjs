// node test/stairs.mjs [maps...] : walk up and down every staircase on every map, in the middle and along both sides. Finds steps that end in a railing, a shelf or a ceiling
import { Builder } from '../game/js/maps/build.js'; import { Match } from '../game/js/sim/match.js'; import { randomSquad } from '../game/js/sim/data.js'; import { MAPS, BIGMAPS } from '../game/js/maps/index.js'; import { Nav } from '../game/js/sim/nav.js';
import fs from 'fs'; import zlib from 'zlib'; const kept = id => { const f = new URL(`../game/assets/nav/${id}.bin`, import.meta.url); return fs.existsSync(f) ? new Uint8Array(zlib.gunzipSync(fs.readFileSync(f))) : null; };
const st0 = Builder.prototype.stairs; Builder.prototype.stairs = function (x, z, yaw, len, w, rise, o = {}) { st0.call(this, x, z, yaw, len, w, rise, o); this.at(x, z, yaw, () => { this.prop('STAIRS', 0, 0, { y: o.y || 0, len, w, rise }); }); };
const small = Object.keys(MAPS), ids = process.argv.slice(2).length ? process.argv.slice(2) : [...new Set([...small, ...Object.keys(BIGMAPS)])]; let bad = 0;
for (const id of ids) {
  const M = (await import(`../game/js/maps/${id}.js`)).default(), S = M.props.filter(p => p.type === 'STAIRS'), nav = new Nav(M.world, [...M.spawns[0], ...M.spawns[1], ...M.neutral], kept(id)), m = new Match({ map: M, nav, mode: 'tdm', squads: [randomSquad(1), randomSquad(2)], human: 0, skill: [.5, .5], seed: 1, pre: 1 }); for (const s of m.soldiers) s.bot = null; while (m.frozen || m.time < 2) { m.step(1 / 60); m.events.length = 0; }
  const h = m.soldiers[0]; for (const s of m.soldiers) if (s !== h) { s.x = s.z = 500; } const w = M.world; let n = 0;
  for (const p of S) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), at = (a, b) => [p.x + c * a + s * b, p.z - s * a + c * b], out = [];
    for (const [side, b] of [['middle', 0], ['left', -(p.w / 2 - .45)], ['right', p.w / 2 - .45]]) for (const up of [1, 0]) {
      const L = p.len / 2, A = at(up ? -L - .7 : L + .6, b), G = at(up ? L + .8 : -L - .9, b), y0 = up ? p.y : p.y + p.rise, y1 = up ? p.y + p.rise : p.y, f = w.floor(A[0], y0 + .5, A[1]); n++; if (Math.abs(f - y0) > .6) { out.push(`${side} ${up ? 'up' : 'down'}: no ground to start from`); continue; }
      h.x = A[0]; h.z = A[1]; h.y = f; h.vx = h.vy = h.vz = 0; h.hp = 100; h.mantle = null; h.yaw = Math.atan2(-(G[0] - A[0]), -(G[1] - A[1])); h.pitch = 0; let best = 99, by = 0; for (let i = 0; i < 60 * (2 + p.len / 2.5); i++) { h.in.mz = 1; h.in.mx = 0; h.in.jump = false; h.mantle = null; m.time += 1 / 60; h.step(1 / 60); m.events.length = 0; const d = Math.hypot(h.x - G[0], h.z - G[1]); if (d < best) { best = d; by = h.y; } if (d < .25) break; } h.in.mz = 0;
      if (best > .45 || Math.abs(by - y1) > .7) out.push(`${side} ${up ? 'up' : 'down'}: stops ${best.toFixed(2)} m short, ${(by - y1).toFixed(2)} off in height`); }
    if (out.length) { bad++; console.log(`${id}: stairs at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}:`, out.join(' | ')); } }
  console.log(`${id}: ${S.length} staircases, ${n} walks`); }
console.log(bad ? bad + ' staircases to look at' : 'all good'); process.exit(bad ? 1 : 0);
