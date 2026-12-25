"""Kunci · mix jadi: ucapan, musik, efek, dan suasana pasar. Jamnya sama dengan gambar karena semua dari jadwal adegan.

    npm run -s ts -- projects/jack_benny/skrip/kunci/bunyi.ts jadwal.json
    python suara.py jadwal.json FluidR3_GM.sf2 ../../media/the-key.mp3 [folder untuk lapisan terpisah]

Ucapan dari media/dialog.mp3 (dibuat ucapan.py), musik dan efek dari `public/audio` (daftarnya di src/sound/library.ts),
sisanya disintesis efek.py. Butuh numpy, scipy, mido, soundfile, dan program fluidsynth serta ffmpeg.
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
from scipy.ndimage import minimum_filter1d, uniform_filter1d

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import efek
from efek import mix, norm, pitch

R, FPS = 44100, 24
JADWAL, SF2, OUT = sys.argv[1:4]
J, BOOK = json.load(open(JADWAL)), json.load(open(f'{HERE}/ucapan.json'))
REPO = os.path.abspath(f'{HERE}/../../../..')
N = int(J['frames'] / FPS * R)
work, rng = tempfile.mkdtemp(), np.random.default_rng(1887)


# ───────── alat ─────────
def read(path, ch=1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    return x.reshape(-1, ch) if ch > 1 else x.astype(np.float64)


def db(v):
    return 10 ** (v / 20)


def rms(x):
    return float(np.sqrt((x ** 2).mean())) if len(x) else 0.0


def edge(x, a=0.002, b=0.03):
    """Tepi yang tidak pernah meletup."""
    x = x.copy()
    n, m = min(len(x) // 2, int(a * R)), min(len(x) // 2, int(b * R))
    if n:
        x[:n] *= np.linspace(0, 1, n)
    if m:
        x[-m:] *= np.linspace(1, 0, m) ** 1.5
    return x


def tempo(x, k):
    """Lebih cepat atau lambat tanpa mengubah nada."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-af', f'atempo={k:.4f}', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


shelf = {}


def rec(name, a=0.0, b=None, semi=0.0):
    """Rekaman dari perpustakaan, dipotong [a, b) detik dan digeser nadanya."""
    if name not in shelf:
        shelf[name] = read(f'{REPO}/public/audio/sfx/{name}.mp3')
    x = shelf[name][int(a * R):int(b * R) if b else None]
    return edge(pitch(x, semi) if semi else x)


bus = {k: np.zeros((N, 2), np.float32) for k in ('ucapan', 'efek', 'suasana', 'musik')}


def put(where, frame, x, gain=1.0, pan=0.0):
    i = int(frame / FPS * R)
    if i < 0:
        x, i = x[-i:], 0
    x = x[:max(0, N - i)]
    a = (float(np.clip(pan, -1, 1)) + 1) * np.pi / 4
    bus[where][i:i + len(x), 0] += x * gain * np.cos(a) * 1.414
    bus[where][i:i + len(x), 1] += x * gain * np.sin(a) * 1.414


def spot(who, t):
    """Kiri-kanan dan jarak tokoh di layar pada frame `t`."""
    l = J['track'].get(who)
    return l[min(len(l) - 1, max(0, int(t / 6)))] if l else (0.0, 5.0)


# ───────── ucapan ─────────
dialog = read(f'{HERE}/../../media/dialog.mp3')
LOUD = {'penjual': -4.5, 'walt': 0.5, 'clara': -0.5, 'billy': 0.5}
said = []


def line(name):
    l = BOOK[name]
    x = dialog[int(l['at'] * R):int((l['at'] + l['len']) * R)]
    x = efek.hp(x, 95)
    x = x + 0.28 * efek.bp(x, 2200, 5200)
    e = np.sqrt(uniform_filter1d(x ** 2, int(0.02 * R)) + 1e-12)
    loud = rms(x[e > 0.12 * e.max()])
    # Bisik tetap lebih pelan dan teriak tetap lebih keras, tapi selisihnya dirapatkan.
    x = x * db(-19 - 20 * np.log10(loud)) * (loud / 0.11) ** 0.12
    e = np.sqrt(uniform_filter1d(x ** 2, int(0.012 * R)) + 1e-12)
    over = np.maximum(1, e / 0.13)
    return edge(x * over ** -0.55, 0.003, 0.03)


