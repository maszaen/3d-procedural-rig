import json
from PIL import Image,ImageDraw
from pathlib import Path
cuts=json.load(open('time.json'))['cuts']
for start in range(0,len(cuts)-1,4):
 grid=Image.new('RGB',(3*464,min(4,len(cuts)-1-start)*261))
 for i in range(start,min(start+4,len(cuts)-1)):
  for k,j in enumerate([cuts[i],(cuts[i]+cuts[i+1])//2,cuts[i+1]-1]):
   p=Path(f'plates/check/{j}.jpg')
   if not p.exists():continue
   im=Image.open(p).resize((464,261));ImageDraw.Draw(im).text((2,3),str(i)+' / '+str(j),fill='white',stroke_width=1,stroke_fill='black')
   grid.paste(im,(464*k,(i-start)*261))
 grid.save(f'plates/check/view{start}.jpg',quality=92)
