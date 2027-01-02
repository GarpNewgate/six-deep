// A caught word, the way it sounded on a cheap headset fifteen years ago: somebody yells it right into the microphone and it falls apart.
// The recordings carry a plain tone where the word was. The tone is found and replaced by a piece of the same voice, backwards so that nobody can make it out, driven far into the stops.
export function tones(x, sr) {
  const D = sr > 30000 ? 3 : 1, n = Math.round(sr * .01 / D) * D, c = 2 * Math.cos(2 * Math.PI * 1000 * D / sr), out = []; let a = -1, miss = 0; const N = Math.floor(x.length / n);
  for (let f = 0; f <= N; f++) { let p = 0, q = 0, e = 1e-9; if (f < N) for (let i = f * n, z = i + n; i < z; i += D) { const v = x[i] + c * p - q; q = p; p = v; e += x[i] * x[i]; } const on = f < N && e * D / n > 1e-5 && (p * p + q * q - c * p * q) / (e * n / D / 2) > .72; if (on) { if (a < 0) a = f; miss = 0; } else if (a >= 0 && (++miss > 1 || f === N)) { const z = f - miss + 1; if (z - a >= 8) out.push([a * n, z * n]); a = -1; miss = 0; } }
  return out;
}
export function blown(x, sr, rnd = Math.random) {
  const T = tones(x, sr); if (!T.length) return false; const off = new Uint8Array(Math.ceil(x.length / 256) + 1); for (const [a, z] of T) for (let i = a >> 8; i <= z >> 8; i++) off[i] = 1;
  // where this voice is loudest, and how loud it is on average
  const E = new Float32Array(off.length); let sum = 0, cnt = 0; for (let k = 0; k < off.length; k++) { if (off[k]) continue; let e = 0; for (let i = k * 256; i < Math.min(x.length, k * 256 + 256); i++) e += x[i] * x[i]; E[k] = e / 256; if (E[k] > 2e-4) { sum += E[k]; cnt++; } } const level = Math.sqrt(sum / Math.max(1, cnt)) || .12, src = new Float32Array(x);
  for (const [a, z] of T) {
    const len = z - a, rate = .8 + rnd() * .25, need = Math.ceil(len * rate); let b = -1, bv = 0; for (let k = 0; k * 256 + 2048 < x.length; k += 2) { let v = 0, ok = true; const w = Math.min(need, sr * .16) / 256 | 0; for (let j = 0; j < w; j++) { if (off[k + j] || k + j >= E.length) { ok = false; break; } v += E[k + j]; } v *= .7 + rnd() * .6; if (ok && v > bv) { bv = v; b = k * 256; } }
    const L = Math.max(600, Math.min(need, Math.floor(sr * .16))), hold = Math.max(1, Math.round(sr / 7000)), buzz = 84 + rnd() * 40, cut = rnd() < .45 ? .3 + rnd() * .4 : 9; let h = 0, lp = 0, hp = 0, lx = 0, ph = 0, e2 = 0; const y = new Float32Array(len);
    for (let i = 0; i < len; i++) { const t = i / sr, u = i / len; if (i % hold === 0) { let j = (i * rate) % (2 * L); j = j < L ? L - 1 - j : j - L; /* there and back again: no seam */ const v = b < 0 ? Math.sin(t * 2 * Math.PI * 190) * .2 : src[b + (j | 0)]; ph += hold * buzz / sr; let w = v / level * 34 + (ph % 1 - .5) * .8 + (rnd() - .5) * 1.3; w = Math.max(-1, Math.min(.7, w)); h = Math.round(w * 9) / 9; } let v = h; if (t < .03) v += Math.sin(t * 2 * Math.PI * 70) * .9 * (1 - t / .03); /* the breath hits the microphone */ if (Math.abs(u - cut) < .035) v *= .1; v = Math.max(-1, Math.min(1, v)); lp += (v - lp) * Math.min(1, 2 * Math.PI * 7500 / sr); hp = .985 * (hp + lp - lx); lx = lp; y[i] = hp; e2 += hp * hp; }
    const g = level * .92 / (Math.sqrt(e2 / len) || 1), fade = Math.round(sr * .004); for (let i = 0; i < len; i++) x[a + i] = Math.max(-1, Math.min(1, y[i] * g * Math.min(1, i / fade, (len - i) / fade)));
  }
  return T.length;
}
