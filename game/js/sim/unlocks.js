// What opens at which level. Your own level opens guns, perks, wildcards, equipment and streaks. A gun's level opens its attachments.
// A prestige locks your gear again and pays one token, and a token keeps one thing for good. Bots live by the same table.
import { WEAPONS, ATTACHMENTS, PERKS, WILDS, LETHALS, TACTICALS, PACKAGES, STREAKS, fits, fixLoadout } from './data.js';
import { PRES, GUNS, gunKey, gunOf, gunRank, newGun, rankOf, camoState } from './progress.js';
// w gun, p perk, c wildcard, l lethal, t tactical, s streaks. Anything not in here is yours from the start
export const AT = {
  'w:bizon': 2, 'l:sticky': 3, 't:smoke': 3, 't:stim': 7, 'w:m16': 13, 'w:sa805': 4, 'p:quickdraw': 5, 's:support': 5, 'p:fleet': 6, 'w:tac12': 6, 'w:dbarrel': 5, 'w:saa': 4, 'p:heavy': 4, 'w:thompson': 6, 'p:hotmic': 6, 'w:lever': 8, 'w:musket': 9, 'w:p90': 11, 'w:pdw57': 15, 'w:blaster': 18, 'p:low': 7, 'c:greed2': 7, 'w:mk14': 8, 'w:p226': 9, 'p:nerve': 9, 'w:longhorn': 10, 'l:knife': 11, 'w:vepr': 12, 'c:gunfighter': 12, 't:trophy': 16, 'k:crate': 8, 'k:car': 10, 'k:sentry': 13, 'k:missile': 17, 'k:napalm': 21, 'k:sam': 26, 'k:gunner': 31, 'k:dogs': 36, 'k:emp': 42, 'k:nuke': 46, 'p:soft': 13, 'w:ak12': 14, 's:specialist': 15, 'w:lsat': 16, 'p:steady': 17, 'w:l115': 18, 'w:grach': 19, 't:sensor': 19,
  'w:cbj': 20, 'c:overkill': 20, 'p:cold': 21, 'w:arx': 22, 'l:mine': 23, 'w:mts': 24, 'p:stalk': 25, 'w:kastet': 25, 'w:ia2': 26, 'p:tacmask': 27, 'w:r5': 28, 'c:greed1': 28, 'w:mag44': 29, 'w:ameli': 30, 'p:hardline': 31, 'w:mtar': 32, 'c:danger': 32, 'w:vks': 33, 'p:ear': 34, 'w:fad': 35, 'w:panzer': 36, 'c:greed3': 36, 'w:chainsaw': 37, 'p:engineer': 38, 'w:svu': 39,
  'w:pdw': 40, 'c:sidefighter': 40, 'w:msbs': 41, 'c:tactician': 42, 'w:bulldog': 43, 'w:lynx': 45, 'w:k7': 47, 'w:mk32': 49, 'w:badger': 50,
};
const TAB = { w: WEAPONS, p: PERKS, c: WILDS, l: LETHALS, t: TACTICALS, s: PACKAGES, k: STREAKS }; export const KIND = { w: 'Gun', p: 'Perk', c: 'Wildcard', l: 'Lethal', t: 'Tactical', s: 'Streaks', k: 'Streak' };
export const LIST = Object.keys(AT).sort((a, b) => AT[a] - AT[b]), thing = k => TAB[k[0]][k.slice(2)], keyOf = (kind, id) => kind + ':' + (kind === 'w' ? gunKey(id) : id), levelFor = k => AT[k] || 1;
// SESSION: open until the game is closed, and never saved
export const kept = (f, k) => !!f.keep?.includes(k), SESSION = new Set(), open = (f, k) => !AT[k] || SESSION.has(k) || f.p > PRES || kept(f, k) || rankOf(f).l >= AT[k];
export const between = (a, b) => LIST.filter(k => AT[k] > a && AT[k] <= b);
export function spend(f, k) { if (!f.tokens || !AT[k] || kept(f, k) || f.p > PRES) return false; f.tokens--; (f.keep ||= []).push(k); return true; }

