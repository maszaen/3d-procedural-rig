"""Stereo music, field ambience and audio-driven sync, Gold Mine • W.Pit 07."""
from pathlib import Path
import json
from scipy.io.wavfile import read
import numpy as np
from scipy.io.wavfile import write
from scipy.signal import butter, sosfilt
import subprocess
R=48000
N=45*R
pi=np.pi
mix=np.zeros((N,2))
def clock(d): return np.arange(round(d*R))/R
def env(t,a,b): return np.minimum(1,t/a)*np.minimum(1,(t[-1]-t)/b)
def add(t,x,gain,pan=0,bus=mix):
    k=round(t*R)
    n=min(len(x),N-k)
    if n>0:
        bus[k:k+n]+=gain*x[:n,None]*np.sqrt([1-pan,1+pan])
def noise(rng,t,lo,hi):
    x=sosfilt(butter(3,[lo,hi],fs=R,btype='bandpass',output='sos'),rng.normal(size=len(t)))
    return x/x.std()
def hiss(seed,at,d,lo,hi,gain,fade=(.4,.6),pan=0,flutter=0):
    rng=np.random.default_rng(seed)
    t=clock(d)
    for p in [-.44,.44]:
        sw=1+np.sin(t*3.29+p)*.12+np.cos(t*1.62-p)*.09+np.sin(t*flutter)*.16
        add(at,env(t,*fade)*noise(rng,t,lo,hi)*sw,gain*.46,pan+p)
def chime(n,start,level,p,decay,attack=.011):
    hz=440*2**((n-69)/12)
    t=clock(min(6,decay*5))
    phase=2*pi*hz*t
    x=np.sin(phase)+.26*np.sin(2.003*phase)*np.exp(-3*t)+.095*np.sin(3.988*phase)*np.exp(-10*t)
    x=x*env(t,attack,.28)*np.exp(-t/decay)
    add(start,x,level,p)
    for offset,vol in [(.19,.12),(.375,.15),(.751,.08)]:add(start+offset,x,level*vol,-p)
# 80 bpm in 4/4, changing chord voicings over a soft electric piano motif
chords=[[38,54,57,61,64],[33,52,56,59,64],[35,50,54,57,61],[31,50,54,57,59],
        [38,52,54,57,61],[33,52,57,59,64],[35,54,57,61,62],[31,50,55,59,62],
        [40,55,59,62,66],[33,52,57,59,61],[31,50,54,57,59],[35,50,54,57,61],
        [40,55,59,62,66],[33,52,57,59,64],[38,54,57,62,64]]
for j,ch in enumerate(chords):
    st=3*j
    chime(ch[0],st,.069,-.03,1.78,.055)
    for i,k in enumerate(ch[1:]):
        chime(k,st+.019*i,.033,(-1)**i*.48,1.66,.14)
    for i,v in enumerate(([1,3,2,4,3] if j%2==0 else [2,3,4,3,1])):
        if j==14 and i>2: break
        chime(ch[v]+(12 if i in [1,3] else 0),st+[0,.75,1.125,1.875,2.25][i],.026 if j<12 else .038,.41*np.sin(i+j),.39 if j<14 else .97)
    if 1<j<14:
        for beat in [0,1.5]:
            t=clock(.37)
            add(st+beat,np.sin(2*pi*(55*t-1.39*np.exp(-31*t)))*np.exp(-12*t)*env(t,.006,.08),.067)
        for beat in [.375,1.125,1.875,2.625]:
            hiss(j*500+round(beat*R),st+beat,.103,5100,9900,.0035,(.009,.091))

work=Path('.audio');work.mkdir(exist_ok=True)
def wav(name,arr):
    write(str(work/name),R,np.int16(np.clip(arr,-.9999,.9999)*32767))
def rms(x):return np.sqrt((x**2).mean()+1e-12)
score=mix.copy()
score*=.018/rms(score)
score*=env(clock(45),.18,1.45)[:,None]
wav('score.wav',score)
mix[:]=0
meta=json.load(open('time.json'))
cuts=np.array(meta['cuts'])/meta['fps']
def layer(seed,i,j,lo,hi,gain,pan=0,flutter=0,attack=.34,fall=.48):
    a=max(0,cuts[i]-.23);d=min(45,cuts[j]+.29)-a
    hiss(seed,a,d,lo,hi,gain,(attack,fall),pan,flutter)
