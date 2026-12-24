"""Kunci · mix jadi: musik, efek, celetukan, dan suasana pasar. Jamnya sama dengan gambar karena semua dari jadwal adegan.

    npm run ts -- projects/jack_benny/skrip/kunci/bunyi.ts jadwal.json
    python celetuk.py <folder kokoro> <folder take>            (sekali saja, suara mulut tokoh)
    python suara.py jadwal.json FluidR3_GM.sf2 <folder take> projects/jack_benny/media/the-key.mp3

Butuh numpy, scipy, mido, soundfile, dan program fluidsynth serta ffmpeg.
"""
import json
import os
import re
import subprocess
import sys
import tempfile

import numpy as np
import soundfile as sf
from scipy import signal

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import efek
import musik

R, FPS = 44100, 24
jadwal, SF2, TAKE, OUT = sys.argv[1:5]
J = json.load(open(jadwal))
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', '..'))
N = int(J['frames'] / FPS * R)
work = tempfile.mkdtemp()
rng = np.random.default_rng(1887)


def load(path):
    p = os.path.join(work, re.sub(r'\W', '_', path) + '.wav')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-ac', '1', '-ar', str(R), p], check=True)
    return sf.read(p)


sfx = {n: load(f'{REPO}/public/audio/sfx/{f}.mp3') for n, f in {'snort': 'horse_snort', 'neigh': 'horse_neigh_2', 'crowd': 'crowd_small_restaurant'}.items()}
foley, voice, air = (np.zeros((N, 2)) for _ in range(3))


def put(bus, frame, x, gain=1.0, pan=0.0):
    i = int(frame / FPS * R)
    if i < 0:
        x, i = x[-i:], 0
    x = x[:max(0, N - i)]
    a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    bus[i:i + len(x), 0] += x * gain * np.cos(a) * 1.414
    bus[i:i + len(x), 1] += x * gain * np.sin(a) * 1.414


# ── Efek ──
SFX, bank, rec = efek.build(SF2, work, sfx)
LEVEL = {'dengkur': .15, 'siul': .1, 'tok': .42, 'tik': .34, 'kunyah': .26, 'wus': .3, 'langkah ramai': .34, 'plok': .62, 'gemerincing': .3, 'tap': .22, 'pop huruf': .3, 'jeruji': .4, 'buk': .6, 'ting': .34, 'karet tarik': .4, 'jilat': .34, 'tepuk': .6, 'pop telur': .55, 'decit': .3, 'glek': .6,
         'cekrek': .45, 'putar kunci': .26, 'helaan': .34, 'pop': .55, 'plup': .55, 'gesek': .3, 'duduk': .5, 'karet balik': .5, 'jentik': .4, 'peras': .42, 'krek': .5, 'kretek': .62, 'gong': .6, 'geram': .34, 'hap': .55, 'tepuk kecil': .3, 'gedebuk': .6, 'gelap': .5, 'pusing': .24, 'derit': .4, 'ide': .42, 'twang': .55,
         'kedip': .3, 'cinta': .3, 'uap': .3, 'kempes': .4, 'surga': .24, 'klik': .6, 'dum': .8, 'gerombolan': .34, 'boing': .5, 'lonceng permen': .28, 'keroncong': .6, 'benjol': .45, 'gasing': .4, 'loyang': .5, 'prrt': .62, 'ketapel': .6, 'decit panjang': .34, 'pop besar': .8, 'tendang': .7, 'derit pintu': .3, 'hirup': .34,
         'gulung': .55, 'sadar': .4, 'peluk': .24, 'banting': .75, 'tabrakan': .85, 'usap': .3, 'tos': .6, 'puk': .5, 'dengus': .3, 'cup': .5}
