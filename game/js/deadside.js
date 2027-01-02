// What the Zombies mode looks and sounds like to the one playing it: sounds, captions, the screen display. The rules are in sim/zombies.js.
import { audio } from './audio.js'; import { WEAPONS } from './sim/data.js'; import { PERK, UPS, FOLK } from './sim/deaddata.js'; import { hints } from './sim/deadstory.js'; import { clamp, dist2 } from './sim/util.js';
const ME = '#7cc0ff', FOE = '#ff6f52', GOLD = '#ffd98a', INK = '#f2efe6', DIM = 'rgba(242,239,230,.62)', OK = '#9fe08a', RED = '#d8432c', txt = '"Barlow Condensed",sans-serif', pts = n => Math.round(n).toLocaleString('en-US');
const rnd = (l, h) => l + Math.random() * (h - l), pick = L => L[Math.random() * L.length | 0];
// it borrows voices, and it does not know what they mean
export const CRY = [['child', 'I want to go home!'], ['clerk', "Please! Please, I can't get the door!"], ['cook', 'Can anybody hear me?'], ['guard', "Help! Somebody! I'm over here!"], ['low_man', "Hello? Is anyone there? I'm hurt!"], ['older_man', "Help me! Please, it's dark!"], ['pilot', "Help! I'm down here! Please!"], ['woman', "Help! Somebody! I'm over here!"]];
export const DEADEVENTS = new Set(['round9', 'door', 'plank', 'gate', 'keys', 'golg', 'up9', 'perk9', 'bought9', 'locker', 'forge', 'nope', 'power', 'step9', 'talk9', 'ride']);
const near = (S, o) => Math.hypot(o.x - S.cam.position.x, o.y - S.cam.position.y, o.z - S.cam.position.z);

// ---- what you can use right here ----
export function deadCtx(S) { const h = S.h, o = h.can; if (!o || h.down || h.cq) return null; const pay = o.pay ? `  ${pts(o.pay)}` : ''; return { hold: true, t: o.t + pay, p: o.no ? 0 : clamp((h.useP || 0) / Math.max(.05, o.hold), 0, 1), no: !!o.no, why: o.no && o.no !== 'x' ? o.no : '', bare: o.no === 'x' }; }

