"""Run after npm run build. Requires Python 3, Playwright, Chromium and FFmpeg."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess
import base64
import os

root=Path(__file__).resolve().parent
fps=60
width=1920
with sync_playwright() as pl:
    browser=pl.chromium.launch(executable_path=os.getenv("CHROME_BIN"),headless=True,
        args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
    page=browser.new_page()
    html=(root/"Rigmo-Studio.html").read_text(encoding="utf-8")
    page.set_content(html.replace("<script>", '<script>location.hash="render";', 1))
    page.evaluate("w=>rigmo.size(w)", width)
    frames=round(page.evaluate("rigmo.duration")*fps)
    cmd=["ffmpeg","-n","-loglevel","error","-f","image2pipe","-framerate",str(fps),"-i","-",
         "-vf","scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
         "-c:v","libx264","-crf","15","-preset","medium","-color_primaries","bt709",
         "-color_trc","bt709","-colorspace","bt709","-movflags","+faststart","-an",str(root/"Rigmo-Studio.mp4")]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as encoder:
        for i in range(frames):
            data=page.evaluate("""t=>{
                rigmo.draw(t);
                return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
            }""",i/fps)
            encoder.stdin.write(base64.b64decode(data))
            if i%fps==0:
                print(f"{i}/{frames}",flush=True)
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError("FFmpeg failed")
    browser.close()
if (root/"Rigmo-Studio.wav").exists():
    subprocess.run(["ffmpeg","-n","-loglevel","error","-i",str(root/"Rigmo-Studio.mp4"),
        "-i",str(root/"Rigmo-Studio.wav"),"-c:v","copy","-c:a","aac","-b:a","256k","-movflags","+faststart",
        str(root/"Rigmo-Studio-Sound.mp4")],check=True)
