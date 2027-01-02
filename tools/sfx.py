# Builds every sound effect and the music from scratch (numpy/scipy). usage: python tools/sfx.py <out dir> [part i of n]
import sys, io, json, subprocess, numpy as np, zlib
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR = 44100; OUT = sys.argv[1]; R = np.random.default_rng(1)
def seed(n): global R; R = np.random.default_rng(zlib.crc32(n.encode()))
T = lambda d: np.arange(int(d * SR)) / SR
nz = lambda d: R.normal(size=int(d * SR))
def bp(x, lo, hi, n=2): return sosfilt(butter(n, [max(20, lo), min(hi, 21000)], 'band', fs=SR, output='sos'), x)
def lp(x, f, n=2): return sosfilt(butter(n, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, n=2): return sosfilt(butter(n, f, 'high', fs=SR, output='sos'), x)
ex = lambda d, k: np.exp(-T(d) / k)
def mix(*L):
    n = max(int(o * SR) + len(x) for o, x in L); y = np.zeros(n)
    for o, x in L: i = int(o * SR); y[i:i + len(x)] += x
    return y
def norm(x, p=.9): return x / max(1e-9, np.abs(x).max()) * p
def fade(x, a=.001, b=.01): n, m = int(a * SR), int(b * SR); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x
def ring(d, fs, k, a=None): t = T(d); return sum((a[i] if a else 1 / (1 + i)) * np.sin(2 * np.pi * f * t + R.uniform(0, 6)) * np.exp(-t / (k / (1 + i * .35))) for i, f in enumerate(fs))
def click(f=2600, k=.006, d=.05, n=.5): j = R.uniform(.94, 1.06); return ring(d, [f * j, f * 1.51 * j, f * 2.3 * j, f * 3.17 * j], k) * .5 + bp(nz(d), f * .7, f * 3) * ex(d, k * .6) * n
def sweep(d, a, b, k, c=.02): t = T(d); f = b + (a - b) * np.exp(-t / c); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / k)
def room(x, d=.5, k=.13, lo=200, hi=5000, g=.25): h = bp(nz(d), lo, hi) * ex(d, k); h /= np.sqrt((h ** 2).sum()); return mix((0, x), (.006, fftconvolve(x, h) * g))
S = {}
def sfx(name, x, p=.9, br=80): S[name] = (norm(fade(np.asarray(x, float)), p), br)

def gun(crack, ck, body, bk, lo, hi, th, tk, f0, tail, tl, mech, drive):
    d = .16 + tl; x = mix((0, hp(nz(.05), 1800) * ex(.05, ck) * crack), (0, bp(nz(.35), lo, hi) * ex(.35, bk) * body), (0, sweep(.3, f0 * 3.2, f0, tk, .012) * th), (.0, bp(nz(d), 220, 2600) * ex(d, tl * .36) * tail * .35)); x = np.tanh(x * drive) / np.tanh(drive)
    for o, g, f in ((.021, .16, 3300), (.047, .12, 2500), (.071, .07, 4100)): x = mix((0, x), (o, click(f, .005, .04) * g * mech))
    for o, g in ((.038, .2), (.064, .15), (.107, .1), (.17, .07)): x = mix((0, x), (o, lp(x[:int(.12 * SR)], 2400) * g * tail))
    return x
C = dict(Assault=(1.0, .0042, .85, .034, 180, 2300, .95, .055, 62, .5, .42, 1, 2.6), SMG=(.95, .0034, .75, .024, 260, 3000, .6, .038, 84, .4, .3, 1.1, 2.3), LMG=(1.0, .0048, 1.0, .042, 140, 2000, 1.15, .07, 54, .55, .5, 1.1, 3), Marksman=(1.1, .005, .95, .05, 150, 2000, 1.15, .075, 52, .7, .65, .9, 3), Sniper=(1.3, .007, 1.1, .075, 100, 1700, 1.4, .12, 42, 1.0, 1.2, .7, 3.6), Shotgun=(1.0, .006, 1.25, .075, 110, 1500, 1.4, .1, 46, .7, .6, .5, 3.6), Sidearm=(1.05, .0032, .7, .024, 300, 3300, .55, .04, 92, .4, .28, 1, 2.3))
G = dict(sc2010='Assault', sa805='Assault', ak12='Assault', fad='Assault', r5='Assault', msbs='Assault', arx='Assault', longhorn='Assault', bizon='SMG', cbj='SMG', vector='SMG', vepr='SMG', mtar='SMG', ameli='LMG', m27='LMG', lsat='LMG', chainsaw='LMG', mr28='Marksman', mk14='Marksman', ia2='Marksman', svu='Marksman', usr='Sniper', l115='Sniper', lynx='Sniper', longhorn2='Sniper', bulldog='Shotgun', fp6='Shotgun', mts='Shotgun', tac12='Shotgun', m9='Sidearm', p226='Sidearm', grach='Sidearm', mag44='Marksman', pdw='SMG')
for g, c in G.items():
    seed(g); p = np.array(C[c], float); j = R.uniform(.86, 1.16, len(p)); j[7] = R.uniform(.9, 1.1); p *= j; p[4] = max(80, p[4]); sfx('g_' + g, gun(*p), .92, 96)
for c in C: seed('q' + c); p = np.array(C[c], float); x = mix((0, bp(nz(.18), 350, 2600) * ex(.18, .02) * .9), (0, sweep(.16, 240, 90, .03) * .6), (.008, click(3000, .006, .05) * .5), (.03, click(2300, .006, .05) * .45)); sfx('q_' + c, room(np.tanh(x * 1.6), .25, .05, 300, 3000, .2), .55)
for n, tl, hi in (('far_s', .9, 1100), ('far_l', 1.6, 800)):
    seed(n); d = tl * 1.4; x = mix((0, bp(nz(.1), 120, hi) * ex(.1, .03)), (0, sweep(.3, 130, 48, .09) * .9), (.05, bp(nz(d), 90, hi * .8) * ex(d, tl * .34) * .5), (.16, bp(nz(d * .8), 90, hi * .6) * ex(d * .8, tl * .3) * .35)); sfx(n, x, .85)
