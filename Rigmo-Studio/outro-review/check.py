"""Check picture identity, timing, voice and peaks, and make the review sheets."""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.signal import resample_poly

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from outro import ffmpeg, MOVIE, VOICE, SAMPLES, FPS, VOICE_FRAME, RATE, STEMS

outro = MOVIE.with_name('Rigmo-Studio-Outro.mp4')


def probe(path):
    return json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', path
    ]))['streams']


def packet_hash(path):
    return hashlib.sha256(ffmpeg('-i', path, '-map', '0:v:0', '-c:v', 'copy',
                                 '-bsf:v', 'h264_mp4toannexb', '-f', 'h264', '-')).hexdigest()


def decode(path, channels=2):
    return np.frombuffer(ffmpeg('-i', path, '-map', '0:a:0', '-ac', str(channels),
                                '-ar', str(RATE), '-f', 'f32le', '-'), '<f4').reshape(-1, channels)


def db(v):
    return 20*np.log10(max(v, 1e-12))


def run():
    v, a = probe(outro)
    count = int(v['nb_frames'])
    assert (v['width'], v['height'], v['r_frame_rate'], count) == (1920, 1080, '60/1', 312)
    assert (a['channels'], int(a['sample_rate'])) == (2, RATE)
    assert all(float(s['start_time']) == 0 and float(s['duration']) == 5.2 for s in (v, a))
    source = packet_hash(MOVIE)
    assert packet_hash(outro) == source
    print('1920 x 1080, 312 frames at 60 fps, 5.200 s, original H.264 SHA256', source)
    # Verify the optical spacing before and after the final size change.
    text = ffmpeg('-i', outro, '-vf', 'crop=820:116:550:796',
                  '-pix_fmt', 'gray', '-f', 'rawvideo', '-')
    titles = np.frombuffer(text, np.uint8).reshape(count, 116, 820)
    for n in (237, 255, 270, 296, 311):
        ink = titles[n].max(axis=0) > 128
        edges = np.diff(np.r_[0, ink, 0])
        left, right = np.where(edges == 1)[0], np.where(edges == -1)[0]
        assert len(left) == len(right) == 11, n
        st, tu = (left[1:] - right[:-1])[5:7]
        assert 6 <= st <= 11 and 11 <= tu <= 15, (n, st, tu)
        assert abs((left[0] + right[-1])/2 - 410) < 2, n
        print(f'F{n}: S-T {st}px, T-U {tu}px')
    raw = decode(VOICE, 1)
    dry, sfx = decode(STEMS/'VO.wav'), decode(STEMS/'SFX.wav')
    wav = decode(outro.with_suffix('.wav'))
    aac = decode(outro)
    pos = VOICE_FRAME * RATE // FPS
    expected = np.zeros_like(dry)
    expected[pos:pos+len(raw)] = raw
    assert len(dry) == len(sfx) == len(wav) == SAMPLES
    assert np.max(abs(dry-expected)) <= 2**-22
    assert np.max(abs(wav-sfx-expected)) <= 2**-21
    # AAC decoders can include padding in their final packet.
    assert SAMPLES <= len(aac) < SAMPLES+1024 and np.max(abs(aac[SAMPLES-128:])) < .0005
    print('Voice sample range', pos, pos+len(raw)-1, 'unity gain, centered')
    print('WAV length', len(wav), 'AAC decoded', len(aac), 'container samples', SAMPLES)
    print('Original voice + SFX vs. 24-bit WAV max error', np.max(abs(wav-sfx-expected)))
    for name, signal in [('WAV', wav), ('AAC', aac[:SAMPLES])]:
        level = db(np.max(abs(resample_poly(signal, 4, 1, axis=0))))
        assert level < -1.0
        corr = np.corrcoef(signal.T)[0, 1]
        mono = signal.mean(axis=1)
        print(name, 'true peak %.2f dBTP, L/R correlation %.3f' % (level, corr))
        assert corr > .35 and np.corrcoef(mono, wav.mean(axis=1))[0, 1] > .995
    # One camera, no cuts. Numbered copies are separate from the clean movie.
    pixels = ffmpeg('-i', outro, '-map', '0:v:0', '-vf', 'scale=320:180:flags=lanczos',
                    '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-')
    frames = np.frombuffer(pixels, np.uint8).reshape(count, 180, 320, 3)
    font = ImageFont.truetype('C:/Windows/Fonts/consolab.ttf', 19)
    covered = []
    for start in range(0, count, 54):
        end = min(count, start+54)
        sheet = Image.new('RGB', (9*320, ((end-start+8)//9)*204), '#1b2432')
        pen = ImageDraw.Draw(sheet)
        for n in range(start, end):
            x, y = ((n-start) % 9)*320, ((n-start)//9)*204
            sheet.paste(Image.fromarray(frames[n]), (x, y))
            pen.text((x+6, y+181), f'S01  F{n:03d}  {n/FPS:.3f} s', fill='#ffe294', font=font)
            covered.append(n)
        sheet.save(HERE/f'S01-{start:03d}-{end-1:03d}.jpg', quality=95)
        sheet.resize((1440, sheet.height//2), Image.Resampling.LANCZOS).save(HERE/f'grid{start}.jpg', quality=94)
        print('S01', start, end-1)
    assert covered == list(range(count))
    print('PASS')


if __name__ == '__main__':
    run()
