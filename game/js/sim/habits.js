// What a kill looked like to the one who got killed. Sitting in one little spot for a couple of seconds and then shooting somebody is camping, whoever does it. A sniper shot the moment the scope comes up is a quickscope.
const gunny = k => k === 'gun';
export const HABIT = { r: 3, t: 2.5, scope: .35 };
export function track(s, now) { const d = (s.x - s.hx9) ** 2 + (s.z - s.hz9) ** 2; if (!(d < HABIT.r * HABIT.r) || Math.abs(s.y - s.hy9) > 2) { s.hx9 = s.x; s.hz9 = s.z; s.hy9 = s.y; s.hT9 = now; } if (s.ads > .05) { if (!s.adsUp9) { s.adsUp9 = true; s.adsT9 = now; } if (s.ads > .9 && !s.full9) { s.full9 = true; s.fullT9 = now; } } else s.adsUp9 = s.full9 = false; }
export function habit(m, a, kind, o) {
  if (!a || kind !== 'gun' && kind !== 'knife' && kind !== 'blade') return null; const now = m.time, g = o.g || a.g, H = a.how9 ||= { camp: 0, scope: 0, snipe: 0, shotgun: 0, close: 0, n: 0 }; H.n++; if ((o.dist ?? 9) < 9 || !gunny(kind)) H.close++; let r = null; const gun = kind === 'gun', snipe = gun && g?.cls === 'Sniper', shot = gun && g?.cls === 'Shotgun';
  if (snipe) { H.snipe++; if (a.full9 ? now - a.fullT9 < HABIT.scope : a.ads > .5) { H.scope++; r = 'scope'; } } if (shot) { H.shotgun++; r ||= 'shotgun'; }
  if (now - (a.hT9 ?? now) > HABIT.t && now > m.preT + 4 && !a.down) { H.camp++; r = r === 'scope' ? r : 'camp'; } return r;
}
// what people would say about somebody after a match: one thing, or nothing
export function known(s, R) { const H = s.how9 || { n: 0 }, n = H.n, st = s.st; if (n >= 5) { if (H.scope / n > .3) return 'scope'; if (H.camp / n > .45) return 'camp'; if (H.snipe / n > .5) return 'snipe'; if (H.shotgun / n > .5) return 'shotgun'; } if (R?.top && st.kills >= st.deaths * 1.5) return 'carry'; if (R?.low && st.kills < st.deaths * .6) return 'weak'; if (n >= 6 && H.camp / n < .15 && H.close / n > .3) return 'rush'; return null; }
