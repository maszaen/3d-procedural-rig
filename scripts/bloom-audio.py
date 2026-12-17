"""Run in repo root. Python + scipy + ffmpeg. Hooves sampled from the same playback as the preview."""
import json,sys,subprocess as sp
import numpy as np
from scipy.signal import butter,sosfilt
R=32000
N=36*R
D=json.load(open(sys.argv[1]))
mix=np.zeros((N,2))
clock=np.arange(N)/R
rng=np.random.default_rng(1887)
def time(n):return np.arange(round(n*R))/R
def amp(t,d,a=.008,b=.032):return np.clip(np.minimum(t/a,(d-t)/b),0,1)
def noise(t,lo,hi):
 x=sosfilt(butter(2,[lo,hi],fs=R,btype='band',output='sos'),rng.normal(size=len(t)))
 return x/(x.std()+1e-6)
def put(at,x,pan=0):
 a=round(R*at);n=min(N-a,len(x));mix[a:a+n]+=x[:n,None]*np.sqrt([1-pan,1+pan])
def load(p):return np.frombuffer(sp.check_output(['ffmpeg','-loglevel','error','-i',p,'-ar',str(R),'-ac','1','-f','f32le','pipe:1']),np.float32)
def sfx(p):return load('public/audio/sfx/'+p+'.mp3')
def knock(at,f,g,p=0):
 t=time(.195);put(at,g*(np.sin(6.283*t*f*(1.1-.46*t))*.85*np.exp(-28*t)+noise(t,310,2300)*.32*np.exp(-51*t))*amp(t,.195,.001),p)
def rustle(a,d,g,p):
 t=time(d);put(a,g*noise(t,440,4800)*np.sin(t*np.pi/d)**1.44,p)
def bell(a,f,g,p):
 t=time(.74);put(a,g*sum(np.sin(6.283*t*f*k)*np.exp(-t*8*k)/k for k in [1,1.61,2.22])*amp(t,.74,.001),p)
# Air and low rolling sound, doppler whistle with two hillside reflections.
wind=sfx('wind_tall_grass')
for j in [0,1]:
 w=wind[R*(j*7):R*(j*7)+N]
 mix[:,j]+=w/w.std()*.014*amp(clock,30.4,.2,.93)
 mix[:,j]+=(.043*noise(clock,38,112)+.009*noise(clock,230,1660))*amp(clock,30.68,.35,.83)*np.interp(clock,[0,3,9,18,19,21,25],[.3,.72,.9,.77,.33,.46,1])
t=time(1.83)
whistle=sum(np.sin(6.283*f*(t-.011*np.sin(t*4)))/np.sqrt(f/200) for f in [230,277,348,462,554,694,927])
for delta,gain,p in [(0,.044,.11),(.41,.016,-.38),(.89,.007,.67)]:
 put(.28+delta,whistle*gain*amp(t,1.83,.21,.67),p)
for j,a in enumerate(np.arange(.13,30,.585)):
 g=np.interp(a,[0,2,4,16,18.9,20.6,23,30],[.052,.094,.08,.09,.03,.033,.085,.135])
 for u in [0,.135]:
  knock(a+u,68+17*u,g,-.35)
  bell(a+u,429+rng.uniform(-14,17),g*.156,-.4)
 rustle(a,.28,.007,-.45)
# Individual hoof contacts, including the change from timber to earth.
for j in range(4):
 last=100
 for i,f in enumerate(D):
  y=f['hoof'][j]-f['ground']
  if last>.119 and y<=.119 and i>67 and i<587:
   g=np.interp(i,[67,82,254,359,433,462,507,557,587],[0,.176,.134,.098,.094,.028,.04,.115,.15])
   wood=i<116 or 266<=i<=354
   knock(i/24,[128,145,113,132][j] if wood else [93,108,84,97][j],g,.23)
   knock(i/24+.011,279 if wood else 166,g*(.52 if wood else .25),.24)
  last=y
gallop=sfx('horse_gallop_dirt');t=time(4.92)
put(24.35,gallop[:len(t)]/gallop.std()*.057*amp(t,4.92,.35,2.46),.32)
snort=sfx('horse_snort');put(8.39,snort*.16,.17)
for f in (219,225,241,247,262,278,294,302,325,338,352,365,462,475,482,491,497,504,522,526):
 g={241:.27,247:.159,225:.127,522:.24,504:.15}.get(f,.093)
 knock((f+72)/24,86 if g>.16 else 129,g)
 rustle((f+72)/24-.036,.124,g*.128,-.11)
for f in (220,234,377,418,443,499,514,525):rustle((f+72)/24,.289,.021,.25)
for a in [225,504]:
 t=time(.69);put((a+72)/24,.023*noise(t,95,730)*np.sin(t*np.pi/.69)**2,.24)
for f,h in [(423,1241),(425,1772),(427,2153),(447,1054),(449,1516),(451,718)]:bell((f+72)/24,h,.046,-.14)
knock(522/24,76,.085)
# Sparse steel-string motif, reprises over the two opening-card reveals.
def strings(a,f,d,g,p):
 t=time(d)
 tone=sum(np.sin(2*np.pi*(f*h*(1+.00012*h*h)*t+.013*np.sin(23*t)))*np.exp(-(1.4+.57*h)*t)/h**1.15 for h in range(1,11))
 x=(tone+.3*noise(t,820,3650)*np.exp(-52*t))*amp(t,d,.003,.27)*g
 for i in range(5):put(a+i*.197,x*.32**i,p*(-1)**i)
for a in [.07,8.63,13.06,19.65,26.99]:
 for i,f in enumerate([73.42,110,146.83,220,293.66,349.23]):
  strings(a+(3 if a>=8 else 0)+i*.034,f,2.58,.075 if a<25 else .129,-.31+.105*i)
for a,f in [(2.4,220),(3.33,196),(4.2,146.83),(5.6,110),(7.2,98),(10.12,220),(11.49,196),(12.03,146.83),(20.13,220),(21.74,293.66),(22.61,349.23),(24.13,293.66),(24.8,220),(25.57,196),(28.64,293.66),(29.37,349.23),(30.06,329.63),(30.73,220),(31.02,146.83),(31.03,73.42)]:
 strings(a+(3 if a>=8 else 0),f,2.1,.093 if a<27 else .121,.09)
# Zero-based 24 fps. Kokoro am_eric 0.92 en-us. No second dialogue track.
q=load('public/bloom/caleb.wav');q=q/q.std()*.15*amp(np.arange(len(q))/R,len(q)/R,.014,.03)
put(461/24,q)
for j in range(6):put(461/24+.031+j*.028,q*(.093-.011*j),.47*(-1)**j)
mix=.953*np.tanh(1.76*mix)*amp(clock,36,.025,.65)[:,None]
sp.run(['ffmpeg','-loglevel','error','-f','f32le','-ar',str(R),'-ac','2','-i','pipe:0','-b:a','192k','-y','public/bloom/scene.mp3'],input=mix.astype('f').tobytes(),check=True)
