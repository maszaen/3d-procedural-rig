"""Silver Cut stereo review mix. Run from the repository root.

python scripts/silver-cut-sound.py /path/to/voice-takes
Requires FFmpeg, SciPy and NumPy. Supply seven mono WAV takes (0.wav to
6.wav) in cue order below. Optional --scratch creates missing reference takes
with kokoro-onnx using kokoro.onnx and voices.bin in the supplied directory.
The MP3 is baked so neither the editor nor the renderer needs a voice model.
"""

import argparse
import wave
import subprocess
from pathlib import Path
import numpy as np
from scipy import signal

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("takes", type=Path)
parser.add_argument("--scratch", action="store_true")
args = parser.parse_args()
if args.scratch:
    from kokoro_onnx import Kokoro

    k = Kokoro(str(args.takes / "kokoro.onnx"), str(args.takes / "voices.bin"))
    for i, (v, line, r) in enumerate(
        [
            ("am_michael", "Soon as the money's out, bring the horses over.", 0.97),
            ("am_fenrir", "Three hundred for me. Bank wants it by month's end.", 0.95),
            ("am_fenrir", "You're getting half. That's the deal.", 0.95),
            ("am_fenrir", "Fair enough.", 0.9),
            ("am_fenrir", "No... Nobody was supposed to get hurt.", 0.89),
            ("am_onyx", "This is him! He killed Thomas!", 0.91),
            ("am_michael", "Payroll's due at ten forty.", 0.94),
        ]
    ):
        if (args.takes / f"{i}.wav").exists():
            continue
        a, h = k.create(line, voice=v, speed=r, lang="en-us")
        print(i, len(a) / h)
        with wave.open(str(args.takes / f"{i}.wav"), "wb") as file:
            file.setparams((1, 2, h, 0, "NONE", "NONE"))
            file.writeframes(np.int16(np.clip(a, -1, 1) * 32000).tobytes())
r = 32000
mix = np.zeros((150 * r, 2))
rng = np.random.default_rng(1887)
tau = np.pi * 2


def time(d):
    return np.arange(round(r * d)) / r


def env(t, a, b):
    return np.minimum(1, t / a) * np.minimum(1, (t[-1] - t) / b)


def add(a, x, p=0):
    i = round(a * r)
    x = x[: len(mix) - i]
    mix[i : i + len(x)] += x[:, None] * np.sqrt([1 - p, 1 + p])


def noise(t, lo, hi):
    x = signal.sosfilt(
        signal.butter(3, [lo, hi], fs=r, btype="bandpass", output="sos"), rng.normal(size=len(t))
    )
    return x / x.std()


def sample(name, start, gain, dur=0, off=0, pan=0, fade=0.07, speed=1):
    path = f"public/audio/sfx/{name}.mp3" if type(name) == str else str(args.takes / f"{name}.wav")
    b = subprocess.check_output(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-ss",
            str(off),
            "-i",
            path,
            "-ac",
            "1",
            "-ar",
            str(round(r / speed)),
            "-f",
            "f32le",
            "-",
        ]
    )
    x = np.frombuffer(b, "<f4").astype(float)
    if dur:
        x = x[: round(dur * r)]
    t = np.arange(len(x)) / r
    x = x / max(0.002, np.std(x)) * gain * env(t, fade, fade)
    add(start, x, pan)
    if type(name) == int:
        for i in range(7):
            add(start + 0.031 + i * 0.028, x * (0.1 - 0.011 * i), (-1) ** i * 0.56)


def metal(a, f, v, p=0, d=0.24):
    t = time(d)
    x = sum(
        np.sin(tau * t * f * k) * np.exp(-t * (5 + j) / d) / (1 + j)
        for j, k in enumerate([1, 2.03, 3.46, 5.12])
    )
    add(a, v * (x + noise(t, 440, 6700) * 0.21 * np.exp(-t * 21 / d)) * env(t, 0.001, 0.03), p)


def thud(a, v, p=0, f=95):
    t = time(0.35)
    add(
        a,
        v
        * (np.sin(tau * t * f * (1 - t * 0.81)) + 0.73 * noise(t, f, f * 5))
        * np.exp(-25 * t)
        * env(t, 0.002, 0.01),
        p,
    )


def brush(a, d, v, p=0, lo=730):
    t = time(d)
    add(a, v * noise(t, lo, lo * 4) * env(t, d * 0.3, d * 0.46), p)