# Natural location bed from the project's grass ambience
wind=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-stream_loop','-1','-i','../../../public/audio/sfx/wind_tall_grass.mp3','-t','46','-ac','1','-ar',str(R),'-f','f32le','-']),dtype='<f4')
for p,k in [(-.78,0),(.78,12032)]:add(0,wind[k:k+N],.0029/max(.0001,wind.std()),p)

def drops(start,d,n,g,seed,low):
    rng=np.random.default_rng(seed)
    for j in range(n):
        t=clock(.071)
        f=rng.uniform(low,low*3)
        x=np.sin(2*pi*t*(f+f*7*t))*np.exp(-83*t)*env(t,.0019,.013)
        add(start+d*rng.random(),x,g*rng.uniform(.14,1),rng.uniform(-.79,.79))

# Crossing the pit floor and approaching the pontoon
layer(300,0,2,55,270,.007)
layer(301,0,2,410,3200,.006,.28,1.71)
layer(302,1,2,165,940,.013,-.16,112)
t=clock(cuts[2]-cuts[1]+1.22)
ph=2*pi*(28.5*t-.32*np.sin(2.5*t)+.054*np.sin(17*t))
motor=sum(np.sin(ph*n+.8*n)*np.exp(-n*.17) for n in [2,3,4,6,8,9,12,17,22])
add(cuts[1]-.68,motor*env(t,.93,1.26),.015,-.14)
drops(cuts[1],cuts[2]-cuts[1],135,.015,278,465)
# Pipe resonance moves across the stereo field with the illuminated current.
d=cuts[3]-cuts[2];t=clock(d)
pulse=noise(np.random.default_rng(337),t,132,825)*env(t,.67,.59)
add(cuts[2],pulse*(1-t/d),.010,-.72);add(cuts[2],pulse*(t/d),.010,.72)
layer(310,3,5,75,520,.009)
layer(311,4,7,470,4920,.009,.38)
d=cuts[6]-cuts[5]+.87;t=clock(d)
add(cuts[5]-.42,(np.sin(t*2*pi*179)+.46*np.sin(t*2*pi*363))*env(t,1.2,.8),.007,-.27)
layer(312,5,6,540,2340,.009,-.27,31,1.42)
layer(313,6,7,164,1980,.025,-.06,14)
layer(314,6,7,2050,6920,.009,.21)
drops(cuts[6],cuts[7]-cuts[6],356,.021,401,627)
# Submerged insert, reduced high end with a few resonant bubbles
layer(321,7,8,70,343,.017)
drops(cuts[7],cuts[8]-cuts[7],108,.018,515,158)
layer(322,8,10,195,1760,.014,-.16,4.1,.58,1.65)
drops(cuts[8],cuts[9]-cuts[8],231,.016,675,480)
layer(332,9,10,81,249,.006)
layer(333,10,14,117,747,.011,.14)
layer(334,10,12,432,2752,.017,.24,6.2,.6,.28)
layer(335,11,12,650,5780,.021,-.15,10.2)
layer(336,12,14,420,5120,.012,.11,4.34)
drops(cuts[10],cuts[13]-cuts[10],627,.025,714,799)
mix*=env(clock(45),.086,1.14)[:,None]
wav('location.wav',mix)
sr,raw=read(work/'voice.wav')
assert sr==R and raw.ndim==1
voice=np.zeros(N)
voice[:len(raw)]=raw.astype(float)/32768.
voice=sosfilt(butter(2,64,fs=R,btype='highpass',output='sos'),voice)
voice*=.153/rms(voice)
voice=.71*np.tanh(voice/.71)
# Gentle speech-linked attenuation of the score. Fill the centre with dry voice.
power=np.sqrt(np.mean(voice.reshape(-1,480)**2,axis=1))
from scipy.ndimage import maximum_filter1d,gaussian_filter1d
duck=gaussian_filter1d(np.clip(maximum_filter1d(power,32)/.109,0,1),9)
atten=(1-.26*duck.repeat(480))[:,None]
out=voice[:,None]+atten*(score+mix)
out=.94*np.tanh(out/.94)
out*=env(clock(45),.014,.105)[:,None]
wav('mix.wav',out)
print('seconds',len(out)/R,'peak dB',20*np.log10(np.max(abs(out))),'rms',20*np.log10(rms(out)),'LR',np.corrcoef(out.T)[0,1])
