#!/usr/bin/env python3
"""Builds the game's sound bank from the recordings in src/ (who made them and under what licence: web/credits.txt).

Every sound the game plays is one take of a named kind, cut from one or more recordings laid over each other.
All takes go into one file, web/sounds.mp3, one after the other; web/sounds.json says where each begins and how long it is.
The first thing in the file is a single click: the page looks for it, because browsers disagree on how much silence MP3 puts in front.

  python3 tools/sound/make.py            writes both files (needs numpy, scipy and ffmpeg)
  python3 tools/sound/make.py --look=x.png [kind ...]   also draws the takes (needs matplotlib)
"""
import sys, os, json, subprocess, numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, fftconvolve
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, 'src'); WEB = os.path.join(HERE, '..', '..', 'web')
SR = 44100; PAD = .06
rng = np.random.default_rng(1415)
rr = lambda a, b: float(rng.uniform(a, b))
N = lambda s: int(round(s * SR))

# ------------------------------------------------------------------ recordings
_got = {}
def src(name, a=0., b=None, r=1., lo=None, hi=None):
    """seconds a..b of a recording at pitch r, cut below lo and above hi"""
    if name not in _got:
        f = next(os.path.join(SRC, name + e) for e in ('.ogg', '.flac', '.wav') if os.path.exists(os.path.join(SRC, name + e)))
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, np.float32).astype(float); _got[name] = band(x - x.mean(), 35)
    x = _got[name][N(a):None if b is None else N(b)].copy()
    if r != 1.: x = pitch(x, r)
    if lo or hi: x = band(x, lo, hi)
    return x / (np.abs(x).max() + 1e-9)
def pitch(x, r):
    t = np.arange(0, len(x) - 1, r); i = t.astype(int); f = t - i
    if r > 1: x = band(x, None, .45 * SR / r)
    p = np.pad(x, (1, 3)); a, b, c, d = (p[i + k] for k in range(4))  # cubic through four neighbours
    return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
def band(x, lo=None, hi=None, n=2):
    if lo: x = sosfilt(butter(n, lo, 'high', fs=SR, output='sos'), x)
    if hi and hi < SR * .48: x = sosfilt(butter(n, hi, 'low', fs=SR, output='sos'), x)
    return x
def tilt(x, f, db):
    """turns everything above f up or down"""
    h = band(x, f, n=1); return x + h * (10 ** (db / 20) - 1)
def env(x, up=.001, hold=0., d=None, out=.02):
    """rise, hold, then die in d seconds; always ends in silence"""
    t = np.arange(len(x)) / SR; e = np.minimum(1, t / max(up, 1e-4))
    if d: e = e * np.exp(-np.maximum(0, t - hold) / d)
    k = min(len(x), N(out)); e[-k:] *= .5 + .5 * np.cos(np.linspace(0, np.pi, k)); return x * e
def put(secs, *layers):
    """layers: (at, loudness, sound)"""
    b = np.zeros(N(secs))
    for at, v, x in layers:
        i = N(at); n = min(len(x), len(b) - i)
        if n > 0: b[i:i + n] += v * x[:n]
    return b

# ------------------------------------------------------------------ steel
def steel(secs, f0=520., d=.12, n=90, bright=.5, top=11000.):
    """What a blade rings with when a hand holds it: not a note but some ninety unrelated tones, close together,
    the high ones gone first. Laid under the recorded strike so that no two takes ring alike."""
    t = np.arange(N(secs)) / SR; b = np.zeros(len(t))
    f = f0 * (top / f0) ** (np.sort(rng.random(n)) ** .85)
    for q in f:
        a = rng.normal() * (q / f0) ** (bright - 1) * (.35 + rng.random())
        b += a * np.sin(2 * np.pi * q * t + rr(0, 6.28)) * np.exp(-t / (d * (q / f0) ** -.45 * rr(.5, 1.5)))
    return b / np.abs(b).max()
STRIKES = [(3.284, .6), (2.408, .4), (2.814, .4)]  # the three strikes in steel.ogg, from the moment they are loud, and how long
def strike(k, r=1., secs=.45, **o):
    a, n = STRIKES[k % 3]; o['lo'] = max(o.get('lo', 0), (260, 420, 420)[k % 3])  # below that there is only the rumble of the place
    return env(src('steel', a, a + min(n, secs * r), r, **o), .0006, hold=.02, d=.14 / r, out=.12)
