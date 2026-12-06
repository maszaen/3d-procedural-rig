---
name: rigmo-film-director
description: Panduan lengkap membuat & merevisi FILM (scene sinematik) dan MAP di Rigmo Max — alur kerja sutradara, API SceneBuilder (filmKit), aturan kamera/DOF, verifikasi tanpa render penuh (sampling + snapshot), membangun distrik/interior peta, dan daftar jebakan yang sudah pernah terjadi. WAJIB dibaca sebelum menyentuh src/studio/ww_ep01/*, filmKit.ts, atau src/sim/{town,districts,frontier,pinecrest}.ts.
---

# Rigmo Film Director

Proyek: `H:/Magang/3DSim/versi-max` (Vite + three.js). Dev server: `.claude/launch.json` → "3DSim Vite" port **5174**
(`preview_start {name:"3DSim Vite"}`). Film episode 1 Wild West: `src/studio/ww_ep01/` (pack `wild_west`, `src/studio/wildWestPack.ts`).
Naskah: `naskah/ww_ep01.md`. VO: `scripts/tts/ww_ep01.manifest.json` (dibuat `generate_vo.py`, kredensial pengguna — jangan dijalankan tanpa izin).

**Baca juga skill `map-explainer`** (koordinat semua tempat). Referensi rinci di folder ini:
- `reference/scene-api.md` — SceneBuilder, kunci aktor/kuda, kamera, FX (slow-mo, peluru, pintu geser), konvensi.
- `reference/verification.md` — sampling posisi, snapshot kamera, render peta, skrip siap pakai.
- `reference/map-building.md` — Kit API, distrik baru, interior (`shell`), lereng/jalan berkontur, solids & nav.
- `reference/pitfalls.md` — semua bug/jebakan yang sudah terjadi + perbaikannya.

## Cara pengguna menilai (wajib dipenuhi SEBELUM menyerahkan)
1. **Logika dulu.** Tak ada jatuh/ngerem/berhenti tanpa sebab terlihat. Pengejar tak pernah berhenti tanpa alasan;
   kalau harus melambat, sebabnya terlihat (kehilangan jejak, menghindar). Hero gallop penuh lalu rem penuh/drift di tujuan.
   Persembunyian benar-benar di luar garis pandang SEMUA jalur pengejar (jembatan/jalan lurus!).
2. **Satu kejadian kontinu, tanpa time-shift.** Koreografi SELURUH aksi dulu (simulasi), kamera belakangan hanya mengamati.
3. **Setiap sebab tampil di layar** (tembakan → kuda jatuh, Toby muncul → sudah diperkenalkan lewat insert). Dialog harus cocok
   dengan lokasi (cek naskah; jika staging berubah, ganti dialog atau ganti dengan gestur).
4. **Kamera situasional & berani:** wide tajam (f/11–16), close-up boleh f/2.8; telefoto ekstrem untuk aksi jarak jauh;
   tak ada shot diam membosankan (establishing pun bergerak pelan); adegan dialog/sembunyi dipotong shot-reverse, insert, POV.
   Kamera berbeda posisi untuk shot berbeda (jangan dua shot dari titik yang sama). Close-up tak memotong subjek.
5. **Akting hidup:** obrolan = satu bicara (pose `talk` → mulut bergerak) yang lain mendengar & menoleh; ekspresi sesuai momen
   (kabur = serius/tegang, bukan senyum/kaget).
6. **Efisien.** JANGAN render penuh untuk mengecek beberapa frame — pakai sampling + snapshot. Kerjakan langsung, ringkas.
7. Revisi pengguna 100% valid. Perbaiki animasi/koreografi, jangan longgarkan detektor (`mountAnomalyDetector.ts`).

## Kamera & slow-mo MILIK USER (override) — baca sebelum mengubah kamera
- Edit kamera/cut/slow-mo di UI otomatis jadi override: `cinematography.userEdited = true`, disimpan ke localStorage DAN
  `cine/<projectId>.json` (dev server `/__rigmo_cine`). Build ulang dari kode: koreografi dari kode, kamera dari override
  (key panggung di-retime ke slow-mo user). **Jika `cine/<id>.json` ada, JANGAN ubah kamera lewat kode (`b.shot`) — tidak akan
  terpakai.** Revisi kamera = edit JSON itu (format RigmoCinematography) atau minta user menekan "Reset ke versi kode" (tab Output).
- Fitur kamera: mode `rotation` (rot [X tilt, Y pan, Z roll] derajat, Y 0° = +z), `chCurves` per kanal di tiap key
  (transform: px py pz rx ry rz tx ty tz; lens: focal roll; shake: shake shakeFreq; optics: focusDist aperture motionBlur exposure).
- Slow-mo = `cinematography.timeWarps` {f0,f1 (frame film), rate, rampIn/rampOut (frame), curveIn/curveOut}; ubah lewat
  `session.updateTimeWarp` (retime otomatis semua key panggung ± kamera). `aiStage.timeWarp` = format lama (fallback).

## Alur kerja standar satu scene / revisi
1. Baca `map-explainer` + naskah adegan. Tentukan rute & lokasi dengan koordinat nyata (bukan tebakan).
2. Tulis koreografi di file scene (`b.cast/horse/move/act/ride/mount/...`), waktu relatif ke jangkar (mis. `T_ALARM`, `TS`).
3. `npx tsc --noEmit -p .` (abaikan error lama di horseRider/episode1DustRed/sumbuTerakhir20m).
4. **Sampling** posisi tiap 1 s (skrip di `verification.md`): cek tabrakan, berhenti tak sengaja, saling tembus, garis pandang.
   Rute open-loop melenceng → pecah rute di titik belok dengan waktu TERUKUR (lihat pitfalls).
5. Tulis kamera (shot) dengan waktu relatif; **snapshot** frame kunci tiap shot di viewport 1280×720; perbaiki framing.
6. Ringkas hasil ke pengguna dengan jujur (apa yang dicek, apa yang belum). Simpan pola revisi baru ke memori bila perlu.

## Fakta penting cepat
- Heading: maju = `(sin h, cos h)`. 0 = +z (ke danau), 90 = +x (timur), 180 = −z, −90 = −x (barat). Kanan = `(−cos h, sin h)`.
- S01: `OPEN = 13` s pembuka (Nora menunggu di sisi pos komando), `T_ALARM = 16.2 + OPEN`; semua kejadian sesudahnya relatif `T_ALARM`.
- Slow-mo di S01 menggeser waktu film: **film = skrip + 3.91 s** setelah ±T_FIRE (cek `project.cinematography.cuts` untuk waktu cut).
- `b.move` dimulai dari frame key move SEBELUMNYA milik aktor itu → selalu pasang **key jangkar** (posisi sama) tepat sebelum gerak baru.
- Perintah selama naik/turun kuda diabaikan → jangkar move SETELAH dismount selesai (±1.2 s).
- Simulasi berat (11 kuda): maju ≤ 18 s per panggilan JS; set `R.session.seek(f)` bersamaan agar loop render tidak me-reset ke frame 0.