for n, k in (('nade40', 1), ('stick40', 1.1), ('rocket', .7)): seed(n); sfx('g_' + n, mix((0, sweep(.3, 320 * k, 70, .07) * 1), (0, bp(nz(.3), 120, 1500) * ex(.3, .06)), (.02, bp(nz(1.1), 300, 2500) * ex(1.1, .3) * (.7 if n == 'rocket' else .08))), .9)
seed('blaster'); sfx('g_blaster', room(np.tanh(mix((0, sweep(.32, 2600, 260, .07, .05) * 1.1), (0, sweep(.3, 1500, 170, .09, .06) * .8), (0, bp(nz(.09), 900, 5200) * ex(.09, .014) * .9), (.0, sweep(.2, 190, 60, .05, .03) * .8), (.05, bp(nz(.4), 300, 1800) * ex(.4, .1) * .12)) * 1.5), .5, .12, 300, 4200, .22), .85, 96)
for g, c in dict(p90='SMG', pdw57='SMG', thompson='LMG', lever='Marksman', musket='Sniper', saa='Marksman', dbarrel='Shotgun').items(): seed(g); p = np.array(C[c], float); j = R.uniform(.86, 1.16, len(p)); p *= j; p[4] = max(80, p[4]); sfx('g_' + g, gun(*p), .92, 96)
seed('m16'); sfx('g_m16', gun(1.25, .0038, .9, .03, 260, 3100, .8, .05, 70, .55, .46, 1.15, 2.5), .92, 96) # light and sharp, with a long tail
seed('m653'); sfx('g_m653', gun(1.15, .0034, 1, .024, 300, 3600, .85, .045, 76, .5, .36, 1.25, 2.1), .92, 96) # the same voice, cut short
seed('rk47'); sfx('g_rk47', gun(1.35, .0052, .82, .04, 190, 2300, 1, .07, 58, .8, .5, .95, 2.4), .95, 96) # deep, with a clatter in it
seed('fal'); sfx('g_fal', gun(1.55, .0048, 1, .045, 180, 2900, 1.05, .08, 54, .85, .66, 1, 2.8), .96, 96)
seed('mp5'); sfx('g_mp5', gun(.85, .0034, .72, .024, 420, 3000, .8, .035, 92, .42, .24, 1.1, 1.5), .85, 96)
seed('m37'); sfx('g_m37', gun(1.5, .006, .8, .06, 110, 1900, 1.3, .1, 48, 1.15, .6, .85, 2.3), .97, 96)
seed('m60'); sfx('g_m60', gun(1.5, .005, .9, .05, 160, 2400, 1.1, .085, 52, .95, .6, .92, 2.6), .96, 96)
seed('m21'); sfx('g_m21', gun(1.6, .0044, 1.1, .042, 200, 3200, .95, .08, 56, .8, .75, 1.05, 3), .96, 96)
seed('svd'); sfx('g_svd', gun(1.7, .0046, 1.15, .046, 190, 3400, 1, .085, 52, .9, .8, 1.02, 3.1), .97, 96)
# --- handling
seed('hand'); cloth = lambda d, k=1: bp(nz(d), 500, 4200, 1) * np.sin(np.pi * np.clip(T(d) / d, 0, 1)) ** 2 * k
sfx('magout', mix((0, click(1500, .009, .08)), (.03, cloth(.12, .12)), (.05, click(900, .012, .08) * .6)), .6); sfx('magin', mix((0, cloth(.06, .1)), (.05, click(1100, .012, .1) * .8), (.085, click(1900, .01, .1) * 1.3), (.085, sweep(.1, 260, 120, .03) * .8)), .7)
sfx('boltb', mix((0, click(2100, .009, .09)), (.0, cloth(.09, .16))), .6); sfx('boltf', mix((0, click(1700, .011, .1) * 1.3), (.012, click(2900, .008, .08)), (0, sweep(.08, 300, 140, .02) * .6)), .7); sfx('pump', mix((0, click(1300, .012, .1)), (.0, cloth(.12, .3)), (.17, click(1000, .014, .12) * 1.2), (.17, cloth(.1, .2)), (.19, click(2000, .008, .08))), .7); sfx('bolt', mix((0, click(2400, .008, .07)), (.12, click(1500, .01, .09)), (.12, cloth(.12, .2)), (.34, click(1300, .012, .1) * 1.2), (.46, click(2500, .008, .08))), .65)
sfx('shell', mix((0, click(1600, .009, .07) * .7), (.05, click(950, .012, .09))), .5); sfx('cyl', mix(*[(i * .035, click(2900, .004, .03) * (.5 + .1 * i)) for i in range(5)], (.2, click(1500, .012, .1))), .5); sfx('dry', click(2800, .006, .05), .4); sfx('swap', mix((0, cloth(.2, .3)), (.14, click(1700, .008, .07) * .5)), .4); sfx('alt', mix((0, click(1500, .01, .08)), (.1, cloth(.2, .25)), (.3, click(1100, .013, .1) * 1.1), (.42, click(2200, .009, .09) * 1.3), (.42, sweep(.1, 280, 120, .03))), .7); sfx('adsin', mix((0, cloth(.12, .3)), (.07, click(2500, .004, .04) * .25)), .25); sfx('adsout', cloth(.13, .3), .2); sfx('casing', mix((0, ring(.16, [5200, 7400, 9100], .03)), (.09, ring(.1, [5600, 7900], .02) * .5), (.15, ring(.08, [6000, 8300], .015) * .3)), .25)
sfx('pin', mix((0, click(3600, .008, .06)), (.12, ring(.18, [3900, 6100], .05) * .6)), .4); sfx('throw', bp(nz(.24), 300, 1800) * np.sin(np.pi * T(.24) / .24) ** 2, .35); sfx('bounce', mix((0, click(1700, .012, .1)), (0, sweep(.08, 260, 130, .02))), .5); sfx('stick', mix((0, click(900, .015, .1)), (.0, cloth(.05, .6)), (.12, ring(.07, [2100], .03) * .8), (.24, ring(.07, [2100], .03) * .8)), .5)
sfx('swing', bp(nz(.26), 250, 1600) * np.sin(np.pi * T(.26) / .26) ** 3, .5); sfx('stab', mix((0, sweep(.12, 220, 70, .04)), (0, bp(nz(.14), 300, 2400) * ex(.14, .03) * .8), (.02, bp(nz(.18), 1500, 6000) * ex(.18, .04) * .25)), .75); sfx('scrape', mix((0, click(3100, .02, .2)), (0, bp(nz(.15), 2000, 8000) * ex(.15, .03) * .5)), .45)
# --- feet
ST = dict(concrete=(90, 1500, .018, .6), sand=(400, 3800, .05, .25), metal=(200, 2600, .02, .7), wood=(110, 900, .028, .9), snow=(700, 5200, .06, .18), grass=(900, 5000, .05, .2), tile=(160, 2600, .014, .6), carpet=(80, 600, .026, .5))
for n, (lo, hi, k, th) in ST.items():
    for i in range(3):
        seed(n + str(i)); a = R.uniform(.85, 1.15); x = mix((0, bp(nz(.2), lo * a, hi * a) * ex(.2, k)), (0, sweep(.12, 170 * a, 65, .025) * th), (.045 * a, bp(nz(.16), lo * 1.4, hi * 1.2) * ex(.16, k * .8) * .55))
        if n == 'metal': x = mix((0, x), (0, ring(.25, [340 * a, 790 * a, 1270 * a, 2100 * a], .06) * .35))
        if n in ('snow', 'sand', 'grass'): x = mix((0, x), (.02, hp(R.normal(size=int(.12 * SR)) * (R.random(int(.12 * SR)) > .93), 900) * ex(.12, .04) * 1.6))
        sfx(f's_{n}{i}', x, .5, 64)
