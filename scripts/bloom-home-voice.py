"""Generate Kokoro scratch takes. Usage: python scripts/bloom-home-voice.py MODEL VOICES"""
import sys,json,wave
from pathlib import Path
import numpy as np
from kokoro_onnx import Kokoro
voices={'billy':('am_fenrir',1.06),'caleb':('am_eric',.96),'ruth':('af_sarah',.88)}
lines=[
 (6,'billy','You get the medicine?'),
 (39,'caleb','He gave the gold back.'),
 (83,'billy','Why?'),
 (102,'caleb','He knew my name.'),
 (269,'billy','Mama?'),
 (304,'ruth','Have you boys eaten?'),
 (364,'caleb',"Ma, your hands."),
 (441,'billy','Mama!'),
 (486,'ruth',"Just a chill."),
 (527,'caleb','Billy, go get Rose.'),
 (574,'billy','The healer?'),
 (601,'caleb','Now!')]
if __name__=='__main__':
 engine=Kokoro(*sys.argv[1:3])
 only=set(map(int,sys.argv[3:]))
 out=Path('public/bloom/home')
 out.mkdir(exist_ok=True)
 cues=[]
 for f,name,line in lines:
  if only and f not in only:
   with wave.open(str(out/f'{f}.wav')) as audio:
    cues.append(dict(f=f,name=name,text=line,dur=audio.getnframes()/audio.getframerate()))
   continue
  v,r=voices[name]
  r={6:1.09,269:.98,441:1.14}.get(f,r)
  a,h=engine.create(line,voice=v,speed=r,lang='en-us')
  indices=np.flatnonzero(abs(a)>.012)
  a=a[max(0,indices[0]-800):indices[-1]+1400]
  a*=.91/max(abs(a))
  with wave.open(str(out/f'{f}.wav'),'w') as w:
   w.setparams((1,2,h,len(a),'NONE',''));w.writeframes((a*32767).astype('<i2').tobytes())
  print(f,name,line,round(len(a)/h*24,2),f+round(len(a)/h*24),flush=True)
  cues.append(dict(f=f,name=name,text=line,dur=len(a)/h))
 Path('src/studio/lastBloom/home/lines.json').write_text(json.dumps(cues,indent=2)+'\n')
