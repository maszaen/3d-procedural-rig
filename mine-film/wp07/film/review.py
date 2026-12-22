"""One numbered sheet per contiguous range, one occurrence of each frame."""
import json,hashlib,sys,time
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
meta=json.load(open('time.json'))
bounds=meta['cuts']
review=Path("review")
review.mkdir(exist_ok=True)
font=ImageFont.truetype("C:/Windows/Fonts/consolab.ttf",20)
def ready(f):
    return f.exists() and f.stat().st_size>4096 and f.stat().st_mtime>=Path("film.js").stat().st_mtime
for i,(a,b) in enumerate(zip(bounds,bounds[1:])):
    if sys.argv[1:] and str(i) not in sys.argv[1:]:continue
    seen={}
    prev=None
    for start in range(a,b,56):
        end=min(b,start+56)
        sheet=Image.new("RGB",(320*8,202*((end-start+7)//8)),"#142123")
        draw=ImageDraw.Draw(sheet)
        for j in range(start,end):
            src=Path(f"plates/{j}.jpg")
            while not ready(src):time.sleep(.56)
            seen[j]=hashlib.sha256(src.read_bytes()).hexdigest()
            with Image.open(src) as im:
                assert im.size==(1920,1080)
                im.draft("RGB",(320,180))
                im.load()
                x,y=((j-start)%8)*320,((j-start)//8)*202
                sheet.paste(im.resize((320,180),Image.Resampling.LANCZOS),(x,y))
                draw.text((x+5,y+178),f"S{i+1:02}   F{j:04}",font=font,fill="#ffcc46")
        sheet.save(review/f"S{i+1:02}_{start:04}-{end-1:04}.jpg",quality=94)
        sheet.resize((1280,sheet.height//2),Image.Resampling.LANCZOS).save(review/f"grid{start}.jpg",quality=92)
        print(i+1,start,end-1,flush=True)
    assert list(seen)==list(range(a,b)) and len(set(seen.values()))==b-a
    (review/f"S{i+1:02}.json").write_text(json.dumps(seen,indent=1))
