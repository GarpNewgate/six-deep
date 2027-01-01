// The two who walk Possum City, as you hear and read them: keys in the corridors, doors, and voices under the street. What they do is in sim/stalkers.js.
import { audio, filter } from './audio.js'; import { CRY } from './deadside.js'; import { clamp } from './sim/util.js';
const FOE = '#ff6f52', GOLD = '#ffd98a', OK = '#9fe08a', RED = '#d8432c', INK = '#f2efe6', txt = '"Barlow Condensed",sans-serif', rnd = (l, h) => l + Math.random() * (h - l);
const near = (S, o) => Math.hypot(o.x - S.cam.position.x, o.y - S.cam.position.y, o.z - S.cam.position.z);
export const WARNEWS = new Set(['keys', 'golg', 'door']);
// what it says this time, worked out once for everybody on this screen. Somebody it has killed says it in their own voice
function words(e) {
  if (e.said9) return e.said9; const c = e.c; if (c?.st) { const l = audio.line(c.def.look.head, 'hurt'); if (l) return e.said9 = { l, text: filter(l.text), who: c.name }; } const L = CRY[typeof c === 'number' ? Math.abs(c | 0) % CRY.length : 0]; return e.said9 = { k: 'cry_' + L[0], text: L[1] };
}
export function warFx(S, e) {
  const { a, b, c } = e, fx = S.fx, A = (k, v, r, q) => audio.at(k, a.x, a.y + 1.1, a.z, v, r, q), d = near(S, a), shake = (r, v) => { if (d < r) S.shake = Math.min(1, S.shake + v * (1 - d / r)); }; if (d > 90) return;
  if (e.type === 'door') { if (c === 'lock') { A('i_metal', 1, 45, { rate: .55 }); A('klock', 1, 40, { delay: .25 }); } else if (c === 'burst') { A('crash', 1, 48); fx.dust(a.x, a.y, a.z); shake(8, .5); } else if (c === 'bang') { A('thump', 1, 34, { rate: rnd(.7, .9) }); A('i_wood', .7, 30, { rate: .7 }); } else if (c === 'mend') A('i_wood', .6, 22, { rate: .8 }); else A('klock', .8, 28); return; }
  if (e.type === 'keys') { if (b === 'step') { S.foot9 = (S.foot9 || 0) % 6 + 1; audio.at('kstep' + S.foot9, a.x, a.y + .4, a.z, 1.1, 55); shake(7, .12); } else if (b === 'here') A('krattle', 1, 55); else if (b === 'down') { A('kfall', 1, 48); A('krattle', .8, 40, { delay: .1 }); fx.dust(a.x, a.y, a.z); } else if (b === 'up') A('krattle', 1, 48); return; }
  if (b === 'cry') { if (d > 44) return; const w = words(e), deep = a.n > 1 || a.kind === 'golg2'; if (w.l) audio.yell(w.l, a.x, a.y + 1.4, a.z, 44, deep ? .74 : .9); else audio.at(w.k, a.x, a.y + 1.4, a.z, 1.15, 44, { rate: deep ? rnd(.72, .84) : rnd(.94, 1.03) }); }
  else if (b === 'leap') A('gsnarl', 1.1, 45); else if (b === 'change' || b === 'open') { A('gshriek', 1.3, 80, { rate: b === 'open' ? .8 : 1 }); shake(24, .7); if (b === 'open') fx.ring?.(a.x, a.y, a.z, 6, fx.lit(a.x, a.y + .5, a.z, [.5, .42, .4]), 22); } else if (b === 'dead') { A('gshriek', 1.2, 90, { rate: .55 }); A('kfall', 1, 60, { delay: .9, rate: .8 }); fx.dv?.die({ x: a.x, y: a.y, z: a.z, yaw: a.yaw || 0 }); }
}
// what stands on the screen
export function warLog(S, e) {
  const { a, b, c } = e, H = S.hud, h = S.h, d = near(S, a); if (e.type === 'door') { if (c === 'lock' && d < 13) H.note('He locked it. Run into the door!', '#ff8a6a'); return; }
  if (e.type === 'keys') { if (b === 'here' && d < 30 && S.m.time - (S.keyT ?? -99) > 60) { S.keyT = S.m.time; H.note('You can hear keys', '#ff8a6a'); } if (b === 'down' && (c === h || d < 26)) H.note('Mister Keys is down, for a minute', GOLD); if (b === 'up' && d < 26) H.note('Mister Keys is getting up', '#ff8a6a'); return; }
  if (b === 'cry' && d < 19) { const w = words(e); H.cry9 = { text: w.text, who: w.who, t: 0 }; } if (b === 'open' && d < 30) H.big('IT OPENS UP', 'Shoot the inside', RED, 2.6); if (b === 'dead') { const mine = c === S.my; if (c >= 0) H.big('GOLGOTCHA IS DEAD', `${mine ? h?.sq === e.d?.sq ? 'Your squad' : 'Your army' : 'The enemy'} gets ${e.d?.n || 0} points`, mine ? OK : GOLD, 3); }
}
export function warHud(H, S, m, h, dt) {
  const C = H.cry9, c = H.c, X = H.W / 2; if (C) { C.t += dt; if (C.t > 2.4) H.cry9 = null; else { const t = `${C.who ? C.who + ': ' : ''}\u201c${C.text}\u201d`, y = H.H * .8; c.globalAlpha = clamp((2.4 - C.t) * 3, 0, 1); c.font = `600 27px ${txt}`; const w = c.measureText(t).width + 40; H.box(X - w / 2, y - 31, w, 44, 'rgba(9,12,14,.66)'); H.t(t, X, y, 27, INK, 'center', 600, txt); c.globalAlpha = 1; } }
  // one of them, while somebody is shooting at it close by
  if (!h) return; let B = null, n = 24; for (const d of m.dogs) if (d.war && d.hp > 0) { if (d.hp < (d.hp9 ?? d.hp) - .5) d.lit9 = m.time; d.hp9 = d.hp; const q = Math.hypot(d.x - h.x, d.z - h.z); if (q < n && Math.abs(d.y - h.y) < 4 && (m.time - (d.lit9 ?? -99) < 5 || d.st === 'kneel')) { n = q; B = d; } } if (!B) return;
  const w = 420, x = X - w / 2, y = 158, k = B.bk === 'keys', kn = B.st === 'kneel' || B.st === 'rise'; H.t(k ? kn ? 'MISTER KEYS IS DOWN' : 'MISTER KEYS' : 'GOLGOTCHA', X, y - 10, 24, kn ? GOLD : INK, 'center', 800); c.fillStyle = 'rgba(9,12,14,.7)'; c.fillRect(x - 3, y - 3, w + 6, 14); c.fillStyle = kn ? GOLD : FOE; c.fillRect(x, y, w * clamp(k && B.st === 'kneel' ? B.sT / 60 : B.hp / B.maxHp, 0, 1), 8);
}
