# python3 spell.py cmudict.dict out.txt.gz : the pronunciation list for typed names, and next to it what each letter usually sounds like in its surroundings, learned from that list, for words that are not on it
import sys, re, gzip, math, random
from collections import defaultdict, Counter
IPA = dict(AA='ɑː', AE='æ', AH='ʌ', AO='ɔː', AW='aʊ', AY='aɪ', EH='ɛ', ER='ɜː', EY='eɪ', IH='ɪ', IY='iː', OW='oʊ', OY='ɔɪ', UH='ʊ', UW='uː', B='b', CH='tʃ', D='d', DH='ð', F='f', G='ɡ', HH='h', JH='dʒ', K='k', L='l', M='m', N='n', NG='ŋ', P='p', R='ɹ', S='s', SH='ʃ', T='t', TH='θ', V='v', W='w', Y='j', Z='z', ZH='ʒ')
KEY = {p: chr(65 + i) if i < 26 else chr(97 + i - 26) for i, p in enumerate(IPA)}  # one letter for each sound, stress as 1 or 2 after it
D = {}
for l in open(sys.argv[1], encoding='utf8'):
    w, *p = l.split('#')[0].split()
    if re.fullmatch(r"[a-z']+", w) and w not in D: D[w.replace("'", '')] = [KEY[q.rstrip('012')] + (q[-1] if q[-1] in '12' else '') for q in p]
words = sorted(D); random.Random(3).shuffle(words); test = set(words[:4000]); train = [w for w in words if w not in test and 2 < len(w) < 16]
# which letter makes which sounds: each letter makes 0, 1 or 2 of them. Start from nothing and let the counts settle
def align(w, p, S):
    n, m = len(w), len(p); B = [[-1e9] * (m + 1) for _ in range(n + 1)]; F = [[0] * (m + 1) for _ in range(n + 1)]; B[0][0] = 0
    for i in range(n):
        for j in range(m + 1):
            if B[i][j] < -1e8: continue
            for k in (0, 1, 2):
                if j + k > m: break
                v = B[i][j] + S(w[i], ' '.join(q[0] for q in p[j:j + k]))
                if v > B[i + 1][j + k]: B[i + 1][j + k] = v; F[i + 1][j + k] = k
    if B[n][m] < -1e8: return None
    o = []; j = m
    for i in range(n, 0, -1): k = F[i][j]; o.append(p[j - k:j]); j -= k
    return o[::-1]
C = defaultdict(Counter)
for w in train:
    p = [q[0] for q in D[w]]; n, m = len(w), len(p)
    for i, c in enumerate(w):
        for j, q in enumerate(p):
            if abs(i / n - j / m) < .25: C[c][q] += 1
        C[c][''] += .6
for it in range(5):
    T = {c: sum(v.values()) for c, v in C.items()}; S = lambda c, x: math.log((C[c][x] + .02) / (T[c] + 1)) - (1.5 if it == 0 and ' ' in x else 0); N = defaultdict(Counter); A = {}
    for w in train:
        a = align(w, D[w], S)
        if a: A[w] = a; [N[c].update([' '.join(q[0] for q in x)]) for c, x in zip(w, a)]
    C = N
# contexts from wide to narrow: letters after count more than letters before
CTX = [(3, 3), (2, 3), (2, 2), (1, 3), (1, 2), (2, 1), (1, 1), (0, 2), (0, 1), (1, 0), (0, 0)]; T = [defaultdict(Counter) for _ in CTX]
for w, a in A.items():
    s = '___' + w + '___'
    for i, x in enumerate(a):
        for t, (l, r) in enumerate(CTX): T[t][s[i + 3 - l:i + 3] + '.' + s[i + 3:i + 4 + r]][''.join(x)] += 1
R = {}
def look(s, i, upto=0):
    for t in range(upto, len(CTX)):
        l, r = CTX[t]; k = s[i - l:i] + '.' + s[i:i + 1 + r]
        if k in R: return R[k]
    return ''
for t in range(len(CTX) - 1, -1, -1):  # keep a wide context only where it says something the narrow one does not
    l, r = CTX[t]
    for k, c in T[t].items():
        x, n = c.most_common(1)[0]; tot = sum(c.values())
        if t < len(CTX) - 1 and (n < 3 or n / tot < .5): continue
        s = '_' * (3 - l) + k.replace('.', '') + '_' * (3 - r); q = k.index('.')
        full = '\0' * (3 - q) + k[:q] + k[q + 1:] + '\0' * 3
        if look(full, 3, t + 1) != x: R[k] = x
def guess(w):
    s = '___' + w + '___'; return re.findall(r'[A-Za-z][12]?', ''.join(look(s, i + 3) for i in range(len(w))))
ok = same = 0
for w in test:
    g = guess(w); d = D[w]; ok += [q[0] for q in g] == [q[0] for q in d]; same += g == d
print('rules', len(R), 'words right', round(ok / len(test), 3), 'stress too', round(same / len(test), 3)); print({w: ' '.join(guess(w)) for w in ('garpnewgate', 'xander', 'zorblax', 'kitsune')})
t = '\n'.join(k + ' ' + v for k, v in IPA.items()); t = ' '.join(KEY[p] + v for p, v in IPA.items()) + '\n' + ' '.join(w + '=' + ''.join(D[w]) for w in sorted(D)) + '\n' + ' '.join(k + '=' + v for k, v in sorted(R.items()))
open(sys.argv[2], 'wb').write(gzip.compress(t.encode(), 9, mtime=0)); print(len(D), 'words', round(len(gzip.compress(t.encode(), 9)) / 1024), 'KB')
