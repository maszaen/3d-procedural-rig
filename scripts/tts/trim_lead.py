"""
trim_lead.py — pangkas hening di AWAL tiap klip VO (sisakan 30 ms) lalu perbarui manifest (duration, speechEnd, levels).

Pakai: python scripts/tts/trim_lead.py scripts/tts/gm_02_v3.manifest.json
Aman dijalankan ulang: klip yang sudah dipangkas dilewati.
"""
from __future__ import annotations

import json
import sys
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public"
LEVEL_DT = 0.02
PRE_ROLL = 0.03


def main() -> int:
    man_path = Path(sys.argv[1])
    man = json.loads(man_path.read_text(encoding="utf-8"))
    for lid, e in man["lines"].items():
        levels = e.get("levels") or []
        first = next((i for i, v in enumerate(levels) if v > 0), 0)
        drop = max(0, first - round(PRE_ROLL / LEVEL_DT))  # jumlah slot 20 ms yang dibuang
        if drop <= 0:
            continue
        cut = drop * LEVEL_DT
        path = PUBLIC / e["src"]
        with wave.open(str(path), "rb") as wf:
            params = wf.getparams()
            sr = wf.getframerate()
            wf.setpos(min(wf.getnframes(), int(round(cut * sr))))
            rest = wf.readframes(wf.getnframes())
        with wave.open(str(path), "wb") as wf:
            wf.setparams(params)
            wf.writeframes(rest)
        e["duration"] = round(e["duration"] - cut, 4)
        e["speechEnd"] = round(e["speechEnd"] - cut, 4)
        e["levels"] = levels[drop:]
        print(f"{lid}: -{cut:.2f}s", flush=True)
    man_path.write_text(json.dumps(man, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