def pad(a, d, f, v, p=0, attack=0.39):
    t = time(d)
    x = sum(
        np.sin(tau * t * (f * k + 0.08 * np.sin(t * 1.61 + j)) + 0.12 * j) / (1 + j) ** 1.5
        for j, k in enumerate([1, 2.001, 3, 4.002, 5, 6.01])
    )
    add(a, v * x * env(t, attack, 0.75 * d) ** 0.75, p)


for a, l in [(0, 61.89), (78.1, 66.98)]:
    for side in [-0.56, 0.56]:
        sample("wind_tall_grass", a, 0.009, l, 3 + side * 2, side, 1.15, 1 + side * 0.056)
for a, l in [(0, 44), (43, 18), (60, 28), (89.5, 55)]:
    t = time(l)
    add(a, 0.009 * noise(t, 80, 160) * env(t, 1, 2))
for a, f in [
    (0, 55),
    (2, 82.4),
    (9, 110),
    (16, 146.83),
    (27, 98),
    (50, 55),
    (62, 73.4),
    (69, 110),
    (75, 55),
    (81, 58.27),
    (85, 55),
    (92, 41.2),
    (96, 55),
    (102, 82.4),
    (105, 110),
    (112, 146.83),
    (119, 55),
    (122, 82.4),
    (127, 110),
    (134, 73.4),
    (138, 55),
    (144.99, 36.71),
    (145.26, 55),
    (145.3, 146.83),
]:
    pad(a, 4.66 if a > 144 else 8, f, 0.034 if a < 144 else 0.087, 0.33 * np.sin(a))
for i, start in enumerate([22, 26, 36.5, 42, 92, 141]):
    sample(i, start, 0.089 if i != 5 else 0.112, pan=[0.19, 0, 0.04, 0.03, -0.1, 0.15][i], fade=0.018)
sample(6,9.55,.09,pan=.14,fade=.018)
# Train brake and distant whistle. Lose the exterior perspective on the cut inside.
for a, l in [(0, 4.1), (43.38, 3.98), (47.8, 1.9)]:
    t = time(l)
    force = env(t, 0.44, 0.7) ** 0.64
    for j, hz in enumerate([230, 277, 348, 462, 554, 694, 927]):
        y = (
            (0.006 if not a else 0.045)
            * force
            * np.sin(
                np.cumsum(
                    (0.957 + 0.042 * force + 0.002 * np.sin(26 * t) + 0.002 * noise(t, 1, 8)) * hz * tau / r
                )
            )
            / (1 + j * 0.24)
        )
        add(a, y, 0.41)
        add(a + 0.41, y * 0.28, -0.51)
        add(a + 0.89, y * 0.146, -0.11)
for a, l, v in [(0, 12, 0.019), (32, 29.22, 0.038), (60.6, 15.5, 0.008), (78, 10, 0.014)]:
    t = time(l)
    add(a, v * noise(t, 44, 211) * env(t, l * 0.48, 2.6), 0.22)
for a in [1.12, 1.4, 2.55, 2.97, 3.12, 4.78, 7.23]:
    metal(a, 422, 0.057, 0.37, 1.2)
    metal(a + 0.022, 913, 0.033, 0.29, 0.9)
for i, at in enumerate(np.arange(32, 61, 0.39)):
    u = (at - 32) / 29
    v = 0.006 + 0.079 * u * u
    if at > 48:
        at += 0.023 * (at - 48) ** 2
    if at > 60:
        continue
    for delay in [0, 0.129]:
        thud(at + delay, v, 0.6 - u * 0.91)
        metal(at + delay, 341, 0.32 * v, 0.25)
t = time(7.6)
add(
    53.25,
    0.021
    * (noise(t, 420, 2700) + np.sin(tau * np.cumsum((700 + 13 * np.sin(t * 12) - t * 14) / r)))
    * env(t, 2, 1.9),
    -0.27,
)
brush(58.65, 4, 0.047, 0.45, 1220)
thud(57.8, 0.163)
metal(57.85, 195, 0.098)
# Cloth, watch, fruit and harness
for a in [12.57, 14.5, 16.89, 117.32, 128, 131.65, 134.21]:
    metal(a, 1630, 0.059, -0.07, 0.13)
    metal(a + 0.031, 2670, 0.031, 0.14, 0.108)
