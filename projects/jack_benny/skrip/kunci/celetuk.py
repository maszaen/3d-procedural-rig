"""Kunci · suara mulut tokoh dan ayam: satu wav per bunyi, tanpa kata. Nadanya dinaikkan di suara.py supaya kartun.

    python celetuk.py <folder berisi kokoro.onnx dan voices.bin> <folder keluaran>

Model Kokoro 82M (Apache 2.0): github.com/thewh1teagle/kokoro-onnx, rilis model-files-v1.1. Butuh kokoro-onnx dan soundfile.
"""
import os
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

SRC, OUT = sys.argv[1:3]
K = Kokoro(f'{SRC}/kokoro.onnx', f'{SRC}/voices.bin')
WHO = {'jack': 'am_puck', 'benny': 'am_liam', 'walt': 'am_onyx', 'moe': 'am_fenrir', 'rosa': 'af_bella', 'billy': 'af_sky', 'doc': 'bm_george', 'hank': 'am_michael', 'clara': 'af_nicole'}
# Fonem IPA, kecepatan. Ditulis sebagai fonem karena ejaan seperti "Grrr" atau "Shhh" dibaca huruf demi huruf.
SAY = {
    'aha': ("ɑːhˈɑː!", 1.05), 'ooh': ("ˈuːː!", 0.85), 'oh': ("ˈoʊ!", 1.1), 'huh': ("hˈʌ?", 1.05), 'hmm': ("hˈʌmː.", 0.85), 'hmph': ("hˈʌmf!", 1.05), 'ow': ("ˈaʊ!", 1.05), 'ouch': ("ˈaʊtʃ!", 1.1),
    'aah': ("ˈɑːː!", 0.95), 'waah': ("wˈæːːː!", 0.85), 'whoa': ("wˈoʊ!", 1.0), 'heh': ("hˈɛh hˈɛh hˈɛh.", 1.1), 'haha': ("hˈɑː hˈɑː hˈɑː hˈɑː!", 1.15), 'hihi': ("hˈiː hˈiː hˈiː!", 1.15), 'yay': ("jˈeɪ!", 1.0), 'woohoo': ("wˈuːhuː!", 1.0),
    'phew': ("fjˈuːː.", 0.9), 'ugh': ("ˈʌɡh!", 1.0), 'nngh': ("ŋˈʌŋː!", 0.9), 'grr': ("ɡɹˈɜːːɹ!", 0.85), 'eww': ("ˈiːjuː!", 0.95), 'blegh': ("blˈɛːh!", 1.0), 'mmm': ("mˈmːː!", 0.85), 'yum': ("jˈʌm jˈʌm!", 1.1), 'shh': ("ʃˈʃːː!", 0.9),
    'uhoh': ("ˈʌˈoʊ.", 1.0), 'aww': ("ˈɔːː.", 0.85), 'whee': ("wˈiː!", 0.95), 'hey': ("hˈeɪ!", 1.1), 'nyah': ("njˈæː njˈæː njˈæː!", 1.05), 'sob': ("bˈuː hˈuː hˈuː.", 1.0), 'oof': ("ˈʊf!", 1.05), 'eek': ("ˈiːːk!", 0.95), 'argh': ("ˈɑːːɹ!", 0.95),
    'hup': ("hˈʌp!", 1.15), 'ohlala': ("ˈoʊ lˌæ lˌæ!", 1.0), 'gasp': ("hˈʌh!", 1.15), 'yoohoo': ("jˈuːhˈuː!", 1.0), 'whimper': ("ˈuː ˈuː ˈuː.", 1.1), 'yawn': ("hˈɑːːːː.", 0.65),
}
HEN = {
    'bok': ("bˈɔk!", 1.25), 'galak': ("bˈɔk bˈɔk bəɡˈɔk!", 1.25), 'kaget': ("bˈɔk bəɡˈɔːːk!", 1.1), 'panjang': ("bˈɔk bˈɔk bˈɔk bˈɔk bəɡˈɔːːːk!", 1.15), 'heh': ("ˈɔːː.", 0.9), 'perang': ("bəɡˈɔk! bəɡˈɔk! bˈɔk bˈɔk bəɡˈɔːk!", 1.35),
}
os.makedirs(OUT, exist_ok=True)
jobs = [(w, v, SAY) for w, v in WHO.items()] + [('ayam', 'af_nova', HEN), ('ayam2', 'af_kore', HEN)]
for who, voice, book in jobs:
    for name, (ipa, speed) in book.items():
        path = f'{OUT}/{who}_{name}.wav'
        if os.path.exists(path):
            continue
        x, sr = K.create(ipa, voice=voice, speed=speed, lang='en-us', is_phonemes=True)
        x = np.asarray(x, dtype=np.float32)
        e = np.convolve(np.abs(x), np.ones(240) / 240, 'same')
        on = np.nonzero(e > 0.02 * e.max())[0]
        x = x[max(0, on[0] - 100):on[-1] + 400]
        x = x / (np.abs(x).max() + 1e-9) * 0.9
        f = min(200, len(x) // 4)
        x[-f:] *= np.linspace(1, 0, f)
        sf.write(path, x, sr)
print(OUT, len(os.listdir(OUT)), 'bunyi')
