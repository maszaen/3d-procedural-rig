"""Kunci · dialog tokoh: rekaman ElevenLabs (Eleven v4, bahasa Indonesia) jadi satu berkas suara dan data gerak mulut.

    python ucapan.py <folder rekaman> ../../media/dialog.mp3 ucapan.json

Folder rekaman berisi <id>.wav, naskah.json (id, who, text dengan tag nada), dan kata.json (waktu tiap kata).
Tiap baris dipangkas heningnya, jeda di tengahnya dirapatkan, lalu dijajarkan. `ucapan.json` mencatat letak, panjang, dan
bentuk mulut tiap frame film: `o` = terbuka 0..9, `r` = membulat 0..9 (0 = melebar). Butuh numpy, scipy, soundfile, ffmpeg.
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

SRC, OUT, DATA = sys.argv[1:4]
R, FPS = 44100, 24
# Jeda terpanjang yang dibiarkan di dalam satu kalimat, detik.
PAUSE, KEEP = 0.26, {'b_roti': 0.42, 'b_licin': 0.4, 'j_ohoh': 0.45, 'b_petir': 0.45, 'j_perut': 0.35, 'b_dia1': 0.42, 'j_awan': 0.4, 'b_dimana': 0.36, 'j_kena2': 0.4, 'w_siapa': 0.4, 'j_iniaku': 0.36, 'd_kuda': 0.4, 'b_haiayam': 0.4, 'j_nyambung': 0.36, 'b_tiga': 0.45, 'j_dorong': 0.4}
# Nada: Benny sedikit lebih tinggi supaya bedanya dengan Jack langsung terdengar.
PITCH = {'benny': 1.4, 'billy': 0.8}
# Bentuk mulut tiap huruf: terbuka, membulat.
SHAPE = {'a': (0.95, 0.35), 'e': (0.62, 0.2), 'i': (0.4, 0.0), 'o': (0.72, 0.85), 'u': (0.46, 1.0), 'm': (0.0, 0.4), 'b': (0.0, 0.4), 'p': (0.0, 0.4), 'f': (0.12, 0.3), 'v': (0.12, 0.3), 'w': (0.25, 0.9), 'y': (0.3, 0.1), 'h': (0.5, 0.4)}


def words_of(entry, text, span):
    if entry:
        return entry
    clean = re.sub(r'\[[^\]]*\]', '', text).strip()
    return [[span[0], span[1], clean]]


def handle(line, words):
    x, r = sf.read(f"{SRC}/{line['id']}.wav", dtype='float64')
    x = x if x.ndim == 1 else x.mean(1)
    x = signal.resample_poly(x, R, r) if r != R else x
    e = np.convolve(np.abs(x), np.ones(441) / 441, 'same')
    loud = e > max(0.004, 0.02 * e.max())
    on = np.nonzero(loud)[0]
    a, b = max(0, on[0] - int(0.02 * R)), min(len(x), on[-1] + int(0.07 * R))
    words = words_of(words, line['text'], (on[0] / R, on[-1] / R))
    # Jeda panjang dipotong di tengahnya.
    keep, cut, limit = [], [], KEEP.get(line['id'], PAUSE)
    quiet = e < max(0.006, 0.035 * e.max())
    i = a
    while i < b:
        if not quiet[i]:
            i += 1
            continue
        j = i
        while j < b and quiet[j]:
            j += 1
        if j - i > limit * R and i > a and j < b:
            half = int(limit * R / 2)
            cut.append((i + half, j - half))
        i = j
    at = a
    for p, q in cut:
        keep.append((at, p))
        at = q
    keep.append((at, b))
    out, fade = np.zeros(0), int(0.006 * R)
    for p, q in keep:
        seg = x[p:q].copy()
        if len(out):
            ramp = np.linspace(0, 1, fade)
            out[-fade:] = out[-fade:] * (1 - ramp) + seg[:fade] * ramp
            seg = seg[fade:]
        out = np.concatenate([out, seg])

    def when(s):
        n, total = s * R, 0
        for p, q in keep:
            if n <= q:
                return (total + max(0, n - p)) / R
            total += q - p
        return total / R
    words = [[when(s), when(t), w] for s, t, w in words]
    k = 2 ** (PITCH.get(line['who'], 0) / 12)
    if k != 1:
        out = signal.resample_poly(out, 1000, int(round(1000 * k)))
        words = [[s / k, t / k, w] for s, t, w in words]
    n = int(0.004 * R)
    out[:n] *= np.linspace(0, 1, n)
    n = int(0.03 * R)
    out[-n:] *= np.linspace(1, 0, n)
    return out, words


def mouth(x, words):
    n = int(np.ceil(len(x) / R * FPS)) + 1
    e = np.array([np.sqrt(np.mean(x[int(i / FPS * R):int((i + 1) / FPS * R)] ** 2)) if int((i + 1) / FPS * R) <= len(x) else 0 for i in range(n)])
    top = np.percentile(e[e > 0.02 * e.max()], 85)
    level = np.clip((20 * np.log10(e / top + 1e-6) + 24) / 24, 0, 1)
    o, r = np.zeros(n), np.full(n, 0.35)
    for i in range(n):
        t = (i + 0.5) / FPS
        for s, end, w in words:
            if s - 0.02 <= t <= end + 0.03:
                letters = [c for c in w.lower().replace('ng', 'n').replace('ny', 'n') if c.isalpha()]
                if letters:
                    c = letters[min(len(letters) - 1, max(0, int((t - s) / max(0.05, end - s) * len(letters))))]
                    op, ro = SHAPE.get(c, (0.3, 0.3))
                    o[i], r[i] = op * (0.35 + 0.75 * level[i]) if level[i] > 0.08 else 0, ro
                break
    # Mulut tidak pernah melompat: satu frame berbagi dengan tetangganya, bibir terkatup tetap terlihat.
    o = np.array([0.6 * o[i] + 0.2 * o[max(0, i - 1)] + 0.2 * o[min(n - 1, i + 1)] for i in range(n)])
    r = np.array([0.5 * r[i] + 0.25 * r[max(0, i - 1)] + 0.25 * r[min(n - 1, i + 1)] for i in range(n)])
    dig = lambda v: ''.join(str(int(round(min(1, max(0, q)) * 9))) for q in v)
    return dig(o), dig(r)


if __name__ == '__main__':
    lines, times = json.load(open(f'{SRC}/naskah.json')), json.load(open(f'{SRC}/kata.json'))
    parts, book, at = [], {}, 0
    for line in lines:
        x, words = handle(line, times.get(line['id']))
        o, r = mouth(x, words)
        clean = re.sub(r'\s+', ' ', re.sub(r'\[[^\]]*\]', '', line['text'])).strip()
        book[line['id']] = {'who': line['who'], 'text': clean, 'at': round(at / R, 4), 'len': round(len(x) / R, 3), 'words': [round(w[0], 2) for w in words], 'o': o, 'r': r}
        gap = np.zeros(int(0.25 * R))
        parts += [x, gap]
        at += len(x) + len(gap)
    tmp = os.path.join(tempfile.mkdtemp(), 'dialog.wav')
    sf.write(tmp, np.concatenate(parts), R, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-c:a', 'libmp3lame', '-b:a', '128k', OUT], check=True)
    with open(DATA, 'w') as f:
        f.write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v, ensure_ascii=False, separators=(",", ":"))}' for k, v in book.items()) + '\n}\n')
    print(len(book), 'baris', round(at / R, 1), 'detik', round(os.path.getsize(OUT) / 1e6, 2), 'MB', '| bicara', round(sum(v['len'] for v in book.values()), 1), 'detik')
