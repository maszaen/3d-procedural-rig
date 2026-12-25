# Cara kerja Rigmo

Rigmo Studio adalah mesinnya. Film adalah data di atasnya. Mesin tidak pernah menyebut nama satu film, dan film tidak
pernah menulis ulang mesin. Yang bisa dipakai lagi (mesin, helper, benda, bunyi, alat) milik aplikasi dan berdiri sendiri per
modul. Yang dimiliki project hanya ceritanya: adegan, pose, kamera, penempatan, dan rekamannya.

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
- Map project yang bagus bisa disimpan jadi base map baru lewat menu Scene, Save as Base Map. Tersimpan di folder `maps/`.

Map boleh punya aksi bawaan (`World.acts`), misalnya operator PAC yang menuang di W.Pit 07. Film memainkannya dari film
set menurut jam adegan. Tanpa film, map diam di keadaan biasa.

Memakai map yang sama di dua scene cocok kalau tempatnya memang satu: perubahan terlihat di keduanya. Duplikat hanya
kalau tempatnya harus berbeda, misalnya kota sebelum dan sesudah kebakaran.

## Isi folder

| Folder | Isi | Boleh memakai |
| --- | --- | --- |
| `src/sim` | Dunia dan gerak: manusia, kuda, kendaraan, kereta, medan, map. `acting` = [akting](akting-kartun.md), biasa dan kartun | `look`, `assets` |
| `src/look` | Cahaya, langit, kabut, filter warna. Satu shader untuk semua | |
| `src/maps` | Daftar base map dan sidik jarinya (`lock.json`) | `sim` |
| `src/assets` | Benda siap pakai, asap dan debu | `sim` |
| `src/sound` | Rekaman, efek, dan pencampur suara | `studio` (format data) |
| `src/graphics` | Grafis 2D di atas film | `studio` (format data) |
| `src/studio` | Editor: sesi, panggung, timeline, panel, render. `acting` = panggung, warga, lawakan, dan pemeriksa film kartun | semua di atas |
| `server` | Simpan project, map, look, dan hasil render ke disk | |
| `desktop` | Aplikasi desktop | `server` |
| `scripts` | Uji dan alat baris perintah. `suara` = ucapan, efek, dan campuran suara film kartun | semua |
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

## Susunan layar

| Bagian | Berkas |
| --- | --- |
| Bar atas: menu, ruang kerja, status, project, render. Di desktop sekaligus bingkai jendelanya (`.app-bar`) | `src/studio/ui/TopBar.tsx` |
| Bar viewport: sedang melihat lewat kamera apa, kecepatan terbang, shading, suasana | `src/studio/ui/ViewportBar.tsx` |
| Timeline: toolbar, trek, Graph Editor | `src/studio/ui/timeline/` |
| Semua yang melayang: menu, dropdown, panel kecil | `src/studio/ui/Popup.tsx` |
| Layar pembuka aplikasi desktop. Kemajuannya dikabarkan `src/studio/boot.ts`, jendela utama muncul setelah gambar pertamanya siap | `public/splash.html` |
| Logo: vektor putih, ikon aplikasi, dan ikon Windows segala ukuran. Bentuk aslinya `Rigmo-Studio/intro.js` | `desktop/ikon/logo.svg`, `desktop/ikon/rigmo.png`, `public/rigmo.ico` |

Popup digambar langsung di bawah `<body>`, jadi tidak pernah terpotong panel. Klik di luar menutupnya, dan klik itu tetap
sampai ke tombol yang diklik. Di tempat kosong (`data-blank`) klik itu hanya menutup.

Titik baru di Graph Editor membelah kurvanya (`splitCurve` di `src/studio/timeline/channels.ts`), jadi bentuk geraknya tidak
berubah. Gagang kurva yang dibentuk sendiri ikut titiknya saat diseret (`dragPoints`).

## Kamera

Posisi dan arah kamera punya baris key sendiri-sendiri (`positionKeys` dan `aimKeys`), jadi yang satu diubah tanpa menyentuh
yang lain. File lama yang menyimpannya dalam satu key dipisah saat dibuka (`splitTransformKeys`), gambarnya tetap sama.

Kamera drone diterbangkan sendiri lalu direkam. Bagiannya:

| Bagian | Berkas |
| --- | --- |
| Rasa terbang, preset, dan bantuan bidik. Langkah tetap, sama di komputer cepat dan lambat | `src/sim/drone.ts` |
| Membaca keyboard, mouse, dan stik, lalu merekam pose per frame film | `src/studio/dronePilot.ts` |
| Klip rekamannya: kehalusan, bank, angin, potong, sambung, jadi key | `src/studio/cameraTake.ts` |
| Mengatur setelan dan klipnya di project | `src/studio/takeEdit.ts` |
| Tab Drone di sidebar | `src/studio/ui/DronePanel.tsx` |

Selama terbang, pose drone menggantikan pose kameranya lewat `setLiveCamera`, jadi lensa, fokus, dan grafis bekerja seperti
biasa. Hasilnya disimpan sebagai klip (`camera.takes`): pose tiap frame, bukan perintah terbangnya, supaya render selalu sama
dengan yang diterbangkan. Di dalam klip, baris Position dan Aim diam. Ujung klip berlaku sebagai key, jadi kamera tidak
melompat saat keluar masuk klip.

Sumber gerakan kamera lain, misalnya rekaman ponsel, cukup menghasilkan deret pose yang sama dan memasangnya lewat
`session.drone.place`.

## Bangunan

