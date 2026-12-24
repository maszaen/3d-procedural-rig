"""Kunci · musik film bisu, ditulis nada demi nada mengikuti jam adegan. Waktu dalam FRAME (24 per detik).

Dipanggil dari suara.py: render(jadwal, sf2, folder) -> stereo 44,1 kHz. Instrumennya bank FluidR3 GM (lisensi MIT) lewat
fluidsynth. Tema: T = Jack & Benny, S = mengendap-endap, R = jatuh hati, K = kuncinya, G = kejar-kejaran, H = ayam.
"""
import os
import subprocess

import mido
import numpy as np
import soundfile as sf

FPS = 24
STEP = {'c': 0, 'd': 2, 'e': 4, 'f': 5, 'g': 7, 'a': 9, 'b': 11}
# nama: (berkas, kanal, program, pan, volume, gema)
BAND = {
    'piano': (0, 0, 3, 52, 100, 40), 'banjo': (0, 1, 105, 34, 92, 36), 'tuba': (0, 2, 58, 64, 112, 34), 'clar': (0, 3, 71, 50, 108, 46), 'pic': (0, 4, 72, 78, 88, 50), 'bone': (0, 5, 57, 84, 108, 46), 'mute': (0, 6, 59, 74, 104, 46), 'tpt': (0, 7, 56, 80, 100, 50), 'bsn': (0, 8, 70, 44, 118, 42),
    'drum': (0, 9, 0, 64, 104, 36), 'xyl': (0, 10, 13, 40, 108, 44), 'acc': (0, 11, 21, 90, 96, 40), 'cemb': (0, 12, 6, 70, 104, 46), 'oboe': (0, 13, 68, 56, 104, 50), 'slide': (0, 14, 78, 64, 104, 50), 'sax': (0, 15, 65, 60, 98, 42),
    'pizz': (1, 0, 45, 46, 118, 46), 'violin': (1, 1, 40, 40, 108, 60), 'str': (1, 2, 48, 60, 100, 64), 'trem': (1, 3, 44, 56, 104, 60), 'cello': (1, 4, 42, 78, 110, 54), 'bass': (1, 5, 43, 70, 116, 44), 'harp': (1, 6, 46, 90, 110, 66), 'cel': (1, 7, 8, 38, 116, 66), 'glock': (1, 8, 9, 86, 88, 60), 'box': (1, 10, 10, 44, 118, 60),
    'choir': (1, 11, 52, 64, 104, 76), 'timp': (1, 12, 47, 66, 116, 56), 'hit': (1, 13, 55, 64, 96, 50), 'flute': (1, 14, 73, 48, 104, 56), 'horn': (1, 15, 60, 80, 104, 64),
    'gtr': (2, 0, 24, 48, 108, 44), 'vib': (2, 1, 11, 80, 100, 60), 'brass': (2, 2, 61, 70, 100, 50), 'slide2': (2, 3, 78, 30, 80, 60), 'taiko': (2, 4, 116, 64, 118, 50), 'slide3': (2, 5, 78, 100, 76, 60), 'fiddle': (2, 6, 110, 40, 100, 50),
}
CHORD = {'C': 'c4 e4 g4', 'C7': 'bb3 e4 g4', 'Cm': 'c4 eb4 g4', 'F': 'c4 f4 a4', 'Fm': 'c4 f4 ab4', 'G': 'b3 d4 g4', 'G7': 'b3 f4 g4', 'Dm': 'd4 f4 a4', 'Am': 'c4 e4 a4', 'E7': 'b3 d4 g#4', 'Bb': 'bb3 d4 f4', 'D7': 'c4 f#4 a4', 'Db': 'db4 f4 ab4', 'Ab7': 'c4 gb4 ab4', 'Gb': 'db4 gb4 bb4', 'A7': 'c#4 g4 a4'}
ROOT = {'C': ('c2', 'g2'), 'C7': ('c2', 'g2'), 'Cm': ('c2', 'g2'), 'F': ('f2', 'c2'), 'Fm': ('f2', 'c2'), 'G': ('g2', 'd2'), 'G7': ('g2', 'd2'), 'Dm': ('d2', 'a2'), 'Am': ('a2', 'e2'), 'E7': ('e2', 'b2'), 'Bb': ('bb2', 'f2'), 'D7': ('d2', 'a2'), 'Db': ('db2', 'ab2'), 'Ab7': ('ab2', 'eb2'), 'Gb': ('gb2', 'db2'), 'A7': ('a2', 'e2')}
KICK, SNARE, RIM, HAT, CRASH, CHOKE, RIDE, TAMB, SPLASH, COWB, HI_BONGO, LO_BONGO, WB_HI, WB_LO, TRI_M, TRI_O, GUIRO, CLAP, SIDE, WHIP, ROLL = 36, 38, 37, 42, 49, 52, 51, 54, 55, 56, 60, 61, 76, 77, 80, 81, 73, 39, 37, 28, 38


def midi(name):
    n = STEP[name[0]]
    i = 1
    while name[i] in '#b':
        n += 1 if name[i] == '#' else -1
        i += 1
    return n + 12 * (int(name[i:]) + 1)


