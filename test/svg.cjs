const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1500, height: 1060 } }); for (const f of process.argv.slice(2)) { await p.setContent('<body style="margin:0">' + fs.readFileSync(f + '.svg')); await p.screenshot({ path: f + '.png' }); } await b.close(); })();