def speak(t, name, gain=1.0):
    who = BOOK[name]['who']
    side, deep = spot(who, t + 4)
    # Yang jauh sedikit mengecil, tapi kata-katanya tetap jelas.
    far = min(1.0, (6.0 / max(6.0, deep)) ** 0.42)
    x = line(name)
    # Teriakan pedagang di kejauhan bagian dari keramaian: musiknya tidak perlu mundur untuk mereka.
    crowd = gain <= 0.5
    put('efek' if crowd else 'ucapan', t, x, gain * far * db(LOUD.get(who, 0)) / (0.62 if crowd else 1), np.clip(side, -1, 1) * 0.42)
    if not crowd:
        said.append((t, t + len(x) / R * FPS, name))


for t, name, who, gain in J['voices']:
    speak(t, name, gain)

# ───────── efek ─────────
SYN, bank, _ = efek.build(SF2, work, {'snort': (read(f'{REPO}/public/audio/sfx/horse_snort.mp3'), R)})
syn = lambda name: (lambda i, s: SYN[name](i))
cut = lambda name, spots, d, semi=0.0: (lambda i, s: rec(name, spots[i % len(spots)], spots[i % len(spots)] + d, semi + (i * 7 % 5 - 2) * 0.4))
one = lambda name, semi=0.0, wob=0.6: (lambda i, s: rec(name, semi=semi + ((i * 5) % 3 - 1) * wob))
EGGS = {'kocok', 'kena moe', 'kena rosa', 'kena billy', 'senapan'}
SCALE = (0, 2, 4, 5, 7, 9, 11, 12)
#: nama isyarat → (kuat, bunyi(urutan, adegan)). Rekaman lebih dulu, sintesis untuk yang kecil-kecil.
FX = {
    'banting': (0.95, one('cage_door_slam')), 'benjol': (0.42, syn('benjol')), 'boing': (0.55, one('spring_boing', 0, 2.5)),
    'buk': (0.8, lambda i, s: rec('body_thud_wood', semi=(i % 4 - 1.5) * 1.4)), 'cekrek': (0.42, syn('cekrek')),
    'cinta': (0.32, syn('cinta')), 'cup': (0.6, one('kiss_smack', 0, 1.5)), 'decit': (0.3, cut('skin_squeak_long', (0.95, 1.55, 2.25, 2.95), 0.34, 3)),
    'derit': (0.4, cut('iron_gate_creak', (1.2, 1.9, 2.6), 0.42, 4)), 'derit pintu': (0.5, lambda i, s: rec('iron_gate_creak', 0.6, 3.6)),
    'duduk': (0.55, lambda i, s: norm(mix((0, rec('body_thud_wood', semi=-3), 1), (0.03, SYN['derit'](0), 0.2)))),
    'dum': (0.85, one('crowd_stomp', -2, 0.8)), 'gasing': (0.5, one('spinning_top')), 'gedebuk': (0.9, one('belly_flop_dirt', 0, 1)), 'gelap': (0.55, syn('gelap')),
    'gemerincing': (0.36, lambda i, s: norm(mix((0, rec('key_rattle_box', *((0.40, 0.60), (0.95, 1.20), (1.35, 1.60))[i % 3]), 1), (0, SYN['gemerincing'](i), 0.5)))),
    'geram': (0.36, syn('geram')), 'gesek': (0.5, cut('boot_scrapes', (0.48, 0.95, 1.7, 2.35, 2.75), 0.3)), 'glek': (0.8, one('big_gulp', 0, 1.2)),
    'gong': (1.0, lambda i, s: norm(mix((0, rec('jail_bars_gong', semi=-2 * (i % 2)), 1), (0, SYN['gong'](i), 0.55), (0, rec('body_thud_wood', semi=-4), 0.5)))),
    'gulung': (0.5, syn('gulung')), 'hap': (0.55, syn('hap')), 'helaan': (0.28, syn('helaan')), 'helaan ayam': (0.62, one('hen_sigh')), 'hirup': (0.32, syn('hirup')),
    'ide': (0.42, syn('ide')), 'jentik': (0.42, syn('jentik')),
    'jeruji': (0.5, lambda i, s: norm(mix((0, rec('jail_bars_rattle', *((0.2, 0.62), (0.68, 1.1), (0.34, 0.8))[i % 3]), 1), (0, SYN['jeruji'](i), 0.35)))),
    'jilat': (0.5, one('wet_lick', 1, 1.5)), 'karet balik': (0.75, one('rubber_snap', 0, 1.5)), 'karet derit': (0.6, one('rubber_stretch')),
    'karet tarik': (0.6, lambda i, s: norm(mix((0, rec('rubber_stretch', 2.0 + 0.42 * (i % 4), 2.62 + 0.42 * (i % 4), 1.5 * (i % 4)), 1), (0, SYN['karet tarik'](i), 0.4)))),
    'kedip': (0.3, syn('kedip')), 'kempes': (0.42, syn('kempes')), 'keroncong': (0.95, lambda i, s: edge(rec('stomach_growl', 0.25, 1.35), 0.01, 0.3)),
    'ketapel': (0.8, lambda i, s: norm(mix((0, rec('rubber_snap', semi=-3), 1), (0.02, rec('fast_whoosh', semi=-3), 0.7)))),
    'klik': (0.85, one('padlock_open', -1, 0)), 'krek': (0.55, lambda i, s: norm(mix((0, rec('egg_splat', 0, 0.09), 1), (0, SYN['krek'](i), 0.7)))), 'kretek': (0.8, one('neck_cracks', 0, 1.5)),
    'licin': (0.5, lambda i, s: norm(mix((0, rec('skin_squeak_long', (1.55, 2.25, 2.95)[i % 3], (1.55, 2.25, 2.95)[i % 3] + 0.5, 2), 1), (0.03, rec('wet_lick', 0.1, 0.6, -5), 0.6)))),
    'lonceng permen': (0.28, syn('lonceng permen')), 'loyang': (0.5, syn('loyang')), 'malaikat': (0.4, one('heavenly_choir')),
    'peluk': (0.26, syn('peluk')), 'peras': (0.55, lambda i, s: rec('rubber_chicken', 0, (1.3, 0.5, 0.6, 0.8)[i % 4], (2, 0, 2, 4)[i % 4])),
    'petok kecil': (0.5, lambda i, s: rec('hen_clucking', *((1.15, 1.75), (1.5, 2.15), (0.2, 0.9))[i % 3], 1)), 'petok galak': (0.72, lambda i, s: rec('hen_angry', 0.0 if i % 2 else 0.9, 1.7 if i % 2 else 2.4)),
    'petok kaget': (0.85, one('hen_startled', 0, 1)), 'petok panjang': (0.8, one('hen_angry', 1.5)), 'petok perang': (0.8, lambda i, s: rec('hen_attack', 0.1 + 1.3 * (i % 3), 3.2 + 1.3 * (i % 3))),
    'plok': (0.85, lambda i, s: rec('egg_splat' if s in EGGS else 'pie_splat', semi=(i * 5 % 7 - 3) * 0.7)), 'plup': (0.6, one('cork_pop', -5)), 'pop': (0.8, one('cork_pop', -1, 1.5)),
    'pop besar': (1.0, lambda i, s: norm(mix((0, rec('cork_pop', semi=-8), 1), (0, SYN['pop besar'](i), 0.8)))),
    'pop huruf': (0.34, lambda i, s: rec('bubble_pop', semi=SCALE[i % 8] - 2)), 'pop telur': (0.62, lambda i, s: rec('cork_pop', semi=SCALE[i % 7] - 1)),
    'prrt': (0.9, lambda i, s: edge(rec('horse_raspberry', 0.2, 1.0), 0.002, 0.18)), 'puk': (0.5, syn('puk')), 'putar kunci': (0.26, syn('putar kunci')), 'sadar': (0.4, syn('sadar')), 'sendawa': (0.8, one('hen_burp', -1)),
    'surga': (0.3, one('heavenly_choir', 2)), 'tabrakan': (1.0, one('pile_up_crash')), 'tap': (0.26, syn('tap')), 'tendang': (1.0, one('gate_kick', -1)),
    'tepuk': (0.72, lambda i, s: rec('cheek_slap', semi=-5 if s == 'semua korban' else 0)), 'tepuk kecil': (0.3, syn('tepuk kecil')), 'tik': (0.32, syn('tik')),
    'ting': (0.5, lambda i, s: norm(mix((0, rec('sparkle_ting', semi=(i % 3) * 1.0), 1), (0, SYN['ting'](i), 0.45)))), 'tok': (0.42, syn('tok')),
    'tok atap': (0.95, lambda i, s: norm(mix((0, rec('body_thud_wood', semi=6), 1), (0.03, rec('spring_boing', semi=3), 0.6)))), 'tos': (0.95, one('high_five')),
    'twang': (0.6, one('rubber_snap', 4, 2)), 'uap': (0.55, lambda i, s: rec('steam_hiss', 0.1, 1.7)), 'usap': (0.3, syn('usap')),
    'wus': (0.42, lambda i, s: rec('fast_whoosh', semi=(-3, 0, -1.5, 1.5)[i % 4])), 'tamat': (0.4, syn('cinta')),
}
#: Yang bunyinya memuncak di tengah dimajukan, detik.
LEAD = {'wus': 0.11, 'kretek': 0.13, 'petok kaget': 0.06, 'tos': 0.34, 'cup': 0.05, 'jilat': 0.1}
#: Pasangan ucapan untuk isyarat mulut yang tidak punya baris di naskah.
MOUTH = {'kikik': 'w_kikik', 'cekikik': 'c_kikik', 'nyam': 'b_nyam'}
cues, count = J['cues'], {}
of = lambda name: [(t, g) for t, n, g, _ in cues if n == name]


