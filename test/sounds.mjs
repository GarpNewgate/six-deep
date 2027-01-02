// node test/sounds.mjs: every gun can be heard, with and without a silencer
import fs from 'fs'; import { WEAPONS } from '../game/js/sim/data.js'; const S = JSON.parse(fs.readFileSync(new URL('../game/assets/sfx/sfx.json', import.meta.url))), OWN = new Set(['lone']); /* lone has a sound of its own, see 'xshot' in game.js */ let bad = 0, n = 0;
for (const [id, g] of Object.entries(WEAPONS)) { if (g.hands || g.blade || g.shield || OWN.has(id)) continue; n++; const k = g.quiet ? 'q_' + g.cls : 'g_' + (g.launch || g.snd || id); if (!S[k]) { bad++; console.log('no shot sound:', id, k); } if (!g.launch && !S['q_' + g.cls]) { bad++; console.log('no sound with a silencer:', id, 'q_' + g.cls); } }
console.log(bad ? bad + ' silent' : `all good, ${n} guns`); process.exit(bad ? 1 : 0);
