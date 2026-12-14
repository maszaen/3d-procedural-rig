"""Rigmo Studio, glass and air. Original stereo ident, 48 kHz."""
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile

rate=48000
time=np.arange(int(5.2*rate))/rate
rng=np.random.default_rng(715)
tau=2*np.pi
mix=np.zeros((len(time),2))
def smooth(a,b):
    f=np.clip((time-a)/(b-a),0,1)
    return f*f*(3-2*f)
def add(signal,pan=0):
    a=(1+pan)*np.pi/4
    mix[:,0]+=signal*np.cos(a)
    mix[:,1]+=signal*np.sin(a)
def air(hz,center,width,level,pan):
    noise=rng.standard_normal(len(time))
    x=sosfilt(butter(2,hz,fs=rate,btype='bandpass',output='sos'),noise)
    add(x*level/np.std(x)*np.exp(-((time-center)/width)**2),pan)
travel=1.3*smooth(.1,2.1)-.65
air([130,630],1.31,.54,.026,travel)
air([500,3600],1.57,.40,.011,travel)
air([2800,8400],1.81,.32,.004,-travel)
air([1100,5000],3.54,.27,.005,travel[::-1])
for j,(f,strength) in enumerate([(73.416,.135),(110,.057),(146.832,.08),(220,.055),(277.183,.038),(329.628,.026)]):
    for sign in [-1,1]:
        ph=tau*f*time*(1+.0016*sign)+rng.uniform(-1,1)
        env=smooth(.18+j*.104,1.86+j*.089)*(1-smooth(2.25+j*.1,4.91))
        add(strength*.63*env*(np.sin(ph)+.13*np.sin(ph*2.002)),sign*.32)
def chime(start,f,level,pan,decay):
    t=np.maximum(0,time-start)
    y=t*0
    for h,v in [(1,1),(2.008,.225),(2.697,.121),(4.132,.085),(5.79,.046),(7.01,.024)]:
        strike=np.exp(-t*h**.67/decay)*smooth(start,start+.019/h**.45)
        y+=v*strike*np.sin(tau*f*h*t+.38)
    add(y*level,pan)
chime(.79,440,.059,-.54,.49)
chime(1.27,554.365,.072,-.26,.55)
chime(1.68,659.255,.081,.28,.65)
chime(2.13,293.665,.145,0,.94)
chime(2.16,880,.072,.42,.77)
chime(3.51,440,.074,-.2,.50)
chime(3.87,587.33,.095,.19,.48)
dry=mix.copy()
for i in range(2):
    d=time[:int(rate*1.65)]
    impulse=rng.normal(size=d.size)*np.exp(-d/.35)*(d>.039)
    impulse=sosfilt(butter(2,5400,fs=rate,output='sos'),impulse)
    impulse/=np.linalg.norm(impulse)
    mix[:,i]+=.27*fftconvolve(.7*dry[:,i]+.3*dry[:,1-i],impulse)[:len(time)]
mix*=((1-smooth(4.43,5.17))*smooth(.01,.29))[:,None]
mix=.61*mix/np.max(np.abs(mix))
wavfile.write(str(Path(__file__).with_name('Rigmo-Studio.wav')),rate,np.round(mix*32767).astype(np.int16))
