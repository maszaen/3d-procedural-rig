---
name: user-camera-style
description: Gaya kamera buatan user sendiri (disetujui user, dipelajari dari gm02 Drilling & Blasting) — jumlah & jarak keyframe, lensa sangat lebar, gerak cepat sejak frame 0, sudut rendah, Track To/Follow ke objek, ending whip ke udara — plus cara mengukur kamera user berikutnya untuk memperbarui skill ini. Baca SEBELUM membuat/menyarankan kamera film apa pun, dan perbarui setiap kali user menyelesaikan kamera proyek baru.
---

# Gaya kamera user (approved by user)

User membuat sendiri kamera tiap shot di editor Rigmo; kamera buatan user **selalu menang** atas kamera kode
(tersimpan di `projects/<project>/scenes/<scene>.json`; `npm run scene` tidak menyentuhnya, jangan pakai `--kamera` tanpa diminta).
Kata user (gm02, Des 2026): *"mungkin belum perfect, tapi overall gue suka dan layak tonton, dan ini buatan gue sendiri"*.
Skill ini **hidup**: tiap proyek baru, ukur kamera user dengan script di bawah lalu perbarui bagian "Pola".

## Cara mengukur kamera user (untuk update skill)

```
node .claude/skills/user-camera-style/scripts/cam_stats.mjs projects/<project>/scenes/<scene>.json
```
Shot dengan key rapat (rata-rata < 6 frame) = jalur hasil ekspor kode → diabaikan (bukan buatan user).
Kamera film lama yang dipelajari di bawah ada di `arsip/kamera/` (bentuknya sama, bisa diukur dengan skrip ini).

## Pola yang dipelajari (gm02 — 4 shot buatan user)

### 1. Keyframe sedikit, di beat cerita
- **2–5 key transform per shot** walau shot 13–27 detik. Jarak antar key tidak rata (55–275 frame): key ditaruh
  di momen penting (aksi mulai, objek masuk frame, ganti fokus), bukan di interval tetap.
- Easing default **Cubic In-Out**; key pertama sering kanal posisi **Cubic Out** → kamera langsung melaju di
  frame 0 lalu melambat halus. Tidak ada keyframe "diam" di awal shot.

### 2. Kamera selalu bergerak, cepat di awal
- Gerak pembuka 14–24 m dengan kecepatan 6–13 m/s, lalu melambat ke 1–4 m/s saat menonton aksi.
- Tidak ada shot statis. Bahkan saat "menonton", kamera tetap bergeser pelan (1,3–3 m/s).

### 3. Lensa sangat lebar + zoom di dalam shot
- Focal **8–30 mm**, dominan **8–15 mm** (ultra-wide, dramatis, terasa "dekat" dengan alat berat).
- Focal di-keyframe di dalam shot: 30 → 8 → 15 (shot 1), 14 → 8 (pemuatan), 19 → 13 (crusher).
  Pola: mulai lebih tele untuk perkenalan, buka ke 8 mm saat aksi dekat/besar.
- **Tanpa DOF** (f/16 semua tajam), roll 0, tanpa shake (shake hanya dari kode untuk ledakan).

### 4. Sudut: turun dari atas → rendah di tanah → menengadah
- Pembuka shot proses sering **top-down / tinggi** (tilt −83°, ketinggian +27 m — selaras dengan infografis
  denah dari atas), lalu **turun cepat** ke level tanah (−14 m = lantai pit) dalam ±3 detik.
- Akhir shot sering **sudut rendah menengadah** (tilt +11° … +22°) — alat berat terlihat gagah.
- Pan besar dalam satu shot (sampai 100–150°) untuk memutari objek.

### 5. Track To / Follow ke objek (track Tracking sendiri)
- Shot aksi memakai **Track To ke bagian mesin** (eyedropper ke lengan excavator / bak truk), lalu:
  lepas (aim 0) saat transisi → **pindah target** ke objek berikutnya (aim 1) → **Follow** naik bertahap
  (0 → 0,17 → 0,9) untuk "ikut menumpang" kendaraan yang berangkat.
