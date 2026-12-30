// The wire to the relay: one WebSocket that finds its way back after a short drop. Nothing here runs until someone opens the Online menu.
export const RELAY = 'wss://sixdeep-relay.six-deep.workers.dev';
const here = () => { const h = globalThis.location?.hostname, q = new URLSearchParams(globalThis.location?.search || '').get('relay'); return q && (h === 'localhost' || h === '127.0.0.1') ? q : RELAY; };
export const relayHttp = () => here().replace(/^ws/, 'http'); // the test address only works on a developer's own machine
export const relay = here, online = () => !!here();
const LET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; export const newCode = () => { let c; do c = Array.from(crypto.getRandomValues(new Uint32Array(5)), v => LET[v % 24]).join(''); while (c.startsWith('QX')); return c; }; // QX is for public rooms, see match.js
// our own key to a seat in this room, the same one for as long as the page is open
export const seat = (as, code) => { let k = null; const K = `sixdeep.seat.${as}.${code}`; try { k = sessionStorage.getItem(K); } catch { } if (!k) { k = crypto.randomUUID(); try { sessionStorage.setItem(K, k); } catch { } } return k; };
export class Link {
  // on: { hi(o), msg(from, o), join(id), left(id), host(on), down(), bye(why) }
  constructor(as, code, on, url = here()) { Object.assign(this, { as, code, on, url }); this.k = seat(as, code); this.rtt = 0; this.tries = 0; this.up = false; this.dead = false; this.bytes = 0; this.sent = 0; this.open(); }
  open() {
    const w = this.w = new WebSocket(`${this.url}/r/${this.code}?as=${this.as}&k=${this.k}&v=1`), T = setTimeout(() => { if (w.readyState === 0) w.close(); }, 8000); let hi = false;
    w.onmessage = e => { if (this.w !== w || this.dead) return; this.heard = true; const d = e.data; if (d === 'pong') { this.rtt = this.rtt ? this.rtt * .7 + (performance.now() - this.pt) * .3 : performance.now() - this.pt; return; } this.bytes += d.length; if (d[0] === '!') { let o; try { o = JSON.parse(d.slice(1)); } catch { return; } if (o.t === 'hi') { hi = true; this.up = true; this.ever = true; this.tries = 0; this.id = o.id; this.beat(); this.on.hi?.(o); } else if (o.t === 'bye') this.end(o.why); else this.on[o.t]?.(o.t === 'host' ? o.on : o.id); return; } let from = 0, t = d; if (this.as === 'host') { from = d.charCodeAt(0) - 65; t = d.slice(1); } let o; try { o = JSON.parse(t); } catch { return; } this.on.msg(from, o); };
    w.onclose = () => { clearTimeout(T); this.lost(w); }; w.onerror = () => { };
  }
  lost(w) { if (!w || this.w !== w || this.dead) return; clearInterval(this.hb); this.w = null; try { w.close(); } catch { } const was = this.up; this.up = false; if (was) this.on.down?.(); if (!this.ever && this.tries > 1) return this.end('unreachable'); if (this.tries > 9) return this.end('lost'); setTimeout(() => { if (!this.dead && !this.w) this.open(); }, Math.min(4000, 300 * 1.6 ** this.tries++)); }
  // a lost signal says nothing, so three unanswered beats in a row count as a dead line
  beat() { clearInterval(this.hb); let miss = 0; this.heard = true; const p = () => { miss = this.heard ? 0 : miss + 1; this.heard = false; if (!this.w || this.w.readyState > 1 || miss > 2) return this.lost(this.w); if (this.w.readyState === 1) { this.pt = performance.now(); this.w.send('ping'); } }; p(); this.hb = setInterval(p, 2500); }
  // host: to = '*' for everyone or a guest's id. guest: always the host
  send(o, to = '*') { if (!this.up || !this.w) return false; if (this.w.readyState !== 1) { this.lost(this.w); return false; } const t = JSON.stringify(o); this.sent += t.length; this.w.send(this.as === 'host' ? (to === '*' ? '*' : String.fromCharCode(65 + to)) + t : t); return true; }
  tell(o) { if (this.up && this.w?.readyState === 1) this.w.send('!' + JSON.stringify(o)); }
  end(why) { if (this.dead) return; this.dead = true; this.up = false; clearInterval(this.hb); const w = this.w; this.w = null; try { w.close(); } catch { } this.on.bye?.(why); }
  close() { this.dead = true; this.up = false; clearInterval(this.hb); try { this.w?.close(); } catch { } this.w = null; }
}
export const WHY = { version: 'One of you has an older version. Update the game and try again', taken: 'That room code is already in use', full: 'That room is full', none: 'No room with that code', closed: 'That room is closed to new players', kicked: 'The host removed you from the room', fast: 'The connection was cut off for sending too much', again: 'You joined this room from somewhere else', over: 'The host closed the room', lost: 'The connection was lost', unreachable: 'Could not reach the online service' };
