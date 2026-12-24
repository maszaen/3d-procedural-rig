# Cara kerja Rigmo

Rigmo Studio adalah mesinnya. Film adalah data di atasnya. Mesin tidak pernah menyebut nama satu film, dan film tidak
pernah menulis ulang mesin.

```
Project (The Last Bloom)
├── map milik project     salinan base map + perubahan kecil (`elements`)
└── scene
    ├── gerak dan akting  pemeran, kuda, kereta, kendaraan, dialog
    ├── kamera            kamera, shot, lensa, slow-mo
    ├── look              preset + slider + key + klip filter
    ├── grafis            judul, penunjuk, panel, caption
    └── suara             dialog, efek, musik, suasana
```

## Project, scene, dan map

- **Project** = satu film, satu folder di `projects/`. Ikut git, jadi pindah komputer cukup `git pull`.
- **Scene** = satu adegan. Setiap scene memakai satu map milik project-nya.
- **Base map** = titik awal, terkunci. Project selalu memakai salinannya. Salinan hanya data beberapa KB: dunia dasarnya
  dibangun kode dan dipakai bersama, jadi menduplikat map tidak memakan disk.
- **Perubahan map** ditulis di `elements` map project. Rumah dummy jadi rumah asli = satu `clear` di petaknya, lalu
  bangunan yang baru. Base map-nya tidak berubah, dan project lain tidak ikut berubah.
- Scene baru di dropdown Scene menanyakan map: base map (disalin), atau map project (dipakai bersama atau diduplikat).
- Map project yang bagus bisa disimpan jadi base map baru lewat menu Scene. Tersimpan di folder `maps/`.

Map boleh punya aksi bawaan (`World.acts`), misalnya operator PAC yang menuang di W.Pit 07. Film memainkannya dari film
set menurut jam adegan. Tanpa film, map diam di keadaan biasa.

Memakai map yang sama di dua scene cocok kalau tempatnya memang satu: perubahan terlihat di keduanya. Duplikat hanya
kalau tempatnya harus berbeda, misalnya kota sebelum dan sesudah kebakaran.

## Isi folder

| Folder | Isi | Boleh memakai |
| --- | --- | --- |
| `src/sim` | Dunia dan gerak: manusia, kuda, kendaraan, kereta, medan, map | `look`, `assets` |
| `src/look` | Cahaya, langit, kabut, filter warna. Satu shader untuk semua | |
| `src/maps` | Daftar base map dan sidik jarinya (`lock.json`) | `sim` |
| `src/assets` | Benda siap pakai, asap dan debu | `sim` |
| `src/sound` | Rekaman, efek, dan pencampur suara | `studio` (format data) |
| `src/graphics` | Grafis 2D di atas film | `studio` (format data) |
| `src/studio` | Editor: sesi, panggung, timeline, panel, render | semua di atas |
| `server` | Simpan project, map, look, dan hasil render ke disk | |
| `desktop` | Aplikasi desktop | `server` |
| `scripts` | Uji dan alat baris perintah | semua |
| `projects`, `maps`, `looks`, `actor-anim/takes` | Data buatan user, ikut git. `projects/<project>/skrip` = kode khusus film itu | semua |

## Yang tersimpan di mana

| Data | Tempat |
| --- | --- |
| Scene: gerak, kamera, look, grafis, suara | `projects/<project>/scenes/<scene>.json` |
| Judul dan map milik project | `projects/<project>/project.json` |
| Suara milik project | `projects/<project>/media/`, ditulis `media/<file>` di data scene |
| Kode khusus film | `projects/<project>/skrip/index.ts`, dimuat saat project dibuka |
| Base map buatan user | `maps/<id>.json` |
| Preset look buatan user | `looks/<id>.json` |
| Hasil rekaman gerak (take) | `actor-anim/takes/` |
| Yang dihapus | `rigmo-data/trash/`, tidak langsung hilang |
| Video | Tempat yang dipilih saat merender. Di browser: `renders/<nama>/` |

