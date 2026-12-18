#!/usr/bin/env bash
# Chromium headless terisolasi (profil kosong) di :9444 — versi Linux/cloud
PROF="${1:?folder profil}"; rm -rf "$PROF"
(/opt/pw-browsers/chromium-1243/chrome-linux64/chrome --headless=new --no-sandbox --remote-debugging-port=9444 --user-data-dir="$PROF" \
  --window-size=1600,1000 --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --disable-dev-shm-usage \
  --autoplay-policy=no-user-gesture-required about:blank >"$PROF.log" 2>&1 &)
for i in $(seq 1 20); do sleep 0.5; curl -s http://127.0.0.1:9444/json/version >/dev/null && { echo "chrome :9444 siap"; exit 0; }; done
echo "chrome gagal"; tail -20 "$PROF.log"
