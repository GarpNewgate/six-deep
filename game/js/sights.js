// The crosshairs of the one who fights over the shoulder: every gun has a figure of its own. The kind of gun gives the shape, its place among its kind the details.
import { WEAPONS } from './sim/data.js';
// r: how wide the ring is, mid: what is in the middle, tick: how long the marks are and where (in: inside the ring, out: outside)
const KIND = { Sidearm: { r: .78, mid: 'dot', len: .22 }, SMG: { r: 1.08, mid: 'dot', len: .2 }, Assault: { r: .96, mid: 'dot', len: .3 }, Marksman: { r: .84, mid: 'roof', len: .24 }, LMG: { r: 1.2, mid: 'plus', len: .26 }, Shotgun: { r: 1.36, mid: 'none', len: .16 }, Sniper: { r: .72, mid: 'cross', len: 0 }, Launcher: { r: 1.1, mid: 'ladder', len: .2 } };
const CUTS = [1, 4, 2, 3], MARKS = [4, 2, 3, 6, 0, 8], OWN = { mk22: { cuts: 1, marks: 2, mid: 'dot', len: .3, r: .7, out: false, turn: 0 }, m16: { cuts: 4, marks: 4, mid: 'dot', len: .3, r: .96, out: false, turn: 0 } }, memo = new Map();
export function sight(id) {
  let q = memo.get(id); if (q) return q; const g = WEAPONS[id], K = KIND[g?.cls] || KIND.Assault, L = Object.keys(WEAPONS).filter(k => WEAPONS[k].cls === g?.cls && !OWN[k]), i = Math.max(0, L.indexOf(id)), m = MARKS.length;
  q = OWN[id] || { r: K.r, mid: K.mid, len: K.len || .14, cuts: CUTS[(i + (i / m | 0)) % 4], marks: MARKS[i % m], out: (i / m | 0) % 2 === 1, turn: (i / (2 * m) | 0) % 2 }; memo.set(id, q); return q;
}
// draws it around x, y. r: the ring's size on the screen in pixels, k: how far it has closed around somebody (0..1)
export function drawSight(c, id, x, y, r, k, col, bare) { /* bare: only the ring, nothing in the middle */
  const S = bare ? { ...sight(id), mid: 'none' } : sight(id), R = r * (1 + (S.r - 1) * (1 - k)), rot = S.turn ? Math.PI / 4 : 0, ray = (a, p, q) => { const u = Math.cos(a), v = Math.sin(a); c.moveTo(x + u * R * p, y + v * R * p); c.lineTo(x + u * R * q, y + v * R * q); }, D = Math.max(1.6, R * .035);
  c.lineCap = 'round'; for (const [st, w] of [['rgba(0,0,0,.5)', 6], [col, 3]]) {
    c.strokeStyle = c.fillStyle = st; c.lineWidth = w; c.beginPath(); const n = S.cuts, gap = n === 1 ? 0 : .2, off = n === 2 ? 0 : n === 3 ? Math.PI / 6 : Math.PI / 4; /* whole, or cut into pieces */
    for (let i = 0; i < n; i++) { const a = rot + off + (i - .5) * 6.2832 / n + gap, b = rot + off + (i + .5) * 6.2832 / n - gap; c.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); c.arc(x, y, R, a, n === 1 ? a + 6.2832 : b); }
    for (let i = 0; i < S.marks; i++) { const a = rot + (S.marks === 2 ? 0 : -Math.PI / 2) + i * 6.2832 / S.marks; S.out ? ray(a, 1.06, 1.06 + S.len) : ray(a, 1 - S.len, .97); }
    if (S.mid === 'cross') { for (let i = 0; i < 4; i++) ray(i * Math.PI / 2, .16, .97); } else if (S.mid === 'plus') { for (let i = 0; i < 4; i++) ray(i * Math.PI / 2, 0, .12); } else if (S.mid === 'roof') { c.moveTo(x - R * .13, y + R * .13); c.lineTo(x, y); c.lineTo(x + R * .13, y + R * .13); } else if (S.mid === 'ladder') for (let i = 0; i < 4; i++) { const h = .2 - i * .04, q = y + R * (i * .2); c.moveTo(x - R * h, q); c.lineTo(x + R * h, q); }
    c.stroke(); if (S.mid === 'dot') { c.beginPath(); c.arc(x, y, D + (w - 3) * .5, 0, 6.2832); c.fill(); }
  } c.lineCap = 'butt';
}
