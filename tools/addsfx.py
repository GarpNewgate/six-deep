# Adds finished recordings to the sound pack without touching the others: python tools/addsfx.py name=file.wav[:gain dB] ...
import sys, json, subprocess, os
P = os.path.join(os.path.dirname(__file__), '../game/assets/sfx/sfx'); idx = json.load(open(P + '.json')); raw = open(P + '.bin.mp3', 'rb').read(); new = {}
for a in sys.argv[1:]:
    n, f = a.split('=', 1); g = '0'
    if ':' in f: f, g = f.rsplit(':', 1)
    d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True, check=True).stdout)
    pk = subprocess.run(['ffmpeg', '-i', f, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr; m = float(pk.split('max_volume:')[1].split('dB')[0])
    new[n] = (d, subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-af', f'volume={-1 - m + float(g)}dB', '-ac', '1', '-ar', '44100', '-b:a', '64k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], stdout=subprocess.PIPE, check=True).stdout)
out, blob = {}, b''
for n, e in idx.items():
    if n not in new: out[n] = [len(blob), e[1], e[2]]; blob += raw[e[0]:e[0] + e[1]]
for n, (d, b) in new.items(): out[n] = [len(blob), len(b), round(d, 3)]; blob += b
open(P + '.bin.mp3', 'wb').write(blob); json.dump(out, open(P + '.json', 'w'), separators=(',', ':')); print(len(out), len(blob) // 1024, 'KB')
