"""Render the built-in Scene 01 or 02 from the Vite development server (Python Playwright)."""
import argparse,base64,json,subprocess,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser()
parser.add_argument('output',type=Path)
parser.add_argument('--url',default='http://127.0.0.1:5173')
parser.add_argument('--scene',type=int,choices=[1,2],default=1)
parser.add_argument('--width',type=int,default=1008)
parser.add_argument('--aa',action='store_true')
parser.add_argument('--software',action='store_true')
opt=parser.parse_args()
opt.output.mkdir(parents=True,exist_ok=True)
module='bloom-home-view' if opt.scene==2 else 'bloom-view'
audio='public/bloom/home/scene.mp3' if opt.scene==2 else 'public/bloom/scene.mp3'
frames=opt.output/'frames'
frames.mkdir(exist_ok=True)
with sync_playwright() as api:
    args=['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--enable-webgl'] if opt.software else []
    browser=api.chromium.launch(headless=True,executable_path=shutil.which('chromium'),args=args)
    page=browser.new_page()
    page.goto(opt.url.rstrip('/')+'/bloom.html')
    width=opt.width
    s=page.evaluate(f"async a=>await(await import('/scripts/{module}.ts')).init(...a)",[width,round(width/2.39/2)*2,opt.aa,True])
    (opt.output/'bloom.rigmo').write_text(s['text'],encoding='utf8')
    (opt.output/'coords.json').write_text(json.dumps(page.evaluate('window.data')))
    for f in range(s['n']):
        data=page.evaluate('f=>window.render(f)',f)
        (frames/f'{f:04d}.jpg').write_bytes(base64.b64decode(data))
        if f%24==0: print(f,'/',s['n'],flush=True)
    browser.close()
subprocess.run(['ffmpeg','-loglevel','error','-framerate','24','-i',str(frames/'%04d.jpg'),'-i',audio,'-map','0:v','-map','1:a','-c:v','libx264','-pix_fmt','yuv420p','-preset','veryfast','-crf','16','-c:a','aac','-b:a','192k','-movflags','+faststart','-t',str(s['n']/24),'-y',str(opt.output/f'scene{opt.scene:02}.mp4')],check=True)
