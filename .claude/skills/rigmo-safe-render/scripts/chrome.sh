#!/usr/bin/env bash
# Chrome headless terisolasi (profil kosong) di port 9444. Pakai: bash chrome.sh <folder-profil-sementara>
PROF="${1:?folder profil}"; rm -rf "$PROF"
("/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --remote-debugging-port=9444 --user-data-dir="$PROF" \
  --window-size=1500,2300 --use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist about:blank >/dev/null 2>&1 &)
sleep 3; curl -s http://127.0.0.1:9444/json/version >/dev/null && echo "chrome :9444 siap"