- Shot manuver (truk mundur ke hopper): aim 0 → 1 dalam ±1,5 s saat manuver dimulai, dilepas saat selesai.
- Smoothness hampir tidak dipakai (0) — user suka bidikan responsif.

### 6. Penutup: whip-crane ke udara
- Key terakhir film: kamera **melesat ±146 m ke atas (ketinggian +44 m) dalam ±2 detik** — reveal panorama
  seluruh area tambang di akhir. Energi tinggi, bukan fade lambat.

### 7. Durasi & cut
- Shot panjang (13–27 s, satu kamera per shot), cut hanya di lompatan waktu adegan. Narasi boleh mulai sedikit
  sebelum cut (J-cut).

## Pola np01 (dokumenter neuroplastisitas — revisi awal shot user, Des 2026)

Sumber: `arsip/kamera/np01_s01_not_fixed.json`, `arsip/kamera/np01_s02_meet_neurons.json` (key frame 0–228 kamera A).

### 8. Luar ruangan TIDAK PERNAH masuk frame
- Set interior (ruang klasik S1, lab S2) dibangun 3 sisi + sisi terbuka ke kamera. Dari key pertama sampai
  terakhir, tepi dinding/plafon/lantai, langit dan dunia luar tidak boleh tampak. Wajib dicek di awal SETIAP shot.
- Caranya bukan memotong set: pilih focal cukup panjang (± 40 mm) saat kamera masih di luar bukaan, atau mulai
  kamera sudah di dalam ruangan dengan lensa lebar.

### 9. Pembuka = gerak posisi berlawanan arah dengan focal (dolly-zoom estetik)
- S1: mulai DI DALAM ruangan dekat dinding, 9 mm ultra-wide → kamera MUNDUR ± 3,5 m sambil focal naik
  9 → 27 mm (frame 110 ≈ 3,7 s) → 40 mm (frame 175) mendekati pianis. Ruang terasa "menarik napas".
- S2: mulai di bukaan depan lab dengan 41 mm (bingkai ketat, luar ruangan tak terlihat) → kamera MAJU ± 7 m ke
  tabung sambil focal turun 41 → 18 mm (frame 134 ≈ 4,5 s) → lalu 43 mm saat mendarat di ilmuwan.
- Key 0 Cubic Out, key berikutnya Smooth Path; focal sineInOut. 3 key dalam ± 7,5 s pertama.
- Posisi awal kode boleh dipertahankan; yang user ubah terutama FOCAL + arah gerak relatif terhadap focal.

## Cara memakai skill ini

- Saat user minta saran kamera / aku harus membuat kamera kode sementara: ikuti pola di atas (sedikit key di beat,
  gerak sejak frame 0 dengan Cubic Out, 8–15 mm, turun dari atas ke tanah, akhiri menengadah atau whip ke udara,
  Track To ke bagian mesin yang sedang beraksi).
- Kamera dari kode sebaiknya **titik kunci asli (4–8 per shot)**, bukan sampel tiap 4 frame —
  user mengedit kamera dengan tangan dan key rapat menyulitkan (user sampai minta tombol "⟲ Reset").
- Alat editor yang dibuat untuk gaya ini: tombol ⟲ Reset per shot, kurva **Smooth Path (spline)**, ease per
  properti (focal/roll/DOF/shake), track **Tracking** & **Smoothness** terpisah dari key kamera, eyedropper ke
  mesh mana pun (`world:<nama objek>`), spectator Space/Alt/Shift, focal minimum 5 mm, layout portrait.

## Riwayat
- 2026-12-09 — dibuat dari gm02 (shot 1, 2, 5, 6 buatan user; shot 3–4 masih jalur kode).
- 2026-12-13 — tambah pola np01 (§8 luar ruangan tak pernah masuk frame, §9 dolly-zoom pembuka) dari revisi awal shot S1 & S2.