def spans(l, gap):
    """Isyarat rapat jadi rentang: [mulai, selesai, kuat]."""
    out = []
    for t, g in l:
        if out and t - out[-1][1] <= gap:
            out[-1][1], out[-1][2] = t, max(out[-1][2], g)
        else:
            out.append([t, t, g])
    return out


for t, name, gain, shot in cues:
    i = count[name] = count.get(name, -1) + 1
    if name in MOUTH:
        speak(t, MOUTH[name], 0.62 + 0.3 * gain)
    elif name == 'dengkur':
        # Dengkur Walt: jelas hanya selama ia terlihat, selebihnya jauh di belakang. Berhenti saat ia terjaga.
        awake = any(BOOK[n]['who'] == 'walt' and a - 30 < t + 40 and t < b + 26 for a, b, n in said)
        side, deep = spot('walt', t + 20)
        near = deep > 0.4 and abs(side) < 1.1
        if not awake:
            put('efek', t, rec('old_man_snore'), 0.20 * min(1.0, 4.5 / max(3.0, deep)) if near else 0.05, np.clip(side, -1, 1) * 0.5 if near else 0.25)
    elif name in FX:
        level, make = FX[name]
        put('efek', t - LEAD.get(name, 0) * FPS, make(i, shot), level * gain, 0.2 * np.sin(i * 2.4 + len(name)))