def shimmer(secs, r=1., d=.05, lo=1500):
    """the first moment of a struck cymbal: metal on metal without a note"""
    k = ('splash', 'hat')[rng.random() < .4]; return env(src(k, .0 if k == 'hat' else .012, secs * r + .02, r, lo=lo), .0004, d=d)

# ------------------------------------------------------------------ the kinds
def clash(i, big=False):
    r = [1.0, .92, 1.1, .97, 1.18, .88, 1.05, 1.24, .94, 1.14][i % 10] * (.78 if big else 1); L = .75 if big else .55
    x = [(0, .9, strike(i, r, L)), (0, .8, shimmer(.2, r * rr(.8, 1.1), .03 if big else .02)),
         (0, .75 if big else .6, env(steel(L, 300 * r, .15 if big else .12, 90, .25, 6500), .0005, out=.15)),
         (0, .7 if big else .45, env(src('metal', 0, .2, r * .9), .0005, d=.045))]
    if i % 3: g = rr(.012, .034); x.append((g, .45, strike(i + 1, r * rr(1.05, 1.2), .25, lo=500)))  # the blades meet twice
    if big: x.append((0, .7, env(src('slam', .5, .75, 1.1, hi=900), .001, d=.06)))
    return tilt(put(L, *x), 3000, -6)
def tick(i):
    r = rr(1.15, 1.6); return tilt(put(.2, (0, .8, strike(i, r, .16, lo=700)), (0, .5, shimmer(.12, r, .012, 2500)), (0, .4, env(steel(.18, 900 * r, .035, 50, .3), .0004, out=.05))), 3500, -5)
def clang(i):  # something heavy on steel: more body, less edge
    r = [.8, .72, .88, .66, .95, .76][i % 6]
    return tilt(put(.6, (0, 1., strike(i, r, .5, hi=6500)), (0, .9, env(src('metal', 0, .4, r * 1.1), .0005, d=.09)), (0, .5, env(src('slam', .5, .8, 1.25 * r, hi=1500), .001, d=.07)),
               (0, .6, env(steel(.6, 230 * r, .13, 80, .2, 5000), .0005, out=.15))), 2800, -4)
def scrape(i):  # edge sliding along edge
    r = [1., .86, 1.12, .78][i]; a = src('draw', .055, .2, r * .62, lo=700); n = len(a) / SR
    g = src('steel', 1.10, 1.24, r * .7, lo=900)
    return env(put(n + .16, (0, .8, env(a, .03, out=.05)), (.04, .35, env(g, .03, out=.06)), (n * .55, .16, env(steel(.25, 900 * r, .06, 50), .02, out=.1))), .012, out=.08)
KN = [.0, .254]
def shield(i):  # a weapon on a wooden shield: the board, the grip behind it and a little edge
    r = [1.25, 1.1, 1.4, 1.18, 1.32, 1.04, 1.5, 1.22, 1.36, 1.14][i % 10]; c = [.1135, 1.354, 1.446, .1135][i % 4]
    return put(.42, (0, 1., env(src('knock', KN[i % 2], KN[i % 2] + .24, r), .0006, d=.075)), (0, .75, env(src('crack', c, c + .1, r * rr(.75, .95)), .0006, d=.03)),
               (0, .45, env(src('fist%d' % (i % 6), FIST[i % 6], FIST[i % 6] + .2, .7, hi=700), .001, d=.06)), (.001, .16, strike(i, r, .12, lo=1500)))
def bash(i):  # a body, a boot or a blunt head against the board
    r = [.95, .84, 1.05, .9, 1.1][i]
    return put(.45, (0, 1., env(src('knock', KN[i % 2], KN[i % 2] + .24, r), .001, d=.09)), (0, .8, env(src('dirt', .4225, .53, .9 * r, hi=1600), .001, d=.06)), (0, .5, env(src('drum', 0, .4, 1.5 * r), .001, d=.08)))
CR = [(.1135, .26), (1.354, .22), (.843, .2), (1.446, .24), (.451, .2)]
def crack(i):  # wood giving way
    a, n = CR[i]; r = [.85, .8, .8, .9, .72][i]; b, m = CR[(i + 1) % 5]
    return put(.55, (0, 1., env(src('crack', a, a + n, r), .0006, out=.08)), (rr(.05, .09), .5, env(src('crack', b, b + m, r * 1.2, lo=300), .0006, out=.08)), (0, .5, env(src('knock', 0, .24, .9), .001, d=.08)))
