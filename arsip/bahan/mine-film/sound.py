"""Gold Mine wastewater film. Original underscore and spatial Foley, no dialogue."""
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
# Natural location bed from the project's grass ambience
wind=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-stream_loop','-1','-i','../public/audio/sfx/wind_tall_grass.mp3','-t','46','-ac','1','-ar',str(R),'-f','f32le','-']),dtype='<f4')
for p,k in [(-.78,0),(.78,12032)]:add(0,wind[k:k+N],.0045/max(.0001,wind.std()),p)
hiss(91,0,7.13,660,9300,.016,(.36,1.45))
hiss(92,0,7.46,74,620,.016,(.38,1.8))
# Diesel pump, harmonics follow a load-dependent fundamental
t=clock(8.63)
ph=2*pi*(28.5*t-.32*np.sin(2.5*t)+.054*np.sin(17*t))
motor=sum(np.sin(ph*n+.8*n)*np.exp(-n*.17) for n in [2,3,4,6,8,9,12,17,22])
add(5.56,motor*env(t,.93,2.53),.036,-.17)
hiss(95,5.8,8.22,130,1400,.023,(.55,2.2),-.22,179)
hiss(96,6.07,6.72,360,2700,.01,(.21,1.42),.43)
hiss(97,11.74,6.59,100,650,.029,(.68,1.51),.1)
hiss(98,16.04,5,475,5100,.012,(1.59,2.2),.38)
# Tilt cradle, dry powder, stirrer, and stop on valve
def clack(frame,f=789):
    t=clock(.23)
    x=(np.sin(f*t*2*pi)+.43*np.sin(2.71*f*t*2*pi))*np.exp(-39*t)*env(t,.0018,.04)
    add(frame/24,x,.054,-.2)
    add(frame/24+.023,x,.023,.1)
clack(440,338)
hiss(99,18.26,1.44,210,1150,.011,(.15,.42),-.41)
hiss(100,19.29,3.14,2450,8650,.015,(.26,.47),-.12,43)
hiss(101,22.06,1.51,210,1150,.01,(.25,.48),-.4)
clack(565,317)
clack(626,1282)
t=clock(7.52)
add(18,(np.sin(t*2*pi*181)+.46*np.sin(t*2*pi*363))*env(t,.76,1.16),.009,.25)
hiss(102,18.22,7.62,530,2890,.008,(.64,.83),.21,33)
hiss(103,24.66,5.92,260,2450,.019,(.48,.65),.48)
hiss(104,26.22,4.42,1800,6250,.013,(.26,.83),-.21)
hiss(105,29.71,8.82,105,430,.011,(.51,1.13))
hiss(106,37.65,7.35,240,5550,.021,(.79,1.52))
def drops(start,d,n,g,seed,low):
    rng=np.random.default_rng(seed)
    for j in range(n):
        t=clock(.071)
        f=rng.uniform(low,low*3)
        x=np.sin(2*pi*t*(f+f*7*t))*np.exp(-83*t)*env(t,.0019,.013)
        add(start+d*rng.random(),x,g*rng.uniform(.14,1),rng.uniform(-.79,.79))
drops(.19,5.9,490,.024,209,1350)
drops(6.2,5.9,132,.017,307,450)
drops(19.65,4.97,238,.015,219,590)
drops(26.3,3.7,290,.033,40,555)
drops(30.3,5.2,45,.014,195,275)
drops(38,6.5,410,.026,982,355)
for st,f in [(40.7,2650),(40.93,2940),(42.85,2470)]:
    t=clock(.19)
    add(st,np.sin(2*pi*f*(t+.063*t*np.sin(22*t)))*np.sin(pi*t/.19)**2,.007,.44)
mix=1.59*np.tanh(1.77*mix)*env(clock(45),.21,1.31)[:,None]
print('samples',len(mix),'peak dB',20*np.log10(np.abs(mix).max()),'mono corr',np.corrcoef(mix.T)[0,1])
write('mix.wav',R,np.round(mix*32767).astype('<i2'))

