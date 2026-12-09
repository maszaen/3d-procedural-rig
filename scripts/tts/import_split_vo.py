"""
import_split_vo.py — impor VO eksternal (mis. ElevenLabs, satu file panjang) → klip per kalimat + manifest Rigmo.

Pakai:
  python scripts/tts/import_split_vo.py --audio ../ElevenLabs_v01.mp3 --bounds bounds.json \
      --script scripts/tts/gm_02_v3.vo.json --episode gm_02_el --voice "ElevenLabs" [--tempo 1.05]

`bounds.json` = daftar detik [b0, b1, ..., bN] (N = jumlah kalimat; potong di tengah hening antar kalimat).
`--tempo` > 1 mempercepat tanpa mengubah nada (ffmpeg atempo). Hasil: public/vo/<episode>/<id>.wav dan
`scripts/tts/<episode>.manifest.json` (format sama dengan generate_vo.py: duration, speechEnd, levels, gain).
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from generate_vo import PUBLIC, analyze  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--audio", required=True)
    ap.add_argument("--bounds", required=True)
    ap.add_argument("--script", required=True)
    ap.add_argument("--episode", required=True)
    ap.add_argument("--voice", default="external")
    ap.add_argument("--tempo", type=float, default=1.0)
    args = ap.parse_args()

    bounds = json.loads(Path(args.bounds).read_text(encoding="utf-8"))
    script = json.loads(Path(args.script).read_text(encoding="utf-8"))
    lines = script["lines"]
    if len(bounds) != len(lines) + 1:
        print(f"bounds ({len(bounds)}) harus = jumlah kalimat + 1 ({len(lines) + 1})", file=sys.stderr)
        return 2
    out_dir = PUBLIC / "vo" / args.episode
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("*.wav"):
        old.unlink()
    manifest = {"episode": args.episode, "model": f"import:{Path(args.audio).name}", "lines": {}}
    for i, l in enumerate(lines):
        a, b = bounds[i], bounds[i + 1]
        rel = f"vo/{args.episode}/{l['id']}_{l['speaker']}.wav"
        af = f"atempo={args.tempo}" if abs(args.tempo - 1.0) > 1e-3 else "anull"
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-ss", f"{a:.3f}", "-to", f"{b:.3f}", "-i", args.audio,
             "-af", af, "-ac", "1", "-ar", "44100", "-c:a", "pcm_s16le", str(PUBLIC / rel)],
            check=True,
        )
        m = analyze(PUBLIC / rel)
        manifest["lines"][l["id"]] = {"id": l["id"], "speaker": l["speaker"], "voice": args.voice, "text": l["text"], "src": rel, **m}
        print(f"[{l['id']}] {m['duration']:.2f}s", flush=True)
    man_path = Path(args.script).parent / f"{args.episode}.manifest.json"
    man_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"manifest: {man_path}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
