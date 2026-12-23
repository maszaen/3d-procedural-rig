"""Build the 5.2 s end mark from the silent 60 fps master and the ElevenLabs take.

Run python outro.py in any directory. Requires NumPy, SciPy and FFmpeg.
The source movie and the earlier instrumental version are read-only inputs.
"""
import math
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

ROOT = Path(__file__).resolve().parent
MOVIE = ROOT / 'Rigmo-Studio.mp4'
VOICE = ROOT / 'RMSElevenLabs_2026-12-22T05_12_20_American Bass_pvc_s8_sim79_v4.mp3'
STEMS = ROOT / 'outro-audio'
RATE, FPS, FRAMES = 48000, 60, 312
SAMPLES = FRAMES * RATE // FPS
VOICE_FRAME = 170  # the R follows 150 ms of room tone, at F179
T = np.arange(SAMPLES) / RATE
TAU = 2 * np.pi


def ffmpeg(*args, audio=None):
    return subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', *args],
                          input=audio, stdout=subprocess.PIPE, check=True).stdout


def wav(path, stereo):
    if not np.isfinite(stereo).all() or np.max(np.abs(stereo)) >= .95:
        raise ValueError(f'Check headroom for {path.name}')
    ffmpeg('-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-',
           '-c:a', 'pcm_s24le', path, audio=stereo.astype('<f4').tobytes())


