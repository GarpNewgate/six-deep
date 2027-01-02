// The workshop back home. Two of the heroes have no money: whoever they lift out works for them there, and the better the crew, the better what comes back.
// Everything here hangs on one number, s.rd. Nothing of it is needed to win: a higher step adds choices more than it adds power
import { ARMS } from './arms.js'; import { clamp } from './util.js'; import { KIND } from './survdata.js';
export const labs = s => s.hero === 'commander' || s.hero === 'alligator';
export const NEED = [0, 3, 7, 12, 18, 26, 36, 48], TOP = NEED.length;
export const level = s => { const n = s?.rd || 0; let l = 1; while (l < TOP && n >= NEED[l]) l++; return l; };
// how far along the way to the next one
export const part = s => { const l = level(s); return l >= TOP ? 1 : (s.rd - NEED[l - 1]) / (NEED[l] - NEED[l - 1]); };
// what somebody is worth to them
export const worth = v => v.hero || v.kind && KIND[v.kind]?.boss ? 8 : v.kind && KIND[v.kind]?.big ? 5 : ({ elite: 3, leaper: 3, veteran: 2, hardened: 1.5, gas: 1.5, miner: 1.5, bomber: 1.5 })[v.rk9 || v.kind] || 1;
export function gain(m, s, n) { if (!labs(s) || !(n > 0) || m.o.guest) return; const a = level(s); s.rd = Math.min(999, (s.rd || 0) + n); const b = level(s); if (b > a) m.ev('rd', s, b, s.rd); }
// The guns, each with its steps: [level it takes, what is on it]. The period is the early seventies, so are the parts
export const LADDER = {
  m16: [[1, []], [3, ['suppressor']], [5, ['suppressor', 'laser']], [7, ['ugl', 'laser']]],
  dbarrel: [[1, []], [3, ['sawn']], [5, ['magnum', 'choke']]],
  thompson: [[2, []], [4, ['tdrum']], [6, ['tdrum', 'cutts']]],
  m37: [[2, []], [4, ['longbarrel']], [6, ['longbarrel', 'choke']]],
  rk47: [[2, []], [4, ['extmag']], [6, ['extmag', 'ugl']]],
  m60: [[3, []], [5, ['stub']], [7, ['stub', 'extmag']]],
  m653: [[3, []], [5, ['suppressor']], [7, ['ugl']]],
  fal: [[3, []], [5, ['brake']], [7, ['brake', 'extmag']]],
  mp5: [[4, []], [6, ['suppressor']], [8, ['suppressor', 'extmag']]],
  m21: [[4, []], [6, ['suppressor']], [8, ['suppressor', 'longbarrel']]],
  svd: [[4, []], [6, ['extmag']], [8, ['extmag', 'thermal']]],
};
// the best step of a gun that this level opens, and the next one that is still shut
export const step = (g, l) => (LADDER[g] || []).filter(q => q[0] <= l).length - 1;
export const made = (g, l) => { const i = step(g, l); return i < 0 ? null : ARMS(g, LADDER[g][i][1].slice()); };
export const open = l => Object.keys(LADDER).filter(g => LADDER[g][0][0] <= l);
// gear and support come from home too: so many crates a wave, and some things only later
export const KITLVL = { flash: 1, claymore: 1, armor: 1, c4: 2, self: 2, rpg: 3, sentry: 3, nadegun: 5, missile: 2, strike: 3, delta: 4, guard: 6, quickdraw: 1, steady: 2, stalk: 3, endurance: 1, hands: 1, heart: 4, work1: 2, work2: 4, work3: 6 }, PICKS = l => l >= 6 ? 3 : l >= 3 ? 2 : 1;
// '' if the workshop has it ready. Guns are asked for as 'rd:<gun>:<step>'
export function short(s, id) { const [k, v, n] = id.split(':'), l = level(s); if (k === 'rd') { const q = LADDER[v]?.[+n]; return !q ? 'Not for sale' : q[0] > l ? `R&D level ${q[0]}` : ''; } if (k === 'gun' || k === 'att' || id === 'shield' || id === 'suit' || id === 'frag') return 'Not for sale'; if (id === 'ammo') return ''; return (KITLVL[id] || 99) > l ? `R&D level ${KITLVL[id] || '?'}` : ''; }
export const perkish = id => ['quickdraw', 'steady', 'stalk', 'endurance', 'hands', 'heart'].includes(id), free9 = id => id === 'ammo' || id.startsWith('rd:') || perkish(id);
export const again = s => { s.rdP = PICKS(level(s)); };
// a sleeping dart out of a better pistol works faster on the body, and there are more of them
export const dose = s => .5 + .1 * clamp(Math.floor((level(s) - 1) / 2), 0, 3);
// what the people at his side carry. The same answer on every screen: it goes by who they are, not by chance
const SIDE = [['thompson', 'dbarrel', 'm16'], ['m37', 'rk47', 'thompson'], ['m653', 'rk47', 'fal', 'm60'], ['mp5', 'fal', 'm21', 'm60'], ['mp5', 'svd', 'm60', 'fal', 'm653']];
export const sidearm = (s, a, l = level(a)) => { const L = SIDE[clamp(Math.floor((l + 1) / 2), 1, SIDE.length) - 1], g = L[(s.id * 7 + (s.name?.length || 0) * 3) % L.length]; return made(g, l) || ARMS(g, []); };
// Zombies: what hangs on the walls and lies in the lockers is ours for the two of them, one of a kind for one of theirs, as good as the workshop makes it. The odd ones out stay what they are
const SAME = { Assault: ['rk47', 'm16', 'fal', 'm653'], SMG: ['thompson', 'mp5'], Shotgun: ['dbarrel', 'm37'], LMG: ['m60'], Marksman: ['m21', 'svd'], Sniper: ['svd', 'm21'] }, WALL = { fp6: 'm37', pdw: 'thompson', k7: 'mp5', vector: 'mp5', r5: 'rk47', ak12: 'rk47', bulldog: 'm37', mts: 'm37', sc2010: 'm16', p90: 'mp5' };
export const ours = (id, g) => id in LADDER ? id : WALL[id] || (!g || g.launch || g.beam || g.smoky || g.noads || g.side || g.under ? id : (SAME[g.cls] || [id])[id.charCodeAt(1) % (SAME[g.cls] || [id]).length]);
export const asMade = (s, id, g) => { const k = ours(id, g); return LADDER[k] ? { id: k, att: LADDER[k][Math.max(0, step(k, level(s)))][1].slice() } : { id: k, att: [] }; };
// on a big map nobody stops at a store: what he was given at the start gets better by itself, every time he comes back
export const refit = (s, lo) => { const A = made('m16', level(s)); return { ...lo, primary: 'm16', att: A.att, rd: 1 }; };
// what one of his people has on him
export const crewLo = (g, att = []) => ({ primary: g, att, secondary: 'm9', att2: [], lethal: 'none', tactical: 'none', perks: [], wild: [], pack: 'assault', gcamo: 'black', gcamo2: 'black', rd: 1 });
