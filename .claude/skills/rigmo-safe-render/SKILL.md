---
name: rigmo-safe-render
description: Cara AMAN memverifikasi & merender film Rigmo Max tanpa menyentuh file kamera user — Chrome headless terisolasi, blokir tulis /__rigmo_cine di level jaringan (CDP Fetch), tutup browser sebelum blokir dilepas, script siap pakai untuk ambil frame & render MP4, plus jebakan yang pernah terjadi. Baca SEBELUM membuka editor di headless, mengambil frame, atau merender.
---

# Verifikasi & render aman (tanpa menimpa kamera user)

## Kenapa skill ini ada
Editor menyimpan otomatis setiap edit kamera ke `cine/<proyek>.json` (POST `/__rigmo_cine`). File itu berisi
**kamera buatan user** (selalu menang atas kode). Pernah terjadi: uji headless memakai stub `fetch` di halaman →
stub gagal terpasang → editor headless (dengan localStorage basi 11 shot) **menimpa file cine user**. Pemulihan
butuh izin user. Aturan sejak itu:

1. **Jangan pernah** menyentuh browser/preview user atau memakai computer use (user marah). Selalu Chrome headless
   terpisah dengan **profil kosong** (`chrome.sh`).
2. Blokir tulis cine di **level jaringan** dengan CDP `Fetch.enable` pola `*__rigmo_cine*` → semua non-GET dijawab
   `{}` palsu. Jangan stub di level halaman.
3. **Tutup browser (`Browser.close`) selagi koneksi CDP masih hidup** — begitu koneksi lepas, blokir hilang dan
   save tertunda bisa lolos.
4. Setelah tiap uji, cek `ls -la --time-style=+%H:%M:%S cine/<proyek>.json` dibanding jam uji; `blocked writes`
   harus dilaporkan. Kalau file berubah di jam uji → lapor jujur ke user.
5. Uji yang mengubah state (edit key, reset) hanya di memori headless itu; jangan pernah memanggil `commit` di
   editor user.
6. Menulis/menimpa `cine/*.json` sendiri hanya dengan izin eksplisit user + backup ke `cine/backups/` dulu.

## Script (folder `scripts/` skill ini)

```bash
S=.claude/skills/rigmo-safe-render/scripts
bash $S/chrome.sh "C:/Users/<user>/AppData/Local/Temp/<scratch>/chrome-prof2"   # Chrome :9444 profil kosong
node $S/frames.mjs gold_mine gm02_blasting_3d <outDir> cek 7.6 55.9 93.6        # frame di detik FILM
node $S/render.mjs gold_mine gm02_blasting_3d gm02_preview 1080 1920             # → renders/gm02_preview/gm02_preview.mp4
```
- Butuh dev server Vite di port 5174 (`.claude/launch.json` "3DSim Vite"); jangan start ulang bila sudah jalan.
- Render 9:16 2.500 frame ≈ 13–15 menit (≈3,4 fps) + audio + encode ±1 menit. Jalankan di background
  (`run_in_background`) dan beri user perintah memantau:
  `Get-Content "<file output task>" -Wait`. Format progres: `[status, frame selesai, total, persen]`
  (`rendering` → `audio` → `encoding` → `done`).
- Hanya satu Chrome :9444 sekaligus — jangan ambil frame saat render berjalan.
- Frame JPEG dihapus setelah encode; untuk analisis frame ambil ulang dari MP4 dengan ffmpeg (`select=between(n,a,b)`).
- Cek audio VO di WAV render: RMS di jendela kalimat vs jeda.

## Jebakan verifikasi
- Detektor "kedip" per piksel (perubahan bolak-balik antar 3 frame) **salah tangkap** gerak kamera cepat & tekstur
  bintik tanah. Jangan klaim kedip hilang/ada dari angka itu saja — minta user menyebut detik/frame, lalu lihat frame-nya.
- Bug "terlihat di viewport tapi berkedip di render" pada InstancedMesh = bounding sphere basi (dihitung sekali
  dari posisi awal) + rasio render berbeda → set `frustumCulled = false` untuk instans yang bergerak.
- Halaman perlu ±30 detik setelah navigate sebelum peta & proyek siap; kalau screenshot masih "Memuat peta", tunggu lebih lama.
- `GM02_NARRATION` diekspor dari dokumen gm02 → bisa dicek di halaman: `(await import('/src/studio/gm_02/drillingBlastingDoc.ts')).GM02_NARRATION`.
