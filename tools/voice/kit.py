# python3 kit.py <model.onnx> <voices.bin> <onnxruntime-web dist folder> : fills voicekit/ (the optional download that says typed names) and writes its list with sizes and fingerprints into game/js/kit.js
import sys, os, gzip, hashlib, json, shutil, numpy as np
from kokoro_onnx.tokenizer import Tokenizer
M, V, O = sys.argv[1:4]; R = os.path.dirname(os.path.abspath(__file__)) + '/../../'; K = R + 'voicekit/'; os.makedirs(K, exist_ok=True); PART = 24 << 20
for f in os.listdir(K):
    if f.startswith('voice-'): os.remove(K + f)
b = open(M, 'rb').read(); n = 0
for i in range(0, len(b), PART): n += 1; open(K + f'voice-{n}.bin', 'wb').write(b[i:i + PART])
open(K + 'engine.wasm.gz', 'wb').write(gzip.compress(open(O + '/ort-wasm-simd-threaded.wasm', 'rb').read(), 9, mtime=0))
for f in ('ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs'): shutil.copy(O + '/' + f, R + 'game/js/lib/' + f.replace('.min', '').replace('.mjs', '.js'))
W, v, S = {}, np.load(V), []
for l in open(R + 'tools/voice/lines.txt'):
    if l[0] == '@':
        n, q, s = l[1:].split('|')[0].split()
        if n not in ('announcer', 'boogey', 'grunt', 'grunt2'): W[n] = [len(S), float(s)]; S.append(v[q][:64, 0].astype('<f4'))
open(K + 'styles.bin', 'wb').write(np.stack(S).tobytes())
L = [[f, os.path.getsize(K + f), hashlib.sha256(open(K + f, 'rb').read()).hexdigest()] for f in sorted(os.listdir(K)) if f.endswith(('.bin', '.gz'))]
used = {c: i for c, i in Tokenizer().vocab.items() if c in "ɑːæʌəɔaʊɪɛɜɚeioubʃdðfɡhʒkltmnŋpɹsθvwjzˈˌ !,"}
open(R + 'game/js/kit.js', 'w').write('// written by tools/voice/kit.py: what the optional voice download consists of, and what it needs to know about the voices\nexport const KIT = ' + json.dumps(dict(model=len(b), files=L, voices=W, sounds=used), ensure_ascii=False, separators=(',', ':')) + ';\n'); print(round(sum(x[1] for x in L) / 1e6, 1), 'MB', len(L), 'files')
