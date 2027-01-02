# Takes lines out of the game that are no longer in lines.txt, then records the new ones: python swap.py <model.onnx> <voices.bin> <out dir> <name>...
# The old recordings stay in the sound file, nothing points at them any more, so every other line keeps its place.
import sys, json, os, subprocess
here = os.path.dirname(os.path.abspath(__file__)); M, VB, OUT = sys.argv[1:4]; keep, cur = {}, None
for l in open(here + '/lines.txt'):
    l = l.strip()
    if not l or l.startswith('//'): continue
    if l[0] == '@': cur = keep[l[1:].split()[0]] = {}; continue
    k, t = l.split(':', 1); cur[k] = [q.strip() for q in t.split('|')]
for n in sys.argv[4:]:
    f = f'{OUT}/{n}.json'; d = json.load(open(f)); out = 0
    for k in d:
        if k.startswith('n:'): continue
        L = [q for q in d[k] if q[3] in keep[n].get(k, [])]; out += len(d[k]) - len(L); d[k] = L
    json.dump(d, open(f, 'w'), separators=(',', ':')); print(n, 'out', out, flush=True); subprocess.run([sys.executable, here + '/add.py', M, VB, OUT, n], check=True)
