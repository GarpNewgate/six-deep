// Keeps the website up to date by itself, from the same public files and by the same rules as the Android app.
// Changed files come from GitHub, each one is checked against its fingerprint, and a new version is only used once all of it is here.
// The copy on the web host always stays as the safety net: if a new version does not start, the game goes back to it.
const Q = new URL(location.href).searchParams.get('from'), DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), SRC = DEV && Q ? Q : 'https://raw.githubusercontent.com/GarpNewgate/six-deep/main/game/';
const BOX = 'six-deep-site', ROOT = new URL(registration.scope).pathname, TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2', mp3: 'audio/mpeg' };
const at = k => new URL('__site/' + k, registration.scope).href, newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const sane = m => m && /^\d+\.\d+\.\d+$/.test(m.version) && m.files && m.files['index.html'] && m.files['js/main.js'] && Object.entries(m.files).every(([p, h]) => /^[\w\-./]+$/.test(p) && !p.includes('..') && p[0] !== '/' && /^[0-9a-f]{64}$/.test(h));
const sha = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(v => v.toString(16).padStart(2, '0')).join('');
// S: { on: the version in use or null for the host's own copy, next: a finished newer one, tries, bad: versions that would not start }
let S = null, busy = null; const load = async () => S ||= await (await caches.open(BOX)).match(at('state')).then(r => r ? r.json() : null).catch(() => null) || { on: null, next: null, tries: 0, bad: [] }; const keep = async () => (await caches.open(BOX)).put(at('state'), new Response(JSON.stringify(S)));
addEventListener('install', () => skipWaiting()); addEventListener('activate', e => e.waitUntil(clients.claim()));

addEventListener('fetch', e => { const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(ROOT)) return; const p = u.pathname.slice(ROOT.length) || 'index.html'; if (p === 'sw.js') return; e.respondWith(serve(q, p)); });
async function serve(q, p) {
  try { await load(); if (q.mode === 'navigate' && p === 'index.html') { if (S.next) { S.on = S.next; S.next = null; S.tries = 0; } if (S.on && ++S.tries > 3) { S.bad.push(S.on.version); S.on = null; S.tries = 0; } await keep(); } const h = S.on?.files[p]; if (h) { const r = await (await caches.open(BOX)).match(at(h)); if (r) return new Response(r.body, { headers: { 'content-type': TYPE[p.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' } }); } } catch { } return fetch(q);
}
addEventListener('message', e => { const from = e.source, m = e.data; if (m === 'started') e.waitUntil(load().then(() => { S.tries = 0; return keep(); })); if (m === 'check') e.waitUntil((busy ||= update().finally(() => { busy = null; })).then(v => { if (v) from.postMessage({ update: v }); }).catch(() => { })); });
const get = async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw Error(r.status + ' ' + u); return r.arrayBuffer(); }, list = async u => { const m = JSON.parse(new TextDecoder().decode(await get(u))); if (!sane(m)) throw Error('bad list'); return { version: m.version, files: m.files }; };
// how far along it is, for every open page
const say = async load => { for (const c of await clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage({ load }); };
async function update() {
  await load(); if (S.next) return S.next.version; const box = await caches.open(BOX), host = await list(new URL('version.json', registration.scope)).catch(() => null);
  if (host && S.on && !newer(S.on.version, host.version)) { S.on = null; await keep(); } // the host has caught up. Its own copy is used from the next start
  const now = S.on?.version || host?.version; if (!now) return null; const m = await list(SRC + 'version.json'); if (!newer(m.version, now) || S.bad.includes(m.version)) { await tidy(box); return null; }
  const todo = Object.entries(m.files), had = new Set((await box.keys()).map(r => r.url)), all = new Set(todo.map(q => q[1]).filter(h => !had.has(at(h)))), left = new Set(all); let i = 0, told = 0; const tell = () => { const t = Date.now(); if (t - told < 120 && left.size) return; told = t; say([m.version, all.size - left.size, all.size]); }; tell(); const work = async () => { while (i < todo.length) { const [p, h] = todo[i++]; if (await box.match(at(h))) continue; let b = null; if (host?.files[p] === h) b = await get(new URL(p, registration.scope)).catch(() => null); if (!b || await sha(b) !== h) b = await get(SRC + p); if (await sha(b) !== h) throw Error('wrong fingerprint ' + p); await box.put(at(h), new Response(b)); left.delete(h); tell(); } };
  try { await Promise.all([work(), work(), work(), work()]); } catch (e) { i = 1e9; told = 1e15; say(null); throw e; } S.next = m; await keep(); return m.version;
}
async function tidy(box) { const use = new Set([...Object.values(S.on?.files || {}), ...Object.values(S.next?.files || {})].map(at)); use.add(at('state')); for (const r of await box.keys()) if (!use.has(r.url)) await box.delete(r); }