MOUTH = {'kikik': ('walt', 'hihi'), 'sst': ('jack', 'shh'), 'huek': ('billy', 'blegh'), 'cekikik': ('clara', 'hihi'), 'nyam': ('benny', 'yum'), 'menguap': ('walt', 'yawn'), 'petok kecil': ('ayam2', 'bok'), 'petok galak': ('ayam', 'galak'), 'petok kaget': ('ayam', 'kaget'), 'petok panjang': ('ayam', 'panjang'), 'petok perang': ('ayam', 'perang'), 'helaan ayam': ('ayam2', 'heh')}
SCREAM = {'lempar wig': [('rosa', 'eek', 0)], 'kena rosa': [('rosa', 'waah', 0)], 'glup': [('jack', 'waah', 0), ('benny', 'aah', 1.5)], 'puk': [('jack', 'waah', 0)]}
PITCH = {'jack': 3, 'benny': 5, 'walt': -1, 'moe': 2, 'rosa': 4, 'billy': 6, 'doc': 2, 'hank': 0, 'clara': 4, 'ayam': 7, 'ayam2': 6}
LOUD = {'jack': .62, 'benny': .6, 'walt': .55, 'moe': .5, 'rosa': .5, 'billy': .5, 'doc': .5, 'hank': .45, 'clara': .45, 'ayam': .5, 'ayam2': .46}
takes = {}


def take(who, name):
    k = (who, name)
    if k not in takes:
        p = f'{TAKE}/{who}_{name}.wav'
        x, r = sf.read(p)
        x = signal.resample_poly(x, R, r) if r != R else x
        x = efek.hp(x, 140)
        rms = np.sqrt((x[np.abs(x) > 0.05] ** 2).mean()) if (np.abs(x) > 0.05).any() else 0.2
        takes[k] = x / rms * 0.2
    return takes[k]


def where(who, t):
    """Kiri-kanan dan jarak tokoh di layar saat itu."""
    l = J['track'].get(who)
    return l[min(len(l) - 1, int(t / 6))] if l else (0.0, 4.0)


def say(who, name, t, gain=1.0, bend=0.0, near=None):
    x = take(who, name)
    s = PITCH.get(who, 0) + rng.uniform(-0.7, 0.7) + bend
    side, deep = near or where(who, t)
    put(voice, t, efek.pitch(x, s), LOUD.get(who, .5) * gain * min(1.15, 2.6 / (1.2 + max(0.6, deep) * 0.42)), np.clip(side, -1, 1) * 0.55)
    return len(x) / 2 ** (s / 12) / R * FPS


busy = {}
count = {}
for t, name, gain, shot in J['cues']:
    i = count[name] = count.get(name, -1) + 1
    if name == 'jerit':
        for who, what, late in SCREAM.get(shot, [('jack', 'aah', 0)]):
            busy[who] = t + late + say(who, what, t + late, 1.05 * gain)
        continue
    if name == 'wee':
        for who, late in (('jack', 0), ('benny', 3)):
            busy[who] = t + late + say(who, 'nyah', t + late, 1.0)
        continue
    if name in MOUTH:
        who, what = MOUTH[name]
        hen = who.startswith('ayam')
        d = say(who, what, t, gain * (1.0 if not hen else 0.95), near=(0.2, 3.2) if hen else None)
        busy[who] = t + d
        continue
    make = SFX.get(name)
    if make is None:
        continue
    if name in ('dengkur', 'siul'):
        # Dengkur Walt terdengar jelas hanya selama ia ada di gambar.
        side, deep = where('walt', t + 6)
        near = deep > 0.4 and abs(side) < 1.1
        put(foley, t, make(i), LEVEL[name] * gain * (min(1.5, 3.4 / max(1.6, deep)) if near else 0.3), np.clip(side, -1, 1) * 0.5 if near else 0.0)
        continue
    put(foley, t, make(i), LEVEL.get(name, .4) * gain, 0.22 * np.sin(i * 2.4 + len(name)))
    if name == 'gerombolan':
        for k, (who, what) in enumerate((('moe', 'argh'), ('hank', 'hey'), ('rosa', 'hey'), ('doc', 'grr'), ('clara', 'hey'), ('billy', 'argh'), ('hank', 'argh'), ('moe', 'hey'))):
            say(who, what, t + k * 3.1, 0.7, near=(np.sin(k * 2.1) * 0.7, 4.5))