# Whistle: panjangnya mengikuti kunci di udara, berhenti tepat saat kunci tertangkap.
for (t, g), end in zip(of('peluit naik'), (5437, 9384)):
    x = rec('slide_whistle_up')
    put('efek', t, edge(tempo(x, max(0.6, len(x) / R / ((end - t) / FPS))), 0.01, 0.06), 0.5 * g)
for (t, g), end in zip(of('peluit turun'), (5451, 9417)):
    x = rec('slide_whistle_down')
    put('efek', t, edge(tempo(x, max(0.6, len(x) / R / ((end - t) / FPS))), 0.01, 0.04), 0.55 * g)
# Siul pura-pura, burung pusing, dan genderang yang ujungnya jatuh di isyarat terakhir.
for t, g in of('siul moe'):
    put('efek', t, rec('innocent_whistling', 0.8, 2.3, 2), 0.3 * g, 0.4)
for t, g in of('siul ramai'):
    put('efek', t, rec('innocent_whistling'), 0.5 * g, -0.1)
for t0, t1, g in spans(of('pusing'), 40):
    put('efek', t0, rec('dizzy_birds'), 0.4)
for t0, t1, g in spans(of('genderang'), 9):
    d = max(0.7, (t1 - t0) / FPS)
    put('efek', t1 - 2.42 * FPS + max(0, 2.42 - d) * FPS, rec('snare_drum_roll', max(0, 2.42 - d), 3.1), 0.75)
for t in (4286, 4374):
    put('efek', t, rec('dizzy_birds'), 0.3, -0.2)


