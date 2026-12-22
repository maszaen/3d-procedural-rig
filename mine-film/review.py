from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from time import sleep
import hashlib, json, sys
frames = Path("frames")
folder = Path("review")
folder.mkdir(exist_ok=True)
bounds = [0,144,288,432,600,720,912,1080]
font = ImageFont.truetype('C:/Windows/Fonts/consolab.ttf',20)
for i,(start,stop) in enumerate(zip(bounds,bounds[1:]),1):
    if len(sys.argv)>1 and str(i) not in sys.argv[1:]:
        continue
    hashes={}
    for n in range(start,stop,48):
        last=min(stop,n+48)
        grid=Image.new("RGB",(8*320,204*((last-n+7)//8)),"#092232")
        draw=ImageDraw.Draw(grid)
        for j in range(n,last):
            f=frames/f"{j}.jpg"
            while not f.exists() or f.stat().st_size<5000 or f.stat().st_mtime < Path('film.js').stat().st_mtime:
                sleep(.3)
            try:
                im=Image.open(f)
                im.draft("RGB",(320,180))
                im.load()
            except OSError:
                sleep(1)
                im=Image.open(f)
            hashes[j]=hashlib.sha256(f.read_bytes()).hexdigest()
            x,y=(j-n)%8*320,(j-n)//8*204
            grid.paste(im.resize((320,180),Image.Resampling.LANCZOS),(x,y))
            draw.text((x+8,y+180),f"S{i:02}   F{j:04}",font=font,fill="#ffcc46")
        grid.save(folder/f"S{i:02}_{n:04}-{last-1:04}.jpg",quality=93)
        grid.resize((1280,grid.height//2),Image.Resampling.LANCZOS).save(folder/f"check_{n}.jpg",quality=93)
    assert len(set(hashes.values()))==stop-start
    (folder/f"S{i:02}.json").write_text(json.dumps(hashes,indent=1))
    print(i,flush=True)


