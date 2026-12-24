"""The Last Bloom · Gold Run · mix stereo. Jalankan dari akar repo:

python src/films/last_bloom/gold_run/sound.py cues.json public/audio/bloom/gold-run.mp3

cues.json berisi jarak dan arah kuda, lokomotif, gerbong dan Caleb terhadap kamera tiap bingkai, serta waktu tiap kuku
menapak (dibuat cues.ts di folder ini). Semua bunyi kontak memakai jam yang sama dengan gambar.
Sampel: public/audio/sfx. Sisanya, termasuk musik, dibuat dengan NumPy dan SciPy.
"""
import json
import subprocess
import sys

import numpy as np
from scipy import signal

R = 44100
FPS = 24
cue = json.load(open(sys.argv[1]))
F = cue["f"]
DUR = len(F) / FPS
N = round(DUR * R)
fx = np.zeros((N, 2))
bed = np.zeros((N, 2))
score = np.zeros((N, 2))
rng = np.random.default_rng(1887)
TAU = 2 * np.pi
tt = np.arange(N) / R


def T(d):
    return np.arange(max(1, round(d * R))) / R


def ad(t, a, r):
    return np.minimum(1, t / a) * np.minimum(1, np.maximum(0, t[-1] - t) / r)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, min(hi, R * 0.48)], fs=R, btype="bandpass", output="sos"), x)


def lp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, fs=R, output="sos"), x)


def hp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, fs=R, btype="highpass", output="sos"), x)


def noise(n):
    return rng.normal(size=n)


def put(bus, at, x, pan=0.0, gain=1.0):
    i = round(at * R)
    if i < 0:
        x, i = x[-i:], 0
    x = x[: max(0, N - i)]
    if len(x) == 0:
        return
    pan = float(np.clip(pan, -0.9, 0.9))
    bus[i : i + len(x)] += gain * x[:, None] * np.sqrt([1 - pan, 1 + pan])


def track(key, k):
    return np.array([f[key][k] for f in F], float)


def curve(v):
    return np.interp(tt * FPS, np.arange(len(v)), v)


def near(key, at, ref=3.0, top=1.0):
    f = F[int(np.clip(at * FPS, 0, len(F) - 1))][key]
    return min(top, ref / max(ref * 0.6, f[0])), f[1] * 0.8


def sample(name, off=0.0, dur=None, speed=1.0):
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-ss", str(off), "-i", f"public/audio/sfx/{name}.mp3", "-ac", "1", "-ar", str(round(R / speed)), "-f", "f32le", "-"])
    x = np.frombuffer(raw, "<f4").astype(float)
    if dur:
        x = x[: round(dur * R)]
    return x / max(1e-3, np.abs(x).max())


# ── Udara dan kereta ────────────────────────────────────────────────────────
speed = curve([f["v"] for f in F])
de, pe = track("e", 0), track("e", 1)
dn, pn = track("n", 0), track("n", 1)
cuts = [c[0] for c in cue["cuts"]] + [len(F)]


