"""Fit each take from a quiet boundary, preserving consonants and natural speed."""
import json
import numpy as np
from pathlib import Path
from scipy.io.wavfile import read,write
w=Path('.audio')
R,data=read(w/'input.wav')
assert R==48000
def save(path,x):
    write(str(w/path),R,x.astype('<i2'))
def activity(x):
    a=np.pad(x.astype(float)/32768,(0,-len(x)%480)).reshape(-1,480)
    v=np.sqrt((a*a).mean(axis=1))
    changes=np.diff(np.r_[0,(v>max(.0019,v.max()*.005)).astype(int),0])
    return np.where(changes>0)[0],np.where(changes<0)[0]
def analyse(src):
    x,y=activity(src)
    gaps=[(j/100,i/100) for i,j in zip(x[1:],y) if i-j>17]
    print('activity',x[0]/100,y[-1]/100, 'long pauses',gaps)
    return gaps
if __name__=='__main__':
    print(len(data)/R)
    gaps=analyse(data)
    opts=json.loads(Path('roxy.json').read_text(encoding="utf8"))
    assert (w/'source.txt').read_text(encoding='utf8').strip()==opts['clip']
    boundaries=[0]+opts['split']+[len(data)/R]
    fps=json.loads(Path('time.json').read_text())['fps']
    assert len(opts['frames'])==len(boundaries)-1
    speech=np.zeros(R*45,dtype=np.int16)
    takes=[]
    end=0
    for i,(lo,hi) in enumerate(zip(boundaries,boundaries[1:])):
        # An edit inside a take must not move the end or any neighbouring line.
        take_id=f'VO{i+1:02}'
        onset=opts.get('sourceStartsSeconds',{}).get(take_id,lo)
        assert lo <= onset < hi, take_id
        raw=data[round(R*onset):round(R*hi)]
        a,b=activity(raw)
        # Preserve the recording at unity speed. Keep a quiet margin on both sides.
        m=max(0,a[0]*480-2400)
        n=min(len(raw),b[-1]*480+3840)
        assert m>0 and n<len(raw)
        frame=opts['frames'][i]
        start=round(R*frame/fps)
        final=raw[m:n].copy()
        assert start>=end and start+len(final)<=len(speech)
        end=start+len(final)
        ramp=np.linspace(0,1,384)
        for part in (final[:384],final[::-1][:384]):part[:]=np.round(part*ramp)
        speech[start:end]=final
        save(f'{take_id}.wav',final)
        takes.append([i+1,frame,len(final),1.0])
    save('voice.wav',speech)
    print(takes)
    (w/'takes.json').write_text(json.dumps(takes))
    pauses=analyse(speech);x,y=activity(speech)
    assert x[0]<100 and y[-1]>4400 and all(j-i<2 for i,j in pauses)