seed('cqc'); sfx('thump', mix((0, sweep(.16, 190, 55, .04)), (0, bp(nz(.09), 500, 3200) * ex(.09, .012) * .9), (.004, lp(nz(.14), 700) * ex(.14, .03) * 1.4)), .85); sfx('grab', mix((0, cloth(.16, .8)), (.05, sweep(.1, 160, 80, .03) * .8), (.07, bp(nz(.12), 900, 4200) * ex(.12, .03) * .4)), .7)
sfx('blade', mix((0, bp(nz(.3), 1200, 7500) * np.sin(np.pi * T(.3) / .3) ** 4 * .8), (.05, ring(.5, [2350, 3710, 5230], .16) * .16)), .6)
sfx('bodyfall', mix((0, sweep(.3, 120, 38, .08)), (0, bp(nz(.3), 90, 1100) * ex(.3, .06) * .9), (.05, cloth(.2, .5)), (.13, bp(nz(.16), 120, 900) * ex(.16, .04) * .5), (.02, click(1500, .02, .15) * .18)), .85); sfx('slam', mix((0, sweep(.4, 150, 34, .1) * 1.2), (0, bp(nz(.4), 80, 2600) * ex(.4, .05)), (.0, click(900, .03, .2) * .3), (.09, bp(nz(.4), 700, 5000) * ex(.4, .1) * .16), (.34, sweep(.18, 110, 45, .05) * .5), (.34, cloth(.2, .4))), .95)
seed('land'); sfx('land', mix((0, sweep(.2, 150, 45, .05)), (0, bp(nz(.2), 100, 1400) * ex(.2, .04) * .6), (.03, cloth(.12, .2))), .6); sfx('slide', bp(nz(.75), 300, 2400) * np.minimum(1, T(.75) * 20) * ex(.75, .3), .5); sfx('mantle', mix((0, cloth(.22, .5)), (.1, sweep(.12, 160, 70, .03))), .45); sfx('cloth', cloth(.16, .4), .3)
# --- hits
seed('imp'); sfx('i_concrete', mix((0, hp(nz(.08), 1500) * ex(.08, .006)), (0, bp(nz(.2), 300, 2600) * ex(.2, .03) * .7), (.03, hp(nz(.2) * (R.random(int(.2 * SR)) > .97), 1200) * ex(.2, .07) * 2)), .5); sfx('i_metal', mix((0, ring(.4, [1240, 2170, 3380, 5210], .09)), (0, hp(nz(.05), 2500) * ex(.05, .004) * 1.2)), .5); sfx('i_wood', mix((0, bp(nz(.12), 250, 1700) * ex(.12, .014)), (0, ring(.12, [410, 730], .025))), .5); sfx('i_dirt', mix((0, bp(nz(.18), 150, 1300) * ex(.18, .03)), (0, sweep(.1, 180, 70, .03))), .5); sfx('i_flesh', mix((0, bp(nz(.12), 200, 1500) * ex(.12, .02)), (0, sweep(.12, 250, 80, .03))), .55)
for i in range(3): seed('wz' + str(i)); d = .16 + i * .04; t = T(d); sfx(f'whizz{i}', mix((0, hp(nz(.02), 2500) * ex(.02, .002) * 1.4), (0, bp(nz(d), 900, 5200) * np.sin(np.pi * t / d) ** 2 * .6)), .55, 64)
for i in range(2): seed('ric' + str(i)); d = .5; t = T(d); f = (3200 - i * 700) * np.exp(-t * 1.9); sfx(f'ric{i}', np.sin(2 * np.pi * np.cumsum(f) / SR + 2 * np.sin(2 * np.pi * 31 * t)) * ex(d, .12), .3, 64)
seed('boom'); sfx('boom', np.tanh(mix((0, hp(nz(.06), 1200) * ex(.06, .008) * 1.1), (0, bp(nz(1.3), 40, 900) * ex(1.3, .2) * 1.6), (0, sweep(1.1, 150, 32, .28, .05) * 1.6), (.09, bp(nz(2), 60, 700) * ex(2, .5) * .5), (.25, hp(nz(1.2) * (R.random(int(1.2 * SR)) > .985), 700) * ex(1.2, .4) * .8)) * 2), .95, 96)
sfx('flashb', mix((0, np.tanh(mix((0, hp(nz(.2), 1500) * ex(.2, .012)), (0, bp(nz(.4), 200, 3000) * ex(.4, .05))) * 3)), (.02, sweep(.3, 190, 60, .08))), .9); sfx('ringing', np.sin(2 * np.pi * 3950 * T(3.4)) * ex(3.4, 1.1) * np.minimum(1, T(3.4) * 40), .32); sfx('hiss', bp(nz(3), 1800, 7500) * ex(3, 1.2) * np.minimum(1, T(3) * 15), .35)
# --- game feedback
tone = lambda f, d, k, h=(1, .3, .1): sum(a * np.sin(2 * np.pi * f * (i + 1) * T(d)) for i, a in enumerate(h)) * ex(d, k)
seed('ui'); sfx('hit', mix((0, click(2300, .008, .05) * .9), (0, tone(1150, .06, .012) * .7)), .5, 64); sfx('head', mix((0, click(3300, .01, .07)), (0, ring(.2, [2650, 3980], .05) * .8)), .5, 64); sfx('kill', mix((0, sweep(.14, 330, 90, .04)), (0, click(1500, .012, .09) * .8), (.055, ring(.24, [1320, 1980], .07) * .45)), .6); sfx('medal', mix((0, ring(.5, [880, 1760, 2640], .14)), (.07, ring(.5, [1318, 2636], .16) * .8)), .32); sfx('uimove', click(1900, .003, .03) * .5, .16, 64); sfx('uiok', mix((0, click(1300, .008, .06)), (0, tone(520, .1, .03) * .5), (.03, tone(780, .12, .04) * .4)), .32, 64); sfx('uiback', mix((0, click(1000, .008, .06)), (0, tone(420, .1, .03) * .5), (.03, tone(300, .12, .04) * .4)), .3, 64); sfx('uino', mix((0, tone(170, .12, .06, (1, .6, .4))), (.09, tone(150, .14, .06, (1, .6, .4)))), .3, 64)
sfx('streak', mix(*[(i * .085, ring(.4, [f, f * 2], .13)) for i, f in enumerate((523, 659, 784))]), .4); sfx('tick', mix((0, click(2100, .004, .03)), (0, tone(900, .05, .012) * .5)), .3, 64); sfx('beep', tone(1880, .11, .06, (1, .15)) * np.minimum(1, T(.11) * 300), .5, 64); sfx('cap', mix((0, tone(392, .25, .09)), (.09, tone(587, .4, .14))), .35); sfx('tag', mix((0, ring(.35, [2090, 3135, 4180], .08)), (.05, ring(.35, [2790, 4180], .1))), .35); sfx('heart', mix((0, sweep(.2, 95, 42, .06)), (.19, sweep(.22, 80, 38, .06) * .75)), .8); sfx('horn', np.tanh(mix((0, sum(np.sin(2 * np.pi * f * T(1.5) + 1.5 * np.sin(2 * np.pi * f * T(1.5))) for f in (55, 82.4, 110)) * np.minimum(1, T(1.5) * 12) * ex(1.5, .6)), (0, sweep(.6, 120, 36, .2) * 2)) * .8), .7); sfx('variant', click(1500, .01, .08), .4); sfx('revive', mix(*[(i * .07, tone(f, .35, .12)) for i, f in enumerate((440, 554, 659))]), .35)
# --- machines and dog
seed('helo'); d = 2.0; t = T(d); sfx('helo', np.tanh((bp(nz(d), 60, 900) * (.18 + .9 * np.clip(np.sin(2 * np.pi * 11 * t), 0, 1) ** 3) + sum(np.sin(2 * np.pi * f * t) for f in (55, 88, 132)) * .12) * 1.6), .7, 80); d = 4.6; t = T(d); e = np.exp(-((t - 1.55) / .75) ** 2); sfx('jet', (bp(nz(d), 80, 2600) * e * 1.3 + np.sin(2 * np.pi * np.cumsum(np.where(t < 1.55, 720, 720 - 420 * np.clip((t - 1.55) * 2, 0, 1))) / SR) * e * .12), .9); sfx('minigun', np.tanh(mix((0, hp(nz(.05), 1200) * ex(.05, .005)), (0, bp(nz(.14), 150, 1600) * ex(.14, .03) * 1.2), (0, sweep(.12, 180, 60, .04))) * 2), .7)
def bark(p): d = .2; t = T(d); f = p * (1 + .5 * np.sin(np.pi * t / d)); s = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * .6 + nz(d) * .5; return (bp(s, 450, 1500) + bp(s, 1700, 2800) * .5) * np.sin(np.pi * t / d) ** .7
sfx('bark', mix((0, bark(210)), (.27, bark(230))), .8); d = .9; t = T(d); s = np.sign(np.sin(2 * np.pi * np.cumsum(82 + 9 * np.sin(2 * np.pi * 23 * t)) / SR)) + nz(d) * .6; sfx('growl', bp(s, 180, 900) * np.sin(np.pi * t / d) ** .6 * (.7 + .3 * np.sin(2 * np.pi * 27 * t)), .6); sfx('bite', mix((0, bark(180) * 1.0), (.1, bp(nz(.2), 300, 2500) * ex(.2, .05))), .8)
# --- ambience, crossfaded by the player
def wind(d, lo, hi, dep, sp): t = T(d); m = .6 + dep * np.interp(t, np.linspace(0, d, int(d * sp)), R.normal(size=int(d * sp)) * .5); a = bp(nz(d), lo, hi, 1); b = bp(nz(d), lo * 2.5, hi * 1.8, 1); return a * np.clip(m, .1, 2) + b * np.clip(m - .5, 0, 1) * .5
for n, a in (('desert', (110, 520, .5, .5)), ('snow', (160, 900, .7, .7)), ('city', (90, 420, .35, .4))): seed('a' + n); x = wind(12, *a); sfx('a_' + n, x if n != 'city' else mix((0, x), *[(R.uniform(0, 11.5), ring(.09, [R.uniform(900, 2300)], .03) * R.uniform(.05, .3) * np.std(x) * 5) for _ in range(40)]), .4, 56)
seed('amill'); t = T(12); sfx('a_mill', lp(nz(12), 260) * .5 + sum(np.sin(2 * np.pi * f * t + R.uniform(0, 6)) * a for f, a in ((50, .16), (100, .1), (150.4, .05), (301, .02))) * (1 + .2 * np.sin(t * .9)), .4, 56); seed('anight'); x = wind(12, 90, 420, .4, .4); t = T(12); cr = sum(np.sin(2 * np.pi * f * t) * (np.sin(2 * np.pi * r * t + p) > .3) * (np.sin(2 * np.pi * q * t + p) > 0) for f, r, q, p in ((4350, 28, .8, 0), (4720, 33, .63, 2), (3980, 25, .41, 4))); sfx('a_night', norm(x) + lp(cr, 6000) * .035, .35, 56)
# --- music: brooding, slow, percussive
def pad(f, d, det=.004, cut=900): t = T(d); s = sum(((f * m * t + R.random()) % 1) * 2 - 1 for m in (1, 1 + det, 1 - det, .5)); e = np.minimum(1, t / (d * .3)) * np.minimum(1, (d - t) / (d * .35)); return lp(s, cut) * e * .16
def drum(big=1): return np.tanh(mix((0, sweep(.9, 130, 44, .24 * big, .03) * 1.6), (0, bp(nz(.3), 90, 900) * ex(.3, .05) * .7)))
def pluck(f, d=1.1): t = T(d); return (np.sin(2 * np.pi * f * t + 2.2 * ex(d, .1) * np.sin(2 * np.pi * f * 2 * t)) * ex(d, .3)) * .3
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
def score(chords, bar, arp, hits, seedn, cut=900, tick=True):
    seed(seedn); L = []
    for b, ch in enumerate(chords):
        o = b * bar
        for n in ch: L.append((o, pad(hz(n), bar * 1.35, .004, cut)))
        for q in hits: L.append((o + q * bar, drum() * (.9 if q == 0 else .55)))
        for k, i in enumerate(arp):
            if i is not None and b >= 2: L.append((o + k * bar / len(arp), pluck(hz(ch[i % len(ch)] + 24)) * (.5 if k % 4 else .8)))
        if tick and b >= 4: [L.append((o + k * bar / 16, hp(nz(.03), 6000) * ex(.03, .008) * (.12 if k % 4 else .22))) for k in range(16)]
    return mix(*L)
