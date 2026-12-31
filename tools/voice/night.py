# The people of the Zombies story. Their lines are the ones in game/js/sim/deaddata.js: python night.py <model.onnx> <voices.bin> <out dir>
import sys, json, os, subprocess
a = sys.argv[:]; sys.argv = a[:4] + ['-']; here = os.path.dirname(os.path.abspath(__file__)); exec(open(here + '/make.py').read())
WHO = {'radio': ('am_michael', 1.02, 1), 'dell': ('am_onyx', .94, 1), 'moss': ('am_puck', 1.06, 1), 'tibb': ('af_kore', 1.04, 1), 'hask': ('bm_lewis', .92, 1), 'orrin': ('bm_george', 1.02, 1), 'keys': ('bm_daniel', .9, .86)}
T = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"import {{ TALK }} from '{here}/../../game/js/sim/deaddata.js'; console.log(JSON.stringify(Object.values(TALK).flat()))"], capture_output=True, text=True, check=True).stdout)
idx, blob, long = {}, b'', []
for who, t in T:
    if who not in WHO: continue
    v, s, p = WHO[who]; x = say(t, v, s / p if p != 1 else s)
    if p != 1: n = int(len(x) / p); x = np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)
    x = radio(x) if who == 'radio' else clean(x, False); d = mp3(x, '48k'); idx[t] = [[len(blob), len(d), round(len(x) / SR, 2), t]]; blob += d; long.append((round(len(x) / SR - (1.1 + len(t) * .058), 2), who, t[:40]))
open(f'{OUT}/night.bin.mp3', 'wb').write(blob); json.dump(idx, open(f'{OUT}/night.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(len(idx), len(blob) // 1024, 'KB', sorted(long)[-6:])