// ---- attachments: the same order for every gun, skipping what does not fit it ----
const ORDER = ['reddot', 'grip', 'suppressor', 'laser', 'holo', 'fastmag', 'brake', 'stub', 'extmag', 'scope3', 'lightstock', 'longbarrel', 'akimbo', 'rapid', 'thermal', 'choke', 'slug', 'magnum'], STEP = [2, 3, 5, 7, 9, 11, 14, 17, 20, 23, 26, 29, 32, 36, 40, 44], memo = {};
export const attsOf = id => memo[gunKey(id)] ||= Object.fromEntries([...new Set([...(WEAPONS[gunKey(id)].first || []), ...ORDER])].filter(a => fits(a, gunKey(id))).map((a, i) => [a, STEP[i]]));
export const attLevel = (id, a) => attsOf(id)[a] || 1;
// a squadmate's own work with a gun counts for them, and so does yours. A gun that has been prestiged keeps its attachments
export const gunLevel = (f, id, m) => { const g = gunOf(f, id); return g.p ? 999 : Math.max(gunRank(g).l, m?.gx?.[gunKey(id)] ? gunRank({ ...newGun(), xp: m.gx[gunKey(id)] }).l : 1); };
export const attOpen = (f, id, a, m) => gunLevel(f, id, m) >= attLevel(id, a);

// ---- classes ----
const START = { Assault: 'sc2010', SMG: 'vector', LMG: 'm27', Marksman: 'mr28', Sniper: 'usr', Shotgun: 'fp6' };
// the closest thing to this class that is open. ok(key) and at(gun, attachment) say what is
export function issue(want, ok, at) {
  const lo = JSON.parse(JSON.stringify(want)), W = (k, v, d) => v && v !== 'none' && !ok(k + ':' + v) ? d : v; if (!ok(keyOf('w', lo.primary))) { lo.primary = START[lo.a2 ? 'Sniper' : WEAPONS[lo.primary].cls] || 'sc2010'; delete lo.a2; lo.gcamo = 'black'; }
  lo.wild = lo.wild.filter(c => ok('c:' + c)); if (lo.secondary && (!ok(keyOf('w', lo.secondary)) || !WEAPONS[lo.secondary].side && !lo.wild.includes('overkill'))) { lo.secondary = 'm9'; lo.gcamo2 = 'black'; }
  lo.att = lo.att.filter(a => at(lo.primary, a)); lo.att2 = lo.secondary ? lo.att2.filter(a => at(lo.secondary, a)) : []; const have = lo.perks.filter(p => ok('p:' + p)); for (const p of lo.perks) if (!have.includes(p)) { const q = Object.keys(PERKS).find(q => PERKS[q].tier === PERKS[p].tier && ok('p:' + q) && !have.includes(q)); if (q) have.push(q); } lo.perks = have;
  lo.lethal = W('l', lo.lethal, 'frag'); lo.tactical = W('t', lo.tactical, 'flash'); lo.pack = W('s', lo.pack, 'assault'); if (lo.streaks) lo.streaks = lo.streaks.filter(k => ok('k:' + k)); return fixLoadout(lo);
}
export const issueMine = (f, want, m) => issue(want, k => open(f, k), (g, a) => attOpen(f, g, a, m));
// ---- the rack: every soldier has five classes of their own. m.loadout is the one in use, m.kits[m.kit] is where it hangs ----
export const KITS = 5; const RACK = [
  { primary: 'sc2010', att: ['reddot', 'grip'], secondary: 'm9', att2: [], lethal: 'frag', tactical: 'flash', perks: ['medic', 'hands', 'ready'], wild: [], pack: 'assault' },
  { primary: 'vector', att: ['laser', 'grip'], secondary: null, att2: [], lethal: 'sticky', tactical: 'stun', perks: ['fleet', 'steady', 'endurance'], wild: [], pack: 'assault' },
  { primary: 'usr', att: ['fastmag'], secondary: 'p226', att2: [], lethal: 'none', tactical: 'flash', perks: ['cold', 'quickdraw', 'soft'], wild: [], pack: 'specialist' },
  { primary: 'm27', att: ['reddot', 'grip'], secondary: null, att2: [], lethal: 'frag', tactical: 'smoke', perks: ['flak', 'nerve', 'tacmask'], wild: [], pack: 'support' },
  { primary: 'fp6', att: ['laser'], secondary: 'm9', att2: [], lethal: 'sticky', tactical: 'stun', perks: ['hardline', 'hands', 'endurance'], wild: [], pack: 'assault' }];