# ── Celetukan menurut wajah yang muncul di layar ──
FACE = {
    'teriak.1': ['waah', 'aah'], 'teriak.2': ['aah', 'eek', 'waah'], 'tawa.1': ['haha', 'hihi'], 'tawa.2': ['hihi', 'heh'], 'senang.3': ['yay', 'woohoo', 'haha'], 'senang.2': ['heh', 'hihi'], 'senang.4': ['whee'],
    'licik.2': ['heh'], 'licik.3': ['heh'], 'licik.5': ['heh', 'aha'], 'licik.1': ['hmm'], 'licik.4': ['hmm'],
    'ngeden.1': ['nngh'], 'ngeden.2': ['nngh'], 'ngeden.3': ['hup', 'nngh'], 'ngeden.4': ['nngh'], 'ngeden.5': ['nngh'], 'sakit.1': ['waah'], 'sakit.2': ['whimper', 'ow'], 'sakit.3': ['ugh'], 'sakit.4': ['sob', 'whimper'], 'sakit.5': ['ow', 'oof', 'ouch'],
    'kagum.1': ['ooh', 'whoa'], 'kagum.2': ['ooh'], 'kagum.3': ['ooh', 'aww'], 'cinta.1': ['aww', 'mmm'], 'sadar.1': ['oh', 'gasp'], 'sadar.2': ['gasp', 'oh'], 'sadar.3': ['huh'],
    'marah.1': ['grr', 'hmph'], 'marah.2': ['grr'], 'marah.3': ['hey', 'argh'], 'marah.4': ['argh', 'grr'], 'kesal.1': ['hmph'], 'kesal.2': ['ugh'], 'kesal.3': ['hmph'],
    'takut.1': ['whimper'], 'takut.2': ['uhoh', 'eek'], 'takut.3': ['uhoh'], 'takut.4': ['whimper'], 'syok.1': ['gasp'], 'syok.2': ['gasp'], 'bingung.1': ['huh'], 'bingung.2': ['hmm', 'huh'], 'bingung.3': ['huh'],
    'lega.1': ['phew'], 'lega.2': ['mmm'], 'jijik.1': ['eww', 'blegh'], 'ngiler.1': ['ooh'], 'ngiler.3': ['mmm'], 'malu.1': ['uhoh'], 'sedih.1': ['aww'], 'sedih.2': ['sob', 'aww'], 'silau.2': ['huh'], 'selidik.3': ['hmm'],
}
FIRST = {'teriak': 5, 'syok': 5, 'sakit': 4, 'tawa': 4, 'senang': 3.4, 'marah': 3, 'takut': 3, 'sadar': 3, 'ngeden': 3, 'jijik': 3.4, 'cinta': 3, 'kagum': 2.6, 'lega': 2.6, 'licik': 2.4, 'sedih': 3, 'bingung': 2, 'kesal': 2.2, 'malu': 2}
want = sorted((l for l in J['looks'] if l[2] in FACE and l[1] != 'walt'), key=lambda l: (-FIRST.get(l[2].split('.')[0], 1.5) - (1 if l[1] in ('jack', 'benny') else 0), l[0]))
slots, turn = [], {}
for t, who, face, side, deep in want:
    kind = FIRST.get(face.split('.')[0], 1.5)
    # Yang penting boleh rapat, gumaman kecil hanya mengisi sela yang benar-benar kosong.
    if deep > 9 or any(abs(t - a) < ((22 if kind > 2.8 else 34) if w == who else (9 if kind > 2.8 else 16)) for a, w in slots):
        continue
    if any(w == who and t < b and t > b - 40 for w, b in busy.items()):
        continue
    slots.append((t, who))
    l = FACE[face]
    turn[who, face] = turn.get((who, face), -1) + 1
    say(who, l[(turn[who, face] + len(who)) % len(l)], t + 0.8, 0.86 if who in ('jack', 'benny') else 0.8, near=(side, deep))
print('celetukan', len(slots))

# ── Suasana pasar ──
bed = efek.lp(efek.hp(np.resize(sfx['crowd'][0], N), 220), 3800)
bed = bed / np.sqrt((bed ** 2).mean()) * 0.011
air += np.stack([bed, np.roll(bed, 9000)], 1)
t = 20.0
while t < J['frames'] - 60:
    put(air, t, bank['bird'], 0.05 * rng.uniform(0.5, 1), rng.uniform(-0.9, 0.9))
    t += rng.uniform(50, 130)