class Score:
    def __init__(self):
        self.ev = {0: [], 1: [], 2: []}

    def note(self, who, t, d, pitch, vel=90):
        f, c = BAND[who][:2]
        self.ev[f].append((t / FPS, 1, mido.Message('note_on', channel=c, note=int(pitch), velocity=int(max(1, min(127, vel))))))
        self.ev[f].append(((t + max(0.6, d)) / FPS, 0, mido.Message('note_off', channel=c, note=int(pitch), velocity=0)))

    def hit(self, n, t, vel=90, d=6):
        self.note('drum', t, d, n, vel)

    def bend(self, who, t, semi):
        f, c = BAND[who][:2]
        self.ev[f].append((t / FPS - 1e-4, 2, mido.Message('pitchwheel', channel=c, pitch=int(max(-8192, min(8191, semi / 12 * 8191))))))

    def fade(self, who, t0, t1, a, b):
        """Volume ekspresi dari a ke b (0..127)."""
        f, c = BAND[who][:2]
        for i in range(13):
            self.ev[f].append(((t0 + (t1 - t0) * i / 12) / FPS, 2, mido.Message('control_change', channel=c, control=11, value=int(a + (b - a) * i / 12))))

    def slide(self, who, t0, t1, a, b, vel=100, wob=0.0):
        """Meluncur dari nada a ke b (paling jauh satu oktaf dari tengahnya)."""
        a, b = (midi(x) if isinstance(x, str) else x for x in (a, b))
        mid = round((a + b) / 2)
        self.bend(who, t0, a - mid)
        self.note(who, t0, t1 - t0, mid, vel)
        n = max(6, int((t1 - t0) * 3))
        for i in range(n + 1):
            u = i / n
            self.bend(who, t0 + (t1 - t0) * u * 0.98, a + (b - a) * (u * u * (3 - 2 * u)) - mid + wob * np.sin(u * (t1 - t0) * 1.3))
        self.bend(who, t1 + 0.5, 0)

    def play(self, who, t, beat, text, vel=90, gate=0.88, up=0, swell=0):
        """'c5:.5 c5+e5:1 r:1' mulai frame t. Tanda ! di belakang nada = aksen. Mengembalikan frame selesai."""
        for whom in who.split('+'):
            at = t
            for tok in text.split():
                if tok == '|':
                    continue
                name, _, d = tok.partition(':')
                d = float(d or 1) * beat
                loud = name.endswith('!')
                if name[0] != 'r':
                    for k in name.rstrip('!').split('+'):
                        self.note(whom, at, d * gate, midi(k) + up, vel + (16 if loud else 0) + swell * (at - t) / 24)
                at += d
        return at

    def run(self, who, t0, t1, a, b, vel=90, scale=(0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11), swell=0, gate=1.0):
        """Tangga nada cepat dari a ke b, habis tepat di t1."""
        a, b = midi(a), midi(b)
        s = 1 if b >= a else -1
        notes = [n for n in range(a, b + s, s) if (n - midi('c4')) % 12 in scale]
        d = (t1 - t0) / len(notes)
        for i, n in enumerate(notes):
            self.note(who, t0 + i * d, d * gate, n, vel + swell * i / len(notes))

    def roll(self, who, t0, t1, pitch, v0=30, v1=105, step=1.05):
        """Gulungan membesar: genderang, timpani, atau pukulan drum bernomor."""
        n = int((t1 - t0) / step)
        for i in range(n):
            v = v0 + (v1 - v0) * (i / max(1, n - 1)) ** 1.4 + (4 if i % 2 else -4)
            self.hit(pitch, t0 + i * step, v, 2) if isinstance(pitch, int) else self.note(who, t0 + i * step, step * 1.5, midi(pitch), v)

    def oompah(self, t, beat, chords, vel=80, hands='piano+banjo', drums=True):
        """Bas di ketukan, akor di sela-selanya."""
        for name, n in chords:
            for i in range(int(n)):
                self.note('tuba', t, beat * 0.42, midi(ROOT[name][i % 2]), vel + 14)
                for h in hands.split('+'):
                    for k in CHORD[name].split():
                        self.note(h, t + beat * 0.5, beat * 0.3, midi(k), vel - 6)
                if drums:
                    self.hit(KICK, t, vel)
                    self.hit(SNARE if drums != 'ringan' else RIM, t + beat * 0.5, vel - 14)
                    self.hit(HAT, t + beat * 0.5, vel - 24)
                t += beat
        return t

    def chord(self, who, t, d, names, vel=90):
        for w in who.split('+'):
            for n in names.split():
                self.note(w, t, d, midi(n), vel)

    def tutti(self, t, d, names, vel=112):
        """Pukulan seluruh orkes."""
        self.chord('brass+hit', t, d, names, vel)
        self.note('timp', t, d, midi(names.split()[0]) - 12 if midi(names.split()[0]) > 48 else midi(names.split()[0]), vel)
        self.hit(CRASH, t, vel - 6, 20)
        self.hit(KICK, t, vel)

    def render(self, sf2, folder):
        total = None
        for f, ev in self.ev.items():
            m = mido.MidiFile(ticks_per_beat=960)
            tr = mido.MidiTrack()
            m.tracks.append(tr)
            head = []
            for who, (file, c, prog, pan, vol, verb) in BAND.items():
                if file != f:
                    continue
                if c != 9:
                    head.append(mido.Message('program_change', channel=c, program=prog))
                head += [mido.Message('control_change', channel=c, control=k, value=v) for k, v in ((7, vol), (10, pan), (91, verb), (93, 0), (11, 127), (101, 0), (100, 0), (6, 12), (38, 0))]
            for h in head:
                tr.append(h)
            last = 0
            for t, order, msg in sorted(ev, key=lambda e: (max(0, e[0]), e[1])):
                tick = round(max(0, t) * 1920)
                tr.append(msg.copy(time=tick - last))
                last = tick
            path = os.path.join(folder, f'musik{f}')
            m.save(path + '.mid')
            subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.55', '-r', '44100', '-o', 'synth.reverb.room-size=0.42', '-o', 'synth.reverb.level=0.55', '-o', 'synth.reverb.damp=0.35', '-o', 'synth.chorus.active=0', '-o', 'synth.polyphony=512', '-T', 'wav', '-F', path + '.wav', sf2, path + '.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            x, _ = sf.read(path + '.wav')
            total = x if total is None else np.pad(total, ((0, max(0, len(x) - len(total))), (0, 0))) + np.pad(x, ((0, max(0, len(total) - len(x))), (0, 0)))
        return total


T = 'e5:.5 f5:.25 e5:.25 c5:.5 g4:.5 a4:.75 c5:.25 c5:1 d5:.5 e5:.25 d5:.25 b4:.5 g4:.5 c5:.5 e5:.5 g5:.5 c6:.5'
T_CHORDS = [('C', 2), ('F', 2), ('G7', 2), ('C', 2)]
S = 'a3:.5 r:.5 c4:.5 r:.5 e4:.25 r:.25 d#4:.25 r:.25 e4:.5 r:.5 c4:.5 r:.5 a3:.5 r:.5 e3:.5 g#3:.5 a3:.5 r:.5'
R = 'c5:1.5 a5:1 g5:.5 f5:1 e5:.5 d5:.5 e5:1 f5:2'
G1 = 'c6:.5 b5:.5 a5:.5 g5:.5 e5:.5 g5:.5 c5:1 d5:.5 e5:.5 f5:.5 d5:.5 e5:1 c5:1'
G2 = 'c6:.5 b5:.5 a5:.5 g5:.5 a5:.5 b5:.5 c6:1 d6:.5 c6:.5 b5:.5 a5:.5 g5:.5 b5:.5 c6:1'
MAJOR = (0, 2, 4, 5, 7, 9, 11)
PENTA = (0, 2, 4, 7, 9)