for a in [
    13,
    16.07,
    16.55,
    17.78,
    28.4,
    34.7,
    36.1,
    70.13,
    72.49,
    74.4,
    89,
    96.3,
    97.35,
    98.2,
    104.2,
    109.4,
    115.53,
    116.5,
    120.7,
    121.9,
    125.7,
    130.62,
    134,
    138.3,
    139.6,
    140.15,
    143.1,
]:
    brush(a, 0.38, 0.023)
for a in [
    13.5,14.5,15.5,16.5,
]:
    metal(a, 1135, 0.023, 0.08, 0.071)
    metal(a + 0.12, 1663, 0.018, -0.08, 0.068)
for i in range(6):
    thud(61.3 + i * 0.83, 0.069, -0.3 + i * 0.1, 118)
    brush(61.21 + i * 0.83, 0.31, 0.037, -0.3 + i * 0.1)
metal(72.51, 2298, 0.046)
metal(72.57, 1353, 0.03)
for a in [75.16, 75.39, 76.04]:
    thud(a, 0.183, -0.36, 142)
    metal(a, 213, 0.045, -0.31)
for a in [76.61, 78.37]:
    brush(a, 0.83, 0.047, -0.18, 243)
    metal(a + 0.73, 212, 0.064, -0.28)
    thud(a + 0.78, 0.122)
for a in [38.55, 38.65, 39.11, 39.55, 40, 40.38, 41, 42.93]:
    brush(a, 0.158, 0.047, 0.17, 1020)
    thud(a, 0.058, 0.17, 196)
sample("horse_snort", 9, 0.039, pan=-0.3)
sample("horse_snort", 32.67, 0.047, pan=0.26, speed=0.89)
sample("footsteps_gravel", 16.92, 0.018, 5.1, 12, 0.14)
sample("horse_walk_path", 6, 0.012, 5, 1, -0.22)
for a in [
    2.11,
    2.63,
    3.14,
    3.69,
    4.21,
    4.71,
    5.24,
    5.75,
    6.3,
    27,
    27.48,
    28.06,
    28.57,
    29.1,
    59.25,
    61.33,
    62.08,
    80.16,
    82.47,
    94.41,
    95.16,
    109.9,
    110.4,
    114.34,
    124.05,
    124.41,
]:
    thud(a, 0.101)
sample("rifle_shot_echo", 88, 0.222, pan=0.29, fade=0.002)
thud(88, 0.43, 0.15, 57)
sample("horse_neigh_3", 88.21, 0.057, pan=-0.33)
sample("horse_gallop_dirt", 88.4, 0.052, 3.41, 3, 0.47)
sample("horse_trot", 101.34, 0.054, 8.2, 1, -0.2)
sample("horse_snort", 108.6, 0.05)
for a in [*np.arange(89.8, 95, 0.36), *np.arange(134.65, 140.1, 0.368), *np.arange(137.75, 144, 0.31)]:
    thud(a, 0.112, 0.47 * np.cos(a), 129)
for a in [94.81, 95.33, 95.83, 96.13, 103.67, 123.57, 124, 139.57]:
    thud(a, 0.231, -0.15)
for a in [95.016, 95.21, 95.34, 95.47]:
    metal(a, 418, 0.16, 0.29, 0.5)
for a in [103.68, 123.45]:
    for j in range(17):
        brush(a + j * 0.017, 0.033, 0.08 * rng.uniform(0.47, 1.25), 0.33, 500 + j * 96)
sample("running_tall_grass", 110.57, 0.023, 3.61, 2)
for a in [144.49, 144.64, 144.76, 144.91, 144.97]:
    metal(a, 820, 0.12, 0, 0.17)
    thud(a, 0.083)
# Silver Cut dock blocking. Footfalls under load sit below the wheel rhythm.
for at in (47.04, 52.37, 57.89, 59.33):
    brush(at, .32, .028, .17, 1250)
for at in (49.07, 49.6, 50.16, 50.71, 51.3, 51.89, 52.47, 53.04, 53.59, 54.16, 54.74, 55.28, 55.79, 59.47, 60.03, 60.53):
    thud(at, .056, .22, 120)
mix = np.tanh(mix * 1.88) * 0.96
mix[-r:] *= np.linspace(1, 0, r)[:, None]
Path("public/audio/rope").mkdir(parents=True, exist_ok=True)
subprocess.run(
    [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-f",
        "f32le",
        "-ar",
        str(r),
        "-ac",
        "2",
        "-i",
        "-",
        "-b:a",
        "160k",
        "public/audio/rope/silver-cut.mp3",
    ],
    input=mix.astype("<f4").tobytes(),
    check=True,
)
