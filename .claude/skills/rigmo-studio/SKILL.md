---
name: rigmo-studio
description: Titik mulai SEMUA pekerjaan di Rigmo Max (film, map, kendaraan, benda, shader atau look, suara, grafis, gerak, editor). Berisi cara memakai lagi yang sudah ada, di mana mendaftarkan yang baru, aturan yang tidak boleh dilanggar, dan cara memeriksa hasil. Baca SEBELUM menulis kode atau data apa pun di repo ini.
---

# Mulai di sini

1. Buka [docs/katalog.md](../../../docs/katalog.md). Cari dulu apa yang dibutuhkan sudah ada: map, kendaraan, benda, look,
   pemeran, kostum, pose, grafis, suara, dan alat kode.
2. Kalau letaknya belum jelas, baca [docs/arsitektur.md](../../../docs/arsitektur.md).
3. Kerjakan memakai yang ada. Kurang sedikit? Perluas yang ada supaya semua film ikut membaik.
4. Benar-benar baru? Buat di tempat bersama, daftarkan, tulis ulang katalognya. Jangan ditaruh di dalam satu film.

Pemilik project sudah pernah kecewa karena tiap film membuat mobil, shader, dan panelnya sendiri dengan cara berbeda.
Film baru yang mengulang sesuatu yang sudah terdaftar dianggap belum selesai.

## Yang baru didaftarkan di mana

| Membuat | Daftarkan di | Lalu |
| --- | --- | --- |
| Base map | `src/maps/catalog.ts` | `npm test maps -- --tulis`, `node scripts/map-thumbs.mjs <id>` |
| Jenis perubahan map | `src/sim/customMap.ts` dan `MAP_ELEMENTS` di `src/catalog.ts` | `npm test maps` |
| Kendaraan | `src/sim/vehicles/catalog.ts` | Uji naik, jalan, belok, turun di Playtest |
| Benda | `src/assets/catalog.ts` | |
| Pohon, semak | `scripts/trees/species.mjs` dan `PLANTS` di `src/assets/plants.ts` | `npm run trees`, `npm test trees` |
| Preset look | `src/look/presets.ts` | `npm test look` |
| Pengatur look | `src/look/params.ts` | Slider, baris timeline, dan key jadi sendiri |
| Pemeran, pose | `src/studio/cast.ts` | |
| Potongan kostum | `src/studio/wardrobeParts.ts` | |
| Grafis | `src/graphics/clips.ts` | `npm test graphics` |
| Rekaman, efek suara | `src/sound/library.ts` | `npm test sound` |
| Bunyi `cue` film kartun | `ISYARAT` di `scripts/suara/campur.py` | `npm run suara` |
| Kesibukan warga, lawakan, gerak kartun | `src/studio/acting/`, `src/sim/acting/` | `npm test acting` |
| Jenis file ekspor dan impor | `PARTS` di `src/studio/exchange.ts` | `npm run test:standalone` |
| Perintah `rigmo` | `src/studio/commands.ts` dan `scripts/rigmo.mjs` | `npm run test:standalone` |
| Pintasan | `src/studio/shortcuts.ts` | `npm test shortcuts -- --tulis` |
| Fungsi yang bisa dipakai film lain | `TOOLS` di `src/catalog.ts` | |

Terakhir `npm test catalog -- --tulis`. Uji itu gagal kalau ada yang belum terdaftar atau mesin menyebut nama satu film.

## Aturan

- **Base map terkunci.** Perubahan untuk satu film ditulis di `elements` map project. Memperbaiki base map = `version`
  naik: di dunia yang sama kalau hanya gambarnya, dunia baru kalau bentuk atau letaknya berubah.
- **Satu shader.** Tampilan film diatur lewat preset, slider, key, dan klip filter. Tidak ada shader per film.
- **Satu mesin kendaraan, satu pencampur suara, satu gaya grafis.** Jangan membuat tandingannya.
- **Kamera dan look yang diatur di Studio milik pemilik project.** `npm run scene` membiarkannya. `--kamera` hanya kalau
  diminta.
- **Helper milik aplikasi, bukan project.** Fungsi, benda, bunyi, atau alat yang bisa dipakai film lain ditulis sebagai modul di
  `src/` atau `scripts/` sejak awal, bukan disalin dari folder film. Terlanjur ada di film? Pindahkan, gambarnya harus tetap sama.
- **Yang khusus satu film** (cerita, pose, jam adegan, kamera dari kode, rekaman gerak) tinggal di `projects/<project>/skrip/<scene>/`, beserta
  README singkat.
- **Skrip dan uji tidak pernah menulis ke `projects/`.** `scripts/app.mjs` sudah menahannya. Pakai itu, jangan membuka
  browser sendiri.
- Teks aplikasi (menu, tooltip, pesan, nama preset dan map): bahasa Inggris yang rapi, tanpa tanda pisah panjang. Isi film
  mengikuti bahasa filmnya.
- Tampilan aplikasi: tanpa pita warna mencolok di atas gambar, keterangan mode tempatnya di baris atas. Tombol yang sudah
  ada tidak dihilangkan saat merapikan. Menu dan panel melayang selalu lewat `src/studio/ui/Popup.tsx`. Key selalu `Diamond`
  dan warna klip dari `TRACK` di `src/studio/ui/timeline/parts.tsx`. Yang jenuh hanya klip di timeline, sisanya netral.
- Gerak dasar manusia (termasuk menyamping saat membidik) dan kuda sudah disetujui. Perbaiki, jangan diganti.
- Angka acak di film selalu `mulberry32(benih)`, supaya gambar sama setiap diputar.

## Aplikasi sedang terbuka?

User mungkin sedang memakainya. File di `projects/` yang diedit langsung tampil di layarnya, dan `npm run rigmo -- status`
memberi tahu apa yang sedang ia buka. Ambil gambar lewat `npm run rigmo -- gambar`, ubah project lewat berkas atau
`rigmo jalankan`. Lengkapnya di [docs/folder-kerja.md](../../../docs/folder-kerja.md).

## Membuat adegan

Baca juga `rigmo-film-director` (alur dan perintah), `map-explainer` (letak di Copper Valley), `production-quality-standard`,
`shot-rule`, `user-camera-style`, `motion`, dan dua yang wajib di `.agents/skills`: `rigmo-motion-review` dan
`rigmo-film-audio`. Film dengan pemeran, biasa atau kartun, dengan atau tanpa dialog: [docs/akting-kartun.md](../../../docs/akting-kartun.md).

```bash
npm run scene -- <project>/<scene>              # kode -> projects/
npm run film  -- <project> <scene>              # daftar shot
npm run film  -- <project> <scene> --detik=3,8  # lihat gambarnya
npm run film  -- <project> <scene> --lembar=4   # semua frame shot 4
npm run film  -- <project> <scene> --video      # pratinjau bersuara
npm run akting -- <project> <scene> 100-220:5   # film akting kartun: lembar cepat tanpa kotanya
```

## Sebelum bilang selesai

```bash
npm run types
npm test
npm run test:ui          # bila menyentuh editor
npm run test:slider      # bila menyentuh slider atau field angka
npm run test:standalone  # bila menyentuh file, skrip project, atau render
npm run build
```

Lihat hasilnya dengan mata lewat `npm run film` atau tangkapan layar. Lolos uji saja belum cukup untuk gambar.
Laporkan yang belum diperiksa apa adanya.
