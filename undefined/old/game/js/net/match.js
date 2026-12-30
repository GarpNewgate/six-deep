// Finding strangers to play with, without a server that keeps a list. Public rooms live at codes everybody can work out: the letters QX, one for the version, one for the mode, one for the room's number.
// We knock on the first few doors of every mode we want. If somebody is in, we join them. If nobody is, we open a room there and the next one finds us.
import { relay, seat } from './link.js'; import { PLAYLIST } from '../sim/modes.js'; import { VERSION } from '../news.js';
export const PUBMODES = [...PLAYLIST, 'boogey']; const LET = 'ABCDEFGHJKLMNPQRSTUVWXYZ', ROW = 3, ver = LET[VERSION.split('.').reduce((a, v) => a * 5 + +v, 0) % 24];
export const isPub = c => c.startsWith('QX'), pubCode = (mode, n) => 'QX' + ver + LET[PUBMODES.indexOf(mode)] + LET[n], pubMode = c => PUBMODES[LET.indexOf(c[3])];
// knock: 'open' with the number of people inside, 'none', or 'shut'. An open door is held until close(), so the seat stays ours
function knock(code, ms = 6000) { return new Promise(res => { const w = new WebSocket(`${relay()}/r/${code}?as=guest&k=${seat('guest', code)}&v=1`), out = (state, n = 0) => { clearTimeout(T); if (state !== 'open') try { w.close(); } catch { } res({ code, state, n, close() { try { w.close(); } catch { } } }); }, T = setTimeout(() => out('dead'), ms); w.onmessage = e => { if (typeof e.data !== 'string' || e.data[0] !== '!') return; let o; try { o = JSON.parse(e.data.slice(1)); } catch { return; } if (o?.t === 'hi') out(o.host === true ? 'open' : 'shut', Array.isArray(o.peers) ? o.peers.length : 0); else if (o?.t === 'bye') out(o.why === 'none' ? 'none' : 'shut'); }; w.onclose = w.onerror = () => out('dead'); }); }
// everyone looking within the same ten minutes tries the modes in the same order, so two people who start searching together end up at the same door
const order = (modes, t = Math.floor(Date.now() / 6e5)) => { const h = m => { let x = t * 31 + PUBMODES.indexOf(m) * 2654435761 | 0; x = Math.imul(x ^ x >>> 15, 2246822519); return (x ^ x >>> 13) >>> 0; }; return modes.slice().sort((a, b) => h(a) - h(b)); };
// { as, code } or null when the relay cannot be reached. bad: rooms that did not work out just now
export async function find(modes, bad, off = () => false) {
  const L = order(modes); for (let row = 0; row < 24; row += ROW) {
    const K = await Promise.all(L.flatMap(m => Array.from({ length: ROW }, (_, i) => knock(pubCode(m, row + i))))), close = (but) => { for (const k of K) if (k !== but && k.state === 'open') k.close(); }; if (off()) { close(); return null; } if (K.every(k => k.state === 'dead')) return null;
    const best = K.filter(k => k.state === 'open' && !bad.has(k.code)).sort((a, b) => b.n - a.n)[0]; close(best); if (best) { setTimeout(() => best.close(), 9000); return { as: 'guest', code: best.code }; }
    const free = L.map(m => K.find(k => k.state === 'none' && pubMode(k.code) === m && !bad.has(k.code))).find(Boolean); if (free) return { as: 'host', code: free.code };
  } return null;
}
