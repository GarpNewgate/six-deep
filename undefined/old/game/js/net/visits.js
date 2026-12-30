// The website's visitor counter. One number, kept by the relay. A browser adds one the first time it opens the site; after that it only looks.
import { relayHttp } from './link.js';
const KEY = 'sixdeep_visited';
export async function visits() {
  try { const l = localStorage, first = !l.getItem(KEY), r = await fetch(relayHttp() + '/visits', { method: first ? 'POST' : 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(6000) }); if (!r.ok) return null; const t = await r.text(); if (!/^\d{1,12}$/.test(t)) return null; if (first) l.setItem(KEY, '1'); return +t; } catch { return null; } // no counter there, or no internet: nothing is shown
}