def bed(where, name, env, pan=(0.0, 0.0), start=0.0):
    """Rekaman berulang yang kuatnya mengikuti `env` = [[frame, kuat], …]."""
    x = read(f'{REPO}/public/audio/sfx/{name}.mp3', 2)
    a, b = max(0, int((env[0][0] - 6) / FPS * R)), min(N, int((env[-1][0] + 6) / FPS * R))
    f = int(0.4 * R)
    loop = x[:-f].copy()
    loop[:f] = loop[:f] * np.linspace(0, 1, f)[:, None] + x[-f:] * np.linspace(1, 0, f)[:, None]
    n, o = b - a, int(start * R)
    idx = (np.arange(n) + o) % len(loop)
    g = np.interp(np.arange(n) / R * FPS + a / R * FPS, [e[0] for e in env], [e[1] for e in env]).astype(np.float32)
    bus[where][a:b] += loop[idx] * g[:, None]


# Kunyahan: satu rentang = satu gigitan panjang.
for t0, t1, g in spans(of('kunyah'), 14):
    bed('efek', 'corn_munching_loop', [[t0 - 2, 0], [t0, 0.9 * g], [t1 + 3, 0.9 * g], [t1 + 6, 0]], start=3.7)
# Gerombolan berlari: kuatnya mengikuti dekat jauhnya di layar.
steps = of('langkah ramai')
if steps:
    env = [[steps[0][0] - 5, 0]] + [[t, 1.25 * g] for t, g in steps] + [[steps[-1][0] + 14, 0]]
    bed('efek', 'angry_mob_running_loop', env)
for t, g in of('gerombolan'):
    bed('efek', 'angry_mob_running_loop', [[t - 4, 0], [t + 4, 0.75 * g], [t + 34, 0.6 * g], [t + 52, 0]], start=4.0)

# ───────── suasana ─────────
#: Pasar menahan napas saat gerombolan datang, kembali ramai sesudahnya.
CALM = [[0, 0.5], [20, 0.34], [150, 0.3], [2400, 0.3], [4211, 0.3], [4238, 0.12], [4330, 0.26], [5453, 0.26], [5470, 0.1], [5660, 0.12], [5700, 0.3], [7700, 0.32], [7728, 0.03], [8180, 0.03], [8260, 0.3], [8600, 0.3], [8620, 0.1], [9040, 0.1], [9130, 0.3], [9600, 0.26], [9840, 0.2], [10030, 0.12], [10180, 0.26], [10650, 0.3], [10680, 0.08], [10900, 0.08], [10950, 0.3], [J['frames'], 0.34]]
bed('suasana', 'market_crowd_loop', CALM)
t = 40.0
while t < J['frames'] - 60:
    if not 7700 < t < 8200:
        put('suasana', t, bank['bird'], 0.035 * rng.uniform(0.5, 1), rng.uniform(-0.9, 0.9))
    t += rng.uniform(70, 170)