def compose(j):
    s = Score()
    at = {name: f for name, f, _ in j['shots']}
    end = {name: f + n for name, f, n in j['shots']}
    when = {}
    for t, name, _, shot in j['cues']:
        when.setdefault((shot, name), []).append(t)

    def cue(shot, name, i=0, other=None):
        l = when.get((shot, name))
        return l[min(i, len(l) - 1)] if l else other

    def sneak(t, beat, n=8, vel=84, who='bsn+pizz', bass=True):
        toks, b = [], 0.0
        for tok in S.split():
            d = float(tok.split(':')[1])
            if b + d > n + 1e-6:
                break
            toks.append(tok)
            b += d
        s.play(who, t, beat, ' '.join(toks), vel, 0.5)
        s.play('pizz', t, beat, ' '.join(toks), vel - 8, 0.5, up=12)
        if bass:
            for i in range(int(n)):
                s.note('bass', t + i * beat, beat * 0.4, midi('a2' if i % 2 == 0 else 'e2') - 12, vel + 6)
                s.hit(HAT, t + (i + 0.5) * beat, 40)
                if i % 2:
                    s.hit(RIM, t + i * beat, 46)

    def galop(t, beat, bars=2, up=0, vel=100, lead='pic+xyl+sax'):
        for b in range(bars):
            s.play(lead, t, beat, G1 if b % 2 == 0 else G2, vel, 0.8, up=up)
            for i, (c, n) in enumerate([('C', 4), ('G7', 2), ('C', 2)] if b % 2 == 0 else [('C', 2), ('F', 2), ('G7', 3), ('C', 1)]):
                for k in range(n):
                    root = midi(ROOT[c][k % 2]) + up
                    s.note('tuba', t, beat * 0.4, root, vel + 8)
                    s.note('bass', t, beat * 0.4, root - 12, vel - 4)
                    for q in CHORD[c].split():
                        s.note('piano', t + beat * 0.5, beat * 0.3, midi(q) + up, vel - 12)
                        s.note('banjo', t + beat * 0.5, beat * 0.3, midi(q) + up, vel - 10)
                    s.hit(KICK, t, vel)
                    s.hit(SNARE, t + beat * 0.5, vel - 12)
                    s.hit(TAMB, t + beat * 0.5, vel - 30)
                    t += beat
        return t

    # ── Pembuka: tangga naik, tema, berhenti tepat di dua muka bosan ──
    a, b = at['pasar'], end['pasar']
    q = (b - a) / 12
    s.run('xyl', a, a + 4 * q, 'g4', 'g6', 78, MAJOR, 30)
    s.run('flute', a, a + 4 * q, 'g4', 'g6', 66, MAJOR, 30)
    s.roll('drum', a, a + 4 * q, SNARE, 24, 84)
    s.play('tuba', a, q, 'g2:1 g2:1 g2:1 b2:1', 100, 0.5)
    s.hit(CRASH, a + 4 * q, 96, 24)
    s.play('clar+piano', a + 4 * q, q, T, 100, 0.85)
    s.play('pic', a + 4 * q, q, T, 78, 0.8, up=12)
    s.oompah(a + 4 * q, q, T_CHORDS, 84)
    s.hit(CHOKE, b - 0.5 * q, 84, 3)

    # ── Dua tahanan: malas, permen lewat, perut berbunyi, menghela napas ──
    a = at['dua tahanan']
    s.play('bsn', a, 8, 'c3:1 g2:1', 78, 0.7)
    s.play('cel+glock', a + 4, 7.4, 'e6:.5 g6:.5 c7:.5 g6:.5 a6:.5 g6:.5 e6:1', 84)
    s.play('pizz', a + 4, 7.4, 'c4:1 g3:1 f3:1 c4:1', 66, 0.5)
    r = cue('dua tahanan', 'keroncong', 0, a + 34)
    s.roll('timp', r, r + 9, 'c2', 46, 20, 1.2)
    s.play('pizz', r + 11, 6, 'e2:1', 84, 0.6)
    h = cue('dua tahanan', 'helaan', 0, a + 54)
    s.slide('mute', h - 2, h + 9, 'e4', 'b3', 84)
    s.slide('bone', h - 2, h + 9, 'c3', 'g2', 84)

    # ── Kilau dan kuncinya ──
    a, g = at['kilau'], cue('kilau', 'ting', 0, at['kilau'] + 3)
    s.run('harp', g, g + 8, 'c5', 'c7', 72, PENTA, 14)
    s.hit(TRI_O, g, 90, 20)
    s.play('pizz+bsn', a + 12, 5, 'd3:.5 a2:.5', 84, 0.5)
    s.play('xyl+pizz', a + 17, 5, 'c6+g5!:.5', 98, 0.5)
    k = at['kuncinya']
    s.chord('trem', a + 22, 34 + k - a - 22, 'g5 c6 e6', 52)
    s.fade('trem', a + 22, k + 30, 60, 116)
    s.run('harp', a + 22, a + 36, 'c4', 'e6', 60, (0, 4, 7, 11), 18)
    s.play('cel+box', k + 4, 7.2, 'g5:.5 c6:.5 e6:.5 d6:.5 g6:2', 98)
    for t in when.get(('kuncinya', 'ting'), []):
        s.hit(TRI_O, t, 88, 20)
    s.fade('trem', k + 31, k + 33, 127, 127)

    # ── Kepala mengikuti ayunan seperti menonton tenis ──
    a = at['ikut ayunan']
    s.play('pizz+bass', a + 2, 8, 'c3:1 g2:1 c3:1 g2:1', 92, 0.4)
    s.play('clar', a + 2, 8, 'e5:1 g5:1 e5:1 g5:1', 74, 0.95)
    s.play('bsn', a + 41, 4.4, 'c3:.4 r:.2 c3:.4 r:.2 f#3:1.4', 90, 0.9)
    s.play('xyl', a + 48, 3.5, 'a5:1 d6:1', 90, 0.4)
    s.play('pizz', a + 53, 1.7, 'g3:1 a3:1 b3:1', 84, 0.7)

    # ── Meraih kunci: mengendap-endap, lalu makin ngotot ──
    a, b = at['raih'], end['raih']
    q = (b - a) / 12
    sneak(a, q, 8, 88)
    sneak(a + 8 * q, q, 3, 94)
    for i in range(8):
        s.note('trem', a + (6 + i * 0.6) * q, q * 0.62, midi('e5') + i, 50 + i * 6)
    t = cue('raih', 'ide', 0, b - 10)
    s.hit(TRI_O, t, 96, 16)
    s.play('glock', t, 4, 'c7:1', 90)

    # ── Menyeruduk: ancang-ancang, tabrak, burung berputar ──
    a, bang = at['sundul'], cue('sundul', 'buk', 0, at['sundul'] + 26)
    s.roll('timp', a + 2, bang - 3, 'g2', 26, 108)
    s.run('violin', a + 2, bang - 3, 'c4', 'c6', 60, swell=44)
    s.run('cello', a + 2, bang - 3, 'c3', 'c5', 60, swell=44)
    s.tutti(bang, 5, 'c3 g3 c4 e4 bb4', 116)
    s.slide('slide', bang, bang + 7, 'c5', 'c6', 100)
    s.run('cel', bang + 10, end['sundul'] - 2, 'e6', 'e5', 74)
    s.play('flute', bang + 12, 4, 'g5:1 e5:1.6 r:1 g5:1 e5:1.6', 88, 0.8)

    # ── Bertatap muka dengan ayam: romantis, sampai paruhnya bekerja ──
    a = at['ketemu ayam']
    mad = cue('ketemu ayam', 'petok galak', 0, a + 36)
    s.play('violin', a + 8, 9, 'c5:1.2 a5:1 g5:.8', 92, 1.0)
    s.run('harp', a + 8, a + 20, 'f3', 'c6', 62, (0, 5, 9))
    s.run('harp', a + 21, a + 34, 'c4', 'g6', 62, (0, 4, 7, 10))
    s.hit(GUIRO, mad, 116, 5)
    for i, t in enumerate(when.get(('ketemu ayam', 'tok'), [])):
        s.note('xyl', t, 2, midi('c5') + i, 96 + min(20, i * 2))
        s.note('pizz', t, 2, midi('c4') + i, 90)
    t = cue('ketemu ayam', 'benjol', 0, a + 70)
    s.slide('slide', t, t + 6, 'g4', 'g5', 100)
    s.note('timp', t, 8, midi('c2'), 110)
    s.play('violin', t + 5, 2.6, 'a5:1 g#5:1 g5:1', 86, 1.0)

    # ── Tarik! ──
    a = at['tarik']
    pulls = when.get(('tarik', 'karet tarik'), [a + 4, a + 15, a + 27])
    back = when.get(('tarik', 'karet balik'), [a + 10, a + 21])
    pop = cue('tarik', 'pop', 0, a + 43)
    for i, t in enumerate(pulls):
        stop = back[i] if i < len(back) else pop - 0.5
        lo = midi('c3') + 2 * i
        s.slide('bone', t, stop, lo, lo + (7 if i < 2 else 12), 104)
        s.slide('cello', t, stop, lo + 12, lo + (19 if i < 2 else 24), 96)
        s.roll('timp', t, stop, 'c2', 40, 80 + 16 * i)
    s.chord('trem', pulls[-1], pop - pulls[-1], 'c5 eb5 gb5 a5', 72)
    s.fade('trem', pulls[-1], pop, 40, 127)
    boom = cue('tarik', 'gong', 0, pop + 4)
    s.tutti(boom, 8, 'c2 c3 f#3 c4', 110)
    s.play('oboe', boom + 5, 4.6, 'e5:1 d#5:1 d5:1 c#5:1.6', 86, 1.0)
    s.play('pizz', boom + 5, 4.6, 'c3:1 b2:1 bb2:1 a2:1', 80, 0.5)

    # ── Ide karet: Benny mengetik jagung, Jack menemukan akal ──
    a = at['ide karet']
    twang = when.get(('ide karet', 'twang'), [a + 34, a + 49])
    s.play('banjo', a, 7.2, ' '.join(['c4:.25 e4:.25 g4:.25 c5:.25 a4:.25 g4:.25 e4:.25 g4:.25'] * 2), 84, 0.8)
    s.play('bass', a, 7.2, 'c2:1 g1:1 c2:1 g1:1', 100, 0.5)
    s.play('bsn', twang[0] + 6, 5.2, 'c3:.5 r:.5 eb3:.5 r:.2', 88, 0.6)
    free = cue('ide karet', 'gasing', 0, a + 61)
    s.play('bsn+pizz', twang[1] + 3, 2.8, 'f3:1 f#3:1 g3:1', 94, 0.7)
    s.run('flute', free, free + 5.5, 'c6', 'c7', 88)
    s.run('flute', free + 5.5, free + 11, 'c7', 'c6', 88)
    s.run('xyl', free, free + 5.5, 'c5', 'c6', 80)
    s.run('xyl', free + 5.5, free + 11, 'c6', 'c5', 80)

    def whirl(t0, t1, root='d4', vel=70):
        """Laso berputar: makin cepat, makin keras."""
        t, i, r = t0, 0, midi(root)
        while t < t1:
            u = (t - t0) / (t1 - t0)
            d = 2.4 - 1.1 * u
            s.note('violin', t, d, r + (0 if i % 2 == 0 else 7) + 12 * (i % 4 == 3), vel + 40 * u)
            s.note('cello', t, d, r - 12 + (0 if i % 2 == 0 else 7), vel - 8 + 40 * u)
            t += d
            i += 1
        s.roll('drum', t0, t1, SNARE, 14, 70)

    # ── Pai: kena, tertarik, mendarat di muka ──
    a = at['lempar pai']
    go, hook, snap, face = a + 24, cue('lempar pai', 'cekrek', 0, a + 29), cue('lempar pai', 'karet balik', 0, a + 34), cue('lempar pai', 'plok', 0, a + 42)
    whirl(a + 3, go)
    s.play('bsn', a + 6, 6, 'd3:1 a2:1 d3:1', 76, 0.5)
    s.slide('slide', go, hook, 'c6', 'g5', 96)
    s.play('glock', hook, 3, 'e7:1', 86)
    s.slide('slide', snap, face - 1, 'g5', 'g6', 96)
    s.tutti(face, 5, 'c3 eb3 gb3 a3', 112)
    s.slide('mute', face + 7, face + 12, 'bb3', 'a3', 92)
    s.slide('mute', face + 14, face + 20, 'bb3', 'gb3', 92)

    # ── Moe menghitung ──
    a = at['moe menghitung']
    s.play('bsn+tuba', a, 3.3, 'c3:1 g2:1', 88, 0.5)
    for i, n in enumerate((7, 11, 16)):
        s.note('xyl', a + n, 3, midi(('c5', 'd5', 'e5')[i]), 100)
        s.note('pizz', a + n, 3, midi(('c4', 'd4', 'e4')[i]), 96)
    s.play('clar', a + 19, 3, 'e5:.5 f5:1', 86, 0.7)
    t = cue('moe menghitung', 'geram', 0, a + 27)
    s.chord('brass+bone', t, 6.5, 'f2 gb2', 96)
    s.roll('timp', t, t + 6.5, 'f2', 50, 100)

    # ── Pai di muka: ternyata enak ──
    a = at['pai di muka']
    lick = when.get(('pai di muka', 'jilat'), [a + 24, a + 29, a + 34])
    w = lick[0]
    for bar, (root, ch) in enumerate((('f2', 'F'), ('c2', 'C7'), ('f2', 'F'), ('bb2', 'Bb'), ('c2', 'C7'), ('f2', 'F'))):
        t = w + bar * 7.2
        s.note('tuba', t, 2, midi(root), 84)
        for k in (1, 2):
            s.chord('acc+pizz', t + k * 2.4, 1.6, CHORD[ch], 66)
    s.play('clar', w, 2.4, 'c5:2 a4:1 bb4:2 g4:1 a4:1 bb4:1 c5:1 d5:2 f5:1 e5:1 d5:1 c5:1 f5:2 r:1', 94, 0.95)

    # ── Wig: laso, cabut, jatuh cinta, tampar, lempar ──
    a = at['lempar wig']
    whirl(a, a + 12, 'e4', 80)
    s.slide('slide', a + 12, a + 17, 'e6', 'b5', 92)
    s.play('glock', a + 17, 3, 'e7:1', 86)
    s.slide('slide', a + 20, a + 27, 'c5', 'c6', 96)
    s.play('xyl', a + 27, 3, 'c6:1', 90, 0.4)
    s.chord('trem', a + 31, 4.5, 'b5 c6 f6', 92)
    love, slap, toss = a + 35, cue('lempar wig', 'tepuk', 0, a + 55), a + 66
    s.play('violin', love, 5.6, 'c5:1 a5:1.2 g5:.6 f5:.7', 100, 1.0)
    s.run('harp', love, love + 9, 'f3', 'c6', 62, (0, 5, 9))
    s.run('harp', love + 10, love + 19, 'c4', 'g6', 62, (0, 4, 7, 10))
    s.play('cel', love + 2, 2.8, 'a6:1 c7:1 f7:1 c7:1 a6:1', 70)
    s.play('pizz+bsn', slap + 3, 3, 'e2:1 r:1 f2:1', 92, 0.5)
    s.slide('slide', toss, end['lempar wig'] - 0.5, 'c6', 'g5', 96)

    # ── Nyonya cantik ──
    a = at['nyonya cantik']
    s.play('cemb', a + 5, 4.0, 'd5:1 g4:.5 a4:.5 b4:.5 c5:.5 d5:1 g4:1', 100, 0.9, up=12)
    s.play('flute', a + 5, 4.0, 'd5:1 g4:.5 a4:.5 b4:.5 c5:.5 d5:1 g4:1', 82, 0.9, up=12)
    s.play('cemb', a + 5, 4.0, 'g3+b3:1 r:1 d3:1 g3:1 r:1', 80, 0.9)
    s.play('violin', a + 16, 5, 'c5:.8 a5:1', 92, 1.0)
    t = cue('nyonya cantik', 'prrt', 0, a + 29)
    s.slide('bone', t + 1, t + 9, 'g3', 'g2', 104)
    s.play('pic', t + 10, 0.9, 'g6:1 f#6:1 g6:1 f#6:1 g6:1 f#6:1 g6:1', 70, 0.8)

    # ── Kena! Lalu tarik ulur ──
    a, got = at['kena kuncinya'], cue('kena kuncinya', 'ting', 0, at['kena kuncinya'] + 21)
    whirl(a + 4, a + 16, 'f4', 84)
    s.slide('slide', a + 16, got, 'f6', 'c6', 92)
    s.play('cel+glock', got, 2.2, 'g5:1 c6:1 e6:1 g6:2', 100)
    s.play('mute+tpt', got + 2, 3, 'g4:.5 g4:.5 c5:1.4', 92, 0.8)
    b = end['melar'] - 3
    n = int((b - got - 10) / 8)
    for i in range(n):
        t, p = got + 10 + i * 8, midi('c2') + i
        s.play('cello+bass', t, 2, 'c2:1 r:1 c2:1 c2:1', 78 + i * 3, 0.7, up=p - midi('c2'))
        s.chord('trem', t, 8.2, 'c4 g4', 50 + i * 4) if i < 3 else [s.note('trem', t, 8.2, midi(k) + i, 54 + i * 5) for k in ('c4', 'gb4', 'c5')]
    s.roll('timp', b - 40, b, 'g2', 24, 112)
    s.roll('drum', b - 30, b, SNARE, 16, 96)
    s.chord('brass', b - 16, 16, 'c4 gb4 b4', 88)
    s.fade('brass', b - 16, b, 30, 127)
    s.fade('brass', b + 1, b + 2, 127, 127)

    # ── Ketapel, gong, pusing ──
    a = at['gong']
    s.slide('slide', a, a + 4.5, 'c5', 'c6', 104)
    for i, t in enumerate(when.get(('gong', 'gong'), [a + 5, a + 10])):
        s.tutti(t, 10, 'c2 c3 g3' if i == 0 else 'f#2 c3 f#3', 118)
    s.play('flute', a + 27, 5, 'g5:1 e5:1.6 r:1.4 g5:1 e5:1.6', 82, 0.8)
    s.run('cel', a + 25, a + 58, 'e6', 'c5', 58)

    # ── Jagung jatuh: ayam turun, Jack menghitung kemungkinan ──
    a = at['jagung jatuh']
    s.play('banjo', a, 8, 'c4:.5 e4:.5 g4:.5 e4:.5 f3:.5 a3:.5 c4:.5 a3:.5', 66, 0.8)
    s.play('bass', a, 8, 'c2:1 g1:1 f1:1 c2:1', 88, 0.5)
    s.play('clar', a, 8, 'e4:.75 f4:.25 e4:.5 c4:.5 a3:2', 74, 0.95)
    hen = 'g4:.25 g4:.25 r:.5 b4:.25 b4:.25 r:.5 a4:.25 g4:.25 f#4:.25 g4:.25 d4:.5 r:.5'
    s.play('bsn+oboe', a + 26, 5.0, hen, 92, 0.5)
    s.play('pizz', a + 26, 5.0, 'g2:1 d3:1 g2:1 d3:1', 80, 0.4)
    for i, t in enumerate([x for x in when.get(('jagung jatuh', 'tik'), []) if x > a + 45]):
        s.note('xyl', t, 2.4, midi('e5' if i % 2 == 0 else 'a5'), 94)
        s.note('pizz', t, 2.4, midi('e4' if i % 2 == 0 else 'a4'), 84)
    s.play('clar+bsn', a + 63, 3.6, 'a3:1 c4:1 e4:.5 d#4:.5 e4:1', 88, 0.7)

    # ── Jejak jagung ──
    a = at['jejak jagung']
    got, hush = cue('jejak jagung', 'ting', 0, a + 72), cue('jejak jagung', 'sst', 0, a + 87)
    q = (got - 8 - a) / 8
    sneak(a, q, 8, 86)
    s.play('glock', a, q, S, 50, 0.4, up=24)
    s.chord('trem', got - 14, 14, 'e5 g#5 b5', 64)
    s.fade('trem', got - 14, got, 40, 127)
    s.play('cel+box', got, 2.4, 'g5:1 c6:1 e6:1 g6:2', 100)
    s.play('mute', got + 2, 2.6, 'g4:.5 g4:.5 c5:1 c5:.5 e5:.5 g5:1.4', 84, 0.7)
    s.hit(TAMB, got + 4, 70)
    s.play('pizz', hush + 5, 5, 'e3:1 a2:1', 70, 0.4)

    # ── Sini, sayang ──
    a = at['sini sayang']
    roll = when.get(('sini sayang', 'genderang'), [a + 34, a + 54])
    s.play('box', a, 8.2, 'c6:1.2 a6:1 g6:.8 f6:.8', 88, 1.0)
    s.play('violin', a, 8.2, 'c5:1.2 a5:1 g5:.8 f5:.8', 66, 1.0)
    s.play('pizz', a, 8.2, 'f3:1 c4:1 bb3:1 f3:1', 62, 0.5)
    s.roll('drum', roll[0], roll[-1] + 2, SNARE, 14, 92)
    s.slide('violin', roll[0], roll[-1] + 2, 'c5', 'b5', 84)
    s.play('bsn', roll[-1] + 4, 4, 'c#3:1', 96, 0.6)
    up, gulp = cue('sini sayang', 'wus', 0, a + 61), cue('sini sayang', 'hap', 0, a + 68)
    s.slide('slide', up, gulp - 0.6, 'c5', 'c6', 96)
    s.slide('timp', gulp + 3, gulp + 9, 'c3', 'e2', 112)
    s.play('bsn', gulp + 11, 4, 'c2:1', 100, 0.6)

    # ── Ditelan: terompet sedih, lalu mendidih ──
    a = at['ditelan']
    s.play('bone+mute', a + 5, 5.4, 'bb3:1 a3:1 ab3:1', 98, 0.9)
    s.slide('bone', a + 5 + 16.2, a + 34, 'g3', 'f#3', 100, 0.35)
    s.slide('mute', a + 5 + 16.2, a + 34, 'g3', 'f#3', 92, 0.35)
    t = cue('ditelan', 'wus', 0, a + 53)
    s.chord('trem', a + 28, t - a - 28, 'b3 d4 f4 ab4', 78)
    s.fade('trem', a + 28, t, 30, 127)
    s.roll('timp', a + 32, t, 'g2', 24, 104)
    s.tutti(t, 4, 'g2 b3 f4 g4', 108)

    # ── Tangkap, kocok ──
    a = at['tangkap']
    s.run('xyl', a, a + 9, 'c4', 'c6', 80, MAJOR, 26)
    s.run('violin', a, a + 9, 'c4', 'c6', 76, MAJOR, 26)
    s.play('pizz+xyl', a + 14, 4, 'c5:.5 g4:.5 c5:1', 92, 0.5)
    a = at['kocok']
    s.play('acc+clar', a, 4.8, 'e5:.5 f5:.25 e5:.25 c5:.5 g4:.5 a4:.75 c5:.25 c5:1', 96, 0.8)
    s.oompah(a, 4.8, [('C', 2), ('F', 2)], 84, 'piano')
    s.play('acc+clar', a + 24, 4.4, 'd5:.5 e5:.25 d5:.25 b4:.5 g4:.5 c5:.5 e5:.5', 96, 0.8)
    s.oompah(a + 24, 4.4, [('G7', 2), ('C', 1)], 84, 'piano')
    for n in (46, 51):
        s.hit(TRI_O, a + n, 90, 14)
    s.play('glock', a + 54, 3, 'c7:1', 92)
    pop = cue('kocok', 'pop telur', 0, a + 70)
    s.chord('acc', a + 62, pop - a - 62, 'c4 db4 e4 g4 ab4 b4', 90)
    s.fade('acc', a + 62, pop, 50, 127)

    # ── Senapan telur ──
    a = at['senapan']
    q = 34 / 7
    s.play('tpt+xyl', a, q, 'c5:.5 c5:.5 c5:.5 e5:.5 g5:.5 e5:.5 g5:1 a5:.5 g5:.5 f5:.5 d5:.5 c5:1 g5:.5 c6:.5', 100, 0.7)
    s.oompah(a, q, [('C', 3), ('F', 1), ('G7', 1), ('C', 2)], 92)
    for i, t in enumerate(when.get(('senapan', 'pop telur'), [])):
        s.note('glock', t, 3, midi('c6') + (0, 2, 4, 5, 7, 9, 12)[i % 7], 92)

    # ── Tiga korban: makin tinggi, makin apes ──
    for i, shot in enumerate(('kena moe', 'kena rosa', 'kena billy')):
        for t in when.get((shot, 'plok'), [])[-1:]:
            s.tutti(t, 3.5, ('c3 eb3 gb3 a3', 'd3 f3 ab3 b3', 'e3 g3 bb3 db4')[i], 104)
            s.slide('mute', t + 5, t + 9.5, ('eb4', 'f4', 'g4')[i], ('c4', 'd4', 'e4')[i], 92)
    s.roll('timp', cue('kena moe', 'geram', 0, at['kena moe'] + 17), end['kena moe'], 'c2', 40, 96)
    a = at['kena rosa']
    s.play('clar', a + 9, 2.6, 'g4:1 a4:.5 b4:.5 c5:1.4', 82, 0.8)
    s.chord('trem', a + 24, 7, 'b5 c6 f6', 96)
    a = at['kena billy']
    s.play('cel', a, 2.6, 'c6:1 e6:1 g6:1', 92)
    s.play('bsn', a + 14, 3, 'c3:1 f#2:1.6', 92, 0.8)
    s.roll('timp', a + 24, a + 30, 'e2', 50, 104)

    # ── Telur terakhir ──
    a = at['telur terakhir']
    for t in when.get(('telur terakhir', 'kempes'), []):
        s.slide('bsn', t, t + 5, 'c4', 'e3', 90)
    s.play('pizz', a + 19, 3, 'e3:1 g3:1', 84, 0.5)
    pop = cue('telur terakhir', 'pop besar', 0, a + 46)
    s.roll('timp', a + 26, pop - 0.8, 'g2', 26, 116)
    s.roll('drum', a + 30, pop - 0.8, SNARE, 14, 92)
    for i in range(9):
        s.chord('bone+cello', a + 26 + i * (pop - a - 27) / 9, (pop - a - 27) / 9, 'c3', 74 + i * 4) if i == 0 else [s.note(w, a + 26 + i * (pop - a - 27) / 9, (pop - a - 27) / 9, midi('c3') + i, 74 + i * 4) for w in ('bone', 'cello')]
    s.tutti(pop, 6, 'c3 g3 c4 e4 g4', 116)
    s.slide('flute', pop + 5, pop + 12, 'g5', 'c5', 72)
    crack = cue('telur terakhir', 'surga', 0, a + 84)
    m = 'c5 d5 e5 f#5 g#5 a#5 c6 d6 e6 f#6 g#6 a#6'.split()
    for i in range(12):
        t = pop + 13 + i * (crack - pop - 14) / 12
        s.note('cel', t, 5, midi(m[(i * 5) % 12]), 70)
        s.note('harp', t + 1.1, 5, midi(m[(i * 5 + 3) % 12]) - 12, 60)
    s.chord('choir', crack - 1, end['bersinar'] - 62 - crack, 'c4 g4 c5 e5 g5', 84)
    s.run('harp', crack - 1, crack + 9, 'c4', 'c7', 76, (0, 4, 7), 24)
    s.hit(TRI_O, crack, 100, 24)

    # ── Bersinar: paduan suara, kuncinya diangkat, menari ──
    a = at['bersinar']
    lift = cue('bersinar', 'ting', 0, a + 15)
    s.chord('str', a, lift - a, 'c3 g3 e4 c5', 80)
    s.chord('choir+str', lift, 9, 'f3 a3 c4 f4 a4 c5', 88)
    s.chord('choir+str', lift + 9, 8, 'g3 b3 d4 g4 b4 d5', 86)
    s.play('tpt+horn', lift, 3.2, 'g4:.5 c5:.5 e5:.5 g5:2.6', 104, 0.9)
    s.run('harp', lift, lift + 9, 'c4', 'c7', 70, (0, 5, 9))
    s.play('violin', a + 26, 4.6, 'c5:.7 a5:.9 g5:.8', 88, 1.0)
    s.slide('slide', a + 46, a + 60, 'c6', 'e5', 90)
    d = a + 50
    q = (end['bersinar'] - d) / 8
    s.play('pic+clar+xyl', d, q, 'g5:.5 g5:.25 a5:.25 b5:.5 c6:.5 g5:.5 e5:.5 g5:1 f5:.5 a5:.25 g5:.25 f5:.5 e5:.5 d5:.5 b4:.5 c5:1', 100, 0.8)
    s.oompah(d, q, [('G7', 1), ('C', 3), ('F', 1), ('C', 1), ('G7', 1), ('C', 1)], 92)
    for i in range(8):
        s.hit(TAMB, d + (i + 0.5) * q, 78)

    # ── Klik, dan pintunya ditendang ──
    a = at['klik']
    klik, kick = cue('klik', 'klik', 0, a + 17), cue('klik', 'tendang', 0, a + 47)
    s.play('pizz+bsn', a, (klik - a) / 4, 'a3:.5 r:.5 c4:.5 r:.5 e4:.25 r:.25 d#4:.25 r:.25 e4:.4', 82, 0.5)
    s.play('mute', klik + 1.5, 2.4, 'g4:.5 g4:.5 c5:1.6', 90, 0.8)
    s.play('bsn+tuba', a + 38, 2.8, 'c3:1 g2:1 c3:1', 92, 0.5)
    s.tutti(kick, 6, 'c3 g3 c4 e4 g4', 110)

    # ── Kebebasan: megah, Benny terbang, tiga ciuman, keset, lalu joget ──
    a, b = at['kebebasan'], end['kebebasan']
    fly, land = cue('kebebasan', 'wus', 0, a + 12), cue('kebebasan', 'buk', 0, a + 21)
    s.chord('str+choir', a, fly - a, 'f3 c4 f4 a4', 84)
    s.play('horn+tpt', a, 3, 'c4:1 f4:1 a4:2', 90, 0.95)
    s.run('harp', a, fly, 'f3', 'c6', 60, (0, 5, 9))
    s.slide('slide', fly, land - 0.6, 'c6', 'f5', 96)
    s.tutti(land, 3.5, 'f2 c3 f3', 104)
    for i, t in enumerate(when.get(('kebebasan', 'cup'), [])):
        s.note('xyl', t, 2.4, midi(('a5', 'b5', 'c6')[i % 3]), 92)
        s.note('pizz', t, 2.4, midi(('f4', 'g4', 'a4')[i % 3]), 84)
        s.note('box', t + 1.6, 3, midi(('c6', 'd6', 'e6')[i % 3]), 66)
    for i, t in enumerate(when.get(('kebebasan', 'tap'), [])[:2]):
        s.note('bsn', t, 3, midi(('a2', 'g2')[i]), 92)
        s.note('pizz', t, 3, midi(('a3', 'g3')[i]), 84)
    t = cue('kebebasan', 'tepuk kecil', 0, a + 38)
    s.play('bsn+tuba', t, 2.4, 'f2:1', 100, 0.6)
    s.slide('mute', t + 0.5, t + 2.6, 'c5', 'g4', 88)
    for i, t in enumerate(when.get(('kebebasan', 'gesek'), [])):
        s.play('clar+bsn', t - 0.6, 1.4, ('c4:1 e4:1', 'd4:1 f4:1', 'e4:1 g4:1')[i % 3], 90, 0.6)
    s.run('violin', a + 50, a + 58, 'g4', 'g5', 84, MAJOR)
    q = 4.5
    s.play('violin+banjo', a + 59, q, 'c5:.25 e5:.25 g5:.25 e5:.25 a5:.5 g5:.5 f5:.25 a5:.25 g5:.25 f5:.25 e5:.5 g5:.5', 104, 0.8)
    s.oompah(a + 59, q, [('C', 1), ('F', 1), ('G7', 1), ('C', 1)], 96)
    for i in range(4):
        s.hit(TAMB, a + 59 + (i + 0.5) * q, 84)
    s.chord('str+choir', a + 77, b + 12 - a - 77, 'f3 a3 c4 f4 a4 c5', 80)
    s.run('harp', a + 77, a + 88, 'f3', 'c7', 66, (0, 5, 9))
    s.play('oboe', a + 78, 5, 'c5:1 f5:3', 86, 1.0)
    s.fade('str', b + 2, b + 12, 127, 10)
    s.fade('choir', b + 2, b + 12, 127, 10)
    s.fade('oboe', b + 2, b + 12, 127, 10)

    # ── Bayangan ──
    a, b = at['bayangan'], end['bayangan']
    t, d, i = a + 6, 6.4, 0
    while t < b - 5:
        s.note('cello', t, d * 0.8, midi('e2') + i % 2, 74 + i * 2)
        s.note('bass', t, d * 0.8, midi('e2') - 12 + i % 2, 84 + i * 2)
        t += d
        d = max(2.4, d * 0.88)
        i += 1
    s.chord('trem', a + 8, b - a - 14, 'e6 f6', 38)
    s.play('xyl', a + 27, 3, 'e6:.5 f6:.5', 70, 0.4)
    for w in ('str', 'oboe', 'choir'):
        s.fade(w, a + 34, a + 35, 127, 127)

    # ── Semua korban: mars kiamat ──
    a = at['semua korban']
    s.play('bone+tuba', a, 6, 'd2:.5 d2:.5 r:.5 d2:.5 f2:1 e2:1 d2:.5 d2:.5 r:.5', 104, 0.75)
    s.play('brass', a, 6, 'd3:.5 d3:.5 r:.5 d3:.5 f3:1 e3:1', 84, 0.7)
    for i in range(12):
        s.hit(SNARE, a + i * 3, 76 if i % 2 == 0 else 52)
        if i % 4 == 3:
            s.hit(SNARE, a + i * 3 + 1.5, 54)
    s.chord('trem', a + 36, 32, 'd4 f4 g#4', 58)
    s.fade('trem', a + 36, a + 68, 40, 127)
    for t in when.get(('semua korban', 'dum'), []):
        s.tutti(t, 4, 'd2 a2 d3 f3', 118)
        s.note('taiko', t, 8, midi('c3'), 124)

    # ── Glup ──
    a = at['glup']
    s.chord('trem', a + 3, 8, 'e6 f6 b6', 70)
    s.play('xyl+pizz', a + 20, 2.4, 'e5:1 f5:1', 84, 0.4)
    s.run('violin', a + 23, a + 30, 'c5', 'c7', 84, swell=30)
    s.run('pic', a + 23, a + 30, 'c6', 'c7', 84, swell=30)

    # ── Kejar-kejaran ──
    a = at['lari di tempat']
    for i in range(16):
        s.hit(HI_BONGO if i % 2 == 0 else LO_BONGO, a + i * 1.25, 78 + i * 2, 2)
    s.hit(CRASH, a + 20, 96, 14)
    stop = cue('keliling', 'sadar', 0, at['keliling'] + 64)
    n = (stop - (a + 20)) / 16
    galop(a + 20, n, 2)
    s.hit(CHOKE, stop, 104, 4)
    s.play('xyl+pizz', stop + 1, 2.6, 'b5:1 f5:1', 96, 0.4)
    t0 = stop + 9
    n = (at['ide'] - t0) / 9
    s.play('pic+xyl+sax', t0, n, G1 + ' c6:.5 c6:.5', 106, 0.8, up=1)
    s.oompah(t0, n, [('Db', 4), ('Ab7', 2), ('Db', 3)], 98)

    # ── Terkepung, ide, loncat, tabrakan ──
    a = at['ide']
    s.chord('trem', a, 10, 'd5 f5 ab5 b5', 80)
    s.play('violin', a + 11, 3.4, 'eb5:1 d5:1', 86, 1.0)
    t = cue('ide', 'ide', 0, a + 19)
    s.hit(TRI_O, t, 104, 14)
    s.run('harp', t, t + 6, 'c5', 'c7', 84, PENTA)
    s.roll('drum', t + 5, a + 30, SNARE, 40, 100)
    a = at['loncat']
    crash = cue('loncat', 'tabrakan', 0, a + 27)
    galop(a, (crash - a) / 8, 1, vel=106)
    s.tutti(crash, 8, 'c2 f#2 c3 f#3', 122)
    s.hit(CRASH, crash + 1.4, 110, 20)
    s.run('xyl', crash + 3, crash + 13, 'c6', 'c4', 96, swell=-50)
    s.roll('drum', crash + 5, crash + 14, SPLASH, 70, 24, 2.0)

    # ── Kunci lagi: aman, mengejek ──
    a = at['kunci lagi']
    s.chord('str', a + 12, 6, 'f3 c4 f4 a4', 84)
    s.play('oboe+mute', a + 18, 3.5, 'g5:1 e5:1 a5:1 g5:1 e5:1.6', 100, 0.7)
    s.play('tuba+pizz', a + 18, 3.5, 'c3:1 g2:1 c3:1 g2:1 c3:1', 88, 0.4)

    # ── Kunci terbang ──
    a, land = at['kunci terbang'], cue('kunci terbang', 'ting', 0, at['kunci terbang'] + 34)
    top = (a + land) / 2 - 1
    s.slide('slide', a - 7, top, 'c5', 'c6', 100)
    s.slide('slide', top + 1.5, land - 0.6, 'c6', 'c5', 96)
    s.roll('drum', a, land, SNARE, 12, 60)
    s.play('cel+glock', land, 2.2, 'g5:1 c6:1 e6:1 g6:2', 104)
    s.hit(TRI_O, land, 100, 24)
    s.roll('timp', land + 7, a + 50, 'c2', 30, 104)

    # ── Lempar, hujan pai ──
    a, smack = at['lempar'], cue('lempar', 'plok', 0, at['lempar'] + 22)
    for i in range(7):
        s.play('brass+bone', a + i * 3, 3, 'c3+g3:.8', 80 + i * 5, 0.6, up=i)
    s.roll('drum', a, smack - 0.5, SNARE, 30, 108)
    s.tutti(smack, 5, 'c3 f#3 c4 eb4', 120)
    a = at['hujan pai']
    yum = cue('hujan pai', 'hap', 0, a + 30)
    s.play('pic+xyl', a + 3, (yum - a - 3) / 6, 'c6:.5 b5:.5 a5:.5 g5:.5 e5:.5 g5:.5 c5:1 d5:.5 e5:.5 f5:.5 d5:.5', 102, 0.8)
    s.oompah(a + 3, (yum - a - 3) / 6, [('C', 4), ('G7', 2)], 94)
    for i, t in enumerate([x for x in when.get(('hujan pai', 'plok'), []) if x < yum]):
        s.chord('brass', t, 1.6, ('c4 e4 g4', 'd4 f4 a4', 'e4 g4 c5')[i % 3], 82)
    s.play('clar', yum + 5, 2.6, 'c5:2 a4:1 bb4:1 g4:1 a4:1', 96, 0.95)
    s.play('acc+pizz', yum + 5, 2.6, 'f3+a3:1 r:1 f3+a3:1 e3+bb3:1 r:1 f3+a3:1', 70, 0.5)

    # ── Walt bangun: semua pura-pura bersiul ──
    a = at['walt bangun']
    s.slide('bone', a + 2, a + 9, 'c3', 'g3', 72)
    s.slide('bone', a + 9, a + 16, 'g3', 'g2', 66)
    s.play('pizz+xyl', a + 8, 3, 'b4:.5', 86, 0.4)
    w = a + 17
    s.play('slide', w, 5.4, 'e5:.5 f5:.25 e5:.25 c5:.5 g4:.5 a4:.75 c5:.25 c5:1', 92, 0.9, up=12)
    s.play('slide2', w + 2.2, 5.6, 'c5:.5 d5:.5 c5:.5 e5:.5 f5:1 e5:1', 76, 0.9, up=12)
    s.play('slide3', w + 5.5, 5.0, 'g4:.5 a4:.5 b4:.5 c5:1.4 g4:1', 70, 0.9, up=12)
    # Mata Walt menyisir mereka satu per satu.
    s.play('bsn+pizz', a + 40, 3.3, 'e3:1 g3:1 f#3:1 e3:1.4', 92, 0.5)
    s.chord('trem', a + 38, 17, 'b4 f5', 50)

    # ── Dua malaikat ──
    a = at['malaikat']
    ang, lick = a + 11, cue('malaikat', 'jilat', 0, a + 24)
    s.chord('choir', ang, lick - ang - 1, 'c4 f4 a4 c5 f5', 92)
    s.run('harp', ang, ang + 9, 'f4', 'f6', 74, (0, 5, 9))
    s.hit(GUIRO, lick - 0.5, 112, 4)
    s.chord('choir', lick + 5, 9, 'c4 e4 g4 c5 e5', 88)
    s.run('harp', lick + 5, lick + 12, 'c5', 'c7', 66, (0, 4, 7))
    s.play('bsn', a + 39, 4, 'c3:1 g2:1', 92, 0.5)

    # ── Tidur lagi ──
    a = at['tidur lagi']
    s.play('box+cel', a + 2, 6.4, 'e5:.75 f5:.25 e5:.5 c5:.5 a4:1.6', 80, 1.0, up=12)
    s.play('bsn', a + 16, 2.6, 'c3:.6 b2:.6 bb2:.6 a2:.6 g#2:.6 g2:1.4', 88, 0.6)

    # ── Lega ──
    a = at['lega']
    s.chord('trem', a + 4, 8, 'b4 c5 e5 g5', 56)
    s.slide('str', a + 12, a + 21, 'g5', 'c5', 76)
    s.play('clar', a + 25, 8.2, 'e5:.65 f5:.2 e5:.15 c5:.65 g4:.35 a4:.8 c5:.2 c5:1', 88, 0.95)
    s.play('banjo', a + 25, 8.2, 'c4:.25 e4:.25 g4:.25 e4:.25 c4:.25 e4:.25 g4:.25 e4:.25 f3:.25 a3:.25 c4:.25 a3:.25 f3:.25 a3:.25 c4:.25 a3:.25', 62, 0.9)
    s.play('bass', a + 25, 8.2, 'c2:1 g1:1 f1:1 c2:1', 84, 0.5)
    t = cue('lega', 'tos', 0, a + 60)
    s.chord('piano+brass', t, 3, 'c4 e4 g4 c5', 94)
    s.play('tuba', t, 3, 'c2:1', 100, 0.6)
    s.play('piano', t + 4, 2.5, 'g4:.5 a4:.5 b4:.5 c5:.6', 78, 0.8)

    # ── Puk ──
    a = at['puk']
    s.play('cel', a + 3, 3.4, 'g6:1 e6:1 d6:1 c6:1 a5:1 g5:1 e5:1.4 d5:2', 66, 1.0)
    tap = cue('puk', 'puk', 0, a + 41)
    s.chord('cello+bass', a + 22, tap - a - 23, 'e2 f2', 60)
    s.fade('cello', a + 22, tap - 1, 20, 120)
    s.fade('bass', a + 22, tap - 1, 20, 120)
    for k in range(3):
        s.note('taiko', tap + 4 + k * 3.4, 3, midi('g2'), 58 + 8 * k)
    for i, t in enumerate(when.get(('puk', 'derit'), [])):
        s.note('pizz', t, 3, midi('e4') + i, 76 + 6 * i)
    s.play('box', a + 75, 2.6, 'c6:1 e6:1 g6:1', 96)
    dark = [x for x in when.get(('puk', 'gelap'), []) if x > tap] or [a + 83]
    s.chord('brass+bone+cello', dark[0], 6, 'c2 gb2 c3', 108)
    s.note('timp', dark[0], 8, midi('c2'), 116)
    s.fade('cello', dark[0] - 1, dark[0], 127, 127)
    s.fade('bass', dark[0] - 1, dark[0], 127, 127)
    s.chord('trem', a + 86, 9.5, 'e6 f6 b6 c7', 100)

    # ── Kandang berguncang ──
    a = at['berguncang']
    galop(a, 5.5, 1, vel=112)
    s.play('tpt', a, 5.5, G1, 92, 0.7)
    s.tutti(a, 4, 'c3 g3 c4 e4', 116)
    calm, loud = a + 48, a + 80
    s.play('flute', calm + 1, 7.6, 'e5:.75 f5:.25 e5:.5 c5:.5 a4:1 c5:.9', 84, 1.0)
    s.play('gtr', calm + 1, 7.6, 'c3:.5 e4+g4:.25 r:.25 g2:.5 e4+g4:.5 f2:.5 c4+a4:.25 r:.25 c3:.5 e4+g4:.4', 80, 0.8)
    s.play('vib', calm + 1, 7.6, 'g5:2 a5:1 g5:.9', 56, 1.0)
    for i in range(8):
        s.hit(70, calm + 1 + i * 3.8, 40, 2)
    s.tutti(loud, 4, 'c3 g3 c4 e4', 112)
    s.play('pic+xyl+sax+tpt', loud, 5.3, 'c6:.5 b5:.5 a5:.5 g5:.5 a5:.5 b5:.5 c6:1 d6:.5 c6:.5', 108, 0.8)
    s.oompah(loud, 5.3, [('C', 2), ('F', 2), ('G7', 2)], 100)

    # ── Ting, dan penutupnya ──
    a = at['ting']
    s.play('cel', a + 8, 2.6, 'g5:1 c6:1 e6:1', 84)
    s.play('pizz+bsn', a + 14, 6, 'a3:.5 r:.5 c4:.5 r:.5 e4:.25 r:.25 d#4:.25', 80, 0.5)
    s.roll('drum', a + 21, a + 34, SNARE, 12, 72)
    t = cue('ting', 'petok galak', 0, a + 38)
    s.chord('brass+hit', t, 2.5, 'c3 f#3 c4', 104)
    s.slide('slide', t + 2, t + 8, 'c6', 'c5', 90)
    out = cue('ting', 'tamat', 0, a + 82)
    q = 5.0
    tail = out - 6 * q
    s.play('piano+clar+xyl', tail, q, 'c5!:1 g4:.5 g4:.5 a4:1 g4:1', 106, 0.7)
    s.play('tuba+banjo', tail, q, 'c3:1 c3:1 f2:1 c3:1', 98, 0.5)
    s.play('piano+clar+xyl+tuba', out - q, q, 'b3:.6', 108, 0.7)
    s.chord('piano+brass+pizz', out - q, 2.4, 'd4 f4 g4 b4', 100)
    s.chord('piano+brass+pizz+xyl', out, 5, 'c4 e4 g4 c5', 118)
    s.note('tuba', out, 6, midi('c2'), 118)
    s.note('timp', out, 8, midi('c2'), 118)
    s.hit(CRASH, out, 104, 24)
    s.hit(KICK, out, 116)
    return s


def render(j, sf2, folder):
    return compose(j).render(sf2, folder)
