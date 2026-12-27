---
name: rigmo-film-director
description: Panduan membuat dan merevisi FILM (scene sinematik) dan MAP di Rigmo Max. Cara pemilik project menilai, alur kerja sutradara, API SceneBuilder, kamera, verifikasi tanpa render penuh, membangun distrik dan interior, dan daftar jebakan yang sudah pernah terjadi. WAJIB dibaca sebelum menulis scene di projects/<project>/skrip, filmKit.ts, atau src/sim/{town,districts,frontier,pinecrest}.ts.
---

# Rigmo Film Director

Mulai dari skill `rigmo-studio` (katalog dan aturan). Lalu:

- `reference/scene-api.md`: SceneBuilder, kunci aktor dan kuda, kamera, efek, konvensi arah.
- `reference/verification.md`: mengukur posisi dari skrip, garis pandang, gambar dan lembar frame.
- `reference/map-building.md`: Kit, distrik, interior (`shell`), lereng, dinding padat, jalur kaki.
- `reference/pitfalls.md`: semua jebakan yang sudah terjadi dan perbaikannya.
- Skill `map-explainer`: koordinat semua tempat di Copper Valley.

Contoh hidup yang selalu diuji: `projects/at_first_light/skrip/jembatan/` dan `semalam/` (film biasa, `npm test at-first-light`) dan
`projects/jack_benny/skrip/kunci/` (kartun, `npm test jack-benny`), mesinnya di [docs/akting-kartun.md](../../../docs/akting-kartun.md).

## Cara pemilik project menilai (penuhi SEBELUM menyerahkan)

1. **Logika dulu.** Tidak ada jatuh, mengerem, atau berhenti tanpa sebab yang terlihat. Pengejar tidak berhenti tanpa
   alasan; kalau melambat, sebabnya tampak (kehilangan jejak, menghindar). Hero berpacu penuh lalu mengerem di tujuan.
   Persembunyian benar-benar di luar garis pandang semua jalur pengejar, termasuk jembatan dan jalan lurus.
2. **Satu kejadian menerus, tanpa lompatan waktu.** Koreografi seluruh aksi dulu, kamera belakangan hanya mengamati.
3. **Setiap sebab tampil di layar** (tembakan lalu kuda jatuh). Tokoh diperkenalkan sebelum berperan. Dialog cocok dengan
   tempatnya.
4. **Kamera berani dan beralasan:** wide tajam (f/11 sampai 16), close-up boleh f/2.8, tele ekstrem untuk aksi jauh. Tidak
   ada shot diam membosankan. Dua shot tidak diambil dari titik yang sama. Close-up tidak memotong subjek.
5. **Akting hidup:** satu bicara, yang lain mendengar dan menoleh. Ekspresi sesuai momen: kabur itu serius, bukan senyum.
6. **Efisien.** Jangan render penuh untuk memeriksa beberapa frame.
7. Revisinya selalu benar. Perbaiki gerak dan koreografinya, jangan longgarkan pendeteksi anomali.
8. **Pakai yang asli.** Kereta, kuda, dan tempat yang sudah ada tidak diganti tiruan.

## Kamera milik pemilik project

Kamera, shot, slow-mo, dan look yang diatur di Studio tersimpan di `projects/<project>/scenes/<scene>.json`. `npm run scene`
memperbarui pemeran, gerak, dan suara saja. Jangan memakai `--kamera` tanpa diminta. Merevisi satu shot buatan dia = ubah
kuncinya di JSON itu, sesudah diminta.

## Alur satu scene

1. Baca naskah dan `map-explainer`. Tentukan rute dan tempat dengan koordinat nyata, bukan tebakan.
2. Tulis `projects/<project>/skrip/<scene>/scene.ts`: ekspor `default` berbentuk `FilmSource`. Jam adegan di `marks.ts`, relatif ke
   beberapa jangkar, bukan detik lepas.
3. `npm run types`, lalu ukur gerak dari skrip (`verification.md`): tabrakan, berhenti tak sengaja, saling tembus, garis
   pandang. Rute yang melenceng dipecah di titik belok.
4. Properti atau gerak khusus scene masuk `registerFilmSet` di `set.ts`, diimpor `projects/<project>/skrip/index.ts`. Benda yang bisa
   dipakai film lain masuk `src/assets`.
5. `npm run scene -- <project>/<scene>`, lalu lihat tiap shot dengan `npm run film`.
6. Grafis dari katalog (`b.graphic`), suara dari katalog (`b.sfx`, `b.music`, `b.ambience`) atau satu mix jadi (`b.mix`).
7. Periksa sesuai `.agents/skills/rigmo-motion-review`. Laporkan jujur apa yang dicek dan yang belum.

## Fakta cepat

- Arah: maju = `(sin h, cos h)`. 0 = +z (ke danau), 90 = +x (timur), 180 = −z, −90 = −x (barat). Kanan = `(−cos h, sin h)`.
- 24 fps. SceneBuilder memakai detik, data menyimpan frame.
- `b.move` berangkat dari kunci move sebelumnya milik aktor itu. Pasang kunci jangkar (posisi sama) tepat sebelum gerak baru.
- Perintah selama naik atau turun kuda diabaikan. Jangkar move sesudah turun, sekitar 1,2 detik.
- Gerak hasil hitungan fisika (lompatan, aksi di atas gerbong) direkam sekali jadi data, lalu diputar: `src/sim/rideTake.ts`
  untuk kuda, `src/sim/poseTake.ts` untuk badan. Contoh pemakaiannya film lama Gold Run (`ride.ts`, `bake.ts`,
  `stunt.ts`), sekarang hanya di riwayat git: `git show 87f397d:projects/the_last_bloom/skrip/gold_run/ride.ts`.
