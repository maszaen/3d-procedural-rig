"""Campuran suara film akting: ucapan, musik, efek, dan suasana jadi satu berkas. Jamnya sama dengan gambar karena semua dari
jadwal adegan (`cue` dan `say` di naskahnya).

    npm run suara -- jack_benny/kunci keluar.mp3 [folder untuk lapisan terpisah]

Perintah itu menulis jadwalnya, lalu menjalankan `suara.py` di folder filmnya. Isinya cuma yang khusus film itu:

    from campur import Mix, rec
    m = Mix(loud={'walt': 0.5})            # siapa lebih keras atau pelan, dB
    m.voices()                             # semua ucapan
    m.effects()                            # semua bunyi yang dikenal ISYARAT di bawah
    m.bed('suasana', 'market_crowd_loop', [[0, 0.3], [m.frames, 0.3]])
    m.music([(0, 600, 'market_morning', 0, 1.0, 0.1, 0.5)])
    m.finish()

Ucapan dari media/<film>-dialog.mp3 (atau media/dialog.mp3 kalau projectnya cuma punya satu film) dan ucapan.json (dibuat ucapan.py), musik dan rekaman dari `public/audio` (daftarnya di
src/sound/library.ts), sisanya disintesis efek.py. Butuh numpy, scipy, mido, soundfile, dan program fluidsynth serta ffmpeg.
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

import efek
from efek import mix, norm, pitch
from gua import gema

R, FPS = 44100, 24
AUDIO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/audio'))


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
        shelf[name] = read(f'{AUDIO}/sfx/{name}.mp3')
    x = shelf[name][int(a * R):int(b * R) if b else None]
    return edge(pitch(x, semi) if semi else x)


def spans(cues, gap):
    """Isyarat rapat jadi rentang: [mulai, selesai, kuat]."""
    out = []
    for t, g in cues:
        if out and t - out[-1][1] <= gap:
            out[-1][1], out[-1][2] = t, max(out[-1][2], g)
        else:
            out.append([t, t, g])
    return out


# ───────── arti tiap nama bunyi ─────────
#: Diisi efek sintesis saat `Mix` dibuat.
SYN = {}
syn = lambda name: (lambda i, s: SYN[name](i))
cut = lambda name, spots, d, semi=0.0: (lambda i, s: rec(name, spots[i % len(spots)], spots[i % len(spots)] + d, semi + (i * 7 % 5 - 2) * 0.4))
#: Seperti `cut`, tapi tiap langkahnya disamakan kerasnya: rekaman langkah jarang rata.
strike = lambda name, spots, d, semi=0.0: (lambda i, s: norm(edge(rec(name, spots[i * 7 % len(spots)], spots[i * 7 % len(spots)] + d, semi + (i * 5 % 3 - 1) * 0.5), 0.003, min(0.15, d * 0.4)), (1, 0.82, 0.92, 0.75)[i % 4]))
one = lambda name, semi=0.0, wob=0.6: (lambda i, s: rec(name, semi=semi + ((i * 5) % 3 - 1) * wob))
SCALE = (0, 2, 4, 5, 7, 9, 11, 12)
#: Nama di `cue` → (kuat, bunyi(urutan ke-i, nama adegan)). Rekaman lebih dulu, sintesis untuk yang kecil-kecil.
ISYARAT = {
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
    'plok': (0.85, lambda i, s: rec('pie_splat', semi=(i * 5 % 7 - 3) * 0.7)), 'plok telur': (0.85, lambda i, s: rec('egg_splat', semi=(i * 5 % 7 - 3) * 0.7)),
    'plup': (0.6, one('cork_pop', -5)), 'pop': (0.8, one('cork_pop', -1, 1.5)), 'pop besar': (1.0, lambda i, s: norm(mix((0, rec('cork_pop', semi=-8), 1), (0, SYN['pop besar'](i), 0.8)))),
    'pop huruf': (0.34, lambda i, s: rec('bubble_pop', semi=SCALE[i % 8] - 2)), 'pop telur': (0.62, lambda i, s: rec('cork_pop', semi=SCALE[i % 7] - 1)),
    'prrt': (0.9, lambda i, s: edge(rec('horse_raspberry', 0.2, 1.0), 0.002, 0.18)), 'puk': (0.5, syn('puk')), 'putar kunci': (0.26, syn('putar kunci')), 'sadar': (0.4, syn('sadar')), 'sendawa': (0.8, one('hen_burp', -1)),
    'surga': (0.3, one('heavenly_choir', 2)), 'tabrakan': (1.0, one('pile_up_crash')), 'tap': (0.26, syn('tap')), 'tendang': (1.0, one('gate_kick', -1)),
    'tepuk': (0.72, lambda i, s: rec('cheek_slap')), 'tepuk kecil': (0.3, syn('tepuk kecil')), 'tik': (0.32, syn('tik')),
    'ting': (0.5, lambda i, s: norm(mix((0, rec('sparkle_ting', semi=(i % 3) * 1.0), 1), (0, SYN['ting'](i), 0.45)))), 'tok': (0.42, syn('tok')),
    'tok atap': (0.95, lambda i, s: norm(mix((0, rec('body_thud_wood', semi=6), 1), (0.03, rec('spring_boing', semi=3), 0.6)))), 'tos': (0.95, one('high_five')),
    'twang': (0.6, one('rubber_snap', 4, 2)), 'uap': (0.55, lambda i, s: rec('steam_hiss', 0.1, 1.7)), 'usap': (0.3, syn('usap')),
    # Film biasa: tali, papan, sepatu bot, koin, dan napas dari rekaman.
    'langkah': (1.25, cut('boots_wood_bridge', (0.03, 0.9, 1.78, 2.59, 3.45, 4.34, 5.24, 6.19, 7.13, 8.02, 8.86, 9.67), 0.6)), 'tumit': (0.75, one('boot_heels_snap', 0, 0)), 'injak': (0.95, one('boot_stomp_plank', -1, 0.6)),
    'derit papan': (0.85, lambda i, s: edge(rec(*(('plank_creak', 2.05, 3.85) if i % 2 == 0 else ('plank_creak_long', 2.6, 4.5))), 0.01, 0.2)),
    'tali tegang': (0.95, lambda i, s: edge(rec('rope_strain', 1.25, 2.8), 0.01, 0.12)), 'tali berderit': (0.3, lambda i, s: edge(rec('rope_creaks', *((0.1, 1.1), (1.35, 2.75))[i % 2]), 0.05, 0.2)),
    'serat': (0.85, lambda i, s: edge(rec(*(('rope_knot_picking', 0.48, 0.97), ('rope_knot_picking', 1.4, 2.06), ('rope_knot_tugs', 3.28, 3.92), ('rope_knot_picking', 2.62, 3.12), ('rope_knot_tugs', 4.28, 4.98))[i % 5]), 0.004, 0.05)),
    'simpul': (0.85, lambda i, s: norm(mix((0, edge(rec('rope_slip', 0.9, 1.5), 0.02, 0.1), 1), (0.42, rec('rope_knot_picking', 2.93, 3.1), 0.8)))),
    'kaget': (0.85, one('man_gasp', 0, 0)), 'napas': (0.6, lambda i, s: edge(rec('scared_breathing_slow', *((0.15, 1.05), (3.05, 3.95))[i % 2]), 0.04, 0.15)), 'kain': (0.65, one('coat_pocket', 0, 0)),
    'koin dijentik': (0.85, lambda i, s: edge(rec('coin_flick', 0, 0.47), 0.001, 0.02)), 'koin ditangkap': (0.7, lambda i, s: norm(mix((0, rec('coin_catch', 0.06, 0.45), 1), (0, rec('cheek_slap', semi=-9), 0.35)))), 'koin digesek': (0.5, lambda i, s: edge(rec('coin_turning', 2.1, 3.68), 0.05, 0.1)),
    'tambur': (0.5, cut('field_drum_hits', (0.045, 2.885, 6.225, 8.965), 1.1)), 'angin': (0.55, one('wind_gust', 0, 0)), 'kayu': (0.2, one('body_thud_wood', 7, 0.5)), 'dengus kuda': (0.4, one('horse_snort', 0, 0.5)),
    # Gudang, kamar, dan jembatan malam: koin di meja dan di lantai, botol kaca, pintu, lari di papan, senapan.
    'koin ditaruh': (0.75, one('coin_set_down', 0, 0)), 'koin didorong': (0.42, lambda i, s: edge(rec('coin_slide_wood', 0.3, 1.15), 0.06, 0.2)), 'koin dijentik kapten': (0.75, lambda i, s: norm(mix((0, rec('coin_flick', 0, 0.3), 1), (0.02, edge(rec('coin_slide_wood', 0.5, 1.05), 0.01, 0.2), 0.7)))),
    'koin jatuh': (0.9, lambda i, s: norm(mix((0, edge(rec('coin_spins_floor', 0, 0.85), 0.001, 0.25), 1), (0.6, edge(rec('coin_spins_floor', 5.75, 6.7), 0.25, 0.03), 0.8)))),
    'pena': (0.26, cut('pen_scratching', (0.15, 1.95, 3.7, 5.6, 7.3), 1.2)), 'botol digantung': (0.5, lambda i, s: rec('bottles_clinking', 3.98, 4.9)), 'botol bersentuhan': (0.75, lambda i, s: rec('bottles_clinking', 0.15, 2.3)), 'botol diangkat': (0.6, lambda i, s: rec('bottle_off_peg', 0.2, 1.6)),
    'botol diketuk': (0.6, cut('glass_taps_drop', (0.07, 1.12), 0.32)), 'tetes': (0.9, lambda i, s: rec('glass_taps_drop', 2.17, 2.6)), 'batuk': (0.85, lambda i, s: edge(rec(*(('child_coughs', 0, 0.56) if i % 2 == 0 else ('child_cough_tired', 0.13, 1.2))), 0.002, 0.08)),
    'gerendel': (0.6, lambda i, s: rec('door_latch', 0.08, 0.95, -1)), 'pintu kamar': (0.6, lambda i, s: edge(rec('cabin_door', 3.2, 5.2), 0.1, 0.3)), 'pintu pelan': (0.6, lambda i, s: edge(rec('door_creak_slow', 0.3 + 2.4 * (i % 3), 2.3 + 2.4 * (i % 3), -1), 0.15, 0.3)),
    'pintu didobrak': (0.9, lambda i, s: norm(mix((0, rec('gate_kick', semi=-5), 0.7), (0, rec('body_thud_wood', semi=-2), 1)))), 'papan derit': (1.0, lambda i, s: edge(rec('plank_creak', 2.05, 3.85, 1), 0.005, 0.2)), 'kursi jatuh': (0.9, one('chair_falls', 0, 0)), 'kursi geser': (0.6, lambda i, s: edge(norm(mix((0, rec('boot_scrapes', 0.48, 0.98, -7), 1), (0.03, rec('plank_creak', 2.05, 2.6, -3), 0.45))), 0.01, 0.08)),
    'dengkur': (0.5, lambda i, s: rec('old_man_snore', semi=-4 + 0.7 * (i % 3))), 'dengus': (0.7, lambda i, s: edge(rec('sleeper_snort', 0.45, 2.3, -1), 0.02, 0.4)), 'bot geser': (0.5, cut('boot_scrapes', (0.48, 0.95, 1.7), 0.36, -4)), 'bot jatuh': (0.95, one('boot_stomp_plank', -2, 0)),
    'lutut': (0.32, one('body_thud_wood', 4)), 'selimut': (0.5, one('coat_pocket', -3)), 'saku': (0.5, one('coat_pocket', 1)), 'kelopak': (0.1, lambda i, s: rec('coat_pocket', 0.3, 0.5, 6)),
    'bot tanah': (0.3, cut('boots_wood_bridge', (0.03, 0.9, 1.78, 2.59, 3.45, 4.34), 0.3, -7)), 'lari papan': (0.8, cut('run_wood_bridge', (2.05, 2.55, 3.06, 3.55, 4.34, 4.86, 5.39), 0.25)), 'lari jembatan': (0.8, cut('run_wood_bridge', (2.05, 2.55, 3.06, 3.55, 4.34, 4.86, 5.39), 0.25, -1.5)),
    'langkah kayu': (1.1, cut('boots_wood_bridge', (0.03, 0.9, 1.78, 2.59, 3.45, 4.34, 5.24, 6.19, 7.13, 8.02, 8.86, 9.67), 0.6)), 'senapan dikokang': (0.9, one('rifles_cocked', 0, 0)),
    'wus': (0.42, lambda i, s: rec('fast_whoosh', semi=(-3, 0, -1.5, 1.5)[i % 4])), 'tamat': (0.4, syn('cinta')),
    # Malam di benteng: dadu dan tawa di dekat api, mengendap di pasir, lari sekencangnya di tanah, mengerem di papan.
    'dadu kocok': (0.3, lambda i, s: norm(edge(rec('dice_shake_throw', *((0.25, 2.1), (3.72, 5.58))[i % 2]), 0.05, 0.05))), 'dadu jatuh': (0.42, lambda i, s: norm(edge(rec('dice_shake_throw', *((2.63, 3.34), (6.49, 6.98))[i % 2]), 0.001, 0.06))),
    'tawa prajurit': (0.4, lambda i, s: norm(edge(rec('campfire_men_laughing', *((0.15, 4.6), (12.15, 14.2), (5.3, 7.8), (15.2, 16.8), (7.8, 9.1), (19.5, 21.3))[i % 6]), 0.08, 0.35))),
    'langkah endap': (0.42, strike('sneak_steps_sand', (0.98, 1.75, 2.55, 3.36, 4.18, 5.0, 5.95, 6.8, 9.31, 10.02, 10.72, 11.32, 12.55, 13.15, 13.78, 14.4, 15.05, 15.7, 16.32), 0.5)),
    'lari tanah': (0.62, strike('run_dirt_fast', (0.57, 0.98, 1.2, 1.39, 1.59, 2.01, 2.23, 2.44, 2.66, 3.11, 3.32, 3.54, 3.74, 3.96, 4.57, 4.77, 4.98, 5.18, 5.44), 0.19)),
    'langkah kain': (0.3, strike('slipper_steps_wood', (0.77, 1.46, 2.2, 2.94, 3.61, 4.41, 5.16, 6.08), 0.5)), 'langkah jembatan': (1.15, cut('boots_wood_bridge', (0.03, 0.9, 1.78, 2.59, 3.45, 4.34, 5.24, 6.19, 7.13, 8.02, 8.86, 9.67), 0.6)),
    'mengerem': (0.8, lambda i, s: norm(mix((0, edge(rec('skid_wood_planks', 0.12, 1.15), 0.03, 0.3), 1), (0.72, rec('boot_stomp_plank', semi=-1), 0.7)))), 'lutut jatuh': (0.8, lambda i, s: norm(edge(rec('knees_drop_wood', *((0.6, 1.35), (2.38, 3.05))[i % 2]), 0.002, 0.15))),
    'papan menara': (0.34, lambda i, s: norm(edge(rec('plank_creak_long', 2.9, 4.5, -2), 0.1, 0.1))), 'batuk jauh': (0.3, lambda i, s: efek.lp(norm(edge(rec('child_coughs', 0, 2.1), 0.002, 0.1)), 1100)),
    'angin masuk': (0.75, lambda i, s: norm(edge(rec('wind_gust_long', 0.1, 4.7), 0.1, 0.8))), 'pintu terbanting': (0.95, lambda i, s: norm(edge(rec('door_slam_wood', 1.955, 3.5), 0.001, 0.5))),
    'botol ramai': (0.6, lambda i, s: norm(mix((0, rec('bottles_clinking', 0.1, 2.2), 1), (0.16, rec('bottles_clinking', 3.75, 4.9, 2), 0.7), (0.42, rec('bottles_clinking', 0.1, 1.0, -2), 0.8), (0.75, rec('bottles_clinking', 1.55, 3.1, 3), 0.8), (1.05, rec('bottles_clinking', 3.75, 4.9, -1), 0.6), (1.5, rec('bottles_clinking', 0.1, 0.9, 1), 0.35)))),
    # Pintu gudang, ketukan, gebrakan meja, batu kecil kena tong.
    'ketuk pintu': (0.8, lambda i, s: norm(edge(rec('door_knocks', *((0.765, 1.02), (1.02, 1.3), (1.32, 1.95))[i % 3]), 0.002, 0.05), (0.85, 0.8, 1)[i % 3])), 'pintu gudang': (0.55, lambda i, s: norm(edge(rec('wooden_barn_door', 6.88, 7.75), 0.03, 0.25))),
    'meja digebrak': (1.0, lambda i, s: norm(edge(rec('desk_slam', 1.945, 2.95), 0.001, 0.3))), 'batu tong': (0.8, lambda i, s: norm(edge(rec('stone_on_barrel', 0.41, 1.9), 0.001, 0.4))),
    'kuda tenang': (0.4, lambda i, s: norm(edge(rec('horse_nicker_soft', *((0.45, 2.05), (3.35, 4.85))[i % 2]), 0.05, 0.2))),
    # Lentera besi jatuh ke tanah: badannya dulu, gagangnya menyusul, kacanya bergetar. Tali di pergelangan ditarik sampai berderit.
    'lentera jatuh': (0.8, lambda i, s: norm(mix((0, edge(rec('stone_on_barrel', 0.41, 1.0, 5), 0.001, 0.2), 1), (0.015, rec('jail_bars_rattle', 0.2, 0.62, 7), 0.4), (0.03, rec('glass_taps_drop', 0.07, 0.4, -4), 0.55), (0.2, edge(rec('lantern_squeak', 0.3, 1.1), 0.02, 0.2), 0.45)))),
    'tali dikencangkan': (0.85, lambda i, s: norm(mix((0, edge(rec('rope_knot_tugs', *((3.28, 3.92), (4.28, 4.98))[i % 2]), 0.004, 0.08), 1), (0.05, edge(rec('rope_strain', 1.25, 2.1), 0.02, 0.2), 0.8)))),
    'tarik napas': (0.4, lambda i, s: norm(edge(rec('man_held_tears', *((0.12, 2.25), (6.1, 7.7), (8.0, 9.5))[i % 3]), 0.08, 0.2))), 'menahan tangis': (0.45, lambda i, s: norm(edge(rec('man_held_tears', *((2.62, 4.25), (10.2, 11.7))[i % 2]), 0.02, 0.2))),
}
#: Yang bunyinya memuncak di tengah dimajukan, detik.
LEAD = {'angin': 0.7, 'kaget': 0.16, 'wus': 0.11, 'kretek': 0.13, 'petok kaget': 0.06, 'tos': 0.34, 'cup': 0.05, 'jilat': 0.1}
#: Musik perpustakaan: ketukan pertama (detik) dan ketukan per menit, supaya potongannya mulai tepat di ketukan.
LAGU = {'market_morning': (0.24, 103.0), 'night_road': (0.78, 75.0), 'sneaky_plan': (0.53, 102.5), 'rubber_tension': (0.56, 100.0), 'silly_romance': (0.34, 160.0), 'egg_battle': (0.27, 120.0), 'freedom_parade': (0.21, 118.0), 'angry_mob': (0.25, 169.5), 'wild_chase': (0.51, 113.5), 'cozy_relief': (0.57, 95.0), 'dawn_dread': (0.39, 158.9), 'bedside_lullaby': (0.1, 60.0), 'night_sneak': (0.0, 60.0), 'bridge_chase': (0.0, 150.0), 'begging_cello': (0.0, 6000.0), 'bedside_guitar': (0.0, 6000.0), 'stealth_heartbeat': (0.0, 60.0), 'low_strings_surrounded': (0.0, 6000.0)}


def follow(x, up, down):
    """Selubung keras suara yang cepat naik dan pelan turun, 200 kali per detik."""
    h = R // 200
    e = np.sqrt((x[:len(x) // h * h].reshape(-1, h, 2) ** 2).mean((1, 2)))
    out, v = np.zeros(len(e)), 0.0
    for i, q in enumerate(e):
        v += (q - v) * (1 - np.exp(-1 / (200 * (up if q > v else down))))
        out[i] = v
    return out


def limit(x, top):
    """Pembatas dengan pandangan ke depan 4 ms."""
    w = int(0.004 * R)
    need = np.minimum(1, top / np.maximum(np.abs(x).max(1), 1e-9))
    return x * uniform_filter1d(minimum_filter1d(need, 2 * w + 1), 2 * w + 1)[:, None]


def speech(x, a, b):
    """Kuatnya bagian suara tempat kata-kata terdengar, antara frame a dan b."""
    s = x[int(a / FPS * R):int(b / FPS * R)].mean(1)
    return rms(efek.bp(s, 350, 4200)) if len(s) > 3000 else 1e-6


class Mix:
    """Satu film. `loud` = tokoh yang dikeraskan atau dipelankan, dB. `ride` 0..1 = kata yang diucapkan pelan diangkat mendekati
    kata yang keras, seperti tangan penata suara di fader. Semua waktu = frame film."""

    def __init__(self, loud=None, seed=1887, ride=0.0):
        plan, sf2, self.out = sys.argv[1:4]
        self.stems = sys.argv[4] if len(sys.argv) > 4 else None
        here = os.path.dirname(os.path.abspath(sys.argv[0]))
        self.plan, self.book = json.load(open(plan)), json.load(open(f'{here}/ucapan.json'))
        own = f'{here}/../../media/{os.path.basename(here)}-dialog.mp3'
        self.dialog = read(own if os.path.exists(own) else f'{here}/../../media/dialog.mp3')
        self.frames, self.cues = self.plan['frames'], self.plan['cues']
        self.n = int(self.frames / FPS * R)
        self.bus = {k: np.zeros((self.n, 2), np.float32) for k in ('ucapan', 'efek', 'suasana', 'musik')}
        self.loud, self.said, self.ride = loud or {}, [], ride
        self.work, self.rng = tempfile.mkdtemp(), np.random.default_rng(seed)
        made, self.bank, _ = efek.build(sf2, self.work, {'snort': (read(f'{AUDIO}/sfx/horse_snort.mp3'), R)})
        SYN.update(made)

    # ───────── menaruh bunyi ─────────
    def put(self, where, frame, x, gain=1.0, pan=0.0):
        i = int(frame / FPS * R)
        if i < 0:
            x, i = x[-i:], 0
        x = x[:max(0, self.n - i)]
        a = (float(np.clip(pan, -1, 1)) + 1) * np.pi / 4
        self.bus[where][i:i + len(x), 0] += x * gain * np.cos(a) * 1.414
        self.bus[where][i:i + len(x), 1] += x * gain * np.sin(a) * 1.414

    def bed(self, where, name, env, start=0.0, until=None, even=False):
        """Rekaman berulang yang kuatnya mengikuti `env` = [[frame, kuat], …], dimulai dari detik `start` rekamannya. Dengan
        `until` yang diulang cuma bagian `start` sampai `until`. `even` = semua rekaman disamakan kerasnya dulu, jadi kuat 0,2
        berarti sama pelannya untuk suasana apa pun."""
        x = read(f'{AUDIO}/sfx/{name}.mp3', 2)
        if until:
            x, start = x[int(start * R):int(until * R)], 0.0
        if even:
            x = x * (0.05 / rms(x))
        a, b = max(0, int((env[0][0] - 6) / FPS * R)), min(self.n, int((env[-1][0] + 6) / FPS * R))
        f = int(0.4 * R)
        loop = x[:-f].copy()
        loop[:f] = loop[:f] * np.linspace(0, 1, f)[:, None] + x[-f:] * np.linspace(1, 0, f)[:, None]
        n, o = b - a, int(start * R)
        idx = (np.arange(n) + o) % len(loop)
        g = np.interp(np.arange(n) / R * FPS + a / R * FPS, [e[0] for e in env], [e[1] for e in env]).astype(np.float32)
        self.bus[where][a:b] += loop[idx] * g[:, None]

    def spot(self, who, t):
        """Kiri-kanan dan jarak tokoh di layar pada frame `t`."""
        track = self.plan['track'].get(who)
        return track[min(len(track) - 1, max(0, int(t / 6)))] if track else (0.0, 5.0)

    def of(self, name):
        """Semua isyarat bernama itu: [frame, kuat]."""
        return [(t, g) for t, n, g, _ in self.cues if n == name]

    # ───────── ucapan ─────────
    def line(self, name):
        l = self.book[name]
        x = self.dialog[int(l['at'] * R):int((l['at'] + l['len']) * R)]
        x = efek.hp(x, 95)
        x = x + 0.28 * efek.bp(x, 2200, 5200)
        e = np.sqrt(uniform_filter1d(x ** 2, int(0.02 * R)) + 1e-12)
        loud = rms(x[e > 0.12 * e.max()])
        # Bisik tetap lebih pelan dan teriak tetap lebih keras, tapi selisihnya dirapatkan.
        if self.ride:
            slow = np.sqrt(uniform_filter1d(x ** 2, int(0.3 * R)) + 1e-12)
            x = x * uniform_filter1d(np.clip((loud / np.maximum(slow, 0.12 * loud)) ** self.ride, 1, db(8)), int(0.12 * R))
        x = x * db(-19 - 20 * np.log10(loud)) * (loud / 0.11) ** 0.12
        e = np.sqrt(uniform_filter1d(x ** 2, int(0.012 * R)) + 1e-12)
        over = np.maximum(1, e / 0.13)
        return edge(x * over ** -0.55, 0.003, 0.03)

    def speak(self, t, name, gain=1.0):
        who = self.book[name]['who']
        side, deep = self.spot(who, t + 4)
        # Yang jauh sedikit mengecil, tapi kata-katanya tetap jelas.
        far = min(1.0, (6.0 / max(6.0, deep)) ** 0.42)
        x = self.line(name)
        # Teriakan pedagang di kejauhan bagian dari keramaian: musiknya tidak perlu mundur untuk mereka.
        crowd = gain <= 0.5
        self.put('efek' if crowd else 'ucapan', t, x, gain * far * db(self.loud.get(who, 0)) / (0.62 if crowd else 1), np.clip(side, -1, 1) * 0.42)
        if not crowd:
            self.said.append((t, t + len(x) / R * FPS, name))

    def voices(self):
        for t, name, who, gain in self.plan['voices']:
            self.speak(t, name, gain)

    # ───────── efek ─────────
    def effects(self, more=None, mouths=None, own=None):
        """Semua isyarat yang dikenal. `more` = tambahan atau pengganti ISYARAT, `mouths` = isyarat yang diucapkan tokoh (nama →
        id ucapan), `own` = isyarat yang ditangani sendiri: nama → fungsi(frame, urutan ke-i, kuat)."""
        table, mouths, own, count = {**ISYARAT, **(more or {})}, mouths or {}, own or {}, {}
        for t, name, gain, shot in self.cues:
            i = count[name] = count.get(name, -1) + 1
            if name in mouths:
                self.speak(t, mouths[name], 0.62 + 0.3 * gain)
            elif name in own:
                own[name](t, i, gain)
            elif name in table:
                level, make = table[name]
                self.put('efek', t - LEAD.get(name, 0) * FPS, make(i, shot), level * gain, 0.2 * np.sin(i * 2.4 + len(name)))

    def whistle(self, name, recording, ends, gain, fade=0.05):
        """Siulan yang panjangnya mengikuti benda di udara dan berhenti tepat di `ends`, satu frame untuk tiap isyarat `name`."""
        for (t, g), end in zip(self.of(name), ends):
            x = rec(recording)
            self.put('efek', t, edge(tempo(x, max(0.6, len(x) / R / ((end - t) / FPS))), 0.01, fade), gain * g)

    def rolls(self):
        """Isyarat yang menyambung: burung pusing, dan genderang yang ujungnya jatuh di isyarat terakhir."""
        for t0, t1, g in spans(self.of('pusing'), 40):
            self.put('efek', t0, rec('dizzy_birds'), 0.4)
        for t0, t1, g in spans(self.of('genderang'), 9):
            d = max(0.7, (t1 - t0) / FPS)
            self.put('efek', t1 - 2.42 * FPS + max(0, 2.42 - d) * FPS, rec('snare_drum_roll', max(0, 2.42 - d), 3.1), 0.75)

    def loops(self):
        """Isyarat yang jadi satu rekaman panjang: mengunyah, dan gerombolan berlari yang kuatnya mengikuti dekat jauhnya di layar."""
        for t0, t1, g in spans(self.of('kunyah'), 14):
            self.bed('efek', 'corn_munching_loop', [[t0 - 2, 0], [t0, 0.9 * g], [t1 + 3, 0.9 * g], [t1 + 6, 0]], start=3.7)
        steps = self.of('langkah ramai')
        if steps:
            self.bed('efek', 'angry_mob_running_loop', [[steps[0][0] - 5, 0]] + [[t, 1.25 * g] for t, g in steps] + [[steps[-1][0] + 14, 0]])
        for t, g in self.of('gerombolan'):
            self.bed('efek', 'angry_mob_running_loop', [[t - 4, 0], [t + 4, 0.75 * g], [t + 34, 0.6 * g], [t + 52, 0]], start=4.0)

    # ───────── suasana dan musik ─────────
    def birds(self, gain=0.035, where=lambda t: True):
        """Kicau burung sesekali, di frame yang diizinkan `where`."""
        t = 40.0
        while t < self.frames - 60:
            if where(t):
                self.put('suasana', t, self.bank['bird'], gain * self.rng.uniform(0.5, 1), self.rng.uniform(-0.9, 0.9))
            t += self.rng.uniform(70, 170)

    def music(self, score):
        """`score` = [(mulai, selesai, musik, detik di dalam musik, kuat, fade masuk, fade keluar), …]. Mulai di ketukan, berhenti
        tepat di leluconnya. Detik −1 = akhir musiknya jatuh di akhir potongan. Kuat boleh berupa [[frame, kuat], …]. Yang kedelapan,
        kalau ada, mengolah potongannya: terdengar dari jauh, dari balik dinding."""
        songs = {}
        for a, b, name, at, gain, up, down, *how in score:
            if name not in songs:
                x = read(f'{AUDIO}/music/{name}.mp3', 2)
                songs[name] = x * (0.1 / rms(x[np.abs(x).max(1) > 0.01]))
            x, (first, bpm) = songs[name], LAGU.get(name, (0.0, 100.0))
            beat, d = 60 / bpm, (b - a) / FPS + down
            at = len(x) / R - d if at < 0 else first + round(max(0, at - first) / beat) * beat - 0.02
            s = x[int(max(0, at) * R):int((max(0, at) + d) * R)].copy()
            for fn in how:
                s = fn(s)
            n, m = int(up * R), int(down * R)
            s[:n] *= np.linspace(0, 1, n)[:, None] ** 0.7
            s[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.3
            i = int(a / FPS * R)
            s = s[:self.n - i]
            if isinstance(gain, list):
                gain = np.interp(a + np.arange(len(s)) / R * FPS, [g[0] for g in gain], [g[1] for g in gain])[:, None]
            self.bus['musik'][i:i + len(s)] += (s * gain).astype(np.float32)

    # ───────── ruang dan hasil akhir ─────────
    def space(self, a, b, d=1.8, wet=0.4, dark=2600, of=('efek', 'ucapan'), tail=0.2):
        """Di antara frame `a` dan `b` semuanya bergema `d` detik: gua, gudang kosong, gereja. Dipanggil sesudah semua bunyinya ditaruh.
        Waktu gambarnya pindah tempat gemanya ikut hilang dalam `tail` detik."""
        i, j = int(a / FPS * R), min(self.n, int(b / FPS * R))
        last, room = min(self.n, j + int(tail * R)), gema(d, dark)
        for k in of:
            for c in (0, 1):
                y = signal.oaconvolve(edge(self.bus[k][i:j, c].astype(np.float64), 0.004, 0.004), room[:, c])[:last - i]
                y[j - i:] *= np.linspace(1, 0, last - j) ** 1.5
                self.bus[k][i:last, c] += (wet * y).astype(np.float32)

    def loudness(self, x):
        p = os.path.join(self.work, 'ukur.wav')
        sf.write(p, x, R)
        r = subprocess.run(['ffmpeg', '-hide_banner', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
        s = r[r.rindex('Summary:'):]
        return [float(re.search(k + r':\s+(-?[\d.]+)', s).group(1)) for k in ('I', 'Peak', 'LRA')]

    def finish(self, lufs=-15.0, duck=14.0, back=0.35):
        """Ruang, musik yang mundur saat ada yang bicara, kerasnya disamakan ke `lufs`, lalu ditulis. Kalimat yang kurang jelas
        dilaporkan. `duck` = seberapa jauh musiknya mundur (dB), `back` = secepat apa ia kembali (detik): musik yang memang pelan cukup
        mundur sedikit dan kembali perlahan, supaya tidak terdengar memompa."""
        bus, total_n = self.bus, self.n
        d = int(0.36 * R)
        room = np.stack([self.rng.normal(size=d), self.rng.normal(size=d)], 1) * np.exp(-np.arange(d) / (0.085 * R))[:, None]
        room = efek.lp(room.T, 4200).T
        room = (room / np.sqrt((room ** 2).sum(0))).astype(np.float32)
        for k, wet in (('efek', 0.17), ('ucapan', 0.10), ('musik', 0.12)):
            for c in (0, 1):
                bus[k][:, c] += wet * signal.oaconvolve(bus[k][:, c], room[:, c])[:total_n].astype(np.float32)
        spread = lambda g: np.interp(np.arange(total_n) / (R // 200), np.arange(len(g)), g).astype(np.float32)[:, None]
        talk, hit = follow(bus['ucapan'], 0.03, back), follow(bus['efek'], 0.004, 0.18)
        # Musik dan suasana memberi jalan ke kata-kata, dan sebentar ke benturan besar. Efek kecil ikut mundur sedikit.
        under = np.clip(talk / 0.045, 0, 1)
        bus['musik'] *= spread(10 ** (-(under * duck + np.clip((hit - 0.07) / 0.2, 0, 1) * 4) / 20))
        bus['suasana'] *= spread(10 ** (-(under * 7) / 20))
        bus['efek'] *= spread(10 ** (-(under * np.clip(1 - hit / 0.16, 0, 1) * 7) / 20)) * 0.62
        total = sum(bus[k] for k in bus)
        total = signal.sosfilt(signal.butter(2, 30, 'hp', fs=R, output='sos'), total, axis=0).astype(np.float32)
        total[-int(0.4 * R):] *= np.linspace(1, 0, int(0.4 * R), dtype=np.float32)[:, None] ** 1.5
        for _ in range(4):
            total = limit(total, 0.8)
            now, peak, lra = self.loudness(total)
            print(f'keras {now} LUFS, puncak {peak} dB, rentang {lra} LU')
            if abs(now - lufs) < 0.3:
                break
            total = total * db(lufs - now)
        total = limit(total, 0.8)

        rest, weak = bus['musik'] + bus['efek'] + bus['suasana'], []
        for a, b, name in self.said:
            gap = 20 * np.log10(speech(bus['ucapan'], a, b) / max(1e-5, speech(rest, a, b)))
            if gap < 6:
                weak.append((round(float(gap), 1), name, round(a / FPS, 1)))
        print(len(self.said), 'ucapan,', len(weak), 'yang jaraknya ke bunyi lain di bawah 6 dB:', ' '.join(f'{n}@{t}={g}' for g, n, t in sorted(weak)))

        os.makedirs(os.path.dirname(os.path.abspath(self.out)), exist_ok=True)
        wav = os.path.join(self.stems or self.work, 'jadi.wav')
        if self.stems:
            os.makedirs(self.stems, exist_ok=True)
            for k, x in bus.items():
                sf.write(os.path.join(self.stems, k + '.wav'), x, R)
        sf.write(wav, total, R)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '192k', self.out], check=True)
        print(self.out, round(os.path.getsize(self.out) / 1e6, 2), 'MB', round(len(total) / R, 2), 'detik')
