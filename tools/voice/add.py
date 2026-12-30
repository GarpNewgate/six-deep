# Adds only the lines of one speaker that are not in the game yet, and leaves every recording that is there alone.
# usage: python add.py <model.onnx> <voices.bin> <out dir> <name>
import sys, json, os
a = sys.argv[:]; name = a[4]; sys.argv = a[:4] + ['-']; here = os.path.dirname(os.path.abspath(__file__)); exec(open(here + '/make.py').read())
b = blocks[name]; f = f'{OUT}/{name}'; blob = open(f + '.bin.mp3', 'rb').read(); idx = json.load(open(f + '.json'))
for k, L in b['l'].items():
    if k in idx: continue
    idx[k] = []
    for t in L:
        x = say(t, b['v'], b['s']); x = radio(x) if name not in ('announcer', 'boogey') else clean(x, name == 'boogey'); d = mp3(x, '40k' if name not in ('announcer', 'boogey') else '48k'); idx[k].append([len(blob), len(d), round(len(x) / SR, 2), t]); blob += d; print(k, t, round(len(x) / SR, 2))
open(f + '.bin.mp3', 'wb').write(blob); json.dump(idx, open(f + '.json', 'w'), separators=(',', ':'))