t, i = 34.0, 0
far = [('billy', 'whee'), ('clara', 'yoohoo'), ('billy', 'haha'), ('doc', 'hey'), ('rosa', 'haha'), ('hank', 'ohlala'), ('billy', 'yay'), ('clara', 'haha'), ('moe', 'hey'), ('billy', 'hihi')]
while t < J['frames'] - 90:
    x = efek.lp(efek.pitch(take(*far[i % len(far)]), PITCH[far[i % len(far)][0]]), 2600)
    put(air, t, x, 0.055, rng.uniform(-0.95, 0.95))
    t += rng.uniform(34, 70)
    i += 1
for f in range(27, J['frames'], 16):
    put(air, f, efek.lp(bank['side'], 2400), 0.02, 0.6)

# ── Satu ruang untuk efek dan suara mulut ──
d = int(0.32 * R)
room = np.stack([rng.normal(size=d), rng.normal(size=d)], 1) * np.exp(-np.arange(d) / (0.075 * R))[:, None]
room = efek.lp(room.T, 4200).T
room /= np.sqrt((room ** 2).sum(0))


def wet(x, g):
    return x + g * np.stack([signal.fftconvolve(x[:, c], room[:, c])[:len(x)] for c in (0, 1)], 1)


foley, voice, air = wet(foley, 0.16), wet(voice, 0.2), wet(air, 0.5)
score = musik.render(J, SF2, work)
score = np.pad(score, ((0, max(0, N - len(score))), (0, 0)))[:N]
# Musik memberi jalan ke suara mulut dan benturan besar.
side = np.abs(voice).max(1) * 1.4 + np.abs(foley).max(1) * 0.8
w = int(0.03 * R)
e = signal.fftconvolve(side, np.hanning(w) / np.hanning(w).sum(), 'same')
e = np.maximum(e, signal.lfilter([1 - 0.99985], [1, -0.99985], e) * 1.6)
duck = 10 ** (-np.clip((e - 0.04) / 0.3, 0, 1) * 5.0 / 20)
total = score * 1.12 * duck[:, None] + foley * 0.6 + voice * 0.72 + air
total = efek.hp(total.T, 32).T
last = int(0.5 * R)
total[-last:] *= np.linspace(1, 0, last)[:, None] ** 1.5


def limit(x, top=0.86):
    """Pembatas dengan pandangan ke depan 4 ms."""
    p = np.abs(x).max(1)
    need = np.minimum(1, top / np.maximum(p, 1e-9))
    w = int(0.004 * R)
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = uniform_filter1d(minimum_filter1d(need, w * 2 + 1), w * 2 + 1)
    slow = signal.lfilter([1 - 0.9996], [1, -0.9996], 1 - g)
    return x * np.minimum(g, 1 - slow * 0.6)[:, None]


def loudness(x):
    p = os.path.join(work, 'ukur.wav')
    sf.write(p, x, R)
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    s = r[r.rindex('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+)', s).group(1)), float(re.search(r'Peak:\s+(-?[\d.]+)', s).group(1)), float(re.search(r'LRA:\s+(-?[\d.]+)', s).group(1))


for _ in range(3):
    total = limit(total)
    lufs, peak, lra = loudness(total)
    print(f'keras {lufs} LUFS, puncak {peak} dB, rentang {lra} LU')
    if abs(lufs + 15.5) < 0.4:
        break
    total = total * 10 ** ((-15.5 - lufs) / 20)
total = limit(total)
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
# Argumen kelima = folder untuk musik, efek, suara, dan suasana yang terpisah. Jangan folder media: ukurannya 20 MB sebuah.
stems = sys.argv[5] if len(sys.argv) > 5 else None
if stems:
    os.makedirs(stems, exist_ok=True)
wav = os.path.join(stems or work, 'jadi.wav')
sf.write(wav, total, R)
if stems:
    for n, b in (('musik', score * duck[:, None]), ('efek', foley), ('suara', voice), ('suasana', air)):
        sf.write(os.path.join(stems, n + '.wav'), b, R)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '224k', OUT], check=True)
print(OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB', round(len(total) / R, 2), 'detik')
