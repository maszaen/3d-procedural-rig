"""
generate_vo.py — Generator suara dialog film Rigmo Max memakai Gemini TTS (Vertex AI, keyless ADC).

Input  : JSON naskah suara (lihat `--script`):
  {
    "episode": "ww_ep01",
    "model": "gemini-3.8-flash-tts",          # opsional
    "cast": { "nora": {"voice": "Kore", "style": "Spoken Indonesian. ..."} },
    "lines": [ {"id": "s01_01", "speaker": "nora", "text": "...", "style": "opsional, menimpa gaya cast"} ]
  }
Output : public/vo/<episode>/<id>_<speaker>_<hash>.wav  +  manifest `<script>.manifest.json`
         (durasi, envelope lip-sync 20 ms 0..3, gain normalisasi) untuk dibaca builder scene.

Auth   : GOOGLE_PROJECT_ID dibaca dari H:/Magang/Remotion/.env (atau env). Kredensial = gcloud ADC
         (`gcloud auth application-default login`). Tidak ada API key yang ditulis/dicetak.

Pakai  : python scripts/tts/generate_vo.py --script scripts/tts/ww_ep01.vo.json [--only s01_01,s01_02] [--workers 3]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import struct
import sys
import time
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public"
DEFAULT_MODEL = "gemini-3.8-flash-tts"
ENV_CANDIDATES = [ROOT / ".env", Path("H:/Magang/Remotion/.env")]


def load_env() -> None:
    try:
        from dotenv import load_dotenv
    except ImportError:
        return
    for p in ENV_CANDIDATES:
        if p.is_file():
            load_dotenv(p, override=False)


def save_wav(audio: bytes, out: Path) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    if audio[:4] == b"RIFF":
        out.write_bytes(audio)
        return
    with wave.open(str(out), "wb") as wf:  # PCM mentah: mono 16-bit 24 kHz
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(24000)
        wf.writeframes(audio)


def analyze(path: Path) -> Dict[str, Any]:
    with wave.open(str(path), "rb") as wf:
        ch, sw, sr, n = wf.getnchannels(), wf.getsampwidth(), wf.getframerate(), wf.getnframes()
        raw = wf.readframes(n)
    if sw != 2:
        raise RuntimeError(f"format WAV tidak didukung: {path.name}")
    inter = struct.unpack("<" + "h" * (len(raw) // 2), raw)
    mono = [sum(inter[i * ch:(i + 1) * ch]) / ch for i in range(n)]
    win = max(1, round(sr * 0.02))
    rms = []
    for s in range(0, n, win):
        c = mono[s:s + win]
        rms.append(math.sqrt(sum(x * x for x in c) / max(1, len(c))) / 32768.0)
    levels = [0 if r < 0.006 else 1 if r < 0.025 else 2 if r < 0.08 else 3 for r in rms]
    active = [r for r in rms if r >= 0.006]
    active_rms = math.sqrt(sum(r * r for r in active) / max(1, len(active))) if active else 0.0
    peak = max((abs(x) for x in mono), default=0) / 32768.0
    gain = round(min(2.5, 0.16 / max(active_rms, 0.001), 0.92 / max(peak, 0.001)), 4)
    dur = n / sr
    # Pangkas ekor senyap untuk durasi efektif (subtitle & mulut berhenti tepat).
    last = max((i for i, l in enumerate(levels) if l > 0), default=len(levels) - 1)
    speech_end = min(dur, (last + 1) * 0.02 + 0.06)
    if dur < 0.25 or active_rms < 0.006:
        raise RuntimeError(f"klip senyap/terlalu pendek: {path.name}")
    return {"duration": round(dur, 3), "speechEnd": round(speech_end, 3), "levels": levels, "gain": gain, "rms": round(active_rms, 4)}


def synth(item: Dict[str, Any], cast: Dict[str, Any], episode: str, project: str, model: str) -> Dict[str, Any]:
    from google import genai
    from google.genai import types

    spk = item["speaker"]
    voice = cast[spk]["voice"]
    style = item.get("style") or cast[spk].get("style", "Spoken Indonesian, natural conversational dialogue.")
    sig = hashlib.sha256(f"{model}|{voice}|{style}|{item['text']}".encode("utf-8")).hexdigest()[:10]
    rel = f"vo/{episode}/{item['id']}_{spk}_{sig}.wav"
    out = PUBLIC / rel
    if not out.is_file():
        # cache berbasis isi: baris yang hanya berganti ID (renumber) cukup di-rename, tanpa panggilan TTS
        for old in sorted(out.parent.glob(f"*_{spk}_{sig}.wav")) if out.parent.is_dir() else []:
            if not old.name.endswith(".partial.wav"):
                try:
                    old.replace(out)
                except OSError:
                    pass
                break
    if not out.is_file():
        tmp = out.with_suffix(".partial.wav")
        err: Exception | None = None
        for attempt in range(4):
            try:
                with genai.Client(vertexai=True, project=project, location="global") as client:
                    resp = client.models.generate_content(
                        model=model,
                        contents=types.Content(role="user", parts=[types.Part(text=item["text"], speech_metadata=types.SpeechMetadata(style=style))]),
                        config=types.GenerateContentConfig(
                            response_modalities=["AUDIO"],
                            speech_config=types.SpeechConfig(voice_config=types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=voice))),
                        ),
                    )
                audio = b""
                for part in resp.candidates[0].content.parts:
                    inline = getattr(part, "inline_data", None)
                    if inline and getattr(inline, "data", None):
                        audio = inline.data
                        break
                if not audio:
                    raise RuntimeError("TTS tidak mengembalikan audio")
                save_wav(audio, tmp)
                analyze(tmp)
                tmp.replace(out)
                err = None
                break
            except Exception as exc:  # retry gangguan sementara tanpa mencetak kredensial
                err = exc
                tmp.unlink(missing_ok=True)
                time.sleep(2.0 * (attempt + 1))
        if err is not None:
            raise RuntimeError(f"TTS gagal untuk {item['id']} ({spk}): {err}") from err
    m = analyze(out)
    print(f"[{item['id']}] {spk}/{voice}: {m['duration']:.2f}s", flush=True)
    return {"id": item["id"], "speaker": spk, "voice": voice, "text": item["text"], "src": rel, **m}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--script", required=True)
    ap.add_argument("--only", default="")
    ap.add_argument("--workers", type=int, default=3)
    args = ap.parse_args()
    load_env()
    project = (os.getenv("GOOGLE_PROJECT_ID") or "").strip()
    if not project:
        print("GOOGLE_PROJECT_ID belum diset (Remotion/.env).", file=sys.stderr)
        return 2
    spath = Path(args.script)
    script = json.loads(spath.read_text(encoding="utf-8"))
    model = (script.get("model") or os.getenv("GEMINI_TTS_MODEL") or DEFAULT_MODEL).strip()
    episode = script["episode"]
    lines: List[Dict[str, Any]] = script["lines"]
    only = {s for s in args.only.split(",") if s}
    todo = [l for l in lines if not only or l["id"] in only]
    print(f"{len(todo)} klip · {model} · Vertex AI global", flush=True)
    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        results = list(pool.map(lambda it: synth(it, script["cast"], episode, project, model), todo))

    man_path = spath.with_suffix("").with_suffix(".manifest.json")
    manifest: Dict[str, Any] = {"episode": episode, "model": model, "lines": {}}
    if man_path.is_file():
        manifest = json.loads(man_path.read_text(encoding="utf-8"))
    for r in results:
        manifest["lines"][r["id"]] = r
    manifest["model"] = model
    if not only:
        # pangkas baris yang sudah tidak ada di naskah + klip WAV yatim episode ini
        keep_ids = {l["id"] for l in lines}
        manifest["lines"] = {k: v for k, v in manifest["lines"].items() if k in keep_ids}
        keep_files = {(PUBLIC / v["src"]).resolve() for v in manifest["lines"].values()}
        vo_dir = PUBLIC / "vo" / episode
        removed = 0
        if vo_dir.is_dir():
            for f in vo_dir.glob("*.wav"):
                if f.resolve() not in keep_files:
                    f.unlink()
                    removed += 1
        print(f"dipangkas: {removed} klip yatim", flush=True)
    man_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"manifest: {man_path}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
