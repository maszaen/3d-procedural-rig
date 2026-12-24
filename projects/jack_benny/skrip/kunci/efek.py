"""Kunci · efek bunyi. Tiap nama di jadwal adegan punya satu pembuat di sini. Semua mono 44,1 kHz, puncak sekitar 1."""
import os
import subprocess

import mido
import numpy as np
import soundfile as sf
from scipy import signal

R = 44100
TAU = 2 * np.pi
rng = np.random.default_rng(1887)


def T(d):
    return np.arange(max(1, int(d * R))) / R


def noise(d):
    return rng.normal(size=max(1, int(d * R)))


def bp(x, lo, hi, n=2):
    return signal.sosfilt(signal.butter(n, [lo, min(hi, R * 0.47)], fs=R, btype='bandpass', output='sos'), x)


def lp(x, f, n=2):
    return signal.sosfilt(signal.butter(n, f, fs=R, output='sos'), x)


def hp(x, f, n=2):
    return signal.sosfilt(signal.butter(n, f, fs=R, btype='highpass', output='sos'), x)


def ar(n, a, r, k=4.0):
    """Naik cepat a detik, lalu luruh dengan tetapan r."""
    t = np.arange(n) / R
    return np.minimum(1, t / max(1e-4, a)) * np.exp(-np.maximum(0, t - a) / r) * np.minimum(1, (n / R - t) * R / 200)


def bell(n, up=0.5):
    u = np.arange(n) / n
    return np.where(u < up, np.sin(u / up * np.pi / 2), np.cos((u - up) / (1 - up) * np.pi / 2)) ** 1.5


def tone(f, d, phase=0.0):
    """Sinus dengan frekuensi yang boleh berubah (array atau angka)."""
    n = max(1, int(d * R))
    f = np.full(n, f, float) if np.isscalar(f) else np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(f)), f)
    return np.sin(TAU * np.cumsum(f) / R + phase)


def saw(f, d):
    n = max(1, int(d * R))
    f = np.full(n, f, float) if np.isscalar(f) else np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(f)), f)
    p = np.cumsum(f) / R
    return 2 * (p - np.floor(p + 0.5))


def modes(fs, taus, amps, d):
    t = T(d)
    return sum(a * np.sin(TAU * f * t + i) * np.exp(-t / k) for i, (f, k, a) in enumerate(zip(fs, taus, amps)))