Gerak aktor dari Playtest disimpan sebagai rekaman, jadi perbaikan cara berjalan di mesin tidak mengubah film lama.
Gerak yang ditulis sebagai perintah (`move`, `ride`) dihitung ulang tiap kali dibuka. Kalau adegannya sudah final, rekam
atau bake supaya terkunci.

## Layar yang tetap ringan

Klik dan tombol menyegarkan seluruh halaman. Selama ada gerakan terus-menerus (menyeret, scroll, film diputar) hanya bagian
yang memakai `useLive` atau `<Live>` dari `src/studio/ui/live.tsx` yang ikut bergerak: playhead, tulisan di viewport, panel
yang sedang dipegang, lalu yang lain paling sering delapan kali sedetik. Setelah gerakannya berhenti semuanya disegarkan
sekali lagi. Panel baru yang isinya berubah selama digeser ikut cara ini, jangan memanggil `setState` tiap bingkai.

Viewport 3D hanya digambar saat ada yang berubah, bukan karena mouse lewat di atas panel.

## Mau melakukan apa?

| Mau | Lakukan |
| --- | --- |
| Tahu apa saja yang sudah ada | Baca [katalog](katalog.md) |
| Film atau adegan baru | Dropdown Project atau Scene. Dari kode: ekspor `FilmSource` di `projects/<project>/skrip/<scene>/scene.ts`, lalu `npm run scene -- <project>/<scene>` |
| Mengubah tempat untuk satu film | `elements` di map project |
| Tempat yang bisa dipakai lagi | Base map baru di `src/maps/catalog.ts`, atau Simpan jadi base map di aplikasi |
| Memperbaiki base map | Entri baru dengan `version` naik. Versi lama dibiarkan |
| Tampilan baru | Slider di panel Look, lalu Simpan sebagai preset. Butuh pengatur yang belum ada: satu entri di `src/look/params.ts` |
| Kendaraan baru | Model dan spesifikasi, lalu `src/sim/vehicles/catalog.ts`. Cara mengemudinya sudah ada |
| Benda baru | `src/assets/catalog.ts` |
| Judul, panel, penunjuk | Baris Grafis di timeline. Bentuk baru: `src/graphics/clips.ts` |
| Suara | `src/sound/library.ts` |
| Pintasan | `src/studio/shortcuts.ts`. Bentrok ketahuan otomatis |

## Perintah

| Perintah | Guna |
| --- | --- |
| `npm run dev` | Aplikasi di browser |
| `npm run desktop` | Aplikasi desktop, semua pintasan bebas dari browser |
| `npm test` | Semua uji. `npm test maps look` untuk sebagian |
| `npm run test:ui` | Uji layar sungguhan |
| `npm run test:slider` | Menggeser semua slider sampai mentok lalu dibalik |
| `npm run test:desktop` | Uji aplikasi desktop |
| `npm run test:standalone` | Uji file keluar masuk, skrip project, perintah `rigmo`, dan render |
| `npm run installer` | Installer aplikasi, hasilnya di `dist-app/` |
| `npm run rigmo -- <perintah>` | Bicara dengan aplikasi yang sedang terbuka, lihat [folder-kerja.md](folder-kerja.md) |
| `npm run types` | Periksa tipe |
| `npm run scene -- <project>/<scene>` | Tulis scene dari kode ke project. Kamera di Studio tidak disentuh |
| `npm run ts -- <berkas.ts>` | Jalankan satu berkas TypeScript, misalnya untuk merekam gerak |
| `node scripts/map-thumbs.mjs <map>` | Gambar pemilih map |

Dokumen yang dibuat dari kode: `docs/katalog.md` dan `docs/pintasan.md`. Setelah mengubah daftarnya, tulis ulang dengan
`npm test catalog -- --tulis` atau `npm test shortcuts -- --tulis`.
