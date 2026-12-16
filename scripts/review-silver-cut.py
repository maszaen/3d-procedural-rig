"""Create complete, numbered contact sheets from a 24 fps Silver Cut export.

python scripts/review-silver-cut.py scene.rigmo scene.mp4 review-dir
Requires ffmpeg, ffprobe and Pillow. Each sheet ends at or before a cut.
"""

import argparse
import json
import subprocess
from fractions import Fraction
from pathlib import Path

from PIL import Image, ImageDraw

args = argparse.ArgumentParser(description=__doc__)
args.add_argument("project", type=Path)
args.add_argument("film", type=Path)
args.add_argument("output", type=Path)
args.add_argument("--width", type=int, default=240)
opt = args.parse_args()
pack = json.loads(opt.project.read_text(encoding="utf-8"))
project = next(p for p in pack["projects"] if p["id"] == "btr_s01_silver_cut")
cuts = [c["frame"] for c in project["cinematography"]["cuts"]] + [project["duration"]]
if cuts[0] != 0 or cuts != sorted(set(cuts)):
    raise ValueError("Missing first shot or invalid cut order")
probe = subprocess.check_output([
    "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
    "stream=avg_frame_rate,width,height", "-of", "json", opt.film,
])
info = json.loads(probe)["streams"][0]
if Fraction(info["avg_frame_rate"]) != project["fps"]:
    raise ValueError("Frame rate differs from the project")
w = opt.width
h = round(w * info["height"] / info["width"])
cmd = [
    "ffmpeg", "-v", "error", "-i", opt.film, "-map", "0:v:0", "-vf", f"scale={w}:{h}",
    "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
]
opt.output.mkdir(parents=True, exist_ok=False)
with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
    for shot, (start, end) in enumerate(zip(cuts, cuts[1:]), 1):
        for first in range(start, end, 120):
            stop = min(first + 120, end)
            rows = (stop - first + 9) // 10
            page = Image.new("RGB", (48 + w * 10, (h + 2) * rows), "#141414")
            draw = ImageDraw.Draw(page)
            for f in range(first, stop):
                row, col = divmod(f - first, 10)
                y = row * (h + 2)
                if col == 0:
                    draw.text((2, y + 2), str(f), fill="#ffdf98")
                data = proc.stdout.read(w * h * 3)
                if len(data) != w * h * 3:
                    raise EOFError(f"Missing frame {f}")
                page.paste(Image.frombytes("RGB", (w, h), data), (48 + w * col, y))
            page.save(opt.output / f"S{shot:02}-F{first:04}-F{stop-1:04}.jpg", quality=93)
    if proc.stdout.read(1):
        proc.terminate()
        raise ValueError("Video exceeds project duration")
    if proc.wait():
        raise RuntimeError("Decode failed")
print(f"{cuts[-1]} frames across {len(cuts)-1} shots. Inspect in filename order.")
