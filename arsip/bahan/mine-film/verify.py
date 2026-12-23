"""Check source frame identities, output video cadence, audio and sheet coverage."""
import json, hashlib, subprocess, re
from pathlib import Path
import numpy as np
from scipy.io.wavfile import read
from zipfile import ZipFile, ZIP_DEFLATED
def sha(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()
def cmd(*args):
    return subprocess.check_output(args)
dst=Path('Gold-Mine-Air-Limbah.mp4')
info=json.loads(cmd('ffprobe','-v','error','-show_streams','-of','json',str(dst)))
video,sound=info['streams']
assert video['nb_frames']=='1080' and video['r_frame_rate']=='24/1'
assert (video['width'],video['height'])==(1920,1080)
assert float(video['duration'])==float(sound['duration'])==45.
assert sound['sample_rate']=='48000' and sound['channels']==2
bounds=[0,144,288,432,600,720,912,1080]
seen=[]
folder=Path('review')
for i,(start,stop) in enumerate(zip(bounds,bounds[1:]),1):
    manifest=json.loads((folder/f'S{i:02}.json').read_text())
    assert list(map(int,manifest))==list(range(start,stop))
    for n,h in manifest.items():
        assert sha(Path(f'frames/{n}.jpg'))==h
        seen.append(h)
    spans=[]
    for file in sorted(folder.glob(f'S{i:02}_*.jpg')):
        a,b=map(int,re.findall(r'\d+',file.stem)[1:])
        spans.extend(range(a,b+1))
    assert spans==list(range(start,stop))
assert len(set(seen))==1080
pts=json.loads(cmd('ffprobe','-v','error','-select_streams','v','-show_entries','frame=pts_time','-of','json',str(dst)))['frames']
assert len(pts)==1080 and all(abs(float(p['pts_time'])-i/24)<1e-6 for i,p in enumerate(pts))
audio=np.frombuffer(cmd('ffmpeg','-v','error','-i',str(dst),'-map','0:a','-f','f32le','-'),'<f4').reshape(-1,2)
R,mix=read('mix.wav')
assert len(mix)==R*45<=len(audio)<R*45+1024
audio=audio[:len(mix)]
corr=np.corrcoef(audio.mean(axis=1),mix.mean(axis=1))[0,1]
assert corr>.98 and np.max(abs(audio))<1
print('MP4 verified',len(pts),'frames',len(audio),'samples/ch',corr,'mono similarity',flush=True)
(folder/'master.json').write_text(json.dumps(dict(sha256=sha(dst),source=sha(Path("film.js")),html=sha(Path("Gold Mine.html")),samples=len(audio),correlation=corr,peak_db=20*float(np.log10(np.max(abs(audio)))),cuts=bounds),indent=2))
with ZipFile('Pemeriksaan-Gold-Mine.zip','w',ZIP_DEFLATED) as z:
    for pattern in ('S*.jpg','*.json','*.md'):
        for f in folder.glob(pattern):
            z.write(f)