def haft(i):  # wood on wood
    r = [1., .9, 1.12, .84, 1.05, .95, 1.2][i]
    return put(.28, (0, .55, env(src('click%d' % (i % 2 + 1), 0, .25, r * .62), .0004, d=.035)), (0, .8, env(src('knock', KN[i % 2], KN[i % 2] + .2, r * 1.75), .0005, d=.035)), (0, .6, env(src('crack', .1135, .19, r), .0005, d=.016)))
def rings(secs, i, lo=1800):  # mail moving: keys, a latch, cartridges and a chain
    A = [('keys', 0, .33), ('latch', .39, .55), ('steel', 1.055, 1.3), ('keys', .16, .33), ('shells', .11, .33), ('latch', .2, .3), ('steel', .09, .4)]
    a, b = A[i % 7], A[(i + 3) % 7]; r = rr(.85, 1.1)
    return put(secs, (0, 1., env(src(a[0], a[1], min(a[2], a[1] + secs * r), r, lo=lo), .001, d=secs * .3)), (rr(.004, .02), .6, env(src(b[0], b[1], min(b[2], b[1] + secs * r), r * 1.1, lo=lo), .001, d=secs * .25)))
def mail(i):
    f = i % 6
    return put(.36, (0, 1., env(src('fist%d' % (f + 6), FIST[f + 6], FIST[f + 6] + .22, .8, hi=2600), .0008, d=.055)), (.001, .55, rings(.32, i)), (0, .3, strike(i, 1.25, .12, lo=1500)))
def plate(i):
    r = [1.15, 1., 1.28, .92, 1.08, 1.2, .86][i]
    return tilt(put(.5, (0, 1., env(src('metal', 0, .45, r * 1.25), .0005, d=.08)), (0, .75, strike(i, r * .92, .3, lo=300)), (0, .6, env(src('grate%d' % (i % 8), 0, None, r), .0005, d=.06)),
               (0, .55, env(src('dirt', .4225, .53, 1., hi=900), .001, d=.05)), (0, .45, env(steel(.45, 280 * r, .08, 70, .2, 5000), .0005, out=.12))), 3000, -5)
FIST = [.076, .058, .06, .06, .06, .066, .06, .06, .06, .06, .06, .06, .06, .06, .06, .06, .06, .06]  # set by onsets() below
def punch(i):  # a fist, a boot, a shoulder, a club: the slap taken off the recording, the weight put under it
    r = [.86, .8, .92, .84, .78, .9][i % 6]
    return put(.36, (0, 1., env(tilt(src('fist%d' % i, FIST[i], FIST[i] + .26, r), 1800, -7), .0008, d=.075)), (0, .55, env(src('dirt', .4225, .53, 1.05, hi=1200), .001, d=.05)), (0, .35, env(src('drum', 0, .3, 1.6), .001, d=.06)))
def thump(i):
    r = [1., .9, 1.1, .82, .95][i]
    return put(.45, (0, 1., env(src('dirt', [.4225, .55, .4225, .55, .4225][i], [.53, .66, .53, .66, .53][i], .85 * r, hi=1500), .001, d=.07)), (0, .7, env(src('drum', 0, .45, 1.25 * r), .001, d=.09)))
def cut(i):  # an edge into a man
    r = [1., .9, 1.1, .85, 1.05, .95, 1.15, .88][i]; f = 12 + i % 6
    return put(.34, (0, .8, env(tilt(src('knife', .022, .24, r * .8, hi=7000), 2500, -5), .001, d=.07)), (0, .8, env(src('flesh', 0, .165, r * .9), .001, d=.045)), (0, .6, env(src('fist%d' % f, FIST[f], FIST[f] + .2, .72, hi=1500), .001, d=.05)))
def stab(i):
    r = [1.1, 1., 1.22, .94, 1.15, 1.05][i]
    return put(.26, (0, 1., env(src('stick_in', 0, None, r), .0008, out=.02)), (.006, .5, env(src('flesh', 0, .165, r * 1.15), .002, d=.035)), (0, .28, env(src('knife', .03, .2, r, hi=6000), .001, d=.035)))
def bone(i):
    a = [.1925, .093, .2645, .1925, .093][i]; r = [.7, .62, .66, .8, .74][i]
    return put(.24, (0, 1., env(src('knuckles', a, a + .06, r), .0005, d=.02)), (.006, .8, env(src('crack', [.1135, .451, .843, 1.354, .682][i], [.18, .52, .91, 1.42, .74][i], .8 * r + .3), .0005, d=.022)), (0, .7, env(src('dirt', .4225, .5, 1.1, hi=900), .001, d=.04)))
