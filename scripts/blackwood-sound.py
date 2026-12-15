"""Build the 60 s review mix. Requires NumPy, SciPy and FFmpeg. No voice samples."""
from pathlib import Path
import subprocess
import numpy as np
from scipy import signal

rate = 32000
rng = np.random.default_rng(1897)
out = np.zeros((60 * rate, 2))
tau = 2 * np.pi


def clock(sec):
    return np.arange(round(rate * sec)) / rate


def fade(t, attack, release):
    return np.minimum(t / attack, 1) * np.minimum((t[-1] - t) / release, 1)


def noise(t, low, high):
    sos = signal.butter(3, [low, high], 'bandpass', fs=rate, output='sos')
    a = signal.sosfilt(sos, rng.normal(size=len(t)))
    return a / a.std()


def add(at, x, pan=0):
    i = round(at * rate)
    n = min(len(x), len(out)-i)
    out[i:i+n] += x[:n, None] * np.sqrt([1-pan, 1+pan])


def hit(at, hz, amp, pan=0, length=.17):
    t = clock(length)
    a = np.sin(tau*hz*t*(1-.16*t/length)) + noise(t, hz, hz*4)*.61
    add(at, amp*a*np.exp(-t*7/length)*fade(t, .002, .01), pan)


def rustle(at, sec, gain, pan=0, freq=850):
    t = clock(sec)
    add(at, gain*noise(t, freq*.53, freq*2.7)*fade(t, .33*sec, .61*sec), pan)


# Open air and a distant steam chime with beating partials and a reflection.
for side in [-.69, .69]:
    for at, length, level, lo, hi in [(0,10.9,.022,43,271),(9.6,30,.011,52,122),
                                      (41.83,18.15,.052,69,480),(42.65,17.3,.019,780,3820)]:
        t = clock(length)
        add(at, noise(t,lo,hi)*level*fade(t,1.35,.93)*(.72+.22*np.sin(t*1.2+side)),side)
for at, length in [(1.08, 3.52), (5.24, 1.38)]:
    t = clock(length)
    pressure = fade(t,.52,.59)**.56
    y = 0
    for hz,vol in [(232,1),(278,.82),(349,.89),(464,.31),(556,.24),(698,.21)]:
        phase = np.cumsum((.955+.045*pressure+.002*np.sin(27*t)+.0018*noise(t,2,9))*hz*tau/rate)
        y += vol*np.sin(phase+hz)*(.97+.13*np.sin(13*t+hz))
    y = .037*pressure*(y+.28*noise(t,300,1800))
    add(at,y,-.28)
    add(at+.47,y*.38,.65)
    add(at+1.17,y*.14,-.54)
for i,at in enumerate(np.arange(2.1,9.8,.477)):
    vol = .048*np.sin(i*.173+.2)
    for dt in [0,.102]:
        hit(at+dt,84,vol,(at-5)/8,.27)
        hit(at+dt,528,vol*.23,(at-5)/8,.085)

# Key against the escutcheon, latch, hinge, leg buckling, cloth and leather.
for at in [10.33,10.61,10.8,11.21,11.45,11.63,11.86,12.74,13.28,13.37]:
    hit(at,1610,.049,-.12,.087)
    hit(at,753,.071,-.12,.18)
rustle(11.7,.91,.019,.33)
hit(13.31,170,.24,-.2,.31)
t=clock(.92)
add(13.55,.049*fade(t,.19,.43)*np.sin(2*np.pi*217*t+31*np.sin(t*7.3)+.83*np.sin(t*75)),-.41)
for at in [14.29,15.03,16.42,16.62,17.1,24.93,26.92,27.73,30.28,31.69,33.2,34.1,41.19,42.01]:
    rustle(at,.48,.031,.16)
for at in [14.36,15.26,16.36,16.57,27.65,41.65,42.11,42.52]:
    hit(at,107,.126,.09,.32)

# One animal somewhere beyond the lamp. End the last inhalation abruptly.
for at, length, gain in [(22.98,2.37,.074),(27.57,2.93,.051),(31.86,2.36,.047),(36.55,2.94,.062)]:
    t=clock(length)
    throat=noise(t,108,381)*.53+noise(t,531,996)*.32+noise(t,1290,3075)*.14
    breath=(throat*(.69+.2*np.sin(tau*19*t)+.08*noise(t,3,21))+.48*np.sin(tau*57*t+8*np.sin(t*2)))
    add(at,breath*gain*fade(t,.58,.048 if at>36 else .91),-.44)
for at in [10.1,17.48,21.1,28.84,35.56,45.71,48.01,52.24,55.31]:
    t=clock(.21)
    add(at,.036*np.sin(tau*t*(938+2051*t))*np.exp(-34*t),rng.uniform(-.68,.68))

# River, running feet, skid, swinging bail and falling chips.
for at in [*np.arange(43,49,.5),49.03,49.72,52.83,*np.arange(53.5,59.7,.5)]:
    hit(at,113,.107 if at<46 else .17,.21,.29)
    rustle(at,.195,.054,.14,1480)
    hit(at+.116,1823,.031,.31,.13)
rustle(49.09,.88,.097,.4,1090)
for j in range(11):
    hit(49.72+j**1.21*.109,812+260*np.cos(j),.071*np.exp(-j*.13),.42,.15)
for at in [50.14,50.91,51.69,52.39]:
    hit(at,1607,.067,.37,.37)
    hit(at+.05,2918,.044,.36,.29)
t=clock(5.86)
add(49.1,.065*fade(t,.46,2.75)*np.sin(tau*t*(49-1.52*t)))

# Early reflections, then a diffuse tail. Leave the beat before "Go" quiet.
for channel in range(2):
    t=clock(1.58)
    ir=noise(t,100,3750)*np.exp(-5.14*t)*.006
    for delay in [.034,.092,.157]:
        ir[int((delay+.009*channel)*rate)]+=.139
    out[:,channel]+=signal.fftconvolve(out[:,channel],ir)[:len(out)]
out *= fade(clock(60),.48,.79)[:,None]
pcm=(np.tanh(out*2.18)*30000).astype('<i2')
path=Path(__file__).resolve().parents[1]/'public/audio/blackwood/opening.mp3'
path.parent.mkdir(parents=True,exist_ok=True)
subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(rate),'-ac','2','-i','-','-b:a','160k',str(path)],
               input=pcm.tobytes(),check=True)
