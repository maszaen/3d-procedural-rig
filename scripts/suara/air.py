"""Bunyi air, tali, dan mesiu yang disintesis: badan masuk air, muncul lagi, di dalam air, peluru di air, tali dipotong urat demi urat.
Dipakai di `suara.py` sebuah film:

    from air import cebur, muncul, dalam_air
    m.put('efek', frame, cebur(), 1.0)

Semua kembaliannya satu saluran, puncaknya sekitar 1, laju 44100.
"""
import numpy as np

from efek import R, T, ar, bp, hp, lp, mix, noise, norm, tone

rng = np.random.default_rng(1887)


def env(n, points):
    """Lengkung kuat: [[detik, kuat], …]."""
    t = np.arange(n) / R
    return np.interp(t, [p[0] for p in points], [p[1] for p in points])


def dimmed(x, f0, f1, d):
    """Dari terang ke redup: tapis lolos bawah yang turun dari f0 ke f1 selama d detik."""
    n, steps = len(x), 14
    out, t = np.zeros(n), np.arange(n) / R
    u = np.clip(t / d, 0, 1) * (steps - 1)
    for k in range(steps):
        w = np.clip(1 - np.abs(u - k), 0, 1)
        if w.any():
            out += lp(x, f0 * (f1 / f0) ** (k / (steps - 1))) * w
    return out


def tetes(d, n=40, lo=900, hi=3600):
    """Butir air yang jatuh kembali ke mukanya."""
    x = np.zeros(int(d * R))
    for _ in range(n):
        i, f, l = int(rng.random() ** 1.6 * (d - 0.12) * R), rng.uniform(lo, hi), rng.uniform(0.012, 0.05)
        y = tone([f, f * rng.uniform(1.1, 1.5)], l) * ar(int(l * R), 0.002, l / 3)
        x[i:i + len(y)] += y[:len(x) - i] * rng.uniform(0.2, 1)
    return x


def cebur(d=3.4, big=1.0):
    """Badan jatuh dari tinggi ke air: hantaman, semburan, rongga yang menutup, lalu tetesannya."""
    n = int(d * R)
    hit = tone([95 / big, 38 / big], 0.7) * ar(int(0.7 * R), 0.004, 0.16)
    burst = dimmed(noise(d), 11000, 700, 0.75) * env(n, [[0, 0], [0.006, 1], [0.12, 0.62], [0.5, 0.24], [1.4, 0.05], [d, 0]])
    close = bp(noise(1.0), 120, 620) * env(R, [[0, 0], [0.1, 1], [0.35, 0.4], [1.0, 0]])
    rain = hp(noise(d), 2400) * env(n, [[0, 0], [0.28, 0], [0.62, 0.32], [1.4, 0.12], [d, 0]]) * (0.5 + 0.5 * lp(np.abs(noise(d)), 24) * 1.3)
    return norm(mix((0, hit, 0.95), (0, burst, 1.5), (0.24, close, 1.5), (0, rain, 0.7), (0.5, tetes(d - 0.6, 60), 0.16)))


def muncul(d=2.6):
    """Kepala menembus permukaan: air yang terangkat, lalu tumpah."""
    n = int(d * R)
    rush = bp(noise(d), 380, 7000) * env(n, [[0, 0], [0.05, 0.75], [0.11, 1], [0.3, 0.42], [0.8, 0.12], [d, 0]])
    low = lp(noise(0.6), 260) * env(int(0.6 * R), [[0, 0], [0.05, 1], [0.6, 0]])
    return norm(mix((0, rush, 1.3), (0, low, 1.6), (0.25, tetes(d - 0.4, 70, 1100, 4200), 0.3)))


def percik(i=0, d=0.7):
    """Tangan atau batu kecil di air."""
    n = int(d * R)
    return norm(mix((0, bp(noise(d), 500 + 160 * (i % 4), 6500) * env(n, [[0, 0], [0.02, 1], [0.16, 0.35], [d, 0]]), 1), (0.05, tetes(d - 0.1, 14), 0.35)))


