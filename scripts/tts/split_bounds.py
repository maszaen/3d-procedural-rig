"""
split_bounds.py — cari titik potong per kalimat pada SATU file VO panjang (mis. hasil ElevenLabs) tanpa transkripsi.

Cara kerja: deteksi hening (ffmpeg silencedetect), lalu dynamic programming memilih N-1 hening yang membuat durasi
tiap potongan paling sebanding dengan jumlah huruf kalimatnya (+ bonus untuk hening yang lebih panjang).
Hasil: JSON [b0, b1, ..., bN] untuk import_split_vo.py. Cetak tabel durasi & huruf/detik untuk dicek
(kalimat dengan huruf/detik jauh berbeda dari tetangganya = curigai salah potong).

Pakai: python scripts/tts/split_bounds.py --audio ../ElevenLabs_v01.mp3 --script scripts/tts/gm_02_el.vo.json \
          --out scripts/tts/gm_02_el.bounds.json [--noise -40] [--min-sil 0.18]
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
from pathlib import Path


def silences(audio: str, noise: float, min_sil: float) -> tuple[list[tuple[float, float]], float]:
    r = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", audio, "-af", f"silencedetect=noise={noise}dB:d={min_sil}", "-f", "null", "-"],
        capture_output=True, text=True,
    )
    log = r.stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    dur = float(re.search(r"Duration: (\d+):(\d+):([\d.]+)", log).groups()[2]) + 60 * float(
        re.search(r"Duration: (\d+):(\d+):([\d.]+)", log).groups()[1]
    )
    return list(zip(starts, ends)), dur


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--audio", required=True)
    ap.add_argument("--script", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--noise", type=float, default=-40)
    ap.add_argument("--min-sil", type=float, default=0.18)
    args = ap.parse_args()

    lines = json.loads(Path(args.script).read_text(encoding="utf-8"))["lines"]
    chars = [len(re.sub(r"[^\w]", "", re.sub(r"\[[^\]]*\]", "", l["text"]))) for l in lines]
    sil, end = silences(args.audio, args.noise, args.min_sil)
    sil = [(s, e) for s, e in sil if s > 0.5 and e < end - 0.3]
    pts = [0.0] + [(s + e) / 2 for s, e in sil]
    glen = [0.0] + [e - s for s, e in sil]
    n, m = len(lines), len(pts) - 1
    if m < n - 1:
        raise SystemExit(f"hening terdeteksi ({m}) < kalimat-1 ({n - 1}); turunkan --min-sil atau naikkan --noise")
    k = end / sum(chars)

    def cost(i: int, a: float, b: float, g: float) -> float:
        e = k * chars[i]
        return ((b - a - e) / e) ** 2 - 0.15 * g

    INF = float("inf")
    dp = [[INF] * (m + 1) for _ in range(n)]
    par = [[-1] * (m + 1) for _ in range(n)]
    for b in range(1, m + 1):
        dp[0][b] = cost(0, 0.0, pts[b], glen[b])
    for i in range(1, n - 1):
        for b in range(i + 1, m + 1):
            for a in range(i, b):
                c = dp[i - 1][a] + cost(i, pts[a], pts[b], glen[b])
                if c < dp[i][b]:
                    dp[i][b], par[i][b] = c, a
    best, ba = INF, -1
    for a in range(n - 1, m + 1):
        c = dp[n - 2][a] + cost(n - 1, pts[a], end, 0)
        if c < best:
            best, ba = c, a
    cuts = [ba]
    for i in range(n - 2, 0, -1):
        cuts.append(par[i][cuts[-1]])
    bounds = [0.0] + [round(pts[c], 3) for c in reversed(cuts)] + [round(end, 3)]
    for i, l in enumerate(lines):
        d = bounds[i + 1] - bounds[i]
        print(f"{l['id']} {bounds[i]:7.2f}-{bounds[i + 1]:7.2f}  {d:5.2f}s  {chars[i] / d:4.1f} huruf/s  {l['text'][:50]}")
    Path(args.out).write_text(json.dumps(bounds), encoding="utf-8")
    print(f"bounds: {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
