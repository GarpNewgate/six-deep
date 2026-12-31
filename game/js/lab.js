// The test player: somebody to fill the second seat of a split screen while testing. It is sealed, and does nothing without its key.
import { Bot } from './sim/bots.js'; import { Chair } from './split.js'; import * as U from './sim/util.js'; import { audio } from './audio.js';
export const lab = { seat: null };
export async function openLab(app, code) {
  const m = /^SEAT1\.([\w-]{43})$/.exec(String(code).trim()); if (!m) return false; if (lab.seat) return true; if (!globalThis.crypto?.subtle) return false; let url;
  try { const raw = Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']), b = new Uint8Array(await (await fetch(new URL('../assets/lab/seat.bin', import.meta.url))).arrayBuffer()), t = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12)); url = URL.createObjectURL(new Blob([t], { type: 'text/javascript' })); app.lab = lab.seat = (await import(url)).default({ app, Bot, Chair, U, audio }); return true; } catch { return false; } finally { if (url) URL.revokeObjectURL(url); }
}
// a page that holds this one in a frame can hand over the key. Without the right one nothing answers
export function listenLab(app) { addEventListener('message', async e => { const d = e.data; if (d?.sixdeep !== 'key' || typeof d.key !== 'string' || !e.source || e.source === window || lab.busy || lab.held) return; lab.busy = true; const ok = await openLab(app, d.key); lab.busy = false; if (ok) { lab.held = true; lab.seat.host(e.source, e.origin === 'null' ? '*' : e.origin); } }); }
