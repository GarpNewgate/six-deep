// The Windows version: a thin shell like the Android one. It shows the game from its own files, keeps the save, and keeps itself up to date from the public repository.
const { app, BrowserWindow, Menu, protocol, net, ipcMain, shell, session } = require('electron'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const TEST = !app.isPackaged || process.env.SIXDEEP_TEST ? process.env : {}; if (TEST.SIXDEEP_DATA) app.setPath('userData', TEST.SIXDEEP_DATA); else app.setPath('userData', path.join(app.getPath('appData'), 'Six Deep'));
const HOST = 'sixdeep.game.local', HOME = 'https://' + HOST + '/index.html', WWW = TEST.SIXDEEP_WWW || path.join(__dirname, 'www'), DATA = app.getPath('userData'), WEB = path.join(DATA, 'web'), PREF = path.join(DATA, 'shell.json');
const SRC = JSON.parse(fs.readFileSync(path.join(__dirname, 'source.json'), 'utf8')), FROM = TEST.SIXDEEP_FROM || SRC.web;
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2', mp3: 'audio/mpeg' };
const json = f => JSON.parse(fs.readFileSync(f, 'utf8')), safe = p => /^[A-Za-z0-9_\-./]+$/.test(p) && !p.includes('..') && !p.startsWith('/'), sha = b => crypto.createHash('sha256').update(b).digest('hex'), wipe = p => fs.rmSync(p, { recursive: true, force: true });
const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1; return 0; };
// written beside the old one first, so a power cut never leaves half a file
const put = (f, b) => { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + '.tmp', h = fs.openSync(t, 'w'); try { fs.writeSync(h, b); fs.fsyncSync(h); } finally { fs.closeSync(h); } fs.renameSync(t, f); };
let pref = {}; try { pref = json(PREF); } catch { } const keep = o => { Object.assign(pref, o); try { put(PREF, JSON.stringify(pref)); } catch (e) { console.warn('settings', e.message); } };
let base = null, ready = '', win = null; const bundled = json(path.join(WWW, 'version.json'));
// the downloaded version if there is a good one, the built in one otherwise. One that fails to start three times is never used again
function pick() {
  base = null; const v = pref.version; if (!v) return; const d = path.join(WEB, v);
  if (cmp(v, bundled.version) <= 0 || !fs.existsSync(path.join(d, 'version.json'))) { keep({ version: '', tries: 0 }); wipe(WEB); return; }
  if ((pref.tries || 0) >= 3) { keep({ version: '', tries: 0, bad: v }); return; } keep({ tries: (pref.tries || 0) + 1 }); base = v;
}
const KIT = path.join(DATA, 'kit'); function open(p) { if (p.startsWith('kit/')) return fs.readFileSync(path.join(KIT, p.slice(4))); if (base) { const f = path.join(WEB, base, p); if (fs.existsSync(f)) return fs.readFileSync(f); } return fs.readFileSync(path.join(WWW, p)); }
// the page only ever gets the game's own files. Nothing else on the internet is reachable through it, except the online play relay
function serve(r) { const u = new URL(r.url), h = { 'Cache-Control': 'no-store' }; if (u.host === HOST) { const p = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html'; if (safe(p)) try { return new Response(open(p), { headers: { ...h, 'Content-Type': TYPE[p.split('.').pop()] || 'application/octet-stream' } }); } catch { } } return new Response('', { status: 404, headers: h }); }
async function get(u) { const r = await net.fetch(u, { bypassCustomProtocolHandlers: true, cache: 'no-store', signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(r.status + ' ' + u); return Buffer.from(await r.arrayBuffer()); }
const tell = v => { ready = v; win?.webContents.executeJavaScript(`window.app && app.updated && app.updated(${JSON.stringify(v)})`).catch(() => { }); };
const load = (...a) => { win?.webContents.executeJavaScript(`window.app && app.loading && app.loading(${a.map(x => JSON.stringify(x)).join()})`).catch(() => { }); };
let busy = false; async function update() {
  if (busy || ready) return; busy = true; try {
    const raw = await get(FROM + 'version.json?t=' + Math.floor(Date.now() / 60000)), n = JSON.parse(raw), v = n.version; if (!/^\d+(\.\d+)*$/.test(v) || cmp(v, base || bundled.version) <= 0 || v === pref.bad) return;
    if ((n.desk || 1) > (bundled.desk || 1)) { tell('app:' + v); return; } if (v === pref.version) return; const d = path.join(WEB, v + '.part'), L = Object.entries(n.files); let got = 0, told = 0, all = L.filter(([p, h]) => h !== bundled.files[p]).length; load(v, 0, all);
    const one = async ([p, h]) => { if (!safe(p) || !/^[0-9a-f]{64}$/.test(h)) throw new Error('path ' + p); const t = path.join(d, p); if (h === bundled.files[p]) return; if (fs.existsSync(t) && sha(fs.readFileSync(t)) === h) { all--; return; } const b = await get(FROM + p); if (sha(b) !== h) throw new Error('does not match: ' + p); put(t, b); got++; if (Date.now() - told > 120) { told = Date.now(); load(v, got, all); } };
    await Promise.all([0, 1, 2, 3].map(async () => { while (L.length) await one(L.shift()); })); put(path.join(d, 'version.json'), raw); const done = path.join(WEB, v); wipe(done); fs.renameSync(d, done); keep({ version: v, tries: 0 });
    for (const o of fs.readdirSync(WEB)) if (o !== v && o !== base) wipe(path.join(WEB, o)); tell(v);
  } catch (e) { load(null); console.log('no update:', e.message); } finally { busy = false; }
}
// the optional voice download: only files from our own repository, each with the size and fingerprint the game expects
const kit = { got: 0, all: 0, on: false, err: '', run: 0 }; async function pull(list) {
  if (kit.on || typeof list !== 'string') return; const run = ++kit.run; Object.assign(kit, { on: true, err: '', got: 0 }); try {
    const L = list.split('\n').map(l => l.split(' ')); if (L.length > 20 || L.some(q => q.length !== 3 || !/^[a-z0-9\-.]{1,40}$/.test(q[0]) || q[0].includes('..') || !/^\d{1,9}$/.test(q[1]) || !/^[0-9a-f]{64}$/.test(q[2]))) throw new Error('bad list'); kit.all = L.reduce((a, q) => a + +q[1], 0); if (kit.all > 2e8) throw new Error('bad list'); fs.rmSync(path.join(KIT, 'done'), { force: true }); let was = 0;
    for (const [f, n, h] of L) { const t = path.join(KIT, f), size = +n; if (!(fs.existsSync(t) && fs.statSync(t).size === size && sha(fs.readFileSync(t)) === h)) { const r = await net.fetch(FROM.replace(/game\/$/, 'voicekit/') + f, { bypassCustomProtocolHandlers: true, cache: 'no-store' }); if (!r.ok) throw new Error('the server said ' + r.status); const b = Buffer.alloc(size); let g = 0; for await (const c of r.body) { if (run !== kit.run) return; if (g + c.length > size) throw new Error('a file has the wrong size'); b.set(c, g); g += c.length; kit.got = was + g; } if (sha(b) !== h) throw new Error('a file arrived damaged'); put(t, b); } was += size; kit.got = was; }
    if (run === kit.run) put(path.join(KIT, 'done'), Buffer.from(list));
  } catch (e) { if (run === kit.run) kit.err = e.message; } finally { if (run === kit.run) kit.on = false; }
}
// what the game can ask for. Only the game's own page is listened to
const SAVE = path.join(DATA, 'save.json'), BAK = path.join(DATA, 'save.bak'), on = (k, f) => ipcMain.on(k, (e, a) => { let r = ''; try { if (new URL(e.senderFrame.url).host === HOST) r = f(a) ?? ''; } catch (x) { console.warn(k, x.message); } e.returnValue = r; });
on('load', () => { for (const f of [SAVE, BAK]) try { const t = fs.readFileSync(f, 'utf8'); JSON.parse(t); return t; } catch { } });
on('save', t => { if (typeof t !== 'string' || t.length > 8e6) return; JSON.parse(t); if (fs.existsSync(SAVE)) fs.copyFileSync(SAVE, BAK); put(SAVE, t); });
on('ready', () => { keep({ tries: 0 }); }); on('update', () => ready); on('releases', () => { shell.openExternal(SRC.releases); }); on('full', () => { full(); }); on('quit', () => { app.quit(); });
on('kit', l => { pull(l); }); on('kitState', () => [kit.got, kit.all, kit.on ? 'busy' : fs.existsSync(path.join(KIT, 'done')) ? 'yes' : 'no', kit.err].join(',')); on('kitDrop', () => { kit.run++; kit.on = false; kit.err = ''; wipe(KIT); });
on('restart', () => { ready = ''; pick(); setImmediate(() => win.loadURL(HOME + '?v=' + Date.now())); });
const full = () => { const f = !win.isFullScreen(); win.setFullScreen(f); keep({ window: !f }); };
if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  for (const [k, v] of [['autoplay-policy', 'no-user-gesture-required'], ['force_high_performance_gpu'], ['ignore-gpu-blocklist'], ['disable-renderer-backgrounding'], ['disable-background-timer-throttling']]) app.commandLine.appendSwitch(k, v);
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null); pick(); const S = session.defaultSession; S.protocol.handle('https', serve); S.protocol.handle('http', serve);
    const OKAY = new Set(['pointerLock', 'fullscreen', 'clipboard-sanitized-write', 'clipboard-read']); S.setPermissionRequestHandler((w, p, cb) => cb(OKAY.has(p))); S.setPermissionCheckHandler((w, p) => OKAY.has(p));
    win = new BrowserWindow({ width: 1280, height: 720, minWidth: 640, minHeight: 360, show: false, fullscreen: !pref.window && !TEST.SIXDEEP_WINDOW, backgroundColor: '#0a0d0f', title: 'Six Deep', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false, devTools: !app.isPackaged } });
    const W = win.webContents; W.setWindowOpenHandler(() => ({ action: 'deny' })); W.on('will-navigate', (e, u) => { if (new URL(u).host !== HOST) e.preventDefault(); }); W.on('page-title-updated', e => e.preventDefault());
    W.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || i.alt && i.key === 'Enter')) { full(); e.preventDefault(); } }); W.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit') { pick(); win.loadURL(HOME); } });
    win.once('ready-to-show', () => { win.show(); win.focus(); }); win.on('closed', () => { win = null; }); win.loadURL(HOME); setTimeout(update, 2500); setInterval(update, 18e5);
  });
  app.on('window-all-closed', () => app.quit());
}