def smooth(a, b):
    u = np.clip((T - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def shape(x, center, left, right):
    return np.exp(-((x - center) / np.where(x < center, left, right)) ** 2)


def field(x, pan=0):
    a = (1 + pan) * np.pi / 4
    return np.column_stack((x * np.cos(a), x * np.sin(a)))


def noise(rng, lo, hi, size=SAMPLES):
    band = butter(2, [lo, hi], btype='bandpass', fs=RATE, output='sos')
    y = sosfilt(band, rng.standard_normal(size))
    return y / np.std(y)


def strike(at, freq, level, pan, decay, attack=.005):
    """Glass edge. Inharmonic high modes damp earlier than the fundamental."""
    age = np.maximum(0, T - at)
    sound = np.zeros((SAMPLES, 2))
    for mode, weight, offset in [(1, 1, 0), (2.007, .205, .08), (2.726, .14, -.12),
                                 (4.11, .094, .19), (5.39, .035, -.2), (7.84, .019, .04)]:
        if freq * mode >= 16000:
            break
        onset = smooth(at, at + attack / math.sqrt(mode))
        tail = np.exp(-age * (mode ** .71) / decay)
        phase = TAU * freq * mode * (age + .000028 * (1 - np.exp(-age / .012)))
        sound += field(level * onset * tail * weight * np.sin(phase + .27 * mode), pan + offset)
    return sound


def weight(at, freq, drop, decay, level):
    age = np.maximum(0, T - at)
    phase = TAU * (freq * age + drop * .037 * (1 - np.exp(-age / .037)))
    env = smooth(at, at + .009) * np.exp(-age / decay)
    return field(level * env * (np.sin(phase) + .29 * np.sin(2*phase) + .11 * np.sin(3*phase)))


def effects():
    rng = np.random.default_rng(122207)
    # The background light crosses the book before the spine turns to camera.
    pan = -.58 + 1.16 * (1 - np.clip(1 - (T - .06) / 2.4, 0, 1) ** 2.8)
    air = field(noise(rng, 150, 710) * shape(T, .48, .22, .35) * .043, pan)
    air += field(noise(rng, 740, 2900) * shape(T, .58, .19, .22) * .015, pan)
    air += field(noise(rng, 46, 172) * shape(T, .71, .36, .35) * .047, pan * .36)
    body = weight(.318, 55, 46, .29, .124)
    body += weight(.795, 73.416, 113, .31, .27)
    glass = strike(.583, 880, .092, -.28, .34, .014)

    # Same hinge delays as spine.children in intro.js. A brief fleck of contact,
    # then a longer rush as each pane travels, moving outwards in stereo.
    for i in range(7):
        leaf = i - 3
        size = abs(leaf)
        start = .75 + (3 - size)*.072 + (.032 if leaf > 0 else 0)
        q = np.maximum(0, T - start)
        progress = np.clip((np.where(q < .1, q*q/.2, q-.05)) / 1.44, 0, 1)
        speed = np.minimum(1, q/.1) * (1-progress)**2.4
        side = .235 * leaf * (.21 + .79 * (1 - (1-progress)**3.4))
        scale = .46 + .18*size
        friction = noise(rng, 950 + 260*size, 4900 + 330*i)
        fleck = noise(rng, 2400, 10700) * shape(q, .025, .003, .009)
        air += field(scale * (.009*friction*speed**1.5 + .023*fleck), side)
        air += field(scale * .022 * speed * noise(rng, 170+48*i, 1130+52*i), side)
        glass += strike(start+.025, [1760, 2200, 2640, 3520, 2959.96, 2349.32, 1975.53][i],
                        .023*scale, .195*leaf, .073)

    # Suspended D add9 chord. The last two notes resolve with the white logo.
    for at, hz, amp, side, tail in [
        (.784, 440, .143, -.23, .46), (1.046, 659.255, .113, .29, .51),
        (1.359, 739.989, .146, -.09, .59), (1.875, 587.33, .158, .16, .68),
        (2.477, 293.665, .193, -.03, .61), (2.487, 1174.66, .088, .27, .47),
        (2.584, 1760, .034, -.42, .34)]:
        glass += strike(at, hz, amp, side, tail, .010)
    for j, (hz, level) in enumerate([(73.416, .105), (110, .075), (146.832, .068),
                                     (220, .048), (293.665, .034), (369.995, .025), (659.255, .011)]):
        env = smooth(.24+j*.082, 1.12+j*.16) * (1-smooth(2.47+j*.077, 4.65))
        for side in (-1, 1):
            phase = TAU*hz*T*(1 + .00094*side) + .21*j
            body += field(.53 * level * env * (np.sin(phase) + .11*np.sin(2.002*phase)), side*.46)

    # The silhouette turns white. Reverse resonance leading into the last impact.
    gather = shape(T, 2.469, .33, .035)
    air += field(gather * noise(rng, 410, 2860) * .018, .33 - .5*smooth(1.94, 2.55))
    glass += field(gather * .044 * np.sin(TAU*1174.66*T), -.27)
    body += weight(2.459, 73.416, 95, .236, .298)
    air += field(shape(T, 2.495, .031, .148) * noise(rng, 100, 800) * .046)

    # Short reflections with a diffused return. Only the effects enter this room.
    dry = glass + .33*body + .45*air
    space = np.zeros_like(dry)
    for ch in range(2):
        duration = int(RATE * 1.7)
        u = T[:duration]
        ir = noise(rng, 280, 7100, duration) * np.exp(-u/.33) * (u > .036)
        ir *= .34 / np.linalg.norm(ir)
        for t, gain in [(.013, .136), (.027, .11), (.051, -.065), (.082, .049)]:
            ir[round((t + ch*.0023)*RATE)] += gain
        space[:, ch] = fftconvolve(dry[:, ch]*.8 + dry[:, 1-ch]*.2, ir)[:SAMPLES]

    # Air travels with the text mask. A quiet return after the consonants.
    title = field(.006 * noise(rng, 1330, 6500) * shape(T, 3.188, .153, .225),
                  -.59 + 1.18*smooth(2.96, 3.64))
    # Let a few upper modes ring under the lettering without covering the bass voice.
    for pitch, level, side in [(369.995, .011, -.51), (440, .012, .36),
                               (587.33, .009, -.22), (880, .005, .58)]:
        breath = smooth(2.53, 3.15) * (1-smooth(3.56, 5.08))
        title += field(level * np.sin(TAU*pitch*T + .5*side) * breath, side)
    title += strike(4.245, 880, .021, -.24, .346, .044)
    title += strike(4.32, 1174.66, .013, .34, .302, .052)
    title += field(noise(rng, 2700, 8900)*shape(T, 4.447, .173, .223)*.002, .28)
    # Leave the middle clear for the unprocessed voice, including its low register.
    down = smooth(2.57, 3.18)
    mix = (glass + air + space) * (1-.64*down[:, None]) + body*(1-.93*down[:, None]) + title
    mix *= (smooth(.02, .20) * (1-smooth(4.75, 5.167)))[:, None]
    return mix


def main():
    STEMS.mkdir(exist_ok=True)
    pcm = ffmpeg('-i', VOICE, '-ar', str(RATE), '-ac', '1', '-f', 'f32le', '-')
    take = np.frombuffer(pcm, dtype='<f4')
    start = VOICE_FRAME * RATE // FPS
    if start + len(take) > SAMPLES:
        raise ValueError('Take extends past the last frame')
    speech = np.zeros((SAMPLES, 2))
    speech[start:start+len(take)] = take[:, None]
    sfx = effects()
    sound = ROOT / 'Rigmo-Studio-Outro.wav'
    wav(STEMS / 'VO.wav', speech)
    wav(STEMS / 'SFX.wav', sfx)
    wav(sound, speech + sfx)
    ffmpeg('-y', '-i', MOVIE, '-i', sound, '-map', '0:v:0', '-map', '1:a:0',
           '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart',
           ROOT / 'Rigmo-Studio-Outro.mp4')
    print('Stereo 48 kHz. Voice starts at sample', start, 'and ends before', start + len(take))


if __name__ == '__main__':
    main()
