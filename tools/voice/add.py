# Adds only the lines of one speaker that are not in the game yet, and leaves every recording that is there alone.
# usage: python add.py <model.onnx> <voices.bin> <out dir> <name>
import sys, json, os
a = sys.argv[:]; name = a[4]; sys.argv = a[:4] + ['-']; here = os.path.dirname(os.path.abspath(__file__)); exec(open(here + '/make.py').read())
# a cheap headset pushed far past what it can take: for shouting
def hot(x):
    x = x / max(1e-6, np.sqrt(np.mean(x ** 2))) * .2; x = np.tanh(bp(260, 4300, x) * 7) * .5; n = len(x); return x * (.86 + .14 * np.sin(2 * np.pi * 23 * np.arange(n) / SR)) + bp(300, 5000, rng.normal(size=n)) * .01
LOUD = ('trash', 'rage')
b = blocks[name]; f = f'{OUT}/{name}'; blob = open(f + '.bin.mp3', 'rb').read(); idx = json.load(open(f + '.json'))
for k, L in b['l'].items():
    if k in idx: continue
    idx[k] = []
    for t in L:
        x = say(t, b['v'], b['s'] * (1.12 if k in LOUD else 1)); x = hot(x) if k in LOUD else radio(x) if name not in ('announcer', 'boogey', 'grunt', 'grunt2') else clean(x, name == 'boogey'); d = mp3(x, '40k' if name not in ('announcer', 'boogey', 'grunt', 'grunt2') else '48k'); idx[k].append([len(blob), len(d), round(len(x) / SR, 2), t]); blob += d; print(k, t, round(len(x) / SR, 2))
open(f + '.bin.mp3', 'wb').write(blob); json.dump(idx, open(f + '.json', 'w'), separators=(',', ':'))