def fall(i):  # a man meets the ground: more than one part of him, one after another
    r = [1., .9, 1.08, .84, .95, 1.03][i]; g = rr(.07, .14); h = g + rr(.09, .2)
    P = [(.4225, .53), (.55, .68), (.933, 1.1), (1.13, 1.4)]
    a, b, c = P[i % 2], P[1 - i % 2], P[2 + i % 2]
    return put(.8, (0, 1., env(src('dirt', *a, .8 * r), .002, d=.09)), (0, .55, env(src('drum', 0, .5, 1.05 * r), .001, d=.1)), (g, .6, env(src('dirt', *b, .9 * r), .002, d=.08)), (h, .4, env(src('dirt', *c, r), .004, out=.06)),
               (rr(.0, .03), .3, env(src('gravel%d' % i, 0, None, .8), .004, d=.12)))
def jingle(i): return rings(.4, i + 1, 1500)
def rattle(i):
    return put(.42, (0, .9, env(src('grate%d' % i, 0, None, .95), .0005, d=.08)), (rr(.05, .09), .55, env(src('grate%d' % ((i + 3) % 8), 0, None, 1.15), .0005, d=.06)), (rr(.12, .17), .3, env(src('grate%d' % ((i + 5) % 8), 0, None, 1.3), .0005, d=.05)), (.01, .2, rings(.3, i)))
BT = [.095, .797, 1.484, 2.268, 3.047, 3.79]
def step(i):
    if i < 6: return put(.24, (0, 1., env(src('boots', BT[i], BT[i] + .22, rr(.9, 1.1)), .002, d=.06)), (.01, .2, env(src('gravel%d' % i, 0, None, .9), .004, d=.05)))
    return put(.26, (0, .75, env(src('boots', BT[i - 6], BT[i - 6] + .2, .82), .002, d=.05)), (0, .6, env(tilt(src('gravel%d' % (i - 2), 0, None, .85), 2500, -5), .003, d=.07)))
def whoosh(i):  # a blade through the air
    r = [1., 1.14, .9, 1.25, 1.06, .95][i]
    if i % 2: return env(src('swash', .01, .3, r, lo=200), .02, out=.1)
    return env(src('stick', .07, .36, r * 1.1, lo=230), .015, out=.12)
def sweep(i):  # something long and heavy through the air
    r = [.62, .55, .7, .58, .66][i]
    return env(put(.55, (0, 1., src('swash', .0, .32, r, lo=90)), (.03, .6, src('stick', .06, .4, r * 1.05, lo=110))), .05, out=.16)
def twang(i):
    r = [1.25, 1.12, 1.36, 1.2][i]; return put(.42, (0, .8, env(src('string%d' % (i % 2 + 1), .062, .6, r * 1.6), .001, d=.045)), (0, .7, env(src('click1', 0, .1, .8 * r), .0005, d=.012)), (.012, .5, env(src('swash', .03, .3, 1.5 * r, lo=500), .01, out=.1)))
def thock(i):
    r = [1., 1.12, .9, 1.2, .95][i]; return put(.26, (0, 1., env(src('stick_in', 0, None, r * .95), .0005, out=.02)), (0, .7, env(src('knock', KN[i % 2], KN[i % 2] + .2, 2.1 * r), .0005, d=.03)), (0, .3, env(src('click2', 0, .2, .8 * r), .0004, d=.02)))
def voice(k, a, b, r, out): return env(tilt(src(k, a, b, r, lo=110, hi=7500), 2200, -5), .012, out=out)
def hurt(i):  # struck, and it gets out of him before he can shut his teeth
    k, a, b, r = [('man1', .02, .3, .86), ('man4', 0, .3, .8), ('gruff3', .02, .4, 1.12), ('man0', .3, .62, .84), ('man7', .02, .32, .82), ('gruff5', 0, .42, 1.15), ('man2', .04, .3, .82), ('man5', .5, .86, .84), ('gruff2', .06, .5, 1.2)][i]
    return voice(k, a, b, r, .13)