// ---- what is heard and what flies about. Runs once, on the first player's side ----
export function deadFx(S, e) {
  const { a, b, c } = e, fx = S.fx, A = (k, o, v, r, q) => audio.at(k, o.x, o.y + 1.1, o.z, v, r, q), shake = (o, r, v) => { const d = near(S, o); if (d < r) S.shake = Math.min(1, S.shake + v * (1 - d / r)); };
  switch (e.type) {
    case 'round9': audio.play(b === 'clear' ? 'cap' : 'horn', b === 'clear' ? .5 : .42, { rate: b === 'clear' ? .8 : b === 'hounds' ? .5 : .62 }); if (b === 'hounds') audio.play('roar', .4, { rate: .8 }); break;
    case 'door': if (c === 'lock') { A('i_metal', a, 1, 45, { rate: .55 }); A('klock', a, 1, 40, { delay: .25 }); } else if (c === 'burst') { A('crash', a, 1, 45); fx.dust(a.x, a.y, a.z); shake(a, 8, .5); } else if (a.kind === 'planks') { A('crash', a, .9, 40, { rate: 1.1 }); A('i_wood', a, .8, 30, { delay: .15 }); } else if (a.kind === 'slide') A('thiss', a, .8, 30); else { A('klock', a, .9, 30); A('i_metal', a, .7, 34, { rate: .6, delay: .3 }); } break;
    case 'plank': A(b > 0 ? 'thump' : 'i_wood', a, b > 0 ? .8 : 1, b > 0 ? 22 : 34, { rate: b > 0 ? 1.25 + Math.random() * .2 : .75 + Math.random() * .2 }); if (b < 0) fx.impact({ x: a.x, y: a.y + 1.2, z: a.z, nx: a.fx, ny: 0, nz: a.fz, mat: 'planks' }); break;
    case 'gate': if (a.kind === 'hole' && near(S, a) < 40) { A('i_dirt', a, .9, 26, { rate: .6 }); for (let i = 0; i < 12; i++) fx.part(a.x + rnd(-.5, .5), a.y + .1, a.z + rnd(-.5, .5), rnd(-1.4, 1.4), rnd(.6, 2.6), rnd(-1.4, 1.4), rnd(.5, 1), .09, .06, fx.lit(a.x, a.y + .4, a.z, [.34, .27, .2]), .9, 8, 1); } break;
    case 'power': audio.play('emp', .5, { rate: 1.5 }); audio.play('streak', .5); S.white = Math.max(S.white || 0, .16); break;
    case 'keys': if (b === 'step') { a.foot9 = (a.foot9 || 0) % 6 + 1; const d = near(S, a); if (d < 55) audio.at('kstep' + a.foot9, a.x, a.y + .4, a.z, 1.1, 55); shake(a, 7, .12); } else if (b === 'here') audio.play('krattle', .8); else if (b === 'down') { A('kfall', a, 1, 45); A('krattle', a, .8, 40, { delay: .1 }); fx.dust(a.x, a.y, a.z); } else if (b === 'up') A('krattle', a, 1, 45); else if (b === 'pull') { A('grab', c || a, 1, 24); A('revive', c || a, .8, 30); } else if (b === 'friend') audio.play('revive', .7); break;
    case 'golg': if (b === 'cry') { const L = CRY[(a.voice9 = ((a.voice9 ?? (Math.random() * 8 | 0)) + 1 + (Math.random() * 3 | 0)) % CRY.length)]; a.said9 = L[1]; audio.at('cry_' + L[0], a.x, a.y + 1.4, a.z, 1.1, 40, { rate: a.n > 1 ? rnd(.72, .84) : rnd(.94, 1.03) }); } else if (b === 'leap') A('gsnarl', a, 1.1, 45); else if (b === 'change' || b === 'open') { A('gshriek', a, 1.3, 80, { rate: b === 'open' ? .8 : 1 }); shake(a, 24, .7); if (b === 'open') fx.ring?.(a.x, a.y, a.z, 6, fx.lit(a.x, a.y + .5, a.z, [.5, .42, .4]), 22); } else if (b === 'dead') { A('gshriek', a, 1.2, 90, { rate: .55 }); A('kfall', a, 1, 60, { delay: .9, rate: .8 }); fx.dv?.die(a); } else if (b === 'here') { audio.at('cry_woman', a.x, a.y + 1.4, a.z, 1.3, 90); shake(a, 40, .3); } break;
    case 'up9': if (b) { audio.play('medal', .7); audio.play('streak', .5); if (a.k === 'sweep') { S.white = Math.max(S.white || 0, .5); audio.play('boom', .6, { rate: .7 }); } fx.ring?.(a.x, a.y + .3, a.z, 2, [2, 1.8, 1.2], 14); } else A('streak', a, .6, 30, { rate: 1.3 }); break;
    case 'perk9': A('shell', a, .9, 16); A('hiss', a, .5, 16, { delay: .1, rate: 1.6 }); A('cloth', a, .7, 12, { delay: .5 }); break;
    case 'bought9': A('magin', a, .8, 18); break; case 'forge': A('slam', a, .9, 34); A('zap', a, .6, 30, { delay: .2, rate: .7 }); A('i_metal', a, .8, 30, { delay: .5, rate: .8 }); fx.spark(S.m.map.spots.forge.x, a.y + 1.2, S.m.map.spots.forge.z + .8, 30, [14, 8, 3]); break;
    case 'locker': if (c === 'spin') { A('klock', a, .9, 26); for (let i = 0; i < 9; i++) audio.at('tick', a.x, a.y + 1, a.z, .6, 22, { delay: .25 + i * i * .036, rate: 1 + i * .05 }); } else if (c === 'out') A('cap', a, .6, 24, { rate: 1.2 }); else if (c === 'took') A('swap', a, .8, 20); else if (c === 'gone') { A('i_metal', a, 1, 40, { rate: .5 }); fx.dust(a.x, a.y, a.z); } else if (c === 'here') A('i_metal', a, .7, 40, { rate: .5 }); break;
    case 'ride': if (b !== null && b !== undefined) break; if (c === 'go') { audio.play('thiss', .7); audio.play('tramroll', .7, { rate: .8 }); } if (c === 'over') { S.white = 1.1; audio.play('tramroll', .7, { rate: .9 }); } if (c === 'here') { audio.play('tbell', .5); audio.play('thiss', .7); } break;
    case 'talk9': { const l = audio.line('night', b), p = a === 'keys' ? S.m.dead.keys : S.m.map.spots[FOLK[a]?.at]; if (!l) { audio.play('beep', .12, { rate: .55 }); break; } if (a === 'radio' || !p || near(S, p) > 26) audio.speak(l, a === 'radio' ? .75 : .5, {}); else audio.yell(l, p.x, p.y + 1.6, p.z, 46, 1); break; } case 'step9': audio.play('cap', .55); break;
  }
}
// ---- what is written on somebody's own part of the screen ----
export function deadLog(S, e) {
  const { a, b, c } = e, H = S.hud, h = S.h, m = S.m, Z = m.dead; switch (e.type) {
    case 'round9': if (b !== 'clear') { H.round9 = { t: 0 }; if (b === 'hounds') H.big('ROUND ' + a, 'Dogs', RED, 3); else H.big('ROUND ' + a, '', RED, 2.6); } else H.note(`Round ${a} survived`, OK); break;
    case 'door': if (c === 'open' && b && b !== h && a.pay) H.feedText(b, 'opened the way'); if (c === 'lock' && near(S, a) < 14) H.note('The door is locked', '#ff8a6a'); break;
    case 'keys': if (b === 'here') H.note('You can hear keys', '#ff8a6a'); if (b === 'down' && !a.friend) H.note(Z.done.cure ? 'He is on his knees' : 'He is down', GOLD); if (b === 'pull') { if (c === h) H.note('Mister Keys pulled you up', OK); else if (c) H.feedText(c, 'was pulled up by Mister Keys'); } if (b === 'friend') H.big('MISTER KEYS', 'He is on your side now', OK, 3); break;
    case 'golg': if (b === 'here') H.big('GOLGOTCHA', 'It is not a person', RED, 3.4); if (b === 'dead') H.big('GOLGOTCHA IS DEAD', 'Get everybody to the carriage', OK, 3.4); if (b === 'cry' && near(S, a) < 40 && a.said9) H.cry9 = { text: a.said9, t: 0 }; break;
    case 'up9': if (b) H.big(UPS[a.k].name.toUpperCase(), b === h ? '' : b.name, UPS[a.k].c, 1.9); break;
    case 'perk9': if (a === h) H.big(PERK[b].name.toUpperCase(), PERK[b].line, PERK[b].c, 2.4); break;
    case 'bought9': if (a !== h) H.feedText(a, 'bought the ' + WEAPONS[b].name); break; case 'forge': if (a === h) H.big('REBUILT', WEAPONS[b].name + ' X', GOLD, 2.4); else H.feedText(a, 'rebuilt the ' + WEAPONS[b].name); break;
    case 'locker': if (c === 'gone') H.note('The locker is empty. The next one is somewhere else', GOLD); break;
    case 'nope': if (a === h) { audio.play('uino', .6); if (b) H.note(b, '#ff8a6a'); } break;
    case 'power': H.note('The power is on', OK); break; case 'talk9': H.talk9 = { who: FOLK[a]?.name || '', text: b, t: 0, dur: c }; break;
    case 'ride': if (c === 'go') H.note('Hold on', GOLD); break;
  }
}

