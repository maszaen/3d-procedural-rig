"""
naskah_to_vo.py — Ubah naskah markdown (naskah/<ep>.md) menjadi JSON suara untuk generate_vo.py.

Tabel cast : | id | nama | look | voice | style |
Baris dialog: **<lineId> · <speaker>** _(arahan akting)_ — teks

Pakai: python scripts/tts/naskah_to_vo.py naskah/ww_ep01.md   → scripts/tts/ww_ep01.vo.json
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CAST_RE = re.compile(r"^\|\s*([a-z][a-z0-9_]*)\s*\|\s*([^|]+?)\s*\|\s*([a-z][a-z0-9_]*)\s*\|\s*([A-Za-z]+)\s*\|\s*([^|]+?)\s*\|\s*$")
LINE_RE = re.compile(r"^\*\*([a-z0-9_]+)\s*·\s*([a-z][a-z0-9_]*)\*\*\s*(?:_\((.+?)\)_)?\s*—\s*(.+?)\s*$")


def main() -> int:
    if len(sys.argv) < 2:
        print("pakai: naskah_to_vo.py naskah/<ep>.md", file=sys.stderr)
        return 2
    src = Path(sys.argv[1])
    episode = src.stem
    cast: dict = {}
    looks: dict = {}
    lines: list = []
    seen: set = set()
    for raw in src.read_text(encoding="utf-8").splitlines():
        s = raw.strip()
        m = CAST_RE.match(s)
        if m and m.group(1) != "id":
            cid, name, look, voice, style = m.groups()
            cast[cid] = {"voice": voice, "style": style}
            looks[cid] = {"name": name, "look": look}
            continue
        m = LINE_RE.match(s)
        if m:
            lid, spk, note, text = m.groups()
            if spk not in cast:
                raise SystemExit(f"speaker '{spk}' ({lid}) tidak ada di tabel cast")
            if lid in seen:
                raise SystemExit(f"id baris ganda: {lid}")
            seen.add(lid)
            item = {"id": lid, "speaker": spk, "text": text}
            if note:
                item["style"] = f"{cast[spk]['style']} Acting direction for this line: {note}."
            lines.append(item)
    out = ROOT / "scripts" / "tts" / f"{episode}.vo.json"
    out.write_text(json.dumps({"episode": episode, "cast": cast, "looks": looks, "lines": lines}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(cast)} cast, {len(lines)} baris -> {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
