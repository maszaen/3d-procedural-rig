from pathlib import Path
import time,os,json,subprocess,sys
from faster_whisper import WhisperModel
base=Path('../../../temp234')
work=Path('.audio');work.mkdir(exist_ok=True)
while True:
 options=[p for p in base.iterdir() if p.suffix.lower() in ('.mp3','.wav','.aac','.flac','.ogg','.m4a','.opus','.mp4')]
 if options:
  src=max(options,key=lambda p:p.stat().st_mtime)
  size=src.stat().st_size
  time.sleep(1.5)
  if size>4096 and size==src.stat().st_size:break
 time.sleep(4)
print(src.name,flush=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',str(src),'-ar','48000','-ac','1','.audio/input.wav'],check=True)
model=WhisperModel('small',device='cpu',compute_type='int8',cpu_threads=3,local_files_only=True)
import numpy as np
samples=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i','.audio/input.wav','-ar','16000','-ac','1','-f','f32le','-']),dtype=np.float32).copy()
segments,_=model.transcribe(samples,language='id',word_timestamps=True,beam_size=3,initial_prompt='Pit nol tujuh. Sump. PAC. SPARING. pH. Titik penaatan.')
words=[]
for seg in segments:
 print(round(seg.start,2),seg.text,flush=True)
 words.extend([[round(w.start,3),round(w.end,3),w.word.strip()] for w in seg.words])
(work/'words.json').write_text(json.dumps(words,ensure_ascii=False),encoding='utf8')
(work/'source.txt').write_text(src.name,encoding='utf8')
