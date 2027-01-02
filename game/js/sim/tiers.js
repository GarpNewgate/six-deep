// What people say is good and what is not. Measured, not guessed: kills per death of everything in the hands of the same people on three maps (test/tiers.mjs). The lines around it come from here, and so does what the best players carry
import { WEAPONS, PERKS, TIERS, ATTACHMENTS, BUDGET, loadCost, clash, maxAttach, fits, fixLoadout } from './data.js';
export const GUNS = { S: ['lsat', 'm27', 'ameli', 'vks', 'longhorn', 'longhorn2', 'lynx', 'blaster'], A: ['l115', 'usr', 'badger', 'chainsaw', 'thompson', 'mk14', 'm16', 'fad', 'r5'], F: ['tac12', 'mts', 'dbarrel', 'bulldog', 'fp6'] };
export const FIGHTERS = { S: ['hush', 'alligator', 'general'], F: ['blade', 'medium'] }; // among soldiers (test/tiers.mjs cast) and against each other (test/heroduel.mjs)
export const gunTier = id => Object.keys(GUNS).find(k => GUNS[k].includes(id)) || 'B', castTier = id => Object.keys(FIGHTERS).find(k => FIGHTERS[k].includes(id)) || 'B';
// the top of the ladder: nobody brings a gun because it looks nice
const ROLE = { slayer: ['longhorn', 'badger', 'fad', 'r5', 'm16'], rusher: ['thompson', 'badger', 'vepr', 'fad'], flanker: ['badger', 'longhorn', 'thompson', 'pdw57'], anchor: ['lsat', 'm27', 'ameli'], marksman: ['vks', 'l115', 'usr', 'lynx'], objective: ['m27', 'badger', 'longhorn', 'lsat'] }, KIT = { slayer: ['flak', 'hands', 'soft'], rusher: ['fleet', 'hands', 'soft'], flanker: ['low', 'stalk', 'soft'], anchor: ['flak', 'nerve', 'ear'], marksman: ['cold', 'quickdraw', 'soft'], objective: ['flak', 'hands', 'tacmask'] }, PARTS = ['reddot', 'grip', 'extmag', 'suppressor', 'longbarrel', 'fastmag', 'lightstock', 'brake', 'stub', 'laser'];
export const TOP = 1900;
export function metaLoadout(r, temper, was = {}) {
  const primary = r.pick(ROLE[temper] || ROLE.slayer), lo = { ...was, primary, att: [], secondary: 'p226', att2: [], lethal: r.pick(['frag', 'sticky']), tactical: r.pick(temper === 'objective' || temper === 'anchor' ? ['smoke', 'smoke', 'stun'] : ['stun', 'flash', 'stim']), perks: (KIT[temper] || KIT.slayer).filter((p, i, L) => PERKS[p] && L.findIndex(q => PERKS[q].tier === PERKS[p].tier) === i), wild: [], pack: was.pack || 'assault' };
  for (const a of PARTS) if (ATTACHMENTS[a] && loadCost(lo) < BUDGET && fits(a, primary) && !lo.att.some(b => clash(a, b)) && lo.att.length < maxAttach(lo)) lo.att.push(a); return fixLoadout(lo);
}
// how many of a squad have got that far
export const serious = rating => Math.max(0, Math.min(1, (rating - TOP + 150) / 350));
// every one of them, or as many as the rating says
export function sharpen(sq, r, share = 1) { for (const m of sq.members) if (!m.hero && r.chance(share)) m.loadout = metaLoadout(r, m.temper, m.loadout); return sq; }
