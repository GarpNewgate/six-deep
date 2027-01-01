// Lines about villains only when he is your problem. node test/feud.cjs (game on 8123)
const { chromium } = require('playwright'); let bad = 0; const ok = (t, v, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', t, x); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), g = await b.newPage({ viewport: { width: 480, height: 270 } }), errs = []; g.on('pageerror', e => errs.push(e.message));
  await g.goto('http://localhost:8123/index.html'); await g.waitForFunction('window.ready', null, { timeout: 60000 });
  await g.evaluate("app.enter?.(); app.fast = true; app.save.blade.got = app.save.blade.on = true; Object.assign(app.save.custom, { mode: 'tdm', map: 'drycounty', night: false }); app.custom()"); await g.waitForFunction("app.state === 'match' && app.game.h.hero", null, { timeout: 60000 });
  const r = await g.evaluate(async () => {
    const G = app.game, m = G.m, h = G.h, N = [], A = []; m.preT = 0; const note = G.hud.note.bind(G.hud), an = G.comms.announce.bind(G.comms); G.hud.note = (t, ...a) => { N.push(t); note(t, ...a); }; G.comms.announce = (k, ...a) => { A.push(k); return an(k, ...a); };
    const V = m.soldiers.find(s => s.kind && s.team !== h.team), W = n => new Promise(r => setTimeout(r, n)), take = () => N.splice(0).filter(t => t.includes(V.name) || t.includes('steering')); const far = () => { V.x = h.x + 60; }; h.god = 1;
    const o = { name: V.name, hp: h.maxHp, mode: m.mode.id }; far(); m.ev('boss', V, 'here'); m.ev('boss', V, 'down'); m.ev('boss', V, 'up'); m.ev('boss', V, 'dead'); await W(900); o.far = take(); o.farSaid = A.filter(k => k === V.kind).length;
    m.ev('hit', V, h, {}); await W(900); o.hit = take(); o.said = A.filter(k => k === V.kind).length; m.ev('hit', V, h, {}); m.ev('boss', V, 'dead'); await W(900); o.fight = take(); m.ev('boss', h, 'hex'); await W(700); o.hex = take(); return o;
  });
  ok('a hero has more health', r.hp > 150, r.hp); ok('nothing about him while he is somebody else\'s problem', !r.far.length && !r.farSaid, r.far.join(' | ')); ok('the first blow: he is after you', r.hit.length === 1 && /after you/.test(r.hit[0]) && r.said === 1, r.hit.join(' | ')); ok('once, then only what matters', r.fight.length === 1 && /gone/.test(r.fight[0]), r.fight.join(' | ')); ok('the one about your eyes stays', /steering/.test(r.hex.join()), r.hex.join()); ok('no errors', !errs.length, errs[0]);
  await b.close(); console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
})();
