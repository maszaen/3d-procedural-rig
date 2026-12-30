"""Lolos. Di atas nada sungai, sisakan ruang untuk satu perintah dan gesek simpul."""
import numpy as np
from scipy import signal
from campur import Mix, R, edge, rec, norm

m = Mix(loud={'kapten': 1.0}, ride=0.5)
m.voices()
m.effects()
end = m.frames
flick = m.of('koin dijentik')[0][0]
hit = m.of('cebur')[0][0]
m.bed('suasana', 'river_falls_loop', [[0,.38],[65,.24],[154,.26],[232,.31],
     [flick,.16],[flick+28,.21],[hit,.65],[end,.8]])
m.bed('suasana', 'wind_above_clouds', [[0,.4],[84,.2],[154,.32],[232,.26],
     [flick,.25],[hit-22,.39],[hit,.04]],start=1)
m.bed('efek', 'scared_breathing', [[0,.06],[29,.34],[85,.75],[140,.38],[159,0],
     [227,0],[242,.53],[267,.31],[flick,0]],start=2)
m.put('efek',hit-22,edge(rec('wind_above_clouds',1,2.1,3),.24,.08),.9)
# Hantaman air, lapisan rendah disusul desis yang menyebar dari titik masuk.
rng = np.random.default_rng(1887)
for delay, freq, pan, gain in [(0,190,0,1.4),(.019,1700,-.43,.8),(.034,4900,.52,.61)]:
    t = np.arange(int(R*.45))/R
    x = signal.sosfilt(signal.butter(3,[freq*.35,freq],fs=R,btype='bandpass',output='sos'), rng.normal(size=len(t)))
    m.put('efek',hit+delay*24,edge(norm(x*np.exp(-t*9)),.005,.05),gain,pan)
m.finish(-17)