def cry(i): return voice(*[('man0', 0, None, .86, .2), ('man3', 0, None, .84, .25), ('man4', 0, None, .8, .25), ('man5', 0, None, .85, .3), ('man6', 0, None, .82, .3), ('man7', 0, None, .82, .25), ('man1', 0, None, .84, .2), ('gruff4', 0, None, 1.05, .25)][i])
def horn(i):  # two notes a fifth apart, slurred
    g, d = src('horn_g', .02, 1.0, 1.), src('horn_d', .1, 2.3, 1.); return put(2.7, (0, .85, env(g, .03, out=.14)), (.72, 1., env(d, .06, hold=1.0, d=.6, out=.4)))

# ------------------------------------------------------------------ far away: loops whose end runs into their beginning
ROOM = None
def room(secs=.9):
    """open ground: a few echoes off earth and shields, then a short dull tail"""
    n = N(secs); t = np.arange(n) / SR; h = band(rng.normal(size=n), 150, 2600) * np.exp(-t / .16) * .02
    for _ in range(10): h[N(rr(.012, .1))] += rng.normal() * .16
    h[0] = 1; return h
def far(x, hi, lo=160): return fftconvolve(band(x, lo, hi), ROOM)
def loop(secs, grains):
    b = np.zeros(N(secs))
    for x, v in grains:
        o = int(rng.random() * len(b)); np.add.at(b, (o + np.arange(len(x))) % len(b), x * v)
    return b
def feet(i): return loop(5., [(far(TAKES['step'][int(rng.integers(12))], rr(1200, 3600), 110), rr(.1, 1.) ** 2) for _ in range(120)] + [(far(TAKES['jingle'][int(rng.integers(5))], 4500), rr(.04, .16)) for _ in range(20)])
def din(i):
    P = lambda k, n, hi, a, b: [(far(TAKES[k][int(rng.integers(len(TAKES[k])))], hi * rr(.7, 1.2)), rr(a, b)) for _ in range(n)]
    return loop(9., P('clash', 24, 4600, .1, .7) + P('clang', 8, 3000, .15, .6) + P('shield', 22, 3000, .15, .8) + P('bash', 7, 1800, .3, .7) + P('haft', 10, 3000, .1, .6) + P('cry', 8, 2400, .06, .25) + P('hurt', 12, 2600, .06, .25) + P('fall', 5, 1400, .2, .5))

# kind: (how many takes, how loud, how to make one). Loudness is what an ear gets from the loudest 50 ms, in dB, so that the levels in sound.js mean the same for all.
KINDS = {'clash': (10, -13, clash), 'bigclash': (6, -11.5, lambda i: clash(i, True)), 'tick': (6, -17, tick), 'clang': (6, -12.5, clang), 'scrape': (4, -18, scrape),
         'shield': (10, -13, shield), 'bash': (5, -13, bash), 'crack': (5, -13, crack), 'haft': (7, -14.5, haft), 'mail': (7, -14, mail), 'plate': (7, -13, plate),
         'punch': (12, -14, punch), 'thump': (5, -14, thump), 'cut': (8, -14.5, cut), 'stab': (6, -14.5, stab), 'bone': (5, -15, bone), 'fall': (6, -14, fall), 'jingle': (5, -19, jingle), 'rattle': (5, -18, rattle),
         'step': (12, -18, step), 'whoosh': (6, -18, whoosh), 'sweep': (5, -16, sweep), 'twang': (4, -16, twang), 'thock': (5, -15, thock), 'hurt': (9, -16, hurt), 'cry': (8, -15, cry), 'horn': (1, -15, horn),
         'feet': (1, -20, feet), 'din': (1, -20, din)}
LOOPS = ('feet', 'din'); TAKES = {}

def onsets():
    """where the fist lands in each of the punches: the recordings begin with the arm on its way"""
    for i in range(18):
        x = np.abs(band(src('fist%d' % i), 1500)); k = N(.003); e = np.convolve(x, np.ones(k) / k, 'same'); d = np.maximum(0, e[k:] - 1.6 * e[:-k]); FIST[i] = max(0., float((d[:N(.2)].argmax() + k * .3) / SR) - .001)
def ear(x):
    """loudness of the loudest 50 ms, weighed roughly as an ear does"""
    y = tilt(band(x, 90, 14000), 1800, 4); n = N(.05); return 10 * np.log10(np.convolve(y * y, np.ones(n) / n, 'same').max() + 1e-12)
def finish(name, x, db):
    x = x - (0 if name in LOOPS else x.mean()); x = x * 10 ** ((db - ear(x)) / 20)
    top = .62; a = np.abs(x); x = np.where(a > top, np.sign(x) * (top + (.95 - top) * np.tanh((a - top) / (.95 - top))), x)  # the first instant is rounded off, never cut
    if name not in LOOPS: n = len(x); x[:16] *= np.linspace(0, 1, 16); k = N(.012); x[-k:] *= np.linspace(1, 0, k) ** 2
    return x
