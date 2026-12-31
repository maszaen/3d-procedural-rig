"""Bunyi di dalam batu: gema gua, bot di batu basah, tetes dari langit-langit, dan badan yang menabrak dinding. Dipakai di `suara.py` sebuah film:

    from gua import klik_batu, tetes_gua
    m.put('efek', frame, tetes_gua(), 0.3)
    m.space(shot['masuk'][0], shot['kemah'][0], 2.4, 0.5)     # semuanya bergema di antara dua frame itu

Puncaknya sekitar 1, laju 44100.
"""
import numpy as np

from efek import R, T, ar, bp, hp, lp, mix, noise, norm, tone

rng = np.random.default_rng(1891)


def gema(d, dark=2600, near=0.011):
    """Jawaban sebuah ruang: `d` detik sampai hilang, di atas `dark` Hz teredam. `near` = jarak pantulan pertamanya, detik."""
    n = int(d * R)
    t = np.arange(n) / R
    x = rng.normal(size=(n, 2)) * np.exp(-6.9 * t / d)[:, None]
    x[:int(near * R)] *= 0.05
    # Yang datang duluan masih terang, ekornya makin gelap.
    bright, dull = lp(x.T, dark * 1.7).T, lp(x.T, dark * 0.55).T
    u = np.clip(t / (0.35 * d), 0, 1)[:, None]
    y = bright * (1 - u) + dull * u * 1.6
    for k in range(7):
        i = int((near + 0.012 * k + 0.02 * rng.random()) * R)
        y[i] += rng.normal(size=2) * 7 / (1 + k)
    return (y / np.sqrt((y ** 2).sum(0))).astype(np.float32)


def klik_batu(i=0, wet=0.3):
    """Hak bot di batu: ketukan kering, pasir yang tergerus, dan sedikit air."""
    d = 0.2
    n = int(d * R)
    tick = bp(noise(d), 1300 + 260 * (i % 4), 5600) * ar(n, 0.0007, 0.008 + 0.002 * (i % 3))
    body = tone([128 - 9 * (i % 3), 66], 0.09) * ar(int(0.09 * R), 0.0015, 0.02)
    grit = hp(noise(d), 2600) * np.interp(T(d), [0, 0.012, 0.05, d], [0, 0.5, 0.26, 0]) * np.clip(lp(np.abs(noise(d)), 70) * 8 - 0.3, 0, 1)
    splash = bp(noise(d), 700, 4200) * np.interp(T(d), [0, 0.01, 0.08, d], [0, 0.8, 0.2, 0])
    return norm(mix((0, tick, 0.8), (0, body, 0.9), (0.012, grit, 0.55), (0.004, splash, wet)))


def tetes_gua(i=0):
    """Satu tetes jatuh ke genangan: bunyinya naik sedikit waktu airnya menutup."""
    f = (760, 1040, 910, 1320, 680)[i % 5] * rng.uniform(0.94, 1.06)
    drop = tone([f, f * 1.55], 0.07) * ar(int(0.07 * R), 0.0015, 0.016)
    back = tone([f * 1.7, f * 2.1], 0.04) * ar(int(0.04 * R), 0.001, 0.009)
    return norm(mix((0, drop, 1), (0.055, back, 0.35), (0, hp(noise(0.02), 3000) * ar(int(0.02 * R), 0.0005, 0.003), 0.2)))


def tumbuk(i=0, heavy=1.0, loose=0.5):
    """Badan kena batu: dentum tumpul di dagingnya, kainnya, dan kerikil yang rontok sesudahnya."""
    d = 0.9
    n = int(d * R)
    thud = tone([105 / heavy ** 0.4, 44], 0.26) * ar(int(0.26 * R), 0.003, 0.055 * heavy)
    flesh = lp(noise(0.16), 620) * ar(int(0.16 * R), 0.002, 0.03)
    cloth = bp(noise(0.3), 700, 3600) * np.interp(T(0.3), [0, 0.02, 0.1, 0.3], [0, 0.6, 0.2, 0])
    fall = np.zeros(n)
    for _ in range(int(16 * loose)):
        k, l = int((0.05 + 0.75 * rng.random() ** 1.7) * (d - 0.06) * R), rng.uniform(0.006, 0.02)
        y = bp(noise(l), rng.uniform(1400, 3200), 7000) * ar(int(l * R), 0.0004, l / 4)
        fall[k:k + len(y)] += y[:n - k] * rng.uniform(0.1, 0.5)
    return norm(mix((0, thud, 1.2), (0, flesh, 2.6), (0.004, cloth, 0.35), (0, fall, 0.5 * loose)))


__all__ = ['gema', 'klik_batu', 'tetes_gua', 'tumbuk']
