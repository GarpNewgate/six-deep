// Names people typed, said out loud. The bots' own names are recorded; anything else needs an optional download once (see kit.js), and is then made on this device, once per name and voice, and kept.
// It works in the menus only, in a thread of its own, so a match never slows down for it.
import { KIT } from './kit.js'; import { audio, voiceOf } from './audio.js';
const BOX = 'six-deep-voice', DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), FROM = DEV ? new URL('../voicekit/', document.baseURI).href : 'https://raw.githubusercontent.com/GarpNewgate/six-deep/main/voicekit/', TOTAL = KIT.files.reduce((a, f) => a + f[1], 0), at = k => new URL('__voice/' + k, document.baseURI).href;
const D = () => window.Droid?.kit ? window.Droid : null, sleep = ms => new Promise(r => setTimeout(r, ms));
export const keyOf = m => (m?.say || m?.name || '').trim();
export class Names {
  constructor(app) { this.app = app; this.state = 'no'; this.got = 0; this.err = ''; this.todo = []; this.buf = new Map(); this.none = new Set(); this.ms = 0; audio.typed = (n, who) => this.buf.get(n + ':' + keyOf(who).toLowerCase()) || null; }
  // what this copy of the game can do: the older Android and Windows apps cannot fetch the download, so they need a newer app first
  get can() { try { return !!window.caches && !!window.Worker && typeof DecompressionStream === 'function' && (!window.Droid || !!D()); } catch { return false; } }
  get old() { return !!window.Droid && !D(); }
  get mb() { return Math.round(TOTAL / 1e6); }
  async open() { try { this.box = await caches.open(BOX); this.state = await this.whole() ? 'yes' : 'no'; if (D() && this.state === 'no' && this.shell().s === 'busy') this.watch(); } catch { this.state = 'no'; } this.sync(); this.tell(); }
  shell() { try { const [g, , s, ...e] = D().kitState().split(','); return { g: +g, s, e: e.join(',') }; } catch { return { g: 0, s: 'no' }; } }
  async whole() { if (D()) return this.shell().s === 'yes' && this.app.set.nameKit === KIT.files.map(f => f[2].slice(0, 6)).join(''); for (const f of KIT.files) if (!await this.box.match(at(f[2]))) return false; return true; }
  tell() { const u = this.app.ui; if (this.app.state === 'menu' && !u.pop && (u.cur?.name === 'settings' && u.cur.tab === 3 || u.cur?.name === 'soldier' && !u.cur.ed)) u.draw(); }
  // ---------- the download ----------
  // a connection that drops is picked up again by itself, from where it was
  retry(m) { if (this.stop) return; if (this.tries < 5 && !/quota|space|ENOSPC|bad list/i.test(m)) { const n = this.tries + 1; this.err = 'The connection dropped. Trying again.'; setTimeout(() => { if (!this.stop && this.state === 'no') this.fetch(n); }, 1500 * n); return; } this.err = /quota|space|ENOSPC/i.test(m) ? 'There is not enough free space.' : (/resolve|connect|network|fetch|timeout|timed/i.test(m) ? 'No connection to github.com, where the voices are kept.' : 'The download stopped: ' + m + '.') + ' What has arrived is kept.'; }
  async fetch(again) {
    if (this.state === 'busy' || this.state === 'yes' || !this.can) return; this.state = 'busy'; this.err = ''; this.got = 0; this.stop = false; this.tries = again || 0; this.tell(); if (D()) { D().kit(KIT.files.map(f => f.join(' ')).join('\n')); return this.watch(); }
    try {
      this.box ||= await caches.open(BOX); navigator.storage?.persist?.().catch(() => { }); const [u] = await this.code(['namer.js']), w = this.dl = new Worker(u, { type: 'module' });
      await new Promise((ok, no) => { this.dlNo = no; w.onerror = e => no(Error(e.message || 'worker')); w.onmessage = e => { const d = e.data; if (d.got !== undefined) { this.got = d.got; this.tell(); } else if (d.err) no(Error(d.err)); else ok(); }; w.postMessage({ fetch: KIT.files.map(f => [FROM + f[0], f[1], f[2], at(f[2])]), box: BOX }); }); URL.revokeObjectURL(u); this.state = 'yes'; this.done();
    } catch (e) { this.state = 'no'; this.retry(e.name + ' ' + e.message); } this.dl?.terminate(); this.dl = null; this.tell();
  }
  async watch() { this.state = 'busy'; for (;;) { await sleep(500); const q = this.shell(); this.got = q.g; if (q.s === 'yes') { this.app.set.nameKit = KIT.files.map(f => f[2].slice(0, 6)).join(''); this.app.persist(); this.state = 'yes'; this.done(); this.tell(); return; } if (q.s !== 'busy') { this.state = 'no'; if (q.e) this.retry(q.e); this.tell(); return; } this.tell(); } }
  cancel() { this.stop = true; if (D()) D().kitDrop(); else this.dlNo?.(Error('stopped')); }
  // the download goes; names already made stay
  async drop() { this.quit(); this.stop = true; this.todo = []; if (D()) D().kitDrop(); else for (const f of KIT.files) await this.box?.delete(at(f[2])); this.state = 'no'; this.err = ''; this.tell(); }
  done() { this.app.ui.toast('Voices can say any name now'); this.sync(); }
  file(i) { const [f, , h] = KIT.files[i]; return (D() ? fetch('kit/' + f) : this.box.match(at(h))).then(r => { if (!r || r.ok === false) throw Error('missing ' + f); return r.arrayBuffer(); }); }
  // ---------- making them ----------
  // everybody in the squad, and everybody in the party
  sync() { const A = this.app, P = A.room?.P || [], Q = A.save?.squad; if (Q) this.want([Q.members.find(m => m.id === Q.lead), ...P.map(p => p.lead), ...Q.members, ...P.flatMap(p => p.squad?.members || [])].filter(Boolean)); }
  want(L, first) { if (!this.box) return; for (const m of L) { const t = keyOf(m); if (!t || t.length > 24) continue; for (const v in KIT.voices) { const k = v + ':' + t.toLowerCase(); if (this.buf.has(k) || this.none.has(t.toLowerCase()) || this.todo.some(q => q.k === k)) continue; this.todo[first ? 'unshift' : 'push']({ k, v, t }); } } this.work(); }
  async work() {
    if (this.on) return; this.on = true; try {
      while (this.todo.length) {
        if (this.app.state !== 'menu') { this.quit(); await sleep(1500); continue; } const j = this.todo.shift(); await audio.cast([j.v]); if (audio.name(j.v, { name: j.t }, true)) continue; if (await this.load(j)) continue; if (this.state !== 'yes') continue; if (!this.w) await this.wake();
        const r = await this.ask({ text: j.t, voice: j.v }); if (r.none) { this.none.add(j.t.toLowerCase()); this.todo = this.todo.filter(q => q.t !== j.t); continue; } if (!r.pcm) throw Error(r.err); this.ms = r.ms; this.keep(j, r.pcm); await this.box.put(at('n/' + encodeURIComponent(j.k) + (j.v === 'beanie' ? '.2.' : '.') + KIT.model), new Response(r.pcm)); if (!this.todo.some(q => q.t === j.t)) this.tell();
      }
    } catch (e) { console.warn('names', e); this.todo = []; this.quit(); if (e?.message !== 'put away') { this.bad = String(e?.message || e).slice(0, 120); this.tell(); } } this.on = false; clearTimeout(this.tm); this.tm = setTimeout(() => { if (!this.on) this.quit(); }, 15000);
  }
  keep(j, pcm) { if (!audio.cx) { this.wait ||= []; this.wait.push([j, pcm]); this.buf.set(j.k, null); return; } const b = audio.cx.createBuffer(1, pcm.length, 24000), d = b.getChannelData(0); for (let i = 0; i < pcm.length; i++) d[i] = pcm[i] / 32768; this.buf.set(j.k, { buf: b, dur: Math.round(b.duration * 100) / 100 }); }
  // sound only starts after the first button press
  heard() { for (const [j, p] of this.wait || []) this.keep(j, p); this.wait = null; }
  async load(j) { const r = await this.box.match(at('n/' + encodeURIComponent(j.k) + (j.v === 'beanie' ? '.2.' : '.') + KIT.model)); if (!r) return false; this.keep(j, new Int16Array(await r.arrayBuffer())); return true; }
  ask(m, T = []) { const id = this.id = (this.id || 0) + 1; return new Promise((ok, no) => { this.no = no; const h = e => { if (e.data.id === id) { this.w?.removeEventListener('message', h); ok(e.data); } }; this.w.addEventListener('message', h); this.w.onerror = e => no(Error(e.message || 'worker')); this.w.postMessage({ ...m, id }, T); }); }
  // the threads get their code as blobs, because the apps only hand out files to the page itself
  code(L) { return Promise.all(L.map(async f => URL.createObjectURL(new Blob([await (await fetch(new URL(f, import.meta.url))).text()], { type: 'text/javascript' })))); }
  async wake() {
    const U = await this.code(['namer.js', 'lib/ort.wasm.js', 'lib/ort-wasm-simd-threaded.js']); this.w = new Worker(U[0], { type: 'module' }); const go = async (m, T) => { const r = await this.ask(m, T); if (r.err) throw Error(r.err); };
    await go({ start: { kit: KIT, ort: U[1], glue: U[2] } }); for (let i = 0; i < KIT.files.length; i++) if (KIT.files[i][0].startsWith('voice-')) { const b = await this.file(i); await go({ part: b }, [b]); } const n = k => this.file(KIT.files.findIndex(f => f[0].startsWith(k))), [spell, styles, engine] = await Promise.all([n('spell'), n('styles'), n('engine')]); const calm = new Uint8Array(await (await fetch(new URL('../assets/voice/calm.bin', import.meta.url))).arrayBuffer()); new Uint8Array(styles).set(calm, KIT.voices.beanie[0] * calm.length); /* the download still has a voice in it that only whispers */ await go({ rest: { spell, styles, engine } }, [spell, styles, engine]); U.forEach(u => URL.revokeObjectURL(u));
  }
  quit() { this.w?.terminate(); this.w = null; this.no?.(Error('put away')); this.no = null; }
  // for the menus
  get left() { return this.state === 'yes' ? this.todo.length + (this.w && this.on ? 1 : 0) : 0; }
  status() { return !this.can ? this.old ? 'Needs the newest app' : 'Not on this device' : this.state === 'busy' ? `Downloading ${Math.min(99, Math.floor(this.got / TOTAL * 100))}%` : this.state === 'yes' ? this.bad ? 'Downloaded, but it did not start' : 'On' : `Off, ${this.mb} MB`; }
  menu() {
    const u = this.app.ui, box = (h, t, B, f) => u.popup(`<h2>${h}</h2><p style="font-size:1.4rem;margin:.8rem 0 1.4rem">${t}</p><div class="row">${B.map(([k, n], i) => `<div class="f btn" data-k="${k}"${i ? '' : ' data-def'}>${n}</div>`).join('')}</div>`, f);
    if (!this.can) return box('Say any name', this.old ? 'This needs the newest copy of the app. Install it over this one; your squad and progress stay.' : 'This browser cannot do it.', this.old ? [['go', 'Open the download page'], ['no', 'Close']] : [['no', 'Close']], q => { if (q === 'go') window.Droid?.releases?.(); });
    if (this.state === 'busy') return box('Say any name', 'The download is running. You can go on playing.', [['no', 'Let it run'], ['stop', 'Stop it']], q => { if (q === 'stop') this.cancel(); });
    if (this.state === 'yes') return box('Say any name', (this.bad ? `The download is complete, but the voices did not start here.<br><br><b>${this.bad}</b><br><br>` : '') + 'Your squad can say every name you and your friends typed. Names are made while you are in the menus. If one sounds wrong, open that soldier and spell it the way it sounds.', [...(this.bad ? [['again', 'Try again']] : []), ['no', this.bad ? 'Close' : 'Good'], ['drop', `Delete the ${this.mb} MB`]], q => { if (q === 'drop') this.drop(); if (q === 'again') { this.bad = ''; this.sync(); this.tell(); } });
    box('Say any name', `The voices already know the names of all the bots. With one download of ${this.mb} MB they can say any other name too, yours and your friends'. It is made on this device, and nobody else needs it.${this.err ? `<br><br><b>${this.err}</b>` : ''}`, [['yes', 'Download'], ['no', 'Not now']], q => { if (q === 'yes') this.fetch(); });
  }
}