Bangunan map ditulis dengan `Kit` (`src/sim/kit.ts`): kotak, dinding berbukaan, `win`, `door`, `gable`, `lathe`. Bagian yang
membuatnya jadi gedung (lis atap, atap datar, cerobong, dinding samping dan belakang) ada di `src/sim/facade.ts`. Memperbaiki
satu bagian di situ memperbaiki semua kota. Dua muka beda bahan tidak boleh sebidang dan bertumpuk karena akan berkedip:
`npm test flicker` memeriksanya di seluruh kota dan menyebut letaknya.

## Pohon, batu, dan lereng

Semua tumbuhan di map (pohon, semak, bunga, kaktus, rumput, pagar tanaman, kayu gelondong) memakai satu sistem, dan semua
batu memakai satu sistem. Kode map hanya mencatat jenis, letak, dan ukurannya (`tree`, `kit.plant`, `kit.rock`), lalu
`addNature` menggambar semuanya sekaligus.

| Bagian | Berkas |
| --- | --- |
| Bentuk tiap jenis tumbuhan | `scripts/trees/species.mjs` |
| Menumbuhkan pohon, dan membuat tanaman kecil, kaktus, dan kayu | `scripts/trees/grow.mjs`, `scripts/trees/small.mjs` |
| Mengemas model dan gambarnya (`npm run trees`) | `scripts/trees/bake.mjs`, bunganya dilukis `draw.ts` |
| Hasilnya: model, daun, kulit kayu, dan gambar jarak jauh | `public/models/trees/` |
| Memahat batu dan mengolah fotonya (`npm run rocks`) | `scripts/rocks/`, hasilnya `public/models/rocks/` |
| Memilih tingkat rinci tiap benda | `src/assets/field.ts` |
| Bahan daun dan angin, bahan batu | `src/assets/plants.ts`, `src/assets/rocks.ts` |
| Lereng gunung, tebing, dan ngarai berfoto batu | `src/assets/cliff.ts` |
| Ruang untuk tajuk pohon: tidak menembus dinding, tidak menutupi rel, tidak di tebing tegak | `src/sim/grove.ts` |

Tiap pohon dan batu memilih sendiri tingkat rincinya dari besarnya di layar, untuk tiap kamera. Pergantiannya memudar, jadi tidak ada
yang melompat di film. Anginnya mengikuti jam film: detik yang sama selalu memberi gambar yang sama.

Foto daun dan kulit kayunya dari EZ-Tree (MIT), lisensinya ikut di folder hasilnya.

## Mau melakukan apa?

| Mau | Lakukan |
| --- | --- |
| Tahu apa saja yang sudah ada | Baca [katalog](katalog.md) |
| Film atau adegan baru | Dropdown Project atau Scene. Dari kode: ekspor `FilmSource` di `projects/<project>/skrip/<scene>/scene.ts`, lalu `npm run scene -- <project>/<scene>` |
| Mengubah tempat untuk satu film | `elements` di map project |
| Tempat yang bisa dipakai lagi | Base map baru di `src/maps/catalog.ts`, atau Save as Base Map di menu Scene |
| Memperbaiki base map | Hanya gambarnya: `version` naik, semua salinannya ikut membaik. Bentuk atau letaknya berubah: dunia baru dengan `version` naik, versi lama dibiarkan |
| Tumbuhan baru | `scripts/trees/species.mjs` dan `PLANTS` di `src/assets/plants.ts`, lalu `npm run trees` |
| Bentuk batu baru | `ROCKS` di `scripts/rocks/shape.mjs`, lalu `npm run rocks` |
| Tampilan baru | Slider di panel Look, lalu Save as preset. Butuh pengatur yang belum ada: satu entri di `src/look/params.ts` |
| Kendaraan baru | Model dan spesifikasi, lalu `src/sim/vehicles/catalog.ts`. Cara mengemudinya sudah ada |
| Benda baru | `src/assets/catalog.ts` |
| Judul, panel, penunjuk | Trek Graphics di timeline. Bentuk baru: `src/graphics/clips.ts` |
| Suara | `src/sound/library.ts` |
| Pintasan | `src/studio/shortcuts.ts`. Bentrok ketahuan otomatis |

## Perintah

| Perintah | Guna |
| --- | --- |
| `npm run dev` | Aplikasi di browser |
| `npm run desktop` | Aplikasi desktop, semua pintasan bebas dari browser |
| `npm test` | Semua uji. `npm test maps look` untuk sebagian |
| `npm run trees` | Membuat ulang model dan gambar semua pohon |
| `npm run test:ui` | Uji layar sungguhan: pintasan, timeline, Graph Editor, dan semua popup |
| `npm run test:slider` | Menggeser semua slider sampai mentok lalu dibalik |
| `npm run test:desktop` | Uji aplikasi desktop |
| `npm run test:standalone` | Uji file keluar masuk, skrip project, perintah `rigmo`, dan render |
| `npm run installer` | Installer aplikasi, hasilnya di `dist-app/` |
| `npm run rigmo -- <perintah>` | Bicara dengan aplikasi yang sedang terbuka, lihat [folder-kerja.md](folder-kerja.md) |
| `npm run types` | Periksa tipe |
| `npm run scene -- <project>/<scene>` | Tulis scene dari kode ke project. Kamera di Studio tidak disentuh |
| `npm run suara -- <project>/<film> <keluar.mp3>` | Campuran suara film kartun, jamnya dari naskahnya |
| `npm run ts -- <berkas.ts>` | Jalankan satu berkas TypeScript, misalnya untuk merekam gerak |
| `node scripts/map-thumbs.mjs <map>` | Gambar pemilih map |

Dokumen yang dibuat dari kode: `docs/katalog.md` dan `docs/pintasan.md`. Setelah mengubah daftarnya, tulis ulang dengan
`npm test catalog -- --tulis` atau `npm test shortcuts -- --tulis`.