def gelembung(d=1.2, n=18, lo=280, hi=950):
    x = np.zeros(int(d * R))
    for _ in range(n):
        l, f = rng.uniform(0.03, 0.1), rng.uniform(lo, hi)
        i = int(rng.random() * (d - 0.12) * R)
        y = tone([f, f * rng.uniform(1.25, 1.9)], l) * ar(int(l * R), 0.006, l / 2.4)
        x[i:i + len(y)] += y[:len(x) - i] * rng.uniform(0.25, 1)
    return norm(lp(x, 2600))


def dalam_air(d):
    """Dunia di bawah permukaan: gemuruh rendah yang bergerak pelan, hampir hening."""
    n = int(d * R)
    slow = 0.72 + 0.28 * lp(noise(d), 0.5) / 0.004 * 0.02
    x = lp(noise(d), 150, 4) * 5 + lp(noise(d), 420) * 0.32
    y = np.stack([x, np.roll(x, int(0.013 * R))], 1) * np.clip(slow, 0.45, 1.2)[:, None]
    f = min(n // 3, int(0.12 * R))
    y[:f] *= np.linspace(0, 1, f)[:, None]
    y[-f:] *= np.linspace(1, 0, f)[:, None]
    return (y / (np.abs(y).max() + 1e-9)).astype(np.float32)


def peluru_air(i=0):
    """Peluru yang masuk ke air, didengar dari dalam: desis pendek yang langsung kehabisan tenaga."""
    d = 0.55
    n = int(d * R)
    zip_ = dimmed(noise(d), 7200 - 700 * (i % 3), 420, 0.2) * env(n, [[0, 0], [0.004, 1], [0.09, 0.5], [0.24, 0.1], [d, 0]])
    return norm(mix((0, zip_, 1.4), (0, tone([190, 70], 0.16) * ar(int(0.16 * R), 0.002, 0.04), 0.8), (0.1, gelembung(0.4, 8), 0.25)))


def gergaji(i=0, d=0.36):
    """Satu tarikan pisau di serat tali."""
    n = int(d * R)
    grain = np.clip(lp(np.abs(noise(d)), 90) * 9 - 0.25, 0, 1)
    return norm(bp(noise(d), 1300 + 200 * (i % 3), 5200) * grain * env(n, [[0, 0], [0.05, 0.8], [d * 0.7, 1], [d, 0]]))


def urat(i=0, last=False):
    """Satu untai tali putus: letupan kering dan ujungnya yang memuntir lepas."""
    d = 0.9 if last else 0.5
    n = int(d * R)
    crack = hp(noise(0.05), 900) * ar(int(0.05 * R), 0.0006, 0.009)
    wood = tone([230 - 30 * i, 120], 0.12) * ar(int(0.12 * R), 0.001, 0.03)
    whirl = bp(noise(d), 600, 3000) * env(n, [[0, 0], [0.03, 0.5], [0.2, 0.22], [d, 0]]) * (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(np.linspace(34, 9, n)) / R))
    parts = [(0, crack, 1), (0, wood, 0.7), (0.01, whirl, 0.5)]
    if last:
        parts.append((0, tone([82, 40], 0.5) * ar(int(0.5 * R), 0.002, 0.12), 1.1))
    return norm(mix(*parts))


def derau_jatuh(d):
    """Angin di telinga orang yang jatuh: makin cepat makin keras."""
    n = int(d * R)
    return norm(bp(noise(d), 260, 2600) * np.linspace(0.05, 1, n) ** 2 * env(n, [[0, 1], [d - 0.03, 1], [d, 0]]))


def debur(d):
    """Air terjun dari dekat, dua saluran: berat di bawah, desis di atas."""
    def side():
        x = lp(noise(d), 180, 4) * 4.2 + bp(noise(d), 160, 900) * 0.95 + hp(noise(d), 2600) * 0.13
        return x * (0.86 + 0.14 * np.clip(lp(noise(d), 1.2) * 160, -1, 1))
    y = np.stack([side(), side()], 1)
    return (y / np.abs(y).max()).astype(np.float32)


__all__ = ['cebur', 'muncul', 'percik', 'gelembung', 'dalam_air', 'peluru_air', 'gergaji', 'urat', 'derau_jatuh', 'debur', 'env', 'T']