def trim(x):
    e = np.abs(x) > .0015; return x[:min(len(x), len(x) - e[::-1].argmax() + N(.012))]

def main():
    global ROOM
    ROOM = room(); onsets()
    for n, (k, db, f) in KINDS.items():
        TAKES[n] = [finish(n, f(i) if n in LOOPS else trim(f(i)), db) for i in range(k)]
        for x in TAKES[n]:
            assert np.isfinite(x).all() and .05 < np.abs(x).max() < .96, n
            assert n in LOOPS or abs(x[-1]) < 1e-3, n
    out, cuts, at = [np.zeros(N(.1))], {}, .1  # the click at .1 s
    out[0][-1] = .9; out.append(np.zeros(N(.2))); at = sum(map(len, out)) / SR
    for n, L in TAKES.items():
        cuts[n] = []
        for x in L:
            if n in LOOPS:  # the coder smears a little across the ends, so give it the true neighbours of both
                w = N(.05); x = np.concatenate([x[-w:], x, x[:w]]); out += [x, np.zeros(N(PAD))]; cuts[n].append([round(at + .05, 5), round(len(x) / SR - .1, 5)])
            else: out += [x, np.zeros(N(PAD))]; cuts[n].append([round(at, 5), round(len(x) / SR, 5)])
            at = sum(map(len, out)) / SR
    y = np.concatenate(out); mp3 = os.path.join(WEB, 'sounds.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', '-compression_level', '0', mp3], input=y.astype(np.float32).tobytes(), check=True)
    json.dump({'click': .1 - 1 / SR, 'secs': round(len(y) / SR, 4), 'loops': list(LOOPS), 'cuts': cuts}, open(os.path.join(WEB, 'sounds.json'), 'w'), separators=(',', ':'))
    # listen back to what the coder made of it
    z = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
    k = int(np.abs(z[:N(.25)]).argmax()) - (N(.1) - 1); worst = 0
    for n, c in cuts.items():
        for (a, s), x in zip(c, TAKES[n]):
            w = z[N(a) + k:N(a) + k + len(x)]; assert np.abs(w).max() < 1.05, n; worst = max(worst, float(np.sqrt(np.mean((w - x[:len(w)]) ** 2) / np.mean(x ** 2))))
            assert n in LOOPS or np.abs(w[-32:]).max() < .02, (n, float(np.abs(w[-32:]).max()))
    print('%d kinds, %d takes, %.1f s, %d KB; click off by %d samples, coder error at most %.0f%%' % (len(cuts), sum(map(len, cuts.values())), len(y) / SR, os.path.getsize(mp3) // 1024, k, worst * 100))
    look = [a[7:] for a in sys.argv if a.startswith('--look=')]
    if look: draw(look[0], [a for a in sys.argv[1:] if not a.startswith('--')] or list(TAKES))
def draw(path, names, cols=6):
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; from scipy.signal import spectrogram
    it = [(f'{n} {i}', x) for n in names for i, x in enumerate(TAKES[n])]; rows = -(-len(it) // cols); fig, ax = plt.subplots(rows * 2, cols, figsize=(3.4 * cols, 2.6 * rows), gridspec_kw={'height_ratios': [1, 2.2] * rows}, squeeze=False)
    for i, (n, x) in enumerate(it):
        r, c = divmod(i, cols); x = x[:N(3)]; ax[r * 2][c].plot(np.arange(len(x)) / SR, x, lw=.4); ax[r * 2][c].set_ylim(-1, 1); ax[r * 2][c].set_title(f'{n}  {ear(x):.0f} dB', fontsize=8); f, t, S = spectrogram(x, SR, nperseg=512, noverlap=448); S = 10 * np.log10(S + 1e-12)
        ax[r * 2 + 1][c].pcolormesh(t, f, S, vmin=S.max() - 70, vmax=S.max(), cmap='magma'); ax[r * 2 + 1][c].set_yscale('symlog', linthresh=500); ax[r * 2 + 1][c].set_ylim(40, 20000)
    for a in ax.flat: a.tick_params(labelsize=5)
    plt.tight_layout(); plt.savefig(path, dpi=60); plt.close()
if __name__ == '__main__': main()
