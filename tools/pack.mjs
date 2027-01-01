// node tools/pack.mjs: lists every shipped file with its hash into game/version.json. Run it before every push: installed apps update from this list.
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; const R = 'game', DEV = new Set(['view.html', 'guns.html', 'men.html', 'hands.html', 'version.json']), files = {}; let total = 0;
const walk = d => { for (const f of fs.readdirSync(d).sort()) { const p = path.join(d, f), q = path.relative(R, p).split(path.sep).join('/'); if (fs.statSync(p).isDirectory()) walk(p); else if (!DEV.has(q)) { const b = fs.readFileSync(p); total += b.length; files[q] = crypto.createHash('sha256').update(b).digest('hex'); } } }; walk(R);
const v = fs.readFileSync('game/js/news.js', 'utf8').match(/VERSION = '([^']+)'/)[1]; // shell, desk: raise one only when the Android or the Windows wrapper itself has to change
fs.writeFileSync('game/version.json', JSON.stringify({ version: v, shell: 1, desk: 1, files }, null, 1)); console.log(v, Object.keys(files).length, 'files', (total / 1e6).toFixed(1), 'MB');
// nothing goes out while a map's finished routes do not fit it
import { spawnSync } from 'child_process'; if (spawnSync('node', ['--max-old-space-size=5000', 'test/routes.mjs'], { stdio: 'inherit' }).status) { console.error('routes do not fit: run tools/navbake.mjs for that map, then pack again'); process.exit(1); }
