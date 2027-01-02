// Ground War only, and nobody is told: while heroes and villains are at each other's throats, everybody else leaves them to it and fights people of their own kind, and the same the other way round.
// It ends for whoever lays hands on an ordinary soldier, and for the winner as soon as none of the others is left near him.
import { dist2 } from './util.js';
const LAST = 7, BROKE = 9, NEAR = 40; const big9 = s => !!(s.hero || s.kind);
export const clashing = (m, s) => m.big && big9(s) && m.time - (s.clT ?? -99) < LAST && !(s.clX > m.time);
// a was the one who hit v
export function struck(m, v, a) {
  if (!m.big || !a || a === v || !v.def || !a.def || v.team === a.team) return; const A = big9(a), B = big9(v);
  if (A && B) { a.clT = v.clT = m.time; } else if (A) { a.clX = m.time + BROKE; a.clT = -99; }
}
// somebody fell. Is anybody left for the others?
export function settled(m, v) {
  if (!m.big || !big9(v)) return; v.clT = -99; v.clX = 0; const L = m.soldiers.filter(s => s.alive && s !== v && big9(s)); for (const s of L) if (s.team !== v.team && !L.some(o => o.team !== s.team && dist2(o.x, o.z, s.x, s.z) < NEAR)) s.clT = -99;
}
// does s, a bot, leave e alone? A person is never left out of it
export const leaves = (m, s, e) => m.big && (big9(e) ? !big9(s) && clashing(m, e) : !e.human && !e.net && clashing(m, s));