bar = 3.2; prog = [(38, 45, 53), (38, 46, 53), (36, 43, 51), (33, 45, 52), (38, 45, 53), (41, 48, 53), (34, 46, 53), (33, 45, 49)]; x = score(prog * 2, bar, [0, None, 1, 2, None, 1, 0, 2], [0, .375, .625], 'menu'); sfx('m_menu', np.tanh(room(x, 1.6, .5, 200, 4000, .3) * .9), .75, 112)
seed('win'); x = mix((0, drum(1.2)), *[(0, pad(hz(n), 5.5, .004, 1800) * 1.4) for n in (38, 50, 57, 62)], *[(1.1, pad(hz(n), 5.2, .004, 2200) * 1.5) for n in (41, 53, 60, 65)], (1.1, drum()), *[(2.2, pad(hz(n), 5.5, .004, 2600) * 1.7) for n in (43, 55, 62, 67, 71)], (2.2, drum(1.3)), (1.65, drum(.7) * .6), (1.9, drum(.7) * .7)); sfx('m_win', np.tanh(room(x, 1.8, .6, 200, 5000, .35)), .8, 112); seed('lose'); x = mix((0, drum(1.4)), *[(0, pad(hz(n), 6.5, .006, 700) * 1.6) for n in (38, 41, 45, 50)], *[(2.2, pad(hz(n), 6, .006, 600) * 1.6) for n in (34, 41, 46)], (2.2, drum(1.2) * .7)); sfx('m_lose', np.tanh(room(x, 1.8, .7, 150, 2500, .35)), .75, 112)
seed('tense'); x = score([(38, 39, 45), (38, 39, 44)] * 4, 4.0, [None], [0], 'boo', 500, False); t = np.arange(len(x)) / SR; x = x * .8 + sosfilt(butter(2, [1500, 5000], 'band', fs=SR, output='sos'), R.normal(size=len(x))) * .02 * (1 + np.sin(t * .7)) + np.sin(2 * np.pi * 1318 * t + 3 * np.sin(t * .5)) * .012 * np.clip(np.sin(t * .39), 0, 1); sfx('m_boo', x, .55, 96); seed('chase'); b = 60 / 150; sfx('m_chase', np.tanh(mix(*[(i * b, drum(.6) * (1 if i % 2 == 0 else .6)) for i in range(32)], *[(i * b / 2, pluck(hz(50 + (1 if i % 8 > 5 else 0)), .3) * .9) for i in range(64)], *[(i * b * 8, pad(hz(n), b * 9, .012, 1500)) for i in range(4) for n in (50, 51, 57)])), .7, 96); seed('urg'); sfx('m_last', np.tanh(mix(*[(i * .5, drum(.7) * (.9 if i % 4 == 0 else .4)) for i in range(32)], *[(i * 4, pad(hz(n), 5, .005, 800)) for i in range(4) for n in ((38, 45, 50) if i % 2 == 0 else (38, 46, 51))])), .6, 96)
seed('levelup'); sfx('levelup', mix(*[(i * .07, ring(.55, [f, f * 2, f * 3.01], .16)) for i, f in enumerate((587, 880, 1175))], (0, click(3200, .004, .05) * .5)), .42)
seed('prestige'); sfx('prestige', np.tanh(mix((0, drum(1.4)), (0, pad(hz(38), 4.2, .004, 1800) * 1.5), *[(.02 + i * .11, pad(hz(n), 4 - i * .2, .004, 2600) * 1.2) for i, n in enumerate((50, 57, 62, 66, 69, 74))], (.7, drum(1.1)), *[(.72 + i * .05, ring(2.2, [f, f * 2, f * 3], .7) * .5) for i, f in enumerate((1175, 1480, 1760, 2349))]) * .8), .7, 96)
# somebody at the other end of the line takes it out on a keyboard: a flurry of keys, the board hitting the desk, and bits flying off
def smash(n, slams):
    L = []; o = 0
    for i in range(n): o += abs(R.normal(.036, .02)) + .006; L.append((o, click(R.uniform(1500, 3600), .005, .05, .9) * R.uniform(.35, .8))); L.append((o, lp(nz(.05), 700) * ex(.05, .012) * R.uniform(.1, .3)))
    for s in slams: L.append((s, sweep(.25, 210, 70, .05) * 1.1 + 0)); L.append((s, bp(nz(.16), 350, 5200) * ex(.16, .028) * 1.1)); L += [(s + abs(R.normal(.05, .05)), click(R.uniform(2400, 5200), .006, .06, .6) * R.uniform(.2, .55)) for _ in range(9)]
    x = mix(*L); return np.tanh(bp(x, 160, 6500) * 2.2)
