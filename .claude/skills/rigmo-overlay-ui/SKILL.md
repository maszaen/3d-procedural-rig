---
name: rigmo-overlay-ui
description: Bahasa desain overlay TEKS film Rigmo Max yang disetujui user — gaya iPhone/Apple (kapsul & kartu kaca gelap kecil, font sistem, huruf kalimat), panel data ala widget Apple (angka besar + status + bar + metrik), callout pin 3D, caption per kata, dan apa yang TIDAK boleh ada. Baca SEBELUM membuat/mengubah overlay, kartu judul, callout, atau caption film.
---

# Overlay teks gaya Apple (disetujui user)

User menolak overlay "AI slop" (kotak besar berbilah tebal, HURUF KAPITAL, warna neon, info sesak).
Yang disetujui: **kecil, elegan, seperti iPhone**. Grafis "bom"/infografis teknis (denah pola, urutan detonasi,
penampang lubang) **jangan diubah gayanya** kecuali diminta — permintaan "overlay" = overlay TEKS.

Semuanya sudah jadi alat bersama. Jangan menulis ulang di dalam satu film:
- `src/graphics/clips.ts`: contoh siap pakai (kartu judul, layar judul, kapsul, penunjuk 3D, popup lokasi, panel data, hitung mundur,
  caption per kata). Ditaruh dari baris Grafis di timeline atau `b.graphic(...)`, isinya data yang bisa diedit di panel Grafis.
- `src/graphics/pen.ts`: penanya (`glass`, `pill`, `card`, `text`, `still`, warna, dan font). Huruf yang ikut bergerak
  ditempel lewat `still` supaya tidak bergetar. Bentuk baru digambar dengan ini lalu
  didaftarkan di `clips.ts`.

## Token
- Font: **Google Sans** (`FILM_FONT` di `src/graphics/font.ts`, berkasnya di `public/fonts`), diminta pemilik project untuk
  semua huruf di film termasuk layar alat. Huruf di kanvas map digambar setelah `fontsReady`. Mono hanya untuk pencacah waktu.
- Teks utama `rgba(255,255,255,0.96)`, sekunder `rgba(235,235,245,0.62)`.
- Kaca: `rgba(28,28,30,0.62–0.74)` + bayangan blur 14·sc + garis rambut `rgba(255,255,255,0.13)`.
- Aksen iOS: merah `#ff453a`, hijau `#30d158`, oranye `#ff9f0a`, biru `#0a84ff`, cyan `#64d2ff`, ungu `#bf5af2`, kuning `#FFD60A`.
- Satuan `pen.s = min(w, h) / 540`, sama di layar tegak dan lebar; ukuran teks 9,5–15·sc (angka besar 40·sc); radius kapsul = tinggi/2, kartu 10–24·sc.
- Huruf kalimat (sentence case), bukan KAPITAL. Sedikit kata.

## Komponen
- **Callout pin 3D**: titik putih bercincin + garis rambut + kartu kaca kecil (titik aksen, judul 11·sc/600,
  keterangan 9,5·sc redup). Jaga di atas area caption (geser kartunya ke atas).
- **Popup lokasi** (`lokasi`): memperkenalkan tempat. Aturan pemilik project (24 Desember 2026):
  - Satu tempat **sekali saja** di sepanjang film. Muncul lagi, walau disorot dari sudut lain, jadi distraksi.
  - Titiknya **tidak pernah pindah** dan tidak menandai titik lain. Pilih satu titik yang terlihat paling lama.
  - Menemani selama tempat itu dibahas narasi, lalu selesai. Hilangkan saat kamera masuk ke suasana lain, misalnya menyelam.
  - Tempatnya di luar layar: kartunya saja yang menempel di tepi dan mengikuti arahnya. Tanpa garis, panah, atau cahaya.
  - Isinya nama tempat saja, tanpa keterangan, ukuran 26·sc.
  - Jangan menutupi wajah, angka, atau alat yang sedang dijelaskan: atur `arah` (0 kanan, 90 atas, 180 kiri) dan `garis`.
  - Hitungannya di `src/graphics/follow.ts`, pakai itu untuk grafis lain yang mengikuti benda. Ikon di `src/graphics/icons.ts`.
- **Kartu judul/pembuka/penutup**: kartu kaca di tengah, judul + subjudul redup, tanpa garis aksen tebal.
- **Hitung mundur**: kapsul "Sirene peledakan · area steril" + titik merah berdenyut; angka tipis besar (weight 200, 96·sc); tanpa kata "FIRE".
- **Pencacah waktu** (T + ms): kapsul mono kecil; tidak tumpang tindih dengan hitung mundur.
- **Panel data ala widget Apple** (contoh panel getaran): header (ikon + judul aksen + lokasi redup), **angka
  besar + satuan redup + label**, kapsul status hijau "✓ Aman" setelah data selesai, bar pengukur vs batas
  (gradien hijau→kuning→merah), grafik jalur rapi (hairline, label sumbu kecil), baris metrik 3 kolom
  dengan pemisah rambut. Angka naik mengikuti animasi data.
- **Caption per kata**: lihat skill `elevenlabs-narration` §7 (3–5 kata, kata aktif kapsul kuning, 0,80·h).

## Tata letak 9:16
- Tidak ada header/label di kiri atas (user minta dihapus).
- Caption di 0,80·h; panel besar harus selesai di atas ±0,76·h; kartu judul di sepertiga atas/tengah.
- Satu fokus per momen: jangan tumpuk callout + panel + kartu sekaligus.
- Angka di overlay harus sama dengan yang diucapkan narasi pada saat yang sama.
