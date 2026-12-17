"""Run in repo root. Python + scipy + ffmpeg. Hooves sampled from the same playback as the preview."""
import json,sys,subprocess as sp
import numpy as np
from scipy.signal import butter,sosfilt
R=32000
N=27*R
D=json.load(open(sys.argv[1]))
mix=np.zeros((N,2))
clock=np.arange(N)/R
rng=np.random.default_rng(1888)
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
def strings(a,f,d,g,p):
 t=time(d)
 tone=sum(np.sin(2*np.pi*(f*h*(1+.00012*h*h)*t+.013*np.sin(23*t)))*np.exp(-(1.4+.57*h)*t)/h**1.15 for h in range(1,11))
 x=(tone+.3*noise(t,820,3650)*np.exp(-52*t))*amp(t,d,.003,.27)*g
 for i in range(5):put(a+i*.197,x*.32**i,p*(-1)**i)
assert len(D)==648
wind=sfx('wind_tall_grass')
for j in (0,1):
 w=wind[R*j*6:R*j*6+N]
 mix[:,j]+=w/w.std()*np.interp(clock,[0,5.2,6.2,8,10.1,10.3,24,27],[.015,.013,.021,.011,.012,.003,.003,.006])
 mix[:,j]+=noise(clock,70,300)*.003
# Follow each hoof separately; voices stay near the centre.
for h,pan in enumerate([-.31,.34]):
 for j in range(4):
  prev=0
  for i,d in enumerate(D[:192]):
   y=d['horses'][h]['hoof'][j]
   if prev>.018>=y:
    a=i/24
    g=np.interp(i,[0,119,121,137,150,187],[.092,.108,.06,.165,.077,.003])
    p=np.interp(i,[118,121,138,155],[pan,-.38,.1,.66])
    knock(a,[97,114,78,95][j]+8*h,g,p)
    knock(a+.009,207,g*.26,p)
    rustle(a,.113,.07*g,p)
   prev=y
gallop=sfx('horse_gallop_dirt');t=time(7.94)
put(0,gallop[:len(t)]/gallop.std()*.022*amp(t,7.94,.07,2.22),-.21)
put(8.16,sfx('horse_snort')*.127,-.41)
# Dirt, porch and floorboards; Billy turns at the last command.
for h,steps in enumerate([[195,205,215,226,238,247,257,267,276,286,296,305,314,323,332,341,354,366,378],
                          [195,205,215,225,235,249,259,269,279,289,297,307,318,326,334,615,620,627,636,644]]):
 for f in steps:
  a=f/24
  board=f>=(249 if h else 226)
  g=(.143 if f>=615 else .078 if f<300 else .043)*rng.uniform(.87,1.13)
  knock(a,(122 if board else 78)+19*h,g,.29-.59*h)
  rustle(a,.16,g*(.085 if board else .18),.15)
for f in [247,278,329,355,372,400,418,432,439,465,518,608,627]:
 rustle(f/24,.268,.024 if f in (432,608) else .011,.14)
bell(333/24,1454,.021,-.24)
for f in (365,371,383,398):bell(f/24,1444,.009,-.23)
# Enamel on timber at the first impact and after the rebound.
for f,g in [(429.48,.135),(435.2,.054),(438,.018)]:
 a=f/24
 knock(a,192,g,-.23)
 for hz,r in [(845,1),(1398,.55),(2543,.26)]:bell(a,hz,g*r,-.26)
knock(444/24,90,.075)
# Echo the steel string phrase from the title. Leave space for Ruth's reply.
for a,n,g in [(.02,110,.06),(2.95,146.83,.057),(5.84,110,.087),(6.59,196,.11),(6.94,146.83,.105),(7.44,110,.081),(8.11,73.42,.086),(8.18,146.83,.065),(10.08,220,.062),(12.16,146.83,.039),(14.51,110,.044),(16.55,98,.05),(19.54,73.42,.05),(21.73,110,.05),(25.53,146.83,.093),(25.56,73.42,.13),(25.6,220,.075)]:
 strings(a,n,2.4,g,-.23)
for cue in json.load(open('src/studio/lastBloom/home/lines.json')):
 f=cue['f']; a=f/24
 x=load(f'public/bloom/home/{f}.wav')
 assert abs(len(x)/R-cue['dur'])<.001 and a+len(x)/R<=27
 voice=x/x.std()*amp(np.arange(len(x))/R,len(x)/R,.012,.019)*(.117 if cue['name']=='ruth' else .157 if f in (441,601) else .137)
 put(a,voice,-.062 if cue['name']=='billy' else .046)
 for j in range(5):put(a+.027+.023*j,voice*(.072-j*.011),(-1)**j*.57)
mix=.956*np.tanh(1.84*mix)*amp(clock,27,.022,.22)[:,None]
sp.run(['ffmpeg','-loglevel','error','-f','f32le','-ar',str(R),'-ac','2','-i','pipe:0','-b:a','192k','-y','public/bloom/home/scene.mp3'],input=mix.astype('f').tobytes(),check=True)