for _n, _a in (('keys1', (26, (.55, .82, 1.05))), ('keys2', (40, (1.35,))), ('keys3', (12, (.08, .3, .5, .66, .95)))): seed(_n); sfx(_n, smash(*_a), .8, 56)
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 else None # just these, added to what is already packed
if ONLY: S = {k: v for k, v in S.items() if k in ONLY}
# streaks
seed('sentry'); sfx('sentry', room(np.tanh(mix((0, bp(nz(.07), 700, 6000) * ex(.07, .008)), (0, sweep(.14, 260, 80, .035) * 1.2), (0, bp(nz(.2), 160, 1500) * ex(.2, .035) * .7), (.03, click(2600, .006, .05) * .3)) * 1.6), .35, .08, 200, 3500, .3), .8)
d = 1.5; t = T(d); f = 420 + 330 * np.sin(np.pi * t / d); sfx('siren', lp(np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 2.2 + np.sin(4 * np.pi * np.cumsum(f) / SR) * .5), 2600) * np.minimum(1, np.minimum(t / .12, (d - t) / .3)), .5)
seed('fire'); d = 2.4; x = lp(nz(d), 420) * 2.2 + bp(nz(d), 300, 1600) * .35; x = x + mix(*[(R.uniform(0, d - .1), click(R.uniform(1200, 3600), .004, .04) * R.uniform(.2, .9)) for _ in range(46)], (d - .01, nz(.01) * 0))[:len(x)]; sfx('fire', x, .7, 64)
d = 1.6; t = T(d); sfx('rcar', lp(sum(((f * t) % 1 - .5) * a for f, a in ((235, .7), (470, .4), (238.1, .5), (1410, .12))), 3200) * (1 + .15 * np.sin(2 * np.pi * 17.5 * t)), .5, 64)
seed('crash'); sfx('crash', mix((0, sweep(.4, 120, 40, .1) * 1.2), (0, bp(nz(.5), 120, 2600) * ex(.5, .06)), (.02, click(700, .03, .2)), (.09, click(1100, .02, .15) * .5), (.16, bp(nz(.5), 300, 3000) * ex(.5, .1) * .25)), .8)
seed('zap'); d = .34; t = T(d); sfx('zap', mix((0, np.sign(np.sin(2 * np.pi * np.cumsum(2400 * np.exp(-t * 7) + 160) / SR + 5 * np.sin(2 * np.pi * 87 * t))) * ex(d, .08) * .5), (0, hp(nz(d) * (R.random(int(d * SR)) > .8), 1800) * ex(d, .1)), (.0, click(3200, .008, .06))), .6)
seed('emp'); d = 2.4; t = T(d); sfx('emp', np.tanh(mix((0, sweep(d, 900, 28, .9, .35) * 1.3), (0, bp(nz(.9), 200, 4200) * ex(.9, .16)), (.1, hp(nz(2) * (R.random(int(2 * SR)) > .93), 1500) * ex(2, .5) * .6)) * 1.4), .9)
# heroes and villains
seed('fist'); d = 1.1; t = T(d); sfx('fist', np.tanh(mix((0, hp(nz(.05), 1200) * ex(.05, .008) * 1.2), (0, sweep(.3, 260, 60, .06) * 1.2), (.02, bp(nz(d), 300, 4200) * np.minimum(1, t * 30) * ex(d, .28) * 1.1), (.02, bp(nz(d), 90, 420) * ex(d, .3))) * 1.5), .8)
seed('veil'); d = .8; t = T(d); sfx('veil', bp(nz(d), 1400, 7800) * np.sin(np.pi * t / d) ** 2 * .7 + sum(np.sin(2 * np.pi * f * (1 + .35 * t) * t) for f in (1180, 1772, 2365)) * np.sin(np.pi * t / d) ** 2 * .12, .45, 64)
seed('hum'); d = 1.5; t = T(d); e = np.minimum(1, t * 6) * np.minimum(1, (d - t) * 2.2); sfx('hum', (sum(np.sin(2 * np.pi * f * t + 1.6 * np.sin(2 * np.pi * 5.5 * t)) for f in (98, 147.5, 233)) * .3 + bp(nz(d), 500, 1900) * (.4 + .6 * np.sin(2 * np.pi * 11 * t) ** 2) * .35) * e, .6, 64)
seed('thunder'); d = 1.9; sfx('thunder', np.tanh(mix((0, hp(nz(.12), 1800) * ex(.12, .02) * 1.6), (0, hp(nz(.7) * (R.random(int(.7 * SR)) > .8), 1500) * ex(.7, .12) * 1.1), (.01, sweep(.7, 170, 38, .2, .06) * 1.3), (.05, bp(nz(d), 50, 700) * ex(d, .42) * .9)) * 1.7), .9, 96)
seed('sizzle'); d = 1.3; t = T(d); sfx('sizzle', mix((0, bp(nz(d), 2600, 9500) * (.45 + .55 * (R.random(int(d * SR)) > .6)) * ex(d, .34) * np.minimum(1, t * 60)), (0, hp(nz(d) * (R.random(int(d * SR)) > .996), 1500) * ex(d, .5) * 2.2)), .5, 64)
# the horde. A throat: a rough buzz through three moving resonances, with breath on top
def throat(d, f0, V, rough=.12, breath=.35, wet=0):
    n = int(d * SR); t = np.arange(n) / SR; k = np.linspace(0, 1, n); f = np.interp(k, np.linspace(0, 1, len(f0)), f0) * (1 + rough * np.interp(t, np.linspace(0, d, int(d * 34) + 2), R.normal(size=int(d * 34) + 2)) * .35); ph = np.cumsum(f) / SR; s = (ph % 1) ** 3 * 2 - 1 + .5 * ((ph * .5) % 1 - .5); s = s * (1 + .5 * np.sin(2 * np.pi * ph * .5)) + nz(d)[:n] * breath; out = np.zeros(n); w = 2048; win = np.hanning(w)
    for i in range(0, n - w, w // 2):
        u = i / n * (len(V) - 1); a = int(u); q = u - a; F = [V[a][j] * (1 - q) + V[min(a + 1, len(V) - 1)][j] * q for j in range(3)]; b = s[i:i + w]; X = np.fft.rfft(b * win); fr = np.fft.rfftfreq(w, 1 / SR); H = sum(g / (1 + ((fr - c) / bw) ** 2) for c, bw, g in ((F[0], 90, 1), (F[1], 130, .62), (F[2], 220, .3))) + .012; out[i:i + w] += np.fft.irfft(X * H)
    if wet: out *= 1 + wet * np.sin(2 * np.pi * (21 + 5 * np.sin(2 * np.pi * 1.3 * t)) * t)
    return out / np.abs(out).max() * np.minimum(1, t * 9) * np.minimum(1, (d - t) * 5)
AH, OH, UH, EE = (690, 1120, 2450), (460, 840, 2350), (560, 1030, 2380), (380, 1700, 2500)
for i, (d, f, V) in enumerate(((1.9, (92, 104, 96, 70), (UH, AH, OH, OH)), (1.5, (118, 128, 108, 88), (OH, AH, AH, UH)), (2.2, (78, 84, 90, 62), (OH, OH, UH, OH)), (1.3, (150, 172, 150, 118), (UH, AH, UH, OH)))): seed(f'moan{i}'); sfx(f'moan{i + 1}', room(throat(d, f, V, .16, .5, .22), .6, .14, 150, 3000), .8, 64)
for i, f in enumerate(((150, 210, 160), (190, 260, 200))): seed(f'zclaw{i}'); sfx(f'zclaw{i + 1}', np.tanh(mix((0, throat(.7, f, (UH, AH, AH), .3, .9, .4) * 1.4), (.3, bp(nz(.2), 400, 2600) * ex(.2, .05) * .5)) * 1.6), .85, 64)
seed('zdie'); sfx('zdie', mix((0, throat(.9, (150, 120, 60), (AH, UH, OH), .25, .8, .5)), (.5, lp(nz(.3), 260) * ex(.3, .06) * 1.2)), .8, 64)
seed('hiss'); d = 1.2; t = T(d); sfx('hiss', mix((0, throat(d, (260, 420, 330, 180), (EE, AH, EE), .5, 2.2, .7)), (0, hp(nz(d), 3000) * np.sin(np.pi * t / d) * .22)), .8, 64)
seed('lclick'); sfx('lclick', mix(*[(i * .052 + R.uniform(0, .012), click(R.uniform(900, 1500), .006, .05) * (.4 + .6 * np.sin(i / 9 * np.pi))) for i in range(10)]), .7, 64)
seed('roar'); sfx('roar', np.tanh(room(mix((0, throat(1.7, (64, 92, 84, 50), (OH, AH, AH, OH), .35, 1.0, .5)), (0, throat(1.6, (47, 66, 60, 38), (OH, UH, OH, OH), .3, .6, .4))), .9, .22, 80, 2600, .5) * 2.2), .92, 80)
seed('bslam'); sfx('bslam', np.tanh(mix((0, sweep(.6, 120, 34, .16, .04) * 1.6), (0, bp(nz(.5), 90, 1200) * ex(.5, .07)), (.03, bp(nz(.6), 500, 4200) * ex(.6, .12) * .3)) * 1.5), .9, 80)
seed('hstep'); sfx('hstep', mix((0, sweep(.35, 95, 40, .08) * 1.3), (.01, bp(nz(.2), 150, 1300) * ex(.2, .03) * .5)), .8, 64)
# a rocket: a roar that crackles, and the siren on the pad before it
seed('rocketroar'); d = 3.2; t = T(d); w = lp(nz(d), 130) * 3.2 + bp(nz(d), 90, 700) * .9 + bp(nz(d), 700, 3800) * .22; c = np.maximum(0, lp(nz(d), 34) * 26 - .5); w = np.tanh((w * (1 + .5 * np.clip(c, 0, 2)) + bp(nz(d), 300, 5200) * np.clip(c, 0, 3) * .5) * 1.1)
n = int(.12 * SR); w[:n] = w[:n] * np.linspace(0, 1, n) + w[-n:] * np.linspace(1, 0, n); S['rocketroar'] = (norm(w[:-n], .9), 72)
seed('padsiren'); d = 2.7; t = T(d); f = 300 + 190 * np.minimum(1, t / .7) - 120 * np.maximum(0, (t - 1.7)) ; p = 2 * np.pi * np.cumsum(f) / SR; x = np.tanh((np.sin(p) + .5 * np.sin(2 * p + .4) + .35 * np.sin(3 * p) + .2 * np.sin(5 * p)) * 1.5) * np.minimum(1, t / .15) * np.minimum(1, (d - t) / .5); sfx('padsiren', room(bp(x, 240, 3600), 1.1, .35, 250, 2600, .5), .8, 64)
# the alarm of an outpost: a hand-cranked horn and an electric one, neither of them in tune
seed('alarm'); d = 3.4; t = T(d); f = 360 * (1 + .55 * np.minimum(1, t / .9)) * (1 - .3 * np.maximum(0, t - 2.3) / 1.1); p = 2 * np.pi * np.cumsum(f) / SR; x = np.tanh((np.sin(p) + .6 * np.sin(2 * p) + .4 * np.sin(3 * p + .3)) * 1.4) * .8 + np.tanh(np.sign(np.sin(2 * np.pi * 622 * t)) * .8) * ((t % .44) < .27) * .35; sfx('alarm', room(bp(x * np.minimum(1, t / .1) * np.minimum(1, (d - t) / .7), 260, 3000), .9, .3, 250, 2400, .45), .8, 64)
# the tram: iron on iron, two strokes of the bell, air let out of the brakes
seed('tramroll'); d = 2.4; t = T(d); w = bp(nz(d), 50, 420) * (.8 + .25 * np.sin(2 * np.pi * 5 / 2.4 * t * 2)) + bp(nz(d), 900, 2600) * .10 + np.sin(2 * np.pi * 62.5 * t) * .10 + np.sin(2 * np.pi * 125 * t) * .05
for k in range(4):
    for o in (0, .09): i = int((k * .6 + o) * SR); q = sweep(.12, 170, 70, .03) * .8 + bp(nz(.12), 500, 2600) * ex(.12, .012) * .6; w[i:i + len(q)] += q[:len(w) - i]
n = int(.05 * SR); w[:n] = w[:n] * np.linspace(0, 1, n) + w[-n:] * np.linspace(1, 0, n); S['tramroll'] = (norm(w[:-n], .8), 72)
seed('tbell'); q = ring(1.3, [1180, 1770, 2655, 3540, 4720], .34, [1, .5, .5, .25, .15]); sfx('tbell', room(mix((0, q), (.26, q * .9)), .6, .18, 300, 6000, .3), .8, 72)
seed('thiss'); d = .9; t = T(d); sfx('thiss', bp(nz(d), 1500, 9000) * np.minimum(1, t / .02) * np.exp(-t / .28) + bp(nz(d), 100, 500) * np.exp(-t / .05) * .6, .7, 64)
def mp3(x, br):
    b = io.BytesIO(); wavfile.write(b, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16)); return subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', '-', '-ac', '1', '-b:a', f'{br}k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=b.getvalue(), stdout=subprocess.PIPE, check=True).stdout
from concurrent.futures import ThreadPoolExecutor
with ThreadPoolExecutor(4) as P: D = list(P.map(lambda kv: (kv[0], mp3(*kv[1])), S.items()))
for pack, pick in (('sfx', lambda n: not n.startswith(('m_', 'a_'))), ('music', lambda n: n.startswith(('m_', 'a_')))):
    idx, blob = {}, b''
    if ONLY and not any(pick(n) for n, _ in D): continue
    if ONLY:
        old = json.load(open(f'{OUT}/{pack}.json')); raw = open(f'{OUT}/{pack}.bin.mp3', 'rb').read()
        for n, e in old.items():
            if n not in S: idx[n] = [len(blob), e[1], e[2]]; blob += raw[e[0]:e[0] + e[1]]
    for n, d in D:
        if pick(n): idx[n] = [len(blob), len(d), round(len(S[n][0]) / SR, 3)]; blob += d
    open(f'{OUT}/{pack}.bin.mp3', 'wb').write(blob); json.dump(idx, open(f'{OUT}/{pack}.json', 'w'), separators=(',', ':')); print(pack, len(idx), len(blob) // 1024, 'KB')