const copy = o => JSON.parse(JSON.stringify(o)), wear = m => { const k = m.kits[m.kit]; m.loadout = k.loadout; if (k.want) m.want = k.want; else delete m.want; };
export function stow(m) { const k = m.kits[m.kit] = { loadout: m.loadout }; if (m.want) k.want = m.want; }
export const stowAll = s => { for (const m of s.squad.members) if (m.kits) stow(m); };
export function takeKit(m, i) { stow(m); m.kit = (i + KITS) % KITS; wear(m); }
export function repairKits(m) {
  const L = Array.isArray(m.kits) ? m.kits.slice(0, KITS) : [], fix = v => { try { return v && typeof v === 'object' ? fixLoadout(copy(v)) : null; } catch { return null; } }, own = Math.min(KITS - 1, Math.max(0, m.kit | 0)); m.kit = own; m.kits = [];
  for (let i = 0; i < KITS; i++) { const lo = fix(L[i]?.loadout), w = lo && fix(L[i].want), k = lo ? { loadout: lo } : { loadout: fixLoadout({ ...copy(RACK[(i + (L.length ? 0 : m.id || 0)) % KITS]), gcamo: 'black', gcamo2: 'black' }) }; if (w) k.want = w; m.kits.push(k); } stow(m);
}
// Every soldier remembers the class they are meant to have (want) and carries as much of it as is open. Changing a class by hand settles it.
export function refit(s) {
  stowAll(s); const f = s.prof, paint = (lo, k, id) => { if (lo[id] && !camoState(f, lo[id], lo[k]).ok) lo[k] = 'black'; }; for (const who of s.squad.members) for (const m of who.kits) { const w = m.want || m.loadout, now = issueMine(f, w, who), old = m.loadout; if (now.primary === old.primary) now.gcamo = old.gcamo || 'black'; if (now.secondary === old.secondary) now.gcamo2 = old.gcamo2 || 'black'; paint(now, 'gcamo', 'primary'); paint(now, 'gcamo2', 'secondary'); const bare = l => JSON.stringify({ ...l, gcamo: 0, gcamo2: 0 }); if (bare(now) === bare(w)) delete m.want; else m.want = JSON.parse(JSON.stringify(w)); m.loadout = now; } for (const m of s.squad.members) wear(m); return s;
}
// strangers: what their rank opens, plus one kept thing for every prestige behind them
export function issueRank(lo, r) {
  if (r.p > PRES) return lo; const use = [keyOf('w', lo.primary), lo.secondary && keyOf('w', lo.secondary), ...lo.wild.map(k => 'c:' + k), ...lo.perks.map(k => 'p:' + k), 'l:' + lo.lethal, 't:' + lo.tactical, 's:' + lo.pack, ...(lo.streaks || []).map(k => 'k:' + k)].filter(k => k && AT[k] > r.l), keep = new Set(use.slice(0, r.p)); return issue(lo, k => !AT[k] || AT[k] <= r.l || keep.has(k), (g, a) => r.p > 0 || attLevel(g, a) <= r.l);
}
export const repairKeep = f => { f.keep = [...new Set(Array.isArray(f.keep) ? f.keep : [])].filter(k => typeof k === 'string' && Object.hasOwn(AT, k)); };
export const repairGx = m => { const g = m.gx && typeof m.gx === 'object' ? m.gx : {}; m.gx = {}; for (const k of GUNS) if (typeof g[k] === 'number' && g[k] > 0) m.gx[k] = Math.min(1e6, Math.floor(g[k])); };
export const byLevel = (kind, L) => L.slice().sort((a, b) => levelFor(keyOf(kind, a)) - levelFor(keyOf(kind, b)));