// ---- the screen ----
export function deadHud(H, S, m, h, dt) {
  const c = H.c, W = H.W, HH = H.H, X = W / 2, Z = m.dead, up9 = s => s.alive && !s.down; if (!h) return;
  // the round, and how the big ones are doing
  const R = H.round9 ||= { t: 9 }; R.t += dt; const n = Z.round, z = R.t < 3 ? .55 + .45 * Math.abs(Math.cos(R.t * 5)) : 1; H.box(X - 74, 20, 148, 62); c.globalAlpha = z; H.t(n ? String(n) : '', X, 62, 46, n ? RED : DIM, 'center', 800); c.globalAlpha = 1; H.t(!n ? 'Get ready' : Z.rest ? 'Next round soon' : Z.hounds ? 'Dogs' : 'Round', X, n ? 78 : 58, n ? 16 : 24, DIM, 'center', 600, txt);
  const B = m.dogs.find(d => d.bk?.startsWith('golg') && d.hp > 0) || m.dogs.find(d => d.bk === 'keys' && !d.friend && d.hp > 0 && near(S, d) < 26); if (B) { const w = 480, x = X - w / 2, y = 122, k = B.bk === 'keys', kn = B.st === 'kneel'; H.t(k ? kn ? 'MISTER KEYS IS DOWN' : 'MISTER KEYS' : 'GOLGOTCHA', X, y - 10, 25, kn ? GOLD : INK, 'center', 800); c.fillStyle = 'rgba(9,12,14,.7)'; c.fillRect(x - 3, y - 3, w + 6, 15); c.fillStyle = kn ? GOLD : FOE; c.fillRect(x, y, w * clamp(B.hp / B.maxHp, 0, 1), 9); }
  // points
  if (h.cash !== H.cashV) { const d = h.cash - H.cashV; if (H.cashT <= 0 || Math.sign(d) !== Math.sign(H.cashD)) H.cashD = 0; H.cashD += d; H.cashV = h.cash; H.cashT = 1.8; } H.cashT -= dt; let y = 316; const w = H.t(pts(h.cash), 36, y, 38, GOLD, 'left', 800); if (H.cashT > 0 && H.cashD) { c.globalAlpha = clamp(H.cashT * 2, 0, 1); H.t((H.cashD > 0 ? '+' : '−') + pts(Math.abs(H.cashD)), 48 + w, y, 25, H.cashD > 0 ? OK : FOE, 'left', 700); c.globalAlpha = 1; }
  if (h.got?.size) { y += 14; let x = 36; for (const k of h.got) { const P = PERK[k]; c.fillStyle = 'rgba(9,12,14,.7)'; c.beginPath(); c.roundRect(x, y, 34, 34, 7); c.fill(); c.strokeStyle = P.c; c.lineWidth = 2.5; c.stroke(); H.t(P.name.split(' ').map(q => q[0]).join('').slice(0, 2), x + 17, y + 25, 21, P.c, 'center', 800); x += 41; } y += 34; }
  for (const s of m.soldiers) if (s.seat && !s.off && s !== h) { H.t(s.name, 36, y += 27, 20, s.down ? FOE : s.alive ? INK : DIM, 'left', 600, txt); H.t(!s.alive ? 'dead' : s.down ? 'down' : pts(s.cash), 226, y, 19, s.down ? FOE : DIM, 'right', 600); }
  // what is left to do. It says where, never how
  if (n && !m.over) { const L = hints(m); y += 14; L.forEach((q, i) => { c.font = `600 19px ${txt}`; const rows = ['']; for (const v of q.goal.split(' ')) { const t = rows[rows.length - 1] + (rows[rows.length - 1] ? ' ' : '') + v; if (c.measureText(t).width > 250) rows.push(v); else rows[rows.length - 1] = t; } y += 8; c.fillStyle = q.side ? DIM : GOLD; c.fillRect(36, y + 4, 3, rows.length * 22 - 2); for (const r of rows) H.t(r, 46, y += 22, 19, q.side ? DIM : INK, 'left', 600, txt); }); if (Z.brew > 0) H.t(`Mixer: ${Math.ceil(Z.brew)}`, 46, y += 32, 22, OK, 'left', 700); }
  // half a minute of something good
  { const L = [['one', Z.one], ['pay', Z.pay]].filter(q => q[1] > m.time); L.forEach(([k, t], i) => { const s = t - m.time, x = X + (i - (L.length - 1) / 2) * 190; if (s < 6 && s * 3 % 1 < .35) return; H.box(x - 88, HH - 62, 176, 40); H.t(`${UPS[k].name}  ${Math.ceil(s)}`, x, HH - 34, 25, UPS[k].c, 'center', 700); }); }
  // Mister Keys, once he is a friend: where he is, how long until he can pull somebody up again
  const K = Z.keys; if (K?.friend) { const p = H.proj(K.x, K.y + 2.6, K.z), far = near(S, K), wait = K.pull - m.time; if (!p.b && far > 2) H.t(`Mister Keys${Z.done.walk ? K.down ? ', down' : wait > 0 ? `, ${Math.ceil(wait)}` : '' : ''}`, p.x, p.y, 21, K.down ? FOE : wait > 0 ? DIM : OK, 'center', 700); }
  // who is saying what
  const T = H.talk9, say = (who, text, y, col, al) => { c.globalAlpha = al; c.font = `600 27px ${txt}`; const rows = ['']; for (const v of text.split(' ')) { const t = rows[rows.length - 1] + (rows[rows.length - 1] ? ' ' : '') + v; if (c.measureText(t).width > Math.min(820, W - 80)) rows.push(v); else rows[rows.length - 1] = t; } const bw = Math.max(...rows.map(r => c.measureText(r).width), 60) + 40, bh = rows.length * 31 + (who ? 38 : 18); H.box(X - bw / 2, y - bh, bw, bh, 'rgba(9,12,14,.66)'); let q = y - bh + (who ? 27 : 0); if (who) H.t(who, X, q, 21, col, 'center', 700); for (const r of rows) H.t(r, X, q += 30, 27, INK, 'center', 600, txt); c.globalAlpha = 1; };
  if (T) { T.t += dt; if (T.t > T.dur) H.talk9 = null; else say(T.who, T.text, HH * (h.hero ? .82 : .9), GOLD, clamp(Math.min(T.t * 6, (T.dur - T.t) * 4), 0, 1)); } const C = H.cry9; if (C) { C.t += dt; if (C.t > 2.2) H.cry9 = null; else if (!T) say('', `“${C.text}”`, HH * (h.hero ? .82 : .9), RED, clamp((2.2 - C.t) * 3, 0, 1)); }
  H.downUI(m, h);
}
// how everybody is doing, while you hold the scoreboard button
export function deadCrew(H, S, m, h) {
  const L = m.soldiers.filter(s => s.seat && !s.off), w = Math.min(980, H.W - 120), x = (H.W - w) / 2, y0 = H.H * .24, c = H.c, Z = m.dead; H.box(x, y0, w, 92 + L.length * 56, 'rgba(9,12,14,.86)', 8); c.fillStyle = RED; c.fillRect(x, y0, w, 5); H.t(m.won ? 'You got out' : `Round ${Z.round}`, x + 22, y0 + 46, 32, m.won ? OK : RED, 'left', 700); const C = [['POINTS', 24], ['SCORE', 160], ['REVIVES', 290], ['DOWNS', 390], ['HEADS', 480], ['KILLS', 570]]; for (const [n, o] of C) H.t(n, x + w - o, y0 + 74, 17, DIM, 'right', 500, txt);
  L.sort((a, b) => b.st.score - a.st.score).forEach((s, i) => { const y = y0 + 114 + i * 56; if (s === h) H.box(x + 8, y - 32, w - 16, 48, 'rgba(255,217,138,.14)'); c.globalAlpha = s.alive ? 1 : .45; H.rank(s.def.rank, x + 16, y - 29, 38); if (s.def.rank) H.t(String(s.def.rank.l), x + 80, y - 1, 20, DIM, 'right', 600); H.t(s.name, x + 94, y, 28, s === h ? GOLD : INK, 'left', 600, txt); H.t(s.lo.arms.map(a => WEAPONS[a.id].name + (a.up ? ' X' : '')).join(', '), x + 220, y, 19, DIM, 'left', 500, txt); [[pts(s.cash), 24], [s.st.score, 160], [s.st.tags, 290], [s.st.deaths, 390], [s.st.heads, 480], [s.st.kills, 570]].forEach(([v, o], k) => H.t(String(v), x + w - o, y, 26, k ? INK : GOLD, 'right', 700)); c.globalAlpha = 1; });
}
