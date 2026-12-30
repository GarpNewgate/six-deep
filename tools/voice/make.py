# Renders lines.txt with Kokoro (offline text to speech), adds radio treatment, packs one mp3 blob per character.
# usage: python make.py <model.onnx> <voices.bin> <out dir> [names...]
import sys, re, json, subprocess, io, os, numpy as np
from scipy.signal import butter, sosfilt
from kokoro_onnx import Kokoro
import soundfile as sf
M, VB, OUT = sys.argv[1:4]; only = sys.argv[4:]; K = Kokoro(M, VB); SR = 24000; here = os.path.dirname(os.path.abspath(__file__)); rng = np.random.default_rng(5)
bp = lambda lo, hi, x, n=2: sosfilt(butter(n, [lo, hi], 'band', fs=SR, output='sos'), x)
def trim(x, th=.012):
    i = np.where(np.abs(x) > th)[0]; return x[max(0, i[0] - 240):i[-1] + 480] if len(i) else x[:0]
def bleep(n):
    d = int(SR * (.13 + .035 * n)); t = np.arange(d) / SR; e = np.minimum(1, np.minimum(t, t[::-1]) * 200); return (np.sin(2 * np.pi * 1000 * t) * .20 * e)
def say(text, voice, speed):
    out = []
    for part in re.split(r"(#\d+s?)", text):
        if re.fullmatch(r"#\d+s?", part): out.append(bleep(int(re.sub(r'\D', '', part)))); continue
        w = part.strip()
        if not re.search(r'[A-Za-z]', w): continue
        s, _ = K.create(w, voice=voice, speed=speed); out.append(trim(s))
    gap = np.zeros(int(.025 * SR)); r = []
    for i, p in enumerate(out): r += ([gap] if i else []) + [p]
    return np.concatenate(r)
def radio(x):
    x = x / max(1e-6, np.sqrt(np.mean(x ** 2))) * .16; x = bp(330, 3600, x); x = np.tanh(x * 2.6) * .55; n = len(x); pre, post = int(.05 * SR), int(.11 * SR)
    hiss = bp(900, 5000, rng.normal(size=n + pre + post)) * .012; y = np.concatenate([np.zeros(pre), x, np.zeros(post)]) + hiss; c = bp(1200, 5000, rng.normal(size=int(.018 * SR))) * .28; y[:len(c)] += c * np.linspace(1, 0, len(c)); q = bp(700, 4500, rng.normal(size=int(.075 * SR))) * .16; y[-len(q):] += q * np.linspace(1, .2, len(q)); return y
def clean(x, dark):
    x = x / max(1e-6, np.sqrt(np.mean(x ** 2))) * .15; x = np.tanh(x * 1.8) * .6
    if dark:
        y = np.concatenate([x, np.zeros(SR)]); 
        for d, g in ((.031, .4), (.047, .34), (.083, .28), (.131, .22), (.21, .17), (.33, .12)): k = int(d * SR); y[k:len(x) + k] += x * g
        return y * .8
    return x
def mp3(x, br='40k'):
    b = io.BytesIO(); sf.write(b, np.clip(x, -1, 1), SR, format='WAV', subtype='PCM_16'); return subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', '-', '-ac', '1', '-b:a', br, '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=b.getvalue(), stdout=subprocess.PIPE, check=True).stdout
blocks, cur = {}, None
for l in open(here + '/lines.txt'):
    l = l.strip()
    if not l or l.startswith('//'): continue
    if l[0] == '@': n, v, s = l[1:].split('|')[0].split(); cur = blocks[n] = dict(v=v, s=float(s), l={}); continue
    k, t = l.split(':', 1); cur['l'][k] = [q.strip() for q in t.split('|')]
for n, b in blocks.items():
    if only and n not in only: continue
    blob, idx, sec = b'', {}, 0
    for k, L in b['l'].items():
        idx[k] = []
        for t in L:
            x = say(t, b['v'], b['s']); x = radio(x) if n not in ('announcer', 'boogey', 'grunt', 'grunt2') else clean(x, n == 'boogey'); d = mp3(x, '40k' if n not in ('announcer', 'boogey', 'grunt', 'grunt2') else '48k'); idx[k].append([len(blob), len(d), round(len(x) / SR, 2), t]); blob += d; sec += len(x) / SR
    open(f'{OUT}/{n}.bin.mp3', 'wb').write(blob); json.dump(idx, open(f'{OUT}/{n}.json', 'w'), separators=(',', ':')); print(n, sum(len(v) for v in idx.values()), 'lines', round(sec), 's', len(blob) // 1024, 'KB', flush=True)