# ───────── musik ─────────
#: [mulai, selesai, musik, detik di dalam musik, kuat, fade masuk, fade keluar]. Mulai di ketukan, berhenti tepat di leluconnya.
#: Kuat boleh berupa [[frame, kuat], …]: judul, puncak, dan penutup lebih lantang.
BEAT = {'market_morning': (0.24, 103.0), 'sneaky_plan': (0.53, 102.5), 'rubber_tension': (0.56, 100.0), 'silly_romance': (0.34, 160.0), 'egg_battle': (0.27, 120.0), 'freedom_parade': (0.21, 118.0), 'angry_mob': (0.25, 169.5), 'wild_chase': (0.51, 113.5), 'cozy_relief': (0.57, 95.0)}
SCORE = [
    (0, 604, 'market_morning', 0.0, [[0, 1.9], [112, 1.9], [138, 1.0]], 0.02, 0.5),
    (742, 1120, 'sneaky_plan', 0.0, 0.95, 0.3, 0.6), (1187, 1486, 'rubber_tension', 0.0, 1.0, 0.4, 0.06),
    (1622, 1704, 'sneaky_plan', 34.0, 0.8, 0.4, 0.06), (1842, 1943, 'rubber_tension', 24.0, 0.95, 0.15, 0.05),
    (2184, 2459, 'sneaky_plan', 18.0, 0.95, 0.3, 0.05), (2486, 2572, 'rubber_tension', 28.0, 0.75, 0.2, 0.08), (2642, 2736, 'sneaky_plan', 56.0, 0.9, 0.15, 0.05),
    (2850, 2968, 'market_morning', 16.0, 0.9, 0.15, 0.6), (3028, 3074, 'sneaky_plan', 14.0, 0.75, 0.25, 0.05), (3172, 3374, 'silly_romance', 0.3, 1.1, 0.3, 0.05), (3462, 3550, 'silly_romance', 20.0, 1.0, 0.25, 0.05),
    (3629, 3696, 'sneaky_plan', 38.0, 0.8, 0.3, 0.08), (3798, 4212, 'rubber_tension', 17.0, 0.95, 0.15, 0.05),
    (4480, 4596, 'cozy_relief', 0.4, 0.8, 0.5, 0.8), (4614, 4720, 'sneaky_plan', 7.0, 0.8, 0.3, 0.1), (4850, 5061, 'sneaky_plan', 60.0, 0.95, 0.25, 0.05), (5156, 5404, 'sneaky_plan', 30.0, 0.85, 0.5, 0.06),
    (5700, 6031, 'wild_chase', 4.0, 0.95, 0.06, 0.06), (6098, 6604, 'egg_battle', 0.2, 1.1, 0.1, 0.06), (6681, 6775, 'rubber_tension', 26.0, 0.95, 0.2, 0.05),
    (6936, 7176, 'freedom_parade', 2.2, 1.0, 0.05, 0.7), (7186, 7346, 'sneaky_plan', 72.0, 0.8, 0.3, 0.05), (7428, 7727, 'freedom_parade', 20.0, [[7428, 1.1], [7630, 1.1], [7650, 1.5]], 0.1, 0.05), (7734, 8112, 'angry_mob', 0.2, 1.0, 0.6, 0.06),
    (8222, 8572, 'wild_chase', 0.4, 1.3, 0.04, 0.05), (8622, 8712, 'angry_mob', 10.0, 0.8, 0.3, 0.4), (8762, 8904, 'cozy_relief', 0.4, 0.9, 0.4, 0.05), (8944, 9096, 'wild_chase', 60.0, 1.25, 0.05, 0.05),
    (9206, 9338, 'market_morning', 32.0, 0.95, 0.1, 0.06), (9634, 9838, 'egg_battle', 20.0, 1.4, 0.06, 0.06),
    (10148, 10226, 'cozy_relief', 0.4, 0.85, 0.4, 0.4), (10300, 10652, 'cozy_relief', 7.6, 0.95, 0.5, 0.05), (10662, 10846, 'rubber_tension', 0.4, 0.7, 0.5, 0.06),
    (10940, 11188, 'wild_chase', 26.0, 1.0, 0.04, 0.35), (11210, 11272, 'rubber_tension', 26.0, 0.7, 0.3, 0.05), (11340, J['frames'], 'market_morning', -1, [[11340, 1.0], [11414, 1.0], [11432, 1.7]], 0.3, 0.2),
]
songs = {}
for a, b, name, at, gain, up, down in SCORE:
    if name not in songs:
        x = read(f'{REPO}/public/audio/music/{name}.mp3', 2)
        songs[name] = x * (0.1 / rms(x[np.abs(x).max(1) > 0.01]))
    x, first, beat = songs[name], BEAT[name][0], 60 / BEAT[name][1]
    d = (b - a) / FPS + down
    # −1 = akhir musiknya jatuh di akhir film.
    at = len(x) / R - d if at < 0 else first + round(max(0, at - first) / beat) * beat - 0.02
    s = x[int(max(0, at) * R):int((max(0, at) + d) * R)].copy()
    n, m = int(up * R), int(down * R)
    s[:n] *= np.linspace(0, 1, n)[:, None] ** 0.7
    s[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.3
    i = int(a / FPS * R)
    s = s[:N - i]
    if isinstance(gain, list):
        gain = np.interp(a + np.arange(len(s)) / R * FPS, [g[0] for g in gain], [g[1] for g in gain])[:, None]
    bus['musik'][i:i + len(s)] += (s * gain).astype(np.float32)
songs.clear()

# ───────── ruang dan mix ─────────
d = int(0.36 * R)
room = np.stack([rng.normal(size=d), rng.normal(size=d)], 1) * np.exp(-np.arange(d) / (0.085 * R))[:, None]
room = efek.lp(room.T, 4200).T
room = (room / np.sqrt((room ** 2).sum(0))).astype(np.float32)
for k, wet in (('efek', 0.17), ('ucapan', 0.10), ('musik', 0.12)):
    for c in (0, 1):
        bus[k][:, c] += wet * signal.oaconvolve(bus[k][:, c], room[:, c])[:N].astype(np.float32)


def follow(x, up, down):
    """Selubung keras suara yang cepat naik dan pelan turun, 200 kali per detik."""
    h = R // 200
    e = np.sqrt((x[:len(x) // h * h].reshape(-1, h, 2) ** 2).mean((1, 2)))
    out, v = np.zeros(len(e)), 0.0
    for i, q in enumerate(e):
        v += (q - v) * (1 - np.exp(-1 / (200 * (up if q > v else down))))
        out[i] = v
    return out


def spread(g):
    return np.interp(np.arange(N) / (R // 200), np.arange(len(g)), g).astype(np.float32)[:, None]


talk, hit = follow(bus['ucapan'], 0.03, 0.35), follow(bus['efek'], 0.004, 0.18)
# Musik dan suasana memberi jalan ke kata-kata, dan sebentar ke benturan besar. Efek kecil ikut mundur sedikit.
under = np.clip(talk / 0.045, 0, 1)
bus['musik'] *= spread(10 ** (-(under * 14 + np.clip((hit - 0.07) / 0.2, 0, 1) * 4) / 20))
bus['suasana'] *= spread(10 ** (-(under * 7) / 20))
bus['efek'] *= spread(10 ** (-(under * np.clip(1 - hit / 0.16, 0, 1) * 7) / 20)) * 0.62
total = sum(bus[k] for k in bus)
total = signal.sosfilt(signal.butter(2, 30, 'hp', fs=R, output='sos'), total, axis=0).astype(np.float32)
total[-int(0.4 * R):] *= np.linspace(1, 0, int(0.4 * R), dtype=np.float32)[:, None] ** 1.5


def limit(x, top):
    """Pembatas dengan pandangan ke depan 4 ms."""
    w = int(0.004 * R)
    need = np.minimum(1, top / np.maximum(np.abs(x).max(1), 1e-9))
    return x * uniform_filter1d(minimum_filter1d(need, 2 * w + 1), 2 * w + 1)[:, None]


def loudness(x):
    p = os.path.join(work, 'ukur.wav')
    sf.write(p, x, R)
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    s = r[r.rindex('Summary:'):]
    return [float(re.search(k + r':\s+(-?[\d.]+)', s).group(1)) for k in ('I', 'Peak', 'LRA')]


for _ in range(4):
    total = limit(total, 0.8)
    lufs, peak, lra = loudness(total)
    print(f'keras {lufs} LUFS, puncak {peak} dB, rentang {lra} LU')
    if abs(lufs + 15.0) < 0.3:
        break
    total = total * db(-15.0 - lufs)
total = limit(total, 0.8)

# ───────── periksa: tiap kalimat harus jelas di atas yang lain ─────────
def speech(x, a, b):
    s = x[int(a / FPS * R):int(b / FPS * R)].mean(1)
    return rms(efek.bp(s, 350, 4200)) if len(s) > 3000 else 1e-6


rest, weak = bus['musik'] + bus['efek'] + bus['suasana'], []
for a, b, name in said:
    gap = 20 * np.log10(speech(bus['ucapan'], a, b) / max(1e-5, speech(rest, a, b)))
    if gap < 6:
        weak.append((round(float(gap), 1), name, round(a / FPS, 1)))
print(len(said), 'ucapan,', len(weak), 'yang jaraknya ke bunyi lain di bawah 6 dB:', ' '.join(f'{n}@{t}={g}' for g, n, t in sorted(weak)))

os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
stems = sys.argv[4] if len(sys.argv) > 4 else None
wav = os.path.join(stems or work, 'jadi.wav')
if stems:
    os.makedirs(stems, exist_ok=True)
    for k, x in bus.items():
        sf.write(os.path.join(stems, k + '.wav'), x, R)
sf.write(wav, total, R)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '192k', OUT], check=True)
print(OUT, round(os.path.getsize(OUT) / 1e6, 2), 'MB', round(len(total) / R, 2), 'detik')