def sweep(x, f0, f1, q=2.2, steps=24, mid=None):
    """Saring pita yang pusatnya bergerak dari f0 ke f1 (lewat mid bila ada)."""
    n, out = len(x), np.zeros(len(x))
    w = n // steps + 1
    for i in range(steps):
        u = (i + 0.5) / steps
        f = f0 * (f1 / f0) ** u if mid is None else (f0 * (mid / f0) ** (u * 2) if u < 0.5 else mid * (f1 / mid) ** (u * 2 - 1))
        a, b = max(0, i * w - w // 2), min(n, (i + 1) * w + w // 2)
        if b - a < 32:
            continue
        seg = bp(x[a:b], max(30, f / q), min(R * 0.45, f * q)) * np.hanning(b - a)
        out[a:b] += seg
    return out


def mix(*parts):
    """Gabungkan (detik mulai, bunyi, kuat)."""
    n = max(int(t * R) + len(x) for t, x, _ in parts)
    out = np.zeros(n)
    for t, x, g in parts:
        i = int(t * R)
        out[i:i + len(x)] += x * g
    return out


def norm(x, g=1.0):
    return x / (np.abs(x).max() + 1e-9) * g


def dull(x, f):
    return lp(x, f)


class Bank:
    """Satu tabuhan atau satu nada dari bank instrumen, dipotong rapi."""

    def __init__(self, sf2, folder):
        self.want = {}
        self.sf2, self.folder = sf2, folder
        self.got = {}

    def ask(self, name, prog, note, d=1.0, vel=110):
        self.want[name] = (prog, note, d, vel)

    def cook(self):
        m, tr = mido.MidiFile(ticks_per_beat=960), mido.MidiTrack()
        m.tracks.append(tr)
        ev, at = [], 0.2
        for name, (prog, note, d, vel) in self.want.items():
            c = 9 if prog == 'drum' else 0
            if c == 0:
                ev.append((at - 0.05, mido.Message('program_change', channel=0, program=prog)))
            ev += [(at, mido.Message('note_on', channel=c, note=note, velocity=vel)), (at + d, mido.Message('note_off', channel=c, note=note, velocity=0))]
            self.got[name] = (at, d)
            at += d + 1.6
        last = 0
        for t, msg in sorted(ev, key=lambda e: e[0]):
            tick = round(t * 1920)
            tr.append(msg.copy(time=tick - last))
            last = tick
        p = os.path.join(self.folder, 'bank')
        m.save(p + '.mid')
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.8', '-r', '44100', '-o', 'synth.reverb.active=0', '-o', 'synth.chorus.active=0', '-T', 'wav', '-F', p + '.wav', self.sf2, p + '.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        x, _ = sf.read(p + '.wav')
        x = x.mean(axis=1)
        for name, (at, d) in list(self.got.items()):
            s = x[int((at - 0.003) * R):int((at + d + 1.5) * R)].copy()
            e = np.nonzero(np.abs(s) > 0.0015)[0]
            s = s[:e[-1] + 200] if len(e) else s[:100]
            f = min(len(s), 400)
            s[-f:] *= np.linspace(1, 0, f)
            self.got[name] = norm(s)

    def __getitem__(self, k):
        return self.got[k]


def pitch(x, semi):
    """Naik turun nada seperti pita diputar lebih cepat atau lambat."""
    r = 2 ** (semi / 12)
    n = max(8, int(len(x) / r))
    return np.interp(np.arange(n) * r, np.arange(len(x)), x)


def glide(x, a, b):
    """Nada bergeser dari a ke b semitone sepanjang bunyinya."""
    u = np.linspace(0, 1, len(x))
    r = 2 ** ((a + (b - a) * u) / 12)
    pos = np.cumsum(r)
    return np.interp(pos[pos < len(x) - 1], np.arange(len(x)), x)


def build(sf2, folder, sfx):
    """Semua efek: nama -> fungsi(urutan ke-i) yang mengembalikan bunyi mono."""
    k = Bank(sf2, folder)
    for n, note in {'slap': 28, 'push': 29, 'pull': 30, 'kick': 36, 'side': 37, 'snare': 38, 'clap': 39, 'tomlo': 41, 'tommid': 45, 'crash': 49, 'china': 52, 'tamb': 54, 'splash': 55, 'cow': 56, 'vibra': 58, 'bongohi': 60, 'bongolo': 61, 'cabasa': 69, 'maracas': 70, 'guiro': 73, 'guirolong': 74, 'claves': 75, 'wbhi': 76, 'wblo': 77, 'cuicam': 78, 'cuicao': 79, 'trim': 80, 'trio': 81, 'shaker': 82, 'jingle': 83, 'tree': 84, 'casta': 85}.items():
        k.ask(n, 'drum', note, 0.9)
    k.ask('taiko', 116, 43, 0.8); k.ask('timp', 47, 36, 1.0); k.ask('timpg', 47, 43, 1.0); k.ask('revcym', 119, 60, 2.0); k.ask('glock', 9, 96, 0.8); k.ask('glock2', 9, 91, 0.8); k.ask('cel', 8, 88, 0.8); k.ask('tink', 112, 90, 0.8); k.ask('steel', 114, 60, 0.6); k.ask('marimba', 12, 55, 0.5); k.ask('bird', 123, 72, 1.6); k.ask('koto', 107, 50, 0.6); k.ask('harp', 46, 84, 0.8); k.ask('slapbass', 36, 33, 0.7); k.ask('fret', 24, 40, 0.5)
    k.cook()

    def rec(name, a=0.0, d=None):
        x, r = sfx[name]
        s = x[int(a * r):int((a + d) * r) if d else None]
        s = signal.resample_poly(s, R, r) if r != R else s
        f = min(400, len(s) // 4)
        s = s.copy()
        s[-f:] *= np.linspace(1, 0, f)
        return norm(s)

    def pop(f0=320, f1=1100, d=0.07):
        n = len(T(d))
        return norm(tone(np.geomspace(f0, f1, 30), d) * ar(n, 0.002, d * 0.45) + 0.25 * hp(noise(d), 2500) * ar(n, 0.0005, 0.006))

    def whoosh(d=0.26, lo=350, hi=2600):
        x = sweep(noise(d), lo, lo * 1.5, 1.9, 22, hi)
        return norm(x * bell(len(x), 0.55))

    def boing(f=170, d=0.7, wob=11):
        t = T(d)
        f_ = f * (1 + 0.55 * np.exp(-t * 3.2) * np.sin(TAU * (wob * t - 2.2 * t * t))) * (1 + 0.5 * np.exp(-t * 18))
        p = TAU * np.cumsum(f_) / R
        return norm((np.sin(p) + 0.45 * np.sin(2 * p + 0.4) + 0.3 * np.sin(3.02 * p) + 0.14 * np.sin(5.1 * p)) * ar(len(t), 0.002, d * 0.33))

    def rubber(d=0.35, a=110, b=330):
        n = len(T(d))
        x = saw(np.geomspace(a, b, 40) * (1 + 0.03 * rng.normal(size=40)), d)
        stick = 0.55 + 0.45 * np.sign(np.sin(TAU * np.cumsum(np.linspace(26, 60, n)) / R))
        return norm(sweep(x * lp(stick, 200), 500, 1500, 2.0) * np.minimum(1, np.arange(n) / 900) * np.minimum(1, (n - np.arange(n)) / 500))

    def thud(f=75, d=0.32, dirt=0.35):
        n = len(T(d))
        return norm(tone(np.geomspace(f * 2.1, f * 0.8, 24), d) * ar(n, 0.002, 0.085) + dirt * lp(noise(d), 700) * ar(n, 0.001, 0.035))

    def clank(f=420, d=0.7, soft=False):
        m = modes([f, f * 2.67, f * 3.94, f * 5.41, f * 7.12, f * 9.3], [0.16, 0.12, 0.09, 0.06, 0.05, 0.03], [1, 0.75, 0.55, 0.42, 0.3, 0.2], d)
        n = len(m)
        return norm(m + (0.15 if soft else 0.5) * hp(noise(d), 1800) * ar(n, 0.0004, 0.008) + 0.5 * thud(90, d)[:n])

    def splat(i=0, big=1.0):
        d = 0.34
        n = len(T(d))
        wet = sweep(noise(d), 2600, 330, 1.7, 26) * ar(n, 0.0015, 0.075) * (1 + 0.5 * np.sin(TAU * 31 * T(d)))
        blobs = sum(np.pad(pop(rng.uniform(260, 520), rng.uniform(600, 1100), 0.035), (int(rng.uniform(0.03, 0.2) * R), 0))[:n] if True else 0 for _ in range(1)) if False else np.zeros(n)
        for _ in range(5):
            p, o = pop(rng.uniform(220, 460), rng.uniform(520, 1000), rng.uniform(0.02, 0.045)), int(rng.uniform(0.03, 0.2) * R)
            blobs[o:o + len(p)] += p[:max(0, n - o)] * rng.uniform(0.15, 0.4)
        return norm(1.1 * norm(wet) + blobs * 0.6 + 0.8 * big * thud(95, d, 0.2)[:n])

    def crunch(i=0):
        d = 0.075
        n = len(T(d))
        g = sum(np.roll(noise(d) * ar(n, 0.0004, 0.006), int(o * n)) for o in (0.0, 0.22, 0.47))
        return norm(bp(g, 700, 5200))

    def step(i=0):
        d = 0.1
        n = len(T(d))
        return norm(lp(noise(d), 900) * ar(n, 0.003, 0.02) + 0.7 * tone(np.geomspace(150, 70, 8), d) * ar(n, 0.002, 0.03) + 0.25 * hp(noise(d), 2500) * ar(n, 0.006, 0.02))

    def jingle(i=0):
        out = np.zeros(int(0.22 * R))
        for _ in range(6):
            f = rng.uniform(3200, 7800)
            s = modes([f, f * 1.51, f * 2.03], [0.03, 0.025, 0.015], [1, 0.6, 0.3], 0.1)
            o = int(rng.uniform(0, 0.1) * R)
            out[o:o + len(s)] += s * rng.uniform(0.4, 1)
        return norm(out)

    def ting(i=0, f=2093.0):
        return norm(modes([f, f * 2.76, f * 5.4, f * 1.004], [0.55, 0.28, 0.12, 0.6], [1, 0.4, 0.16, 0.5], 1.7) + 0.4 * np.pad(k['trio'], (0, max(0, int(1.7 * R) - len(k['trio']))))[:int(1.7 * R)])

    def squeak(d=0.24, a=1500, b=2300, rough=60):
        t = T(d)
        f = np.geomspace(a, b, 20) * (1 + 0.04 * rng.normal(size=20))
        return norm((tone(f, d) + 0.5 * tone(f * 2.01, d)) * (0.7 + 0.3 * np.sign(np.sin(TAU * rough * t))) * bell(len(t), 0.35) + 0.1 * hp(noise(d), 3000) * bell(len(t), 0.3))

    def breath(d=0.5, lo=500, hi=1600, up=0.3):
        x = sweep(noise(d), hi, lo, 1.8, 20)
        return norm(x * bell(len(x), up))

    def gulp(i=0):
        a = tone(np.concatenate([np.geomspace(330, 130, 12), np.geomspace(130, 420, 9)]), 0.17)
        b = tone(np.geomspace(260, 90, 16), 0.13)
        return norm(mix((0, lp(a, 1100) * bell(len(a), 0.4), 1), (0.16, lp(b, 700) * bell(len(b), 0.2), 0.7), (0.0, bp(noise(0.05), 900, 3000) * ar(int(0.05 * R), 0.001, 0.01), 0.25)))

    def knuckle(i=0):
        return norm(mix(*[(o, modes([1450 * r, 2600 * r, 4100 * r], [0.012, 0.008, 0.006], [1, 0.7, 0.5], 0.06) + hp(noise(0.06), 1500) * ar(int(0.06 * R), 0.0003, 0.004), g) for o, r, g in ((0, 1, 1), (0.05, 1.15, 0.8), (0.088, 0.9, 0.9), (0.13, 1.3, 0.6))]))

    def gong(i=0):
        t = T(3.4)
        fs = np.array([62, 98, 131, 173, 216, 271, 338, 402, 489, 577, 690, 811, 973, 1150, 1390, 1700]) * (1.0 if i % 2 == 0 else 0.84)
        x = sum(np.sin(TAU * f * t * (1 + 0.0006 * np.sin(TAU * 4 * t)) + j) * np.exp(-t / (1.7 / (1 + j * 0.16))) * (0.5 + 0.5 * np.minimum(1, t * (3 + j * 2))) / (1 + j * 0.12) for j, f in enumerate(fs))
        return norm(norm(x) + 0.5 * np.pad(k['china'], (0, max(0, len(t) - len(k['china']))))[:len(t)] + 0.5 * np.pad(thud(60, 0.5), (0, len(t) - int(0.5 * R)))[:len(t)])

    def snoreIn(i=0):
        t = T(0.95)
        r = np.maximum(0, np.sin(TAU * (27 + 5 * np.sin(TAU * 0.8 * t)) * t)) ** 3
        x = bp(noise(0.95), 110, 620) * (0.25 + r) + 0.6 * lp(saw(78 + 8 * np.sin(TAU * 0.7 * t[::2000]), 0.95), 420) * r
        return norm(x * bell(len(x), 0.6))

    def snoreOut(i=0):
        d = 0.9
        f = np.concatenate([np.geomspace(760, 1120, 10), np.geomspace(1120, 520, 26)])
        x = tone(f, d) * (0.8 + 0.2 * np.sin(TAU * 17 * T(d)))
        return norm(x * bell(len(x), 0.3) + 0.3 * bp(noise(d), 700, 2600) * bell(len(x), 0.3))

    def growl(d=0.55, f=92):
        t = T(d)
        x = saw(f * (1 + 0.06 * np.sin(TAU * 5 * t[::500])), d) * (0.55 + 0.45 * np.sin(TAU * 31 * t))
        return norm((bp(x, 180, 900) + 0.4 * lp(x, 200)) * bell(len(t), 0.35))

    def stomach(i=0):
        d = 0.8
        t = T(d)
        f = 95 + 42 * np.sin(TAU * 3.1 * t) + 26 * np.sin(TAU * 7.3 * t + 1)
        x = np.sin(TAU * np.cumsum(f) / R) * (0.5 + 0.5 * np.sin(TAU * 23 * t + 2 * np.sin(TAU * 4 * t)))
        for _ in range(9):
            p, o = pop(rng.uniform(140, 260), rng.uniform(300, 520), 0.05), int(rng.uniform(0.05, 0.65) * R)
            x[o:o + len(p)] += 0.5 * p[:max(0, len(x) - o)]
        return norm(lp(x, 900) * bell(len(t), 0.4))

    def raspberry(d=0.55, f=105):
        t = T(d)
        g = np.maximum(0, np.sin(TAU * np.cumsum(np.interp(t, [0, d], [f * 0.32, f * 0.22])) / R)) ** 0.7
        return norm(mix((0, bp(noise(d), 160, 2600) * g * bell(len(t), 0.3), 1), (0, lp(saw(np.linspace(f, f * 0.75, 20), d), 700) * g * bell(len(t), 0.3), 0.7)))

    def creak(d=0.3, a=300, b=520):
        t = T(d)
        rate = np.linspace(38, 90, len(t))
        g = np.maximum(0, np.sin(TAU * np.cumsum(rate) / R)) ** 6
        return norm(sum(bp(g * noise(d) + g, f0, f0 * 1.25) * w for f0, w in ((a, 1), (b * 1.9, 0.8), (b * 3.7, 0.5))) * bell(len(t), 0.4))

    def steam(i=0):
        d = 0.8
        t = T(d)
        w = tone(np.concatenate([np.geomspace(1400, 2350, 14), np.full(20, 2350.0)]), d)
        return norm((0.7 * w + 0.45 * tone(np.concatenate([np.geomspace(1700, 2820, 14), np.full(20, 2820.0)]), d) + 0.8 * hp(noise(d), 3200)) * np.minimum(1, t / 0.12) * np.minimum(1, (d - t) / 0.2))

    def fight(i=0):
        """Tabrakan: badan, kaleng, topi menggelinding."""
        parts = [(0, thud(60, 0.5, 0.6), 1.0), (0.0, k['crash'], 0.55), (0.02, clank(300), 0.6), (0.09, thud(85), 0.7), (0.17, clank(640), 0.45), (0.24, thud(70), 0.6), (0.33, k['wblo'], 0.5), (0.4, k['steel'], 0.4), (0.52, thud(110), 0.35)]
        for j in range(9):
            parts.append((0.62 + 0.055 * j * (1 - j * 0.03), modes([1300 + j * 20, 3100 + j * 40], [0.03, 0.02], [1, 0.5], 0.09), 0.34 * (1 - j / 11)))
        return norm(mix(*parts))

    def spin(d=0.55):
        t = T(d)
        return norm(sum(sweep(noise(d), 500, 900, 1.8, 20, 2000) * (0.5 + 0.5 * np.sin(TAU * np.cumsum(np.linspace(16, 30, len(t))) / R)) for _ in range(1)) * bell(len(t), 0.4) + 0.25 * tone(np.concatenate([np.geomspace(300, 900, 10), np.geomspace(900, 350, 10)]), d) * bell(len(t), 0.5))

    def tin(i=0):
        """Loyang pai jatuh dan berputar sampai diam."""
        parts, t, gap = [(0, clank(780, 0.5, True), 1.0)], 0.13, 0.12
        for j in range(16):
            parts.append((t, modes([830 + j * 14, 2230 + j * 25, 3900], [0.05, 0.035, 0.02], [1, 0.7, 0.4], 0.12), 0.75 * 0.9 ** j))
            t += gap
            gap *= 0.86
        return norm(mix(*parts))

    def twang(i=0):
        t = T(0.55)
        f = 148 * (1 + 0.02 * np.sin(TAU * 6 * t))
        x = saw(f[::400], 0.55)
        c = 700 + 620 * np.sin(TAU * 7.5 * t) * np.exp(-t * 2)
        return norm(sum(bp(x, max(120, m * 0.8), m * 1.25) * np.interp(c, [m * 0.7, m, m * 1.4], [0, 1, 0]) for m in (260, 420, 640, 930, 1300)) * ar(len(t), 0.002, 0.2) + 0.4 * tone(148.0, 0.55) * ar(len(t), 0.002, 0.18))

    def crowdmur(i=0):
        d = 1.3
        t = T(d)
        x = np.zeros(len(t))
        for j in range(9):
            f0 = rng.uniform(95, 260)
            g = np.maximum(0, np.sin(TAU * rng.uniform(3, 5.5) * t + rng.uniform(0, 6)))
            v = saw(f0 * (1 + 0.12 * np.sin(TAU * rng.uniform(1, 3) * t[::600] + j)), d)
            x += (bp(v, 420, 900) + 0.6 * bp(v, 1100, 2100)) * g
        return norm(x * bell(len(t), 0.5))

    def feet(i=0):
        return norm(mix(*[(rng.uniform(0, 0.15), step(), rng.uniform(0.4, 1)) for _ in range(6)]))

    def dark(i=0):
        d = 1.1
        t = T(d)
        return norm(0.9 * tone(np.geomspace(58, 42, 12), d) * bell(len(t), 0.6) + 0.5 * tone(np.geomspace(87, 62, 12), d) * bell(len(t), 0.6) + 0.35 * bp(noise(d), 120, 420) * bell(len(t), 0.7))

    def door(i=0):
        d = 0.5
        f = np.concatenate([np.geomspace(620, 1150, 12), np.geomspace(1150, 820, 12)])
        t = T(d)
        return norm((tone(f, d) + 0.6 * tone(f * 1.5, d)) * (0.5 + 0.5 * np.sign(np.sin(TAU * 47 * t))) * bell(len(t), 0.4))

    def roller(i=0):
        """Kaki berputar di tempat: bongo dan maracas makin rapat."""
        parts, t = [], 0.0
        for j in range(16):
            parts.append((t, k['bongohi' if j % 2 == 0 else 'bongolo'], 0.8))
            t += 0.052
        return norm(mix(*parts))

    def zipper(a=500, b=2400, d=0.12):
        n = len(T(d))
        return norm(sweep(noise(d), a, b, 1.7, 14) * bell(n, 0.7) + 0.5 * tone(np.geomspace(a * 0.8, b * 0.6, 12), d) * bell(n, 0.6))

    def kiss(i=0):
        return norm(mix((0, zipper(1200, 3200, 0.06), 0.6), (0.05, pop(700, 1700, 0.035), 1)))

    def sparkle(i=0):
        return norm(mix(*[(j * 0.055, pitch(k['glock'], s), 0.8) for j, s in enumerate((0, 4, 7, 12, 16))]))

    def shell(i=0):
        d = 0.16
        out = np.zeros(int(d * R))
        for _ in range(9):
            o, m = int(rng.uniform(0, 0.1) * R), modes([rng.uniform(2200, 6400), rng.uniform(1200, 2400)], [0.006, 0.005], [1, 0.6], 0.03)
            out[o:o + len(m)] += m * rng.uniform(0.3, 1)
        return norm(out + 0.3 * hp(noise(d), 2500) * ar(len(out), 0.001, 0.02))

    def deflate(i=0):
        d = 0.3
        t = T(d)
        return norm(raspberry(d, 150)[:len(t)] * 0.5 + 0.8 * (tone(np.geomspace(900, 420, 14), d) + 0.4 * tone(np.geomspace(1810, 850, 14), d)) * (0.6 + 0.4 * np.sin(TAU * 38 * t)) * bell(len(t), 0.25))

    def twitter(i=0):
        return norm(mix(*[(rng.uniform(0, 0.35), tone(np.concatenate([np.geomspace(f, f * 1.35, 6), np.geomspace(f * 1.35, f * 0.9, 6)]), 0.075) * bell(int(0.075 * R), 0.4), 0.8) for f in rng.uniform(2300, 3900, 7)]))

    def slam(i=0):
        return norm(mix((0, thud(58, 0.5, 0.7), 1), (0, clank(235, 1.0), 0.95), (0.012, clank(520, 0.8), 0.6), (0.05, clank(170, 0.9), 0.5)))

    def crumple(i=0):
        d = 0.35
        n = len(T(d))
        return norm(bp(noise(d), 300, 1500) * bell(n, 0.4))

    def huff(i=0):
        return norm(mix((0, breath(0.22, 700, 1500, 0.25), 1), (0.24, breath(0.2, 500, 1100, 0.2), 0.7)))

    sfxs = {
        'dengkur': snoreIn, 'siul': snoreOut,
        'tok': lambda i: norm(mix((0, k['wbhi' if i % 2 else 'wblo'], 1), (0, shell(), 0.18))),
        'tik': lambda i: k['wbhi'], 'kunyah': crunch, 'wus': lambda i: whoosh(0.24 + 0.05 * (i % 3), 330 + 40 * (i % 4)),
        'langkah ramai': feet, 'plok': splat, 'gemerincing': jingle, 'tap': step, 'genderang': None,
        'pop huruf': lambda i: pitch(pop(300, 900, 0.06), (0, 2, 4, 5, 7, 9, 11, 12)[i % 8]),
        'jeruji': lambda i: clank((420, 372, 498)[i % 3]), 'buk': lambda i: thud(72 + 9 * (i % 3), 0.34, 0.5), 'ting': ting,
        'karet tarik': lambda i: rubber(0.3 + 0.12 * (i % 3), 100 + 18 * (i % 3), 330 + 60 * (i % 3)), 'jilat': lambda i: zipper(420, 1900, 0.17),
        'tepuk': lambda i: norm(mix((0, k['slap'], 0.9), (0, k['clap'], 0.7), (0, thud(150, 0.15), 0.3))),
        'pop telur': lambda i: norm(mix((0, pitch(pop(260, 1250, 0.085), (0, 2, 4, 5, 7, 9, 12)[i % 7]), 1), (0.02, zipper(900, 2600, 0.08), 0.3))),
        'decit': lambda i: squeak(0.22 + 0.05 * (i % 3), 1350 + 130 * (i % 3), 2100 + 150 * (i % 4)), 'glek': gulp,
        'cekrek': lambda i: norm(mix((0, modes([2100, 3900, 5600], [0.02, 0.012, 0.008], [1, 0.7, 0.4], 0.07), 1), (0.06, modes([1700, 3300, 4900], [0.025, 0.015, 0.01], [1, 0.7, 0.4], 0.08), 0.9))),
        'putar kunci': lambda i: norm(mix((0, whoosh(0.16, 700, 3200), 0.7), (0.05, jingle(), 0.35))),
        'helaan': lambda i: breath(0.75, 380, 1500, 0.18), 'pop': lambda i: pop(240, 1000, 0.09), 'plup': lambda i: norm(mix((0, pop(180, 560, 0.1), 1), (0, crumple(), 0.35))),
        'gesek': lambda i: norm(bp(noise(0.16), 700, 3400) * bell(int(0.16 * R), 0.3)), 'duduk': lambda i: norm(mix((0, thud(88, 0.3, 0.4), 1), (0.03, creak(0.18), 0.25))),
        'karet balik': lambda i: norm(mix((0, boing(210, 0.55, 14), 0.9), (0, k['slap'], 0.6))), 'jentik': lambda i: norm(mix((0, k['casta'], 0.8), (0.01, whoosh(0.14, 900, 3600), 0.4))),
        'peras': lambda i: norm(mix((0, rubber(0.4, 160, 420), 1), (0.05, deflate(), 0.35))), 'krek': shell, 'kretek': knuckle, 'gong': gong, 'geram': lambda i: growl(0.6, 88 + 10 * (i % 3)),
        'hap': lambda i: norm(mix((0, pop(520, 190, 0.07), 1), (0.01, crunch(), 0.7))), 'tepuk kecil': lambda i: dull(k['clap'], 1500), 'gedebuk': lambda i: norm(mix((0, thud(66, 0.45, 0.6), 1), (0.09, step(), 0.4))),
        'gelap': dark, 'pusing': twitter, 'derit': lambda i: creak(0.26, 260 + 40 * i, 470 + 50 * i), 'ide': lambda i: norm(mix((0, k['trio'], 0.8), (0, k['glock2'], 0.9), (0.05, pitch(k['glock2'], 5), 0.7))), 'twang': twang,
        'kedip': lambda i: pitch(k['wbhi'], 7), 'cinta': sparkle, 'uap': steam, 'kempes': deflate, 'surga': lambda i: norm(k['tree']), 'klik': lambda i: norm(mix((0, modes([900, 2300, 4100, 6200], [0.05, 0.03, 0.02, 0.01], [1, 0.8, 0.6, 0.4], 0.2), 1), (0.05, clank(700, 0.3), 0.8))),
        'dum': lambda i: norm(mix((0, thud(48, 0.7, 0.5), 1), (0.0, k['taiko'], 0.8))), 'gerombolan': crowdmur, 'boing': lambda i: boing(190 + 30 * i, 0.6, 12), 'lonceng permen': lambda i: norm(mix(*[(j * 0.09, k['tink'], 0.8) for j in range(3)])),
        'keroncong': stomach, 'benjol': lambda i: norm(mix((0, tone(np.geomspace(280, 900, 16), 0.24) * bell(int(0.24 * R), 0.7), 0.9), (0.22, pop(500, 1300, 0.06), 0.8))),
        'gasing': lambda i: spin(0.55), 'loyang': tin, 'prrt': lambda i: norm(mix((0, raspberry(0.6, 120), 1), (0.05, rec('snort', 0, 0.8), 0.6))), 'ketapel': lambda i: norm(mix((0, boing(150, 0.8, 16), 1), (0, whoosh(0.3), 0.6), (0, k['slap'], 0.7))),
        'decit panjang': lambda i: squeak(0.75, 1900, 850, 34), 'pop besar': lambda i: norm(mix((0, pop(130, 900, 0.16), 1), (0, thud(70, 0.4), 0.6), (0.02, k['cuicao'], 0.3))), 'tendang': lambda i: norm(mix((0, slam(), 1), (0, whoosh(0.2), 0.3))),
        'derit pintu': door, 'hirup': lambda i: norm(breath(0.8, 1500, 520, 0.75)), 'gulung': roller, 'sadar': lambda i: norm(mix((0, k['glock2'], 0.9), (0.0, pitch(k['glock2'], 6), 0.9), (0, k['wbhi'], 0.5))), 'peluk': crumple, 'banting': slam, 'tabrakan': fight,
        'usap': crumple, 'tos': lambda i: norm(mix((0, k['clap'], 1), (0, k['slap'], 0.8))), 'puk': lambda i: norm(thud(140, 0.14, 0.25)), 'tamat': None, 'malaikat': None, 'siul ramai': None, 'siul moe': None, 'helaan ayam': None, 'dengus': lambda i: rec('snort', 0, 0.9),
        # Suara mulut ditangani celetukan tokoh.
        'cup': kiss, 'jerit': None, 'kikik': None, 'sst': None, 'huek': None, 'cekikik': None, 'wee': None, 'nyam': None, 'menguap': None,
        'petok kecil': None, 'petok galak': None, 'petok kaget': None, 'petok panjang': None, 'petok perang': None,
    }
    return sfxs, k, rec