def smooth_shots(v):
    out = v.copy()
    for a, b in zip(cuts, cuts[1:]):
        out[a:b] = signal.savgol_filter(v[a:b], min(9, (b - a) // 2 * 2 - 1), 2) if b - a > 11 else v[a:b]
    return out


gn = curve(smooth_shots(np.minimum(1, 3.2 / np.maximum(2.2, dn))))
ge = curve(smooth_shots(np.minimum(1, 7.0 / np.maximum(5.0, de))))
pan_n, pan_e = curve(pn) * 0.7, curve(pe) * 0.8


def stereo(x, pan):
    return x[:, None] * np.sqrt(np.stack([1 - np.clip(pan, -0.9, 0.9), 1 + np.clip(pan, -0.9, 0.9)], 1))


wind = np.stack([bp(noise(N), 180, 900) * (0.6 + 0.4 * np.sin(TAU * 0.13 * tt + p)) for p in (0, 1.7)], 1)
grass = sample("wind_tall_grass", 4, DUR + 1)[:N]
bed += wind * (0.012 + 0.0028 * speed[:, None]) + 0.10 * grass[:, None]
rumble = lp(noise(N), 95, 3)
rumble /= rumble.std()
roll = bp(noise(N), 150, 720)
roll /= roll.std()
grind = bp(noise(N), 1900, 5200)
grind /= grind.std()
sway = 1 + 0.22 * np.sin(TAU * 0.83 * tt) + 0.14 * np.sin(TAU * 1.31 * tt + 1)
bed += stereo((0.150 * rumble + 0.030 * roll * sway + 0.0065 * grind * sway) * gn, pan_n)


def clack(at, g, pan, hollow):
    t = T(0.16)
    x = np.sin(TAU * (118 if hollow else 164) * t) * np.exp(-t * 36) + 0.5 * bp(noise(len(t)), 700, 3400) * np.exp(-t * 90)
    x += 0.32 * np.sin(TAU * 1180 * t) * np.exp(-t * 60)
    put(fx, at, x * ad(t, 0.001, 0.02), pan, g)


# Sambungan rel tiap 11 m: dua gandar per bogie, dua bogie per gerbong.
k = 0
while k * 1.1 < DUR:
    for d in (0, 0.164, 0.80, 0.964):
        at = k * 1.1 + d + 0.006 * rng.normal()
        if 0 <= at < DUR - 0.2:
            i = int(at * FPS)
            g = min(1, 3.2 / max(2.2, dn[i]))
            clack(at, 0.21 * g * (1 + 0.2 * rng.normal()), pn[i] * 0.7, at < 9)
    k += 1

# Hembusan silinder lokomotif: roda penggerak r 0,83 m, empat hembusan tiap putaran.
step = TAU * 0.83 / 10 / 4
at = 0.0
n = 0
while at < DUR:
    i = min(len(F) - 1, int(at * FPS))
    g = min(1, 7 / max(5, de[i]))
    if g > 0.06:
        t = T(0.13)
        x = bp(noise(len(t)), 240, 2600) * np.exp(-t * 26) + 0.8 * lp(noise(len(t)), 190) * np.exp(-t * 18)
        put(fx, at, x * ad(t, 0.006, 0.03), pe[i] * 0.8, 0.5 * g ** 1.2 * (1.25 if n % 4 == 0 else 0.9))
    at += step
    n += 1


def whistle(at, dur, g, pan):
    t = T(dur)
    glide = 1 - 0.045 * np.exp(-t * 7) - 0.03 * np.clip((t - dur + 0.35) / 0.35, 0, 1)
    ph = np.cumsum(glide) / R
    x = sum(a * np.sin(TAU * f * ph + 0.4 * i) for i, (f, a) in enumerate([(233, 0.7), (277, 1), (349, 0.9), (466, 0.8), (554, 0.45), (698, 0.3), (932, 0.16)]))
    x = x * (1 + 0.05 * np.sin(TAU * 5.2 * t)) + 1.1 * bp(noise(len(t)), 500, 3000)
    x *= ad(t, 0.07, 0.28)
    for d, a, p in ((0, 1, pan), (0.37, 0.33, -0.6), (0.81, 0.2, 0.6), (1.4, 0.1, -0.2)):
        put(fx, at + d, lp(x, 5200 if d == 0 else 1700), p, g * a)


whistle(0.9, 1.5, 0.050, 0.1)
whistle(2.7, 0.7, 0.045, 0.1)
whistle(44.72, 1.15, 0.062, 0.45)
whistle(46.15, 1.35, 0.085, -0.1)

# ── Kuku: tiap ketukan dari kontak kuku di rekaman lari ──────────────────────
for at, leg, v, wood in cue["hoof"]:
    if at > DUR - 0.2 or v < 0.4:
        continue
    g, p = near("h", at, 3.4)
    t = T(0.17)
    if wood:
        x = np.sin(TAU * (205 + 22 * leg) * t * (1 - t)) * np.exp(-t * 30) + 0.6 * bp(noise(len(t)), 600, 2600) * np.exp(-t * 75)
    else:
        x = 1.15 * np.sin(TAU * (92 + 7 * leg) * t * (1 - 1.4 * t)) * np.exp(-t * 27) + 0.55 * bp(noise(len(t)), 350, 2100) * np.exp(-t * 42)
    put(fx, at, x * ad(t, 0.0015, 0.03), p, 0.33 * g * min(1, 0.45 + v / 14) * (1 + 0.15 * rng.normal()))


# ── Bunyi tangan, sepatu, kulit, logam ───────────────────────────────────────
def thud(at, g, f=95, pan=0, d=0.32):
    t = T(d)
    x = np.sin(TAU * f * t * (1 - 0.8 * t)) * np.exp(-t * 17) + 0.55 * bp(noise(len(t)), f * 2, f * 13) * np.exp(-t * 34)
    put(fx, at, x * ad(t, 0.002, 0.04), pan, g)


def ring(at, f, g, d=0.5, pan=0, parts=((1, 1), (2.76, 0.6), (5.4, 0.35), (8.9, 0.18))):
    t = T(d)
    x = sum(a * np.sin(TAU * f * k * t + i) * np.exp(-t * (5 + 3 * i) / d) for i, (k, a) in enumerate(parts))
    put(fx, at, x * ad(t, 0.0008, 0.05), pan, g)


def leather(at, g, d=0.28, pan=0):
    t = T(d)
    pulses = np.zeros(len(t))
    pos = 0
    while pos < len(t):
        pulses[int(pos)] = rng.uniform(0.4, 1)
        pos += R / rng.uniform(70, 210)
    x = signal.fftconvolve(pulses, bp(noise(900), 380, 1700) * np.exp(-np.arange(900) / 160))[: len(t)]
    put(fx, at, x * ad(t, 0.04, 0.1), pan, g * 0.12)


def cloth(at, g, d=0.3, pan=0):
    t = T(d)
    put(fx, at, bp(noise(len(t)), 900, 5200) * np.sin(np.pi * t / d) ** 2, pan, g * 0.09)


def whoosh(at, g, d=0.5, lo=250, hi=1500, pan=0):
    t = T(d)
    x = noise(len(t))
    a, b = bp(x, lo, lo * 3), bp(x, hi, hi * 3)
    s = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.6
    put(fx, at, (a * (1 - s) + b * s) * s, pan, g * 0.3)


put(fx, 10.9, sample("horse_snort"), 0.1, 0.30)
put(fx, 11.95, sample("horse_neigh_3"), 0.1, 0.30)
leather(11.35, 1.1); cloth(11.4, 1)
for at in (27.75, 28.1, 28.9, 29.4):
    leather(at, 0.9)
cloth(29.5, 0.9); leather(30.05, 1.2); thud(30.05, 0.16, 130); cloth(30.4, 0.8)
leather(30.95, 1.2); thud(30.95, 0.17, 120); cloth(31.3, 0.8)
leather(32.75, 1.0, 0.4); cloth(33.0, 1.2, 0.35)
thud(33.38, 0.26, 105); whoosh(33.3, 0.55, 0.55)
thud(33.70, 0.36, 170); ring(33.70, 310, 0.09, 0.35); cloth(33.8, 1.2)
thud(34.14, 0.62, 82, 0, 0.45); thud(34.19, 0.5, 96, 0.1, 0.4); ring(34.15, 190, 0.07, 0.4); cloth(34.2, 1.3)
thud(35.95, 0.18, 120); thud(36.5, 0.30, 100); cloth(36.45, 0.9)
leather(36.75, 0.9, 0.22)
put(fx, 37.22, sample("pistol_cock_hammer"), 0.05, 0.42)
shot = sample("revolver_357_shot")
put(fx, 37.68, shot, 0.05, 1.05)
for d, a, p in ((0.31, 0.22, -0.7), (0.62, 0.14, 0.7), (1.05, 0.08, -0.4)):
    put(fx, 37.68 + d, lp(shot, 1500), p, a)
ring(37.69, 2350, 0.20, 0.5, 0.05); ring(37.70, 3170, 0.10, 0.4, 0.1)
ring(38.0, 1480, 0.13, 0.22, 0.1); ring(38.17, 1610, 0.06, 0.16, 0.1); thud(38.0, 0.12, 190)
leather(38.15, 0.8, 0.2)
creak = sample("wooden_barn_door", 2.0, 0.85, 1.35)
put(fx, 38.45, creak * ad(T(len(creak) / R)[: len(creak)], 0.05, 0.2), 0.05, 0.42)
thud(39.17, 0.40, 105); ring(39.18, 420, 0.06, 0.4)
for take, stow in ((40.66, 41.36), (42.19, 42.83), (43.54, 44.18)):
    ring(take, 1240, 0.10, 0.6, 0.1, ((1, 1), (1.51, 0.7), (2.42, 0.5), (3.9, 0.3)))
    ring(take + 0.05, 1530, 0.06, 0.45, 0.1)
    cloth(take + 0.3, 0.7, 0.3, -0.1)
    thud(stow, 0.20, 140, -0.15); ring(stow + 0.01, 980, 0.05, 0.3, -0.15); leather(stow - 0.25, 0.7, 0.2, -0.15)
cloth(46.8, 1.0); thud(47.1, 0.2, 110); thud(47.65, 0.22, 105); thud(47.9, 0.24, 100); thud(48.45, 0.24, 104)
t = T(0.62)
f0 = np.interp(t, [0, 0.12, 0.3, 0.42, 0.62], [1450, 2250, 2150, 2700, 2500])
put(fx, 48.62, np.sin(TAU * np.cumsum(f0) / R) * ad(t, 0.03, 0.08) + 0.05 * bp(noise(len(t)), 1800, 5000), -0.1, 0.085)
thud(49.85, 0.2, 170); cloth(50.6, 1.0); leather(50.65, 0.8)
thud(51.08, 0.2, 180); thud(51.2, 0.36, 100); whoosh(51.15, 0.6, 0.65); cloth(51.3, 1.3)
thud(51.92, 0.55, 88, 0, 0.42); leather(51.92, 1.6, 0.34); ring(51.95, 1240, 0.05, 0.4)
put(fx, 52.02, sample("horse_snort", 0, None, 0.92), 0, 0.34)
t = T(1.25)
g_, p_ = near("h", 52.7, 4)
put(fx, 52.12, (0.7 * bp(noise(len(t)), 320, 1900) + 0.5 * lp(noise(len(t)), 240)) * np.exp(-t * 1.3) * ad(t, 0.06, 0.25), p_, 0.40 * g_)
put(fx, 53.55, sample("horse_neigh_2", 0, 2.6), 0.1, 0.30)
leather(55.45, 0.8); ring(56.0, 1240, 0.09, 0.6, 0, ((1, 1), (1.51, 0.7), (2.42, 0.5), (3.9, 0.3))); leather(57.9, 0.7); thud(58.12, 0.12, 150)
put(fx, 59.0, sample("horse_snort", 0, None, 1.05), 0.1, 0.16)

# Terowongan menelan kereta: gema rendah setelah lokomotif masuk.
cave = lp(noise(N), 210, 2)
cave /= cave.std()
bed += stereo(cave * 0.05 * np.interp(tt, [47.2, 48.4, 53, 60.2, 60.8], [0, 0.8, 1, 0.8, 0]) * np.minimum(1, gn * 1.6), pan_n * 0.4)

# ── Musik: 132 ketukan per menit, D minor ────────────────────────────────────
B = 60 / 132
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"])}


def hz(name):
    return 440 * 2 ** ((NOTE[name[:-1]] + 12 * (int(name[-1]) + 1) - 69) / 12)


def pluck(f, d, bright=0.5):
    n = round(R / f)
    buf = lp(rng.uniform(-1, 1, n), 1500 + 6000 * bright, 1)
    m = round(d * R)
    x = np.zeros(m)
    x[:n] = buf[:m]
    b = np.zeros(n + 2)
    b[0] = 1
    a = np.zeros(n + 2)
    a[0] = 1
    a[n] = -0.4985
    a[n + 1] = -0.4985
    y = signal.lfilter([1], a, np.concatenate([buf, np.zeros(max(0, m - n))])[:m])
    return y / max(1e-6, np.abs(y).max()) * ad(np.arange(m) / R, 0.001, min(0.08, d / 3))


def strings(f, d, bright=1800, att=0.09, rel=0.25):
    t = T(d + rel)
    x = 0
    for c in (-7, -3, 0, 4, 8):
        ff = f * 2 ** (c / 1200)
        x = x + signal.sawtooth(TAU * ff * t * (1 + 0.0016 * np.sin(TAU * 5.1 * t + c)) + c)
    return lp(x, bright, 2) / 5 * np.minimum(1, t / att) * np.clip((d + rel - t) / rel, 0, 1)


def brass(f, d):
    t = T(d + 0.12)
    e = np.minimum(1, t / 0.045) * np.clip((d + 0.12 - t) / 0.12, 0, 1)
    x = sum(np.sin(TAU * f * k * t + 0.2 * k) * np.clip(e * 1.5 - 0.09 * k, 0, 1) / k ** 0.75 for k in range(1, 11))
    return x * 0.32


def drum(f, d=0.6, slap=0.35):
    t = T(d)
    return (np.sin(TAU * (f * t + f * 0.42 * (1 - np.exp(-t * 26)) / 26 * 3)) * np.exp(-t * 6.2 / d) + slap * bp(noise(len(t)), 260, 2600) * np.exp(-t * 48)) * ad(t, 0.001, 0.05)


def shaker(g=1):
    t = T(0.07)
    return hp(noise(len(t)), 5200) * np.sin(np.pi * t / 0.07) ** 2 * 0.35 * g


def add(at, x, g, pan=0):
    put(score, at, x, pan, g)


def riser(a, b, g):
    t = T(b - a)
    u = t / (b - a)
    x = noise(len(t))
    y = bp(x, 300, 900) * (1 - u) + bp(x, 1500, 6500) * u
    s = strings(hz("D4"), b - a - 0.05, 3200, 0.5, 0.05)[: len(t)]
    ph = np.cumsum(hz("A3") * 2 ** (u * 1.0)) / R
    add(a, y * u ** 2.2, 0.16 * g)
    add(a, s * u ** 1.6, 0.22 * g, -0.2)
    add(a, lp(signal.sawtooth(TAU * ph), 2400) * u ** 2, 0.10 * g, 0.25)


CH = [("D", "F", "A"), ("Bb", "D", "F"), ("F", "A", "C"), ("C", "E", "G")]


def groove(a, b, level, melody=False, light=False):
    """Pola lari: satu ketuk panjang, dua pendek. Pas dengan derap kuda."""
    bar = 0
    at = a
    while at < b - 0.05:
        c = CH[bar % 4]
        for beat in range(4):
            for s, acc in ((0, 1), (0.5, 0.62), (0.75, 0.78)):
                q = at + (beat + s) * B
                if q >= b - 0.03:
                    continue
                low = hz(c[0] + ("2" if c[0] in ("Bb", "A", "C") else "2"))
                add(q, pluck(low, 0.34, 0.35), 0.24 * level * acc, -0.12)
                add(q, strings(hz(c[(beat + (s > 0)) % 3] + "4"), 0.09, 3400, 0.012, 0.06), 0.15 * level * acc, 0.28)
                add(q, strings(hz(c[0] + "3"), 0.09, 1900, 0.012, 0.06), 0.17 * level * acc, -0.3)
                add(q, shaker(), 0.16 * level * acc, 0.4)
                if not light:
                    add(q, drum(74 if s == 0 else 104, 0.5), 0.40 * level * acc * (1.15 if beat in (0, 2) and s == 0 else 0.72), (beat % 2 - 0.5) * 0.3)
            if not light and beat in (1, 3) and at + beat * B < b:
                t = T(0.17)
                add(at + beat * B, bp(noise(len(t)), 900, 6500) * np.exp(-t * 26), 0.16 * level, 0.1)
        if melody:
            tune = [[("A4", 0, 1.5), ("F4", 1.5, 0.5), ("G4", 2, 1), ("A4", 3, 1)], [("D5", 0, 2), ("C5", 2, 1), ("Bb4", 3, 1)],
                    [("A4", 0, 1.5), ("C5", 1.5, 0.5), ("F4", 2, 2)], [("G4", 0, 1), ("A4", 1, 1), ("E4", 2, 2)]][bar % 4]
            for name, s, d in tune:
                q = at + s * B
                if q < b - 0.1:
                    add(q, brass(hz(name), d * B * 0.92), 0.17 * level, 0.12)
                    add(q, pluck(hz(name), d * B + 0.5, 0.8), 0.13 * level, -0.25)
        at += 4 * B
        bar += 1


def pad(a, b, chord, g, bright=900):
    for i, n in enumerate(chord):
        add(a, strings(hz(n), b - a, bright, 0.9, 0.9), g, (i - 1) * 0.35)


# Pembuka: dengung rendah, gitar jarang, genderang jauh.
pad(0, 5.6, ("D2", "A2", "D3"), 0.20)
pad(5.2, 11.3, ("Bb1", "F2", "D3"), 0.20, 1200)
for at, n in ((0.3, "D3"), (1.2, "A3"), (1.7, "F3"), (3.0, "E3"), (4.4, "D3"), (6.0, "Bb2"), (7.0, "F3"), (7.6, "D3"), (8.6, "A3"), (9.4, "G3"), (10.2, "E3")):
    add(at, pluck(hz(n), 2.2, 0.75), 0.26, 0.2)
for i, at in enumerate(np.arange(2.0, 11.3, B * 4)):
    add(at, drum(58, 1.1, 0.12), 0.34 + 0.02 * i)
for i, at in enumerate(np.arange(8.5, 11.35, B)):
    add(at, drum(92, 0.4), 0.10 + 0.05 * i)
riser(9.3, 11.4, 0.8)
# Pengejaran.
add(11.4, drum(50, 1.6, 0.6), 0.75)
groove(11.4, 27.27, 1.0, melody=True)
# Berdiri di punggung kuda: ritme tinggal denyut, senar naik.
add(27.27, drum(52, 1.4, 0.3), 0.55)
for i, at in enumerate(np.arange(27.72, 32.3, B * 2)):
    add(at, drum(56, 0.8, 0.12), 0.32)
    add(at + 0.2, drum(56, 0.6, 0.06), 0.19)
pad(27.3, 30.2, ("D2", "A2", "F3"), 0.15, 1100)
pad(30.0, 33.2, ("Eb2", "Bb2", "G3"), 0.17, 1500)
riser(29.6, 33.3, 1.0)
# Hening sesaat di udara, lalu hentakan saat mendarat.
add(34.14, drum(46, 1.8, 0.7), 0.95)
add(34.14, brass(hz("D3"), 0.9), 0.24, -0.2)
add(34.14, brass(hz("A3"), 0.9), 0.20, 0.2)
groove(34.55, 44.5, 0.50, light=True)
for i, at in enumerate(np.arange(34.6, 44.3, B * 4)):
    add(at, drum(60, 0.9, 0.15), 0.30)
for n, at in (("D4", 39.2), ("F4", 39.65), ("A4", 40.1), ("D5", 40.55)):
    add(at, pluck(hz(n), 2.4, 0.95), 0.16, 0.25)
# Terowongan.
add(44.7, drum(48, 1.5, 0.4), 0.7)
pad(44.7, 47.3, ("D2", "Ab2", "D3"), 0.22, 1300)
for i, at in enumerate(np.arange(45.0, 47.4, B / 1.0)):
    add(at, drum(70, 0.5), 0.26 + 0.05 * i)
add(47.35, drum(44, 1.8, 0.7), 0.95)
groove(47.35, 51.1, 1.12)
for at, n in ((47.35, "D4"), (48.26, "Eb4"), (49.17, "E4"), (50.08, "F4")):
    add(at, brass(hz(n), 0.42), 0.25, -0.1)
    add(at, brass(hz(n) * 1.5, 0.42), 0.17, 0.2)
riser(48.2, 51.15, 1.1)
add(51.92, drum(44, 2.0, 0.8), 1.0)
add(51.92, brass(hz("D3"), 1.3), 0.26, -0.15)
add(51.92, brass(hz("F3"), 1.3), 0.2, 0.15)
add(53.3, drum(42, 2.4, 0.5), 0.8)
# Lolos: senar panjang dan gitar.
pad(53.6, 56.9, ("Bb2", "F3", "D4"), 0.17, 1500)
pad(56.6, 60.4, ("D2", "A2", "F3"), 0.19, 1300)
for at, n in ((54.0, "D4"), (54.9, "F4"), (55.8, "A4"), (56.7, "G4"), (57.6, "F4"), (58.5, "D4")):
    add(at, pluck(hz(n), 2.8, 0.85), 0.26, 0.15)
add(60.4, drum(42, 2.2, 0.2), 0.6)


def room(x, wet, seconds=1.6, seed=5):
    g = np.random.default_rng(seed)
    n = round(seconds * R)
    ir = g.normal(size=(n, 2)) * np.exp(-np.arange(n) / R * 5.2 / seconds)[:, None]
    ir[: round(0.012 * R)] = 0
    ir = np.stack([lp(hp(ir[:, k], 180), 4200) for k in (0, 1)], 1)
    ir /= np.sqrt((ir ** 2).sum(0))
    return x + wet * np.stack([signal.fftconvolve(x[:, k], ir[:, k])[: len(x)] for k in (0, 1)], 1)


score = room(score, 0.30, 1.9)
fx = room(fx, 0.10, 0.9, 9)
# Musik menyingkir saat letusan dan benturan.
env = lp(np.abs(fx).max(1), 7, 1)
duck = 1 / (1 + 2.3 * np.maximum(0, env - 0.06))
mix = 0.95 * bed + 1.05 * fx + 0.62 * score * duck[:, None]
mix = np.stack([hp(mix[:, k], 28) for k in (0, 1)], 1)
mix = np.tanh(1.25 * mix) * 0.94
mix *= np.interp(tt, [0, 0.35, DUR - 1.1, DUR - 0.02], [0, 1, 1, 0])[:, None]
peak = np.abs(mix).max()
mix *= 0.93 / peak
rms = lambda a, b: 20 * np.log10(np.sqrt((mix[round(a * R) : round(b * R)] ** 2).mean()) + 1e-9)
for a, b, name in ((0, 8.5, "jembatan"), (12, 27, "kejar"), (28, 33, "berdiri"), (33.4, 34.1, "udara"), (36, 37.6, "gembok"), (37.65, 38.1, "tembak"), (39, 44.5, "emas"), (47.4, 51, "terowongan"), (54, 60, "lolos")):
    print(f"{name:11s} {rms(a, b):6.1f} dB")
print("puncak", round(float(np.abs(mix).max()), 3), "durasi", round(DUR, 2))
p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", "-b:a", "192k", sys.argv[2]], stdin=subprocess.PIPE)
p.communicate(mix.astype("<f4").tobytes())
